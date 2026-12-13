// 기준일이 이미 12월이면 해당 연말은 전망에 포함하지 않는다.
import { describe, it, expect } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { growthPath } from './outlook.js'

describe('growthPath', () => {
  const path = growthPath(buildInfra())
  it('12월 기준일과 11월 기준일의 전망 기간을 구분', () => {
    expect(path.map((p) => p.year)).toEqual([2027, 2028])
    const nov = growthPath({...buildInfra(),as_of:'2026-11-06'})
    expect(nov.map(p=>p.year)).toEqual([2026,2027,2028])
  })
  it('AI 가동 전력은 줄지 않고 회사 목표대로 늘어남', () => {
    for (let i = 1; i < path.length; i++) expect(path[i].ai).toBeGreaterThanOrEqual(path[i - 1].ai)
    expect(path.map(p=>p.ai)).toEqual([970,970])
    expect(path.at(-1).energized).toBeGreaterThan(path[0].energized)
  })
})
