// Study의 영상 항목: 실제·단순화·가정을 두 언어로 밝히고, 재생 전에는 영상도 재생기도 넣지 않음
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const noop = () => {}
vi.stubGlobal('window', { location: { hash: '', search: '', pathname: '/' }, history: { state: null, replaceState: noop, pushState: noop }, addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false }) })
const { default: FilmLesson, facts, gibs, sources } = await import('./FilmLesson.jsx')
const render = (lang) => renderToStaticMarkup(createElement(FilmLesson, { lang })).replaceAll('&amp;', '&')

describe('Study 영상 항목', () => {
  it.each(['ko', 'en'])('%s: 세 가지 구분과 출처를 모두 보여 줌', (lang) => {
    const html = render(lang), l = lang === 'ko' ? 0 : 1
    expect(facts).toHaveLength(3)
    for (const f of facts) for (const x of [f.title, ...f.items]) { expect(x).toHaveLength(2); expect(html).toContain(x[l]) }
    for (const [name, url] of sources) { expect(url).toMatch(/^https:/); expect(html).toContain(name) }
    expect(html.replaceAll('&#x27;', "'")).toContain(gibs)
    expect(html).toContain(lang === 'ko' ? 'Copernicus Sentinel 데이터를 가공함' : 'Contains modified Copernicus Sentinel data (2026)')
  })
  it('재생을 누르기 전에는 영상을 넣지 않음', () => {
    expect(render('ko')).not.toMatch(/<video|\.mp4|film\.json/)
  })
})
