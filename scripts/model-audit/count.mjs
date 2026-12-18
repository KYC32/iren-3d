// Classification uses the closest known owner. A submitted mesh belongs to one bucket.
export function owner(object) {
  for (let node = object; node; node = node.parent) {
    if (node.userData?.auditPlant) return 'plants'
    const name = node.name ?? ''
    if (name === 'audit-hall') return 'horizon'
    if (name === 'audit-block') return 'building'
    if (name === 'audit-wind') return 'wind'
    if (name === 'grid-connection' || name === 'tower-crane') return 'equipment'
    if (/^(campus-props|delivery|yard-lamp|longhorn-)/.test(name)) return 'props'
    if (name === 'childress-perimeter' || name === 'service-roads') return 'roads'
    if (name === 'regional-landscape' || name === 'field-margin') return 'landscape'
  }
  return 'other'
}

export function addDraw(frame, pass, object, calls, triangles) {
  if (!calls) return
  const category = owner(object)
  const row = frame[pass][category] ??= { calls: 0, triangles: 0 }
  row.calls += calls
  row.triangles += triangles
}

export function timers(now) {
  let parent
  const rows = {}
  function time(name, fn) {
    const outer = parent
    const start = now()
    const scope = parent = { children: 0 }
    try { return fn() } finally {
      const duration = now() - start
      parent = outer
      if (outer) outer.children += duration
      const row = rows[name] ??= { calls: 0, self: 0, total: 0 }
      row.calls++
      row.total += duration
      row.self += duration - scope.children
    }
  }
  return { time, rows }
}
