// build.py supplies page, compareDelays, offline and the routing modules.
// No API keys, private schedules, background jobs or storage on this endpoint.
const section=id=>JSON.parse(page.split('id="'+id+'">')[1].split('</script>')[0])
const graph=section('ncr-data'),rail=section('nr-data')
if(!rail.sample||rail.trips.some(([train])=>!/^F\d{3}$/.test(train)))throw Error('Demo only')
const engine=createCommute(graph,rail,suburbanRuns,createRouter(graph).next)
const headers={
 'Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer',
 'X-Frame-Options':'DENY',
 'Permissions-Policy':'camera=(),microphone=(),geolocation=()',
 'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://api.open-meteo.com https://router.project-osrm.org; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
}
const send=(statusCode,result,html=false)=>({statusCode,headers:{...headers,'Content-Type':html?'text/html; charset=utf-8':'application/json; charset=utf-8'},body:html?result:JSON.stringify(result)})
const validFrame=a=>Array.isArray(a)&&a.length===144&&a.every(v=>Number.isFinite(v)&&v>=0&&v<=255)
function planRequest(input){
 const {from,to,date,deadline,earliest,buffer,pace,maxWalk,excludeTrain=''}=input
 if(!engine.places.has(from)||!engine.places.has(to)||from===to||!engine.validDay(date)||
    !Number.isInteger(earliest)||earliest<0||earliest>1439||!Number.isInteger(deadline)||deadline<0||deadline>1439||
    ![0,5,10,15,20,30,45,60].includes(buffer)||![40,50,70].includes(pace)||
    ![600,1000,1400,2000].includes(maxWalk)||typeof excludeTrain!=='string'||
    (excludeTrain&&!rail.trips.some(t=>t[0]===excludeTrain)))return send(400,{error:'Check trip settings'})
 return send(200,{sample:true,trials:compareDelays(engine,{from,to,date,deadline,earliest,buffer,pace,maxWalk,excludeTrain})})
}
exports.handler=async event=>{
 const method=event.httpMethod,path=event.resource||event.path
 if(method==='GET'&&path==='/')return send(200,page,true)
 if(method==='GET'&&path==='/metro')return send(200,graph)
 if(method!=='POST'||!['/','/plan'].includes(path))return send(404,{error:'Unknown route'})
 if(event.isBase64Encoded||typeof event.body!=='string'||event.body.length>(path==='/plan'?1024:20000))return send(413,{error:'Invalid body size'})
 let data
 try{data=JSON.parse(event.body)}catch{return send(400,{error:'Expected JSON'})}
 if(!data||typeof data!=='object'||Array.isArray(data))return send(400,{error:'Expected object'})
 if(path==='/plan')return planRequest(data)
 if(!validFrame(data.reference)||!validFrame(data.current))return send(400,{error:'Invalid measurements'})
 return send(200,offline([data.reference,data.current]))
}
