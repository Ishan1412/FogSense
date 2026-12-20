// Each platform has its own clock. Transfers are explicit directed walks from GTFS.
function createRouter(graph){
 const {stations,places,lines,walks}=graph
 const board=places.map(()=>[]),platforms=new Map()
 places.forEach((key,i)=>{
  if(!platforms.has(key))platforms.set(key,[])
  platforms.get(key).push(i)
 })
 for(const [line,seq,days] of lines){
  seq.slice(0,-1).forEach(([p],j)=>board[p].push({line,seq,days,j}))
 }
 // A frequency is an interval, not a promise about a particular train.
 function next(slots,ready,full){
  let next=Infinity
  for(const [start,end,interval] of slots){
   if(start>=next)break
   if(!interval){
    if(start>=ready)next=start
   }else if(ready<end){
    const t=ready<=start?start:ready+Math.ceil(interval*(full?1:.5))
    if(t<end)next=Math.min(next,t)
   }
  }
  return next
 }
 function route(from,to,minute,date,full=false){
  if(!platforms.has(from)||!platforms.has(to)||from===to||!Number.isInteger(minute)||minute<0||minute>=1440)return null
  const dow=new Date(date+'T00:00:00Z').getUTCDay()
  if(!Number.isInteger(dow)||date<graph.version||date>graph.expires)return null
  const day=dow===0?2:dow===6?1:0
  const best=new Float64Array(places.length).fill(Infinity)
  const prev=[],open=new Set()
  function relax(p,t,leg){
   if(t>=best[p]||t>=86400)return
   best[p]=t;prev[p]=leg;open.add(p)
  }
  for(const id of platforms.get(from))relax(id,minute*60,null)
  while(open.size){
   let p
   for(const id of open)if(p===undefined||best[id]<best[p])p=id
   open.delete(p)
   if(places[p]===to){
    const legs=[]
    for(let step=prev[p];step;step=prev[step.from])legs.unshift(step)
    return {legs,exit:Math.ceil(best[p]/60)}
   }
   const t=best[p]
   for(const [dest,duration] of walks[p]||[])relax(dest,t+duration,{from:p,to:dest,start:t,end:t+duration})
   for(const {line,seq,days,j} of board[p]){
    const offset=seq[j][1]
    const origin=next(days[day],t-offset,full)
    if(!Number.isFinite(origin))continue
    for(let k=j+1;k<seq.length;k++){
     const [dest,dt]=seq[k],end=origin+dt
     if(end>=best[dest])continue
     relax(dest,end,{from:p,to:dest,line,start:origin+offset,end,via:seq.slice(j,k+1).map(([s])=>places[s]),direction:places[seq[seq.length-1][0]]})
    }
   }
  }
  return null
 }
 function plan({from,to,first,deadline,buffer,access,egress,date,full}){
  const journey=start=>{
   const r=route(from,to,start+access,date,full)
   if(!r)return null
   const arrival=r.exit+egress
   if(arrival>=1440)return null
   return {...r,start,arrival,fits:arrival+buffer<=deadline}
  }
  const earliest=journey(first)
  if(!earliest?.fits)return {earliest,latest:null}
  // For a fixed service day the earliest reachable arrival is non-decreasing.
  let lo=first,hi=deadline-buffer-access-egress,latest=earliest
  while(lo<hi){
   const mid=Math.ceil((lo+hi)/2),r=journey(mid)
   if(r?.fits){lo=mid;latest=r}else hi=mid-1
  }
  return {earliest,latest}
 }
 // A rail stop and a Metro station can share a name while being kilometres apart.
 // Include both outdoor legs and reject trains that have already passed.
 function nearby([,lat,lon]){
  return Object.entries(stations).map(([id,[name,x,y]])=>{
   const metres=Math.round(111195*Math.hypot(lat-x,(lon-y)*Math.cos((lat+x)*Math.PI/360)))
   return {id,name,metres}
  }).filter(s=>s.metres<=3000).sort((a,b)=>a.metres-b.metres).slice(0,3)
 }
 function fallback(origin,destination,ready,day,pace=70){
  if(!Number.isInteger(ready)||ready<0||!Number.isFinite(pace)||pace<=0)return null
  const date=new Date(Date.parse(day+'T00:00Z')+Math.floor(ready/1440)*86400000).toISOString().slice(0,10)
  const first=ready%1440
  const starts=nearby(origin),ends=nearby(destination)
  let best=null
  for(const a of starts)for(const b of ends){
   const access=5+Math.ceil(a.metres*1.3/pace)
   const egress=3+Math.ceil(b.metres*1.3/pace)
   const path=route(a.id,b.id,first+access,date,true)
   if(!path||!path.legs.some(leg=>leg.line)||path.exit+egress>=1440)continue
   const arrival=ready-first+path.exit+egress
   if(!best||arrival<best.arrival)best={a,b,access,egress,arrival,legs:path.legs,dayOffset:ready-first}
  }
  return best
 }
 return {route,plan,next,fallback}
}
if(typeof module!=='undefined')module.exports=createRouter
