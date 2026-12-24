// 제목 아래 상태 줄: 무엇이 가동·공사 중인지, 3D 의 1칸이 얼마만큼의 전력인지
//   건물 상태는 상세 창과 같은 값(site.buildings)과 같은 말(t.status)을 씀. 날짜를 옮기면 함께 바뀜
import { phaseMonth } from '../data/timeline.js'
import { STATUS_ORDER } from '../data/statusStyle.js'
import { campusScale, unallocatedAt } from '../scene/campusScale.js'

// 영어 상태 이름은 휴대폰 두 줄에 들어가지 않아 짧은 말로 (뜻은 상세 창과 같음)
const SHORT = { operating: 'Live', delivered: 'Accepted', under_construction: 'Building', decommissioning: 'Closing' }
// 상태 줄에 쓰는 상태 이름 (labels: i18n 의 status). 영상의 자막과 이름표도 같은 말을 씀
export const statusNames = (labels, ko) => ko ? labels : { ...labels, ...SHORT }
const mw = (v) => v.toLocaleString('en-US') + ' MW'

// 지금 상태가 확인된 기록이 아니라 회사 목표 일정에서 온 것인지
const byTarget = (b, m) => b.phases.findLast((p) => phaseMonth(p) <= m)?.basis === 'target'

export function campusStatus(site, month, labels, ko) {
  const names = statusNames(labels, ko)
  const single = site.buildings.filter((b) => b.kind !== 'miner_hall').length === 1
  const items = (list) => {
    // 채굴동은 기록 한 건이 여러 동을 묶은 것이라 세지 않고 상태만 적음
    const halls = list.filter((b) => b.kind !== 'miner_hall'), mining = list.filter((b) => b.kind === 'miner_hall')
    return [
      ...STATUS_ORDER.map((status) => [status, halls.filter((b) => b.status === status)]).filter(([, of]) => of.length).map(([status, of]) => {
        // 하나뿐이면 이름으로: 스위트워터 1단계는 기록 한 건이 3D 4칸이라 '1'이 어긋나 보임
        if (single) return { status, text: ko ? `${of[0].name_ko ?? of[0].name} ${names[status]}` : `${of[0].name}: ${names[status].toLowerCase()}` }
        return { status, count: of.length, text: `${names[status]} ${of.length}` }
      }),
      ...[...new Set(mining.map((b) => b.status))].map((status) => ({ status, text: ko ? `채굴동 ${names[status]}` : `Mining ${names[status].toLowerCase()}` })),
    ]
  }
  // 기준일 이후: 회사 목표에서 온 상태와, 목표가 없거나 목표 달이 지나도 확인되지 않아 마지막 기록 그대로인 상태를 나눠 적음
  const target = site._raw._forecast ? site.buildings.filter((b) => byTarget(b, month)) : []
  const rest = site.buildings.filter((b) => !target.includes(b))
  const groups = [
    { label: ko ? '목표' : 'Target', items: items(target) },
    { label: site._raw._forecast ? (ko ? '최근 기록' : 'Latest') : '', items: items(rest) },
  ].filter((g) => g.items.length)
  if (!groups.length) groups.push({ label: '', items: [{ status: 'planned', text: ko ? '건물 기록 없음' : 'No building records' }] })

  // 용도가 발표되지 않은 전력이 있을 때만 칸의 크기를 적음 (점선 칸을 읽는 데 쓰는 값)
  const left = unallocatedAt(site._raw, month), { blockMw } = campusScale(site._raw), parts = []
  if (left.mw > 0) {
    if (left.planned) parts.push(ko ? `계획 ${mw(left.mw)} · 계통 미확보` : `${mw(left.mw)} planned · grid not secured`)
    // 채굴동 전력은 근사치라 뺄셈 결과를 숫자로 쓰지 않음. 건물이 있으면 뺀 값이라 '약'
    else if (!left.estimated) parts.push(ko ? `용도 미발표 ${site.buildings.length ? '약 ' : ''}${mw(left.mw)}` : `${site.buildings.length ? '~' : ''}${mw(left.mw)} unallocated`)
    parts.push(ko ? `1칸 = ${mw(blockMw)}${blockMw === 75 ? '(Horizon 한 동)' : ''}` : `1 block = ${mw(blockMw)}${blockMw === 75 ? ' (one Horizon)' : ''}`)
  }
  return { groups, scale: parts.join(' · ') }
}

// 기가와트급 부지의 크기를 이미 지은 차일드레스에 견줌: 같은 날짜의 확보 전력끼리 나눈 값 (1 GW 미만이면 적지 않음)
export function powerVersus(site, sites, ko) {
  const base = sites.find((s) => s.id === 'childress')
  if (site === base || !(site.grid_mw >= 1000) || !(base?.grid_mw > 0)) return ''
  const times = (site.grid_mw / base.grid_mw).toFixed(1)
  return ko ? `전력은 차일드레스의 약 ${times}배` : `~${times}x Childress power`
}
