// 조작 중 렌더 해상도(DPR) 낮춤 (PART 09-04: 조작 중에만 화질 조정)
// 사용자가 카메라를 조작하는 동안만 DPR 을 low(1)로 낮추고, 손을 떼면 그때의 설정 최대값으로 돌림.
// 설정 최대값은 Canvas dpr 설정([1, max])과 기기 DPR 로 정함 — 성능 감시가 max 를 바꿨으면 그 값을 따름.
// 기기 DPR 이 1 이면(일반 데스크톱) 아무것도 바꾸지 않음.

// R3F calculateDpr 과 같은 규칙: [min, max] 면 기기 DPR 을 그 범위로 자름
export function resolveDpr(dpr, device = globalThis.devicePixelRatio ?? 2) {
  return Array.isArray(dpr) ? Math.min(Math.max(dpr[0], device), dpr[1]) : dpr
}

export function createResolutionGate({ getDpr, setDpr, target, low = 1 }) {
  let active = false
  return {
    get active() { return active },
    interaction(next) {
      if (next && !active) {
        active = true
        if (target() > low && getDpr() !== low) setDpr(low)
      } else if (!next && active) {
        active = false
        const full = target()
        if (getDpr() !== full) setDpr(full)
      }
    },
    // Scene 이 다시 그려지면 R3F 가 설정 dpr 로 되돌리므로, 조작 중에는 매 프레임 낮은 값을 다시 확인
    frame() {
      if (active && target() > low && getDpr() !== low) setDpr(low)
    },
    dispose() { this.interaction(false) },
  }
}
