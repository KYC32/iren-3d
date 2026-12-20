// 10-02: 바닥에 붙어 그림자가 보이지 않는 차일드레스 부품은 그림자 패스에서 빠진다.
// 정지 화면 비교(낮·노을, 데스크톱·모바일)에서 차이가 없던 세 가지만 끈다. 골조 같은 높은 공사 단계는 그대로 둔다.
import { createRef } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { act, createRoot, extend } from '@react-three/fiber'
import { ParkingLot, ReceivingBay } from './Grounds.jsx'
import { Construction } from './Buildings.jsx'

extend(THREE)
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true) })
afterEach(() => { vi.unstubAllGlobals() })

async function draw(element) {
  const gl = { render() {}, setRenderTarget() {}, setSize() {}, setPixelRatio() {}, shadowMap: { autoUpdate: true } }
  const root = createRoot({})
  await root.configure({ gl, frameloop: 'never', dpr: 1, size: { width: 8, height: 8 } })
  const ref = createRef()
  await act(async () => root.render(<group ref={ref}>{element}</group>))
  return { scene: ref.current, unmount: () => act(async () => root.unmount()) }
}

const find = (scene, name) => {
  let hit = null
  scene.traverse(o => { if (!hit && o.name === name) hit = o })
  return hit
}

it('drops the receiving apron and the parking lot from the shadow pass but keeps them receiving shadows', async () => {
  const lot = { x: 0, z: 0, w: 4, d: 3, slots: [{ x: -1, z: 1 }, { x: 0, z: 1 }] }
  const { scene, unmount } = await draw(<><ReceivingBay bay={{ x: 0, z: 0 }} /><ParkingLot lot={lot} /></>)
  for (const name of ['receiving-apron', 'childress-parking']) {
    const mesh = find(scene, name)
    expect(mesh, name).toBeTruthy()
    expect(mesh.castShadow, name).toBe(false)
    expect(mesh.receiveShadow, name).toBe(true)
  }
  await unmount()
})

it('keeps shadows for construction above the footings stage', async () => {
  const footings = await draw(<Construction h={1} stages="000" />)
  expect(find(footings.scene, 'works-footings').castShadow).toBe(false)
  await footings.unmount()
  const frame = await draw(<Construction h={1} stages="020" />)
  expect(find(frame.scene, 'works-frame').castShadow).toBe(true)
  await frame.unmount()
})
