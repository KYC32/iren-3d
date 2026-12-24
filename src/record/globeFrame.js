// =============================================================
// globeFrame — 영상 지구본 장면의 계산만 모음 (그리는 곳: RecordGlobe.jsx 공 · overlay.js 핀과 이름표)
//   카메라 자리 · 핀의 화면 자리와 높이 · 이름표 자리. 화면 없이 계산해서 globe.test.js 가 모든 장면을 검사함
// =============================================================
import { Vector3 } from 'three'
import { GLOBE_RADIUS as R, latLngToVec3, spreadPins, labelRanks } from '../scene/geo.js'
import { clamp01, easeInOut, lerp } from './storyboard.js'

// 지구본 전체가 화면에 알맞게 들어오는 고도 (세로 화면은 가로 폭 기준으로 더 멀리)
function baseAlt(aspect) {
  const D = 200 / 0.78 / (0.536 * Math.min(1, aspect)) // 0.536 = 2·tan(15°), fov 30
  return D / 100 - 1
}

// ---------- 카메라 ----------
// 장면(storyboard 의 globe 장면)의 진행률에 맞춰 카메라를 놓음. fw, fh = 그림 크기, siteOf(id) = { lat, lng }
//   cam 의 x, y = 지구본을 화면 너비·높이의 그 비율만큼 오른쪽·아래로 옮김
//   hold = 그 사이트의 땅이 화면 높이의 그 비율에 오게 함 (마무리 카드가 핀을 덮지 않게)
export function placeGlobeCamera(camera, shot, time, fw, fh, siteOf) {
  const e = easeInOut(clamp01((time - shot.t0) / (shot.t1 - shot.t0)))
  const { from: a, to: b, hold } = shot.cam[fw < fh ? 'tall' : 'wide']
  const mix = (key) => lerp(a[key] ?? 0, b[key] ?? 0, e)
  const base = baseAlt(fw / fh)
  camera.clearViewOffset()
  if (shot.fly) {
    // 날아 들어가기: 위치는 사이트 상공으로, 시선은 지구 중심 → 사이트 지표로
    const site = siteOf(shot.fly)
    camera.position.copy(latLngToVec3(lerp(a.lat, site.lat, e), lerp(a.lng, site.lng, e), lerp(a.alt * base, b.height, e)))
    camera.lookAt(latLngToVec3(site.lat, site.lng, 0).multiplyScalar(e))
  } else {
    camera.position.copy(latLngToVec3(mix('lat'), mix('lng'), mix('alt') * base))
    camera.lookAt(0, 0, 0)
  }
  camera.updateMatrixWorld()
  let y = mix('y')
  if (hold) {
    const s = siteOf(hold.site), v = latLngToVec3(s.lat, s.lng, 0).project(camera)
    y = lerp(...hold.y, e) - (1 - v.y) / 2
  }
  camera.setViewOffset(fw, fh, -fw * mix('x'), -fh * y, fw, fh)
}

// 멀리 0 → 가까이 1 (경계선의 진하기)
export const near01 = (camera) => clamp01((330 - camera.position.length()) / 130)
// 빛은 카메라에 붙은 왼쪽 위 → 지구본이 돌아도 밝은 쪽이 화면에서 그대로
export function lightDirection(camera, out) {
  const f = camera.position.clone().normalize(), r = new Vector3(0, 1, 0).cross(f).normalize(), up = f.clone().cross(r)
  return out.copy(f).multiplyScalar(0.62).addScaledVector(r, -0.52).addScaledVector(up, 0.58).normalize()
}

// ---------- 핀 ----------
export const PIN_HEAD = 8.5 // 머리 반지름 (1080 기준 px)
// 핀 높이(px, 땅에서 머리 가운데까지) ∝ √MW. 화면에서 늘 곧게 서므로, 지구본 어디에 있어도 높은 핀이 더 큰 부지
export const pinHeight = (mw) => 10 + 1.5 * Math.sqrt(mw)

// 사이트 → 핀이 설 자리와 무리. 모든 부지(raw)와 기준일의 상태로 한 번만 정함
//   → 달이 흐르며 부지가 나타나거나 상태가 바뀌어도 핀과 이름표가 옮겨 다니지 않음
export function planPins(rawSites, finalSites) {
  const at = rawSites.map((s) => ({ id: s.id, ...s.coord }))
  const spot = spreadPins(at, 0.8), ranks = labelRanks(finalSites)
  const groups = finalSites.filter((s) => ranks[s.id].lead).map((s) => [s.id, ...ranks[s.id].members.map((o) => o.id)])
  // 이름표는 핀의 오른쪽. 같은 무리의 핀이 동쪽에 있으면 왼쪽 (이웃 핀을 가리지 않게)
  const left = Object.fromEntries(at.map((s) => [s.id, at.some((o) => o.id !== s.id && o.lng > s.lng + 0.5 && Math.hypot(o.lat - s.lat, o.lng - s.lng) < 5.5)]))
  return { spot, groups, left }
}

const v = new Vector3()
// 핀의 화면 자리: 땅(x, y0), 머리(x, y), shown = 보이는 정도(지구본 가장자리로 갈수록 옅어짐), ring(r) = 땅에 누운 고리의 점들
export function projectPin(camera, spot, mw, W, H, u) {
  const base = latLngToVec3(spot.lat, spot.lng, 0), n = base.clone().normalize()
  const toCam = camera.position.clone().sub(base), facing = toCam.clone().normalize().dot(n) // 1 정면, 0 가장자리
  const px = (p) => { v.copy(p).project(camera); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H] }
  const [x, y0] = px(base)
  const unit = (toCam.length() * 2 * Math.tan((camera.fov * Math.PI) / 360)) / H * u // 화면 1px(1080 기준)의 길이
  const east = new Vector3(0, 1, 0).cross(n).normalize(), north = n.clone().cross(east)
  const ring = (r) => Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2
    return px(base.clone().addScaledVector(east, Math.cos(a) * r * unit).addScaledVector(north, Math.sin(a) * r * unit))
  })
  return { x, y0, y: y0 - pinHeight(mw) * u, ring, shown: clamp01((facing - 0.2) / 0.2) }
}

// ---------- 이름표 자리 ----------
// items: { x, y(머리), w(판 너비), left } → 판의 왼쪽 끝 bx 와 가운데 높이 by 를 채움
//   가로로 겹치는 이름표끼리 위아래로 벌림. 벌리는 양이 가로 겹침에 따라 이어지게 변해서 프레임 사이에 튀지 않음
export function placeLabels(items, u) {
  const h = 30 * u, gap = 8 * u, dx = 22 * u
  for (const p of items) {
    p.bx = p.left ? p.x - dx - p.w : p.x + dx
    p.by = p.y - 4 * u
  }
  const list = [...items].sort((a, b) => a.y - b.y)
  for (let k = 0; k < 24; k++) for (let i = 1; i < list.length; i++) for (let j = 0; j < i; j++) {
    const a = list[j], b = list[i]
    const ox = Math.min(a.bx + a.w, b.bx + b.w) - Math.max(a.bx, b.bx)
    const need = (h + gap) * clamp01(ox / (40 * u) + 1) - (b.by - a.by)
    if (need > 0) { a.by -= need / 2; b.by += need / 2 }
  }
  return list
}
