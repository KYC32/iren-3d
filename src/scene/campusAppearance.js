// Visual references describe materials and building typology, never surveyed footprints.
// Childress official gallery was inspected on 2026-10-08; image capture dates are unknown.
export const CAMPUS_APPEARANCES = {
  childress: {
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
    // 밤: 달빛은 차갑고 낮게, 땅은 어둡게 두고 가동 중인 건물의 마당 조명(yard)이 먼저 보이게 함
    //   색·세기는 SkyRig 의 PAL 밤 값을 대신함
    night: {
      key: '#a3bcf2', keyI: 1.15, amb: '#5a6da8', ambI: 0.28, sky: '#4a6296', ground: '#141b2b', hemiI: 0.42,
      fill: '#6f86cf', fillI: 0.22, bg: '#0f1a29',
      lights: { yard: 1.6, pending: 0.42, fading: 0.24 }, lines: 0.3, plate: 0.6, land: '#93b0e8', // 땅은 푸르게 가라앉혀 마당의 따뜻한 불빛과 대비
    },
    compactCranes: true, // 크레인을 작게: 높이는 아래 공사 구조물에 맞춤 (뒤의 가동 건물이 보이게)
    quietLots: true, // 빈 칸은 낮에 옅은 바닥, 밤에는 점선만
    roof: '#d8dfdc', wall: '#8fa6ae', endWall: '#597f91', steel: '#929e99',
    notes_ko: '기존 채굴동의 긴 저층 형태·청회색 외벽·금속 지붕과 환기 설비, 건조한 지형을 반영했습니다.',
    notes_en: 'Long, low mining sheds, blue-grey cladding, metal roofs and ventilation, with dry terrain, follow official campus photos.',
  },
}
export const campusAppearance = (siteId) => CAMPUS_APPEARANCES[siteId] ?? null
