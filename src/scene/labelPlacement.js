// =============================================================
// labelPlacement.js — 3D 위 건물 라벨을 위아래로 얼마나 비켜 놓을지 고르는 순수 함수
// -------------------------------------------------------------
// CampusLabel.jsx 의 CampusLabelLayout 이 화면에서 잰 사각형(픽셀)을 넘겨 부릅니다.
// 휴대폰·터치 화면에서는 라벨 단추마다 투명한 터치 영역(높이 44px, mobileHud.css 의 ::after)이 붙습니다.
// 보이는 크기만 보고 간격을 두면, 그 터치 영역이 옆 라벨의 보이는 칩 위로 넘어가
// 칩을 눌렀는데 옆 라벨이 눌리는 일이 생깁니다. 그래서 둘 다 누를 수 있는 것(터치 영역이 있는 것)이면
// 아래 두 경우도 겹친 것으로 봅니다.
//   1) 내 터치 영역이 남의 보이는 사각형을 덮음
//   2) 남의 터치 영역이 내 보이는 사각형을 덮음
// 괜찮은 경우:
//   - 한쪽이 단추 없는 글자 라벨(예: "통전 목표 2028")이면 덮어도 빼앗을 동작이 없음 → 보이는 간격만 지킴
//     (이것까지 막으면 키오와 390px 기본 화면에서 '1.6 GW' 라벨이 1px 차이로 사라졌음)
//   - 터치 영역끼리만 겹치는 것 — 빈 곳을 누를 때 어느 쪽이 눌릴지만 달라지고, 보이는 칩을 빼앗지는 않음
// =============================================================

// 터치 영역 최소 높이 (mobileHud.css 의 ::after height 와 같은 값)
export const TOUCH_MIN = 44
// 라벨 안에서 mobileHud.css 가 터치 영역을 넓히는 단추들
//   (고객 구역 배지 .zone-badge 도 넓히지만, 라벨 바깥에 있어 CampusLabel.jsx 가 따로 다룸)
export const TOUCH_TARGETS = '.building-signal, .bld-label, .bld-figure, .hz-note-zoom'

// 보이는 사각형 → 터치 영역 사각형
//   CSS 와 같게: 좌우로 4px 넓히고, 세로는 가운데를 기준으로 최소 44px
export function touchRect(rect, min = TOUCH_MIN, padX = 4) {
  const middle = (rect.top + rect.bottom) / 2
  const height = Math.max(min, rect.bottom - rect.top)
  return { left: rect.left - padX, right: rect.right + padX, top: middle - height / 2, bottom: middle + height / 2 }
}

// 여러 사각형을 모두 담는 가장 작은 사각형 (빈 목록이면 null)
export function unionRect(rects) {
  if (!rects.length) return null
  return {
    left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)),
    top: Math.min(...rects.map((r) => r.top)), bottom: Math.max(...rects.map((r) => r.bottom)),
  }
}

// 두 사각형이 겹치는지 (gapX·gapY 만큼 가까워도 겹친 것으로 봄)
const hits = (a, b, gapX = 0, gapY = 0) =>
  a.left < b.right + gapX && a.right + gapX > b.left && a.top < b.bottom + gapY && a.bottom + gapY > b.top
// 사각형을 아래로 dy 만큼 옮김 (null 이면 그대로 null)
const moveY = (r, dy) => (r ? { ...r, top: r.top + dy, bottom: r.bottom + dy } : null)

// label: { rect, touch } — rect 는 비키기 전 보이는 사각형, touch 는 터치 영역
//        (touch 가 null = 데스크톱이거나 단추 없는 글자 라벨 → 누를 수 없는 것으로 봄)
// shifts: 시도할 세로 이동량 목록(px, 앞쪽부터 우선)
// safe: 라벨을 놓아도 되는 화면 범위 {left, right, top, bottom}
// used: 이미 자리를 차지한 것들 [{ rect, touch, tight }] (먼저 놓인 라벨, 고객 구역 배지, 떠 있는 단추)
//       tight: true 면 여유 간격 없이 실제로 겹칠 때만 피함 (떠 있는 단추 — 8px 여유를 두면
//              가로 화면 스위트워터 2 에서 단추와 2px 떨어진 '개발 단계' 카드까지 숨었음)
// 결과: 놓을 수 있으면 { rect, touch, shift }, 어디에도 못 놓으면 null (라벨을 숨김)
export function pickLabelShift(label, shifts, safe, used) {
  for (const shift of shifts) {
    const rect = moveY(label.rect, shift)
    const touch = moveY(label.touch, shift)
    // 보이는 사각형이 안전 범위 안에 있어야 함
    const inside = rect.left >= safe.left && rect.right <= safe.right && rect.top >= safe.top && rect.bottom <= safe.bottom
    if (!inside) continue
    const overlaps = used.some((u) =>
      (u.tight ? hits(rect, u.rect) : hits(rect, u.rect, 8, 6))  // 보이는 것끼리: 좌우 8px·위아래 6px 간격 (예전과 같은 기준)
      || (touch && u.touch && (hits(touch, u.rect)      // 둘 다 누를 수 있을 때만: 1) 내 터치 영역이 남의 칩을 덮음
        || hits(rect, u.touch))))                       //                          2) 남의 터치 영역이 내 칩을 덮음
    if (!overlaps) return { rect, touch, shift }
  }
  return null
}
