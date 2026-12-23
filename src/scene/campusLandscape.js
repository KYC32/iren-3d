// Visual environments, not surveyed site plans. Reviewed 2026-10-08.
// Photo seasons/dates are not known: the timeline never changes these surroundings.
const scrub = {
  type: 'scrub', background: '#eff0e9', ground: '#d2c4a7', soil: '#beaa89', field: '#c1c09a',
  foliage: ['#75815b', '#8c966c', '#a4a378'], grass: '#a8a479', trunk: '#87775e',
  trees: 30, shrubs: 100, relief: .22, road: '#92968d',
}
const texas = {
  ...scrub, mesquite: true, pricklyPear: true, longhorns: true,
  decoration_ko: '롱혼 소·메스키트·가시배선인장은 지역 분위기를 위한 연출입니다.',
  decoration_en: 'Longhorn cattle, mesquite and prickly pear are decorative regional touches.',
}
const forest = {
  type: 'forest', background: '#eaf0ea', ground: '#c4c6b7', soil: '#adb5a0', field: '#9da98b',
  foliage: ['#50755e', '#678369', '#799478'], grass: '#8c9b74', trunk: '#827769',
  trees: 110, shrubs: 65, relief: .55, road: '#8b9690',
  maples: true, mapleFoliage: ['#8f7c5a', '#a08d60', '#a99c68', '#94835e'],
  decoration_ko: '단풍나무는 지역 분위기를 위한 연출입니다.',
  decoration_en: 'Autumn maples are a decorative regional touch.',
}
const official = slug => `https://iren.com/data-centers/${slug}`
export const CAMPUS_LANDSCAPES = {
  childress: {
    ...texas, source: official('childress'), prairie: true, soil: '#c4a886', field: '#b0ba85',
    notes_ko: '차일드레스 항공사진의 평탄한 흙빛 부지와 마른 초지, 낮은 수목 군락을 반영했습니다.',
    notes_en: 'Flat earth-toned terrain, dry grassland and clusters of low trees follow Childress aerial imagery.',
    terrain_ko: '부지 밖 땅의 높낮이와 등고선(2.5 m 간격)은 실측 지형 자료(Mapterhorn, 미국 USGS 3DEP)로 그렸습니다. 높이는 2배로 키웠습니다.',
    terrain_en: 'Ground height and 2.5 m contours outside the site use measured terrain (Mapterhorn, USGS 3DEP), with height doubled for legibility.',
  },
  'sweetwater-1': {
    ...texas, trees: 18, turbines: true, source: official('sweetwater'),
    terrain_ko: '부지 밖 땅의 높낮이와 등고선(5 m 간격)은 실측 지형 자료(Mapterhorn, 미국 USGS 3DEP)로 그렸습니다. 높이는 2배로 키웠고 부지 둘레 평균 고도를 기준으로 맞췄습니다.',
    terrain_en: 'Ground height and 5 m contours outside the site use measured terrain (Mapterhorn, USGS 3DEP), with height doubled and aligned to the average elevation around the site.',
    notes_ko: '스위트워터 공식 사진의 넓은 초지와 관목, 멀리 보이는 풍력발전기를 반영했습니다. 풍력발전기는 주변 경관이며 캠퍼스 전력 공급원을 뜻하지 않습니다.',
    notes_en: 'Open grassland, scrub and distant turbines follow official Sweetwater photos. Turbines depict the surroundings, not a campus power supply.',
  },
  'prince-george': {
    ...forest, mixed: true, source: official('prince-george'),
    notes_ko: '프린스조지 공식 현장 사진의 숲과 자갈 부지를 반영했습니다. 침엽수와 활엽수의 높이·밀도에 변화를 주었습니다.',
    notes_en: 'Woodland and gravel grounds follow official Prince George photos, with varied conifer and broadleaf heights and density.',
    // 캐나다 자료는 Open Government Licence – Canada 라 정해진 출처 문구를 함께 적음
    terrain_ko: '부지 밖 땅의 높낮이와 등고선(2.5 m 간격)은 실측 지형 자료(Mapterhorn, 캐나다 NRCan Canada DTM)로 그렸습니다. 높이는 실제 비율 그대로이고 부지 안 고도를 기준으로 맞췄습니다. Open Government Licence – Canada에 따른 정보를 포함합니다.',
    terrain_en: 'Ground height and 2.5 m contours outside the site use measured terrain (Mapterhorn, NRCan Canada DTM) at true vertical scale, aligned to the site\'s own elevation. Contains information licensed under the Open Government Licence – Canada.',
  },
  mackenzie: {
    ...forest, trees: 130, source: official('mackenzie'),
    regionalSource: 'https://www.datacentermap.com/canada/prince-george/iren-mackenzie/',
    notes_ko: '매켄지 공개 항공사진의 넓은 정지 부지와 주변 침엽수림을 반영했습니다.',
    notes_en: 'A cleared pad and surrounding conifer woodland follow published Mackenzie aerial imagery.',
  },
  'canal-flats': {
    ...forest, trees: 90, relief: .8, ridges: true, source: official('canal-flats'),
    regionalSource: 'https://www.canalflats.ca/your-canal-flats/',
    notes_ko: '커낼플랫츠 공식 사진과 지역 자료의 침엽수림·산간 계곡 분위기를 반영했습니다. 배경 능선의 모양과 거리는 축약 표현입니다.',
    notes_en: 'Conifers and a mountain-valley setting follow official campus imagery and local references. Background ridges are simplified.',
  },
  bundey: {
    ...scrub, trees: 18, shrubs: 120, kangaroos: true, ground: '#c5ae8c', soil: '#c8ad89', field: '#baba95',
    foliage: ['#849276', '#9ca386', '#a4aa8d'], source: official('bundey'),
    notes_ko: '공식 번디 소개 이미지와 남호주 지역 사진을 참고해 건조한 흙, 낮은 관목과 성긴 수목을 표현했습니다. 현장 경계·시설 배치는 미확인입니다.',
    notes_en: 'The official Bundey introduction and regional South Australian imagery inform dry soil, scrub and sparse trees. Site boundaries and facilities are unverified.',
    decoration_ko: '부지 밖 캥거루는 장식 애니메이션입니다.',
    decoration_en: 'Kangaroos outside the site are decorative animation.',
  },
  kiowa: {
    ...scrub, trees: 46, shrubs: 65, relief: .5, ground: '#caccb3', soil: '#b5b396', field: '#a4b48b',
    foliage: ['#64805b', '#7c9468', '#8e9f70'], source: official('oklahoma'),
    notes_ko: '공식 오클라호마 소개 이미지와 피츠버그 카운티 지역 사진의 초지·활엽수 군락을 참고했습니다. 현장 주변 배치는 미확인입니다.',
    notes_en: 'Meadows and broadleaf clusters reference the official Oklahoma introduction and Pittsburg County photographs. The actual site surroundings are unverified.',
    terrain_ko: '부지 밖 땅의 높낮이와 등고선(5 m 간격)은 실측 지형 자료(Mapterhorn, 미국 USGS 3DEP)로 그렸습니다. 높이는 2배로 키웠고 부지 둘레 평균 고도를 기준으로 맞췄습니다.',
    terrain_en: 'Ground height and 5 m contours outside the site use measured terrain (Mapterhorn, USGS 3DEP), with height doubled and aligned to the average elevation around the site.',
  },
  badajoz: {
    ...scrub, mediterranean:true, trees:39, shrubs:62, relief:.38,
    ground:'#d2ba85', soil:'#c9a475', field:'#cdb878', foliage:['#737c4c','#828b55','#90945b'],
    source:official('badajoz'),
    notes_ko:'엑스트레마두라의 건조한 초지와 둥근 참나무 수관을 표현했습니다. 경계와 시설 배치는 개념도입니다.',
    notes_en:'The grassland and rounded oak crowns evoke Extremadura. Parcel boundaries and facilities are illustrative.',
  },
  // Redbank: iren.com 캠퍼스 페이지가 아직 없어 IREN 이 운영하는 지역 안내 사이트(redbankdatacentre.com.au)의 렌더를 참고
  redbank: {
    ...scrub, trees: 34, shrubs: 70, kangaroos: true, ground: '#bdb089', soil: '#c2a77c', field: '#c9bc8a',
    foliage: ['#6f7f5e', '#86936c', '#9aa27a'], source: 'https://redbankdatacentre.com.au/',
    notes_ko: 'IREN 의 Redbank 지역 안내 사이트 렌더를 참고해 마른 초지·방목지와 성긴 유칼립투스 숲을 표현했습니다. 부지 경계·건물 배치는 미확인입니다.',
    notes_en: "Dry grassland, paddocks and scattered eucalypts follow the renders on IREN's Redbank community site. Site boundaries and buildings are unverified.",
    decoration_ko: '부지 밖 캥거루는 장식 애니메이션입니다.',
    decoration_en: 'Kangaroos outside the site are decorative animation.',
  },
}
CAMPUS_LANDSCAPES['sweetwater-2'] = { ...CAMPUS_LANDSCAPES['sweetwater-1'], turbines: false, terrain_ko: undefined, terrain_en: undefined,
  notes_ko: '스위트워터 지역의 건조한 초지와 낮은 관목을 반영했습니다. 2번 부지의 정확한 주변 배치는 미확인입니다.',
  notes_en: 'Dry grassland and low scrub reflect the Sweetwater region; the precise surroundings of site 2 remain unverified.' }

export const campusLandscape = id => CAMPUS_LANDSCAPES[id] ?? null

// Decorative wildlife stays on open ground beyond the front boundary.
export const kangarooHabitat = side => ({ x: side * .08, z: side / 2 + 6, rx: side * .18, rz: 2.2 })
export function inKangarooHabitat(x, z, side) {
  const habitat = kangarooHabitat(side)
  return Math.abs(x - habitat.x) < habitat.rx + 3 && Math.abs(z - habitat.z) < habitat.rz + 3
}

// Separate grazing patches keep both cattle outside the fence, truck route and each other.
export const longhornPasture = (side, index) => ({
  x: side * .06 + (index === 0 ? -4.6 : 4.6), z: side / 2 + 6.5 + index * 2,
  rx: 1.65, rz: 1.1,
})
export function inLonghornPasture(x, z, side) {
  return [0,1].some(index => {
    const p = longhornPasture(side, index)
    return Math.abs(x - p.x) < p.rx + 3 && Math.abs(z - p.z) < p.rz + 3
  })
}

// 실측 고도 격자(scripts/bake-terrain.py) → 장면 좌표 (x, z) 의 높이를 돌려주는 함수
//   x = 동쪽, z = 남쪽. exaggeration 은 높이만 키우는 배율 (평평한 땅은 실제 축척이면 거의 안 보임)
export function realRelief(grid, exaggeration = 2) {
  const { cols, half_m, m_per_unit, dm, pad_dm = 0 } = grid
  const last = cols - 1
  const toCell = (units) => Math.min(last - 1e-6, Math.max(0, (units * m_per_unit + half_m) / (half_m * 2) * last))
  return (x, z) => {
    const u = toCell(x), v = toCell(z), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j
    const at = (a, b) => dm[b * cols + a]
    // 네 꼭짓점의 고도를 거리 비율로 섞음 (양선형 보간)
    const dmHeight = (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv
    // pad_dm 이 있으면 부지 둘레 평균 고도가 0 → 그보다 낮은 땅은 음수로 내려감
    return (dmHeight - pad_dm) / 10 / m_per_unit * exaggeration
  }
}

// 등고선: 격자 네모 칸마다 "이 높이가 지나가는 선분"을 찾아 모음 (마칭 스퀘어)
//   돌려주는 값 = 선분 목록 [[x1, z1, x2, z2, 고도m], ...] · 장면 좌표(칸)
export function contourSegments(grid, stepM = 5) {
  const { cols, half_m, m_per_unit, dm } = grid
  const pos = (i) => (i / (cols - 1) * 2 - 1) * half_m / m_per_unit
  const lines = []
  for (let j = 0; j < cols - 1; j++) for (let i = 0; i < cols - 1; i++) {
    // 칸의 네 꼭짓점: 왼위, 오른위, 오른아래, 왼아래 (고도 m)
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a, b, dm[b * cols + a] / 10])
    const heights = c.map((p) => p[2])
    const lo = Math.ceil(Math.min(...heights) / stepM), hi = Math.floor(Math.max(...heights) / stepM)
    for (let k = lo; k <= hi; k++) {
      const h = k * stepM
      // 칸의 네 변 중 높이 h 를 가로지르는 변에서 교차점을 비율로 계산
      const cross = []
      for (let e = 0; e < 4; e++) {
        const [ax, ay, ah] = c[e], [bx, by, bh] = c[(e + 1) % 4]
        if ((ah < h) === (bh < h)) continue
        const t = (h - ah) / (bh - ah)
        cross.push([pos(ax + (bx - ax) * t), pos(ay + (by - ay) * t)])
      }
      // 교차점 2개 = 선분 1개 · 4개(안장 모양) = 선분 2개
      for (let p = 0; p + 1 < cross.length; p += 2) lines.push([...cross[p], ...cross[p + 1], h])
    }
  }
  return lines
}

export const REAL_TERRAIN_MARGIN = 8
export function terrainHeight(x, z, side, relief) {
  const edge = Math.max(Math.abs(x), Math.abs(z))
  // 실측 지형은 더 높이 솟으므로 도로 끝·트럭 출발점·첫 송전탑이 묻히지 않게 부지 경계에서 더 떨어져 시작
  if (typeof relief === 'function') return -.28 + Math.min(1, Math.max(0, (edge - side / 2 - REAL_TERRAIN_MARGIN) / 6)) * relief(x, z)
  const rise = Math.min(1, Math.max(0, (edge - side / 2 - 2) / 6))
  return -.28 + rise * relief * (.48 + Math.sin(x * .17) * .22 + Math.cos(z * .23) * .2)
}

// 땅이 화면 끝까지 이어지는 부지의 바깥 식생: 부지에서 멀수록 성기게. 가까운 식생의 자리는 바꾸지 않음
export function outerPlants(side, roadZ, powerZ, profile) {
  let seed = 9176
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const plants = []
  // 숲 부지는 먼 곳도 나무가 절반, 초지 부지는 아홉 그루에 하나
  const forest = profile.type === 'forest', every = forest ? 2 : 9
  for (let i = 0; i < 80; i++) {
    const r = side * (1.1 + random() ** 1.6 * 1.7), a = random() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r
    if (Math.abs(z - roadZ) < 4 || (x < 0 && Math.abs(z - powerZ) < 2.5)) continue // 도로와 송전선 아래는 비움
    const type = i % every === 0 ? 0 : 1, scale = type === 0 ? .7 + random() * .7 : .3 + random() * .5
    plants.push({ type, species: type !== 0 ? null : profile.mesquite ? 'mesquite' : forest && (!profile.mixed || i % 8 !== 0) ? 'conifer' : 'broadleaf', x, z, y: terrainHeight(x, z, side, profile.relief), scale,
      angle: random() * Math.PI * 2, color: profile.foliage[Math.floor(random() * profile.foliage.length)] })
  }
  return plants
}

// Static, seeded placement keeps trees stable across timeline changes and re-renders.
// Leave the capacity diagram, truck road and incoming power corridor unobstructed.
export function landscapePlants(siteId, side, roadZ, powerZ, profile) {
  let seed = [...siteId].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7)
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const plants = [], half = side / 2
  const counts = [profile.trees, profile.shrubs, 230]
  for (let type = 0; type < counts.length; type++) {
    for (let attempts = 0, added = 0; added < counts[type] && attempts < 4000; attempts++) {
      const x = (random() - .5) * side * 2.15, z = (random() - .5) * side * 2.15
      if (Math.max(Math.abs(x), Math.abs(z)) < half + 1.7 || Math.hypot(x, z) > side * 1.13) continue
      if (Math.abs(z - roadZ) < 3.5 || (x < -half && Math.abs(z - powerZ) < 1.8)) continue
      if (profile.kangaroos && inKangarooHabitat(x, z, side)) continue
      if (profile.longhorns && type < 2 && inLonghornPasture(x, z, side)) continue
      // Patchy vegetation, with more open ground at the front of the model.
      if (type === 0 && (Math.sin(x * .29) + Math.cos(z * .37) < -.2 || (z > half && random() < .5))) continue
      const scale = type === 0 ? .7 + random() * .7 : type === 1 ? .3 + random() * .5 : .14 + random() * .19
      const species = type === 1 && profile.pricklyPear && added % 5 === 0 ? 'prickly-pear'
        : type !== 0 ? null : profile.mesquite ? 'mesquite' : profile.maples && added % 5 === 0 ? 'maple'
        : profile.type === 'forest' && (!profile.mixed || added % 4 !== 0) ? 'conifer' : 'broadleaf'
      const palette = species === 'maple' ? profile.mapleFoliage : profile.foliage
      // Keep the canopy behind the incoming lines clear of the tower tops in
      // the Childress close-up, without reseeding the rest of the pasture.
      const behindLine = siteId === 'childress' && type === 0 && x < -half && z < powerZ
      const plantZ = behindLine ? Math.min(z, powerZ - 5.2) : z
      plants.push({ type, species, x, z: plantZ, y: terrainHeight(x, plantZ, side, profile.relief), scale, angle: random() * Math.PI * 2, color: palette[Math.floor(random() * palette.length)] })
      added++
    }
  }
  return plants
}
