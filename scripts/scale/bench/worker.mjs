// PART 13 (c): scenarios in a module Worker. Rows arrive once; each request sends only the scenarios.
import { detail, totalsFast } from './scenarios.mjs'
let rows = null
self.onmessage = ({ data: { id, kind, payload } }) => {
  let result
  if (kind === 'init') { rows = payload; result = true }
  else if (kind === 'totals') result = totalsFast(rows, payload.scenarios, payload.quarters)
  else if (kind === 'detail') result = detail(rows, payload.scenarios)
  self.postMessage({ id, result })
}
self.postMessage({ id: 0, result: 'ready' })
