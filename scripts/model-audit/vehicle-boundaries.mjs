// CPU-only policy checks. No app imports, WebGL, simulated clock or render loop.
// A transform maps a local vehicle box to WebGL clip space. The caller includes
// both the mesh and instance transforms. Size is the *CSS* viewport height.
import assert from 'node:assert/strict'

function projectedHeight({ min, max }, m, cssHeight) {
  if (!(cssHeight > 0) || !Number.isFinite(cssHeight)) return null
  let lo = Infinity, hi = -Infinity
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) {
    const w = m[3]*x + m[7]*y + m[11]*z + m[15]
    const depth = m[2]*x + m[6]*y + m[10]*z + m[14]
    if (!(w > 0 && depth > -w) || !Number.isFinite(w + depth)) return null
    const screenY = (m[1]*x + m[5]*y + m[9]*z + m[13]) / w
    if (!Number.isFinite(screenY)) return null
    lo = Math.min(lo, screenY)
    hi = Math.max(hi, screenY)
  }
  return (hi - lo) * cssHeight / 2
}

// Only lower the detail after shrinking 15%. Restore at 32/120, so that
// crossing 120 always restores the full geometry, including on a single jump.
function distanceTier(px, previous) {
  if (!Number.isFinite(px) || px <= 0) return 16
  if (px >= 120 || (previous === 16 && px >= 120 * .85)) return 16
  if (px >= 32 || ((previous === 16 || previous === 12) && px >= 32 * .85)) return 12
  return 8
}

// Keep the distance state separate while an override is active. No reduced
// tier has been visually approved. The opt-in is hypothetical for tests only.
function protectedTier(distance, flags = {}, visuallyApproved = false) {
  const { near, selected, recording, tour, customer, essential, statusColor } = flags
  if (!visuallyApproved || near || selected || recording || tour || customer || essential || statusColor) return 16
  return distance
}

// Separate Part 09 acceptance rule for a temporary interaction override.
// Input is the ordered list of actual main-camera submissions until the next
// interaction, not timer callbacks. An unobserved restoration is inconclusive
// unless the trace already contains a degraded submission past the deadline.
function recovery(stop, frames) {
  const rest = frames.filter(([t]) => t >= stop)
  const first = rest.findIndex(([,tier]) => tier === 16)
  if (first < 0) return rest.some(([t]) => t - stop >= 500) ? 'late' : 'unknown'
  if (rest[first][0] - stop > 500) return 'late'
  return rest.slice(first).every(([,tier]) => tier === 16) ? 'restored' : 'regressed'
}

const box = { min: [-1, -.5, -1], max: [1, .5, 1] }
const clip = [1,0,0,0, 0,1,0,0, 0,0,0,-1, 0,0,.25,4]
assert.equal(projectedHeight(box, clip, 720), 120)
assert.equal(projectedHeight(box, clip, 192), 32)
const tilted = [...clip]
tilted[1] = 1
tilted[5] = 0
assert.equal(projectedHeight(box, tilted, 720), 240)
const crossing = [...clip]
crossing[15] = 1
assert.equal(projectedHeight(box, crossing, 720), null)
assert.equal(projectedHeight(box, clip, 0), null)
for (const bad of [null, NaN, Infinity, -1, 0]) assert.equal(distanceTier(bad, 8), 16)

const trace = (sequence, initial) => {
  let current = initial
  return sequence.map(px => (current = distanceTier(px, current)))
}
const bands = []
for (const [up, high, low] of [[120,16,12], [32,12,8]]) {
  const down = up * .85
  const at = v => [v - .01, v, v + .01]
  const rising = at(up)
  const falling = at(down).reverse()
  assert.deepEqual(rising.map(px => distanceTier(px)), [low, high, high])
  assert.deepEqual(trace(rising, low), [low, high, high])
  assert.deepEqual(trace(rising.toReversed(), high), [high, high, high])
  assert.deepEqual(trace(falling, high), [high, high, low])
  assert.deepEqual(trace(falling.toReversed(), low), [low, low, low])
  const jitter = v => Array.from({ length: 60 }, (_, i) => v + (i % 2 ? -.01 : .01))
  assert.deepEqual(trace(jitter(up), low), Array(60).fill(high))
  assert.deepEqual(trace(jitter(down).reverse(), high), Array(60).fill(low))
  const cycle = [...rising, ...falling, ...rising]
  const tiers = trace(cycle, low)
  assert.deepEqual(tiers, [low, high, high, high, high, low, low, high, high])
  bands.push({ up, down, cycle, tiers })
}
assert.deepEqual(trace([10, 140, 10]), [8, 16, 8])
for (const flag of ['near','selected','recording','tour','customer','essential','statusColor']) {
  // 110 and 30 fall within hysteresis bands. A forced full tier must not
  // silently become the next distance state when protection is released.
  for (const [px, tier] of [[110,12], [30,8]]) {
    const state = distanceTier(px)
    assert.equal(protectedTier(state, {}, true), tier)
    assert.equal(protectedTier(state, { [flag]: true }, true), 16)
    assert.equal(protectedTier(distanceTier(px, state), {}, true), tier)
    assert.equal(protectedTier(state), 16)
  }
}
assert.equal(protectedTier(8, { selected: false, recording: true }, true), 16)
assert.equal(protectedTier(trace([125, 50, 10]).at(-1), {}, true), 8)
assert.equal(recovery(1000, [[950,16], [1050,8]]), 'unknown')
assert.equal(recovery(1000, [[1100,8], [1499.99,16]]), 'restored')
assert.equal(recovery(1000, [[1250,12], [1500,16], [1600,16]]), 'restored')
assert.equal(recovery(1000, [[1250,12], [1500.01,16]]), 'late')
assert.equal(recovery(1000, [[1500,8]]), 'late')
assert.equal(recovery(1000, [[1200,16], [1450,12]]), 'regressed')
console.log(JSON.stringify({ bands, stationaryDefault: 16, recoveryInput: 'synthetic only' }))
