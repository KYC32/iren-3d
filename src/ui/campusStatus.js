// 제목 아래 상태 줄: 무엇이 가동·공사 중인지, 3D 의 1칸이 얼마만큼의 전력인지
//   건물 상태는 상세 창과 같은 값(site.buildings)과 같은 말(t.status)을 씀. 날짜를 옮기면 함께 바뀜
import { toMonth } from '../data/timeline.js'
import { STATUS_ORDER } from '../data/statusStyle.js'
import { campusScale } from '../scene/campusScale.js'

// 영어 상태 이름은 휴대폰 두 줄에 들어가지 않아 짧은 말로 (뜻은 상세 창과 같음)
const SHORT = { delivered: 'Accepted', under_construction: 'Building', decommissioning: 'Closing' }
const mw = (v) => v.toLocaleString('en-US') + ' MW'

export function campusStatus(site, month, labels, ko) {
  const names = ko ? labels : { ...labels, ...SHORT }
  // 채굴동은 기록 한 건이 여러 동을 묶은 것이라 세지 않고 상태만 적음
  const mining = site.buildings.filter((b) => b.kind === 'miner_hall')
  const halls = site.buildings.filter((b) => b.kind !== 'miner_hall')
  const counts = halls.length === 1 // 하나뿐이면 이름으로: 스위트워터 1단계는 기록 한 건이 3D 4칸이라 '1'이 어긋나 보임
    ? [{ status: halls[0].status, text: ko ? `${halls[0].name_ko ?? halls[0].name} ${names[halls[0].status]}` : `${halls[0].name}: ${names[halls[0].status].toLowerCase()}` }]
    : STATUS_ORDER.map((status) => [status, halls.filter((b) => b.status === status).length]).filter(([, n]) => n)
      .map(([status, n]) => ({ status, count: n, text: `${names[status]} ${n}` }))
  for (const status of new Set(mining.map((b) => b.status))) counts.push({ status, text: `${ko ? '채굴동' : 'Mining'} ${ko ? names[status] : names[status].toLowerCase()}` })
  if (!counts.length) counts.push({ status: 'planned', text: ko ? '건물 기록 없음' : 'No building records' })

  const { blockMw, remainingMw, lotCount, plannedOnly } = campusScale(site._raw)
  const parts = []
  if (lotCount) {
    if (plannedOnly) parts.push(ko ? `계획 ${mw(site.planned.mw)} · 계통 미확보` : `${mw(site.planned.mw)} planned · grid not secured`)
    // 건물이 없으면 확보 전력 그대로, 있으면 뺀 값이라 '약'. 지난 날짜는 그때 알려진 건물이 달라 적지 않음
    else if (!site.buildings.length) parts.push(ko ? `용도 미발표 ${mw(site.grid_mw)}` : `${mw(site.grid_mw)} unallocated`)
    else if (month >= toMonth(site.as_of)) parts.push(ko ? `용도 미발표 약 ${mw(remainingMw)}` : `~${mw(remainingMw)} unallocated`)
    parts.push(ko ? `1칸 = ${mw(blockMw)}${blockMw === 75 ? '(Horizon 한 동)' : ''}` : `1 block = ${mw(blockMw)}${blockMw === 75 ? ' (one Horizon)' : ''}`)
  }
  return {
    counts,
    scale: parts.join(' · '),
    target: site._raw._forecast && site.buildings.length ? (ko ? '회사 목표 기준' : 'Target:') : '',
  }
}
