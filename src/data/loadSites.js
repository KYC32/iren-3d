// 전체 infra.json은 검증·기준일 확인용으로 보존한다. 첫 화면은 같은 입력의 요약만 읽는다.
import { siteMetricsAt, totalsAt } from './timeline.js'

// 초기 진입과 재시도는 요청부터 검증·스토어 반영까지 한 번만 수행한다.
export function summaryLoader(getState) {
  let pending
  return () => {
    if (pending || getState().data) return pending
    getState().setLoadError(null)
    pending = loadSites()
      .then(raw => getState().setRaw(raw))
      .catch(error => getState().setLoadError(error.message))
      .finally(() => { pending = null })
    return pending
  }
}

export async function loadSites() {
  const res = await fetch('/data/infra-summary.json', { cache: 'no-cache' })
  if (!res.ok) throw new Error(`infra-summary.json 로드 실패: HTTP ${res.status}`)
  const { version, historyLength, mediaLength, data: raw } = await res.json()
  if (!/^2-[a-f0-9]{64}$/.test(version) || ![historyLength, mediaLength].every(n => Number.isInteger(n) && n >= 0) ||
      raw?.schema_version !== 2 || !Array.isArray(raw.sites) || !Array.isArray(raw.companies)) {
    throw new Error('infra-summary.json 버전을 확인하고 새로고침해 주세요. Please reload.')
  }
  // 개발 중에는 데이터를 고치다 실수하면 바로 알 수 있게 화면에서도 검증 (배포본은 빌드 때 검증 완료)
  if (import.meta.env.DEV) {
    const { InfraSummary } = await import('./schema.js')
    const parsed = InfraSummary.safeParse(raw)
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n')
      throw new Error('infra-summary.json 스키마 오류\n' + msg)
    }
  }
  return { ...raw, snapshot: { version, historyLength, mediaLength, research: raw.research } }
}

// ---------- KPI (화면용 사이트 → 그 날짜의 원본으로 계산) ----------
export function siteMetrics(viewSite) {
  return siteMetricsAt(viewSite._raw, viewSite._month)
}

export function companyMetrics(data) {
  const t = totalsAt(data.observedRaw ?? data.raw, data.month)
  return { ...t, gridTotal: t.secured }
}
