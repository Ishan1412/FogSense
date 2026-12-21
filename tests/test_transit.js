'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const graph=require('../transit/network.json')
const feed=require('../transit/suburban.json')
const {route,plan,next}=require('../transit/router')(graph)
const {suburbanIndex,transferRisk,backupServices}=require('../transit/connections')
const roadSample=require('../transit/road')
const day='2026-12-18'
const raw=fs.readFileSync(__dirname+'/../index.html','utf8')
for(const name of fs.readdirSync(__dirname+'/../transit').filter(n=>/\.(js|html|css|json)$/.test(n))){
 assert(raw.includes(fs.readFileSync(__dirname+'/../transit/'+name,'utf8').trim()),'Run python3 transit/embed.py after editing '+name)
}
assert.equal(Object.keys(graph.stations).length,288)
assert.deepEqual(feed,require('../release/sample.json'))
for(const id of Object.keys(graph.stations)){
 if(id==='vaishali')continue
 for(const [start,finish] of [['vaishali',id],[id,'vaishali']]){
  const path=route(start,finish,450,day)
  assert(path, start+' → '+finish)
  let last=450*60,place=start
  for(const leg of path.legs){
   assert.equal(graph.places[leg.from],place)
   assert(leg.start>=last&&leg.end>=leg.start)
   last=leg.end;place=graph.places[leg.to]
  }
  assert.equal(place,finish)
 }
}
const input={from:'vaishali',to:'govind_puri',first:420,deadline:540,buffer:10,access:5,egress:12,date:day}
const {latest,earliest}=plan(input)
assert.equal(latest.start,448)
assert.equal(latest.arrival,530)
assert.deepEqual(earliest.legs.filter(l=>l.line).map(l=>l.line),['blue_branch','pink','violet'])
assert.equal(plan({...input,first:449}).latest,null)
assert(plan({...input,full:true}).latest.start<latest.start)
assert(!route('vaishali','govind_puri',100,'2028-01-01'))
assert.equal(next([[10,20,4],[30]],15,false),17)
assert.equal(next([[10,20,4],[30]],19,false),30)
assert.equal(next([[30]],31,false),Infinity)
const {services,options}=suburbanIndex(feed)
const rows=services(day)
const optionsFor=(a,b)=>options(rows,a,b,0,1440)
const a=optionsFor('sonipat','old_delhi').find(r=>r.train==='F102')
const second=optionsFor('old_delhi','ghaziabad')
const b=second.find(r=>r.train==='F201')
const report={arrival:a.arrive,departure:b.start,delay:30,age:12,minimum:5,maximum:15,now:495,cancelled:false}
const risk=transferRisk(report)
assert.deepEqual([risk.level,risk.slack,risk.ready],['tight',-5,565])
assert.equal(backupServices(second,b,risk)[0].train,'F202')
const miss=transferRisk({...report,delay:45,age:2})
assert.equal(miss.level,'miss')
assert.equal(backupServices(second,b,miss)[0].train,'F203')
assert.equal(transferRisk({...report,delay:0,age:0}).level,'room')
assert.equal(transferRisk({...report,delay:0,age:20}).level,'stale')
assert.equal(transferRisk({...report,now:560}).level,'past')
assert.equal(transferRisk({...report,cancelled:true}).level,'cancelled')
assert.equal(backupServices([],b,risk).length,0)
// A weekday train crosses midnight and appears on the next day's board.
const overnightIndex=suburbanIndex({...feed,trips:[
 ['N1','1111100',[['ghaziabad',1430,1430],['sahibabad',1450,1452],['old_delhi',1470,1470]]]
]})
const nightRows=overnightIndex.services(day)
const late=nightRows.find(r=>r.from==='ghaziabad'&&r.to==='old_delhi')
assert.equal(late.arrive,1470)
const continuation=overnightIndex.services('2026-12-19')
assert.deepEqual(continuation.filter(r=>r.start<1440).map(r=>[r.start,r.arrive,r.serviceDate]),[[12,30,day]])
assert.equal(overnightIndex.services('2026-12-20').some(r=>r.start<1440),false)
assert.equal(services('2028-01-02').length,0)
assert.equal(services('2026-12-20').length,rows.length)
const drive=roadSample({code:'Ok',routes:[{geometry:{coordinates:[[77,28],[78,29],[79,30]]},duration:1200,distance:12345,legs:[{annotation:{duration:[300,900]}}]}]},['A',28,77],['B',30,79])
assert.deepEqual(drive.stops[1].slice(1),[29,78,.25])
assert.equal(drive.minutes,20)
assert.throws(()=>roadSample({code:'NoRoute'}))
console.log('Passed 574 Metro paths, schedules, calendars, midnight service, transfer risks, backups and road sampling')

// Keep the UI and Lambda trace in sync, including the first possible backup.
const replay=require('../transit/replay.json')
for(const step of replay.steps){
 const [hh,mm]=step.time.split(':').map(Number)
 const r=transferRisk({...report,delay:step.delay,age:step.age,now:hh*60+mm})
 assert.equal(r.level,step.level)
 if(step.backup)assert.equal(backupServices(second,b,r)[0].train,step.backup)
}
const {fallback}=require('../transit/router')(graph)
const alt=(start,pace=70)=>fallback(feed.stops.old_delhi,feed.stops.ghaziabad,start,day,pace)
assert.equal(alt(560).arrival,665)
assert(alt(560,50).arrival>=alt(560).arrival)
assert.equal(alt(1439),null)
assert.equal(alt(2000).dayOffset,1440)
assert.equal(fallback(feed.stops.sonipat,feed.stops.old_delhi,560,day),null)
assert.equal(fallback(feed.stops.old_delhi,feed.stops.ghaziabad,560,'2028-01-01'),null)
const {stationOutlook}=require('../transit/connections')
const wx={hourly_units:{visibility:'m'},hourly:{time:['2026-12-18T23:00','2026-12-19T00:00','2026-12-19T02:00'],visibility:[450,0,1200]}}
assert.deepEqual(stationOutlook(wx,'2026-12-19T00:00').map(h=>h.metres),[450,0,null,1200])
assert.equal(stationOutlook(wx,'2026-12-18T10:00'),null)
assert.equal(stationOutlook({...wx,hourly_units:{visibility:'km'}},'2026-12-19T00:00'),null)
console.log('Passed replay parity, Metro alternatives, walking speeds and midnight visibility checks')

const {connectionReminder}=require('../transit/connections')
const checkAt=Date.parse(day+'T08:50:00+05:30')
const reminder=connectionReminder(day,a,b,'Old Delhi',checkAt-1000)
assert(reminder.includes('DTSTART:20261218T035000Z\r\nDTEND:20261218T035100Z'))
assert(reminder.includes('TRIGGER:-PT30M\r\n'))
assert.equal(connectionReminder(day,a,b,'Old Delhi',checkAt),null)
const overnight=connectionReminder(day,a,{...b,start:1455},'Old Delhi, '+ 'दिल्ली'.repeat(15),checkAt)
assert(overnight.includes('DTSTART:20261218T184500Z'))
assert(overnight.includes('Old Delhi\\,'))
assert(overnight.split('\r\n').every(line=>Buffer.byteLength(line)<=75))
assert(overnight.replaceAll('\r\n ','').includes('दिल्ली'.repeat(15)))
console.log('Passed train reminder timing, midnight, escaping and UTF-8 line limits')

const {suburbanRuns,delayChoice}=require('../transit/connections')
const {findJourneys}=require('../transit/finder')
const idx=suburbanIndex(feed)
const runs=suburbanRuns(feed.trips)
assert.equal(runs.length,15)
assert.deepEqual(idx.services('2026-02-31'),[])
assert.deepEqual(idx.services('2027-02-29'),[])
const record=(id,days,stops)=>[id,days,stops.map(([name,t])=>[name,t,t])]
const baseTrain=record('100','1111111',[['A',10],['B',15]])
const change=(station,minute,days='1111111')=>record('100',days,[[station,minute],['C',70]])
for(const r of [change('B',14),change('B',26),change('B',17,'0000011'),change('D',16)])assert.equal(suburbanRuns([baseTrain,r]).length,2)
assert.deepEqual(suburbanRuns([change('B',16),baseTrain])[0][2][1],['B',15,16])
const find=(fields={})=>findJourneys(rows,{from:'sonipat',to:'ghaziabad',after:390,...fields})
const directTrips=find({to:'old_delhi',mode:'direct'})
const direct=directTrips[0]
assert.deepEqual([direct.one.train,direct.start,direct.arrive,direct.two],['F101',412,492,null])
assert.equal(idx.stops(direct.one).length,4)
assert.deepEqual(idx.stops(direct.one)[1],{id:'narela',arrive:431,leave:432})
assert.equal(directTrips.length,4)
assert.equal(find({mode:'direct'}).length,0)
assert.equal(find({before:606}).length,0)
assert.equal(find({before:607}).length,3)
assert.equal(find({after:420,mode:'late'})[0].start,533)
assert.equal(find({to:'sonipat'}).length,0)
assert.equal(find({walk:0}).length,0)
for(const [reserve,service,slack] of [[0,'F201',25],[25,'F201',25],[26,'F202',35],[45,'F203',55]]){
 const trip=find({after:420,reserve}).find(t=>t.one.train==='F102')
 assert.ok(trip,'F102 should have a connection with '+reserve+' minutes in reserve')
 assert.equal(trip.two.train,service)
 assert.equal(trip.tolerance,slack)
}
assert(findJourneys(nightRows,{from:late.from,to:late.to,after:late.start,before:late.arrive,mode:'direct'}).some(x=>x.start===late.start))
for(const [from,to] of [['narela','ghaziabad'],['sonipat','ghaziabad'],['ghaziabad','sonipat'],['sahibabad','narela'],['old_delhi','sonipat']]){
 const trips=find({from,to,walk:12,reserve:15})
 assert(trips.length>0,from+' to '+to)
 const seen=new Set()
 for(const t of trips){
  const key=t.one.train+'-'+t.start
  assert(!seen.has(key));seen.add(key)
  if(!t.two)continue
  assert(t.one.to===t.two.from&&t.two.train!==t.one.train&&t.wait>=32&&t.wait<=180)
  const path=idx.stops(t.one).slice(0,-1).concat(idx.stops(t.two)).map(s=>s.id)
  assert.equal(new Set(path).size,path.length)
 }
}
const alternatives=second.filter(r=>r.start>b.start)
const trial=(delay,cancelled=false,options=alternatives)=>delayChoice(a,b,options,{now:495,delay,maximum:15,allowance:0,cancelled})
assert.equal(trial(25).next.train,'F201')
assert.equal(trial(26).next.train,'F202')
assert.equal(trial(36).next.train,'F203')
assert.equal(trial(0,true).next.train,'F202')
assert.equal(trial(0,true,[]).next,undefined)
console.log('Passed through trains, transfer search, deadlines, delay margins, overnight trips and alternate trains')
const {railForecast}=require('../transit/finder')
const readings=railForecast([wx,wx,wx],[{at:1410},{at:1440},{at:1470}],day)
assert.deepEqual(readings,[230,0,null])
assert.equal(railForecast([wx],[{at:1260},{at:1440}],day),null)
assert.deepEqual(railForecast([{...wx,hourly_units:{visibility:'km'}}],[{at:1440}],day),[null])
console.log('Passed per-station forecast interpolation, midnight and missing data')

const laterPick=trial(120)
assert.equal(laterPick.next.train,'F205')
assert.equal(laterPick.next.arrive,729)
// An express can overtake a local. Prefer the earliest arrival even if it leaves later.
const express=[{train:'Local',start:655,arrive:740},{train:'Express',start:666,arrive:725}]
assert.deepEqual(backupServices(express,b,{ready:650}).map(r=>r.train),['Express','Local'])
assert.equal(trial(120,false,express).next.train,'Express')
console.log('Passed faster later departures in the backup list and delay preview')
