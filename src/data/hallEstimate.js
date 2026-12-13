// =============================================================
// hallEstimate.js — 데이터홀 한 동의 "속": IT 전력(MW) → GPU 몇 개 · 랙 몇 개 · 계약 기준 연 매출
// -------------------------------------------------------------
// 투자자 질문: "50MW 짜리 건물 하나가 실제로 GPU 몇 개이고, 계약상 1년에 얼마를 버나?"
// 회사는 건물별 GPU 수를 거의 발표하지 않음 (지금은 프린스조지 23,000개뿐) → 아래 가정으로 계산한 "추정"
//   GPU 수 ≈ IT 전력(kW) ÷ GPU 1개당 전력(kW)    ← 회사가 GPU 수를 발표했으면 그 값을 그대로 씀
//   랙 수  ≈ GPU 수 ÷ 랙 1개당 GPU 수
//   계약 기준 연 매출 ≈ 계약 금액 ÷ 기간(년) ÷ 계약 IT 용량 × 이 건물 IT 용량  (용량에 고르게 나뉜다고 가정)
// 화면은 반드시 "추정"과 가정을 함께 표시합니다.
// =============================================================

// TODO(학습 포인트): GPU 세대별 가정 — 숫자를 바꾸면 화면의 추정치가 모두 바뀝니다.
//   kwPerGpu  : GPU 1개당 IT 전력. CPU·NVLink 스위치·네트워크·스토리지까지 나눠 담은 "전체" 값
//               예) GB300 NVL72 랙 ≈ 132~140kW ÷ 72개 ≈ 1.9kW + 네트워크·스토리지 → 약 2.0kW
//               검산: 프린스조지 공랭 홀은 IT 50MW 에 GPU 23,000개 (회사 발표) → 약 2.2kW/개
//   gpusPerRack: NVL72 = 랙 하나에 GPU 72개 / 공랭 HGX = 8개짜리 서버 4대 = 32개
// 위에서부터 차례로 모델 이름을 맞춰 보고, 처음 맞는 가정을 씁니다 (혼합 모델은 최신 세대 우선).
export const GPU_PROFILES = [
  // Vera Rubin NVL72 (랙 = GPU 패키지 72개): NVIDIA 는 랙 전력을 공식 발표하지 않음 → 업계 추정 랙 약 190–230kW
  //   (밍치궈 공급망 조사: Max-Q 190kW · Max-P 230kW / SemiAnalysis: 2,300W SKU 랙 최대 약 220kW)
  //   가운데 ≈ 210kW ÷ 72 ≈ 2.9kW + 네트워크·스토리지 몫 → 약 3.0kW. GB300 NVL72(2.0kW)보다 GPU 1개당 전력이 커서
  //   같은 IT 전력이면 GPU 수가 약 2/3 로 줄어듦. 이름에 "NVL72" 가 붙어도 여기서 먼저 맞춤
  { id: 'vera-rubin', test: /Rubin/i, label: 'Vera Rubin NVL72', gpusPerRack: 72, kwPerGpu: 3.0, cooling: 'liquid',
    note: { ko: '업계 추정 — NVIDIA는 랙 전력을 발표하지 않았고 랙 약 190–230 kW(공급망 조사·SemiAnalysis)의 가운데를 GPU 72개로 나눈 값', en: 'industry estimate — NVIDIA has not published rack power; midpoint of ~190–230 kW per rack (supply-chain checks, SemiAnalysis) ÷ 72 GPUs' } },
  { id: 'nvl72', test: /NVL72|GB300|GB200/i, label: 'NVL72', gpusPerRack: 72, kwPerGpu: 2.0, cooling: 'liquid' },
  { id: 'hgx-blackwell', test: /B300|B200|MI3\d\d|Blackwell/i, label: 'HGX', gpusPerRack: 32, kwPerGpu: 2.0, cooling: 'air' },
  { id: 'hgx-hopper', test: /H100|H200|Hopper/i, label: 'HGX (Hopper)', gpusPerRack: 32, kwPerGpu: 1.4, cooling: 'air' },
]
// 모델이 발표되지 않은 건물: 냉각 방식으로 최신 세대를 가정 (액체냉각 → NVL72, 공랭 → HGX Blackwell)
const DEFAULT_BY_KIND = { datahall_liquid: 'nvl72', datahall_air: 'hgx-blackwell' }
const PUE = 1.3 // IT 전력이 없고 전체(gross) 전력만 있을 때: IT ≈ gross ÷ 1.3

// 건물에 맞는 GPU 가정 고르기 → { ...profile, modelKnown }
export function gpuProfile(building) {
  const model = building?.gpu?.model
  const hit = model && GPU_PROFILES.find((p) => p.test.test(model))
  if (hit) return { ...hit, modelKnown: true }
  const id = DEFAULT_BY_KIND[building?.kind]
  return id ? { ...GPU_PROFILES.find((p) => p.id === id), modelKnown: false } : null
}

// 건물 한 동의 추정치. AI 데이터홀이 아니거나 전력 정보가 없으면 null
//   → { itMw, itBasis: 'it'|'disclosed'|'gross', gpus, gpusReported, racks, profile }
export function estimateHall(building) {
  const profile = gpuProfile(building)
  if (!profile) return null
  // 화면용 건물(view.js)은 IT 전력이 없으면 0 으로 채워 둠 → 0 도 "없음"으로 봄 (|| 사용)
  // IT 전력이 없으면 총 전력 ÷ PUE (건물에 회사 PUE 가 적혀 있으면 그 값, 없으면 1.3)
  const itMw = building.it_mw || building.disclosedMw || (building.gross_mw ? building.gross_mw / (building.pue ?? PUE) : null)
  const itBasis = building.it_mw ? 'it' : building.disclosedMw ? 'disclosed' : 'gross'
  const reported = building.gpu?.count
  if (!reported && !itMw) return null
  const gpus = reported ?? Math.round((itMw * 1000) / profile.kwPerGpu)
  return { itMw, itBasis, gpus, gpusReported: Boolean(reported), racks: Math.ceil(gpus / profile.gpusPerRack), profile }
}

// 계약 기준 연 매출 (백만 달러). 계약 금액·기간이 공개된 계약에 묶인 건물만
//   계약이 이 건물 하나뿐이면 계약 전체가 이 건물 몫 (share = 1, 예: NVIDIA 공랭 홀)
//   여러 건물에 걸친 계약은 IT 용량 비율로 나눔 (계약 IT 용량·건물 IT 용량이 모두 공개돼야 함)
//   → { usdM, contract, share, whole } 또는 null
export function contractAllocations(building, contracts, itMw = building?.it_mw) {
  const unique = new Map(contracts.map(c => [c.id ?? c,c]))
  return [...unique.values()].flatMap(contract => {
    const { buildings, value_usd_bn:value, term_years:years, it_mw:capacity } = contract
    if (!buildings?.includes(building?.id) || !(value>0 && years>0)) return []
    const whole = buildings.length === 1
    const share = contract.shares?.[building.id] ?? (whole ? 1 : capacity>0 ? itMw/capacity : 0)
    if (!(share>0 && share<=1) || !Number.isFinite(value/years)) return []
    return [{ usdM:value*1000/years*share, contract, share, whole }]
  })
}
export function contractRunRate(building, contracts, itMw) {
  return contractAllocations(building,contracts,itMw)[0] ?? null
}

// 화면용 반올림: 큰 수는 유효숫자 2자리 (25,347 → 25,000), 작은 수는 10 단위
export function roundNice(n) {
  if (n >= 1000) { const p = 10 ** (Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p }
  return n >= 100 ? Math.round(n / 10) * 10 : n
}

// 검산용 기준 건물: 회사가 GPU 수와 전력을 함께 발표한 첫 건물 → GPU 1개당 실제 kW
//   IT 전력을 밝혔으면 그 값, 총(gross) 전력과 PUE 를 밝혔으면 총 ÷ PUE 를 IT 로 씀 (fromGross 표시)
//   (지금 데이터에선 프린스조지 공랭 홀: 총 50MW · 회사 가정 PUE 1.1 → IT 약 45MW · 23,000개 ≈ 2.0kW) 화면에서 가정과 나란히 보여 줌
export function referenceHall(sites) {
  for (const site of sites) {
    for (const b of site.buildings) {
      const itMw = b.it_mw || (b.gross_mw && b.pue ? b.gross_mw / b.pue : null)
      if (b.gpu?.count && itMw) return { site, building: b, itMw, gpus: b.gpu.count, kwPerGpu: (itMw * 1000) / b.gpu.count, fromGross: !b.it_mw, grossMw: b.gross_mw, pue: b.pue }
    }
  }
  return null
}

// 달러 표시: 1,000M 이상은 bn, 그 아래는 M (예: 485 → $485M, 1940 → $1.94bn)
export const fmtUsdM = (m) => (m >= 1000 ? `$${(m / 1000).toFixed(2)}bn` : `$${Math.round(m)}M`)
