// 영상 한 장면을 실제로 그려 보는 시험 — RecordDirector 와 overlay 를 브라우저 없이 돌려 화면에 적힌 글과 자리를 봄
//   (자막 글만 시험하면 그리는 코드가 옛것으로 돌아가도 모두 통과함)
import { afterEach, describe, it, expect, vi } from 'vitest'
import { PerspectiveCamera } from 'three'
import { act, createRoot } from '@react-three/fiber'
import { buildInfra } from '../../scripts/build-data.mjs'
import { viewInfra } from '../data/view.js'
import { toMonth } from '../data/timeline.js'
import { fmtMw } from '../data/format.js'
import { styleOf } from '../data/statusStyle.js'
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
  const saved = []
  const o = { font: '10px x', globalAlpha: 1, save: () => saved.push(o.globalAlpha), restore: () => { o.globalAlpha = saved.pop() }, textAlign: 'left', canvas: box, measureText: (s) => ({ width: widthOf(s, o.font) }),
    fillText: (s, x, y) => log.push({ s: String(s), x, y, w: widthOf(s, o.font), align: o.textAlign, alpha: o.globalAlpha }),
    moveTo: (x, y) => log.push({ from: [x, y] }),
    roundRect: (x, y, w, h) => log.push({ box: [x, y, w, h], alpha: o.globalAlpha }),
    arc: (x, y, r) => { o.dot = { x, y, r } }, beginPath: () => { o.dot = null },
    fill: () => { if (o.dot) log.push({ dot: o.dot, color: o.fillStyle, alpha: o.globalAlpha }) } }
  for (const k of ['lineTo', 'closePath', 'clearRect', 'drawImage', 'fillRect', 'strokeRect', 'stroke']) o[k] = () => {}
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
  it.each(['x', 'shorts'])('%s: 달 표시가 마무리 카드 앞에서 서서히 옅어지고, 카드가 뜰 때는 없음', async (format) => {
    const at = [28.6, 28.7, 28.8, 28.9, 28 + 29 / 30, 29]
    const alpha = (await draw(format, 'ko', at)).map((f) => f.find((c) => c.s?.trim() === '기록')?.alpha ?? 0)
    expect(alpha[0]).toBe(1)
    for (let i = 2; i < alpha.length; i++) expect(alpha[i], `${at[i]}초`).toBeLessThan(alpha[i - 1])
    expect(alpha[4]).toBeLessThan(0.1)
    expect(alpha[5]).toBe(0)
  })
  it('마무리 카드: 지표 날짜를 지표 아래에 적고 달 표시는 뺌', async () => {
    const [frame] = await draw('x', 'ko', [31.5])
    expect(rowWith(frame, '기록')).toBeUndefined()
    const pill = frame.find((c) => c.s?.startsWith('GPU ~15만')), date = frame.find((c) => c.s === '2026.03 기준')
    expect(date.y).toBeGreaterThan(pill.y)
    expect(Math.abs(date.x - (pill.x + pill.w / 2))).toBeLessThan(30)
  })
})

describe('지구본 장면의 핀과 이름표', () => {
  const nameOf = (s, lang) => (lang === 'ko' && s.name_ko) || s.name
  const overlap = (a, b, gap = 0) => a[0] < b[0] + b[2] + gap && b[0] < a[0] + a[2] + gap && a[1] < b[1] + b[3] + gap && b[1] < a[1] + a[3] + gap
  // 한 프레임에서: 부지 이름표(판·점 색·MW), 핀 머리, 그 밖의 판(제목·달 표시·마무리 카드)
  function read(frame, lang) {
    const names = new Map(raw.sites.map((s) => [nameOf(s, lang), s.id]))
    const labels = [], cards = []
    frame.forEach((c, i) => {
      if (!c.box) return
      const text = frame.slice(i).find((x) => x.s != null), id = names.get(text?.s)
      if (id && frame[i + 1].dot) labels.push({ id, at: frame.slice(0, i).findLast((x) => x.from).from, box: c.box, alpha: c.alpha, color: frame[i + 1].color, sub: frame[frame.indexOf(text) + 1].s })
      else if (c.box[3] > 40 && c.box[2] > 30) cards.push(c.box)
    })
    const first = frame.findIndex((c) => c.box)
    const heads = frame.slice(0, first < 0 ? undefined : first).filter((c) => c.dot).filter((_, i) => i % 3 === 2).map((c) => ({ ...c.dot, color: c.color, alpha: c.alpha }))
    const stamp = rowWith(frame, lang === 'ko' ? '기록' : 'Record')?.map((c) => c.s).join('').match(/\d{4}-\d{2}/)?.[0]
    return { labels, cards, heads, stamp }
  }
  const every = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Math.round((from + i * step) * 30) / 30)
  const CASES = [['x', 'ko'], ['x', 'en'], ['shorts', 'ko'], ['shorts', 'en']]

  it.each(CASES)('%s %s: 이름표가 서로·핀 머리·제목·달 표시·마무리 카드와 겹치지 않고 화면 안에 있음', async (format, lang) => {
    const at = [...every(0.2, 8.8, 0.2), ...every(28.2, 33.8, 0.2)], [W, H] = format === 'x' ? [1920, 1080] : [1080, 1920]
    let seen = 0
    ;(await draw(format, lang, at)).forEach((frame, i) => {
      const { labels, cards, heads } = read(frame, lang), where = `${at[i].toFixed(2)}초`
      const shown = labels.filter((l) => l.alpha > 0.25)
      seen += shown.length
      for (const l of shown) {
        const [x, y, w, h] = l.box, tag = `${where} ${l.id}`
        expect(x >= 0 && y >= 0 && x + w <= W && y + h <= H, `${tag} 화면 밖`).toBe(true)
        for (const m of shown) if (m !== l) expect(overlap(l.box, m.box), `${tag} ↔ ${m.id}`).toBe(false)
        for (const c of cards) expect(overlap(l.box, c), `${tag} ↔ 카드 ${c.map(Math.round)}`).toBe(false)
        for (const p of heads.filter((p) => p.alpha > 0.5)) expect(overlap(l.box, [p.x - p.r, p.y - p.r, p.r * 2, p.r * 2]), `${tag} ↔ 핀 머리 ${Math.round(p.x)},${Math.round(p.y)}`).toBe(false)
      }
    })
    expect(seen).toBeGreaterThan(at.length)
  })
  it.each(CASES)('%s %s: 이름표의 선이 닿는 핀이 맨 위에 있고 색이 이름표와 같음', async (format, lang) => {
    const at = [...every(0, 8.96, 1 / 30), ...every(28, 33.96, 1 / 30)]   // 모든 프레임
    ;(await draw(format, lang, at)).forEach((frame, i) => {
      const { labels, heads } = read(frame, lang)
      for (const l of labels) {
        const tag = `${at[i].toFixed(2)}초 ${l.id}`, mine = heads.findLastIndex((p) => Math.hypot(p.x - l.at[0], p.y - l.at[1]) < 0.5)
        expect(heads[mine]?.color, `${tag} 색`).toBe(l.color)
        const over = heads.slice(mine + 1).filter((p) => p.alpha > 0 && Math.hypot(p.x - heads[mine].x, p.y - heads[mine].y) < p.r + heads[mine].r)
        expect(over, `${tag} 핀을 덮는 핀`).toEqual([])
      }
    })
  })
  it.each(CASES)('%s %s: 이름표가 프레임 사이에 튀거나 다른 부지로 바뀌지 않음', async (format, lang) => {
    for (const at of [every(0.1, 8.9, 1 / 30), every(28.1, 33.9, 1 / 30)]) {
      let before = new Map()
      ;(await draw(format, lang, at)).forEach((frame, i) => {
        const now = new Map(read(frame, lang).labels.map((l) => [l.id, l]))
        for (const [id, l] of now) {
          // 핀을 따라가는 고른 움직임은 빼고, 앞 프레임과 움직임이 달라진 만큼만 봄 (글이 길어지면 한쪽 끝만 움직이므로 덜 움직인 끝으로)
          const p = before.get(id)
          l.move = p && [l.box[0] - p.box[0], l.box[1] - p.box[1], l.box[0] + l.box[2] - p.box[0] - p.box[2]]
          if (!p?.move || Math.min(l.alpha, p.alpha) < 0.1) continue
          const jerk = Math.hypot(Math.min(Math.abs(l.move[0] - p.move[0]), Math.abs(l.move[2] - p.move[2])), l.move[1] - p.move[1])
          expect(jerk, `${at[i].toFixed(2)}초 ${id}`).toBeLessThan(6)
        }
        // 또렷하던 이름표가 한 프레임 만에 다른 부지로 바뀌거나 사라지지 않음
        for (const [id, p] of before) if (p.alpha > 0.4) expect(now.has(id), `${at[i].toFixed(2)}초 ${id} 사라짐`).toBe(true)
        before = now
      })
    }
  })
  it.each(CASES)('%s %s: 이름표의 색·MW와 핀의 색이 달 표시에 적힌 달의 기록과 같음', async (format, lang) => {
    for (const frame of await draw(format, lang, [0.6, 1.5, 2.5, 3.3, 4, 4.7, 5.5, 6.3, 7, 8, 28.5, 31, 33])) {
      const { labels, heads, stamp } = read(frame, lang)
      const sites = viewInfra(raw, toMonth(stamp ?? raw.as_of.slice(0, 7))).sites
      expect(labels.length).toBeGreaterThan(0)
      for (const l of labels) {
        const site = sites.find((s) => s.id === l.id)
        expect(l.color, `${stamp} ${l.id}`).toBe(styleOf(site.status).color)
        expect(l.sub.replace(/ \+\d+$/, ''), `${stamp} ${l.id}`).toBe(fmtMw(site.grid_mw))
      }
      expect(heads.map((h) => h.color).sort()).toEqual(sites.map((s) => styleOf(s.status).color).sort())
    }
  })
  it.each(CASES)('%s %s: 마무리 카드가 텍사스의 핀을 덮지 않음', async (format, lang) => {
    const { placeGlobeCamera, planPins, projectPin } = await import('./globeFrame.js'), { SHOTS } = await import('./storyboard.js')
    const [W, H] = format === 'x' ? [1920, 1080] : [1080, 1920], close = SHOTS.at(-1)
    const plan = planPins(raw.sites, viewInfra(raw, toMonth(raw.as_of.slice(0, 7))).sites)
    const at = every(29, 34, 0.25).slice(0, -1), camera = new PerspectiveCamera(30, W / H, 0.1, 5000)
    const frames = await draw(format, lang, at)
    at.forEach((time, i) => {
      const card = read(frames[i], lang).cards.reduce((a, b) => (b[3] > a[3] ? b : a), [0, H, 0, 0])
      placeGlobeCamera(camera, close, time, W, H, (id) => plan.spot[id])
      for (const s of raw.sites.filter((s) => s.admin1 === 'US-TX')) {
        const p = projectPin(camera, plan.spot[s.id], 750, W, H, 1)
        expect(p.y0, `${time}초 ${s.id}`).toBeLessThan(card[1] - 8)
        expect(p.y, `${time}초 ${s.id}`).toBeGreaterThan(20)
      }
    })
  })
})
