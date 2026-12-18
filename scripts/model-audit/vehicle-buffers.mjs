// Run on the frozen #14 inputs in one Node process without rendering.
// Each variant imports the unchanged vehicle module in an isolated Node module
// instance and changes the wheel segment count only for parked passenger cars.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { viewInfra } from '../../src/data/view.js'
import { toMonth } from '../../src/data/timeline.js'
import { campusProps } from '../../src/scene/campusProps.js'
import { layoutCampus, campusStateAt } from '../../src/scene/layoutCampus.js'
const month = toMonth('2026-12')
const data = JSON.parse(readFileSync(new URL('../../public/data/infra.json', import.meta.url)))
const site = viewInfra(data,month).sites.find(s=>s.id==='childress')._raw
const layout=layoutCampus(site), state=campusStateAt(layout,site,month)
const {parking}=campusProps({...layout,...state})
const counts={}
for (const {kind} of parking.cars) counts[kind]=(counts[kind]??0)+1
assert.ok(Object.keys(counts).length && !counts.delivery)
const path = new URL('../../src/scene/vehicles.js', import.meta.url)
const original = readFileSync(path,'utf8')
const anchor='const x = width/2, n = 16'
assert.equal(original.split(anchor).length,2)
const hooks=registerHooks({
  load(url,context,next){
    if(url===path.href+'?probe=12'||url===path.href+'?probe=8') {
      const n=Number(new URL(url).searchParams.get('probe'))
      return {format:'module', shortCircuit:true, source:original.replace(anchor, 'const x = width/2, n = '+n)}
    }
    return next(url,context)
  }
})
const result={counts,levels:{}}
try{
 for(const n of [16,12,8]){
   const mod=await import(path.href+(n===16?'':'?probe='+n))
   const stats=result.levels[n]={unique:0,bytes:0,triangles:0,kinds:{}}
   for(const [kind,copies] of Object.entries(counts)){
     const g=mod.vehicleGeometry(kind)
     assert.equal(g.name,kind)
     assert.equal(mod.vehicleGeometry(kind),g)
     const bytes=[g.index,...Object.values(g.attributes)].reduce((a,b)=>a+b.array.byteLength,0)
     const triangles=g.index.count/3
     const bounds=[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()]
     if(n<16){
       const full=result.levels[16].kinds[kind]
       assert.deepEqual(bounds,full.bounds)
       assert.equal(full.triangles-triangles,(16-n)*12*4)
     }
     stats.kinds[kind]={bytes,triangles,bounds}
     stats.unique++;stats.bytes+=bytes;stats.triangles+=copies*triangles
   }
 }
}finally{hooks.deregister()}
result.retainedExtraBytes=result.levels[12].bytes+result.levels[8].bytes
console.log(JSON.stringify(result))
