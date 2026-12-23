// 캠퍼스 제목 뒤에 까는 바탕색과 글자색 — 그 순간의 3D 배경색에서 계산
//   하늘 모드·부지·해 질 녘의 중간 색 어디서나 제목이 장면과 이어지고, 작은 글자까지 4.5 대비를 넘게 함
//   중간 밝기의 배경에는 어떤 글자색도 잘 안 읽히므로 바탕을 가까운 쪽(밝게·어둡게)으로 조금 밀어 줌
import { Color } from 'three'

const WHITE = new Color(1, 1, 1), BLACK = new Color(0, 0, 0)
export const luminance = ({ r, g, b }) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const LIGHT = 0.45, DARK = 0.045 // 바탕의 밝기: 어두운 글자에는 이보다 밝게, 밝은 글자에는 이보다 어둡게
const INK = 0.011                // 어두운 글자의 밝기 (배경과 같은 색조를 아주 어둡게)

export function captionSky(bg) {
  const l = luminance(bg), light = l > 0.2, back = bg.clone()
  if (light && l < LIGHT) back.lerp(WHITE, (LIGHT - l) / (1 - l))
  if (!light && l > DARK) back.lerp(BLACK, 1 - DARK / l)
  return { back, ink: light ? back.clone().multiplyScalar(INK / luminance(back)) : new Color('#fffcf4') }
}
