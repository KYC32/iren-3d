// 첫 화면 요약 자료(infra-summary.json)를 받지 못해도 상단 바와 페이지는 그린다 (PART 14 검수 I3).
// 원본(7c75e2b)도 시설 자료 오류 때 상단 바·페이지를 그리고 오류 문구만 덧붙였다.
// 주가·뉴스·Study 페이지는 시설 자료와 따로 받으므로 열려야 한다.
// DOM 없이 서버 렌더로 확인한다. 지연 로딩 페이지는 Suspense 대체 화면(.page-scroll)으로 나온다.
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ko = JSON.parse(readFileSync(new URL('./i18n/ko.json', import.meta.url), 'utf8'))

function browser(hash) {
  const noop = () => {}
  vi.stubGlobal('window', {
    location: { hash, search: '', pathname: '/' },
    history: { state: null, pushState: noop, replaceState: noop, back: noop },
    innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
    addEventListener: noop, removeEventListener: noop,
  })
  vi.stubGlobal('navigator', { language: 'ko-KR' })
  vi.stubGlobal('document', { documentElement: {}, addEventListener: noop, removeEventListener: noop })
}

async function render(hash) {
  vi.resetModules()
  browser(hash)
  const { useAppStore } = await import('./store/useAppStore.js')
  const { default: App } = await import('./App.jsx')
  // zustand 5의 서버 렌더는 처음 상태(getInitialState)를 읽는다. 이 모듈은 테스트마다 새로 불러오므로 그 객체에 직접 넣는다.
  Object.assign(useAppStore.getInitialState(), { dictionary: ko, lang: 'ko', loadError: '시설 자료를 받지 못했습니다' })
  return renderToStaticMarkup(createElement(App))
}

describe('요약 자료 오류', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

  for (const page of ['stock', 'news', 'study']) {
    it(`#page=${page}: 상단 바와 페이지 자리를 그리고 오류 문구를 덧붙인다`, async () => {
      const html = await render('#page=' + page)
      expect(html).toContain('class="topbar panel"')
      expect(html).toContain('page-scroll')
      expect(html).toContain('시설 자료를 받지 못했습니다')
      expect(html).toContain('role="alert"')
    })
    it(`#page=${page}: 오류 안내는 본문을 덮는 층이 아니라 상단 바와 본문 사이의 한 줄이다`, async () => {
      const html = await render('#page=' + page)
      const [bar, notice, body] = ['class="topbar panel"', 'class="load-error" role="alert"', 'page-scroll'].map(part => html.indexOf(part))
      expect(bar).toBeGreaterThan(-1)
      expect(notice).toBeGreaterThan(bar)
      expect(body).toBeGreaterThan(notice)
      expect(html).not.toContain('center-msg')
      expect(html.match(/다시 시도/g)).toHaveLength(1)
    })
  }

  it('한 줄 안내는 흐름 안에 있어 화면 위에 뜨지 않는다', () => {
    const css = readFileSync(new URL('./styles/global.css', import.meta.url), 'utf8')
    const rules = [...css.matchAll(/([^{}]*\.load-error[^{}]*)\{([^}]*)\}/g)].map(match => match[2]).join(';')
    expect(rules).toContain('flex: none')
    expect(rules).not.toMatch(/position|inset|z-index|margin[^;]*-\d/)
  })

  it('다시 시도 단추는 요약 자료를 다시 받는다', async () => {
    await render('#page=stock')
    const { default: App, loadSummary } = await import('./App.jsx')
    const found = []
    const walk = node => {
      if (Array.isArray(node)) return node.forEach(walk)
      if (!node?.props) return
      if (node.props.className === 'lang-btn' && node.props.onClick === loadSummary) found.push(node)
      walk(node.props.children)
    }
    // App 이 돌려주는 요소 트리에서 단추를 찾는다 (서버 렌더에는 클릭 처리기가 남지 않음)
    let tree
    renderToStaticMarkup(createElement(() => (tree = App())))
    walk(tree)
    expect(found).toHaveLength(1)
  })

  for (const hash of ['#site=childress&surface=3d', '#surface=map', '#hq=1']) {
    it(`${hash}: 페이지가 아니면 안내는 전처럼 화면 가운데에 있다`, async () => {
      const html = await render(hash)
      expect(html).toContain('<div class="center-msg error" role="alert"><div>시설 자료를 받지 못했습니다')
      expect(html).toContain('다시 시도')
      expect(html).not.toContain('load-error')
    })
  }

  it('캠퍼스 화면: 상단 바와 오류 문구를 그리고 불러오는 중 문구는 내지 않는다', async () => {
    const html = await render('#site=childress&surface=3d')
    expect(html).toContain('class="topbar panel"')
    expect(html).toContain('시설 자료를 받지 못했습니다')
    expect(html).not.toContain(ko.loading)
  })
})
