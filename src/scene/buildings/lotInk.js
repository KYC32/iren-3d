// 전력 칸·계획 건물 테두리의 색 — 밑에 깔린 땅과 바닥 판의 밝기에 맞춤
//   땅은 해가 지평선 4° 아래로 내려갈 때까지 밝음 → 그때까지는 짙은 색, 그 뒤에는 옅은 색
//   두 색을 서서히 섞으면 중간에 땅과 같은 밝기를 지나며 테두리가 사라짐 → 한 번에 바꿈
import { Color } from 'three'

const DAY = new Color('#434b3d'), LOW_SUN = new Color('#0d110c'), TWILIGHT = new Color('#ffffff')
export const TURN = 0.67 // 짙은 색에서 옅은 색으로 바꾸는 밤 정도(SKY.night). 해 높이로는 약 -4°

// night·golden: 하늘 값(SKY) · dark: 한밤의 테두리 색. 어스름에는 더 밝게 시작해 한밤에 이 색이 됨
export function lotInk(out, { night, golden }, dark) {
  if (night < TURN) return out.lerpColors(DAY, LOW_SUN, Math.min(1, golden + night / TURN))
  return out.lerpColors(TWILIGHT, dark, Math.min(1, (night - TURN) / 0.3))
}
