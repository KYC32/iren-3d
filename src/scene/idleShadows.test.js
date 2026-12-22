import { describe, expect, it } from 'vitest'
import { IDLE_SHADOW, LIGHT_TURN, RECOUNT, createIdleShadowGate } from './idleShadows.js'

const map = () => ({ autoUpdate: true, needsUpdate: false })
// Run n frames and return the frame numbers (1-based) that requested a shadow update.
function run(gate, shadowMap, n, active = () => false) {
  const hits = []
  for (let i = 1; i <= n; i++) {
    shadowMap.needsUpdate = false
    gate.frame(active(i))
    if (shadowMap.needsUpdate) hits.push(i)
  }
  return hits
}

describe('idle shadow gate', () => {
  it('keeps the current screen by default: every frame, nothing touched', () => {
    expect(IDLE_SHADOW).toEqual({ mode: 'every' })
    const m = map()
    const gate = createIdleShadowGate(m)
    expect(run(gate, m, 5)).toEqual([])
    expect(m.autoUpdate).toBe(true)
  })

  it('interval: updates once every N frames with automatic updates off', () => {
    const m = map()
    const gate = createIdleShadowGate(m, { mode: 'interval', every: 4 })
    expect(run(gate, m, 10)).toEqual([1, 5, 9])
    expect(m.autoUpdate).toBe(false)
  })

  it('change: updates when the light turns past the threshold or the caster count changes', () => {
    const m = map()
    let dir = [0, 1, 0], count = 10
    const gate = createIdleShadowGate(m, { mode: 'change' }, { light: () => dir, casters: () => count })
    expect(run(gate, m, 5)).toEqual([1])
    // a turn below the threshold does not update
    const small = LIGHT_TURN / 2
    dir = [Math.sin(small), Math.cos(small), 0]
    expect(run(gate, m, 5)).toEqual([])
    const big = LIGHT_TURN * 2
    dir = [Math.sin(big), Math.cos(big), 0]
    expect(run(gate, m, 3)).toEqual([1])
    // a new model adds casters: seen at the next recount
    count = 12
    const hits = run(gate, m, RECOUNT)
    expect(hits).toHaveLength(1)
  })

  it('leaves the shadow map to the interaction gate while the user interacts', () => {
    const m = map()
    const gate = createIdleShadowGate(m, { mode: 'interval', every: 100 })
    run(gate, m, 1)
    m.autoUpdate = 'interaction-owned'
    expect(run(gate, m, 5, () => true)).toEqual([])
    expect(m.autoUpdate).toBe('interaction-owned')
  })

  it('restores automatic updates and asks for one update on dispose', () => {
    const m = map()
    const gate = createIdleShadowGate(m, { mode: 'change' }, { light: () => [0, 1, 0], casters: () => 1 })
    run(gate, m, 3)
    m.needsUpdate = false
    gate.dispose()
    expect(m.autoUpdate).toBe(true)
    expect(m.needsUpdate).toBe(true)
  })
})
