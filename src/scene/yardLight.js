// =============================================================
// yardLight.js — 밤에 가동 중인 건물의 마당을 비추는 조명
// -------------------------------------------------------------
// 실제 조명 기구를 늘리면 모든 재질의 계산이 무거워집니다. 대신 캠퍼스를 위에서 내려다본
// "불빛 지도" 한 장을 만들고, 건물·설비·바닥 재질이 자기 자리의 불빛을 읽어 더합니다.
//   → 벽·냉각기·마당이 함께 밝아지고, 그리기 횟수는 늘지 않음
// 의미는 창문 불빛과 같음: 가동·인수 = 환하게, 시운전 = 약하게, 폐쇄중 = 아주 약하게, 공사·계획·빈 칸 = 꺼짐
// =============================================================
import { DataTexture, LinearFilter, Color } from 'three'
import { AI_LIGHT } from './nightColors.js'

const SIZE = 128        // 불빛 지도 한 변 (칸)
const SPREAD = 0.85     // 건물 칸 밖으로 번지는 거리. 옆 칸까지 1.4 라서 공사 중인 옆 건물은 거의 밝아지지 않음

// 블록 상태 → 불빛 세기 (0 = 꺼짐)
const LEVEL = { operating: 1, delivered: 1, commissioning: 0.34, decommissioning: 0.14 } // 폐쇄중 채굴동은 몇 동이 도는지 공개되지 않아 시운전보다 훨씬 약하게 (끄지는 않음)
export const yardLevel = (b) => (b.asLot || !b.buildingId ? 0 : LEVEL[b.status] ?? 0)

// 캠퍼스 좌표(x, z)의 불빛 색 [r, g, b] (0~1)
export function yardAt(x, z, blocks, tones) {
  const out = [0, 0, 0]
  for (const b of blocks) {
    const level = yardLevel(b)
    if (!level) continue
    const away = Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2)) / SPREAD
    // 마당 등 몇 개가 비추는 것처럼 완만한 얼룩을 줌 (고르게 밝으면 낮 햇빛처럼 보임)
    const uneven = 0.76 + 0.24 * Math.cos((x - b.x) * 2.1) * Math.cos((z - b.z) * 1.5)
    const k = level * uneven * Math.exp(-away * away)
    const tone = b.kind === 'miner_hall' ? tones.miner : tones.ai
    for (let i = 0; i < 3; i++) out[i] += tone[i] * k
  }
  return out.map((v) => Math.min(1, v))
}

const linear = (hex) => new Color(hex).toArray()
// 채굴동 마당은 창문(MINER_LIGHT)보다 진한 호박색: 파란 외벽·회색 바닥에 닿아도 주황으로 읽히게
export const YARD_TONES = { ai: linear(AI_LIGHT), miner: linear('#ffae50') }

const dark = new DataTexture(new Uint8Array(4), 1, 1)
dark.needsUpdate = true
// 모든 재질이 함께 읽는 값. gain 은 SkyRig 가 하늘에 맞춰 매 프레임 바꿈 (낮 = 0)
export const yard = { yardMap: { value: dark }, yardSpan: { value: 1 }, yardGain: { value: 0 } }

export function paintYard(blocks, side) {
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const at = (k) => ((k + 0.5) / SIZE - 0.5) * side
    data.set(yardAt(at(i), at(j), blocks, YARD_TONES).map((v) => v * 255), (j * SIZE + i) * 4)
  }
  const map = new DataTexture(data, SIZE, SIZE)
  map.magFilter = map.minFilter = LinearFilter
  map.needsUpdate = true
  yard.yardMap.value = map
  yard.yardSpan.value = side
  return () => { if (yard.yardMap.value === map) yard.yardMap.value = dark; map.dispose() }
}

// 재질에 "자기 자리의 불빛"을 더함. 벽은 아래쪽이 밝고, 지붕처럼 높은 면은 약하게 받음
export function yardShader(shader) {
  Object.assign(shader.uniforms, yard)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vYard;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 yardPoint = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        yardPoint = instanceMatrix * yardPoint;
      #endif
      vYard = (modelMatrix * yardPoint).xyz;`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vYard; uniform sampler2D yardMap; uniform float yardSpan, yardGain;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (yardGain > 0.) {
        float up = max(0., inverseTransformDirection(normal, viewMatrix).y);
        float reach = mix(.95 * exp(-1.1 * vYard.y), exp(-1.7 * vYard.y), up);
        totalEmissiveRadiance += diffuseColor.rgb * texture2D(yardMap, vYard.xz / yardSpan + .5).rgb * reach * yardGain;
      }`)
}
const key = () => 'yard'
export const yardProps = { onBeforeCompile: yardShader, customProgramCacheKey: key }
export const withYard = (material) => Object.assign(material, yardProps)
