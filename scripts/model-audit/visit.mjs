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
