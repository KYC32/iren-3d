// =============================================================
// 데이터 모델 v2 스키마 (zod)
// -------------------------------------------------------------
// 원본(사람이 편집): data/companies.json, data/companies/<회사id>.json
// 전체 빌드 결과: public/data/infra.json  ← scripts/build-data.mjs
// 검증: scripts/validate.mjs 가 이 스키마 + 추가 규칙(날짜 순서, 전력 합계 등)을 검사합니다.
// =============================================================
import { Research } from './researchSchema.js'
import { z } from 'zod'
import { STATUS } from './status.js'
import { isValidWhen } from './timeline.js'

export const Id = z.string().regex(/^[a-z0-9-]+$/, 'id 는 소문자-숫자-하이픈만')
export const Url = z.string().url()
const Hex = z.string().regex(/^#[0-9a-f]{6}$/i, '#rrggbb 형식')
const Iso2 = z.string().regex(/^[A-Z]{2}$/, 'ISO 국가 코드 2글자 (예: US, KR)')

// 날짜: '2026' | '2026-Q4' | '2026-H2' | '2026-08' | '2026-08-13'
export const When = z.string().refine(isValidWhen, '유효한 날짜: 2026 / 2026-Q4 / 2026-H2 / 2026-08 / 2026-08-13')

// reported = 실제 발표된 사실, target = 회사가 밝힌 목표, estimate = 우리가 추정
export const Basis = z.enum(['reported', 'target', 'estimate'])

// ---------- 회사 ----------
export const ReportedMetric = z.object({
  key: z.string(),          // 예: contracted_arr_usd_bn
  value: z.number(),
  value_max: z.number().optional(),                 // 범위면 큰 쪽 (예: 선급금 45~55% → value 45, value_max 55)
  qualifier: z.enum(['over', 'about']).optional(),  // 회사가 쓴 표현: over = "이상"(>$20m), about = "약"(~$25m)
  unit: z.string(),         // 예: USD bn, USD m, %, years, GPU
  label_ko: z.string(),
  label_en: z.string(),
  as_of: When,
  show: z.enum(['kpi', 'contracts']).optional(),    // 보여 줄 자리: 없으면 위쪽 KPI 줄, contracts = 계약 탭 "계약 조건" 요약
  source: Url,
}).strict().refine((m) => m.value_max == null || m.value_max >= m.value, '범위의 최대(value_max)는 최소(value) 이상이어야 함')

// 코로케이션·임차 시설: 다른 회사가 짓고 소유한 데이터센터에 입주한 곳
// → 지도 핀·순위 합계에는 넣지 않고, 회사 정보에만 "병기" 합니다 (자체 캠퍼스와 이중 계산 방지)
const Colocation = z.object({
  name: z.string(),
  name_ko: z.string().optional(),
  country: Iso2,
  host: z.string(),                       // 시설 소유·운영사 (예: Equinix, Verne Global)
  mw: z.number().nonnegative().nullable(), // 발표된 규모 (미공개면 null)
  status: z.enum(STATUS),
  basis: Basis,
  note_ko: z.string().optional(),
  note_en: z.string().optional(),
  source: Url,
}).strict()

// 회사 단위 일정 (실적 발표 등) — "다가오는 일정" 패널·타임라인 눈금에 표시
const CompanyEvent = z.object({
  date: When,
  kind: z.enum(['earnings', 'contract', 'financing', 'other']),
  title_ko: z.string(),
  title_en: z.string(),
  basis: Basis,             // estimate = 회사 미확정(외부 추정)
  source: Url,
}).strict()

// 고객 계약 — 지도에서 고객 → 사이트 연결선으로 표시 (서명일 이후에만 보임)
const Contract = z.object({
  id: Id,
  customer: z.string(),                     // 고객 이름 (미공개 다수면 묶음 이름)
  customer_ko: z.string().optional(),
  value_usd_bn: z.number().positive().nullable(), // 총 계약 금액 (미공개면 null)
  term_years: z.number().positive().nullable(),
  signed: When,
  it_mw: z.number().positive().nullable(),  // 계약 IT 용량 (미공개면 null)
  sites: z.array(Id),                       // 연결할 사이트 (미공개면 빈 배열)
  buildings: z.array(Id).optional(),        // 연결할 건물 (있으면 패널에 표시)
  scope_ko: z.string().optional(),          // 지도 칩에 쓸 짧은 대상 이름 (예: 'Horizon 1–4')
  scope_en: z.string().optional(),
  color: Hex,                               // 연결선·배지 색 (가능하면 고객 회사 고유색)
  logo: z.enum(['microsoft', 'nvidia']).optional(), // 배지·핀에 붙일 고객 로고 (src/ui/logos)
  note_ko: z.string().optional(),
  note_en: z.string().optional(),
  source: Url,
}).strict()

export const Company = z.object({
  id: Id,
  name: z.string(),
  name_ko: z.string().optional(),
  // partner = 자기 사이트 없이 참여사로만 등장 (AI 랩·칩 회사·개발사·금융사) → 순위·그룹 칩에서 제외
  group: z.enum(['miner', 'neocloud', 'hyperscaler', 'korea', 'partner']),
  ticker: z.object({ symbol: z.string(), exchange: z.string() }).strict().optional(), // 비상장은 생략
  color: Hex,               // 회사색 모드의 핀 색 (파스텔, 상태색과 겹치지 않게)
  hq_country: Iso2,
  // 본사 위치 (지도 위 본사 카드·'본사' 지역 단추) — 주소는 SEC 공시(10-K 표지) 그대로, 좌표는 그 주소의 지도 위치
  hq: z.object({
    city_ko: z.string(), city_en: z.string(), address: z.string(),
    lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), source: Url,
    tz: z.string().optional(), // 시간대 (본사 3D 화면 하늘 '지금'의 현지 시각, 예 Australia/Sydney)
    // 본사 3D 화면의 건물 (단순화한 모형): 층수 = 건물 소유사 자료, level = 회사가 쓰는 층(위 주소의 Level), 출처 = 층수 자료
    //   moved_from = 공시 주소의 층이 바뀐 기록 (예전 층 · 지금 층이 처음 보인 공시일 · 그 공시) — 카드의 건물 설명에 씀
    building: z.object({
      floors: z.number().int().positive(), level: z.number().int().nonnegative(), source: Url,
      moved_from: z.object({
        level: z.number().int().nonnegative(),
        first_seen: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD (공시일)'),
        source: Url,
      }).strict().optional(),
    }).strict()
      .refine((b) => b.level < b.floors, '쓰는 층(level)이 건물 층수(floors) 안이어야 함')
      .refine((b) => !b.moved_from || b.moved_from.level !== b.level, '예전 층(moved_from.level)이 지금 층과 같으면 기록할 이동이 없음')
      .optional(),
  }).strict().optional(),
  summary_ko: z.string(),
  summary_en: z.string(),
  metrics: z.array(ReportedMetric).default([]),
  colocations: z.array(Colocation).optional(), // 코로케이션 입주 시설 (지도·순위 미포함)
  events: z.array(CompanyEvent).optional(),    // 회사 단위 일정 (실적 발표 등)
  contracts: z.array(Contract).optional(),     // 고객 계약 (지도 연결선)
  sources: z.array(Url).min(1),
}).strict()

// 여러 회사가 함께하는 프로젝트 (예: Stargate = OpenAI·Oracle·SoftBank)
export const Program = z.object({
  id: Id,
  name: z.string(),
  name_ko: z.string().optional(),
  members: z.array(Id).min(1),
  sources: z.array(Url).min(1),
}).strict()

export const CompaniesFile = z.object({
  companies: z.array(Company).min(1),
  programs: z.array(Program).default([]),
}).strict()

// ---------- 건물 ----------
export const Phase = z.object({
  status: z.enum([...STATUS, 'retired']), // retired = 철거·전환 완료 → 화면에서 사라짐
  from: When,
  basis: Basis,
  source: Url,
  // 이 사실이 "처음 공개된" 날 — source 가 나중에 나온 정리 자료(예: 몇 년 뒤 연차보고서)일 때만 적음.
  // 타임라인은 이 날짜부터 이 사실을 보여 줌 (공개 전 과거로 미리 새어 나가지 않게)
  published: When.optional(),
  published_source: Url.optional(), // 처음 공개한 자료 주소 (source 와 다를 때)
}).strict()

export const Building = z.object({
  id: Id,
  name: z.string(),
  name_ko: z.string().optional(),
  kind: z.enum(['datahall_liquid', 'datahall_air', 'miner_hall']).optional(), // 없으면 회사 그룹 기본값
  it_mw: z.number().nonnegative().optional(),     // GPU 등 IT 장비 전력
  gross_mw: z.number().nonnegative().optional(),  // 냉각 포함 총 전력 (없으면 IT×PUE 추정)
  pue: z.number().min(1).max(2).optional(),       // IT→총 전력 환산 배수 (없으면 1.3). 지정하면 estimates[] 에 근거 필수
  mw_basis: z.enum(['it', 'gross', 'grid']),      // 회사가 어떤 기준으로 발표했는지
  phases: z.array(Phase).min(1),                  // ← 상태의 진실 (현재 상태는 계산)
  progress: z.number().min(0).max(1).optional(),  // 기준일(as_of) 시점 건설 진행률
  replaces: Id.optional(),                        // 기존 건물 전력을 넘겨받는 전환
  customer: z.string().optional(),
  // gpu.basis: count 가 무엇을 세는지 — installed(설치됨) | installed_or_ordered(설치 또는 주문, 회사 홈페이지식 표기). 없으면 installed
  // basis: installed = 설치 · installed_or_ordered = 설치·주문 포함 · designed_for = 회사가 '이 칩을 위해 설계'라고만 밝힘 (주문·설치 발표 전)
  gpu: z.object({ model: z.string(), count: z.number().nullable(), basis: z.enum(['installed', 'installed_or_ordered', 'designed_for']).optional() }).strict().optional(),
  figure: z.enum(['power-block', 'horizon-hall', 'sweetwater-1']).optional(),     // 3D 에서 이 건물을 누르면 열 그림 (public/figures/<이름>.<ko|en>.html)
  sources: z.array(Url).min(1),
}).strict()

// ---------- 사이트 ----------
const Party = z.object({
  company: Id,
  role: z.enum(['developer', 'owner', 'operator', 'tenant', 'end_user', 'financier']),
  share: z.number().min(0).max(1).optional(),
  source: Url,
}).strict()

const PowerStep = z.object({
  from: When,
  secured_mw: z.number().nonnegative(),   // 계통 연결 확보 전력
  energized_mw: z.number().nonnegative(), // 실제 통전된 전력
  basis: Basis,
  source: Url,
  published: When.optional(),        // 처음 공개된 날 (위 Phase 와 같은 뜻)
  published_source: Url.optional(),
}).strict()

// 채용 공고 스냅샷 (data/hiring.json) — 사이트별 공개 공고 수와 한 줄 신호. 선행지표(추정)로만 씀
//   channel: company = 회사 공식 채용 사이트, linkedin = 회사가 LinkedIn 에만 올린 공고
//   totalIsMinimum: 첫 페이지만 센 경우처럼 "이상"인 숫자
export const HiringFile = z.object({
  asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note_ko: z.string(),
  note_en: z.string(),
  sites: z.array(z.object({
    site: z.string(),
    channel: z.enum(['company', 'linkedin']),
    total: z.number().int().nonnegative(),
    totalIsMinimum: z.boolean().optional(),
    construction: z.number().int().nonnegative().optional(),
    operations: z.number().int().nonnegative().optional(),
    signal_ko: z.string(),
    signal_en: z.string(),
    source: Url,
  }).strict()),
}).strict()

// 출처 문서의 실제 공개일 (data/source-dates.json) — 어떻게 확인했는지(method)도 함께 기록
//   url-date    : 주소에 날짜가 들어 있음 (예: globenewswire.com/news-release/2026/08/27/…)
//   x-post-id   : X 게시물 번호에 들어 있는 작성 시각
//   edgar-filing: SEC EDGAR 의 제출일(Filing Date)
//   page-date   : 문서 본문에 적힌 게시일
export const SourceDatesFile = z.object({
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // 마지막으로 확인한 날
  sources: z.array(z.object({
    url: Url,
    published: When,
    method: z.enum(['url-date', 'x-post-id', 'edgar-filing', 'page-date']),
    note: z.string().optional(),
  }).strict()),
}).strict()

export const Site = z.object({
  id: Id,
  name: z.string(),
  name_ko: z.string().optional(),
  country: Iso2,
  admin1: z.string().regex(/^[A-Z]{2}-[A-Z0-9]{1,3}$/).optional(), // 예: US-TX, CA-BC, KR-31
  region: z.string(),
  // 현지 시간대 (IANA 이름, 예: America/Chicago) — 3D 캠퍼스 "지금" 하늘·현지 시각 표시에 씀
  // 캐나다 Canal Flats 처럼 같은 주(BC) 안에서도 시간대가 다를 수 있어 사이트마다 적음
  tz: z.string().refine((v) => { try { new Intl.DateTimeFormat('en', { timeZone: v }); return true } catch { return false } }, '알 수 없는 시간대').optional(),
  coord: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    confidence: z.enum(['high', 'medium', 'low']),
    // described_landmark = 회사가 설명한 기준 지형지물 근처 (예: Redbank "Gregadoo 폐기물 처리장 서쪽") — 필지 미확인
    method: z.enum(['official_address', 'permit_parcel', 'utility_filing', 'described_landmark', 'city_centroid', 'county_centroid', 'region_centroid']),
    source: Url.optional(),
  }).strict(),
  primary: Id,                       // 핀 색·순위가 귀속되는 대표 회사
  parties: z.array(Party).min(1),    // 참여사 (개발·소유·운영·입주 등)
  program: Id.optional(),
  detail: z.enum(['full', 'lite']),  // full = 건물 단위 정밀, lite = MW·일정만
  announced: When,                   // 이 날짜 전에는 지도에 나타나지 않음
  acres: z.number().positive().nullable(),
  grid_operator: z.string(),
  cooling: z.string(),
  summary_ko: z.string(),
  summary_en: z.string(),
  power: z.array(PowerStep).min(1),
  // 회사가 밝힌 계획 규모 — 계통을 아직 확보하지 못한 부지만 (예: Redbank 900MW, 5GW 확보 전력 밖)
  //   확보 전력·합계에는 넣지 않고, 3D 빈 부지 칸 수와 '계획 · 계통 미확보' 글자에만 씀
  planned: z.object({ mw: z.number().positive(), source: Url }).strict().optional(),
  substation: z.object({ voltage: z.string().optional() }).strict().default({}),
  buildings: z.array(Building),
  deliveries: z.array(z.object({
    what: z.string(), from: z.string(), eta: z.string(),
    status: z.enum(['in_progress', 'ordered', 'done']), source: Url,
  }).strict()),
  timeline: z.array(z.object({ date: z.string(), event: z.string(), event_en: z.string().optional(), source: Url }).strict()),
  estimates: z.array(z.object({ note: z.string(), note_en: z.string().optional(), source: Url }).strict()),
  sources: z.array(Url).min(1),
  confidence: z.enum(['high', 'medium', 'low']),
}).strict()

export const CompanySitesFile = z.object({
  company_id: Id,
  as_of: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reviewed_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sites: z.array(Site),
}).strict()

// 빌드 결과 (infra.json)
// 데이터 갱신 기록 — 언제 어떤 수치가 바뀌었는지 (신뢰 장치)
const ChangeItem = z.object({ ko: z.string(), en: z.string(), source: Url.optional() }).strict()
export const ChangelogFile = z.object({
  entries: z.array(z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜 형식: YYYY-MM-DD'),
    items: z.array(ChangeItem).min(1),
  }).strict()).min(1),
}).strict()

// 미확인 진출 정황 (data/prospects.json) — 회사가 발표하지 않았지만 공개 자료에 흔적이 있는 지역 (예: 앨버타)
//   부지가 아니라서 지도에 '?' 로만 보이고, 합계·캠퍼스 목록·순위·3D 에는 넣지 않음
//   coord 는 그 지역의 대략 가운데(region_centroid) — 특정 도시·필지를 뜻하지 않음
export const ProspectsFile = z.object({
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // 마지막으로 확인한 날
  prospects: z.array(z.object({
    id: Id,
    name: z.string(),
    name_ko: z.string(),
    country: Iso2,
    admin1: z.string().regex(/^[A-Z]{2}-[A-Z0-9]{1,3}$/),
    coord: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), method: z.literal('region_centroid') }).strict(),
    summary_ko: z.string(),
    summary_en: z.string(),
    // 정황 하나 = 날짜(그 자료가 공개된 날) · 한 줄 · 출처. 그 날 이후에만 지도에 보임
    signals: z.array(z.object({ date: When, ko: z.string(), en: z.string(), source: Url }).strict()).min(1),
  }).strict()),
}).strict()

// 지역 규제 (data/restrictions.json) — 부지 카운티·주의 데이터센터 유예·제한 조치 요약 (scripts/fetch-restrictions.mjs 가 씀)
//   제3자 연구 자료(CC BY 4.0) — 출처 표기 필수, 회사 발표 아님
export const RestrictionsFile = z.object({
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),          // 자료를 받아 계산한 날
  source: z.object({
    name: z.string(), url: Url, license: z.literal('CC-BY-4.0'), attribution: z.string(),
    coverage: z.string(),                                       // 자료가 다루는 기간 (예: 2017-01 ~ 2026-08)
  }).strict(),
  sites: z.array(z.object({
    site: Id, county: z.string(), county_fips: z.string().regex(/^\d{5}$/), state: z.string().regex(/^[A-Z]{2}$/),
    county_count: z.number().int().nonnegative(),               // 같은 카운티 조치 수
    state_count: z.number().int().nonnegative(),                // 같은 주 조치 수 (기간 전체)
    state_count_year: z.number().int().nonnegative(),           // 같은 주 · year 해의 조치 수
    year: z.number().int(),
    nearest: z.object({                                         // 같은 주에서 가장 가까운 조치 (없으면 null)
      jurisdiction: z.string(), type: z.string(), county: z.string(), date: z.string(), km: z.number().nonnegative(),
      status: z.enum(['active', 'rescinded', 'replaced', 'expired', 'unknown']),   // replaced = 영구 규정으로 대체
    }).strict().nullable(),
  }).strict()),
  // 주 전체에 걸린 정부 조치 — 위 연구 자료(카운티·시 단위)에 없어서 사람이 원문을 보고 옮김 (scripts/fetch-restrictions.mjs 가 그대로 둠)
  stateActions: z.array(z.object({
    state: z.string().regex(/^[A-Z]{2}$/), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    ko: z.string(), en: z.string(), source: Url,
  }).strict()).optional(),
}).strict()

// 지역 규제 지도용 (public/data/restrictions-map.json) — 조치마다 한 줄, 실제 지도 '지역 규제' 층 (scripts/fetch-restrictions.mjs 가 씀)
export const RestrictionsMapFile = z.object({
  checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source: RestrictionsFile.shape.source,
  columns: z.tuple([z.literal('lng'), z.literal('lat'), z.literal('jurisdiction'), z.literal('type'), z.literal('state'), z.literal('date'), z.literal('status')]),
  points: z.array(z.tuple([
    z.number().min(-180).max(180), z.number().min(-90).max(90), z.string(), z.string(), z.string(),
    z.string(), z.enum(['active', 'rescinded', 'replaced', 'expired', 'unknown']),
  ])),
}).strict()

export const InfraFile = z.object({
  schema_version: z.literal(2),
  research: Research.optional(),
  as_of: z.string(),
  companies: z.array(Company),
  programs: z.array(Program),
  sites: z.array(Site.extend({ as_of: z.string() })),
  changelog: ChangelogFile.shape.entries.optional(),
  sourceDates: SourceDatesFile.shape.sources.optional(), // 출처 문서 공개일 (data/source-dates.json)
  hiring: HiringFile.optional(),                         // 채용 공고 스냅샷 (data/hiring.json)
  prospects: ProspectsFile.shape.prospects.optional(),   // 미확인 진출 정황 (data/prospects.json) — 지도 '?' 표시
  restrictions: RestrictionsFile.optional(),             // 지역 규제 요약 (data/restrictions.json) — 캠퍼스 패널 '현황' 탭
}).strict()

// 브라우저용 파생 자료만 필요한 필드를 좁힌다. 원본 및 전체 InfraFile 검사는 유지한다.
export const InfraSummary = InfraFile.omit({ changelog: true }).extend({
  sites: z.array(InfraFile.shape.sites.element.omit({ estimates: true, summary_ko: true, summary_en: true })),
  sourceDates: z.array(SourceDatesFile.shape.sources.element.pick({ url: true, published: true })).optional(),
  research: Research.omit({ media: true }).extend({
    claims: z.array(Research.shape.claims.element.omit({ locator: true, summary_ko: true, summary_en: true })),
    locations: z.array(Research.shape.locations.element.omit({ source: true, note_ko: true, note_en: true })),
  }).optional(),
})
