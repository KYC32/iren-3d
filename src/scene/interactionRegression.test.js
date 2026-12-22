// PART 09-06 회귀: 투어와 녹화는 조작 중 화질 저하를 켜지 않는다.
// 실제 camera-controls 로 프로그램 이동을 돌려 보고, Scene·RecordDirector 구성을 소스에서 확인한다. WebGL·DOM은 쓰지 않는다.
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { CameraControlsImpl } from '@react-three/drei'
import { attachInteraction, createInteraction } from './interaction.js'

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
// drei 는 CameraControls 컴포넌트 안에서만 THREE 를 설치하므로 검사에서 직접 설치
CameraControlsImpl.install({ THREE })

// camera-controls 생성자가 쓰는 DOMRect 대체 (검사 환경에는 DOM 이 없음)
class Rect {
  constructor(x = 0, y = 0, width = 0, height = 0) { Object.assign(this, { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }) }
}
beforeEach(() => { vi.stubGlobal('DOMRect', Rect) })
afterEach(() => { vi.unstubAllGlobals() })

it('투어 회전과 시점 이동 같은 프로그램 이동은 조작 신호를 켜지 않는다', () => {
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 3000)
  const controls = new CameraControlsImpl(camera) // DOM 없이: 사용자 입력이 없는 상태
  const signal = createInteraction()
  const changes = []
  signal.subscribe((active) => changes.push(active))
  const seen = new Set()
  const dispatch = controls.dispatchEvent.bind(controls)
  controls.dispatchEvent = (event) => { seen.add(event.type); return dispatch(event) }
  const detach = attachInteraction(controls, signal)
  try {
    // CameraRig 투어 회전(c.rotate), 처음 시점·부지 이동(setLookAt·moveTo·dollyTo), 건물 보기(rotatePolarTo)
    controls.setLookAt(200, 150, 200, 0, 0, 0, false)
    controls.rotate(0.06, 0, false)
    controls.setLookAt(120, 90, 120, 10, 0, 5, true)
    controls.moveTo(4, 0, 2, true)
    controls.dollyTo(80, true)
    controls.rotatePolarTo(0.6, true)
    controls.setFocalOffset(1, 0, 0, false)
    for (let i = 0; i < 240; i++) { controls.rotate(0.06 / 60, 0, false); controls.update(1 / 60) }
    expect(signal.active).toBe(false)
    expect(changes).toEqual([])
    expect(seen.has('update')).toBe(true) // 이동 자체는 일어났음
    for (const type of ['controlstart', 'control', 'controlend']) expect(seen.has(type)).toBe(false)
  } finally {
    detach()
    controls.dispose()
  }
})

it('녹화 모드에서는 카메라 조작과 조작 중 화질 조정 부품이 붙지 않는다', () => {
  const scene = source('./Scene.jsx')
  // Scene 끝의 {record ? (<RecordDirector />) : (<>CameraRig·조작 연동 부품</>)} 분기
  const branch = scene.slice(scene.indexOf('{record ? ('))
  const [recordSide, liveSide] = branch.split(') : (')
  expect(recordSide).toContain('<RecordDirector />')
  for (const part of ['<CameraRig />', '<InteractionShadows />', '<InteractionResolution']) {
    expect(recordSide).not.toContain(part)
    expect(liveSide).toContain(part)
  }
  // 녹화는 카메라를 직접 옮기고 조작 신호나 카메라 컨트롤을 쓰지 않는다
  const director = source('../record/RecordDirector.jsx')
  for (const name of ['interaction', 'CameraControls', 'InteractionShadows', 'InteractionResolution']) {
    expect(director).not.toContain(name)
  }
  // 녹화에서는 AO 를 켜지 않는다(aoPolicy)
  expect(scene).toMatch(/aoAllowed\(\{[^}]*record[^}]*\}\)/)
})
