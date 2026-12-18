// 한 탭의 같은 요약은 날짜·언어 전환 후에도 동일한 객체다.
// 요청 중이거나 성공한 약속만 공유하고, 옛 요약은 탭에서 더 쓰지 않으면 수거한다.
const pending = new WeakMap()

async function readPart(snapshot, part) {
  const response = await fetch(`/data/infra-${part}.json`, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { version, data } = await response.json()
  if (version !== snapshot.version) throw new Error('Snapshot mismatch')
  if (part === 'history' && Array.isArray(data) && data.length === snapshot.historyLength &&
      data.every(entry => typeof entry.date === 'string' && Array.isArray(entry.items) && entry.items.length &&
        entry.items.every(item => typeof item.ko === 'string' && typeof item.en === 'string'))) return data
  throw new Error('Invalid infrastructure data')
}

export function loadInfraPart(snapshot, part) {
  if (!pending.has(snapshot)) pending.set(snapshot, new Map())
  const parts = pending.get(snapshot)
  if (!parts.has(part)) {
    parts.set(part, readPart(snapshot, part).catch(error => {
      parts.delete(part)
      throw error
    }))
  }
  return parts.get(part)
}
