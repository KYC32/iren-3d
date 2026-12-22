// PART 13: scale the dashboard data by a factor inside a disposable copy of the repository.
// usage: node scripts/scale/synth.mjs <copy dir outside this checkout> <factor>
// Then run scripts/build-data.mjs and scripts/validate.mjs inside the copy.
// Never point this at the working checkout: data/ and public/data/ are rewritten in place.
//
// What grows (factor k):
// - campuses: each campus gets k-1 clones with new ids (<id>-s<i>), names and a small coordinate shift;
//   buildings and phases grow with them;
// - contracts: each contract gets k-1 clones pointing at the cloned campuses;
// - news items (company and press feeds) and Korean news summaries: k times, new ids, same dates;
// - stock rows: k times, extended back in time one trading day per extra row.
// The month range (2024-01..2028-12) is an app constant and does not change.
// With --buildings <siteId>, only that campus grows instead: its buildings get k-1 clones each (3D scale check).
import { readFileSync, writeFileSync, realpathSync, existsSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export function scaleCompany(file, k) {
  const sites = [...file.sites]
  for (let i = 1; i < k; i++) for (const s of file.sites) {
    const clone = structuredClone(s)
    clone.id = `${s.id}-s${i}`
    clone.name = `${s.name} ${i + 1}`
    if (clone.name_ko) clone.name_ko = `${s.name_ko} ${i + 1}`
    // Move each clone about 40 km per step so validate.mjs does not see two campuses at one place.
    if (clone.coord) clone.coord = { ...clone.coord, lat: +(clone.coord.lat + 0.35 * i).toFixed(5), lng: +(clone.coord.lng + 0.2 * i).toFixed(5) }
    sites.push(clone)
  }
  return { ...file, sites }
}

export function scaleBuildings(file, siteId, k) {
  return {
    ...file,
    sites: file.sites.map(s => s.id !== siteId ? s : {
      ...s,
      // Secured and energized power grow with the buildings, with 25% headroom for buildings whose
      // facility power is estimated from IT power, so validate.mjs accepts the synthetic campus.
      power: s.power?.map(p => ({ ...p, ...(p.secured_mw != null ? { secured_mw: Math.ceil(p.secured_mw * k * 1.25) } : {}), ...(p.energized_mw != null ? { energized_mw: Math.ceil(p.energized_mw * k * 1.25) } : {}) })),
      buildings: [...s.buildings, ...Array.from({ length: k - 1 }, (_, i) => s.buildings.map(b => ({ ...structuredClone(b), id: `${b.id}-b${i + 1}`, name: `${b.name} ${i + 2}` }))).flat()],
    }),
  }
}

export function scaleContracts(companies, k) {
  return {
    ...companies,
    companies: companies.companies.map(c => {
      if (!c.contracts) return c
      const contracts = [...c.contracts]
      for (let i = 1; i < k; i++) for (const ct of c.contracts) {
        contracts.push({ ...structuredClone(ct), id: `${ct.id}-s${i}`, sites: ct.sites?.map(s => `${s}-s${i}`) })
      }
      return { ...c, contracts }
    }),
  }
}

export function scaleNews(news, k) {
  const grow = feed => feed?.items ? { ...feed, items: feed.items.flatMap(it => Array.from({ length: k }, (_, i) => i ? { ...structuredClone(it), id: `${it.id}-s${i}` } : it)) } : feed
  return { ...news, company: grow(news.company), press: grow(news.press) }
}

export function scaleNewsKo(ko, k) {
  const items = {}
  for (const [id, v] of Object.entries(ko.items)) for (let i = 0; i < k; i++) items[i ? `${id}-s${i}` : id] = v
  return { ...ko, items }
}

// Earlier weekdays before the first row, as many as needed.
export function scaleStock(stock, k) {
  const extra = stock.rows.length * (k - 1)
  const first = new Date(stock.rows[0][0] + 'T00:00:00Z')
  const before = []
  for (let d = new Date(first); before.length < extra;) {
    d.setUTCDate(d.getUTCDate() - 1)
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue
    const src = stock.rows[before.length % stock.rows.length]
    before.push([d.toISOString().slice(0, 10), ...src.slice(1)])
  }
  return { ...stock, rows: [...before.reverse(), ...stock.rows] }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , target, factor, flag, siteId] = process.argv
  const k = Number(factor)
  if (!target || !Number.isInteger(k) || k < 1) throw Error('usage: synth.mjs <copy dir> <integer factor>')
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
  const dir = realpathSync(target)
  if ((dir + sep).startsWith(realpathSync(repo) + sep) || dir === realpathSync(repo)) throw Error('Refusing to rewrite the working checkout')
  if (!existsSync(join(dir, 'data/companies/iren.json'))) throw Error('Not a repository copy: ' + dir)
  const rw = (path, fn) => {
    const p = join(dir, path)
    writeFileSync(p, JSON.stringify(fn(JSON.parse(readFileSync(p, 'utf8'))), null, 1) + '\n')
  }
  if (flag === '--buildings') {
    if (!siteId) throw Error('usage: synth.mjs <copy dir> <factor> --buildings <siteId>')
    rw('data/companies/iren.json', f => scaleBuildings(f, siteId, k))
    console.log(`scaled buildings of ${siteId} in ${dir} by ${k}`)
    process.exit(0)
  }
  rw('data/companies/iren.json', f => scaleCompany(f, k))
  rw('data/companies.json', f => scaleContracts(f, k))
  rw('public/data/news.json', f => scaleNews(f, k))
  rw('public/data/news-ko.json', f => scaleNewsKo(f, k))
  rw('public/data/stock.json', f => scaleStock(f, k))
  console.log(`scaled ${dir} by ${k}`)
}
