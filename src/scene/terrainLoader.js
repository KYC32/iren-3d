// Vite는 해시가 붙은 주소만 묶고, 격자 내용은 별도 파일로 내보낸다.
const urls = import.meta.glob('./terrain/*.json', { eager: true, import: 'default', query: '?url&no-inline' })

async function readGrid(id, url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw Error(`Terrain HTTP ${response.status}`)
  const grid = await response.json()
  const { site, cols, dm, half_m, m_per_unit, pad_dm = 0 } = grid
  if (site !== id || !Number.isInteger(cols) || cols < 2 ||
      !Array.isArray(dm) || dm.length !== cols ** 2 || !dm.every(Number.isFinite) ||
      ![half_m, m_per_unit].every(n => Number.isFinite(n) && n > 0) || !Number.isFinite(pad_dm)) {
    throw Error(`Invalid terrain: ${id}`)
  }
  return grid
}

// 부지별로 진행 중인 요청과 성공한 결과를 공유한다. 실패한 요청은 자동 반복하지 않는다.
export function terrainLoader(files = urls) {
  const requests = new Map()
  const failed = new Set()
  return (id, retry = false) => {
    const url = files[`./terrain/${id}.json`]
    if (!url) return null
    if (retry && failed.delete(id)) requests.delete(id)
    if (!requests.has(id)) {
      const request = readGrid(id, url).catch(error => {
        failed.add(id)
        console.warn('[3D]', error)
        return null
      })
      requests.set(id, request)
    }
    return requests.get(id)
  }
}

export const loadTerrain = terrainLoader()
