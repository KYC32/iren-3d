// Print a scripts/cost record.json summary: per segment cost, useFrame time by file,
// shadow casters by named group, lights, GPU timer availability, and ablation deltas.
// usage: node scripts/cost/summary.mjs <record.json> [--json]
import { readFileSync } from 'node:fs'
import { summarize } from './stats.mjs'

const [, , file, flag] = process.argv
const record = JSON.parse(readFileSync(file, 'utf8'))
const { segments, ablations } = summarize(record)
const inv = record.inventory
const casters = Object.entries(inv.casters).map(([label, c]) => ({ label, ...c }))
  .sort((a, b) => b.triangles - a.triangles)
// JSON turns the Infinity of an all-instanced group into null.
const y = v => v == null || !isFinite(v) ? '-' : v.toFixed(2)
const totalCasterTriangles = casters.reduce((n, c) => n + c.triangles, 0)
const out = { segments, ablations, casters, totalCasterTriangles, lights: inv.lights,
  shadowMap: inv.shadowMap, gpu: inv.gpu, dpr: inv.dpr, size: [inv.width, inv.height] }
if (flag === '--json') { console.log(JSON.stringify(out, null, 1)); process.exit(0) }

console.log(`canvas ${inv.width}x${inv.height} dpr ${inv.dpr} | GPU timer query ${inv.gpu?.timerQuery} | ${inv.gpu?.renderer}`)
console.log('lights', JSON.stringify(inv.lights), 'shadowMap', JSON.stringify(inv.shadowMap))
for (const s of segments) {
  console.log(`\n[${s.key}] frames ${s.frames} fps ${s.fps} gap p50/p95 ${s.gapP50}/${s.gapP95} cpu ms ${s.cpuMs}`)
  console.log(`  shadow calls ${s.shadow.calls} tris ${s.shadow.triangles} ms ${s.shadow.ms}`)
  console.log(`  GPU ms ${s.gpuMs} over ${s.gpuFrames} frames:`, JSON.stringify(s.gpu))
  for (const [k, p] of Object.entries(s.pass)) console.log(`  pass ${k}: calls ${p.calls} tris ${p.triangles} ms ${p.ms}`)
  const fx = Object.entries(s.fx).sort((a, b) => b[1] - a[1])
  console.log(`  useFrame total ${s.fxTotal} ms:`, fx.slice(0, 12).map(([k, v]) => `${k} ${v}`).join(', '))
}
for (const a of ablations) console.log(`\nablation ${a.name}#${a.index} vs base ${a.bases}:`, JSON.stringify(a.delta))
console.log(`\nshadow casters: ${casters.length} groups, ${Math.round(totalCasterTriangles)} triangles`)
for (const c of casters.slice(0, 25)) {
  console.log(`  ${c.label}: meshes ${c.meshes} inst ${c.instances} tris ${Math.round(c.triangles)} y ${y(c.minY)}..${y(c.maxY)}`)
}
