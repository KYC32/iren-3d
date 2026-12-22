// 해 그림자 지도 크기 (PART 10 · 10-04). 기본값은 지금과 같음: 데스크톱·녹화 2048, 터치 기기 1024.
// MOBILE_SHADOW_MAP 후보: 512(그림자 경계가 더 흐려짐) 또는 0(터치 기기에서 해 그림자 끔).
// 대표 결정 전까지 기본값을 바꾸지 않음.
export const DESKTOP_SHADOW_MAP = 2048
export const MOBILE_SHADOW_MAP = 1024

// 0 이면 그림자를 그리지 않음. 녹화는 화면 종류와 관계없이 데스크톱 값(결과가 매번 같도록)
export function shadowMapSize({ record = false, coarse = false } = {}) {
  return record || !coarse ? DESKTOP_SHADOW_MAP : MOBILE_SHADOW_MAP
}
