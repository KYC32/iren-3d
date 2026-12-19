// 사용자 조작 신호(interaction.js)를 받아 그림자 지도 갱신을 조작 중에만 멈춤. 녹화에서는 쓰지 않음.
import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { interaction } from './interaction.js'
import { createShadowGate } from './interactionShadows.js'

export default function InteractionShadows({ signal = interaction }) {
  const gl = useThree((s) => s.gl)
  const gate = useMemo(() => createShadowGate(gl.shadowMap), [gl])
  useEffect(() => {
    gate.interaction(signal.active)
    const off = signal.subscribe((active) => gate.interaction(active))
    return () => { off(); gate.dispose() }
  }, [gate, signal])
  // 렌더보다 먼저 실행 (SkyRig 와 같은 −1): interval 정책의 갱신 요청이 같은 프레임에 반영됨
  useFrame(() => gate.frame(), -1)
  return null
}
