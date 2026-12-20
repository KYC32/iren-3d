// Supply one preconfigured m4 page. Use its Resource Timing clock for all phases.
export async function visit(page, origin, fallback = false) {
  await page.goto('about:blank', { timeout: 60000 })
  await page.cdp('Network.setCacheDisabled', { cacheDisabled: true })
  await page.goto(origin + (fallback ? '/?auditProps' : '/'), { timeout: 45000 })
  const results = []
  for (const id of fallback ? ['childress'] : ['childress', 'sweetwater-1', 'childress']) {
    const begin = !results.length ? 0 : await page.evaluate(id => {
      const t = performance.now()
      location.hash = 'site=' + id + '&surface=3d'
      return t
    }, id)
    await page.waitForFunction(id => {
      const c = window.__modelAudit?.current
      return c?.name === 'site-' + id && c.detail && !document.hidden
    }, id, { timeout: 30000 })
    await page.evaluate(() => { window.__modelAudit.sample = true })
    await page.waitForFunction(() => !window.__modelAudit.sample)
    const row = await page.evaluate(begin => {
      const { last, loads, rows } = window.__modelAudit
      return { begin, last, loads, rows,
        marks: performance.getEntriesByType('mark').filter(x => x.startTime >= begin).map(x => [x.name, x.startTime]),
        requests: performance.getEntriesByType('resource').filter(x => x.startTime >= begin)
          .map(x => [new URL(x.name).pathname, x.startTime, x.responseEnd, x.responseStatus]),
      }
    }, begin)
    for (const metric of ['calls', 'triangles']) {
      const sum = ['main', 'shadow', 'other'].flatMap(pass => Object.values(row.last[pass]))
        .reduce((n, item) => n + item[metric], 0)
      if (sum !== row.last.total[metric]) throw Error('Unattributed submissions: ' + metric)
    }
    results.push(row)
  }
  return results
}

// PART 11: after visit(), open HQ and wait until its layout has run and two seconds have passed.
// The audit probe tracks campus roots only, so this returns the function rows for the HQ visit.
export async function visitHq(page) {
  const before = await page.evaluate(() => JSON.parse(JSON.stringify(window.__modelAudit.rows)))
  const begin = await page.evaluate(() => { const t = performance.now(); location.hash = 'hq=1'; return t })
  await page.waitForFunction(() => (window.__modelAudit.rows.hqCityLayout?.calls ?? 0) > 0 && !document.hidden, undefined, { timeout: 30000 })
  await new Promise(resolve => setTimeout(resolve, 2000))
  const rows = await page.evaluate(() => window.__modelAudit.rows)
  return { begin, before, rows }
}
