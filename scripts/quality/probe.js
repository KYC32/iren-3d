// Loaded after the pinned PART 02 probe by scripts/quality/build.mjs only.
// Records the quality state of each completed main render and the camera
// control events. It does not change rendering. No network output or storage.
const now = () => performance.now()
const quality = window.__quality = {
  attach, renders: null, events: null,
  begin() { this.renders = []; this.events = []; return now() },
  end() {
    const out = { renders: this.renders, events: this.events, end: now() }
    this.renders = this.events = null
    return out
  },
}

function attach(state) {
  const { gl, scene } = state
  const render = gl.render.bind(gl)
  let controls = null
  const on = type => () => quality.events?.push({ type, t: now() })
  const listeners = ['controlstart', 'controlend', 'rest'].map(type => [type, on(type)])
  gl.domElement.addEventListener('wheel', on('wheel'), { capture: true, passive: true })

  // Outermost wrapper: PART 02 attach runs first and wraps gl.render itself.
  gl.render = (view, lens) => {
    const next = state.get().controls
    if (next !== controls) {
      for (const [type, fn] of listeners) controls?.removeEventListener(type, fn)
      controls = next
      for (const [type, fn] of listeners) controls?.addEventListener(type, fn)
    }
    const target = gl.getRenderTarget()
    // AoLayer draws the scene again into its own target with a depth-only override.
    const kind = target === null ? 'main' : scene.overrideMaterial ? 'depth' : 'offscreen'
    const row = quality.renders && {
      tick: document.timeline.currentTime, t: now(), kind,
      dpr: gl.getPixelRatio(), width: gl.domElement.width, height: gl.domElement.height,
      shadowAuto: gl.shadowMap.autoUpdate, shadowNeeds: gl.shadowMap.needsUpdate,
    }
    const result = render(view, lens)
    if (row) quality.renders.push(row)
    return result
  }
}
