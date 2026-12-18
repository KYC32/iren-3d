import { day, list, loadFeed, source, text } from './loadFeed.js'

const number = Number.isFinite
const prices = (rows, length) => list(rows, row =>
  Array.isArray(row) && row.length === length && day(row[0]) && row.slice(1).every(number))

export const loadStock = () => loadFeed('stock', file =>
  file.schema_version === 1 && source(file.source) && text(file.fetched_at) &&
  day(file.ipo?.date) && number(file.ipo.price) && file.ipo.price > 0 &&
  prices(file.rows, 6) && file.rows.length > 0)

// 보조 피드는 하나가 실패해도 주가와 다른 칸을 계속 그린다.
export const loadAnalysts = () => loadFeed('analysts', file =>
  day(file.checked) && source(file.consensus?.source) && source(file.firms_source) &&
  ['low', 'mean', 'high', 'buy', 'hold', 'sell'].every(k => number(file.consensus[k])) &&
  list(file.coverage?.firms, text) && list(file.firms, row =>
    text(row.firm) && day(row.date) && (row.rating == null || text(row.rating)) && (row.target == null || number(row.target))) &&
  (!file.earnings?.watch || list(file.earnings.watch, item => text(item.ko) && text(item.en))) &&
  (!file.eps || (file.eps.next && list(file.eps.history, row => day(row.date)))))

export const loadShares = () => loadFeed('shares', file =>
  list(file.points, row => day(row.date) && number(row.shares)) && file.points.length > 0 &&
  list(file.raises, row => number(row.shares)) &&
  list(file.converts, row => number(row.principal_usd) && number(row.conversion_price_usd)) &&
  (file.loans == null || list(file.loans, row => text(row.id))))

export const loadMoves = () => loadFeed('moves', file =>
  list(file.notes, row => day(row.date) && text(row.ko) && text(row.en)))

export const loadPeers = () => loadFeed('peers', file =>
  source(file.source) && list(file.symbols, row => text(row.symbol) && text(row.name) && prices(row.rows, 2)))

export const loadShort = () => loadFeed('short', file =>
  source(file.source) && list(file.rows, row => day(row.date) && number(row.shares) && number(row.days_to_cover)))
