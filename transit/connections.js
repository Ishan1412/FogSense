// Times are minutes relative to the boarding date in IST. Keep GTFS hour 24+.
function suburbanIndex(feed){
 const {trips}=feed
 const offsetDay=(date,d)=>new Date(Date.parse(date+'T00:00:00Z')+d*86400000).toISOString().slice(0,10)
 function services(date){
  const rows=[]
  for(const shift of [-1,0,1,2]){
   const day=offsetDay(date,shift)
   if(day<feed.start||day>feed.end)continue
   const column=(new Date(day+'T00:00:00Z').getUTCDay()+6)%7
   for(const [train,days,seq] of trips){
    if(days[column]!=='1')continue
    for(let i=0;i<seq.length-1;i++){
     const start=seq[i][2]+1440*shift
     if(start<0||start>=4320)continue
     for(let j=i+1;j<seq.length;j++){
      const arrive=seq[j][1]+1440*shift
      if(seq[i][0]!==seq[j][0]&&arrive>start)rows.push({train,serviceDate:day,from:seq[i][0],to:seq[j][0],start,arrive})
     }
    }
   }
  }
  return rows.sort((a,b)=>a.start-b.start||a.arrive-b.arrive)
 }
 function options(rows,from,to,min,max,exclude){
  const seen=new Set()
  return rows.filter(r=>{
   const key=r.train+'-'+r.start
   if(r.from!==from||r.to!==to||r.start<min||r.start>=max||r.train===exclude||seen.has(key))return false
   seen.add(key);return true
  })
 }
 return {services,options}
}
function transferRisk({arrival,departure,delay,age,minimum,maximum,now,cancelled}){
 const stale=age>=20
 const allowance=Math.min(20,Math.floor(age/10)*5)
 const eta=arrival+delay
 const earliest=Math.max(now,eta+minimum)
 const ready=Math.max(now,eta+maximum+allowance)
 const slack=departure-ready
 let level='room'
 if(cancelled)level='cancelled'
 else if(now>=departure)level='past'
 else if(earliest>=departure)level='miss'
 else if(slack<5)level='tight'
 else if(stale)level='stale'
 return {level,eta,earliest,ready,allowance,slack,stale}
}
function backupServices(rows,booked,risk){
 return rows.filter(r=>r.start>booked.start&&r.start>=risk.ready+5&&r.start<booked.start+1441).slice(0,3)
}
// Only match unambiguous railway stations, never a nearby Metro station.
const boardCodes=Object.freeze({
 old_delhi:'DLI',new_delhi:'NDLS',ghaziabad:'GZB',hazrat_nizamuddin:'NZM',
 shakur_basti:'SSB',tilak_bridge:'TKJ',sonipat:'SNP',sahibabad:'SBB',
 adarsh_nagar:'ANDI',patel_nagar:'PTNR',sadar_bazar:'DSB'
})
if(typeof module!=='undefined')module.exports={boardCodes,suburbanIndex,transferRisk,backupServices}
