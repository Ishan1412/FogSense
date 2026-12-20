// Exercise the actual packaged handler with simulated AWS clients and station data.
// Run python3 package_demo.py before this test. Never sends network requests.
'use strict'
const assert=require('node:assert/strict')
const {createRequire}=require('node:module')
const {run,journey,summarize}=require('../alerts')
const {Resources}=require('../FogSense.json')
const trip={date:'2026-12-18',from:'sonipat',via:'old_delhi',to:'ghaziabad',
 first:'64002-430',second:'64406-560',minimum:5,maximum:15}
const at=time=>Date.parse(trip.date+'T'+time+':00+05:30')
let now=at('08:15'),calls=0,record,board
const messages=[]
// Save only non-sensitive, deterministic fixture output. Never include SDK requests.
const replay=[]
async function capture(time,expected,age){
 const state=JSON.parse((await request('status')).body)
 assert.equal(state.level,expected)
 assert.equal(state.stamp,now-age*60000)
 replay.push({time,delay:state.delay,age,level:state.level,backup:state.level==='room'?null:state.backup,
  message:state.level==='room'&&!messages.length?null:messages.at(-1)})
}
function fixture(eta,second='upcoming'){
 const row=(number,stop,live)=>({train:{number},stop:{...stop,day:1,isHalt:true},live:{...live,startDate:trip.date}})
 return {success:true,meta:{timestamp:new Date(now).toISOString()},data:{station:{code:'DLI'},trains:[
  row('64002',{arrival:'08:35'},{type:'upcoming',expectedArrivalTime:new Date(at(eta)).toISOString()}),
  row('64406',{departure:'09:20'},{type:second})]}}
}
const j=journey(trip,now)
assert.throws(()=>journey({...trip,via:'other'},now))
assert.throws(()=>journey({...trip,minimum:55},now))
assert.throws(()=>journey({...trip,date:'2027-02-29'},Date.parse('2027-03-01T08:15:00+05:30')),/Invalid boarding date/)
assert.throws(()=>journey(trip,at('09:20')))
for(const change of [
 d=>d.data.trains[0].live.startDate='2026-12-17',
 d=>d.data.trains[0].stop.day=2,
 d=>d.data.trains[0].stop.arrival='08:37',
 d=>d.data.trains[0].live.type='scheduled',
 d=>d.data.trains[1].live.type='scheduled',
 d=>d.data.trains.push(d.data.trains[0]),
 d=>d.meta.timestamp=new Date(now-20*60000).toISOString(),
 d=>d.data.station.code='NDLS'
]){
 const data=fixture('08:35');change(data)
 assert.equal(summarize(j,data,now).level,'unknown')
}
assert.equal(summarize(j,fixture('08:35','cancelled'),now).level,'cancelled')
assert.equal(summarize(j,fixture('08:35','departed'),now).level,'departed')
assert.equal(summarize(j,fixture('10:35'),now).backup,'64112')
const noBackup=fixture('09:05')
noBackup.data.trains.push({train:{number:'64903'},stop:{day:1,isHalt:true,departure:'09:30'},
 live:{type:'cancelled',startDate:trip.date}})
const alternative=summarize(j,noBackup,now)
assert.deepEqual(alternative.excluded,['64903-570'])
assert.equal(alternative.backup,'64404')
const incomplete=fixture('09:20')
incomplete.data.trains.pop()
assert.equal(summarize(j,incomplete,now).level,'unknown')
const cancelled=fixture('08:35')
cancelled.data.trains[0].live.type='cancelled'
assert.equal(summarize(j,cancelled,now).level,'firstCancelled')
class Command{constructor(input){this.input=input}}
class Client{
 async send(cmd){
  const p=cmd.input
  const v=p.ExpressionAttributeValues
  switch(cmd.constructor.name){
   case 'GetItemCommand':return {Item:structuredClone(record)}
   case 'PutItemCommand':record=structuredClone(p.Item);break
   case 'DeleteItemCommand':record=undefined;break
   case 'UpdateItemCommand':
    if(record?.id.S!==v[':id'].S||v[':next']&&+record.nextCheck?.N>+v[':now'].N)
     throw Object.assign(new Error(),{name:'ConditionalCheckFailedException'})
    if(v[':next'])record.nextCheck=v[':next']
    else record.lastResult=v[':value']
    break
   case 'PublishCommand':messages.push(p.Message);break
   default:throw Error('Unexpected command')
  }
 }
}
const sdk={DynamoDBClient:Client,SNSClient:Client,GetItemCommand:class GetItemCommand extends Command{},
 PutItemCommand:class PutItemCommand extends Command{},DeleteItemCommand:class DeleteItemCommand extends Command{},
 UpdateItemCommand:class UpdateItemCommand extends Command{},PublishCommand:class PublishCommand extends Command{}}
const code='local-test-code-1234567890'
const localRequire=createRequire(__filename)
const testRequire=name=>name.startsWith('@aws-sdk/')?sdk:localRequire(name)
const mod={exports:{}}
const fetchBoard=async(url,opts)=>{
 assert.equal(url,'https://api.railradar.in/v1/stations/DLI/live?hours=2')
 assert.equal(opts.headers.Authorization,'Bearer fixture')
 calls++
 return {ok:true,json:async()=>board}
}
const worker=Resources.Monitor.Properties
assert.equal(worker.Events.Check.Properties.Schedule,'rate(5 minutes)')
const samPath=process.argv.indexOf('--sam-build')
const source=samPath===-1?worker.InlineCode:require('node:fs').readFileSync(process.argv[samPath+1],'utf8')
assert.equal(source,worker.InlineCode,'SAM output must match the packaged alert handler')
const build=new Function('module','require','process','fetch','Date',source)
build(mod,testRequire,{env:{WATCH_CODE:code,RAILRADAR_API_KEY:'fixture'}},fetchBoard,class extends Date{static now(){return now}})
const {handler}=mod.exports
const request=action=>handler({httpMethod:'POST',headers:{'X-Watch-Code':code},body:JSON.stringify({action,trip})})
const tick=()=>handler({source:'aws.events','detail-type':'Scheduled Event'})
async function test(){
 assert.equal((await handler({})).statusCode,403)
 const post=(body,secret=code)=>handler({httpMethod:'POST',headers:{'x-watch-code':secret},body})
 assert.equal((await post('{"action":"start"}','x'.repeat(code.length))).statusCode,403)
 for(const body of ['{','null','[]','{"action":"tick"}','{"action":"start","trip":null}',
                    JSON.stringify({action:'start',trip:{...trip,date:[trip.date]}}),' '.repeat(1501)]){
  const result=await post(body)
  assert.equal(result.statusCode,400,'Malformed request must be rejected: '+body.slice(0,50))
 }
 assert.equal(record,undefined)
 assert.equal(calls,0)
 assert.equal(messages.length,0)
 assert.equal((await request('start')).statusCode,200)
 assert.equal((await request('start')).statusCode,400)
 assert.equal(calls,0)
 now=at('08:20');board=fixture('08:35')
 await tick();assert.equal(messages.length,0)
 await capture('08:20','room',0)
 now=at('08:25');board=fixture('09:05')
 board.meta.timestamp=new Date(now-12*60000).toISOString()
 await Promise.all([tick(),tick()]);assert.equal(calls,2)
 assert.equal(messages.length,1);assert.match(messages[0],/Tight connection.*64903/)
 await capture('08:25','tight',12)
 now=at('08:30');await tick();assert.equal(messages.length,1)
 now=at('08:35');board=fixture('09:20')
 board.meta.timestamp=new Date(now-2*60000).toISOString()
 await tick();assert.equal(messages.length,2);assert.match(messages[1],/Likely missed.*64404/)
 assert.equal(JSON.parse((await request('status')).body).level,'miss')
 await capture('08:35','miss',2)
 now=at('08:40');board=undefined;await tick()
 assert.equal(messages.length,3);assert.match(messages[2],/unavailable/)
 now=at('08:45');board=fixture('08:45');await tick()
 assert.equal(messages.length,4);assert.match(messages[3],/Time to change/)
 await capture('08:45','room',0)
 now=at('09:20');await tick();assert.equal(calls,6)
 await request('stop');assert.equal(record,undefined)
 await tick();assert.equal(calls,6)
 assert.equal((await run('check',trip,{board:async()=>{throw Error('offline')}},at('08:55'))).level,'unknown')
 const snapshot={trip,steps:replay}
 if(process.argv.includes('--record'))require('node:fs').writeFileSync(__dirname+'/../transit/replay.json',JSON.stringify(snapshot)+'\n')
 else assert.deepEqual(snapshot,require('../transit/replay.json'),'Verify alert changes before re-recording the example')
 if(samPath!==-1)console.log('SAM Monitor handler matched the four replay steps. AWS clients simulated.')
 console.log('Simulated email sequence (no delivery):')
 for(const m of messages)console.log(m)
 console.log('Passed board matching, cancellation, stale data, auth, scheduling, duplicate checks, fallback, recovery, expiry and stop.')
}
test().catch(e=>{console.error(e);process.exitCode=1})
