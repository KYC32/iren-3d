// 터치 기기의 지도 캔버스 배율 상한 (PART 10 · 10-09). 3D 화면과는 관계없음.
// 기본값 null = 상한 없음(지금과 같음: maplibre 가 기기 배율 devicePixelRatio 를 그대로 씀).
// 후보 2: 배율 3 인 휴대폰에서 지도 픽셀 수가 약 56% 줄지만 글자·선이 덜 선명해질 수 있음. 대표 결정 전까지 바꾸지 않음.
export const MOBILE_MAP_DPR_CAP = null

// maplibre Map 생성 옵션에 더할 값. 상한이 없거나 적용되지 않으면 빈 객체(옵션을 넘기지 않음)
export function mapPixelRatioOption({ coarse = false, device = globalThis.devicePixelRatio ?? 1, cap = MOBILE_MAP_DPR_CAP } = {}) {
  if (cap == null || !coarse || device <= cap) return {}
  return { pixelRatio: cap }
}
