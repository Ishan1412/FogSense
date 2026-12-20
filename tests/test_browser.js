// Test the actual page's numeric functions without a browser or npm packages.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const script = fs.readFileSync(__dirname+'/../index.html','utf8').split('<script>')[1].split('</script>')[0]
new vm.Script(script)
const context = {}
vm.runInNewContext(script.slice(script.indexOf('function measure'),script.indexOf('function updateOverlay')),context)
function stripes(delta){
 const image = new Uint8ClampedArray(320*180*4)
 for(let i=0;i<image.length;i+=4) image.fill(100+((i/4)%2)*delta,i,i+3)
 return context.measure(image)
}
const cases=[[stripes(80),stripes(20)],[stripes(0),stripes(10)]]
for(const value of [70,90,80,0,255])cases.push([Array(144).fill(80),Array(144).fill(value)])
const expected=[75,null,13,-12,0,100,-219]
assert.equal(context.offline(cases[0]).loss,75)
cases.forEach((pair,i)=>assert.equal(context.offline(pair).loss,expected[i]))
console.log(cases.length,'browser calculation cases match Python')
const {cityModel,cityPredict,cityFeatures,sampleGrid,cityRanking,photoQuality}=new Function(
 script.slice(script.indexOf('const cityModel='),script.indexOf('const fileInput='))+
 ';return {cityModel,cityPredict,cityFeatures,sampleGrid,cityRanking,photoQuality}')()
const report=JSON.parse(fs.readFileSync(__dirname+'/../model/city_metrics.json'))
assert.deepEqual(cityModel.labels,report.labels)
assert.equal(cityModel.weights.length,3)
const ids=['train','validation','test'].flatMap(key=>report[key].sceneIds)
assert.equal(ids.length,500)
assert.equal(new Set(ids).size,500)
const input=new Uint8ClampedArray(2048*1024*4)
input.set([10,20,30,255],4*(8*2048+8))
const sampled=sampleGrid(input,2048,1024)
assert.deepEqual([...sampled.slice(0,3)],[10,20,30])
const sampleFeatures=cityFeatures(sampled)
assert.equal(sampleFeatures.length,report.featureCount)
assert(sampleFeatures.every(Number.isFinite))
assert(cityModel.weights.every(w=>w.length===sampleFeatures.length+1&&w.every(Number.isFinite)))
assert.throws(()=>cityFeatures([]))
console.log('Sampling, feature count, split isolation and model shape passed')
const cache=__dirname+'/../.fog-cache/'+report.dataset+'.rgb'
if(fs.existsSync(cache)){
 const bytes=fs.readFileSync(cache)
 const matrix=cityModel.labels.map(()=>[0,0,0])
 const size=128*64*3
 for(let label=0;label<3;label++)for(const id of report.test.sceneIds){
  const offset=(label*500+id-1)*size
  const index=cityPredict(cityFeatures(bytes.subarray(offset,offset+size)))
  matrix[label][index]++
 }
 assert.deepEqual(matrix,report.test.lda.matrix)
 console.log('Embedded model matched the full held-out confusion matrix')
}
assert.equal(photoQuality(new Uint8Array(24576)).startsWith('Too dark'),true)
assert.match(photoQuality(new Uint8Array(24576).fill(255)),/washed out/)
assert.match(photoQuality(new Uint8Array(24576).fill(128)),/little detail/)
assert.equal(cityModel.cautionGap,report.cautionGap)
assert(cityRanking([0],{weights:[[1,0],[1,.1],[1,-4]],cautionGap:1}).uncertain)
assert.deepEqual([...context.contrastRegions([[1,20,30,30],[0,10,30,45]])],[null,50,0,-50])
console.log('Passed exposure, texture, close match and contrast map checks')
