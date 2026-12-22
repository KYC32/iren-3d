// 휴대폰 3D 에서 건물을 눌렀을 때 먼저 보여 주는 작은 바의 내용 (순수 함수).
// 상태와 목표는 펼친 패널(RevenueDetail)과 같은 기록에서 읽는다. 출처·근거는 펼친 패널에 있다.
import { toMonth } from '../data/timeline.js'
import { money, sumAnnual } from '../data/revenue.js'

// 마지막 확인 상태와 가동 목표
export const buildingStage = (building, cutoff) => ({
  stage: building.phases.filter(p => p.basis === 'reported' && toMonth(p.from) <= cutoff).at(-1),
  target: building.targets?.find(p => ['delivered', 'operating'].includes(p.status)),
})

// 용량은 공개된 값 하나만 (IT → 기준 미명시 용량 → 총전력). 0 은 모름이라 쓰지 않는다.
// 확인된 값인지는 근거 자료(research.json 의 claims)의 basis 로 정한다: 추정이거나, 전환으로 빠진 용량을 빼서
// 근거의 값과 달라졌으면 '추정', 검토한 근거가 없으면 '재검토 필요'. 근거의 발표일은 따지지 않는다 (추정은 지난 날짜에서도 추정)
function capacity(b, claims, ko) {
  const [field, value, name] = b.it_mw ? ['it_mw', b.it_mw, ko ? 'IT 용량' : 'IT capacity']
    : b.disclosedMw ? ['capacity_mw', b.disclosedMw, ko ? '용량 · 기준 미명시' : 'Capacity · basis unspecified']
    : b.gross_mw && !b.gross_estimated ? ['gross_mw', b.gross_mw, ko ? '총전력' : 'Gross power'] : []
  if (!field) return null
  const claim = claims.findLast(c => c.building === b.id && c.field === field && c.review === 'verified')
  const mark = !claim ? (ko ? ' · 재검토 필요' : ' · needs review')
    : claim.basis === 'estimate' || claim.value !== value ? (ko ? ' · 추정' : ' · estimate') : ''
  return [name + mark, (field === 'capacity_mw' ? '~' : '') + value + ' MW']
}

// rows: 이 건물에 배정된 공개 계약, claims: 이 캠퍼스의 근거, forecast: 기준일 이후의 전망 화면인지
//   status 는 늘 확인된 상태와 날짜. 전망 화면에서 상태가 달라졌으면 next 에 '(전망)'으로 따로 쓴다
export function buildingPeek(building, { rows, claims, cutoff, forecast, labels, ko }) {
  const { stage, target } = buildingStage(building, cutoff)
  const now = labels[building.status] + (forecast ? (ko ? '(전망)' : ' (outlook)') : '')
  return {
    stage: stage?.status ?? building.status,
    status: stage ? labels[stage.status] + ' · ' + stage.from : now,
    next: [forecast && stage && stage.status !== building.status && now, target && target.from + (ko ? ' 가동 목표' : ' service target')].filter(Boolean).join(' · '),
    facts: [capacity(building, claims, ko), rows.length > 0 && [ko ? '계약 기준 연간 추정 · 정상 가동 시' : 'Annual contract estimate · at full service', money(sumAnnual(rows))]].filter(Boolean),
  }
}
