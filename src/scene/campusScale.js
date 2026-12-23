// =============================================================
// campusScale.js — 캠퍼스 3D 의 축척: 블록 1칸이 몇 MW 이고, 용도가 발표되지 않은 전력이 몇 칸인지
//   3D 배치(layoutCampus)와 제목 아래 상태 줄(ui/campusStatus)이 같은 값을 쓰게 한 곳에 둠
//   상태 줄은 첫 화면에 바로 뜨므로 배치 코드 전체를 불러오지 않게 따로 뗌
// =============================================================
import { grossOf, powerAt, statusAt } from '../data/timeline.js'

export const BLOCK_MW = 75        // 기본 블록 1칸 = 75MW gross (= Horizon 1동, 50MW IT)
export const MAX_BLOCKS = 28      // 캠퍼스 블록 수 상한 (기가와트급은 블록 1칸 MW 를 키움)
// 블록 1칸 MW 후보: 20 = BC 같은 작은 부지(홀 1동 ≈ 2.5MW × 8 = 20MW), 75 = Horizon 1동, 그 위는 기가와트급
const BLOCK_STEPS = [20, 75, 150, 300, 600]

// -------------------------------------------------------------
// 아직 용도가 발표되지 않은 전력을 "빈 부지(점선)" 몇 칸으로 그릴지
// TODO(학습 포인트): 비례 / 상한 / 로그 스케일 중 직접 골라 보세요. 지금은 "비례 + 상한 MAX_BLOCKS(28칸)".
//   예전 상한 16칸은 카이오와(1,600MW = 75MW × 21칸)를 1,200MW 만큼만 그렸음 → 캠퍼스 전체 상한과 같게 둠
// -------------------------------------------------------------
export function ghostLotCount(remainingMw, blockMw = BLOCK_MW) {
  if (remainingMw < blockMw * 0.5) return 0
  return Math.min(MAX_BLOCKS, Math.round(remainingMw / blockMw))
}

// 건물 하나가 몇 블록을 차지하는지 (최소 1칸)
export function blocksFor(building, blockMw = BLOCK_MW) {
  return Math.max(1, Math.round(grossOf(building).mw / blockMw))
}

// 최종 확보 전력 (전력 이력의 마지막 값)
export const finalSecured = (site) => site.power.at(-1).secured_mw

// 확보 전력이 하나도 없고 회사가 계획 규모만 밝힌 부지 (Redbank: 계획 900MW, 계통 미확보)
const plannedOnlyOf = (site) => finalSecured(site) === 0 && site.planned?.mw > 0

// 빈 부지 칸을 셀 기준 전력: 확보 전력. 계획만 있는 부지는 계획 규모로 그려 3D 가 비지 않게
//   (그 대신 이름표에 '계획 · 계통 미확보'를 붙여 확보 전력처럼 읽히지 않게 — SiteView)
const lotBaseOf = (site) => (plannedOnlyOf(site) ? site.planned.mw : finalSecured(site))

// 자리를 잡아 둘 빈 칸을 셀 남은 전력. 날짜와 무관한 고정 배치용이라 전환 건물(replaces)을 빼고 셈
//   그 날짜에 정말 남은 전력은 아래 unallocatedAt
function remainingOf(site) {
  const announced = site.buildings.filter((b) => !b.replaces).reduce((n, b) => n + grossOf(b).mw, 0)
  return Math.max(0, lotBaseOf(site) - announced)
}

// 블록 1칸의 MW: 총 블록이 MAX_BLOCKS 안에 들어오는 가장 작은 값
//   빈 부지는 상한 없이 비례로 센 칸 수로 비교 — 잘린 칸 수로 비교하면 기가와트급 빈 부지(카이오와 등)가
//   작은 칸(20MW)으로 내려가 실제보다 훨씬 작은 전력처럼 보이므로
export function blockMwFor(site) {
  for (const mw of BLOCK_STEPS) {
    const n = site.buildings.reduce((k, b) => k + blocksFor(b, mw), 0) + Math.round(remainingOf(site) / mw)
    if (n <= MAX_BLOCKS) return mw
  }
  return BLOCK_STEPS.at(-1)
}

// 부지의 축척. site = v2 원본 (확인 기록 화면이면 원본 배치 기준)
export function campusScale(site) {
  site = site._layoutSource ?? site
  const blockMw = blockMwFor(site), remainingMw = remainingOf(site)
  return { blockMw, remainingMw, lotCount: ghostLotCount(remainingMw, blockMw), plannedOnly: plannedOnlyOf(site) }
}

// 날짜 m 에 용도가 발표되지 않은 전력 { mw, planned, estimated }. site = v2 원본 또는 확인 기록 화면의 site._raw
//   전환 건물은 기존 건물의 전력을 넘겨받으므로 둘 중 큰 쪽만 셈:
//   차일드레스는 채굴동 380MW 자리에 전환 450MW 가 발표돼(2026-05) 확보 전력 750MW 가 모두 찼음
//   planned = 확보 전력이 아니라 회사 계획 규모, estimated = 빼는 값에 채굴동 전력(근사치)이 들어 있어 숫자로 쓰기 어려움
export function unallocatedAt(site, m) {
  const source = site._layoutSource ?? site
  if (plannedOnlyOf(source)) return { mw: source.planned.mw, planned: true, estimated: false }
  const status = new Map(site.buildings.map((b) => [b.id, statusAt(b, m)]).filter(([, s]) => s))
  const known = source.buildings.filter((b) => status.has(b.id))
  const standing = (b) => status.get(b.id) !== 'retired'
  const use = (b) => Math.max(standing(b) ? grossOf(b).mw : 0, known.filter((r) => r.replaces === b.id).reduce((n, r) => n + use(r), 0))
  const used = known.filter((b) => !status.has(b.replaces)).reduce((n, b) => n + use(b), 0)
  return { mw: Math.max(0, (powerAt(site, m)?.secured ?? 0) - used), planned: false, estimated: known.some((b) => b.kind === 'miner_hall' && standing(b)) }
}
