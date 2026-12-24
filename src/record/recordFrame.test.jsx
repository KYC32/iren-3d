// 영상 한 장면을 실제로 그려 보는 시험 — RecordDirector 와 overlay 를 브라우저 없이 돌려 화면에 적힌 글과 자리를 봄
//   (자막 글만 시험하면 그리는 코드가 옛것으로 돌아가도 모두 통과함)
import { afterEach, describe, it, expect, vi } from 'vitest'
import { PerspectiveCamera } from 'three'
import { act, createRoot } from '@react-three/fiber'
import { buildInfra } from '../../scripts/build-data.mjs'
import koText from '../i18n/ko.json'
import enText from '../i18n/en.json'

const three = vi.hoisted(() => ({}))
vi.mock('@react-three/fiber', async (load) => ({ ...await load(), useThree: () => three.state }))

const raw = buildInfra()
// 글자 너비를 정해 둔 가짜 2D 캔버스. 숫자 1만 좁게 (실제 글꼴처럼 달마다 너비가 달라지게)
const sizeOf = (font) => Number(/([\d.]+)px/.exec(font)[1])
const widthOf = (s, font) => [...String(s)].reduce((n, ch) => n + (ch === '1' ? 0.4 : /[가-힣]/.test(ch) ? 0.87 : 0.57), 0) * sizeOf(font)
function fakeCanvas(log) {
  const box = {}
  const o = { font: '10px x', textAlign: 'left', canvas: box, measureText: (s) => ({ width: widthOf(s, o.font) }),
    fillText: (s, x, y) => log.push({ s: String(s), x, y, w: widthOf(s, o.font), align: o.textAlign }),
    roundRect: (x, y, w, h) => log.push({ box: [x, y, w, h] }) }
  for (const k of ['save', 'restore', 'beginPath', 'fill', 'arc', 'clearRect', 'drawImage', 'fillRect', 'strokeRect', 'stroke']) o[k] = () => {}
  return Object.assign(box, { getContext: () => o, toBlob: (done) => done('png') })
}
// 그 시점들의 장면을 그리고, 시점마다 화면에 적힌 글을 돌려줌
async function draw(format, lang, seconds) {
  vi.resetModules()
  const log = [], frames = []
  let done
  const finished = new Promise((r) => { done = r })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('window', { location: { hash: '', pathname: '/', search: `?record=${format}&lang=${lang}&only=${seconds.join(',')}` }, history: { replaceState() {} } })
  vi.stubGlobal('navigator', { language: 'ko' })
  vi.stubGlobal('document', { createElement: () => fakeCanvas(log), fonts: { ready: Promise.resolve() } })
  vi.stubGlobal('fetch', async (url) => { if (url.startsWith('/frame')) frames.push(log.splice(0)); else done() })
  const { useAppStore } = await import('../store/useAppStore.js')
  useAppStore.setState({ dictionary: lang === 'ko' ? koText : enText })
  useAppStore.getState().setRaw(raw)
  const { W, H } = (await import('./recordMode.js')).RECORD
  three.state = {
    camera: new PerspectiveCamera(30, W / H, 0.1, 5000), gl: { domElement: { width: W, height: H } }, advance() {},
    scene: { getObjectByName: (n) => n === 'hall-loading' ? null : n.startsWith('site-') ? n === `site-${useAppStore.getState().selectedSiteId}` : true },
  }
  const { default: RecordDirector } = await import('./RecordDirector.jsx')
  const root = createRoot({})
  await root.configure({ gl: { render() {}, setSize() {}, setPixelRatio() {} }, frameloop: 'never', dpr: 1, size: { width: 1, height: 1 } })
  await act(async () => root.render(<RecordDirector />))
  await finished
  await act(async () => root.unmount())
  return frames
}
const said = (frame) => frame.filter((c) => c.s != null).map((c) => c.s)
// 달 표시는 글자를 하나씩 놓으므로 한 줄(같은 y)로 이어 읽음
const rowWith = (frame, end) => { const last = frame.find((c) => c.s?.trim() === end); return last && frame.filter((c) => c.s != null && c.y === last.y && c.x <= last.x) }
afterEach(() => vi.unstubAllGlobals())

describe('영상 화면에 적히는 것', () => {
  it.each([['x', 'ko', '기록'], ['shorts', 'ko', '기록'], ['x', 'en', 'Record'], ['shorts', 'en', 'Record']])('%s %s: 어느 달의 기록인지 적고, 달이 바뀌어도 자리가 그대로', async (format, lang, word) => {
    const at = [0.6, 2, 4, 6.47, 12, 22]
    const rows = (await draw(format, lang, at)).map((f) => rowWith(f, word))
    expect(rows.map((r) => r.map((c) => c.s).join('').replace(word, '').trim())).toEqual(['2024-04', '2024-12', '2025-11', '2026-12', '2026-12', '2026-12'])   // 첫 장면은 기준일의 달에서 끝남
    // 글자마다 가운데 자리를 견줌
    const middle = (c) => Math.round((c.align === 'center' ? c.x : c.x + c.w / 2) * 10)
    for (const r of rows) expect(r.map(middle)).toEqual(rows[0].map(middle))
  })
  it('차일드레스: 이름표가 확인 기록 상태를 적고, 채굴동 이름표가 Horizon 1 과 떨어져 있음', async () => {
    for (const format of ['x', 'shorts']) for (const frame of await draw(format, 'ko', [12, 15, 18])) {
      const pill = (s) => frame.slice(0, frame.findIndex((c) => c.s === s)).findLast((c) => c.box).box
      const after = (s) => frame[frame.findIndex((c) => c.s === s) + 1].s
      expect(after('비트코인 채굴동')).toBe('폐쇄중')
      expect(after('공랭 개조 (2026)')).toBe('건설중')
      // 이름표 판끼리 겹치지 않음 (판은 그 글 바로 앞에 그려짐)
      const [ax, ay, aw, ah] = pill('Horizon 1'), [bx, by, bw, bh] = pill('비트코인 채굴동')
      expect(ax + aw <= bx || bx + bw <= ax || ay + ah <= by || by + bh <= ay, format).toBe(true)
    }
  })
  it('영어 이름표의 상태는 사이트 상태 줄의 짧은 말 (긴 말은 옆 건물의 이름표를 가림)', async () => {
    const [frame] = await draw('shorts', 'en', [15])
    const after = (s) => frame[frame.findIndex((c) => c.s === s) + 1].s
    expect(after('Air-cooled retrofit (2026)')).toBe('Building')
    expect(after('Bitcoin mining halls')).toBe('Closing')
    expect(said(frame)).not.toContain('Under construction')
  })
  it('한 줄에 안 들어가는 자막은 두 줄로 나누고 화면 안에 둠', async () => {
    for (const lang of ['ko', 'en']) for (const frame of await draw('shorts', lang, [11, 15, 18, 22, 26])) {
      const second = frame.find((c) => c.s?.startsWith('— '))
      for (const c of frame.filter((c) => c.s?.includes('— '))) expect(c.x + c.w).toBeLessThanOrEqual(1080 - 40)
      if (second) expect(frame.some((c) => c.s && c.x === second.x && c.y === second.y - 44)).toBe(true)
    }
    const [frame] = await draw('shorts', 'en', [15])
    expect(said(frame).some((s) => s.startsWith('— Jan 2027'))).toBe(true)
  })
  it('마무리 카드: 지표 날짜를 지표 아래에 적고 달 표시는 뺌', async () => {
    const [frame] = await draw('x', 'ko', [31.5])
    expect(rowWith(frame, '기록')).toBeUndefined()
    const pill = frame.find((c) => c.s?.startsWith('GPU ~15만')), date = frame.find((c) => c.s === '2026.03 기준')
    expect(date.y).toBeGreaterThan(pill.y)
    expect(Math.abs(date.x - (pill.x + pill.w / 2))).toBeLessThan(30)
  })
})
