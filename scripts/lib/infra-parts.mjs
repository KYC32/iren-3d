import { createHash } from 'node:crypto'

// 같은 날짜에도 정정이 가능하다. 자료와 분할 방식 모두 버전에 반영한다.
export function splitInfra(infra) {
  const version = '2-' + createHash('sha256').update(JSON.stringify(infra)).digest('hex')
  const { changelog = [], ...data } = infra
  // 원문 대조용 정보. 앱이 쓰는 전력·계약·날짜 및 일반 뉴스의 사건 목록은 유지한다.
  const reference = { sites: [] }
  data.sites = infra.sites.map(({ estimates, summary_ko, summary_en, ...site }) => {
    reference.sites.push({ id: site.id, estimates, summary_ko, summary_en })
    return site
  })
  if (infra.sourceDates) {
    reference.sourceDates = []
    data.sourceDates = infra.sourceDates.map(({ url, published, ...note }) => {
      reference.sourceDates.push(note)
      return { url, published }
    })
  }

  // 날짜별 상태 계산에 필요한 주장과 위치 좌표는 요약에 남긴다.
  const evidence = { claims: [], locations: [], media: [] }
  if (infra.research) {
    const { claims, locations, media, ...core } = infra.research
    evidence.media = media
    core.claims = claims.map(({ locator, summary_ko, summary_en, ...claim }) => {
      evidence.claims.push({ id: claim.id, locator, summary_ko, summary_en })
      return claim
    })
    core.locations = locations.map(({ source, note_ko, note_en, ...location }) => {
      evidence.locations.push({ site: location.site, source, note_ko, note_en })
      return location
    })
    data.research = core
  }
  return {
    summary: { version, historyLength: changelog.length, mediaLength: evidence.media.length, data },
    history: { version, data: changelog },
    evidence: { version, data: evidence },
    reference: { version, data: reference },
  }
}
