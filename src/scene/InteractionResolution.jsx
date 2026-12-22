// 사용자 조작 신호(interaction.js)를 받아 조작 중에만 DPR 을 1로 낮춤. 녹화에서는 쓰지 않음.
// dpr: Canvas 에 준 것과 같은 설정 ([1, max]) — 손을 떼면 이 설정의 현재 최대값으로 돌림
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { interaction } from './interaction.js'
import { createResolutionGate, resolveDpr } from './interactionResolution.js'

export default function InteractionResolution({ dpr, signal = interaction }) {
  const get = useThree((s) => s.get)
  const setDpr = useThree((s) => s.setDpr)
  const config = useRef(dpr)
  config.current = dpr
  const gate = useMemo(() => createResolutionGate({
    getDpr: () => get().viewport.dpr,
    setDpr,
    target: () => resolveDpr(config.current),
  }), [get, setDpr])
  useEffect(() => {
    gate.interaction(signal.active)
    const off = signal.subscribe((active) => gate.interaction(active))
    return () => { off(); gate.dispose() }
  }, [gate, signal])
  useFrame(() => gate.frame(), -1)
  return null
}
