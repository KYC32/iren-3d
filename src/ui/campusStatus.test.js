import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { siteMetricsAt, toMonth } from '../data/timeline.js'
import { viewInfra } from '../data/view.js'
import { unallocatedAt } from '../scene/campusScale.js'
import ko from '../i18n/ko.json'
import en from '../i18n/en.json'
import { campusStatus, powerVersus } from './campusStatus.js'

const raw = buildInfra()
raw.research ??= JSON.parse(readFileSync(new URL('../../data/research.json', import.meta.url), 'utf8'))
const at = (month, isKo = true) => {
  const m = toMonth(month)
  return Object.fromEntries(viewInfra(raw, m).sites.map((s) => [s.id, { site: s, ...campusStatus(s, m, (isKo ? ko : en).status, isKo) }]))
}
const items = (r) => r.groups.flatMap((g) => g.items)
const text = (r) => [...r.groups.map((g) => `${g.label} ${g.items.map((c) => c.text).join(' · ')}`), r.scale].filter(Boolean).join(' | ')
const now = at(raw.as_of.slice(0, 7))
const MONTHS = Array.from({ length: 60 }, (_, i) => `${2024 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`)

describe('제목 아래 상태 줄', () => {
  it('10곳 모두 나옴', () => expect(Object.keys(now)).toHaveLength(10))

  it('2024-01 부터 2028-12 까지 상태별 수가 상세 창의 건물 목록과 같음', () => {
    for (const month of MONTHS) for (const r of Object.values(at(month))) {
      const halls = r.site.buildings.filter((b) => b.kind !== 'miner_hall'), list = items(r)
      if (!r.site.buildings.length) { expect(list.map((c) => c.text)).toEqual(['건물 기록 없음']); continue }
      if (halls.length === 1) expect(list[0].text).toContain(ko.status[halls[0].status])
      else for (const status of new Set(halls.map((b) => b.status))) {
        expect(list.filter((c) => c.status === status).reduce((n, c) => n + (c.count ?? 0), 0)).toBe(halls.filter((b) => b.status === status).length)
      }
      for (const b of r.site.buildings) expect(list.map((c) => c.status)).toContain(b.status)
    }
  })

  // 투어·KPI 의 '계획 전력'은 확보 전력에서 가동·건설 중인 것만 뺀 값이라, 용도 미발표 전력은 그보다 클 수 없음
  it('용도 미발표 전력은 어느 달에도 투어의 계획 전력을 넘지 않고, 0 이면 적지 않음', () => {
    for (const month of MONTHS) for (const { site, scale } of Object.values(at(month))) {
      const m = toMonth(month), left = unallocatedAt(site._raw, m)
      if (left.planned) continue
      if (!left.estimated) expect(left.mw).toBeLessThanOrEqual(siteMetricsAt(site._raw, m).planned)
      if (left.mw === 0) expect(scale).toBe('')
      expect(scale).not.toMatch(/미발표 약? ?0 MW/)
      if (scale && !left.estimated) expect(scale).toContain(`${left.mw.toLocaleString('en-US')} MW`)
      if (left.estimated) expect(scale).not.toContain('미발표') // 채굴동 전력은 근사치
    }
  })

  it('차일드레스: 전환 계획이 발표된 2026-05 부터 확보 전력 750 MW 가 모두 찼음', () => {
    const left = (month) => unallocatedAt(at(month).childress.site._raw, toMonth(month)).mw
    expect(['2026-04', '2026-05', '2026-12', '2028-12'].map(left)).toEqual([70, 0, 0, 0])
    expect(now.childress.scale).toBe('')
  })

  it('확보 전력이 공개되기 전의 바다호스에는 전력을 적지 않음', () => {
    expect(at('2026-06').badajoz.scale).toBe('')
    expect(now.badajoz.scale).toBe('용도 미발표 300 MW · 1칸 = 20 MW')
  })

  it('뺄셈으로 얻은 값은 약으로, 레드뱅크는 계통 미확보로 표시', () => {
    expect(now['sweetwater-1'].scale).toBe('용도 미발표 약 1,100 MW · 1칸 = 75 MW(Horizon 한 동)')
    expect(at('2025-06')['sweetwater-1'].scale).toBe('용도 미발표 1,400 MW · 1칸 = 75 MW(Horizon 한 동)')
    expect(now.kiowa.scale).toBe('용도 미발표 1,600 MW · 1칸 = 75 MW(Horizon 한 동)')
    expect(now.redbank.scale).toBe('계획 900 MW · 계통 미확보 · 1칸 = 75 MW(Horizon 한 동)')
    expect(at('2026-12', false).redbank.scale).toContain('900 MW planned · grid not secured')
  })

  it('기준일 이후: 회사 목표에서 온 상태와 마지막 기록을 나눠 적음', () => {
    expect(now.childress.groups.map((g) => g.label)).toEqual([''])
    expect(text(at('2028-06').childress)).toBe('목표 가동중 7 | 최근 기록 고객 인수 확인 1 · 건설중 1 · 채굴동 폐쇄중')
    // 채굴동의 퇴역 목표(2026-12)는 회사 전체의 목표이고 부지별 날짜가 없어 어느 달에도 '목표'로 적지 않음
    for (const month of MONTHS) for (const g of at(month).childress.groups) if (g.label === '목표') expect(g.items.map((c) => c.text).join()).not.toContain('채굴동')
  })

  it('영어 화면에 한글이 섞이지 않음', () => {
    for (const month of ['2025-06', '2026-12', '2028-06']) for (const r of Object.values(at(month, false))) expect(text(r)).not.toMatch(/[가-힣]/)
  })
})

describe('기가와트급 부지를 차일드레스에 견줌', () => {
  const at = (month, isKo = true) => { const { sites } = viewInfra(raw, toMonth(month)); return Object.fromEntries(sites.map((s) => [s.id, powerVersus(s, sites, isKo)])) }
  it('확보 전력이 1 GW 이상인 두 곳에만, 같은 날짜의 확보 전력끼리 나눈 값', () => {
    const now = at(raw.as_of.slice(0, 7))
    expect(Object.entries(now).filter(([, v]) => v)).toEqual([['sweetwater-1', '전력은 차일드레스의 약 1.9배'], ['kiowa', '전력은 차일드레스의 약 2.1배']])
    expect(at('2026-12', false).kiowa).toBe('~2.1x Childress power')
  })
  it('차일드레스 자신, 계획만 있는 부지, 1 GW 미만 부지에는 어느 달에도 적지 않음 (발표 전 달에는 부지가 목록에 없음)', () => {
    for (const month of MONTHS) { const all = at(month); for (const id of ['childress', 'redbank', 'sweetwater-2']) expect(all[id] ?? '').toBe('') }
  })
})
