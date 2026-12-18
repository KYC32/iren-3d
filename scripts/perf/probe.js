// Imported only by scripts/perf/build.mjs. No network output or persistent storage.
const now = () => performance.now()
const cpu = {}
let parent = null
function time(name, fn) {
  const outer = parent
  const scope = { nested: 0 }
  parent = scope
  const start = now()
  try { return fn() } finally {
    const elapsed = now() - start
    parent = outer
    if (outer) outer.nested += elapsed
    const stat = cpu[name] ??= { calls: 0, total: 0, self: 0, max: 0 }
    stat.calls++
    stat.total += elapsed
    stat.self += elapsed - scope.nested
    stat.max = Math.max(stat.max, elapsed)
  }
}

const probe = window.__iren = {
  time, cpu, attach, page: null, controls: 0, frames: null, last: null,
  begin() { this.frames = []; return { start: now(), controls: this.controls } },
  end() {
    const sample = { end: now(), controls: this.controls, frames: this.frames }
    this.frames = null
    return sample
  },
}

function attach(state) {
  const { gl, scene, camera } = state
  const { info, shadowMap } = gl
  const draw = gl.renderBufferDirect.bind(gl)
  const render = gl.render.bind(gl)
  const shadow = shadowMap.render.bind(shadowMap)
  let controls, current, watch, shadowCost
  // Keep one set of counters across beauty, depth, shadow and post-processing.
  info.autoReset = false
  shadowMap.render = (...args) => {
    const { calls, triangles } = info.render
    const start = now()
    const result = shadow(...args)
    if (shadowCost) {
      shadowCost.ms += now() - start
      shadowCost.calls += info.render.calls - calls
      shadowCost.triangles += info.render.triangles - triangles
    }
    return result
  }

  // Inspect the ancestry of actually submitted main-pass meshes until detail is ready.
  gl.renderBufferDirect = (...args) => {
    const before = info.render.calls
    const result = draw(...args)
    if (watch && args[0] === camera && info.render.calls > before && gl.getRenderTarget() === null) {
      for (let node = args[4]; node; node = node.parent) {
        if (node.name === 'probe-hall') watch.halls.add(node)
        if (node.name) watch.names.add(node.name)
      }
    }
    return result
  }
  const position = () => [...camera.position.toArray(), ...camera.quaternion.toArray()]
  gl.domElement.addEventListener('pointerdown', e => {
    if (probe.page?.interactive && !probe.page.down) probe.page.down = e.timeStamp
  }, { capture: true })
  function control() {
    probe.controls++
    const page = probe.page
    if (page?.main && !page.input) {
      page.input = now()
      page.before = position()
    }
  }

  gl.render = (view, lens) => {
    if (view !== scene || lens !== camera || gl.getRenderTarget() !== null) return render(view, lens)
    const next = state.get().controls
    if (next !== controls) {
      controls?.removeEventListener('control', control)
      controls = next
      controls?.addEventListener('control', control)
    }
    const root = scene.children.find(obj => obj.visible && (obj.name === 'hq' || obj.name.startsWith('site-')))
    if (root && current !== root) {
      current = root
      probe.page = { name: root.name, main: null, detail: null, input: null, response: null }
    }
    const page = probe.page
    watch = root && !page.detail ? { names: new Set(), halls: new Set() } : null
    info.reset()
    shadowCost = { calls: 0, triangles: 0, ms: 0 }
    const tick = document.timeline.currentTime
    const start = now()
    const result = render(view, lens)
    const submitted = info.render.calls > shadowCost.calls
    const seen = watch
    watch = null
    if (!submitted || !root) return result

    // AO may render several offscreen passes and composite in the same JS task.
    // Count only a completed main pass and read totals after all synchronous draws.
    queueMicrotask(() => {
      const t = now()
      if (seen) {
        const has = key => seen.names.has(key)
        const hq = root.name === 'hq'
        const visible = hq ? has('hq-city') && has('probe-tower') : has('probe-ground') && has('probe-block')
        if (visible) page.main ??= t
        if (page.main && controls) page.interactive ??= t
        // The fixed December snapshot renders Horizon 1 and 2 as finished GLBs.
        if (page.main && (hq || has('field-margin') || (root.getObjectByName('campus-props') &&
          (root.name !== 'site-childress' || seen.halls.size >= 2)))) page.detail ??= t
      }
      if (page.input && !page.response && position().some((v, i) => Math.abs(v - page.before[i]) > 1e-6)) {
        page.response = t
      }
      const { calls, triangles } = info.render
      const row = { t, tick, ms: t - start, calls, triangles, shadow: shadowCost }
      probe.last = row
      probe.frames?.push(row)
    })
    return result
  }
  probe.memory = () => ({
    ...info.memory, programs: info.programs?.length ?? null, dpr: gl.getPixelRatio(),
    width: gl.domElement.width, height: gl.domElement.height,
  })
}
