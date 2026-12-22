// 조작하지 않는 평소 화면의 그림자 지도 갱신 방식 (PART 10 · 10-03).
// 기본값 'every' 는 지금과 같음(매 프레임 갱신). 다른 값은 대표 결정 전까지 켜지 않음.
//   { mode: 'every' }               매 프레임 갱신 (기본, 이 부품을 붙이지 않음)
//   { mode: 'interval', every: N }  N 프레임마다 한 번 갱신
//   { mode: 'change' }              해 방향이 바뀌거나 그림자를 드리우는 물체 수가 바뀔 때만 갱신
// 'interval'·'change' 에서는 트럭·소·크레인처럼 움직이는 물체의 그림자가 갱신 사이에 제자리에 남음.
// 조작 중에는 건드리지 않음: 조작 중 정책은 interactionShadows.js(POLICY)가 맡음.
export const IDLE_SHADOW = { mode: 'every' }

// 해 방향이 이 각도(라디안, 약 0.5°)보다 많이 바뀌면 다시 그림
export const LIGHT_TURN = 0.0087
// 'change' 에서 그림자를 드리우는 물체를 다시 세는 간격(프레임)
export const RECOUNT = 30

export function createIdleShadowGate(shadowMap, policy = IDLE_SHADOW, { light = () => null, casters = () => 0 } = {}) {
  let frame = 0, saved = null, lastDir = null, lastCount = null
  const turned = (dir) => {
    if (!dir) return false
    if (!lastDir) return true
    const dot = dir[0] * lastDir[0] + dir[1] * lastDir[1] + dir[2] * lastDir[2]
    return Math.acos(Math.min(1, Math.max(-1, dot))) > LIGHT_TURN
  }
  return {
    // 매 프레임, 렌더 전에 부름. active = 사용자 조작 중
    frame(active) {
      if (policy.mode === 'every' || active) { if (active) lastDir = null; return }
      if (saved === null) saved = shadowMap.autoUpdate
      shadowMap.autoUpdate = false
      frame++
      if (policy.mode === 'interval') {
        if (frame % Math.max(1, policy.every) === 1 || policy.every <= 1) shadowMap.needsUpdate = true
        return
      }
      const dir = light()
      let update = turned(dir)
      if (frame % RECOUNT === 1) {
        const count = casters()
        if (count !== lastCount) { update = true; lastCount = count }
      }
      if (update) { shadowMap.needsUpdate = true; if (dir) lastDir = dir }
    },
    dispose() {
      if (saved !== null) { shadowMap.autoUpdate = saved; shadowMap.needsUpdate = true }
      saved = null
    },
  }
}
