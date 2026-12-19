// 사용자가 카메라를 직접 조작하는 동안만 켜지는 신호 (PART 09: 조작 중에만 화질 조정)
// - 끌기: controlstart 에 시작, 모든 포인터를 뗀 controlend 에 끝 (두 손가락이면 controlstart 가 두 번 옴)
// - 휠: control 만 오므로 마지막 휠 뒤 WHEEL_GAP ms 에 끝
// - 투어 자동 회전, 녹화(RecordDirector), 프로그램 이동(setLookAt 등)은 이 이벤트를 내지 않아 조작으로 잡히지 않음
// 화질을 바꾸는 쪽은 subscribe 로 시작·끝을 받거나 매 프레임 active 를 읽음 (React 다시 그리기 없음)
export const WHEEL_GAP = 250

export function createInteraction({ setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let dragging = false
  let wheelTimer = null
  let active = false
  const listeners = new Set()
  const emit = (next) => {
    if (next === active) return
    active = next
    for (const fn of [...listeners]) fn(active)
  }
  const settle = () => emit(dragging || wheelTimer !== null)
  return {
    get active() { return active },
    start() { dragging = true; settle() },
    end() { dragging = false; settle() },
    // 끌기 중의 control 은 끌기에 속함. 끌기가 아닐 때만 휠로 봄
    control() {
      if (dragging) return
      if (wheelTimer !== null) clearTimer(wheelTimer)
      wheelTimer = setTimer(() => { wheelTimer = null; settle() }, WHEEL_GAP)
      settle()
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    // 컨트롤이 바뀌거나 사라질 때: 남은 휠 타이머까지 지우고 끝으로 (구독은 유지)
    reset() {
      if (wheelTimer !== null) clearTimer(wheelTimer)
      wheelTimer = null
      dragging = false
      settle()
    },
  }
}

// 앱의 3D 화면은 CameraRig 하나라 신호도 모듈에 하나. CameraRig 가 연결하고 화질 쪽이 같은 객체를 읽음
export const interaction = createInteraction()

// camera-controls 인스턴스에 연결하고 해제 함수를 돌려줌
export function attachInteraction(controls, signal = interaction) {
  const start = () => signal.start()
  const end = () => signal.end()
  const control = () => signal.control()
  controls.addEventListener('controlstart', start)
  controls.addEventListener('controlend', end)
  controls.addEventListener('control', control)
  return () => {
    controls.removeEventListener('controlstart', start)
    controls.removeEventListener('controlend', end)
    controls.removeEventListener('control', control)
    signal.reset()
  }
}
