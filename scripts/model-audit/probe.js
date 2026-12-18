// Imported by the audit build only. Nothing is sent or persisted by this probe.
import { addDraw, timers } from './count.mjs'

const now = () => performance.now()
const { rows, time } = timers(now)
const created = { BufferGeometry: 0, Texture: 0, Material: 0 }
const loads = {}
const equipment = new WeakSet()
const audit = window.__modelAudit = { attach, fallback: location.search.includes('auditProps'), time, rows, created, loads, equipment, sample: false }

audit.read = async (url, response, unpack, loader) => {
  const load = loads[url] = { headers: now() }
  const bytes = await response.arrayBuffer()
  load.received = now()
  load.bytes = bytes.byteLength
  const data = await unpack(bytes)
  load.unpacked = now()
  load.unpackedBytes = data.byteLength
  const model = await loader.parseAsync(data, '')
  load.parsed = now()
  return model
}

function attach(state) {
  const { gl, scene, camera } = state
  const { info, shadowMap } = gl
  const render = gl.render.bind(gl)
  const draw = gl.renderBufferDirect.bind(gl)
  const shadow = shadowMap.render.bind(shadowMap)
  let frame, inShadow = false
  info.autoReset = false
  window.__r3f = state
  shadowMap.render = (...args) => {
    inShadow = true
    try { return shadow(...args) } finally { inShadow = false }
  }
  gl.renderBufferDirect = (...args) => {
    if (!frame) return draw(...args)
    const { calls, triangles } = info.render
    const result = draw(...args)
    const mesh = args[4]
    const pass = inShadow ? 'shadow' : args[0] === camera && gl.getRenderTarget() == null ? 'main' : 'other'
    addDraw(frame, pass, mesh, info.render.calls - calls, info.render.triangles - triangles)
    if (pass === 'main' && info.render.calls > calls && equipment.has(mesh.geometry)) frame.equipment = true
    return result
  }
  gl.render = (view, lens) => {
    if (view !== scene || lens !== camera || gl.getRenderTarget() != null) return render(view, lens)
    const site = scene.children.find(o => o.visible && o.name.startsWith('site-'))
    if (!site) audit.current = null
    if (site && audit.current?.id !== site.id) {
      audit.current = { id: site.id, name: site.name, start: now() }
    }
    const current = audit.current
    info.reset()
    if (current && (!current.mainAt || !current.detail || audit.sample)) {
      frame = { main: {}, shadow: {}, other: {} }
    }
    const result = render(view, lens)
    if (frame) {
      const t = now()
      const { main } = frame
      frame.total = { calls: info.render.calls, triangles: info.render.triangles }
      if (main.landscape && (main.building || main.horizon)) current.mainAt ??= t
      if (current.mainAt && site.getObjectByName('campus-props') &&
          (site.name !== 'site-childress' || (audit.fallback ? frame.equipment : main.horizon))) {
        current.detail ??= t
      }
      if (audit.sample) {
        const geometries = new Set(), materials = new Set()
        site.traverseVisible(o => {
          if (o.geometry) geometries.add(o.geometry)
          if (o.material) for (const m of [o.material].flat()) materials.add(m)
        })
        audit.last = { ...frame, ...current, created: { ...created }, t,
          unique: { geometries: geometries.size, materials: materials.size },
          renderer: { ...info.memory, programs: info.programs?.length } }
        audit.sample = false
      }
      frame = null
    }
    return result
  }
}
