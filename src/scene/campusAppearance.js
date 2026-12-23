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
}
export const campusAppearance = (siteId) => CAMPUS_APPEARANCES[siteId] ?? null
