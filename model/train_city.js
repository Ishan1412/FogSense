// Run python3 model/city_data.py first. Training requires Node.js and no npm packages.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const crypto=require('node:crypto')
const assert=require('node:assert/strict')
process.chdir(path.join(__dirname,'..'))
const page=fs.readFileSync('index.html','utf8')
const featureCode=page.slice(page.indexOf('function cityFeatures'),page.indexOf('function sampleGrid'))
const {cityFeatures,cityPredict,cityRanking,photoQuality}=new Function(featureCode+';return {cityFeatures,cityPredict,cityRanking,photoQuality}')()
const labels=['No fog','Medium fog','Dense fog']
const samplesPerClass=500, bytes=128*64*3
const cacheDir='.fog-cache'
function coolingCheck(){
 const root='/sys/class/thermal'
 if(!fs.existsSync(root))return
 const sensors=fs.readdirSync(root).filter(n=>n.startsWith('thermal_zone'))
 function read(){
  return Math.max(...sensors.map(n=>{
   try{return Number(fs.readFileSync(path.join(root,n,'temp'),'utf8'))||0}catch{return 0}
  }))
 }
 if(read()>=75000){
  console.log('Pausing until temperature drops below 65 C')
  while(read()>=65000)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,5000)
 }
}
function thumbnail(rgb){
 const v=Array(128).fill(0)
 for(let i=0;i<8192;i++)v[(i>>10)*16+((i%128)>>3)]+=rgb[3*i]+2*rgb[3*i+1]+rgb[3*i+2]
 const mean=v.reduce((s,x)=>s+x,0)/v.length
 const norm=Math.hypot(...v.map(x=>x-mean))||1
 return v.map(x=>(x-mean)/norm)
}
function dot(a,b){
 let total=0
 for(let i=0;i<a.length;i++)total+=a[i]*b[i]
 return total
}
function readRows(filename){
 const rgb=fs.readFileSync(filename)
 assert.equal(rgb.length,1500*bytes)
 const rows=[], seen=new Set()
 for(let i=0;i<1500;i++){
  if(i%50===0)coolingCheck()
  const pixels=rgb.subarray(i*bytes,(i+1)*bytes)
  const hash=crypto.createHash('sha256').update(pixels).digest('hex')
  assert(!seen.has(hash),'Duplicate grid detected. Review splits before training.')
  seen.add(hash)
  const id=i%samplesPerClass+1,label=Math.floor(i/samplesPerClass)
  const dark=new Uint8Array(8192)
  for(let j=0;j<8192;j++)dark[j]=Math.min(pixels[j*3],pixels[j*3+1],pixels[j*3+2])
  rows.push({id,label,x:cityFeatures(pixels),quality:photoQuality(pixels),thumb:thumbnail(pixels),dark:dark.sort()[81]})
 }
 return rows
}
function split(rows){
 // Use consecutive ID blocks and move near-duplicate clear scenes together.
 const ids=Array.from({length:500},(_,i)=>i<350?0:i<425?1:2)
 const links=[]
 for(let i=0;i<500;i++)for(let j=0;j<i;j++){
  if(dot(rows[i].thumb,rows[j].thumb)>.97)links.push([i,j])
 }
 while(links.some(([i,j])=>ids[i]!==ids[j])){
  for(const [i,j] of links)ids[i]=ids[j]=Math.max(ids[i],ids[j])
 }
 return [0,1,2].map(k=>rows.filter(r=>ids[r.id-1]===k))
}
function mean(rows){
 return rows[0].x.map((_,j)=>rows.reduce((sum,r)=>sum+r.x[j],0)/rows.length)
}
// Solve (pooled within-class covariance + diagonal shrinkage) W = class means.
// The final three columns are the right-hand sides. The matrix is positive definite.
function fit(rows,lambda){
 const means=labels.map((_,i)=>mean(rows.filter(r=>r.label===i)))
 const d=means[0].length
 const a=Array.from({length:d},()=>new Float64Array(d+3))
 for(const r of rows){
  const diff=r.x.map((v,i)=>v-means[r.label][i])
  for(let i=0;i<d;i++)for(let j=0;j<=i;j++)a[i][j]+=diff[i]*diff[j]
 }
 for(let i=0;i<d;i++){
  for(let j=0;j<=i;j++)a[j][i]=a[i][j]=a[i][j]/(rows.length-3)
  a[i][i]+=lambda*Math.max(a[i][i],1e-9)
  for(let k=0;k<3;k++)a[i][d+k]=means[k][i]
 }
 for(let i=0;i<d;i++){
  const pivot=a[i][i]
  for(let j=i;j<d+3;j++)a[i][j]/=pivot
  for(let row=0;row<d;row++)if(row!==i){
   const scale=a[row][i]
   for(let j=i;j<d+3;j++)a[row][j]-=scale*a[i][j]
  }
 }
 const weights=means.map((mu,k)=>{
  const w=a.map(row=>row[d+k])
  return [...w,-.5*dot(mu,w)].map(v=>Number(v.toPrecision(11)))
 })
 return {labels,weights}
}
function evaluate(rows,predict){
 const matrix=labels.map(()=>[0,0,0])
 for(const row of rows)matrix[row.label][predict(row)]++
 const correct=matrix.reduce((s,r,i)=>s+r[i],0)
 const f1=matrix.map((r,i)=>2*r[i]/(r.reduce((a,b)=>a+b)+matrix.reduce((s,x)=>s+x[i],0)))
 return {correct,total:rows.length,accuracy:correct/rows.length,macroF1:f1.reduce((a,b)=>a+b)/3,matrix}
}
function brightnessFit(rows){
 let best=-1,cutoffs
 for(let a=0;a<255;a++)for(let b=a+1;b<=255;b++){
  let hits=0
  for(const r of rows)if(r.label===(r.dark<=a?0:r.dark<=b?1:2))hits++
  if(hits>best){best=hits;cutoffs=[a,b]}
 }
 return cutoffs
}
function main(){
 const files=fs.readdirSync(cacheDir).filter(f=>f.endsWith('.rgb'))
 assert.equal(files.length,1,'Expected one .rgb cache from city_data.py')
 const rows=readRows(path.join(cacheDir,files[0]))
 const [train,validation,test]=split(rows)
 const partitions={train,validation,test}
 const cutoffs=brightnessFit(train)
 const tuning=[1,.3,.1,.03,.01,.003,.001,.0003,.0001].map(lambda=>{
  const model=fit(train,lambda)
  return {lambda,correct:evaluate(validation,r=>cityPredict(r.x,model)).correct}
 })
 const lambda=tuning.reduce((a,b)=>a.correct>=b.correct?a:b).lambda
 const model=fit(train,lambda)
 // Flag the least separated 15% of validation scores. This is a score
 // gap, not a probability. The test split never sets the cutoff.
 const gaps=validation.map(r=>cityRanking(r.x,model).margin).sort((a,b)=>a-b)
 model.cautionGap=gaps[Math.floor(gaps.length*.15)]
 const original=fit(train.map(r=>({label:r.label,x:r.x.slice(0,113)})),.1)
 const report={cautionGap:model.cautionGap,dataset:files[0].split('.')[0],labels,featureCount:train[0].x.length,cutoffs,tuning,lambda}
 for(const [name,subset] of Object.entries(partitions)){
  const sceneIds=subset.filter(r=>r.label===0).map(r=>r.id)
  const lda=evaluate(subset,r=>cityPredict(r.x,model))
  const brightness=evaluate(subset,r=>r.dark<=cutoffs[0]?0:r.dark<=cutoffs[1]?1:2)
  const originalLda=evaluate(subset,r=>cityPredict(r.x.slice(0,113),original))
  const lowMargin=subset.filter(r=>cityRanking(r.x,model).uncertain)
  const qualityRejected=subset.filter(r=>r.quality).length
  const flagged={total:lowMargin.length,correct:lowMargin.filter(r=>cityPredict(r.x,model)===r.label).length}
  report[name]={sceneIds,lda,brightness,originalLda,flagged,qualityRejected}
  console.log(name,lda,brightness)
 }
 const updated=page.replace(/^const cityModel=.*$/m,'const cityModel='+JSON.stringify(model))
 assert(updated.includes('const cityModel={'))
 fs.writeFileSync('index.html',updated)
 fs.writeFileSync('model/city_metrics.json',JSON.stringify(report,null,2)+'\n')
}
main()
