import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { scaleBuildings, scaleCompany, scaleContracts, scaleNews, scaleNewsKo, scaleStock } from './synth.mjs'

const read = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'))

describe('synthetic data growth', () => {
  it('clones campuses with new ids and moved coordinates', () => {
    const file = read('data/companies/iren.json')
    const out = scaleCompany(file, 3)
    expect(out.sites).toHaveLength(file.sites.length * 3)
    expect(new Set(out.sites.map(s => s.id)).size).toBe(out.sites.length)
    const clone = out.sites.find(s => s.id === file.sites[0].id + '-s2')
    expect(clone.coord.lat).toBeCloseTo(file.sites[0].coord.lat + 0.7, 5)
    expect(clone.buildings).toEqual(file.sites[0].buildings)
    expect(file.sites).toHaveLength(read('data/companies/iren.json').sites.length) // input untouched
  })

  it('points cloned contracts at cloned campuses', () => {
    const out = scaleContracts(read('data/companies.json'), 2)
    const contracts = out.companies.flatMap(c => c.contracts ?? [])
    const clones = contracts.filter(c => c.id.endsWith('-s1'))
    expect(clones.length * 2).toBe(contracts.length)
    expect(clones.every(c => c.sites.every(s => s.endsWith('-s1')))).toBe(true)
  })

  it('multiplies news items with unique ids', () => {
    const news = read('public/data/news.json'), ko = read('public/data/news-ko.json')
    const out = scaleNews(news, 5)
    expect(out.company.items).toHaveLength(news.company.items.length * 5)
    expect(new Set(out.company.items.map(i => i.id)).size).toBe(out.company.items.length)
    expect(Object.keys(scaleNewsKo(ko, 5).items)).toHaveLength(Object.keys(ko.items).length * 5)
  })

  it('extends stock rows back in time on weekdays, keeping order', () => {
    const stock = read('public/data/stock.json')
    const out = scaleStock(stock, 2)
    expect(out.rows).toHaveLength(stock.rows.length * 2)
    expect(out.rows.at(-1)).toEqual(stock.rows.at(-1))
    for (let i = 1; i < out.rows.length; i++) expect(out.rows[i][0] > out.rows[i - 1][0]).toBe(true)
    expect(out.rows.slice(0, stock.rows.length).every(r => ![0, 6].includes(new Date(r[0] + 'T00:00:00Z').getUTCDay()))).toBe(true)
  })

  it('grows the buildings of one campus only', () => {
    const file = read('data/companies/iren.json')
    const site = file.sites.find(x => x.buildings.length > 0 && x.id !== 'childress')
    const out = scaleBuildings(file, site.id, 4)
    const grown = out.sites.find(x => x.id === site.id)
    expect(grown.buildings).toHaveLength(site.buildings.length * 4)
    expect(new Set(grown.buildings.map(b => b.id)).size).toBe(grown.buildings.length)
    expect(out.sites.filter(x => x.id !== site.id)).toEqual(file.sites.filter(x => x.id !== site.id))
  })
})
