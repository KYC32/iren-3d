import { describe, expect, it } from 'vitest'
import { summarize, summarizeSegment } from './stats.mjs'
import { labelUseFrame } from './label.mjs'

const frame = (tick, segment, { shadow = 2, main = 3, ao = 0, fx = { 'scene/A.jsx': 0.5 } } = {}) => ({
  tick, segment, fx,
  pass: { main: { n: 1, calls: 10, triangles: 1000, ms: main }, ...(ao ? { depth: { n: 1, calls: 5, triangles: 500, ms: ao } } : {}) },
  shadow: { calls: 4, triangles: 400, ms: shadow },
})
// 60 FPS rows: one PART 02 row per tick.
const rows = ticks => ticks.map(tick => ({ tick, t: tick + 1 }))

describe('cost stats', () => {
  it('summarizes one segment per frame', () => {
    const frames = [frame(0, 'base#0'), frame(16, 'base#0'), frame(32, 'base#0', { fx: { 'scene/A.jsx': 1.5, 'scene/B.jsx': 1 } })]
    const s = summarizeSegment(frames, new Set([0, 16, 32]), rows([0, 16, 32, 48]))
    expect(s.frames).toBe(3)
    expect(s.gapP50).toBe(16)
    expect(s.shadow).toEqual({ calls: 4, triangles: 400, ms: 2 })
    expect(s.pass.main).toEqual({ calls: 10, triangles: 1000, ms: 3 })
    // fx means per frame across all frames, a label missing in a frame counts as 0
    expect(s.fx).toEqual({ 'scene/A.jsx': 0.83, 'scene/B.jsx': 0.33 })
    expect(s.cpuMs).toBe(6.17)
  })

  it('compares a switch segment with the base segments on both sides', () => {
    const cost = [
      frame(0, 'base#0'), frame(16, 'base#0'),
      frame(32, null),
      frame(48, 'freeze#1', { shadow: 0 }), frame(64, 'freeze#1', { shadow: 0 }),
      frame(80, 'base#2', { shadow: 4 }), frame(96, 'base#2', { shadow: 4 }),
    ]
    const { segments, ablations } = summarize({ cost, frames: rows([0, 16, 32, 48, 64, 80, 96]) })
    expect(segments.map(s => s.key)).toEqual(['base#0', 'freeze#1', 'base#2'])
    expect(ablations).toHaveLength(1)
    expect(ablations[0].bases).toEqual([0, 2])
    expect(ablations[0].base.shadowMs).toBe(3)
    expect(ablations[0].delta.shadowMs).toBe(-3)
    expect(ablations[0].delta.cpuMs).toBe(-3)
  })

  it('adds AO passes to aoMs', () => {
    const cost = [frame(0, 'base#0', { ao: 2 }), frame(16, 'noao#1'), frame(32, 'base#2', { ao: 4 })]
    const { ablations } = summarize({ cost, frames: rows([0, 16, 32]) })
    expect(ablations[0].base.aoMs).toBe(3)
    expect(ablations[0].delta.aoMs).toBe(-3)
  })
})

describe('GPU time', () => {
  it('averages frames whose queries returned and skips disjoint or untimed frames', () => {
    const f = (tick, gpu, disjoint) => ({ ...frame(tick, 'base#0'), gpu, ...(disjoint ? { gpuDisjoint: true } : {}) })
    const frames = [f(0, { main: 2, shadow: 1 }), f(16, { main: 4, shadow: 3, depth: 1 }), f(32, { main: 99 }, true), f(48, {})]
    const s = summarizeSegment(frames, new Set([0, 16, 32, 48]), rows([0, 16, 32, 48]))
    expect(s.gpuFrames).toBe(2)
    // depth appears in one of two timed frames: mean 0.5
    expect(s.gpu).toEqual({ main: 3, shadow: 2, depth: 0.5 })
    expect(s.gpuMs).toBe(5.5)
  })

  it('reports GPU deltas per pass group in ablations', () => {
    const f = (tick, segment, gpu) => ({ ...frame(tick, segment), gpu })
    const cost = [f(0, 'base#0', { main: 3, shadow: 2, depth: 1 }), f(16, 'noshadow#1', { main: 3 }), f(32, 'base#2', { main: 3, shadow: 2, depth: 1 })]
    const { ablations } = summarize({ cost, frames: rows([0, 16, 32]) })
    expect(ablations[0].delta.gpuShadow).toBe(-2)
    expect(ablations[0].delta.gpuAo).toBe(-1)
    expect(ablations[0].delta.gpuMs).toBe(-3)
  })
})

describe('labelUseFrame', () => {
  it('wraps useFrame imported with other specifiers', () => {
    const out = labelUseFrame("import { useFrame, useThree } from '@react-three/fiber'\nuseFrame(() => 1, -1)\n", 'scene/X.jsx')
    expect(out).toContain("import { useFrame as __costUseFrame, useThree } from '@react-three/fiber'")
    expect(out).toContain('const useFrame = (callback, priority) => __costUseFrame(window.__cost.wrap("scene/X.jsx", callback), priority)')
    expect(out).toContain('useFrame(() => 1, -1)')
  })

  it('leaves modules without a useFrame import unchanged', () => {
    expect(labelUseFrame("import { useThree } from '@react-three/fiber'\n", 'a')).toBeNull()
    expect(labelUseFrame("import x from 'y'\n", 'a')).toBeNull()
  })
})
