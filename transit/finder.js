// Search scheduled direct and single-change journeys. Minutes are relative to
// midnight IST on the boarding day. Both legs can finish on a later date.
function findJourneys(rows,{from,to,after=0,before=Infinity,walk=15,reserve=0,mode='all'}){
 if(!from||!to||from===to||![after,walk,reserve].every(Number.isInteger)||
    after<0||after>=1440||walk<1||walk>90||reserve<0||reserve>120||
    (before!==Infinity&&!Number.isInteger(before))||before<=after)return []
 const starts=[],ends=new Map(),choices=new Map()
 for(const r of rows){
  if(r.arrive>before)continue
  if(r.from===from&&r.start>=after&&r.start<1440)starts.push(r)
  if(r.to===to&&r.start>=after&&r.from!==from){
   if(!ends.has(r.from))ends.set(r.from,[])
   ends.get(r.from).push(r)
  }
 }
 const byArrival=(a,b)=>a.arrive-b.arrive||Number(!!a.two)-Number(!!b.two)||
    b.start-a.start||(b.tolerance??0)-(a.tolerance??0)||a.one.train.localeCompare(b.one.train)
 // Keep one useful option for each first departure. If two changes reach the
 // same train, choose the one with the largest allowance for a late arrival.
 function offer(one,two=null){
  const key=one.train+'-'+one.start
  const wait=two?two.start-one.arrive:null
  const trip={one,two,start:one.start,arrive:(two||one).arrive,wait,tolerance:two?wait-walk-5:null}
  if(!choices.has(key)||byArrival(trip,choices.get(key))<0)choices.set(key,trip)
 }
 for(const one of starts){
  if(one.to===to){offer(one);continue}
  if(mode==='direct'||!ends.has(one.to))continue
  const passed=new Set(one.seq.slice(one.i,one.j).map(s=>s[0]))
  if(passed.has(to))continue
  for(const two of ends.get(one.to)){
   const wait=two.start-one.arrive
   if(wait>180)break
   if(wait<walk+5+reserve||two.train===one.train)continue
   // Do not send someone back through a station they already visited.
   if(two.seq.slice(two.i+1,two.j+1).some(s=>passed.has(s[0])))continue
   offer(one,two)
  }
 }
 return Array.from(choices.values()).sort(mode==='late'?(a,b)=>b.start-a.start||byArrival(a,b):byArrival)
}

// A compact SVG of the actual station positions. Lines between points are
// schematic and do not represent physical track geometry.
function drawRailRoute(target,legs,{feed,index,time}){
 const ns='http://www.w3.org/2000/svg'
 function svg(tag,attrs={}){
  const node=document.createElementNS(ns,tag)
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value)
  return node
 }
 function make(tag,value){
  const el=document.createElement(tag)
  if(value!==undefined)el.textContent=value
  return el
 }
 const name=key=>feed.stops[key][0]
 const places=legs.map(index.stops),all=places.flat()
 const coords=all.map(s=>feed.stops[s.id])
 const xs=coords.map(s=>s[2]*.88),ys=coords.map(s=>-s[1])
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 const scale=Math.min(348/Math.max(x1-x0,.001),164/Math.max(y1-y0,.001))
 function point(id){
  const [,lat,lng]=feed.stops[id]
  return [Math.round(200+(lng*.88-(x0+x1)/2)*scale),Math.round(108+(-lat-(y0+y1)/2)*scale)]
 }
 const stops=[legs[0].from,...legs.map(r=>r.to)]
 const map=svg('svg',{viewBox:'0 0 400 216',role:'img','aria-label':'Scheduled route from '+stops.map(name).join(' to ')})
 const colors=['#9b3525','#166356']
 const figure=make('figure'),legend=make('figcaption','Station positions · schematic links · north up')
 const schedule=make('div')
 places.forEach((path,i)=>{
  const stroke=colors[i]
  const points=path.map(s=>point(s.id).join(',')).join(' ')
  map.append(svg('polyline',{points,stroke,fill:'none','stroke-width':4,'stroke-linejoin':'round'}))
  for(const stop of path.slice(1,-1)){
   const [cx,cy]=point(stop.id)
   const dot=svg('circle',{cx,cy,r:3.6,stroke,fill:'#fffdf7','stroke-width':1.8})
   const title=svg('title');title.textContent=name(stop.id)+' · '+time(stop.leave);dot.append(title)
   map.append(dot)
  }
  const leg=legs[i],row=make('div')
  row.className='stopLeg'
  row.style.setProperty('--route',stroke)
  const title=make('b','#'+leg.train+' · '+time(leg.start)+' → '+time(leg.arrive))
  const route=make('span',String.fromCharCode(65+i)+'  '+name(leg.from)+' → '+String.fromCharCode(66+i)+'  '+name(leg.to))
  row.append(title,route)
  if(path.length>2){
   const detail=make('details'),list=make('ol')
   detail.append(make('summary',(path.length-2)+' intermediate stop'+(path.length===3?'':'s')))
   for(const step of path.slice(1,-1)){
    const line=make('li')
    line.append(make('span',name(step.id)),make('time',time(step.leave)))
    list.append(line)
   }
   detail.append(list);row.append(detail)
  }else row.append(make('small','No intermediate stops listed'))
  schedule.append(row)
  if(i===0&&legs[1])schedule.append(make('small',(legs[1].start-leg.arrive)+' min to change at '+name(leg.to)))
 })
 stops.forEach((id,i)=>{
  const [cx,cy]=point(id)
  const marker=svg('circle',{cx,cy,r:13,stroke:'#fffdf7',fill:'#302821','stroke-width':2})
  const text=svg('text',{x:cx,y:cy+5,'text-anchor':'middle','font-size':14,'font-weight':700,fill:'white'})
  text.textContent=String.fromCharCode(65+i);map.append(marker,text)
 })
 figure.append(map,legend)
 target.className='railRoute'
 target.replaceChildren(figure,schedule)
}

// Open-Meteo returns local hourly clock labels. Match those labels directly
// across midnight without using the browser's local time zone.
function railForecast(points,checkpoints,date){
 if(!Array.isArray(points)||points.length!==checkpoints.length)return null
 const base=Date.parse(date+'T00:00:00Z')
 if(!Number.isFinite(base))return null
 return checkpoints.map(({at},i)=>{
  const point=points[i],hour=Math.floor(at/60),part=(at%60)/60
  if(point?.hourly_units?.visibility!=='m'||!Array.isArray(point.hourly?.time)||!Array.isArray(point.hourly.visibility))return null
  function value(offset){
   const stamp=new Date(base+offset*3600000).toISOString().slice(0,16)
   const index=point.hourly.time.indexOf(stamp)
   const v=point.hourly.visibility[index]
   return Number.isFinite(v)&&v>=0?v:null
  }
  const a=value(hour),b=part?value(hour+1):a
  return a===null||b===null?null:Math.round((a+(b-a)*part)/10)*10
 })
}
if(typeof module!=='undefined')module.exports={findJourneys,railForecast}
