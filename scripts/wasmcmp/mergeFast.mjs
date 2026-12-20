// PART 12 (b)/(c): mergeParts from src/scene/mergeStatic.js split into
//   packGroups()  - grouping and plain-array input (main thread, needs Three objects)
//   mergeKernel() - pure numeric work on typed arrays (can run in a Worker or in wasm)
//   assemble()    - BufferGeometry and material output (main thread)
// The arithmetic follows Three's Vector3.applyMatrix4 / applyMatrix3 / normalize in the same order,
// so results are expected to match mergeParts bit for bit (checked by golden.test.js).
import { BufferAttribute, BufferGeometry, Color, Matrix3 } from 'three'

// Same rules as mergeStatic.js (not exported there).
function lookKey(part) {
  const m = part.material
  return [
    m.type, m.emissive?.getHexString?.() ?? '', m.emissiveIntensity ?? '', m.transparent, m.opacity, m.side,
    m.depthWrite, m.depthTest, m.flatShading, m.map?.uuid ?? '', m.vertexColors, m.toneMapped, m.wireframe,
    m.name === 'HZ_status' ? m.uuid : '',
    !!part.castShadow, !!part.receiveShadow,
  ].join('|')
}
const canPaint = (m) => m.isMeshStandardMaterial && !m.vertexColors
function paintedMaterial(base) {
  const m = base.clone()
  m.name = `${base.name || base.type}-merged`
  m.color = new Color(1, 1, 1)
  m.vertexColors = true
  m.roughness = 1
  m.metalness = 1
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute vec2 mergedRM;\nvarying vec2 vMergedRM;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvMergedRM = mergedRM;')
    shader.fragmentShader = 'varying vec2 vMergedRM;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor *= vMergedRM.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor *= vMergedRM.y;')
  }
  m.customProgramCacheKey = () => 'merged-rm'
  return m
}

// Attribute values as a plain Float32Array in item order (handles interleaved and normalized data).
function plain(attr, size) {
  const out = new Float32Array(attr.count * size)
  const get = [attr.getX, attr.getY, attr.getZ].slice(0, size)
  for (let i = 0; i < attr.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = get[k].call(attr, i)
  return out
}

const _nm = new Matrix3()
function packPart(part, paint, vertexColors) {
  const g = part.geometry
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv')
  const count = pos.count
  const index = new Uint32Array(g.index ? g.index.count : count)
  for (let i = 0; i < index.length; i++) index[i] = g.index ? g.index.getX(i) : i
  _nm.getNormalMatrix(part.matrix)
  const m = part.material
  return {
    count, position: plain(pos, 3), normal: nor ? plain(nor, 3) : null, uv: uv ? plain(uv, 2) : null, index,
    matrix: Float64Array.from(part.matrix.elements), normalMatrix: Float64Array.from(_nm.elements),
    flip: part.matrix.determinant() < 0,
    color: vertexColors ? plain(g.attributes.color, 3) : null,
    paint: paint ? Float64Array.of(m.color.r, m.color.g, m.color.b, m.roughness, m.metalness) : null,
  }
}

// Same grouping as mergeParts. Each group: { list, paint, input } where input is plain arrays only.
export function packGroups(parts) {
  const groups = new Map()
  for (const part of parts) {
    const key = lookKey(part)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(part)
  }
  const out = []
  const add = (list, paint) => {
    const vertexColors = !!list[0].material.vertexColors && list.every(p => p.geometry.attributes.color?.itemSize === 3)
    out.push({ list, paint, input: { paint, vertexColors, parts: list.map(p => packPart(p, paint, vertexColors)) } })
  }
  for (const list of groups.values()) {
    const shared = list.every((p) => p.material === list[0].material)
    const paint = !shared && canPaint(list[0].material)
    if (!shared && !paint) {
      const byMat = new Map()
      for (const p of list) { if (!byMat.has(p.material)) byMat.set(p.material, []); byMat.get(p.material).push(p) }
      for (const sub of byMat.values()) add(sub, false)
      continue
    }
    add(list, paint)
  }
  return out
}

// Pure numeric merge of one group. No Three, no allocation per vertex.
export function mergeKernel({ paint, vertexColors, parts }) {
  let total = 0, indices = 0
  for (const p of parts) { total += p.count; indices += p.index.length }
  const withUv = parts.every(p => p.uv), withNormal = parts.every(p => p.normal)
  const position = new Float32Array(total * 3), normal = new Float32Array(total * 3)
  const uv = withUv ? new Float32Array(total * 2) : null
  const color = paint || vertexColors ? new Float32Array(total * 3) : null
  const rm = paint ? new Float32Array(total * 2) : null
  const index = total > 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
  let base = 0, at = 0
  for (const p of parts) {
    const e = p.matrix, n = p.normalMatrix
    for (let i = 0; i < p.count; i++) {
      const x = p.position[i * 3], y = p.position[i * 3 + 1], z = p.position[i * 3 + 2]
      const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15])
      const o = (base + i) * 3
      position[o] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w
      position[o + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w
      position[o + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w
      if (p.normal) {
        const a = p.normal[i * 3], b = p.normal[i * 3 + 1], c = p.normal[i * 3 + 2]
        let nx = n[0] * a + n[3] * b + n[6] * c, ny = n[1] * a + n[4] * b + n[7] * c, nz = n[2] * a + n[5] * b + n[8] * c
        const s = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1)
        nx *= s; ny *= s; nz *= s
        normal[o] = nx; normal[o + 1] = ny; normal[o + 2] = nz
      }
      if (uv) { uv[(base + i) * 2] = p.uv[i * 2]; uv[(base + i) * 2 + 1] = p.uv[i * 2 + 1] }
      if (p.color) { color[o] = p.color[i * 3]; color[o + 1] = p.color[i * 3 + 1]; color[o + 2] = p.color[i * 3 + 2] }
      if (p.paint) {
        color[o] = p.paint[0]; color[o + 1] = p.paint[1]; color[o + 2] = p.paint[2]
        rm[(base + i) * 2] = p.paint[3]; rm[(base + i) * 2 + 1] = p.paint[4]
      }
    }
    for (let i = 0; i < p.index.length; i += 3) {
      const a = p.index[i], b = p.flip ? p.index[i + 2] : p.index[i + 1], c = p.flip ? p.index[i + 1] : p.index[i + 2]
      index[at++] = base + a; index[at++] = base + b; index[at++] = base + c
    }
    base += p.count
  }
  return { position, normal, uv, color, rm, index, withNormal }
}

// BufferGeometry and material for one group, same shape as mergeParts' result items.
export function assemble({ list, paint }, out) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(out.position, 3))
  geometry.setAttribute('normal', new BufferAttribute(out.normal, 3))
  if (out.uv) geometry.setAttribute('uv', new BufferAttribute(out.uv, 2))
  if (out.color) geometry.setAttribute('color', new BufferAttribute(out.color, 3))
  if (out.rm) geometry.setAttribute('mergedRM', new BufferAttribute(out.rm, 2))
  geometry.setIndex(new BufferAttribute(out.index, 1))
  if (!out.withNormal) geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return { geometry, material: paint ? paintedMaterial(list[0].material) : list[0].material, ownMaterial: paint, castShadow: !!list[0].castShadow, receiveShadow: !!list[0].receiveShadow }
}

export function mergePartsFast(parts) {
  return packGroups(parts).map(g => assemble(g, mergeKernel(g.input)))
}
