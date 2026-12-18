// 한 탭의 같은 요약은 날짜·언어 전환 후에도 동일한 객체다.
// 요청 중이거나 성공한 약속만 공유하고, 옛 요약은 탭에서 더 쓰지 않으면 수거한다.
const pending = new WeakMap()

// 조각이 달라도 계산용 필드를 덮어쓰지 않는다. 순서와 ID를 모두 대조해 잘못된 연결을 막는다.
function joinNotes(rows, notes, key, fields) {
  if (!Array.isArray(notes) || notes.length !== rows.length) throw new Error('Missing evidence')
  return rows.map((row, i) => {
    const note = notes[i]
    if (note?.[key] !== row[key] || !fields.every(field => typeof note[field] === 'string')) {
      throw new Error('Mismatched evidence')
    }
    return { ...row, ...Object.fromEntries(fields.map(field => [field, note[field]])) }
  })
}

export function attachEvidence({ research, mediaLength }, data) {
  if (!Array.isArray(data?.media) || data.media.length !== mediaLength ||
      !data.media.every(photo => Array.isArray(photo.buildings) && research.sources.some(s => s.id === photo.sourceId))) {
    throw new Error('Invalid imagery')
  }
  return {
    ...research, media: data.media,
    claims: joinNotes(research.claims, data.claims, 'id', ['locator', 'summary_ko', 'summary_en']),
    locations: joinNotes(research.locations, data.locations, 'site', ['source', 'note_ko', 'note_en']),
  }
}

async function readPart(snapshot, part) {
  const response = await fetch(`/data/infra-${part}.json`, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { version, data } = await response.json()
  if (version !== snapshot.version) throw new Error('Snapshot mismatch')
  if (part === 'evidence') return attachEvidence(snapshot, data)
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
