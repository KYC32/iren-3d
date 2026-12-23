// =============================================================
// HorizonHall — 차일드레스 Horizon 건물 1동 (홀 3동)
// -------------------------------------------------------------
// 모양은 모두 childress/horizonDesign.js 가 코드로 만듦 (마당 + 닫힌 홀, 그리기 호출 몇 번)
// 건물을 고르면 세 홀의 지붕과 앞벽이 걷히고 랙 348대(홀마다 116대)가 바닥에서 솟아오름
//   전기(초록)·찬물(파랑)·데워진 물(빨강)이 도는 길을 점이 따라 흐름 (HallFlows)
// 이 파일을 받는 동안이나 실패하면 Block.jsx 가 상자 홀을 그대로 그림
// =============================================================
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { styleOf, PENDING_COLOR } from '../../data/statusStyle.js'
import { useReducedMotion } from '../useReducedMotion.js'
import { noHit } from './Block.jsx'
import { yardProps } from '../yardLight.js'
import { makeRacks } from './horizonModel.js'
import { Model } from '../childress/Model.jsx'
import { design as D } from '../childress/horizonDesign.js'
import HallFlows from './HallFlows.jsx'

const PLINTH = 0.14      // 다른 건물과 같은 낮은 기단 (선택·호버 바닥 판이 모형 밑으로 숨게)
const RISE_SEC = 0.6     // 속을 열 때 랙이 솟아오르는 시간

export default function HorizonHall({ w, d, status, beacon, nightMaterial, racks = 0 }) {
  const rackMeshes = useMemo(() => makeRacks(D.racks.spots), [])
  const reduced = useReducedMotion()
  const open = racks > 0
  const color = styleOf(status).color

  // 보일 랙 수 (추정 랙 수가 모형 자리보다 적으면 그만큼만)
  useEffect(() => {
    rackMeshes.forEach((m) => (m.count = Math.min(racks, D.racks.spots.length)))
  }, [rackMeshes, racks])
  useEffect(() => () => rackMeshes.forEach((m) => m.dispose()), [rackMeshes])

  // 속을 열면 랙이 바닥에서 솟아오름 (모션 감소 설정이면 바로)
  const riseRef = useRef()
  const rise = useRef({ start: null })
  useEffect(() => {
    rise.current.start = open ? 'next' : null
  }, [open])
  useFrame(({ clock }) => {
    const g = riseRef.current
    if (!g) return
    const r = rise.current
    if (r.start === 'next') r.start = clock.elapsedTime
    const k = reduced || r.start == null ? 1 : Math.min(1, (clock.elapsedTime - r.start) / RISE_SEC)
    const y = 0.02 + 0.98 * (1 - (1 - k) ** 3)
    if (g.scale.y !== y) g.scale.y = y
  })

  return (
    <group>
      {/* 기단 + 마우스 판정용 투명 상자 (모형 자체는 판정에서 뺌) */}
      <mesh position={[0, PLINTH / 2, 0]} receiveShadow>
        <boxGeometry args={[w + 0.28, PLINTH, d + 0.28]} />
        <meshStandardMaterial color="#9daab8" roughness={0.95} {...yardProps} />
      </mesh>
      <mesh position={[0, (PLINTH + D.top) / 2, 0]} visible={false}>
        <boxGeometry args={[w, PLINTH + D.top, d]} />
      </mesh>
      <group position={[0, PLINTH, 0]}>
        <Model name="horizon-yard" shape={D.yard} />
        <Model name="horizon-shell" shape={open ? D.open : D.closed} />
        <mesh geometry={open ? D.stripOpen : D.strip} raycast={noHit}>
          <meshStandardMaterial color={color} roughness={0.6} />
        </mesh>
        <group ref={riseRef} visible={open}>
          <group position={D.racks.position} scale={D.racks.scale}>
            {rackMeshes.map((m) => <primitive key={m.uuid} object={m} />)}
          </group>
        </group>
        {open && <HallFlows flows={D.flows} reduced={reduced} radius={0.032} spacing={0.42} speed={0.4} />}
        {/* 밤 창문 띠 (속을 열었을 땐 없음) */}
        {nightMaterial && !open && <mesh geometry={D.windows} material={nightMaterial} raycast={noHit} />}
        {beacon && <Beacon position={open ? D.lampOpen : D.lamp} reduced={reduced} />}
      </group>
    </group>
  )
}

// ---------- 시운전 경광등: 짧은 기둥 위의 작은 등 ----------
function Beacon({ position, reduced }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    const on = reduced || Math.sin(clock.elapsedTime * 5) > 0
    ref.current.material.emissiveIntensity = on ? 2.2 : 0.1
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.11, 0]} raycast={noHit}>
        <cylinderGeometry args={[0.022, 0.045, 0.22, 8]} />
        <meshStandardMaterial color="#46555c" />
      </mesh>
      <mesh ref={ref} position={[0, 0.27, 0]} raycast={noHit}>
        <cylinderGeometry args={[0.06, 0.075, 0.12, 12]} />
        <meshStandardMaterial color={PENDING_COLOR} emissive={PENDING_COLOR} emissiveIntensity={1} />
      </mesh>
    </group>
  )
}
