// Visual references describe materials and building typology, never surveyed footprints.
// Childress official gallery was inspected on 2026-10-08; image capture dates are unknown.
export const CAMPUS_APPEARANCES = {
  childress: {
    source: 'https://iren.com/data-centers/childress',
    referenceImages: ['/media/iren/childress-main.avif', '/media/iren/childress-interior.avif'],
    background: '#edf0ed', ground: '#d6cebb', road: '#949992',
    // 밤: 달빛은 차갑고 낮게, 땅은 어둡게 두고 가동 중인 건물의 마당 조명(yard)이 먼저 보이게 함
    //   색·세기는 SkyRig 의 PAL 밤 값을 대신함. 낮·노을 값은 그대로
    night: {
      key: '#a3bcf2', keyI: 1.15, amb: '#5a6da8', ambI: 0.28, sky: '#4a6296', ground: '#141b2b', hemiI: 0.42,
      fill: '#6f86cf', fillI: 0.22, bg: '#0f1a29',
      lights: { yard: 1.6, pending: 0.42, fading: 0.24 }, lines: 0.3, plate: 0.6,
    },
    compactCranes: true, // 크레인을 작게: 높이는 아래 공사 구조물에 맞춤 (뒤의 가동 건물이 보이게)
    quietLots: true, // 빈 칸은 낮에 옅은 바닥, 밤에는 점선만
    roof: '#d8dfdc', wall: '#8fa6ae', endWall: '#597f91', steel: '#929e99',
    notes_ko: '기존 채굴동의 긴 저층 형태·청회색 외벽·금속 지붕과 환기 설비, 건조한 지형을 반영했습니다.',
    notes_en: 'Long, low mining sheds, blue-grey cladding, metal roofs and ventilation, with dry terrain, follow official campus photos.',
  },
}
export const campusAppearance = (siteId) => CAMPUS_APPEARANCES[siteId] ?? null
