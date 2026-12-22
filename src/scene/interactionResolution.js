// 조작 중 렌더 해상도(DPR) 낮춤 (PART 09-04: 조작 중에만 화질 조정)
// 사용자가 카메라를 조작하는 동안만 DPR 을 low(1)로 낮추고, 손을 떼면 그때의 설정 최대값으로 돌림.
// 설정 최대값은 Canvas dpr 설정([1, max])과 기기 DPR 로 정함 — 성능 감시가 max 를 바꿨으면 그 값을 따름.
// 기기 DPR 이 1 이면(일반 데스크톱) 아무것도 바꾸지 않음.
// 에뮬레이션에서는 이득을 확인하지 못했고 크기 변경 순간 비용이 관찰됨 (docs/perf/09-04-interaction-dpr.md).
// 조작 중 DPR. 다른 값으로 바꾸거나 null 로 두면 이 기능 전체를 끔.
// 기본은 끔(null): 이득이 확인되지 않아 실기기 판정 전까지 끔 (대표 결정 D3, 2026-12-22, docs/perf/14-integration.md 7절).
// 다시 켜려면 1 로 바꾸고 interactionResolution.test.jsx 의 기본값 검사도 함께 고친다 (같은 문서 5-1절).
export const INTERACTION_DPR = null

// R3F calculateDpr 과 같은 규칙: [min, max] 면 기기 DPR 을 그 범위로 자름
export function resolveDpr(dpr, device = globalThis.devicePixelRatio ?? 2) {
  return Array.isArray(dpr) ? Math.min(Math.max(dpr[0], device), dpr[1]) : dpr
}

export function createResolutionGate({ getDpr, setDpr, target, low = INTERACTION_DPR }) {
  let active = false
  const off = low === null || low === undefined
  return {
    get active() { return active },
    interaction(next) {
      if (off) return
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
      if (off) return
      if (active && target() > low && getDpr() !== low) setDpr(low)
    },
    dispose() { this.interaction(false) },
  }
}
