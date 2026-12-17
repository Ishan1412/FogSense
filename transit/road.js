// Pick actual road coordinates at 25%, 50%, and 75% of OSRM travel time.
function roadSample(result,from,to){
 const road=result?.routes?.[0],points=road?.geometry?.coordinates
 const durations=road?.legs?.[0]?.annotation?.duration
 if(result?.code!=='Ok'||!Array.isArray(points)||!Array.isArray(durations)||!durations.length||
    points.length!==durations.length+1||!durations.every(n=>Number.isFinite(n)&&n>=0)||
    !points.every(p=>p.length===2&&p.every(Number.isFinite))||!Number.isFinite(road.duration)||road.duration<=0||
    !Number.isFinite(road.distance)||road.distance<=0)throw Error('Invalid routing data')
 const total=durations.reduce((a,b)=>a+b,0)
 if(!total)throw Error('No driving route')
 const checks=[.25,.5,.75].map(f=>{
  let i=0,remain=f*total
  while(i<durations.length-1&&remain>durations[i])remain-=durations[i++]
  const ratio=remain/(durations[i]||1)
  const [lng,lat]=points[i].map((v,k)=>v+ratio*(points[i+1][k]-v))
  return [f*100+'% of drive',+lat.toFixed(5),+lng.toFixed(5),f]
 })
 return {stops:[[...from,0],...checks,[...to,1]],minutes:Math.max(1,Math.ceil(road.duration/60)),km:(road.distance/1000).toFixed(1)}
}
if(typeof module!=='undefined')module.exports=roadSample
