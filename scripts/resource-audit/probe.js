// Loaded after the pinned PART 02 probe by the diagnostic build only.
import { ledger, treeCounts } from './ledger.mjs'

const roots = node => node.name === 'hq' || node.name.startsWith('site-')
const records = new WeakMap()
const loads = []
const transitions = []
window.addEventListener('hashchange', () => transitions.push(performance.now()))
function book(info) {
  if (!records.has(info)) records.set(info, ledger())
  return records.get(info)
}
const labels = new WeakMap()
function tag(item, label) {
  if (!item) return item
  labels.set(item, label)
  if (item.isRenderTarget) {
    for (const texture of item.textures) labels.set(texture, label)
    if (item.depthTexture) labels.set(item.depthTexture, label + '.depth')
  }
  return item
}
function ao(pass, output, multiply, depthOnly) {
  tag(output, 'ao.output')
  tag(multiply.material, 'ao.multiply')
  tag(multiply._mesh?.geometry, 'ao.quad')
  tag(depthOnly, 'ao.depthOnly')
  for (const [key, value] of Object.entries(pass)) {
    if (value?.isRenderTarget || value?.isTexture) tag(value, 'ao.' + key)
    if (value?._mesh) {
      tag(value._mesh.geometry, 'ao.triangle')
      tag(value.material, 'ao.' + key)
    }
  }
}
function nameOf(item, object) {
  if (labels.has(item)) return labels.get(item)
  if (item.name?.endsWith('.shadowMap')) return 'shadow.depth'
  if (item.isMeshDepthMaterial || item.isMeshDistanceMaterial) return 'shadow.pass'
  for (let node = object; node; node = node.parent) {
    if (roots(node) || node.name.startsWith('probe-') ||
        ['campus-props', 'hq-city', 'hq-traffic'].includes(node.name)) return node.name
  }
  return item.isCanvasTexture ? 'canvas.other' : 'unclassified'
}

function attach(state) {
  const { scene, camera, gl } = state
  const { info } = gl
  const probe = window.__iren
  const memory = probe.memory
  const render = gl.render
  const changes = []
  let previous = null
  gl.render = (view, lens) => {
    if (view === scene && lens === camera && !gl.getRenderTarget()) {
      const status = scene.children.filter(roots)
        .map(node => [node.name, node.id, node.visible ? 'visible' : 'hidden'].join(':')).join(',')
      if (status !== previous) {
        changes.push({ t: performance.now(), roots: status })
        previous = status
      }
    }
    return render(view, lens)
  }
  probe.memory = () => {
    const counters = memory()
    const audit = book(info).snapshot()
    const tree = treeCounts(scene, book(info))
    const pose = [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov, camera.zoom]
    return { ...counters, audit, tree, pose, changes: changes.splice(0),
      main: probe.page?.main, detail: probe.page?.detail, name: probe.page?.name,
      hashTimes: transitions.splice(0), loads: loads.splice(0),
      summary: performance.getEntriesByType('resource').filter(e => e.name.endsWith('/infra-summary.json')).length,
      viewport: [innerWidth, innerHeight, devicePixelRatio, matchMedia('(pointer: coarse)').matches] }
  }
}

window.__lifetime = {
  attach, tag, ao,
  resolved(asset, live) { loads.push({ asset, live, t: performance.now() }) },
  add(info, kind, item, object) {
    book(info).add(kind, item, nameOf(item, object))
  },
  texture(info, handle, texture, target) {
    const owner = target?.depthTexture?.name?.endsWith('.shadowMap') ? 'shadow.color' : nameOf(texture)
    book(info).add('texture', handle, owner)
  },
  remove(info, kind, item) { book(info).remove(kind, item) },
}
