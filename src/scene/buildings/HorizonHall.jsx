// =============================================================
// HorizonHall — 차일드레스 Horizon 건물 1동
// -------------------------------------------------------------
// 외형: childress/horizonDesign.js 가 코드로 만든 캠퍼스용 모형 (마당 + 닫힌 홀, 그리기 호출 몇 번)
// 속(건물을 고르면): 지붕과 앞벽이 걷히고 랙 348대와 설비가 바닥에서 솟아오름
//   랙 틀·자리·설비·흐름 선은 확대 보기 창과 같은 모형(public/models/horizon-hall.glb.gz)에서 읽음
//   전기(초록)·찬물(파랑)·데워진 물(빨강)이 도는 길을 점이 따라 흐름 (HallFlows)
// 모형을 받는 동안이나 실패하면 Block.jsx 가 상자 홀을 그대로 그림
// =============================================================
import { use, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { styleOf, PENDING_COLOR } from '../../data/statusStyle.js'
import { useReducedMotion } from '../useReducedMotion.js'
import { noHit } from './Block.jsx'
import { yardProps } from '../yardLight.js'
import { loadHorizonModel, interiorParts, makeRacks } from './horizonModel.js'
import { Model } from '../childress/Model.jsx'
import { design as D } from '../childress/horizonDesign.js'
import HallFlows from './HallFlows.jsx'

const PLINTH = 0.14      // 다른 건물과 같은 낮은 기단 (선택·호버 바닥 판이 모형 밑으로 숨게)
const RISE_SEC = 0.6     // 속을 열 때 설비·랙이 솟아오르는 시간

export default function HorizonHall({ w, d, status, beacon, nightMaterial, racks = 0 }) {
  const model = use(loadHorizonModel())
  const spots = D.interior.spots ?? model.slots
  const fitOut = useMemo(() => D.interior.spots ? null : interiorParts(model), [model])
  const rackMeshes = useMemo(() => makeRacks(model, spots), [model, spots])
  const flows = useMemo(() => campusFlows(model.flows), [model])
  const reduced = useReducedMotion()
  const open = racks > 0
  const color = styleOf(status).color

  // 보일 랙 수 (추정 랙 수가 모형 자리보다 적으면 그만큼만)
  useEffect(() => {
    rackMeshes.forEach((m) => (m.count = Math.min(racks, spots.length)))
  }, [rackMeshes, racks, spots])
  useEffect(() => () => rackMeshes.forEach((m) => m.dispose()), [rackMeshes])

  // 속을 열면 설비·랙이 바닥에서 솟아오름 (모션 감소 설정이면 바로)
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
          <group {...D.interior}>
            {fitOut && <primitive object={fitOut} />}
            {rackMeshes.map((m) => <primitive key={m.uuid} object={m} />)}
          </group>
        </group>
        {open && <HallFlows flows={flows} reduced={reduced} radius={0.032} spacing={0.42} speed={0.4} />}
        {/* 밤 창문 띠 (속을 열었을 땐 없음) */}
        {nightMaterial && !open && <mesh geometry={D.windows} material={nightMaterial} raycast={noHit} />}
        {beacon && <Beacon position={open ? D.lampOpen : D.lamp} reduced={reduced} />}
      </group>
    </group>
  )
}

// 원본 모형의 흐름 선 중 홀 안쪽만 캠퍼스 칸 좌표로 옮기고, 마당의 흐름은 외형이 정한 선을 쓴다
function campusFlows(source) {
  const { position, rotation, scale, spots } = D.interior
  if (spots) return D.flows
  const m = new Matrix4().compose(new Vector3(...position), new Quaternion().setFromEuler(new Euler(...rotation)), new Vector3(...scale))
  const v = new Vector3()
  return Object.fromEntries(Object.entries(D.flows).map(([kind, yard]) => [kind, [
    ...yard,
    ...source[kind].filter((line) => line.some((p) => p[2] < -21.2))
      .map((line) => line.map(([x, y, z]) => v.set(x, y, Math.min(z, -20.4)).applyMatrix4(m).toArray())),
  ]]))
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
