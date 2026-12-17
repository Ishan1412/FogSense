const graph=JSON.parse(by('ncr-data').textContent)
const router=createRouter(graph),stations=graph.stations
const stationName=id=>stations[id][0]
const nameAt=p=>stationName(graph.places[p])
const presetRail=[
 ['vaishali','govind_puri',5,12],
 ['noida_sector_62','rajiv_chowk',5,6],
 ['iffco_chowk','dhaula_kuan',5,5],
 ['shaheed_sthal:rrts','govind_puri',18,12]
]
let customPair=['vaishali','govind_puri'],customRoad=null
let railMode=false,early=false,roadBest=null,loading=false,forecastError='',roadRequest=0,lastRoadCall=0
const roadCache=new Map(),railCache=new Map()
const custom=()=>by('route').value==='4'
const pair=()=>custom()?customPair:(reversed?presetRail[+by('route').value].slice(0,2).reverse():presetRail[+by('route').value].slice(0,2))
const data=()=>{
 if(!custom())return routes[Number(by('route').value)]
 const [a,b]=customPair
 const endpoints=[[...stations[a],0],[...stations[b],1]]
 return [a+'|'+b+(customRoad?'|road':''),customRoad?.minutes,customRoad?.stops||endpoints]
}
const coord=p=>p[1]+','+p[2]
function maps(a,b,mode){
 return 'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',origin:coord(a),destination:coord(b),travelmode:mode})
}
function mapLine(legs){
 const ids=legs.flatMap(l=>l.via||[graph.places[l.from],graph.places[l.to]])
 const coords=ids.map(id=>stations[id])
 const xs=coords.map(s=>s[2]*.88),ys=coords.map(s=>-s[1])
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
 const scale=Math.min(314/Math.max(.001,maxX-minX),160/Math.max(.001,maxY-minY))
 function point(id){
  const [,lat,lon]=stations[id]
  return [Math.round(215+(lon*.88-(maxX+minX)/2)*scale),Math.round(115+(-lat-(maxY+minY)/2)*scale)]
 }
 let svg='<svg viewBox="0 0 430 230" role="img" aria-label="Rail route with station positions">'
 for(const leg of legs){
  const stops=leg.via||[graph.places[leg.from],graph.places[leg.to]]
  const color=leg.line?'#'+graph.routes[leg.line][1]:'#657570'
  svg+='<polyline fill="none" stroke="'+color+'" stroke-width="5" stroke-linejoin="round" '+(leg.line?'':'stroke-dasharray="3 5"')+' points="'+stops.map(point).join(' ')+'"/>'
  for(const s of stops){
   const [x,y]=point(s)
   svg+='<circle cx="'+x+'" cy="'+y+'" r="3" fill="white" stroke="'+color+'" stroke-width="2"><title>'+stationName(s)+'</title></circle>'
  }
 }
 const ends=[ids[0],ids.at(-1)]
 ends.forEach((id,i)=>{
  const [x,y]=point(id),tx=x>215?x-12:x+12
  svg+='<circle cx="'+x+'" cy="'+y+'" r="7" fill="#302821" stroke="white" stroke-width="2"/><text x="'+tx+'" y="'+(y+(i?20:-12))+'" text-anchor="'+(x>215?'end':'start')+'">'+stationName(id)+'</text>'
 })
 by('railMap').innerHTML=svg+'</svg>'
}
function railOutput(first,end,buffer,series,now){
 const [from,to]=pair(),a=stationName(from),b=stationName(to)
 const access=by('access').valueAsNumber,egress=by('egress').valueAsNumber
 const date=source==='demo'?'2026-12-18':planDate
 const trip={from,to,first,deadline:end,buffer,access,egress,date,full:by('wait').value==='full'}
 const road=stopsForTrip()
 by('railLink').href=maps(road[0],road.at(-1),'transit')
 by('driveLink').href=maps(road[0],road.at(-1),'driving')
 by('railTitle').textContent=a+' → '+b
 by('railBody').hidden=true
 function unavailable(message){
  by('railChoice').textContent='Check Metro times'
  by('railSub').textContent=message
  by('railInfo').textContent=message;by('railInfo').className='warn'
 }
 if(![first,end,buffer,access,egress].every(Number.isInteger)||[buffer,access,egress].some(n=>n<0||n>120))return unavailable('Enter valid times and allowances from 0 to 120 minutes.')
 if(first>=end)return unavailable('Choose a later deadline or a different day.')
 if(date<graph.version||date>graph.expires)return unavailable('Date outside the loaded timetable. Check the operator.')
 const key=JSON.stringify(trip)
 if(!railCache.has(key)){
  if(railCache.size>48)railCache.clear()
  railCache.set(key,router.plan(trip))
 }
 const {earliest,latest}=railCache.get(key)
 if(!earliest)return unavailable('No same-day journey found in this timetable. Check service with the operator.')
 const x=early||!latest?earliest:latest
 const rides=x.legs.filter(l=>l.line)
 const changes=Math.max(0,rides.length-1)
 const service=rides.length?changes+(changes===1?' change':' changes'):'Walking connection'
 const label=source==='demo'?'Demo · Friday':planDate+' IST'
 const transfer=rides.some(l=>l.line==='rrts')?' · Includes Namo Bharat':''
 const duration=x.arrival-x.start
 const spare=end-x.arrival
 const endpointValues=series?[visibility(series[0],x.start),visibility(series.at(-1),x.arrival)]:[null,null]
 const below=endpointValues.some(v=>v!==null&&v<Number(by('target').value))
 const weatherUnknown=endpointValues.includes(null)
 const weatherNote=below?'Outdoor visibility below target':weatherUnknown?(loading?'Checking visibility…':'Visibility unavailable'):'Visibility meets your target at both ends'
 by('railChoice').textContent=clock(x.start)+' → '+clock(x.arrival)
 by('railSub').textContent=duration+' min · '+service+(latest?' · '+weatherNote:' · Misses buffer by '+(buffer-spare)+' min')
 const message=latest?(early?'Earliest start':'Latest start with buffer')+' · '+spare+' min before deadline':
   (spare<0?'Estimated arrival '+(-spare)+' min after deadline':'Short of your buffer by '+(buffer-spare)+' min')
 by('railInfo').className=(!latest||below)?'warn':''
 by('railInfo').innerHTML='<b>'+clock(x.start)+' → '+clock(x.arrival)+' · '+message+'</b><br>'+label+' · Estimated timetable'+transfer+'. '+weatherNote+'.'
 by('railBody').hidden=false
 const notes=['FogSense · '+label+' · estimated rail trip',a+' → '+b,clock(x.start)+' → '+clock(x.arrival)+' · '+message]
 const lineTime=sec=>clock(Math.ceil(sec/60))
 const segment=(time,name,desc,color='',extra='')=>{
  notes.push(time+' '+name+' · '+desc)
  return '<div'+(color?' style="--routeColor:#'+color+'"':'')+'><time>'+time+'</time><b>'+name+'</b><br><small>'+desc+'</small>'+extra+'</div>'
 }
 let html=segment(clock(x.start),'Start at '+road[0][0],access+' min to the platform at '+a)
 let last=(x.start+access)*60
 for(const l of x.legs){
  const src=nameAt(l.from),dest=nameAt(l.to)
  if(l.line){
   const [name,color]=graph.routes[l.line]
   const via=l.via.map(stationName)
   const direction=l.line==='pink'?'via '+via[1]:'towards '+stationName(l.direction)
   const wait=Math.ceil((l.start-last)/60)
   const detail='<details><summary>'+ (via.length-1)+' stops · '+Math.ceil((l.end-l.start)/60)+' min on train</summary>'+via.join(' → ')+'</details>'
   html+=segment(lineTime(l.start),name+' · '+direction,src+' → '+dest+' · ~'+wait+' min wait',color,detail)
  }else{
   html+=segment(lineTime(l.start),src===dest?'Change at '+src:'Walk to '+dest,Math.ceil((l.end-l.start)/60)+' min interchange walk')
  }
  last=l.end
 }
 html+=segment(clock(x.exit),'Exit at '+b,egress+' min to '+road.at(-1)[0]+' · arrive '+clock(x.arrival))
 by('legs').innerHTML=html
 mapLine(x.legs)
 by('walkWeather').innerHTML='<b>Outdoor visibility · '+(source==='demo'?'simulation':'forecast')+'</b>'+
  endpointValues.map((v,i)=>'<div class="wxCell '+(v===null?'unknown':v<Number(by('target').value)?'low':'ok')+'">'+clock(i?x.arrival:x.start)+' · '+road[i?road.length-1:0][0]+' · '+unit(v)+'</div>').join('')+
  '<small>At trip start and destination. Interchange conditions may differ.</small>'
 by('railTime').hidden=!latest||latest.start===earliest.start
 by('railTime').textContent=early?'Use latest start':'Use earliest start'
 by('railCalendar').hidden=source==='demo'||!latest
 by('railCalendar').onclick=()=>saveReminder({departure:x.start,arrival:x.arrival},date,true)
 by('railCopy').textContent='Copy Metro plan'
 by('railCopy').onclick=async()=>{
  const note=notes.join('\n')+'\n'+weatherNote+'. Check current train service. '+by('railLink').href
  try{await navigator.clipboard.writeText(note);by('railCopy').textContent='Copied ✓'}catch{window.prompt('Copy this Metro plan',note)}
 }
}
function render(picked){
 const now=Date.now(),live=source==='live',day=Number(by('day').value)
 planDate=dateAt(day,now)
 const start=minute(by('start').value),end=minute(by('end').value),buffer=by('buffer').valueAsNumber
 const first=live&&day===0?Math.max(start,15*Math.ceil((minute(ist(now).slice(11,16))+1)/15)):start
 const onlyRail=custom()&&!customRoad
 if(onlyRail)railMode=true
 const activeForecast=forecast&&forecast.route===data()[0]&&dateAt(0,forecast.time)===dateAt(0,now)&&now-forecast.time<3600000
 let series=null
 if(!live)series=demoData()
 else if(activeForecast)series=hourly(forecast.points,planDate,data()[2].length)
 if(series&&reversed)series.reverse()
 roadBest=null
 if(!onlyRail)renderRoad(picked)
 else{
  by('results').hidden=true
  tell()
  by('day').disabled=!live
  by('day').options[1].textContent=live?'Tomorrow':'Sample day'
  if(!live)by('day').value='1'
  by('example').setAttribute('aria-pressed',String(!live))
  by('live').setAttribute('aria-pressed',String(live))
  by('live').textContent=live?'Refresh forecast ↻':'Get forecast ↗'
  by('sourceLabel').textContent=live?forecastLabel(activeForecast?forecast:null):'Sample visibility with a Friday timetable.'
 }
 if(!activeForecast&&live&&onlyRail&&!loading)tell('No recent forecast. Refresh for current estimates.')
 if(loading)tell()
 else if(forecastError)tell(forecastError)
 by('custom').hidden=!custom()
 by('duration').disabled=onlyRail
 by('delay').hidden=onlyRail
 by('roadMode').disabled=onlyRail
 by('roadChoice').textContent=roadBest?clock(roadBest.departure)+' → '+clock(roadBest.arrival):onlyRail?'Get road route':loading?'Checking visibility…':'No driving time found'
 by('roadSub').textContent=roadBest?(roadBest.arrival-roadBest.departure)+' min · '+(roadBest.below?'Target unmet · ':'Minimum ')+unit(roadBest.min):onlyRail?'Select Get road route to compare':loading?'Comparing departure times':'Check your times or refresh the forecast'
 by('roadMode').setAttribute('aria-pressed',String(!railMode))
 by('railMode').setAttribute('aria-pressed',String(railMode))
 by('railPanel').hidden=!railMode
 if(railMode)by('results').hidden=true
 by('roadInfo').hidden=!custom()
 by('targetBox').hidden=false
 if(custom()&&customRoad)by('roadNote').textContent=customRoad.km+' km · OSRM estimate without traffic. Adjust drive minutes if needed.'
 railOutput(first,end,buffer,series,now)
}
const lookup=new Map(Object.keys(stations).map(k=>[stationName(k).toLowerCase(),k]))
by('stations').replaceChildren(...Object.values(stations).map(s=>s[0]).sort().map(name=>new Option(name,name)))
function setStations(){
 by('fromStation').value=stationName(customPair[0]);by('toStation').value=stationName(customPair[1])
}
function resetRoute(){
 early=false;delay=0;roadRequest++;loading=false;forecastError=''
 by('getRoad').disabled=false
 if(custom()){
  reversed=false;railMode=true;customRoad=null
  by('roadNote').textContent='Road lookup sends station coordinates to OSRM. No live traffic.'
  by('stationNotice').textContent='Choose two stations. We send their locations to Open-Meteo for the forecast.'
  setStations()
 }
 const preset=custom()?[null,null,5,5]:presetRail[+by('route').value]
 by('access').value=preset[reversed?3:2];by('egress').value=preset[reversed?2:3]
 by('duration').value=custom()?'':data()[1]
 if(source==='live')loadForecast();else render()
}
function applyPair(){
 const ids=['fromStation','toStation'].map(id=>lookup.get(by(id).value.trim().toLowerCase()))
 if(!ids.every(Boolean)||ids[0]===ids[1]){
  by('stationNotice').textContent='Choose two different stations from the list. The trip below has not changed.'
  return
 }
 customPair=ids;resetRoute()
}
by('findRail').onclick=applyPair
for(const id of ['fromStation','toStation']){
 by(id).onfocus=e=>e.target.select()
 by(id).oninput=()=>{by('stationNotice').textContent='Press Find Metro route to apply your changes.'}
 by(id).onkeydown=e=>{if(e.key==='Enter')applyPair()}
}
by('getRoad').onclick=async()=>{
 const [a,b]=customPair,from=stations[a],to=stations[b],key=a+'|'+b
 const stamp=++roadRequest
 by('getRoad').disabled=true
 try{
  if(!roadCache.has(key)){
   if(Date.now()-lastRoadCall<1100)throw Error('Wait a second and retry.')
   lastRoadCall=Date.now()
   by('roadNote').textContent='Calculating the drive between station entrances…'
   const points=[from,to].map(s=>s[2]+','+s[1]).join(';')
   const r=await fetch('https://router.project-osrm.org/route/v1/driving/'+points+'?overview=full&geometries=geojson&annotations=duration',{signal:AbortSignal.timeout(15000)})
   if(!r.ok)throw Error()
   roadCache.set(key,roadSample(await r.json(),from,to))
  }
  if(stamp!==roadRequest)return
  customRoad=roadCache.get(key);by('duration').value=customRoad.minutes
  railMode=false;delay=0
  if(source==='live')loadForecast();else render()
 }catch{
  if(stamp===roadRequest)by('roadNote').textContent='Road lookup unavailable. Retry or open driving directions. Metro remains available.'
 }finally{if(stamp===roadRequest)by('getRoad').disabled=false}
}
by('roadMode').onclick=()=>{railMode=false;render()}
by('railMode').onclick=()=>{railMode=true;render()}
by('railTime').onclick=()=>{early=!early;render()}
for(const id of ['access','egress','wait'])by(id).oninput=()=>render()
