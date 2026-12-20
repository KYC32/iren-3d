// Imported by the audit build only. Nothing is sent or persisted by this probe.
import { BufferAttribute } from 'three'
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

// PART 11: geometry that a build step could ship instead of building at run time.
// kits = every Kit.finish() result; hall = unique geometries under the audited Horizon hall.
audit.kits = new Set()
audit.kit = geometry => { audit.kits.add(geometry); return geometry }
const arrays = geometry => [...Object.values(geometry.attributes).map(a => a.array), ...(geometry.index ? [geometry.index.array] : [])]
// Each array starts on a 4-byte boundary so typed-array views over the packed file stay aligned.
const pad = n => (n + 3) & ~3
const bytesOf = list => list.reduce((n, a) => n + pad(a.byteLength), 0)
const stream = async (bytes, transform) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(transform)).arrayBuffer())

// Size of a group as one packed file, and the time to unpack it, rebuild the geometries and upload
// their buffers. Time values are only meaningful when nothing else runs on the machine.
audit.precompute = async () => {
  const scene = window.__r3f.scene, context = window.__r3f.gl.getContext()
  const hall = new Set()
  scene.getObjectByName('audit-hall')?.traverse(o => { if (o.isMesh) hall.add(o.geometry) })
  const out = {}
  for (const [name, set] of Object.entries({ kit: audit.kits, hall })) {
    const geometries = [...set]
    const interleaved = geometries.filter(g => Object.values(g.attributes).some(a => a.isInterleavedBufferAttribute)).length
    if (interleaved) { out[name] = { geometries: geometries.length, interleaved }; continue }
    const list = geometries.flatMap(arrays)
    const packed = new Uint8Array(bytesOf(list))
    let at = 0
    for (const a of list) { packed.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at); at += pad(a.byteLength) }
    const gz = await stream(packed, new CompressionStream('gzip'))
    let t = performance.now()
    const raw = await stream(gz, new DecompressionStream('gzip'))
    const unpackMs = performance.now() - t
    t = performance.now()
    let offset = 0
    const view = a => { const v = new a.array.constructor(raw.buffer, offset, a.array.length); offset += pad(v.byteLength); return v }
    const rebuilt = geometries.map(g => {
      const copy = new g.constructor()
      // BufferAttribute keeps the given view; the Float32BufferAttribute family would copy it
      for (const [key, a] of Object.entries(g.attributes)) copy.setAttribute(key, new BufferAttribute(view(a), a.itemSize, a.normalized))
      if (g.index) copy.setIndex(new BufferAttribute(view(g.index), 1))
      return copy
    })
    const buildMs = performance.now() - t
    t = performance.now()
    const buffers = rebuilt.flatMap(arrays).map(a => {
      const b = context.createBuffer()
      context.bindBuffer(context.ARRAY_BUFFER, b)
      context.bufferData(context.ARRAY_BUFFER, a, context.STATIC_DRAW)
      return b
    })
    context.finish()
    const uploadMs = performance.now() - t
    for (const b of buffers) context.deleteBuffer(b)
    for (const g of rebuilt) g.dispose()
    out[name] = { geometries: geometries.length, rawBytes: packed.byteLength, gzipBytes: gz.byteLength, unpackMs, buildMs, uploadMs,
      vertices: geometries.reduce((n, g) => n + (g.attributes.position?.count ?? 0), 0),
      triangles: geometries.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3, 0) }
  }
  return out
}
