// 조작 중 그림자 지도 갱신 (PART 09-03: 조작 중에만 화질 조정)
// 그림자 카메라는 부지에 고정돼 있어 카메라만 움직일 때는 그림자 지도를 다시 그릴 필요가 없음.
// 조작 중에는 자동 갱신을 멈추고, 손을 떼면 다음 프레임에 한 번 갱신한 뒤 원래 설정으로 돌림.
// 트럭·팬처럼 움직이는 물체의 그림자는 조작하는 동안만 멈춰 보일 수 있음 (대표 결정으로 허용).
// 되돌리라는 요청이 오면 POLICY 를 { mode: 'interval', every: N } 으로 바꿔 N 프레임마다만 갱신.
export const POLICY = { mode: 'freeze' }

export function createShadowGate(shadowMap, policy = POLICY) {
  let saved = null // 조작 직전의 autoUpdate (조작 중일 때만 값이 있음)
  let frame = 0
  return {
    get active() { return saved !== null },
    interaction(active) {
      if (active && saved === null) {
        saved = shadowMap.autoUpdate
        shadowMap.autoUpdate = false
        frame = 0
      } else if (!active && saved !== null) {
        shadowMap.autoUpdate = saved
        shadowMap.needsUpdate = true // 손 뗀 다음 프레임에 반드시 한 번 갱신
        saved = null
      }
    },
    // 매 프레임 렌더 전에 호출. interval 정책일 때만 조작 중에 가끔 갱신을 요청
    frame() {
      if (saved === null || policy.mode !== 'interval') return
      frame++
      if (frame % policy.every === 0) shadowMap.needsUpdate = true
    },
    dispose() { this.interaction(false) },
  }
}

// 그림자 갱신을 잠시 끈 채 fn 을 실행하고, 그 전 값을 그대로 돌려놓음 (AoLayer 깊이 패스용)
export function withoutShadowUpdate(shadowMap, fn) {
  const before = shadowMap.autoUpdate
  shadowMap.autoUpdate = false
  try { return fn() } finally { shadowMap.autoUpdate = before }
}
