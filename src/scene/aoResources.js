// n8ao 2.0.1, Medium + halfRes. 이 구성에서 직접 생성하는 객체만 관리한다.
// 두 종류의 화면 그리기 래퍼는 형상을 공유하므로 재질만 가져온다.
function resources({ aoPass: pass, aoTarget, multiply, depthOnly }) {
  const items = new Set()
  for (const target of [
    pass.beautyRenderTarget, pass.depthDownsampleTarget, pass.readTargetInternal,
    pass.writeTargetInternal, pass.accumulationRenderTarget, aoTarget,
  ]) {
    if (target?.isWebGLRenderTarget && target.textures?.length) items.add(target)
  }
  if (pass.bluenoise?.isDataTexture && !pass.bluenoise.renderTarget) items.add(pass.bluenoise)
  for (const quad of [pass.depthDownsampleQuad, pass.effectShaderQuad, pass.accumulationQuad,
    pass.effectCompositerQuad, multiply]) {
    if (quad?.material?.isShaderMaterial) items.add(quad.material)
  }
  const blur = pass.poissonBlurQuad?.material
  if (blur?.isShaderMaterial && blur === pass.standardDenoiseMaterial) items.add(blur)
  if (depthOnly?.isMeshBasicMaterial) items.add(depthOnly)
  return items
}

const users = new WeakMap()

function attached(target) {
  return [...target.textures, target.depthTexture].filter(Boolean)
}

// 생성 직후 소유권을 기록한다. 커밋되지 않은 렌더는 사용자를 등록하지 않는다.
export function createAoLifetime(fx) {
  const owned = resources(fx)
  const attachments = new Map()
  for (const item of owned) {
    if (item.isWebGLRenderTarget) attachments.set(item, attached(item))
  }

  return function connect() {
    const held = resources(fx)
    // 첨부는 다른 타깃에서도 쓰는지 확인만 한다. 해제는 타깃에 맡긴다.
    const refs = new Set(held)
    for (const item of held) {
      if (!item.isWebGLRenderTarget) continue
      for (const texture of attached(item)) refs.add(texture)
    }
    for (const item of refs) users.set(item, (users.get(item) ?? 0) + 1)
    let connected = true
    return () => {
      if (!connected) return
      connected = false
      // 같은 커밋의 useFrame 교체와 StrictMode 재연결이 끝난 뒤 마지막 사용자만 정리한다.
      queueMicrotask(() => {
        for (const item of refs) {
          const left = users.get(item) - 1
          if (left) users.set(item, left)
          else users.delete(item)
        }
        const final = resources(fx)
        for (const item of held) {
          // 읽기·쓰기 교환은 허용한다. 중간에 교체된 재질이나 외부 첨부는 추정하지 않는다.
          if (users.has(item) || !owned.has(item) || !final.has(item)) continue
          if (attachments.has(item)) {
            const original = attachments.get(item)
            const current = attached(item)
            if (original.length !== current.length || original.some((t, i) =>
              t !== current[i] || t.renderTarget !== item || users.has(t))) continue
          }
          item.dispose()
        }
      })
    }
  }
}
