// PART 12 (c): the same calculations in a module Worker. Static inputs arrive once ('init');
// each request then sends only what changes. Typed-array results are transferred, not copied.
import { quarterEstimate } from '../../../src/data/revenue.js'
import { viewInfra } from '../../../src/data/view.js'
import { hqCityLayout as hqFast } from 'virtual:hq-fast'
import { mergeKernel } from '../mergeFast.mjs'

let raw = null, hq = null
const buffers = (out) => Object.values(out).filter(ArrayBuffer.isView).map(a => a.buffer)

self.onmessage = ({ data: { id, kind, payload } }) => {
  let result, transfer = []
  if (kind === 'init') { raw = payload.raw; hq = payload.hq; result = true }
  else if (kind === 'r1') result = payload.quarters.map(q => quarterEstimate(payload.rows, q))
  else if (kind === 'r2') result = viewInfra(raw, payload.month)
  else if (kind === 'r3') result = hqFast(hq)
  else if (kind === 'r4') { result = payload.map(mergeKernel); transfer = result.flatMap(buffers) }
  self.postMessage({ id, result }, transfer)
}
self.postMessage({ id: 0, result: 'ready' })
