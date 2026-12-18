import { day, list, loadFeed, source, text } from './loadFeed.js'

function block(value, valid) {
  return source(value?.source) && typeof value.ok === 'boolean' &&
    (value.error == null || text(value.error)) && (value.fetched_at == null || text(value.fetched_at)) &&
    list(value.items, row => text(row.id) && day(row.date) && text(row.title) && valid(row))
}

export const loadNews = () => loadFeed('news', file =>
  file.schema_version === 1 && text(file.fetched_at) &&
  block(file.company, row => text(row.kind) && text(row.form) && text(row.url) && list(row.items, text)) &&
  block(file.press, row => text(row.link) && text(row.source)))

// 느린 응답 중 언론 탭을 다시 열어도 한 요청을 공유한다. 완료·실패 후에는 재검증 가능하다.
let translationRequest
export function loadNewsKo() {
  return translationRequest ??= loadFeed('news-ko', file =>
    file.schema_version === 1 && file.items && !Array.isArray(file.items) && typeof file.items === 'object' &&
    list(Object.values(file.items), row => text(row.src) && text(row.ko)))
    .finally(() => { translationRequest = null })
}
