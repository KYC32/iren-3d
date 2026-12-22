// PART 12 golden comparison helpers. A result crosses a thread boundary as plain data,
// so every candidate has one serializer and one equality rule.
// Equality is exact: numbers are compared with Object.is, typed arrays element by element.

// R1: simulate() returns a Map of quarters; keep insertion order.
export const serializeRevenue = (run) => run && { ...run, quarters: [...run.quarters] }

export function same(a, b, path = '$') {
  if (Object.is(a, b)) return null
  if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) {
    if (a.constructor !== b.constructor) return `${path}: ${a.constructor.name} vs ${b.constructor.name}`
    if (a.length !== b.length) return `${path}: length ${a.length} vs ${b.length}`
    for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return `${path}[${i}]: ${a[i]} vs ${b[i]}`
    return null
  }
  if (a instanceof Map && b instanceof Map) return same([...a], [...b], path)
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    if (Array.isArray(a) !== Array.isArray(b)) return `${path}: array vs object`
    const ka = Object.keys(a), kb = Object.keys(b)
    if (ka.length !== kb.length || ka.some((k, i) => k !== kb[i])) return `${path}: keys ${ka} vs ${kb}`
    for (const k of ka) { const d = same(a[k], b[k], `${path}.${k}`); if (d) return d }
    return null
  }
  return `${path}: ${a} vs ${b}`
}

// R4: compare mergeParts results without the per-call material clones.
export function mergeView(items) {
  return items.map(({ geometry, material, ownMaterial, castShadow, receiveShadow }) => ({
    attributes: Object.fromEntries(Object.entries(geometry.attributes).map(([k, a]) => [k, a.array])),
    index: geometry.index.array,
    sphere: [...geometry.boundingSphere.center.toArray(), geometry.boundingSphere.radius],
    material: ownMaterial ? { name: material.name, vertexColors: material.vertexColors, color: material.color.toArray(), roughness: material.roughness, metalness: material.metalness } : material.uuid,
    ownMaterial, castShadow, receiveShadow,
  }))
}

// R1: the fields simulate() reads. A Worker or wasm call sends this instead of the whole row,
// which carries the building object.
export const revenueInput = (r) => ({
  accepted: r.accepted, start: r.start, minStart: r.minStart, assumed: r.assumed, usdM: r.usdM,
  contract: r.contract && { term_years: r.contract.term_years, pricing: r.contract.pricing },
  milestone: r.milestone && { from: r.milestone.from },
})
