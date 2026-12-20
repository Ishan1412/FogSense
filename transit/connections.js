// Times are minutes relative to the boarding date in IST. Keep GTFS hour 24+.
// The snapshot splits many through trains into segments at junctions.
// Only join an unambiguous continuation within the same GTFS service day.
function suburbanRuns(records){
 const sorted=records.slice().sort((a,b)=>a[0].localeCompare(b[0])||a[2][0][2]-b[2][0][2])
 const runs=[]
 for(const [number,days,seq] of sorted){
  const last=runs.at(-1),before=last?.[2].at(-1),after=seq[0]
  const dwell=after[2]-before?.[1]
  if(last&&last[0]===number&&last[1]===days&&before[0]===after[0]&&dwell>=0&&dwell<=10&&
     !seq.slice(1).some(stop=>last[2].some(s=>s[0]===stop[0]))){
   last[2].pop()
   last[2].push([before[0],before[1],after[2]],...seq.slice(1))
  }else runs.push([number,days,seq.slice()])
 }
 return runs
}
function suburbanIndex(feed){
 const trips=suburbanRuns(feed.trips)
 const offsetDay=(date,d)=>new Date(Date.parse(date+'T00:00:00Z')+d*86400000).toISOString().slice(0,10)
 function services(date){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<feed.start||date>feed.end||
     !Number.isFinite(Date.parse(date+'T00:00Z'))||offsetDay(date,0)!==date)return []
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
      if(seq[i][0]!==seq[j][0]&&arrive>start)rows.push({train,serviceDate:day,from:seq[i][0],to:seq[j][0],start,arrive,seq,i,j})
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
 function stops(row){
  const offset=row.start-row.seq[row.i][2]
  return row.seq.slice(row.i,row.j+1).map(([id,a,d])=>({id,arrive:a+offset,leave:d+offset}))
 }
 return {services,options,stops}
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
 return rows.filter(r=>r.start>booked.start&&r.start>=risk.ready+5&&r.start<booked.start+1441)
  .sort((a,b)=>a.arrive-b.arrive||a.start-b.start).slice(0,3)
}
// Evaluate a hypothetical delay without overwriting an observed report.
// 'later' is already filtered against known cancelled/departed services.
function delayChoice(one,two,later,{now,delay,maximum,allowance,cancelled}){
 const ready=Math.max(now,one.arrive+delay+maximum+allowance)
 const next=!cancelled&&two.start>=ready+5?two:backupServices(later,two,{ready})[0]
 return {ready,next,limit:next?next.start-one.arrive-maximum-allowance-5:null}
}
// Only match unambiguous railway stations, never a nearby Metro station.
const boardCodes=Object.freeze({
 old_delhi:'DLI',new_delhi:'NDLS',ghaziabad:'GZB',hazrat_nizamuddin:'NZM',
 shakur_basti:'SSB',tilak_bridge:'TKJ',sonipat:'SNP',sahibabad:'SBB',
 adarsh_nagar:'ANDI',patel_nagar:'PTNR',sadar_bazar:'DSB'
})
function stationOutlook(data,stamp){
 const {time,visibility}=data?.hourly||{}
 const origin=Date.parse(stamp+'Z')
 if(!Number.isFinite(origin)||!Array.isArray(time)||!Array.isArray(visibility)||data?.hourly_units?.visibility!=='m')return null
 const hours=[-1,0,1,2].map(step=>{
  const key=new Date(origin+step*3600000).toISOString().slice(0,16)
  const v=visibility[time.indexOf(key)]
  return {stamp:key,metres:Number.isFinite(v)&&v>=0?Math.round(v):null}
 })
 return hours[1].metres===null?null:hours
}
// Keep the event tied to the booked departure, including an overnight change.
// The calendar, not this web page, delivers the optional 30-minute warning.
function connectionReminder(date,one,two,station,now=Date.now()){
 const start=Date.parse(date+'T00:00:00+05:30')+two.start*60000
 if(!Number.isFinite(start)||start-30*60000<=now)return null
 const utc=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const escapeText=s=>s.replace(/([\\,;])/g,'\\$1').replace(/\r\n?|\n/g,'\\n')
 // iCalendar lines are limited by UTF-8 byte count, including continuation spaces.
 const encoder=new TextEncoder()
 function fold(line){
  let out='',bytes=0
  for(const ch of line){
   const n=encoder.encode(ch).length
   if(bytes+n>75){out+='\r\n ';bytes=1}
   out+=ch;bytes+=n
  }
  return out
 }
 const check=escapeText('Check #'+one.train+' and #'+two.train+' at '+station+' on NTES.')
 return [
  'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FogSense//Rail connection//EN',
  'BEGIN:VEVENT','UID:'+utc(start)+'-'+one.train+'-'+two.train+'@fogsense.local',
  'DTSTAMP:'+utc(now),'DTSTART:'+utc(start),'DTEND:'+utc(start+60000),
  'SUMMARY:'+escapeText('FogSense · #'+two.train+' departs '+station),
  'DESCRIPTION:'+check+' Timetable only. https://enquiry.indianrail.gov.in/mntes/',
  'TRANSP:TRANSPARENT','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-PT30M',
  'DESCRIPTION:'+check,'END:VALARM','END:VEVENT','END:VCALENDAR',''
 ].map(fold).join('\r\n')
}
if(typeof module!=='undefined')module.exports={boardCodes,suburbanRuns,suburbanIndex,transferRisk,backupServices,delayChoice,stationOutlook,connectionReminder}
