// =============================================================
// 소개 영상 지구본의 경계선을 미리 계산하는 스크립트
// 사용법: npm run geo:fetch (처음 한 번) → npm run geo   (결과: public/data/borders.json)
// -------------------------------------------------------------
//   countries : 나라 사이의 경계 (해안선은 지구본 그림에 있어 뺌)
//   states    : 미국·캐나다·호주의 주 사이 경계
//   focus     : 사이트가 있는 주의 외곽선 — 가까이서 진하게
// 모두 Natural Earth 50m 하나에서 뽑아 서로, 그리고 지구본 그림(build-globe-image.py)과 어긋나지 않습니다.
// 좌표는 [경도, 위도, 경도, 위도, ...] 평평한 배열, 소수 둘째 자리로 반올림합니다.
// =============================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { mesh } from 'topojson-client'
import { buildInfra } from './build-data.mjs'

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const STATES = new URL('./.cache/ne_50m_admin_1_states_provinces.geojson', import.meta.url)
if (!existsSync(STATES)) throw new Error('Natural Earth 원본이 없음 — npm run geo:fetch 를 먼저 실행하세요')

// 선 하나를 단순화: 가까운 점(약 minDeg 미만)은 건너뛰고 반올림
function simplify(coords, minDeg) {
  const out = []
  let px = null, py = null
  coords.forEach(([x, y], i) => {
    if (px !== null && i < coords.length - 1 && Math.hypot(x - px, y - py) < minDeg) return
    out.push(Math.round(x * 100) / 100, Math.round(y * 100) / 100)
    px = x; py = y
  })
  return out
}

const world = read('../node_modules/world-atlas/countries-50m.json')
const countries = mesh(world, world.objects.countries, (a, b) => a !== b).coordinates.map((l) => simplify(l, 0.08))

const ringsOf = (f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat()
const provinces = read(STATES).features.filter((f) => ['USA', 'CAN', 'AUS'].includes(f.properties.adm0_a3))
// 같은 나라의 두 주에 똑같이 들어 있는 변 = 주와 주가 맞닿은 선 (해안선은 한 주에만, 국경은 다른 나라에 있어 빠짐)
const key = ([x, y]) => `${x.toFixed(5)},${y.toFixed(5)}`
const edgeKey = (f, a, b) => f.properties.adm0_a3 + [key(a), key(b)].sort().join(' ')
const count = new Map()
const edges = (f, each) => ringsOf(f).forEach((ring) => { for (let i = 1; i < ring.length; i++) each(edgeKey(f, ring[i - 1], ring[i]), ring[i - 1], ring[i]) })
for (const f of provinces) edges(f, (k) => count.set(k, (count.get(k) ?? 0) + 1))
const states = []
const drawn = new Set()
for (const f of provinces) {
  let run = []
  const end = () => { if (run.length > 1) states.push(simplify(run, 0.08)); run = [] }
  edges(f, (k, a, b) => {
    if (count.get(k) < 2 || drawn.has(k)) return end()
    drawn.add(k)
    if (!run.length || key(run.at(-1)) !== key(a)) { end(); run = [a] }
    run.push(b)
  })
  end()
}

// 사이트가 있는 주 (데이터의 admin1, 예: US-TX, CA-BC). 작은 섬까지 두르면 해안이 지저분해져 큰 땅만
const homes = new Set(buildInfra().sites.map((s) => s.admin1).filter(Boolean))
const area = (ring) => Math.abs(ring.reduce((n, [x, y], i) => { const [p, q] = ring[(i + 1) % ring.length]; return n + x * q - p * y }, 0) / 2)
const focus = provinces.filter((f) => homes.has(f.properties.iso_3166_2)).flatMap((f) => ringsOf(f).filter((r) => area(r) > 2).map((r) => simplify(r, 0.05)))

const json = JSON.stringify({ countries, states, focus })
writeFileSync(new URL('../public/data/borders.json', import.meta.url), json)
console.log(`✅ borders.json: 국경 ${countries.length} · 주 경계 ${states.length} · 사이트가 있는 주 ${focus.length} (${(json.length / 1024).toFixed(0)} KB)`)
