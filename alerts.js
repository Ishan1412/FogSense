// Private, single-traveller monitor. The browser never supplies a recipient or a feed URL.
'use strict'
const {randomUUID,timingSafeEqual}=require('node:crypto')
const {boardCodes,suburbanIndex,transferRisk,backupServices}=require('./transit/connections')
const feed=require('./transit/suburban.json')
const index=suburbanIndex(feed)
const minute=60000
const clock=m=>new Date(m*minute).toISOString().slice(11,16)
const title={room:'Time to change',tight:'Tight connection',miss:'Likely missed connection',
 cancelled:'Connecting train cancelled',firstCancelled:'First train cancelled',departed:'Connection departed',
 unknown:'Train update unavailable',stale:'Old station update'}
class InputError extends Error {}
function journey(input,now){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new InputError('Invalid journey.')
 const {date,from,via,to,first,second,minimum,maximum}=input
 if(![date,from,via,to,first,second].every(v=>typeof v==='string')||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)||!Object.hasOwn(boardCodes,via)||date<feed.start||date>feed.end||
    !Number.isInteger(minimum)||!Number.isInteger(maximum)||minimum<1||minimum>90||maximum<minimum||maximum>120)
  throw new InputError('Check your date, supported interchange and walking times.')
 const utc=Date.parse(date+'T00:00:00Z')
 if(!Number.isFinite(utc)||new Date(utc).toISOString().slice(0,10)!==date)throw new InputError('Invalid boarding date.')
 const base=Date.parse(date+'T00:00:00+05:30')
 const rows=index.services(date)
 const key=r=>r.train+'-'+r.start
 const one=index.options(rows,from,via,0,1440).find(r=>key(r)===first)
 const onward=one&&index.options(rows,via,to,one.arrive+1,one.arrive+1441,one.train)
 const two=onward?.find(r=>key(r)===second)
 if(!two||to===from)throw new InputError('Choose two connecting trains in the loaded timetable.')
 const end=base+two.start*minute
 if(now>=end||end-now>48*3600000)throw new InputError('Choose a connection departing in the next 48 hours.')
 const later=index.options(rows,via,to,two.start+1,two.start+1441,one.train)
 return {base,one,two,minimum,maximum,end,later,code:boardCodes[via],via:feed.stops[via][0]}
}
async function getBoard(code){
 const key=process.env.RAILRADAR_API_KEY
 if(!key)throw new InputError('RailRadar is not configured on this server.')
 const r=await fetch('https://api.railradar.in/v1/stations/'+code+'/live?hours=2',{
  headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(6500)})
 if(!r.ok)throw new Error('RailRadar HTTP '+r.status)
 return r.json()
}
function summarize(j,board,now){
 const {one,two,minimum,maximum,base}=j
 const stamp=Date.parse(board?.meta?.timestamp)
 const age=Math.floor((now-stamp)/minute)
 const valid=board?.success===true&&board.data?.station?.code===j.code&&
  Array.isArray(board.data.trains)&&Number.isFinite(age)&&age>=-1&&age<20
 function find(row,field,m){
  if(!valid)return
  const hits=board.data.trains.filter(t=>String(t?.train?.number)===row.train&&t.live?.startDate===row.serviceDate&&
   t.stop?.isHalt===true&&t.stop[field]===clock(m)&&
   Date.parse(row.serviceDate+'T00:00:00+05:30')+(t.stop.day-1)*86400000===base+Math.floor(m/1440)*86400000)
  if(hits.length===1)return hits[0].live
 }
 const a=find(one,'arrival',one.arrive),b=find(two,'departure',two.start)
 const eta=typeof a?.expectedArrivalTime==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(a.expectedArrivalTime)
  ?Date.parse(a.expectedArrivalTime):NaN
 const secondLive=['upcoming','at-station','cancelled','departed'].includes(b?.type)
 const delay=Math.round((eta-base)/minute)-one.arrive
 const usable=['upcoming','at-station','departed'].includes(a?.type)&&Number.isFinite(delay)&&delay>=-60&&delay<=720
 let level='unknown',risk,backup
 const excluded=[]
 if(a?.type==='cancelled')level='firstCancelled'
 else if(usable){
  risk=transferRisk({arrival:one.arrive,departure:two.start,delay,age:Math.max(0,age),
   minimum,maximum,now:Math.floor((now-base)/minute),cancelled:b?.type==='cancelled'})
  level=risk.level
  if(b?.type==='departed')level='departed'
  if(!secondLive)level='unknown'
  const available=j.later.filter(r=>{
   if(!['cancelled','departed'].includes(find(r,'departure',r.start)?.type))return true
   excluded.push(r.train+'-'+r.start)
   return false
  })
  backup=backupServices(available,two,risk)[0]
 }else if(b?.type==='cancelled')level='cancelled'
 else if(b?.type==='departed')level='departed'
 const detail=[(title[level]||'Check departure')+'.',j.via+' · #'+one.train+' → #'+two.train+' at '+clock(two.start)+' IST.',
  risk?'Expected arrival '+clock(risk.eta)+'. Walk '+minimum+'–'+maximum+' min.':'',
  level==='unknown'?'No reliable match for both trains. Check the station display.':'',
  backup&&level!=='room'&&level!=='unknown'?'Timetable option #'+backup.train+' at '+clock(backup.start)+(backup.start>=1440?' (next day)':'')+'.':'',
  'Verify before boarding.'].filter(Boolean).join(' ')
 return {level,detail,delay:risk?delay:null,stamp:valid?stamp:null,cancelled:b?.type==='cancelled',
  secondLive,excluded,backup:level==='unknown'?null:backup?.train||null}
}
async function check(j,now,board){
 if(now<j.end-60*minute)return {level:'waiting',detail:'Monitoring starts at '+clock(j.two.start-60)+' IST, one hour before departure.'}
 let data
 try{data=await board(j.code)}catch(e){
  if(e instanceof InputError)throw e
  console.warn('Station board unavailable')
 }
 return summarize(j,data,now)
}

// One private watch per stack. A conditional lease prevents overlapping ticks.
async function run(action,input,io,now=Date.now()){
 if(action==='stop'){await io.remove();return {detail:'Email watch stopped.'}}
 if(action==='status'){
  const w=await io.read()
  return w&&w.end>now?{...w.result,trip:w.trip}:{detail:'No active email watch.'}
 }
 if(action==='check'){
  const j=journey(input,now)
  if(now<j.end-60*minute)return {detail:'Check again in the hour before departure. No live request made.'}
  return check(j,now,io.board)
 }
 let w
 if(action==='start'){
  const j=journey(input,now)
  const active=await io.read()
  if(active?.end>now)throw new InputError('A watch is active. Stop it before starting another.')
  w={id:randomUUID(),trip:input,end:j.end,expires:Math.ceil(j.end/1000),next:j.end-60*minute,
   result:{level:'waiting',detail:'Monitoring starts at '+clock(j.two.start-60)+' IST, one hour before departure.'}}
  await io.save(w,now)
 }else if(action==='tick')w=await io.read()
 else throw new InputError('Unknown action.')
 if(!w||now>=w.end||now<w.next)return w?.result
 if(!await io.claim(w.id,now))return {detail:'Another check is in progress.'}
 const j=journey(w.trip,now)
 const result=await check(j,now,io.board)
 const changed=w.result.level!==result.level||(result.level!=='room'&&w.result.backup!==result.backup)
 const notify=changed&&(result.level!=='room'||w.result.level!=='waiting')
 if(notify&&await io.current(w.id))await io.publish(result.detail)
 await io.finish(w.id,result)
 return result
}

function awsIO(){
 const {DynamoDBClient,PutItemCommand,GetItemCommand,UpdateItemCommand,DeleteItemCommand}=require('@aws-sdk/client-dynamodb')
 const {SNSClient,PublishCommand}=require('@aws-sdk/client-sns')
 const db=new DynamoDBClient({})
 const sns=new SNSClient({})
 const TableName=process.env.WATCH_TABLE,Key={owner:{S:'private'}}
 async function read(){
  const w=(await db.send(new GetItemCommand({TableName,Key,ConsistentRead:true}))).Item
  if(!w)return
  return {...JSON.parse(w.payload.S),id:w.id.S,result:JSON.parse(w.lastResult.S)}
 }
 async function update(id,expression,values,condition=''){
  try{
   await db.send(new UpdateItemCommand({TableName,Key,UpdateExpression:expression,
    ConditionExpression:'id = :id'+condition,ExpressionAttributeValues:{':id':{S:id},...values}}))
   return true
  }catch(e){if(e.name==='ConditionalCheckFailedException')return false;throw e}
 }
 return {board:getBoard,read,current:async id=>(await read())?.id===id,
  save:(w,now)=>db.send(new PutItemCommand({TableName,Item:{...Key,id:{S:w.id},payload:{S:JSON.stringify(w)},
    lastResult:{S:JSON.stringify(w.result)},expires:{N:String(w.expires)}},
   ConditionExpression:'attribute_not_exists(#pk) OR expires <= :now',ExpressionAttributeNames:{'#pk':'owner'},ExpressionAttributeValues:{':now':{N:String(Math.floor(now/1000))}}})),
  remove:()=>db.send(new DeleteItemCommand({TableName,Key})),
  claim:(id,now)=>update(id,'SET nextCheck = :next',{':now':{N:String(now)},':next':{N:String(now+4*minute)}},
    ' AND (attribute_not_exists(nextCheck) OR nextCheck <= :now)'),
  finish:(id,result)=>update(id,'SET lastResult = :value',{':value':{S:JSON.stringify(result)}}),
  publish:Message=>sns.send(new PublishCommand({TopicArn:process.env.ALERT_TOPIC,Subject:'FogSense train update',Message}))}
}
const response=(statusCode,value)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(value)})
async function handler(event){
 if(event.source==='aws.events'&&event['detail-type']==='Scheduled Event')return run('tick',{},awsIO())
 const actual=Buffer.from(Object.entries(event.headers||{}).find(([key])=>key.toLowerCase()==='x-watch-code')?.[1]||'')
 const expected=Buffer.from(process.env.WATCH_CODE||'')
 if(expected.length<24||actual.length!==expected.length||!timingSafeEqual(actual,expected))
  return response(403,{detail:'Enter the private watch code for this deployment.'})
 try{
  if(event.httpMethod!=='POST'||event.isBase64Encoded||typeof event.body!=='string'||event.body.length>1500)throw new InputError('Invalid request.')
  let request
  try{request=JSON.parse(event.body)}catch{throw new InputError('Expected a JSON request.')}
  if(!request||typeof request!=='object'||Array.isArray(request))throw new InputError('Invalid request.')
  const {action,trip}=request
  if(!['start','check','stop','status'].includes(action))throw new InputError('Invalid action.')
  return response(200,await run(action,trip||{},awsIO()))
 }catch(e){
  if(e instanceof InputError)return response(400,{detail:e.message})
  return response(503,{detail:'Monitor unavailable. Try again or enter a manual update.'})
 }
}
module.exports={handler,run,journey,summarize}

// Local Python server bridge: one status lookup, no AWS credentials or email.
if(require.main===module&&!process.env.AWS_LAMBDA_FUNCTION_NAME){
 const input=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
 run('check',input,{board:getBoard}).then(result=>console.log(JSON.stringify(result)))
  .catch(e=>console.log(JSON.stringify({detail:e instanceof InputError?e.message:'Cannot check this trip.'})))
}
