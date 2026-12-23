import { realRelief, terrainHeight } from './campusLandscape.js'

// 등고선 간격(m). 땅이 평평할수록 촘촘해야 읽힘
const CONTOUR_M = { childress: 2.5, 'sweetwater-1': 5, kiowa: 5, 'prince-george': 2.5 }
// 높이 배율. 기본 2배 (넓은 부지는 1칸이 39-65 m 라 실제 비율이면 땅이 거의 평평해 보임)
//   Prince George 는 12에이커라 1칸 = 7.35 m. 2배면 남쪽 40 m 비탈이 건물을 압도해서 실제 비율로 둠
const EXAGGERATION = { 'prince-george': 1 }
const cache = new WeakMap()

// 실측 자료가 끝나는 곳(edge) 근처부터 높낮이를 천천히 평평하게 (땅이 화면 끝까지 이어지는 부지용)
const settle = (relief, edge) => (x, z) => {
  const k = Math.min(1, Math.max(0, (Math.hypot(x, z) / edge - .8) / .45))
  return relief(x, z) * (1 - k * k * (3 - 2 * k))
}

// 경관 설정에 실측 높이를 더해 돌려줌. 같은 객체를 다시 쓰므로 식생을 매번 다시 계산하지 않음
export function withRealTerrain(siteId, profile, grid, open = false) {
  if (!profile || !grid) return profile
  const exaggeration = EXAGGERATION[siteId] ?? 2
  const relief = realRelief(grid, exaggeration)
  if (!cache.has(grid)) cache.set(grid, {
    ...profile, relief: open ? settle(relief, grid.half_m / grid.m_per_unit) : relief, realTerrain: grid,
    contourM: CONTOUR_M[siteId], floorY: reliefFloorY(grid, exaggeration),
  })
  return cache.get(grid)
}

const FLOOR_Y = -.32   // 장면 바닥의 기본 높이

// 장면 바닥(불투명)이 내려가는 땅을 가리지 않도록 가장 낮은 땅보다 조금 아래 높이를 돌려줌
export function reliefFloorY({ dm, m_per_unit, pad_dm = 0 }, exaggeration = 2) {
  const lowest = (Math.min(...dm) - pad_dm) / 10 / m_per_unit * exaggeration
  return Math.min(FLOOR_Y, -.28 + lowest - .04)
}

// 그 자리에 세우는 시설의 밑동 높이: 부지 판 위는 0, 밖은 지형 높이
export function groundY(x, z, side, relief) {
  return Math.max(Math.abs(x), Math.abs(z)) <= side / 2 ? 0 : terrainHeight(x, z, side, relief)
}

// 땅이 가장자리에서 배경으로 사라지는 정도 (0 = 또렷, 1 = 완전히 사라짐)
export function landFade(x, z, side) {
  return Math.min(1, Math.max(0, (Math.hypot(x, z) / side - .87) / .38))
}

// 화면 끝까지 이어지는 땅(campusAppearance 의 land)에 쓰는 값들
//   가까운 곳은 지금과 같은 간격의 격자, 바깥은 점점 커지는 칸 몇 개로 부지의 LAND_REACH 배까지 → 점이 거의 늘지 않음
export const LAND_REACH = 20
export const LAND_OUTER = 9 // 한쪽에 더하는 바깥 칸 수
export function landAxis(side, segments) {
  const inner = side * 1.35, outer = LAND_OUTER, grow = (LAND_REACH * side / inner) ** (1 / outer), out = []
  for (let i = outer; i > 0; i--) out.push(-inner * grow ** i)
  for (let i = 0; i <= segments; i++) out.push(-inner + (2 * inner * i) / segments)
  for (let i = 1; i <= outer; i++) out.push(inner * grow ** i)
  return out
}
// 안개: 카메라 거리에 맞춤. 부지 뒤쪽 모서리(카메라에서 부지 한 변의 0.5배 뒤)보다 먼 곳에서 시작해
//   휴대폰처럼 먼 카메라에서도 건물은 흐려지지 않고, 처음 화면의 맨 위(거리의 약 1.56배)에서 거의 하늘빛이 됨
export function landFog(distance, side) {
  const near = distance + side * .5
  return { near, far: Math.max(near + side * .9, distance * 1.62) }
}

// 도로 높이: 트럭 출발점(부지 끝 + 7칸)까지는 부지와 같은 높이, 그 뒤 7칸에 걸쳐 지형 위로 내려앉음
export function roadY(x, z, side, relief) {
  const k = Math.min(1, Math.max(0, (Math.abs(x) - side / 2 - 7) / 7))
  const ease = k * k * (3 - 2 * k)
  return .03 + (terrainHeight(x, z, side, relief) + .05 - .03) * ease
}

// 실측 지형 위를 달리는 도로의 모양 값. rows = 1칸마다 양쪽 가장자리 높이·투명도, dashes = 중앙 점선
// open: 땅이 화면 끝까지 이어지는 부지. 도로도 사라지지 않고 안개 속까지 뻗음
export function roadStrip(side, roadZ, depth, relief, open = false) {
  const end = Math.ceil(side * (open ? 2.6 : 1.22)), rows = [], dashes = []
  const alphaAt = (x) => { if (open) return 1; const f = landFade(x, roadZ, side); return 1 - f * f * (3 - 2 * f) }
  for (let x = -end; x <= end; x++) {
    rows.push({ x, north: roadY(x, roadZ - depth / 2, side, relief), south: roadY(x, roadZ + depth / 2, side, relief), alpha: alphaAt(x) })
  }
  if (open) { // 먼 곳은 곧은 한 토막이면 충분함
    const far = side * 9, [a, b] = [rows[0], rows.at(-1)]
    rows.unshift({ ...a, x: -far })
    rows.push({ ...b, x: far })
  }
  for (let x = -end; x + 1.1 <= end; x += 2.4) {
    dashes.push({ x0: x, x1: x + 1.1, y0: roadY(x, roadZ, side, relief) + .015, y1: roadY(x + 1.1, roadZ, side, relief) + .015, alpha: alphaAt(x + .55) })
  }
  return { rows, dashes }
}
