// Visual references describe materials and building typology, never surveyed footprints.
// Childress official gallery was inspected on 2026-10-08; image capture dates are unknown.
// 밤: 달빛은 차갑고 낮게, 땅은 어둡게 두고 가동 중인 건물의 마당 조명(yard)이 먼저 보이게 함
//   색·세기는 SkyRig 의 PAL 밤 값을 대신함
const NIGHT = {
  key: '#a3bcf2', keyI: 1.15, amb: '#5a6da8', ambI: 0.28, sky: '#4a6296', ground: '#141b2b', hemiI: 0.42,
  fill: '#6f86cf', fillI: 0.22, bg: '#0f1a29',
  lights: { yard: 1.6, pending: 0.42, fading: 0.24 }, lines: 0.3, plate: 0.6, land: '#93b0e8', // 땅은 푸르게 가라앉혀 마당의 따뜻한 불빛과 대비
}
// 불 켜진 건물이 없는 부지의 밤: 건물 불빛 대신 달빛을 조금 올려 땅과 빈 칸의 윤곽이 읽히게 함
const MOONLIT = { ...NIGHT, keyI: 1.7, ambI: 0.34, hemiI: 0.56, plate: 0.5 }
// 모든 부지가 같이 쓰는 규칙
//   compactCranes: 크레인 높이를 아래 공사 구조물에 맞춤 (뒤의 건물이 보이게)
//   quietLots: 빈 칸은 낮에 옅은 바닥, 밤에는 점선만
const COMMON = { compactCranes: true, quietLots: true }

export const CAMPUS_APPEARANCES = {
  childress: {
    ...COMMON,
    source: 'https://iren.com/data-centers/childress',
    referenceImages: ['/media/iren/childress-main.avif', '/media/iren/childress-interior.avif'],
    // 땅이 화면 끝까지 이어지고 먼 곳은 하늘빛 안개(각 하늘의 bg)로 물듦. 'lit' = 빛·그림자를 받는 땅
    //   휴대폰 실측에서 느리면 mobileFloor 를 'simple' 로 (무늬·요철을 뺀 가벼운 땅). 확인용 주소: ?floor=simple
    land: { mobileFloor: 'lit', soil: '#cbaa80', field: '#b4c083' },
    background: '#dce6ea', ground: '#d6cebb', road: '#949992',
    // 노을: 낮게 깔린 주황 해와 보랏빛 그늘의 대비 (전체를 주황으로 물들이면 갈색 한 덩어리가 됨)
    dusk: {
      key: '#ffa468', keyI: 6.6, amb: '#a99acb', ambI: 0.75, sky: '#d3b4cf', ground: '#8a5f58', hemiI: 1.35,
      fill: '#7c86c8', fillI: 0.35, bg: '#f6b88f',
    },
    night: NIGHT,
    roof: '#d8dfdc', wall: '#8fa6ae', endWall: '#597f91', steel: '#929e99',
    notes_ko: '기존 채굴동의 긴 저층 형태·청회색 외벽·금속 지붕과 환기 설비, 건조한 지형을 반영했습니다.',
    notes_en: 'Long, low mining sheds, blue-grey cladding, metal roofs and ventilation, with dry terrain, follow official campus photos.',
  },
  // 서부 텍사스 피셔 카운티: 붉은 흙과 마른 금빛 초지. 해 질 녘은 먼지 낀 붉은 주황
  'sweetwater-1': {
    ...COMMON, background: '#dfe6e6', land: { mobileFloor: 'lit', soil: '#c3946d', field: '#c1b67b' },
    dusk: { key: '#ffab6e', keyI: 5.6, amb: '#a9a2c2', ambI: 0.85, sky: '#cdb8c4', ground: '#7d6050', hemiI: 1.35, fill: '#7f8ac6', fillI: 0.4, bg: '#f3bd92' },
    night: { ...MOONLIT, bg: '#121a2a', land: '#a3aede' },
  },
  // 같은 지역의 2번 부지: 관목이 더 많은 회녹색 초지로 1번과 구별
  'sweetwater-2': {
    ...COMMON, background: '#e0e6e2', land: { mobileFloor: 'lit', soil: '#cda981', field: '#a9ac7c' },
    dusk: { key: '#ffac70', keyI: 5.6, amb: '#a3a3c2', ambI: 0.85, sky: '#c9bac6', ground: '#766558', hemiI: 1.3, fill: '#7d87c6', fillI: 0.35, bg: '#efb48e' },
    night: { ...MOONLIT, bg: '#111b29', land: '#9db2dc' },
  },
  // 오클라호마 동남부: 습한 초지와 활엽수. 하늘은 옅은 물빛, 해 질 녘은 분홍
  kiowa: {
    ...COMMON, background: '#d9e6e6', land: { mobileFloor: 'lit', soil: '#a99a6e', field: '#8cab68' },
    dusk: { key: '#ffae7c', keyI: 5.6, amb: '#9ea8c4', ambI: 0.85, sky: '#c8b9c4', ground: '#5f6650', hemiI: 1.35, fill: '#7f8fca', fillI: 0.38, bg: '#eab99f' },
    night: { ...MOONLIT, bg: '#0f1c28', land: '#8fb6d6' },
  },
  // 프린스조지: 가문비와 사시나무가 섞인 숲, 자갈 부지. 높은 위도의 낮고 옅은 해
  'prince-george': {
    ...COMMON, background: '#dde8ea', land: { mobileFloor: 'lit', soil: '#aaa68b', field: '#8fa27a' },
    dusk: { key: '#ffb784', keyI: 5, amb: '#9fa9c6', ambI: 0.9, sky: '#c6bccb', ground: '#59624f', hemiI: 1.35, fill: '#8094cc', fillI: 0.4, bg: '#e9bfa6' },
    night: { ...NIGHT, keyI: 1.4, hemiI: 0.5, lights: { ...NIGHT.lights, pending: 0.55 }, plate: 0.5, bg: '#0f1c29', land: '#93b6d6' },
  },
  // 매켄지: 더 짙은 침엽수림과 차가운 회녹색 땅. 해 질 녘도 분홍이 도는 회색
  mackenzie: {
    ...COMMON, background: '#d7e3e8', land: { mobileFloor: 'lit', soil: '#979b84', field: '#7a9273' },
    dusk: { key: '#ffb797', keyI: 4.4, amb: '#98a9cb', ambI: 0.95, sky: '#c0bccd', ground: '#4f5c50', hemiI: 1.4, fill: '#7d98d0', fillI: 0.42, bg: '#dcbcb6' },
    night: { ...MOONLIT, bg: '#0d1b28', land: '#88b0d8' },
  },
  // 커낼플랫츠: 산 사이 마른 계곡. 노란 풀과 침엽수, 노을에 물드는 능선
  'canal-flats': {
    ...COMMON, background: '#dce7ee', land: { mobileFloor: 'lit', soil: '#b9ab84', field: '#a2ad7a' },
    dusk: { key: '#ffb070', keyI: 5.4, amb: '#a2a5c8', ambI: 0.88, sky: '#cdbcc9', ground: '#6b6650', hemiI: 1.35, fill: '#7f90cc', fillI: 0.4, bg: '#f0c098' },
    night: { ...MOONLIT, bg: '#101d2c', land: '#98b4da' },
  },
  // 아래 세 곳은 건물 기록도 통전 기록도 없음. 부지 판(ground)을 주변 흙과 가깝게 두어 다 닦인 부지처럼 보이지 않게 함
  // 번디(남호주): 주황 모래흙과 은빛 도는 낮은 관목, 맑고 건조한 하늘
  bundey: {
    ...COMMON, background: '#dbe6ec', land: { mobileFloor: 'lit', soil: '#c79f74', field: '#b4b18e' },
    dusk: { key: '#ffb98c', keyI: 4.8, amb: '#a4a8c6', ambI: 0.95, sky: '#c4bcca', ground: '#73624f', hemiI: 1.35, fill: '#8090cc', fillI: 0.42, bg: '#ebbfa4' },
    night: { ...MOONLIT, bg: '#101a2a', land: '#a4b2dc' },
  },
  // 바다호스(엑스트레마두라): 마른 금빛 목초지에 둥근 참나무가 드문드문
  badajoz: {
    ...COMMON, background: '#e2e8e6', land: { mobileFloor: 'lit', soil: '#c9a068', field: '#d0bd78' },
    dusk: { key: '#ffbb74', keyI: 5.4, amb: '#aca6bf', ambI: 0.85, sky: '#d2c0ba', ground: '#7a684a', hemiI: 1.3, fill: '#8890c2', fillI: 0.38, bg: '#f2c898' },
    night: { ...MOONLIT, bg: '#131b28', land: '#a6b4d2' },
  },
  // 레드뱅크(뉴사우스웨일스): 방목지의 옅은 녹색과 유칼립투스, 푸르스름한 먼 공기
  redbank: {
    ...COMMON, background: '#d5e2e8', land: { mobileFloor: 'lit', soil: '#b59f78', field: '#a4ad7c' },
    dusk: { key: '#ffb288', keyI: 5, amb: '#9da7c8', ambI: 0.9, sky: '#c3b9ca', ground: '#666650', hemiI: 1.35, fill: '#7e92cc', fillI: 0.42, bg: '#e0beb0' },
    night: { ...MOONLIT, bg: '#0f1c2a', land: '#96b4d6' },
  },
}
export const campusAppearance = (siteId) => CAMPUS_APPEARANCES[siteId] ?? null
