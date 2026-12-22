// =============================================================
// HqTraffic — 본사 3D 화면의 움직이는 차와 Pitt St Mall 의 걷는 사람 (꾸밈 — 차 수·사람 수는 실제 통행량이 아님)
// -------------------------------------------------------------
// 자리 계산은 hqTraffic.js (차로 · 교차로 이어짐 · 판 가장자리에서 줄였다 키움 · 사람은 오가며 걸음)
// 캠퍼스와 같은 vehicles.js의 차량을 종류마다 InstancedMesh 하나로 그림
// 사람: 몸(캡슐) + 머리(공) InstancedMesh 두 개, 옷 색은 사람마다 조금씩
// 움직임 줄이기 설정이면 시간을 멈춤 (처음 자리에 서 있음) · 매 프레임 자리만 바꿈 (그리기 호출은 종류 수만큼)
// =============================================================
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useHqMaterial } from './hqResources.js'
import { useFrame } from '@react-three/fiber'
import { Color, Object3D } from 'three'
import { vehicleGeometry, vehicleMaterial } from './vehicles.js'
import { useReducedMotion } from './useReducedMotion.js'
import { buildLanes, spawnCars, advanceCar, carPose, buildWalkPath, spawnWalkers, advanceWalker, walkerPose } from './hqTraffic.js'

const BASE = 0.12        // 바닥 판 윗면 (HqCity.jsx 와 같음)
const CAR_SCALE = 0.6    // 캠퍼스 소품 차(길이 약 1.5) → 본사 화면 1칸 = 5.5m 에서 길이 약 0.9칸(≈5m)
const noHit = () => null // 마우스 판정에서 뺌
const dummy = new Object3D()

export default function HqTraffic({ roads }) {
  const own = useHqMaterial() // 보행자 재질 두 개를 본사 수명으로 관리
  const lanes = useMemo(() => buildLanes(roads), [roads])
  const cars = useMemo(() => spawnCars(lanes), [lanes])
  const path = useMemo(() => buildWalkPath(roads), [roads])
  const walkers = useMemo(() => spawnWalkers(path), [path])
  const reduced = useReducedMotion()
  const groups = useMemo(() => {
    const byKind = new Map()
    for (const car of cars) {
      if (!byKind.has(car.kind)) byKind.set(car.kind, [])
      byKind.get(car.kind).push(car)
    }
    return [...byKind.entries()]
  }, [cars])
  const refs = useRef({})
  const body = useRef(), head = useRef()

  useLayoutEffect(() => {
    if (!body.current) return
    const col = new Color()
    walkers.forEach((w, i) => body.current.setColorAt(i, col.set(w.shirt)))
    if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true
  }, [walkers])

  useFrame((_, delta) => {
    const dt = reduced ? 0 : Math.min(delta, 0.1) // 탭을 다녀오면 한 번에 크게 뛰지 않게
    for (const c of cars) advanceCar(c, dt, lanes)
    for (const [k, list] of groups) {
      const mesh = refs.current[k]
      if (!mesh) continue
      list.forEach((c, i) => {
        const p = carPose(lanes, c)
        dummy.position.set(p.x, BASE + 0.002, p.z)
        dummy.rotation.set(0, p.heading, 0)
        dummy.scale.setScalar(CAR_SCALE * p.scale)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
    if (path && body.current && head.current) {
      walkers.forEach((w, i) => {
        advanceWalker(w, dt, path)
        const p = walkerPose(path, w)
        dummy.scale.setScalar(1)
        dummy.rotation.set(0, p.heading, 0)
        dummy.position.set(p.x, BASE + 0.17 + p.bob, p.z); dummy.updateMatrix(); body.current.setMatrixAt(i, dummy.matrix)
        dummy.position.set(p.x, BASE + 0.34 + p.bob, p.z); dummy.updateMatrix(); head.current.setMatrixAt(i, dummy.matrix)
      })
      body.current.instanceMatrix.needsUpdate = true
      head.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group name="hq-traffic">
      {groups.map(([k, list]) => (
        <instancedMesh key={k} ref={(m) => { refs.current[k] = m }} args={[vehicleGeometry(k), vehicleMaterial, list.length]}
          castShadow frustumCulled={false} raycast={noHit} />
      ))}
      {path && walkers.length > 0 && <>
        <instancedMesh ref={body} args={[null, null, walkers.length]} castShadow frustumCulled={false} raycast={noHit}>
          <capsuleGeometry args={[0.055, 0.2, 3, 8]} />
          <meshStandardMaterial color="#ffffff" roughness={0.8} dispose={null} ref={own} />
        </instancedMesh>
        <instancedMesh ref={head} args={[null, null, walkers.length]} castShadow frustumCulled={false} raycast={noHit}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color="#e2b896" roughness={0.7} dispose={null} ref={own} />
        </instancedMesh>
      </>}
    </group>
  )
}
