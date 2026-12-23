// 비워진 건물 자리의 흙 무늬 — 모서리가 없는 얼룩, 바퀴 자국 두 줄, 잔돌 몇 개
//   네모난 색판은 칸이나 오류처럼 보임 → 가장자리로 갈수록 둘레의 마당 색에 묻히게 함
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'

const N = 128
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const ease = (t) => t * t * (3 - 2 * t)
const clamp = (t) => Math.min(1, Math.max(0, t))
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j)
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u, low = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u
  return top * (1 - v) + low * v
}

// u·v: -1..1 (자리의 가운데가 0) → [짙은 정도 0..1, 불투명도 0..1]
export function soilAt(u, v) {
  const patch = noise(u * 2.6 + 9, v * 3.4 + 4) * .65 + noise(u * 7 + 3, v * 9 + 8) * .35
  const edge = ease(clamp((1 - Math.hypot(u, v) - patch * .3) / .6))
  const rut = Math.max(...[-.36, -.14, .2, .42].map((at) => 1 - Math.abs(u - at - .16 * Math.sin(v * 1.7 + at)) / .05))
  const track = clamp(rut) * (.45 + .55 * noise(u * 5, v * 6 + 2))
  const stone = hash(Math.floor(u * 34), Math.floor(v * 46)) > .985 ? 1 : 0
  return [clamp(patch * .5 + track * .4 + stone * .6), edge * clamp(.34 + patch * .3 + track * .16 + stone * .3)]
}

let texture = null
export function clearedSoil() {
  if (texture) return texture
  const data = new Uint8Array(N * N * 4), pale = [172, 161, 142], deep = [120, 109, 91]
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [dark, alpha] = soilAt((i + .5) / N * 2 - 1, (j + .5) / N * 2 - 1), k = (j * N + i) * 4
    for (let c = 0; c < 3; c++) data[k + c] = pale[c] + (deep[c] - pale[c]) * dark
    data[k + 3] = alpha * 255
  }
  texture = new DataTexture(data, N, N)
  Object.assign(texture, { colorSpace: SRGBColorSpace, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true })
  return texture
}
