// Shared by the browser and the public Node.js Lambda. No provider calls.
// A new route may be selected at each delay. The departure at +30 is the
// latest start that can accommodate the largest delay in this simulation.
function compareDelays(engine,q){
 const trials=[]
 for(let delay=0;delay<=30;delay+=5){
  const trip=engine.plan({...q,delay})
  trials.push({delay,depart:trip?.depart??null,arrive:trip?.arrive??null,
   fits:!!trip?.meets,train:trip?.rides.find(l=>l.train)?.train||null})
 }
 return trials
}
function setupDelayCheck({by,engine,sample,clock,choose}){
 const panel=by('delayTest'),btn=by('runDelayTest'),result=by('delayOutput')
 const cloud=sample&&location.protocol==='https:'&&location.hostname.endsWith('.execute-api.ap-southeast-2.amazonaws.com')
 let version=0
 const title=cloud?'Check on AWS':'Compare starts'
 function display(rows,remote){
  const first=rows[0],last=rows[6]
  const intro=document.createElement('strong')
  const slots=document.createElement('div')
  slots.className='dayTrials'
  for(const row of rows){
   const b=document.createElement('button')
   b.type='button'
   const s=document.createElement('span')
   s.textContent=row.delay?'+'+row.delay+' min':'On time'
   const v=document.createElement('b')
   v.textContent=row.fits?clock(row.depart):'Miss'
   b.append(s,v)
   b.disabled=row.depart===null
   b.setAttribute('aria-label','Show '+row.delay+' minute delay'+(row.fits?', leave at '+v.textContent:', misses target'))
   b.onclick=()=>choose(row.delay)
   slots.append(b)
  }
  const next=rows.find(row=>!row.fits||row.depart<first.depart)
  intro.textContent=last.fits?'For up to 30 minutes of delay, leave by '+clock(last.depart)+(last.train?' for #'+last.train:'')+'.':
   next?'The buffer no longer fits at '+(next.delay?'+'+next.delay+' min.':'the scheduled time.'):'No start found.'
  const note=document.createElement('small')
  note.textContent=(remote?'AWS Lambda · Sydney':'Calculated on this device')+' · 7 scenarios. Choose a delay to see its route. Times are estimates.'
  result.replaceChildren(intro,slots,note)
 }
 return function update(q,trip){
  const active=++version
  btn.disabled=false;btn.textContent=title
  result.replaceChildren()
  panel.hidden=q.method!=='latest'||!trip.rides.some(l=>l.train)
  by('delayHelp').textContent=cloud?'Send trip settings to AWS Lambda to compare starts for delays from 0 to 30 minutes.':'Compare seven starts for delays from 0 to 30 minutes on this device.'
  btn.onclick=async()=>{
   btn.disabled=true
   result.textContent='Comparing departure times…'
   try{
    let rows
    if(cloud){
     const r=await fetch(location.pathname.replace(/\/?$/,'/')+'plan',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(q),signal:AbortSignal.timeout(12000),referrerPolicy:'no-referrer',redirect:'error'})
     if(!r.ok)throw Error()
     rows=(await r.json()).trials
     if(!Array.isArray(rows)||rows.length!==7||!rows.every((v,i)=>v?.delay===i*5&&typeof v.fits==='boolean'&&
       (v.depart===null||Number.isInteger(v.depart)&&v.depart>=0&&v.depart<1440)&&(!v.train||/^F[0-9]{3}$/.test(v.train))))throw Error()
    }else rows=compareDelays(engine,q)
    if(version===active)display(rows,cloud)
   }catch{
    if(version===active){
     display(compareDelays(engine,q),false)
     result.prepend('AWS unavailable. Showing the offline comparison. ')
    }
   }finally{if(version===active)btn.disabled=false}
  }
 }
}
if(typeof module!=='undefined')module.exports=compareDelays
