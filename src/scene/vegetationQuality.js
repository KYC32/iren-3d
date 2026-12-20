// 터치 기기의 캠퍼스 주변 식생 수 (PART 10 · 10-05). 기본값 1 = 지금과 같음(모두 그림).
// 후보 0.5 는 나무·관목·풀의 절반만 그림. 대표 결정 전까지 기본값을 바꾸지 않음.
export const MOBILE_VEGETATION = 1

// keep 비율만큼 남김. 같은 입력에는 늘 같은 식물이 같은 자리에 남음(순서 번호로 고름).
// keep >= 1 이면 원래 배열을 그대로 돌려줌.
export function thinPlants(plants, keep = 1) {
  if (keep >= 1) return plants
  if (keep <= 0) return []
  // 황금비 수열: 순서 번호마다 0-1 사이로 고르게 흩어진 값. 앞쪽 keep 비율만 남김
  return plants.filter((_, i) => ((i + 1) * 0.6180339887498949) % 1 < keep)
}

export function vegetationKeep(coarse) {
  return coarse ? MOBILE_VEGETATION : 1
}
