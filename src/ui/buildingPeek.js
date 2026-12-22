// 휴대폰 3D 에서 건물을 눌렀을 때 먼저 보여 주는 작은 바의 내용 (순수 함수).
// 상태와 목표는 펼친 패널(RevenueDetail)과 같은 기록에서 읽는다. 출처·근거는 펼친 패널에 있다.
import { toMonth } from '../data/timeline.js'
import { money, sumAnnual } from '../data/revenue.js'

// 마지막 확인 상태와 가동 목표
export const buildingStage = (building, cutoff) => ({
  stage: building.phases.filter(p => p.basis === 'reported' && toMonth(p.from) <= cutoff).at(-1),
  target: building.targets?.find(p => ['delivered', 'operating'].includes(p.status)),
})

// 용량은 공개된 값 하나만 (IT → 기준 미명시 용량 → 총전력). 0 은 모름이라 쓰지 않는다
function capacity(b, ko) {
  if (b.it_mw) return [ko ? 'IT 용량' : 'IT capacity', b.it_mw + ' MW']
  if (b.disclosedMw) return [ko ? '용량 · 기준 미명시' : 'Capacity · basis unspecified', '~' + b.disclosedMw + ' MW']
  if (b.gross_mw && !b.gross_estimated) return [ko ? '총전력' : 'Gross power', b.gross_mw + ' MW']
  return null
}

// rows: 이 건물에 배정된 공개 계약, forecast: 기준일 이후의 전망 화면인지
export function buildingPeek(building, { rows, cutoff, forecast, labels, ko }) {
  const { stage, target } = buildingStage(building, cutoff)
  return {
    status: forecast ? labels[building.status] + (ko ? ' · 전망' : ' · outlook')
      : stage ? labels[stage.status] + ' · ' + stage.from : labels[building.status],
    target: target ? target.from + (ko ? ' 가동 목표' : ' service target') : null,
    facts: [capacity(building, ko), rows.length > 0 && [ko ? '계약 기준 연간 추정' : 'Annual contract estimate', money(sumAnnual(rows))]].filter(Boolean),
  }
}
