// One timetable for both networks. Search backwards to find the latest start,
// then run that itinerary forward to show actual waits and arrival times.
function createCommute(graph,feed,combineRuns,nextMetro){
 const places=new Map(),platforms=new Map(),suburban=new Map(),access=new Map()
 const idM=id=>'m:'+id,idR=id=>'r:'+id
 const add=(key,[name,lat,lon],kind)=>places.set(key,{key,name,lat,lon,kind})
 for(const [id,data] of Object.entries(graph.stations)){
  const rrts=graph.lines.some(([line,path])=>line==='rrts'&&path.some(([p])=>graph.places[p]===id))
  add(idM(id),data,rrts?'Namo Bharat':'Metro')
 }
 for(const [id,data] of Object.entries(feed.stops))add(idR(id),data,'Rail')
 // The same campus point used by the road planner.
 add('p:iiit',['IIIT Delhi',28.546,77.273],'Campus')
 const metro=graph.places.map(idM)
 const platformKeys=metro.slice()
 for(const [p,key] of metro.entries()){
  if(!platforms.has(key))platforms.set(key,[])
  platforms.get(key).push(p)
 }
 // Incoming trains and departing trains use distinct nodes. Every transfer
 // therefore pays the platform walk and the boarding margin exactly once.
 for(const id of Object.keys(feed.stops)){
  const key=idR(id)
  suburban.set(key,{in:platformKeys.length,out:platformKeys.length+1})
  platformKeys.push(key,key)
 }
 function metres(a,b){
  const x=places.get(a),y=places.get(b)
  return Math.ceil(1.3*111195*Math.hypot(x.lat-y.lat,(x.lon-y.lon)*Math.cos((x.lat+y.lat)*Math.PI/360)))
 }
 const crossings=[]
 for(const [rail,r] of suburban){
  for(const [stop,ids] of platforms){
   const distance=metres(rail,stop)
   if(distance<=2000)for(const p of ids)crossings.push({r,p,distance})
  }
 }
 for(const [key,place] of places){
  let links=[]
  if(place.kind==='Campus'){
   for(const [m,ids] of platforms){
    const dist=metres(key,m)
    if(dist<=2000)for(const p of ids)links.push({p,dist})
   }
  }else if(suburban.has(key)){
   const r=suburban.get(key)
   links.push({p:r.out,exit:r.in,dist:0,rail:true})
  }else links=platforms.get(key).map(p=>({p,dist:0}))
  access.set(key,links)
 }
 const runs=combineRuns(feed.trips)
 const minDate=feed.start>graph.version?feed.start:graph.version
 const maxDate=feed.end<graph.expires?feed.end:graph.expires
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=minDate&&d<=maxDate&&
  Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d
 const sources=platformKeys.map(()=>[]),sinks=platformKeys.map(()=>[])
 function addEdge(edge){sources[edge.from].push(edge);sinks[edge.to].push(edge)}
 for(const [from,walks] of Object.entries(graph.walks)){
  for(const [to,seconds] of walks)addEdge({type:'transfer',from:+from,to,seconds})
 }
 for(const {in:from,out:to} of suburban.values())addEdge({type:'change',from,to,seconds:20*60})
 for(const {r,p,distance} of crossings){
  addEdge({type:'outside',from:r.in,to:p,distance,overhead:8})
  addEdge({type:'outside',from:p,to:r.out,distance,overhead:13})
 }
 for(const [line,seq,days] of graph.lines){
  for(let i=0;i<seq.length-1;i++)for(let j=i+1;j<seq.length;j++){
   addEdge({type:'metro',from:seq[i][0],to:seq[j][0],line,seq,i,j,days})
  }
 }
 // Compact scheduled legs. The previous service day may run past midnight.
 for(const [train,mask,seq] of runs){
  for(let i=0;i<seq.length-1;i++){
   const shift=seq[i][2]>=1440?1:0
   for(let j=i+1;j<seq.length;j++){
    if(seq[j][1]<=seq[i][2]||seq[j][1]>=1440*(shift+1))continue
    addEdge({type:'rail',from:suburban.get(idR(seq[i][0])).out,to:suburban.get(idR(seq[j][0])).in,
     train,seq,i,j,shift,mask,start:(seq[i][2]-1440*shift)*60,end:(seq[j][1]-1440*shift)*60})
   }
  }
 }
 // With frequency-based services choose a ready time that leaves a full
 // headway, or the scheduled first run when it is the only viable one.
 function previous(slots,limit){
  let best=-Infinity
  for(const [start,end,interval] of slots){
   if(start>limit)break
   best=Math.max(best,start)
   if(interval)best=Math.max(best,Math.min(limit,end-1)-interval)
  }
  return best
 }
 function plan({from,to,date,earliest=0,deadline,buffer=10,delay=0,pace=70,maxWalk=1400,method='latest',excludeRail=false,excludeTrain=''}){
  if(!places.has(from)||!places.has(to)||from===to||!validDay(date)||
     ![earliest,deadline,buffer,delay,pace,maxWalk].every(Number.isInteger)||
     earliest<0||earliest>=1440||deadline<0||deadline>=1440||buffer<0||buffer>120||
     delay<0||delay>180||pace<30||pace>120||maxWalk<0||maxWalk>2000||
     !['latest','first'].includes(method))return null
  const dow=(new Date(date+'T00:00Z').getUTCDay()+6)%7
  const day=dow<5?0:dow-4
  const start=platformKeys.length,end=start+1,count=end+1
  const enter=[],exit=[],linksIn=new Map(),linksOut=new Map()
  for(const {p,dist,rail} of access.get(from)){
   if(dist>maxWalk)continue
   const edge={type:'enter',from:start,to:p,distance:dist,overhead:rail?10:5}
   enter.push(edge);linksIn.set(p,edge)
  }
  for(const {p,exit:other,dist} of access.get(to)){
   if(dist>maxWalk)continue
   const edge={type:'exit',from:other??p,to:end,distance:dist,overhead:3}
   exit.push(edge);linksOut.set(edge.from,edge)
  }
  const duration=e=>e.seconds??(Math.ceil(e.distance/pace)+e.overhead)*60
  const allowed=e=>!excludeRail&&excludeTrain!==e.train&&(!e.shift||date>feed.start)&&e.mask[(dow+7-e.shift)%7]==='1'
  function forward(e,t,minutesLate=delay){
   if(e.type==='rail')return allowed(e)&&t<=e.start?e.end+minutesLate*60:Infinity
   if(e.type==='metro'){
    const t0=nextMetro(e.days[day],t-e.seq[e.i][1],true)
    return t0+e.seq[e.j][1]
   }
   if(e.distance>maxWalk)return Infinity
   return t+duration(e)
  }
  function backward(e,t){
   if(e.type==='rail')return allowed(e)&&e.end+delay*60<=t?e.start:-Infinity
   if(e.type==='metro')return previous(e.days[day],t-e.seq[e.j][1])+e.seq[e.i][1]
   if(e.distance>maxWalk)return -Infinity
   return t-duration(e)
  }
  function search(reverse,anchor){
   const origin=reverse?end:start,dest=reverse?start:end
   const best=new Float64Array(count).fill(Infinity),edgeAt=[],open=new Set([origin])
   best[origin]=reverse?-anchor*60:anchor*60
   if(reverse&&anchor<earliest)return null
   while(open.size){
    let u
    for(const k of open)if(u===undefined||best[k]<best[u])u=k
    if(u===dest)break
    open.delete(u)
    const value=best[u]
    function visit(edge){
     const v=reverse?edge.from:edge.to
     if(best[v]<=value)return
     const next=reverse?-backward(edge,-value):forward(edge,value)
     if(next>=best[v]||!Number.isFinite(next)||(reverse?-next<earliest*60:next>1439*60))return
     best[v]=next;edgeAt[v]=edge;open.add(v)
    }
    if(u===origin){
     for(const edge of reverse?exit:enter)visit(edge)
    }else{
     const last=reverse?linksIn.get(u):linksOut.get(u)
     if(last)visit(last)
     for(const e of reverse?sinks[u]:sources[u])visit(e)
    }
   }
   if(!Number.isFinite(best[dest]))return null
   const path=[]
   for(let p=dest;p!==origin;){
    const e=edgeAt[p]
    if(!e||path.length>=count)return null
    path.push(e);p=reverse?e.to:e.from
   }
   if(!reverse)path.reverse()
   const depart=reverse?Math.floor(-best[start]/60):anchor
   const key=n=>n===start?from:n===end?to:platformKeys[n]
   let t=depart*60
   const legs=[]
   for(const e of path){
    const finish=forward(e,t)
    if(!Number.isFinite(finish)||finish>1439*60)return null
    const base={type:e.type,from:key(e.from),to:key(e.to),ready:Math.ceil(t/60),start:Math.ceil(t/60),end:Math.ceil(finish/60)}
    if(e.type==='metro'){
     const boardAt=finish-e.seq[e.j][1]+e.seq[e.i][1]
     base.start=Math.ceil(boardAt/60)
     base.line=e.line;base.direction=metro[e.seq.at(-1)[0]]
     base.stops=e.seq.slice(e.i,e.j+1).map(([p])=>metro[p])
    }else if(e.type==='rail'){
     base.start=e.start/60;base.train=e.train;base.delay=delay
     base.stops=e.seq.slice(e.i,e.j+1).map(([id])=>idR(id))
    }else base.distance=e.distance||0
    legs.push(base)
    t=finish
   }
   const arrive=Math.ceil(t/60)
   const rides=legs.filter(x=>x.stops)
   if(reverse&&arrive>anchor)return null
   // Keep this exact departure and sequence of rides. Replaying each
   // step catches missed connections that final arrival slack alone hides.
   let delayLimit=null
   if(rides.some(l=>l.train)){
    let low=-1,high=181
    while(high-low>1){
     const d=Math.floor((low+high)/2)
     let time=depart*60
     for(const edge of path){
      time=forward(edge,time,d)
      if(!Number.isFinite(time))break
     }
     if(time<=(deadline-buffer)*60)low=d
     else high=d
    }
    delayLimit=low
   }
   return {from,to,date,depart,arrive,deadline,delay,delayLimit,buffer,legs,rides,
    slack:deadline-arrive,meets:arrive<=deadline-buffer,latest:reverse}
  }
  // Resolve ties between paths that share a start by taking the one
  // that arrives first. If the deadline cannot be met, also remove any
  // unnecessary idle time before the first available service.
  if(method==='latest'){
   const last=search(true,deadline-buffer)
   if(last){
    const quick=search(false,last.depart)
    return quick&&quick.arrive<=last.arrive?{...quick,latest:true}:last
   }
  }
  const first=search(false,earliest)
  if(!first)return null
  const trimmed=search(true,first.arrive)
  return trimmed?{...trimmed,latest:false}:first
 }
 return {places,minDate,maxDate,validDay,plan,previous}
}
if(typeof module!=='undefined')module.exports=createCommute
