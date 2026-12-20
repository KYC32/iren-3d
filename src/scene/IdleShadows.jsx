// 평소 화면의 그림자 지도 갱신 방식(idleShadows.js). 기본값 'every' 에서는 Scene 이 이 부품을 붙이지 않음.
import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { interaction } from './interaction.js'
import { IDLE_SHADOW, createIdleShadowGate } from './idleShadows.js'

// 그림자를 드리우는 해(방향광)의 방향: 위치를 정규화한 값
function lightDir(scene) {
  let found = null
  scene.traverse((o) => { if (!found && o.isDirectionalLight && o.castShadow) found = o })
  if (!found) return null
  const p = found.position, len = Math.hypot(p.x, p.y, p.z) || 1
  return [p.x / len, p.y / len, p.z / len]
}
function casterCount(scene) {
  let n = 0
  scene.traverseVisible((o) => { if ((o.isMesh || o.isInstancedMesh) && o.castShadow) n++ })
  return n
}

export default function IdleShadows({ signal = interaction, policy = IDLE_SHADOW }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const gate = useMemo(() => createIdleShadowGate(gl.shadowMap, policy, {
    light: () => lightDir(scene), casters: () => casterCount(scene),
  }), [gl, scene, policy])
  useEffect(() => () => gate.dispose(), [gate])
  // SkyRig(−1)가 해 위치를 옮긴 뒤, 렌더 전에 판단
  useFrame(() => gate.frame(signal.active), -0.5)
  return null
}
