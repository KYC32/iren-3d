// Loaded after the PART 02 and quality probes by scripts/cost/build.mjs only.
// Splits each frame into shadow, main, AO and other passes (CPU, and GPU with
// EXT_disjoint_timer_query_webgl2), times every useFrame
// callback by source file, lists shadow casters, and applies diagnostic switches.
// No network output or storage. Without a switch, rendering does not change.
const now = () => performance.now()
const cost = window.__cost = {
  attach, wrap, inventory, set, frames: null, off: { ao: false, fx: new Set() },
  gpu: null,
  begin(label) { this.frames = []; this.segment = label; return now() },
  mark(label) { this.segment = label },
  end() { const out = { frames: this.frames, end: now() }; this.frames = null; return out },
}

let state = null, frame = null, nested = 0
// One row per animation tick. Callbacks run before the main render in the same tick.
function row() {
  const tick = document.timeline.currentTime
  if (frame?.tick !== tick) {
    frame = { tick, segment: cost.segment, fx: {}, pass: {}, gpu: {}, shadow: { calls: 0, triangles: 0, ms: 0 } }
    cost.frames?.push(frame)
  }
  return frame
}

// Time one useFrame callback. Renders it starts are counted as passes, not as its own time.
function wrap(label, callback) {
  return (...args) => {
    if (cost.off.fx.has(label)) return
    const start = now(), before = nested
    try { return callback(...args) } finally {
      if (cost.frames) {
        const fx = row().fx
        fx[label] = (fx[label] ?? 0) + now() - start - (nested - before)
      }
    }
  }
}

// GPU time per pass. Only one TIME_ELAPSED query can run, so a pass that starts inside
// another (shadow inside main) ends the outer query and resumes it afterwards.
// Results arrive a few frames later and are added to the frame that issued them.
const timer = { g: null, ext: null, active: null, kind: null, pending: [] }
function gpuSwitch(kind) {
  const { g, ext } = timer
  if (!ext) return
  if (timer.active) { g.endQuery(ext.TIME_ELAPSED_EXT); timer.pending.push(timer.active); timer.active = null }
  timer.kind = kind
  if (kind && cost.frames) {
    const q = g.createQuery()
    g.beginQuery(ext.TIME_ELAPSED_EXT, q)
    timer.active = { q, kind, frame: row() }
  }
}
function gpuPoll() {
  const { g, ext } = timer
  if (!ext || !timer.pending.length) return
  const disjoint = g.getParameter(ext.GPU_DISJOINT_EXT)
  timer.pending = timer.pending.filter(p => {
    if (!g.getQueryParameter(p.q, g.QUERY_RESULT_AVAILABLE)) return true
    if (disjoint) p.frame.gpuDisjoint = true
    else p.frame.gpu[p.kind] = (p.frame.gpu[p.kind] ?? 0) + g.getQueryParameter(p.q, g.QUERY_RESULT) / 1e6
    g.deleteQuery(p.q)
    return false
  })
}

function attach(next) {
  state = next
  const { gl, scene, camera } = next
  const { info, shadowMap } = gl
  const render = gl.render.bind(gl)
  const shadow = shadowMap.render.bind(shadowMap)
  const context = gl.getContext()
  timer.g = context
  timer.ext = context.getExtension('EXT_disjoint_timer_query_webgl2')
  cost.gpu = { timerQuery: !!timer.ext,
    renderer: (() => { const ext = context.getExtension('WEBGL_debug_renderer_info')
      return ext ? context.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null })() }
  let inShadow = null
  shadowMap.render = (...args) => {
    const { calls, triangles } = info.render, start = now(), outer = timer.kind
    gpuSwitch('shadow')
    try { return shadow(...args) } finally {
      gpuSwitch(outer)
      const ms = now() - start
      inShadow = { calls: info.render.calls - calls, triangles: info.render.triangles - triangles, ms }
      if (cost.frames) {
        const s = row().shadow
        s.calls += inShadow.calls; s.triangles += inShadow.triangles; s.ms += ms
      }
    }
  }
  // Outermost wrapper. The PART 02 probe resets info at the start of the main scene render.
  gl.render = (view, lens) => {
    const target = gl.getRenderTarget()
    const kind = target === null ? (view === scene ? 'main' : 'composite')
      : scene.overrideMaterial ? 'depth' : 'offscreen'
    const reset = view === scene && lens === camera && target === null
    const { calls, triangles } = info.render, start = now(), outer = timer.kind
    if (kind === 'main') gpuPoll()
    inShadow = null
    gpuSwitch(kind)
    try { return render(view, lens) } finally {
      gpuSwitch(outer)
      const ms = now() - start
      nested += ms
      if (cost.frames) {
        const s = inShadow ?? { calls: 0, triangles: 0, ms: 0 }
        const p = row().pass[kind] ??= { n: 0, calls: 0, triangles: 0, ms: 0 }
        p.n++
        p.calls += (reset ? info.render.calls : info.render.calls - calls) - s.calls
        p.triangles += (reset ? info.render.triangles : info.render.triangles - triangles) - s.triangles
        p.ms += ms - s.ms
      }
    }
  }
}

// Label: names of the nearest two named ancestors, for example "childress-current/site-childress".
const label = obj => {
  const names = []
  for (let o = obj; o && names.length < 2; o = o.parent) if (o.name) names.push(o.name)
  return names.join('/') || '(unnamed)'
}
const visibleTree = obj => { for (let o = obj; o; o = o.parent) if (!o.visible) return false; return true }

// Ancestor names from the object up, used for detail rows and noCast matching.
const chain = obj => { const names = []; for (let o = obj; o; o = o.parent) if (o.name) names.push(o.name); return names }

function inventory({ detail = [] } = {}) {
  const { scene, gl } = state
  const casters = {}, lights = [], meshes = []
  scene.traverse(o => {
    if (o.isDirectionalLight || o.isSpotLight || o.isPointLight) {
      lights.push({ type: o.type, castShadow: o.castShadow, mapSize: o.shadow?.mapSize?.toArray?.() ?? null, visible: visibleTree(o) })
    }
    if (!(o.isMesh || o.isInstancedMesh) || !o.castShadow || !visibleTree(o)) return
    const g = o.geometry
    const per = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3
    const instances = o.isInstancedMesh ? o.count : 1
    g.computeBoundingBox?.()
    const box = g.boundingBox?.clone().applyMatrix4(o.matrixWorld)
    const key = label(o)
    const names = chain(o)
    if (detail.some(n => names.includes(n))) {
      const mat = Array.isArray(o.material) ? o.material.map(m => m.name).join('+') : o.material?.name
      const b = box && !o.isInstancedMesh ? [box.min.toArray(), box.max.toArray()].map(v => v.map(x => Math.round(x * 100) / 100)) : null
      meshes.push({ names: names.slice(0, 4), name: o.name, material: mat, instanced: !!o.isInstancedMesh,
        instances, triangles: per * instances, box: b })
    }
    const c = casters[key] ??= { meshes: 0, instances: 0, triangles: 0, minY: Infinity, maxY: -Infinity }
    c.meshes++; c.instances += instances; c.triangles += per * instances
    if (box && !o.isInstancedMesh) { c.minY = Math.min(c.minY, box.min.y); c.maxY = Math.max(c.maxY, box.max.y) }
  })
  return { casters, meshes, lights, shadowMap: { type: gl.shadowMap.type, autoUpdate: gl.shadowMap.autoUpdate },
    gpu: cost.gpu, dpr: gl.getPixelRatio(), width: gl.domElement.width, height: gl.domElement.height }
}

// Diagnostic switches. set({}) restores everything that was changed.
const saved = { lights: new Map(), hidden: [], cast: [] }
// noCast: names of groups or meshes whose descendants stop casting shadows.
// noCastMaterial: material names, for parts inside one merged model.
// aoQuality: n8ao quality level for the AO pass (null keeps the build value).
function set({ shadow = 'auto', mapSize = null, ao = true, hide = [], fx = [], noCast = [], noCastMaterial = [], aoQuality = null } = {}) {
  const { scene, gl } = state
  gl.shadowMap.autoUpdate = shadow !== 'freeze'
  if (cost.aoPass) {
    saved.aoQuality ??= { aoSamples: cost.aoPass.configuration.aoSamples, denoiseSamples: cost.aoPass.configuration.denoiseSamples, denoiseRadius: cost.aoPass.configuration.denoiseRadius }
    if (aoQuality) cost.aoPass.setQualityMode(aoQuality)
    else Object.assign(cost.aoPass.configuration, saved.aoQuality)
  }
  cost.off.ao = !ao
  cost.off.fx = new Set(fx)
  for (const o of saved.hidden) o.visible = true
  saved.hidden = []
  scene.traverse(o => { if (hide.includes(o.name) && o.visible) { o.visible = false; saved.hidden.push(o) } })
  for (const o of saved.cast) o.castShadow = true
  saved.cast = []
  scene.traverse(o => {
    if (!(o.isMesh || o.isInstancedMesh) || !o.castShadow) return
    const mat = Array.isArray(o.material) ? o.material.map(m => m.name) : [o.material?.name]
    if (chain(o).some(n => noCast.includes(n)) || mat.some(m => noCastMaterial.includes(m))) { o.castShadow = false; saved.cast.push(o) }
  })
  scene.traverse(o => {
    if (!o.isDirectionalLight || !(o.castShadow || saved.lights.has(o))) return
    if (!saved.lights.has(o)) saved.lights.set(o, { castShadow: o.castShadow, size: o.shadow.mapSize.x })
    const base = saved.lights.get(o)
    const size = mapSize ?? base.size
    o.castShadow = size > 0 && base.castShadow
    if (size > 0 && o.shadow.mapSize.x !== size) {
      o.shadow.mapSize.set(size, size)
      o.shadow.map?.dispose()
      o.shadow.map = null
    }
  })
  return { shadow, mapSize, ao, hidden: saved.hidden.length, fx: [...cost.off.fx], noCast: saved.cast.length,
    aoSamples: cost.aoPass?.configuration.aoSamples ?? null, denoiseSamples: cost.aoPass?.configuration.denoiseSamples ?? null }
}
