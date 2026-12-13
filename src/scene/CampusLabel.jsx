import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import Html from './SafeHtml.jsx'
import { campusViewport } from './campusCamera.js'
import { pickLabelShift, touchRect, unionRect, TOUCH_TARGETS } from './labelPlacement.js'

export function CampusLabel({ children, priority = 20, position, hideOnOverlap = false }) {
  return <Html position={position} center zIndexRange={[12, 0]}>
    <div className="campus-label" data-priority={priority} data-hide-on-overlap={hideOnOverlap ? "1" : "0"}>{children}</div>
  </Html>
}

// 히스테리시스를 두어 확대 경계에서 라벨이 깜빡이지 않게 합니다.
export function useCampusDetail(side) {
  const [detail, setDetail] = useState(false)
  const current = useRef(false)
  useFrame(({ controls }) => {
    if (!controls) return
    const next = controls.distance < side * (current.current ? 3.5 : 3.1)
    if (next !== current.current) { current.current = next; setDetail(next) }
  })
  return detail
}

// 휴대폰·터치 태블릿 (mobileHud.css 가 라벨 단추에 높이 44px 터치 영역을 붙이는 조건과 같음)
const TOUCH_QUERY = '(max-width:767px), (max-width:1100px) and (pointer:coarse)'

// 라벨 실제 너비(한/영 포함)를 이용해 화면 경계와 겹침을 피합니다.
// DOM 크기만 읽고, 가려도 공간은 보존하므로 다음 검사에서 다시 나타날 수 있습니다.
// 자리 고르는 규칙은 labelPlacement.js (터치 화면이면 터치 영역까지 따져서 옆 라벨의 칩을 덮지 않게 함)
export function CampusLabelLayout() {
  const last = useRef(0)
  useFrame(({ clock, size }) => {
    if (clock.elapsedTime >= last.current && clock.elapsedTime - last.current < 0.12) return
    last.current = clock.elapsedTime
    const safe = campusViewport(size.width, size.height)
    const touch = !!window.matchMedia?.(TOUCH_QUERY).matches
    const labels = [...document.querySelectorAll('.campus-label')]
      .map((el) => ({ el, rect: el.getBoundingClientRect(), priority: Number(el.dataset.priority) }))
      .sort((a, b) => b.priority - a.priority)
    // 이미 자리를 차지한 것: 보이는 고객 구역 배지 (터치 화면이면 배지의 터치 영역도)
    const used = [...document.querySelectorAll('.campus-callout')]
      .filter(el=>el.style.visibility==='visible').map(el=>{const rect=el.getBoundingClientRect();return {rect,touch:touch?touchRect(rect):null}})
    // 모바일에서 3D 위에 떠 있는 '전력 현황' 단추도 피함 (확대하거나 가로 화면이면 라벨이 그 밑으로 들어갔음)
    //   실제로 겹칠 때만 피함 (tight) — 단추는 3D 위 층에 있어 라벨의 투명 터치 영역이 단추를 가로챌 수 없음 (touch: null)
    const toggle = document.querySelector('.metrics-toggle')?.getBoundingClientRect()
    if (toggle?.width) used.push({ rect: toggle, touch: null, tight: true })
    for (const { el, rect: measured } of labels) {
      const previous = Number(el.dataset.shift ?? 0)
      const previousX = Number(el.dataset.shiftX ?? 0)
      // 지난번에 비켜 놓은 만큼 되돌린 "원래 자리" 사각형
      const unshift = (r) => ({ left: r.left - previousX, right: r.right - previousX, top: r.top - previous, bottom: r.bottom - previous })
      const base = unshift(measured)
      // 터치 화면: 라벨 안 단추들의 터치 영역을 합친 사각형 (단추가 없는 라벨은 null)
      const targets = touch ? [...el.querySelectorAll(TOUCH_TARGETS)].map((b) => touchRect(unshift(b.getBoundingClientRect()))) : []
      // 트럭은 위치를 옮기지 않고, 원래 위치에서 겹치면 숨깁니다.
      const shifts = el.dataset.hideOnOverlap === '1' ? [0]
        : el.firstElementChild?.classList.contains('scene-value')
          ? [0, -28, 28, -56, 56, -84, 84, -112, 112]
          : [0, -28, 28, -56, 56]
      const placed = pickLabelShift({ rect: base, touch: unionRect(targets) }, shifts, safe, used)
      el.style.visibility = placed ? 'visible' : 'hidden'
      el.style.pointerEvents = placed ? '' : 'none'
      if (placed) {
        el.style.translate = `0px ${placed.shift}px`
        el.dataset.shiftX = '0'
        el.dataset.shift = String(placed.shift)
        el.style.setProperty('--leader-length', `${Math.abs(placed.shift)}px`)
        el.style.setProperty('--leader-top', placed.shift < 0 ? '100%' : 'auto')
        el.style.setProperty('--leader-bottom', placed.shift > 0 ? '100%' : 'auto')
        used.push({ rect: placed.rect, touch: placed.touch })
      }
    }
  })
  return null
}
