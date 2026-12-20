// 조작 중 AO 생략만 검사한다. 실제 AoLayer를 커밋하되 WebGL·DOM은 쓰지 않고, 조작 중 프레임만 진행한다.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, createRoot } from '@react-three/fiber'
import AoLayer, { AO_DURING_INTERACTION, AO_QUALITY } from './AoLayer.jsx'
import * as lifetime from './aoResources.js'
import { createInteraction } from './interaction.js'

beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true) })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

async function mount(signal) {
  const committed = []
  const create = lifetime.createAoLifetime
  vi.spyOn(lifetime, 'createAoLifetime').mockImplementation(fx => {
    const connect = create(fx)
    return () => { committed.push(fx); return connect() }
  })
  let buffer = 64
  const gl = {
    render: vi.fn(), setRenderTarget: vi.fn(), setSize() {}, setPixelRatio() {},
    getDrawingBufferSize: size => size.set(buffer, buffer),
    shadowMap: { autoUpdate: true, needsUpdate: false },
  }
  const root = createRoot({})
  await root.configure({ gl, frameloop: 'never', dpr: 1, size: { width: 64, height: 64 } })
  let store
  await act(async () => { store = root.render(<AoLayer side={32} signal={signal} />) })
  const fx = committed.at(-1)
  return { root, gl, fx, state: () => store.getState(), resize: (n) => { buffer = n } }
}

it('기본 설정은 조작 중 AO를 그리지 않는다', () => {
  expect(AO_DURING_INTERACTION).toBe(false)
})

it('조작 중에는 평소 화면 한 번만 그리고 깊이·AO·곱하기를 건너뛴다', async () => {
  const signal = createInteraction()
  const { root, gl, fx, state } = await mount(signal)
  try {
    const ao = vi.spyOn(fx.aoPass, 'render')
    const multiply = vi.spyOn(fx.multiply, 'render')
    signal.start()
    await act(async () => { state().advance(0.016, false) })
    const { scene, camera } = state()
    expect(gl.render).toHaveBeenCalledTimes(1)
    expect(gl.render).toHaveBeenCalledWith(scene, camera)
    expect(gl.setRenderTarget.mock.calls).toEqual([[null]])
    expect(scene.overrideMaterial).toBeNull()
    expect(ao).not.toHaveBeenCalled()
    expect(multiply).not.toHaveBeenCalled()
  } finally {
    signal.reset()
    await act(async () => root.unmount())
  }
})

it('조작 중 크기 변화는 맞추지 않고 손을 뗄 때 한 번 맞춘다', async () => {
  const signal = createInteraction()
  const { root, fx, state, resize } = await mount(signal)
  try {
    const pass = vi.spyOn(fx.aoPass, 'setSize')
    const target = vi.spyOn(fx.aoTarget, 'setSize')
    signal.start()
    resize(48)
    await act(async () => { state().setDpr(0.75) })
    expect(pass).not.toHaveBeenCalled()
    expect(target).not.toHaveBeenCalled()
    signal.end()
    expect(pass).toHaveBeenLastCalledWith(48, 48)
    expect(target).toHaveBeenLastCalledWith(48, 48)
  } finally {
    signal.reset()
    await act(async () => root.unmount())
  }
})

it('기본 AO 품질은 지금과 같은 Medium(표본 16, 노이즈 제거 표본 8)이다', async () => {
  expect(AO_QUALITY).toBe('Medium')
  const { root, fx } = await mount(createInteraction())
  try {
    expect(fx.aoPass.configuration).toMatchObject({ aoSamples: 16, denoiseSamples: 8, denoiseRadius: 12, halfRes: true })
  } finally {
    await act(async () => root.unmount())
  }
})
