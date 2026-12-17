const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const source=fs.readFileSync(__dirname+'/index.html','utf8').split('<script>')[2].split('</script>')[0]
new vm.Script(source)
const {routes,demoData,dateAt,visibility,hourly,compareWindows}=new Function(
 source.slice(source.indexOf('const routes='),source.indexOf('const by='))+
 ';return {routes,demoData,dateAt,visibility,hourly,compareWindows}')()
const stops=routes[0][2]
const demo=compareWindows(stops,demoData(),420,540,50,10,1000)
assert.equal(demo.best.departure,465)
assert.equal(demo.best.arrival,515)
assert.deepEqual(demo.options.map(o=>o.min),[440,590,750,1000,1300])
assert.equal(compareWindows(stops,demoData(),420,540,50,10,2000).best.departure,480)
assert.equal(compareWindows(stops,demoData(),420,540,50,10,2000).best.below,4)
assert.equal(compareWindows(stops,demoData(),420,540,65,60,1000).options.length,0)
assert.equal(compareWindows(stops,demoData(),420,540,65,55,1000).options.length,1)
assert.equal(compareWindows(stops,demoData(),420,540,52,10,1000).options.at(-1).departure,478)
const sparse=demoData()
sparse[2][7]=null
assert.equal(compareWindows(stops,sparse,420,540,50,10,500).best.departure,465)
sparse[2].fill(null)
assert.equal(compareWindows(stops,sparse,420,540,50,10,500).best,undefined)
assert.equal(visibility([500,null],0),500)
assert.equal(visibility([500,null],1),null)
assert.equal(visibility([750,1250],30),1000)
assert.equal(dateAt(0,Date.parse('2026-12-31T18:30:00Z')),'2027-01-01')
const points=stops.map(()=>({hourly_units:{visibility:'m'},hourly:{time:['2026-12-17T00:00','2026-12-17T01:00'],visibility:[0,null]}}))
assert.deepEqual(hourly(points,'2026-12-17')[0].slice(0,3),[0,null,null])
assert.throws(()=>hourly(points.slice(1),'2026-12-17'))
points[2].hourly_units.visibility='km'
assert.throws(()=>hourly(points,'2026-12-17'))
for(const [name,minutes,route] of routes){
 assert.equal(route.length,5)
 assert.equal(route[0][3],0)
 assert.equal(route[4][3],1)
 assert(route.slice(1).every((p,i)=>p[3]>route[i][3]))
}
console.log('Planner checks passed for windows, buffers, missing data, units, IST and route timing')
