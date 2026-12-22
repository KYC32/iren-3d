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
  const building = { id:'hall', status:'under_construction', it_mw:50,
    phases:[{ basis:'reported', from:'2026-05', status:'planned' }, { basis:'reported', from:'2026-08', status:'under_construction' }, { basis:'target', from:'2027', status:'operating' }],
    targets:[{ from:'2027', status:'operating' }] }
  const claim = (field, value, basis, review = 'verified') => ({ building:'hall', field, value, basis, review })
  const reported = [claim('it_mw', 50, 'reported'), claim('gross_mw', 80, 'reported'), claim('capacity_mw', 60, 'reported')]
  const peek = (patch, opts) => buildingPeek({ ...building, ...patch }, { rows:[], claims:reported, cutoff, labels:ko.status, ko:true, ...opts })

  it('기준일까지 확인된 마지막 상태와 목표를 날짜와 함께 보여 준다', () => {
    expect(peek()).toEqual({ stage:'under_construction', status:'건설중 · 2026-08', next:'2027 가동 목표', facts:[['IT 용량', '50 MW']] })
  })
  it('목표가 없으면 비우고, 확인된 단계가 없으면 상태 이름만 쓴다', () => {
    expect(peek({ targets:undefined, phases:[] })).toMatchObject({ stage:'under_construction', status:'건설중', next:'' })
  })
  it('기준일 뒤를 봐도 확인된 상태와 날짜는 남기고, 달라진 상태에만 전망을 붙인다', () => {
    expect(peek({ status:'delivered', targets:[], phases:[{ basis:'reported', from:'2026-08-13', status:'delivered' }] }, { forecast:true }))
      .toMatchObject({ stage:'delivered', status:'고객 인수 확인 · 2026-08-13', next:'' })
    expect(peek({}, { forecast:true })).toMatchObject({ status:'건설중 · 2026-08', next:'2027 가동 목표' })
    expect(peek({ status:'operating' }, { forecast:true })).toMatchObject({ stage:'under_construction', status:'건설중 · 2026-08', next:'가동중(전망) · 2027 가동 목표' })
    expect(peek({ status:'operating', phases:[], targets:[] }, { forecast:true })).toMatchObject({ status:'가동중(전망)', next:'' })
  })
  it('용량은 기준을 밝힌 값 하나만 쓰고, 환산한 총전력과 미공개 값은 쓰지 않는다', () => {
    expect(peek({ it_mw:0, disclosedMw:60, gross_mw:80 }).facts).toEqual([['용량 · 기준 미명시', '~60 MW']])
    expect(peek({ it_mw:0, gross_mw:80 }).facts).toEqual([['총전력', '80 MW']])
    expect(peek({ it_mw:0, gross_mw:80, gross_estimated:true }).facts).toEqual([])
    expect(peek({ it_mw:0 }).facts).toEqual([])
  })
  it('근거가 추정이거나 계산해서 달라진 용량은 추정, 검토한 근거가 없는 용량은 재검토 필요라고 쓴다', () => {
    const facts = (patch, claims) => peek(patch, { claims }).facts
    expect(facts({}, [claim('it_mw', 50, 'estimate')])).toEqual([['IT 용량 · 추정', '50 MW']])
    expect(facts({ it_mw:0, gross_mw:48 }, [claim('gross_mw', 50, 'reported')])).toEqual([['총전력 · 추정', '48 MW']])
    expect(facts({ it_mw:0, gross_mw:2 }, [])).toEqual([['총전력 · 재검토 필요', '2 MW']])
    expect(facts({}, [claim('it_mw', 50, 'reported', 'pending')])).toEqual([['IT 용량 · 재검토 필요', '50 MW']])
    expect(facts({}, [{ ...claim('it_mw', 50, 'reported'), building:'other' }])).toEqual([['IT 용량 · 재검토 필요', '50 MW']])
  })
  it('영어 화면은 영어로 쓴다', () => {
    expect(peek({ status:'operating' }, { labels:en.status, ko:false, forecast:true, claims:[claim('it_mw', 50, 'estimate')] }))
      .toEqual({ stage:'under_construction', status:en.status.under_construction + ' · 2026-08', next:en.status.operating + ' (outlook) · 2027 service target', facts:[['IT capacity · estimate', '50 MW']] })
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
  const desktop = () => Object.assign(window, { innerWidth:1440, innerHeight:900, matchMedia:() => ({ matches:false, addEventListener() {}, removeEventListener() {} }) })

  async function render(act, patch, lang = 'ko') {
    const { useAppStore } = await import('../store/useAppStore.js')
    const { default:CampusPanel } = await import('./CampusPanel.jsx')
    const state = useAppStore.getState
    state().setRaw(buildInfra())
    state().enterSite3D('childress')
    act?.(state())
    // zustand 5의 서버 렌더는 처음 상태를 읽는다
    Object.assign(useAppStore.getInitialState(), state(), { dictionary:lang === 'ko' ? ko : en, lang, campusPanelCollapsed:false }, patch)
    return renderToStaticMarkup(createElement(CampusPanel))
  }
  const tag = (html, cls) => html.match(new RegExp(`<[^>]*class="${cls}[^>]*>`))[0]

  const peekOf = (html) => html.slice(html.indexOf('class="panel-peek"'), html.indexOf('id="campus-panel-content"'))

  it('건물을 고르면 이름·상태·핵심 값만 먼저 보이고, 출처를 포함한 전체 내용은 그대로 남는다', async () => {
    const html = await render((st) => st.selectBuilding('horizon-1'))
    expect(tag(html, 'site-panel')).toContain('is-peek')
    for (const part of [ko.status.delivered, '2026-08-13', '<dt>IT 용량</dt><dd>50 MW</dd>', '<dt>계약 기준 연간 추정 · 정상 가동 시</dt>']) expect(peekOf(html)).toContain(part)
    const body = html.slice(html.indexOf('id="campus-panel-content"'))
    expect(body).toContain('research-tabs')
    expect(body).toContain('href="http')
  })
  it('근거 자료(research.json)가 추정이라고 적은 용량은 모든 건물에서 추정으로 보인다', async () => {
    const { claims } = buildInfra().research
    const wrong = [], seen = []
    for (const lang of ['ko', 'en']) for (const site of buildInfra().sites) {
      for (const { id } of site.buildings) {
        const html = await render((st) => { st.enterSite3D(site.id); st.selectBuilding(id) }, {}, lang)
        if (html.includes('panel-peek')) seen.push(id)
        const shown = peekOf(html).match(/<dt>([^<]*)<\/dt><dd>~?([\d.]+) MW/)
        if (!shown || !html.includes('panel-peek')) continue
        const field = /IT/.test(shown[1]) ? 'it_mw' : /기준|basis/.test(shown[1]) ? 'capacity_mw' : 'gross_mw'
        const own = claims.find((c) => c.building === id && c.field === field && c.value === +shown[2])
        const marked = /추정|estimate/.test(shown[1])
        if (marked !== (own?.basis === 'estimate')) wrong.push([lang, id, shown[1], shown[2], own?.basis])
      }
      vi.resetModules()
    }
    expect(wrong).toEqual([])
    expect(seen).not.toHaveLength(0)
  }, 30000)
  it('날짜를 기준일 뒤로 옮겨도 Horizon 1의 인수 확인일이 남고 전망이라고 쓰지 않는다', async () => {
    const peek = peekOf(await render((st) => { st.setMonth(toMonth('2027-06')); st.selectBuilding('horizon-1') }))
    expect(peek).toContain(ko.status.delivered + ' · 2026-08-13')
    expect(peek).not.toContain('전망')
  })
  it('작은 바에서는 손잡이와 자세히 단추가 접힌 상태로 읽힌다', async () => {
    const html = await render((st) => st.selectBuilding('horizon-1'))
    expect(tag(html, 'campus-panel-handle')).toContain('aria-expanded="false"')
    expect(html).toMatch(/class="panel-size" aria-expanded="false" aria-controls="campus-panel-content">자세히</)
  })
  it('건물 설명이 펼쳐진 뒤에는 같은 단추가 펼친 상태로 읽힌다', async () => {
    const html = await render((st) => st.selectBuilding('horizon-1'), { detailTab:'evidence' })
    expect(tag(html, 'campus-panel-handle')).toContain('aria-expanded="true"')
    expect(tag(html, 'panel-size')).toContain('aria-expanded="true"')
  })
  it('데스크톱에는 작은 바도, 제목을 끄는 동작도 없다', async () => {
    desktop()
    const act = (st) => st.selectBuilding('horizon-1')
    const html = await render(act)
    expect(tag(html, 'site-panel')).not.toContain('is-peek')
    expect(html).not.toContain('panel-peek')
    expect(tag(html, 'panel-size')).toContain('aria-expanded="false"') // main 과 같음
    const { default:CampusPanel } = await import('./CampusPanel.jsx')
    expect(titleProps(CampusPanel)).toEqual(['children', 'className'])
  })
  it('휴대폰에서는 작은 바의 제목을 끌거나 누를 수 있다', async () => {
    await render((st) => st.selectBuilding('horizon-1'))
    const { default:CampusPanel } = await import('./CampusPanel.jsx')
    expect(titleProps(CampusPanel)).toEqual(expect.arrayContaining(['onPointerDown', 'onPointerUp', 'onClick']))
  })
  // 서버 렌더 중에 만들어진 제목 요소의 속성 이름 (이벤트 연결은 HTML 에 남지 않음)
  function titleProps(Panel) {
    let found
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk)
      if (!node?.props) return
      if (node.props.className === 'campus-heading-title') found = Object.keys(node.props).sort()
      walk(node.props.children)
    }
    renderToStaticMarkup(createElement(() => { const tree = Panel(); walk(tree); return tree }))
    return found
  }
  it.each([['작은 바', {}], ['펼친 패널', { detailTab:'evidence' }]])('휴대폰에서 같은 건물을 다시 누르면(%s) 선택을 풀고 닫는다', async (_, patch) => {
    await render((st) => st.selectBuilding('horizon-1'))
    const { useAppStore } = await import('../store/useAppStore.js')
    useAppStore.setState(patch)
    useAppStore.getState().selectBuilding('horizon-1')
    expect(useAppStore.getState()).toMatchObject({ selectedBuildingId:null, campusPanelCollapsed:true })
  })
  it('데스크톱과 둘러보기에서는 같은 건물을 다시 눌러도 패널을 닫지 않는다', async () => {
    for (const tour of [null, { step:0, seq:1 }]) {
      if (!tour) desktop()
      else Object.assign(window, { innerWidth:390 })
      await render((st) => st.selectBuilding('horizon-1'))
      const { useAppStore } = await import('../store/useAppStore.js')
      useAppStore.setState({ tour, selectedBuildingId:'horizon-1', campusPanelCollapsed:false })
      useAppStore.getState().selectBuilding('horizon-1')
      expect(useAppStore.getState()).toMatchObject({ selectedBuildingId:null, campusPanelCollapsed:false })
    }
  })
  it.each([
    ['건물을 고르지 않았을 때', undefined, {}],
    ['근거 탭을 바로 열었을 때', (st) => st.selectBuilding('horizon-1'), { detailTab:'evidence' }],
    ['지도 화면', (st) => st.selectBuilding('horizon-1'), { surface:'map' }],
    ['둘러보기', (st) => st.selectBuilding('horizon-1'), { tour:{ step:0, seq:1 } }],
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
