// 투어 단계의 시계: 단계(stepKey)가 바뀌면 0 부터 세고, 일시정지했다 이으면 멈춘 데서 이어 셈
//   지난 시간을 화면 상태(state)에서 읽으면 단계가 바뀐 순간에 앞 단계의 값이 들어와 새 단계가 바로 끝남
//   → 어느 단계의 시간인지와 함께 ref 에 적어 두고, 단계가 다르면 버림
import { useEffect, useRef, useState } from 'react'

export function useStepClock({ stepKey, dur, paused, onEnd }) {
  const [elapsed, setElapsed] = useState(0) // 진행 막대에 쓰는 지난 시간(ms)
  const spent = useRef({ key: stepKey, ms: 0 })
  const end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })
  useEffect(() => {
    if (spent.current.key !== stepKey) { spent.current = { key: stepKey, ms: 0 }; setElapsed(0) }
    if (!dur || paused) return
    const start = performance.now() - spent.current.ms
    const id = setInterval(() => {
      const ms = performance.now() - start
      if (ms >= dur) { clearInterval(id); end.current() }
      else { spent.current.ms = ms; setElapsed(ms) }
    }, 100)
    return () => clearInterval(id)
  }, [stepKey, dur, paused])
  return elapsed
}
