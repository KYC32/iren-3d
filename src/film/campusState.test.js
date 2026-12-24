// 영상의 끝은 차일드레스 첫 화면과 같은 그림임. 사이트가 그리는 차일드레스가 영상을 만들 때와 달라지면 여기서 알려 줌
//   영상을 만들 때의 모습은 campusState.json 에 적어 둠. 건물·부지·전기·첫 카메라만 보므로 주가나 뉴스가 바뀌어도 걸리지 않음
//   다른 점을 받아들일 때: FILM_STATE=accept npx vitest run src/film/campusState.test.js 로 campusState.json 을 지금 모습으로 고침
import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { asOfMonth, viewInfra } from '../data/view.js'
import { campusHomeFrame, campusOffset } from '../scene/campusCamera.js'
import { campusStateAt, layoutCampus } from '../scene/layoutCampus.js'

const FILE = new URL('./campusState.json', import.meta.url)
const film = JSON.parse(readFileSync(new URL('../../public/film/film.json', import.meta.url), 'utf8'))
const made = JSON.parse(readFileSync(FILE, 'utf8'))
const NAME = { operating: '가동', delivered: '고객 인수', commissioning: '시운전', under_construction: '건설 중', planned: '계획', decommissioning: '폐쇄 중' }
const SHAPE = { wide: '가로', tall: '세로' }

// 사이트가 그리는 차일드레스 (3D 장면 SiteView 와 같은 계산)
const drawn = (raw = buildInfra()) => stateOf(viewInfra(raw, asOfMonth(raw.as_of)).sites.find((s) => s.id === 'childress'))
function stateOf(site) {
  const L = layoutCampus(site._raw), S = campusStateAt(L, site._raw, site._month), buildings = {}
  for (const b of S.blocks) {
    const id = b.buildingId ?? '빈 부지', one = (buildings[id] ??= { status: b.status, progress: b.progress, kind: b.kind, model: b.model, cells: [] })
    one.cells.push([b.x, b.z, ...(b.asLot ? ['비움'] : [])])
  }
  return { side: L.side, buildings, power: { mw: S.substation.mw, energized: S.powerLine.energized, flow: S.flowTargets.map((b) => b.buildingId) }, trucks: S.trucks.map((t) => t.path), home: Object.fromEntries(Object.entries(made.screens).map(([k, r]) => [k, homeAt(L, r)])) }
}
// 처음 시점의 카메라 자리: 구도를 정한 뒤 제목과 단추를 피해 화면을 옮긴 만큼 더함
function homeAt(L, { w, h, rect }) {
  const f = campusHomeFrame(L, w, h, rect), d = f.position.map((v, i) => (v - f.target[i]) / f.distance), n = Math.hypot(d[0], d[2])
  const right = [d[2] / n, 0, -d[0] / n], up = [-d[1] * d[0] / n, n, -d[1] * d[2] / n], [ox, oy] = campusOffset(f.distance, w, h, rect)
  return { dist: f.distance, p: f.position.map((v, i) => v + right[i] * ox - up[i] * oy) }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const near = (a, b) => [a.dist, ...a.p].every((v, i) => Math.abs(v - [b.dist, ...b.p][i]) < 0.02)

function differences(now, then, poses = film) {
  const out = [], ids = new Set([...Object.keys(then.buildings), ...Object.keys(now.buildings)]), [a, b] = [then, now].map((s) => Object.keys(s.buildings).filter((id) => id !== '빈 부지').length)
  if (a !== b) out.push(`건물 수: 영상 ${a}곳, 지금 ${b}곳`)
  for (const id of ids) {
    const x = then.buildings[id], y = now.buildings[id]
    if (!x || !y) { out.push(`${id}: ${x ? '영상에는 있고 지금은 없음' : '영상에는 없고 지금은 있음'}`); continue }
    if (x.status !== y.status) out.push(`${id} 상태: 영상 '${NAME[x.status]}', 지금 '${NAME[y.status]}'`)
    if (x.progress !== y.progress) out.push(`${id} 공정률: 영상 ${x.progress}, 지금 ${y.progress}`)
    if (x.kind !== y.kind || x.model !== y.model) out.push(`${id} 모양: 영상 ${x.kind}(${x.model}), 지금 ${y.kind}(${y.model})`)
    if (!same(x.cells, y.cells)) out.push(`${id} 자리: 영상 ${JSON.stringify(x.cells)}, 지금 ${JSON.stringify(y.cells)}`)
  }
  if (then.side !== now.side) out.push(`부지 크기: 영상 ${then.side}, 지금 ${now.side}`)
  if (!same(then.power, now.power)) out.push(`전기: 영상 ${JSON.stringify(then.power)}, 지금 ${JSON.stringify(now.power)}`)
  if (!same(then.trucks, now.trucks)) out.push(`납품 트럭: 영상 ${then.trucks.length}대, 지금 ${now.trucks.length}대 (또는 길이 다름)`)
  for (const k in now.home) if (!near(now.home[k], poses[k].pose)) out.push(`첫 카메라(${SHAPE[k]} 화면): 영상 거리 ${poses[k].pose.dist.toFixed(1)}, 지금 거리 ${now.home[k].dist.toFixed(1)}`)
  return out
}
const explain = (list) => `\n사이트의 차일드레스가 '지구에서 원자까지' 영상의 끝 장면과 다릅니다.\n${list.map((x) => `  - ${x}`).join('\n')}
둘 중 하나를 하세요.
  1) 영상을 다시 만든다: docs/film.md 의 '사이트를 바꿀 때'
  2) 다른 점을 받아들인다: FILM_STATE=accept npx vitest run src/film/campusState.test.js 를 돌려 campusState.json 을 고치고 함께 커밋한다.
     영상은 옛 모습으로 끝나고, 3D로 넘어가는 0.55초 동안 바뀐 곳이 겹쳐 보입니다. 첫 카메라가 다르면 받아들이지 말고 영상을 다시 만드세요.\n`

if (process.env.FILM_STATE === 'accept') { const { home, ...now } = drawn(); Object.assign(made, now); writeFileSync(FILE, JSON.stringify({ ...made, accepted: buildInfra().as_of }, null, 1).replace(/\[[^[\]{}]*\]/g, (x) => x.replace(/\s+/g, ' ')) + '\n') }

describe('영상의 끝과 사이트의 차일드레스', () => {
  it('영상을 만들 때와 같은 모습', () => { const list = differences(drawn(), made); if (list.length) expect.fail(explain(list)) })

  // 아래는 이 검사가 제 일을 하는지. 지금 자료의 값에 기대지 않음 (다른 점을 받아들인 뒤에도 그대로 통과)
  const base = drawn()
  const after = (f) => { const now = structuredClone(base); f(now); return differences(now, base, film) }
  it('건물 상태, 건물 수, 자리, 부지, 첫 카메라가 바뀌면 무엇이 다른지 말함', () => {
    const id = Object.keys(base.buildings)[0], b = base.buildings[id], other = b.status === 'planned' ? 'operating' : 'planned'
    expect(after((s) => { s.buildings[id].status = other })).toEqual([`${id} 상태: 영상 '${NAME[b.status]}', 지금 '${NAME[other]}'`])
    expect(after((s) => { s.buildings[id].cells[0][0] += 1 })[0]).toContain(`${id} 자리`)
    const fewer = after((s) => { delete s.buildings[id] })
    expect(fewer[0]).toMatch(/^건물 수: 영상 \d+곳, 지금 \d+곳$/); expect(fewer[1]).toBe(`${id}: 영상에는 있고 지금은 없음`)
    expect(after((s) => { s.side += 2 })[0]).toContain('부지 크기')
    expect(after((s) => { s.home.wide.dist += 5 })[0]).toContain('첫 카메라(가로 화면)')
    expect(explain(['x'])).toMatch(/영상을 다시 만든다[\s\S]*받아들인다: FILM_STATE=accept/)
  })
  it('부지 넓이나 건물 상태를 자료에서 고치면 걸리고, 글·출처·주가에는 걸리지 않음', () => {
    const edit = (f) => { const raw = structuredClone(buildInfra()); f(raw.sites.find((s) => s.id === 'childress'), raw); return differences(drawn(raw), base).join('\n') }
    expect(edit((s) => { s.acres = 5000 })).toMatch(/부지 크기[\s\S]*첫 카메라/)
    expect(edit((s) => { s.buildings.pop() })).toContain('건물 수')
    expect(edit((s, raw) => { s.name_ko = '다른 이름'; s.sources = []; raw.prices = { IREN: 1 }; raw.companies[0].shares = 1 })).toBe('')
  })
})
