// Keep scalar IDs and labels only. An observer must not keep an old scene alive.
export function ledger() {
  const ids = new WeakMap()
  let serial = 0
  const id = obj => {
    if (!ids.has(obj)) ids.set(obj, ++serial)
    return ids.get(obj)
  }
  const active = new Map()
  const groups = new Map()
  const errors = { duplicate: 0, missing: 0 }

  function add(kind, object, owner) {
    const key = kind + '/' + id(object)
    if (active.has(key)) { errors.duplicate++; return }
    const group = kind + '/' + owner
    if (!groups.has(group)) groups.set(group, { opened: 0, closed: 0 })
    groups.get(group).opened++
    active.set(key, group)
  }
  function remove(kind, object) {
    const key = kind + '/' + id(object)
    if (!active.has(key)) { errors.missing++; return }
    groups.get(active.get(key)).closed++
    active.delete(key)
  }
  function snapshot() {
    const totals = {}
    const byOwner = {}
    for (const [key, { opened, closed }] of groups) {
      const kind = key.split('/')[0]
      totals[kind] = (totals[kind] ?? 0) + opened - closed
      byOwner[key] = { opened, closed, balance: opened - closed }
    }
    return { totals, byOwner, errors: { ...errors } }
  }
  function registered(kind, item) {
    return ids.has(item) && active.has(kind + '/' + ids.get(item))
  }
  return { add, remove, snapshot, registered }
}

// A mesh behind another mesh can still be visible in Three's object tree.
// Distinguish hidden ancestors, shared references, and off-tree registrations.
export function treeCounts(scene, book) {
  const sets = () => ({ geometry: new Set(), material: new Set(), texture: new Set() })
  const shown = sets(), hidden = sets()
  function visit(node, parentVisible) {
    const visible = parentVisible && node.visible
    const group = visible ? shown : hidden
    if (node.geometry) group.geometry.add(node.geometry)
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!material) continue
      group.material.add(material)
      for (const item of Object.values(material)) if (item?.isTexture) group.texture.add(item)
    }
    for (const child of node.children) visit(child, visible)
  }
  visit(scene, true)
  return Object.fromEntries(Object.keys(shown).map(kind => {
    const shared = [...hidden[kind]].filter(item => shown[kind].has(item)).length
    // Material properties hold texture wrappers. These can share one GL handle.
    const registration = kind === 'texture' ? 'wrapper' : kind
    const onTree = [...new Set([...shown[kind], ...hidden[kind]])]
      .filter(item => book.registered(registration, item)).length
    return [kind, { visible: shown[kind].size, hiddenOnly: hidden[kind].size - shared, shared, onTree }]
  }))
}
