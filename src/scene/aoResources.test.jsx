// CPU 전용. 실제 패스와 재질을 만들되 WebGL, DOM, 프레임 실행은 사용하지 않는다.
import { StrictMode } from 'react'
import { act, createRoot } from '@react-three/fiber'
import { MeshBasicMaterial, PerspectiveCamera, Scene, ShaderMaterial, WebGLRenderTarget } from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { N8AOPass } from 'n8ao'
import { afterEach, expect, it, vi } from 'vitest'
import AoLayer from './AoLayer.jsx'
import * as lifetime from './aoResources.js'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function makeFx() {
  const aoPass = new N8AOPass(new Scene(), new PerspectiveCamera(), 1, 1)
  aoPass.configuration.halfRes = true
  aoPass.setQualityMode('Medium')
  return {
    aoPass, aoTarget: new WebGLRenderTarget(1, 1),
    multiply: new FullScreenQuad(new ShaderMaterial()), depthOnly: new MeshBasicMaterial(),
  }
}

const watch = item => vi.isMockFunction(item.dispose) ? item.dispose : vi.spyOn(item, 'dispose')
function inspect({ aoPass: pass, aoTarget, multiply, depthOnly }) {
  const targets = [pass.beautyRenderTarget, pass.depthDownsampleTarget,
    pass.readTargetInternal, pass.writeTargetInternal, pass.accumulationRenderTarget]
  const quads = [pass.depthDownsampleQuad, pass.effectShaderQuad, pass.poissonBlurQuad,
    pass.accumulationQuad, pass.effectCompositerQuad, multiply]
  const materials = quads.map(quad => quad.material)
  expect(pass.standardDenoiseMaterial).toBe(pass.poissonBlurQuad.material)
  expect(new Set(materials).size).toBe(6)
  const attachments = targets.flatMap(target => target.textures).concat(pass.beautyRenderTarget.depthTexture)
  expect(new Set(attachments).size).toBe(7)
  const owned = [...targets, pass.bluenoise, ...materials, aoTarget, depthOnly].map(watch)
  const protectedItems = new Set([pass, ...quads, ...quads.map(quad => quad._mesh.geometry),
    ...attachments, aoTarget.texture])
  const protectedCalls = [...protectedItems].map(watch)
  return count => {
    for (const dispose of owned) expect(dispose).toHaveBeenCalledTimes(count)
    for (const dispose of protectedCalls) expect(dispose).not.toHaveBeenCalled()
  }
}

it('세대 교체와 최종 분리에서 교환된 타깃과 재질 별칭을 한 번만 정리한다', async () => {
  const a = makeFx(), b = makeFx()
  const release = lifetime.createAoLifetime(a)()
  const checkA = inspect(a), checkB = inspect(b)
  const pass = a.aoPass
  const read = pass.readTargetInternal
  pass.readTargetInternal = pass.writeTargetInternal
  pass.writeTargetInternal = read
  release()
  release()
  const close = lifetime.createAoLifetime(b)()
  checkA(0)
  await Promise.resolve()
  checkA(1)
  checkB(0)
  close()
  await Promise.resolve()
  checkA(1)
  checkB(1)
})

it('StrictMode의 정리 직후 재연결과 중복 해제에도 마지막 연결을 보호한다', async () => {
  const fx = makeFx()
  const check = inspect(fx)
  const connect = lifetime.createAoLifetime(fx)
  const old = connect()
  old()
  const current = connect()
  await Promise.resolve()
  old()
  check(0)
  current()
  current()
  await Promise.resolve()
  check(1)
})

it('다른 사용자가 있는 재질과 노이즈, 교체된 첨부와 출처 불명 재질은 건드리지 않는다', async () => {
  const a = makeFx(), b = makeFx()
  const stopA = lifetime.createAoLifetime(a)()
  const shared = a.multiply.material
  b.multiply.material = shared
  b.aoPass.bluenoise = a.aoPass.bluenoise
  // B가 A의 깊이를 빌리므로 A의 타깃 해제도 현재 첨부를 무효화할 수 있다.
  b.aoPass.beautyRenderTarget.depthTexture = a.aoPass.beautyRenderTarget.depthTexture
  const stopB = lifetime.createAoLifetime(b)()
  const sharedCalls = [shared, a.aoPass.bluenoise].map(watch)
  const borrowed = new ShaderMaterial()
  a.aoPass.effectShaderQuad.material = borrowed
  a.aoPass.depthDownsampleTarget.textures[1] = b.aoPass.depthDownsampleTarget.textures[1]
  const unknown = [borrowed, a.aoPass.depthDownsampleTarget, a.aoPass.beautyRenderTarget,
    b.aoPass.beautyRenderTarget, a.aoPass.beautyRenderTarget.depthTexture].map(watch)
  stopA()
  await Promise.resolve()
  for (const dispose of [...sharedCalls, ...unknown]) expect(dispose).not.toHaveBeenCalled()
  stopB()
  await Promise.resolve()
  for (const dispose of sharedCalls) expect(dispose).toHaveBeenCalledTimes(1)
  for (const dispose of unknown) expect(dispose).not.toHaveBeenCalled()
})

it('AoLayer의 실제 커밋에서 side 교체와 최종 분리를 프레임 없이 처리한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const committed = []
  const create = lifetime.createAoLifetime
  vi.spyOn(lifetime, 'createAoLifetime').mockImplementation(fx => {
    const connect = create(fx)
    return () => {
      committed.push(fx)
      return connect()
    }
  })
  const gl = {
    render: vi.fn(), setSize() {}, setPixelRatio() {},
    getDrawingBufferSize: size => size.set(64, 64),
  }
  const root = createRoot({})
  await root.configure({ gl, frameloop: 'never', dpr: 1, size: { width: 64, height: 64 } })
  const show = side => act(async () => {
    root.render(<StrictMode><AoLayer side={side} /></StrictMode>)
  })
  try {
    await show(32)
    const a = committed.at(-1)
    const checkA = inspect(a)
    await show(64)
    const b = committed.at(-1)
    expect(b).not.toBe(a)
    checkA(1)
    const checkB = inspect(b)
    await show(64)
    expect(committed.at(-1)).toBe(b)
    checkB(0)
    await act(async () => { root.render(null) })
    checkB(1)
    expect(gl.render).not.toHaveBeenCalled()
  } finally {
    await act(async () => root.unmount())
  }
})
