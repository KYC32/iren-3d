// 휴대폰 3D 에서 건물을 누르면 먼저 열리는 작은 바 — 내용(순수 함수), 언제 작은 바인지(서버 렌더), 휴대폰에서만 바뀌는지(CSS)
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { toMonth } from '../data/timeline.js'
import { buildingPeek } from './buildingPeek.js'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const ko = JSON.parse(read('../i18n/ko.json')), en = JSON.parse(read('../i18n/en.json'))

describe('buildingPeek', () => {
  const cutoff = toMonth('2026-12')
  const building = { status:'construction', it_mw:50,
    phases:[{ basis:'reported', from:'2026-05', status:'planned' }, { basis:'reported', from:'2026-08', status:'construction' }, { basis:'reported', from:'2027-03', status:'operating' }],
    targets:[{ from:'2027', status:'operating' }] }
  const peek = (patch, opts) => buildingPeek({ ...building, ...patch }, { rows:[], cutoff, labels:ko.status, ko:true, ...opts })

  it('기준일까지 확인된 마지막 상태와 목표를 날짜와 함께 보여 준다', () => {
    expect(peek()).toEqual({ status:ko.status.construction + ' · 2026-08', target:'2027 가동 목표', facts:[['IT 용량', '50 MW']] })
  })
  it('목표가 없으면 비우고, 확인된 단계가 없으면 상태 이름만 쓴다', () => {
    expect(peek({ targets:undefined, phases:[] })).toMatchObject({ status:ko.status.construction, target:null })
  })
  it('전망 화면에서는 확인된 기록이 아니라 전망이라고 밝힌다', () => {
    expect(peek({ status:'operating' }, { forecast:true }).status).toBe(ko.status.operating + ' · 전망')
  })
  it('용량은 기준을 밝힌 값 하나만 쓰고, 추정 총전력과 미공개 값은 쓰지 않는다', () => {
    expect(peek({ it_mw:0, disclosedMw:60, gross_mw:80 }).facts).toEqual([['용량 · 기준 미명시', '~60 MW']])
    expect(peek({ it_mw:0, gross_mw:80 }).facts).toEqual([['총전력', '80 MW']])
    expect(peek({ it_mw:0, gross_mw:80, gross_estimated:true }).facts).toEqual([])
    expect(peek({ it_mw:0 }).facts).toEqual([])
  })
  it('영어 화면은 영어로 쓴다', () => {
    expect(peek({}, { labels:en.status, ko:false })).toEqual({ status:en.status.construction + ' · 2026-08', target:'2027 service target', facts:[['IT capacity', '50 MW']] })
  })
})

describe('캠퍼스 상세 패널의 작은 바', () => {
  beforeEach(() => {
    const noop = () => {}
    vi.resetModules()
    vi.stubGlobal('window', { location:{ hash:'', search:'', pathname:'/' }, history:{ state:null, pushState:noop, replaceState:noop, back:noop },
      innerWidth:390, innerHeight:844, devicePixelRatio:1, matchMedia:() => ({ matches:true, addEventListener:noop, removeEventListener:noop }), addEventListener:noop, removeEventListener:noop })
    vi.stubGlobal('navigator', { language:'ko-KR' })
    vi.stubGlobal('document', { documentElement:{}, addEventListener:noop, removeEventListener:noop })
  })
  afterEach(() => vi.unstubAllGlobals())

  async function render(act, patch) {
    const { useAppStore } = await import('../store/useAppStore.js')
    const { default:CampusPanel } = await import('./CampusPanel.jsx')
    const state = useAppStore.getState
    state().setRaw(buildInfra())
    state().enterSite3D('childress')
    act?.(state())
    // zustand 5의 서버 렌더는 처음 상태를 읽는다
    Object.assign(useAppStore.getInitialState(), state(), { dictionary:ko, lang:'ko', campusPanelCollapsed:false }, patch)
    return renderToStaticMarkup(createElement(CampusPanel))
  }
  const tag = (html, cls) => html.match(new RegExp(`<[^>]*class="${cls}[^>]*>`))[0]

  it('건물을 고르면 이름·상태·핵심 값만 먼저 보이고, 출처를 포함한 전체 내용은 그대로 남는다', async () => {
    const html = await render((st) => st.selectBuilding('horizon-1'))
    expect(tag(html, 'site-panel')).toContain('is-peek')
    const peek = html.slice(html.indexOf('class="panel-peek"'), html.indexOf('id="campus-panel-content"'))
    for (const part of [ko.status.delivered ?? ko.status.operating, 'IT 용량', '50 MW', '계약 기준 연간 추정']) expect(peek).toContain(part)
    const body = html.slice(html.indexOf('id="campus-panel-content"'))
    expect(body).toContain('research-tabs')
    expect(body).toContain('href="http')
  })
  it('작은 바에서는 손잡이와 자세히 단추가 접힌 상태로 읽힌다', async () => {
    const html = await render((st) => st.selectBuilding('horizon-1'))
    expect(tag(html, 'campus-panel-handle')).toContain('aria-expanded="false"')
    expect(html).toMatch(/class="panel-size" aria-expanded="false" aria-controls="campus-panel-content">자세히</)
  })
  it.each([
    ['건물을 고르지 않았을 때', undefined, {}],
    ['근거 탭을 바로 열었을 때', (st) => st.selectBuilding('horizon-1'), { detailTab:'evidence' }],
    ['지도 화면', (st) => st.selectBuilding('horizon-1'), { surface:'map' }],
    ['둘러보기', (st) => st.selectBuilding('horizon-1'), { tour:{ index:0 } }],
  ])('%s에는 예전 크기로 연다', async (_, act, patch) => {
    const html = await render(act, patch)
    expect(tag(html, 'site-panel')).not.toContain('is-peek')
    expect(html).not.toContain('panel-peek')
  })
})

it('작은 바의 모양은 휴대폰 조건 안에만 있고, 넓은 화면에서는 숨긴다', () => {
  const css = read('./campusPeek.css').replace(/\/\*[\s\S]*?\*\//g, '')
  const start = css.indexOf('@media(max-width:767px),(max-width:1100px) and (pointer:coarse)')
  expect(css.slice(0, start).trim()).toBe('.panel-peek { display:none }')
  expect(css.slice(start).match(/@media/g)).toHaveLength(1)
  expect(css.trim().endsWith('}\n}')).toBe(true)
})
