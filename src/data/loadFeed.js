// HTTP·JSON 오류와 화면에 필요한 구조는 배포본에서도 확인한다.
// 응답이 잘못되면 빈 표나 0으로 해석하지 않고 기존 페이지의 오류 처리로 보낸다.
export const text = value => typeof value === 'string'
export const day = value => text(value) && /^\d{4}-\d{2}-\d{2}$/.test(value)
export const list = (value, valid) => Array.isArray(value) && value.every(row => row != null && valid(row))
export const source = value => text(value?.name) && text(value.url)

export async function loadFeed(name, usable) {
  const path = '/data/' + name + '.json'
  const res = await fetch(path, { cache: 'no-cache' })
  if (!res.ok) throw new Error(path + ' ' + res.status)
  const json = await res.json()
  if (import.meta.env.DEV) {
    const { schemas } = await import('./devFeedSchemas.js')
    const r = schemas[name].safeParse(json)
    if (!r.success) {
      const issue = r.error.issues[0]
      throw new Error(path + ' 스키마 오류: ' + issue?.path.join('.') + ' — ' + issue?.message)
    }
  }
  if (!json || !usable(json)) throw new Error(path + ' — Invalid data')
  return json
}
