import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { toMonth } from '../data/timeline.js'
import { viewInfra } from '../data/view.js'
import { layoutCampus } from '../scene/layoutCampus.js'
import ko from '../i18n/ko.json'
import en from '../i18n/en.json'
import { campusStatus } from './campusStatus.js'

const raw = buildInfra()
raw.research ??= JSON.parse(readFileSync(new URL('../../data/research.json', import.meta.url), 'utf8'))
const at = (month, isKo = true) => {
  const m = toMonth(month)
  return Object.fromEntries(viewInfra(raw, m).sites.map((s) => [s.id, { site: s, ...campusStatus(s, m, (isKo ? ko : en).status, isKo) }]))
}
const text = (r) => [r.target, ...r.counts.map((c) => c.text), r.scale].filter(Boolean).join(' · ')
const now = at(raw.as_of.slice(0, 7))

describe('제목 아래 상태 줄', () => {
  it('10곳 모두 나옴', () => expect(Object.keys(now)).toHaveLength(10))

  it.each(['2025-06', '2026-12', '2028-06'])('%s: 상태별 수가 상세 창의 건물 목록과 같음', (month) => {
    for (const { site, counts } of Object.values(at(month))) {
      const halls = site.buildings.filter((b) => b.kind !== 'miner_hall')
      for (const c of counts.filter((c) => c.count)) expect(c.count).toBe(halls.filter((b) => b.status === c.status).length)
      const counted = counts.reduce((n, c) => n + (c.count ?? 0), 0)
      if (halls.length > 1) expect(counted).toBe(halls.length)
      if (halls.length === 1) expect(counts[0].text).toContain(ko.status[halls[0].status])
      for (const b of site.buildings) expect(counts.map((c) => c.status)).toContain(b.status)
      if (!site.buildings.length) expect(counts.map((c) => c.text)).toEqual(['건물 기록 없음'])
    }
  })

  it('칸 크기와 남은 전력은 3D 배치와 같고, 건물이 없는 곳은 상세 창의 확보 전력과 같음', () => {
    for (const { site, scale } of Object.values(now)) {
      const L = layoutCampus(site._raw)
      if (!L.lotCount) { expect(scale).toBe(''); continue }
      expect(scale).toContain(`1칸 = ${L.blockMw} MW`)
      expect(scale.includes('Horizon')).toBe(L.blockMw === 75)
      const left = L.plannedOnly ? site.planned.mw : site.buildings.length ? L.remainingMw : site.grid_mw
      expect(scale).toContain(`${left.toLocaleString('en-US')} MW`)
      expect(Math.abs(left / L.blockMw - L.lotCount)).toBeLessThanOrEqual(.5) // 칸 수와 반 칸 넘게 어긋나지 않음
    }
  })

  it('뺄셈으로 얻은 남은 전력은 약으로, 레드뱅크는 계통 미확보로 표시', () => {
    expect(now.childress.scale).toBe('용도 미발표 약 70 MW · 1칸 = 75 MW(Horizon 한 동)')
    expect(now.kiowa.scale).toBe('용도 미발표 1,600 MW · 1칸 = 75 MW(Horizon 한 동)')
    expect(now.redbank.scale).toBe('계획 900 MW · 계통 미확보 · 1칸 = 75 MW(Horizon 한 동)')
    expect(at('2026-12', false).redbank.scale).toContain('900 MW planned · grid not secured')
    expect(now.redbank.scale).not.toContain('용도 미발표')
  })

  it('날짜를 옮기면 함께 바뀌고, 기준일 이후는 회사 목표 기준이라고 적음', () => {
    const past = at('2025-06').childress, future = at('2028-06').childress
    expect(past.counts).not.toEqual(now.childress.counts)
    expect(future.counts).not.toEqual(now.childress.counts)
    expect([past.target, now.childress.target, future.target]).toEqual(['', '', '회사 목표 기준'])
    expect(past.scale).toBe('1칸 = 75 MW(Horizon 한 동)') // 그때 남은 전력은 근거가 없어 적지 않음
  })

  it('영어 화면에 한글이 섞이지 않음', () => {
    for (const month of ['2025-06', '2026-12', '2028-06']) for (const r of Object.values(at(month, false))) expect(text(r)).not.toMatch(/[가-힣]/)
  })
})
