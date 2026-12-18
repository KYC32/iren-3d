// Run from the candidate root with a separate, read-only checkout of the baseline.
// Both implementations receive the same prepared GLB objects and materials.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { styleOf } from '../../src/data/statusStyle.js'
import { cloneParts, prepare } from '../../src/scene/buildings/horizonModel.js'
import { mergeObjects } from '../../src/scene/mergeStatic.js'

const root = process.argv[2]
if (!root || resolve(root) === process.cwd()) throw Error('Supply a separate baseline checkout')
const sourcePath = 'src/scene/mergeStatic.js'
const baselinePath = resolve(root, sourcePath)
assert.ok(!readFileSync(sourcePath).equals(readFileSync(baselinePath)), 'Apply a candidate patch to the disposable copy first')
const before = await import(pathToFileURL(baselinePath))
const file = 'public/models/horizon-hall.glb.gz'
const packed = readFileSync(file)
assert.ok(packed.equals(readFileSync(resolve(root, file))), 'GLB input changed')
const data = gunzipSync(packed)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
const model = prepare(scene)
const { parts, root: frame } = model
const groups = ['always', 'closed', 'open']

function assemble(merge) {
  return groups.map(key => merge(parts[key], frame))
}

function fingerprint(group) {
  const hash = createHash('sha256')
  const add = value => hash.update(JSON.stringify(value))
  let meshes = 0, triangles = 0
  group.traverse(obj => {
    if (!obj.isMesh) return
    meshes++
    const { geometry: g, material: m } = obj
    assert.ok(g.index, 'Expected indexed static geometry')
    triangles += g.index.count / 3
    g.computeBoundingBox()
    add([obj.castShadow, obj.receiveShadow, g.boundingBox, g.boundingSphere, obj.matrix.elements,
      m.type, m.name, m.color, m.emissive, m.roughness, m.metalness, m.side, m.opacity,
      m.transparent, m.depthWrite, m.vertexColors, m.flatShading, m.customProgramCacheKey()])
    for (const [name, attr] of Object.entries({ ...g.attributes, index: g.index })) {
      add([name, attr.array.constructor.name, attr.itemSize, attr.count, attr.normalized])
      hash.update(attr.array)
    }
  })
  return { meshes, triangles, sha256: hash.digest('hex') }
}

function inspect(merge) {
  const merged = Object.fromEntries(groups.map(key => [key, [merge(parts[key], frame)]]))
  const source = { ...model, merged }
  const a = cloneParts(source), b = cloneParts(source)
  assert.ok(a.status.length && a.status.length === b.status.length)
  for (const m of a.status) m.color.set(styleOf('operating').color)
  for (const m of b.status) m.color.set(styleOf('commissioning').color)
  for (const [i, m] of a.status.entries()) {
    assert.notEqual(m, b.status[i])
    assert.equal('#' + m.color.getHexString(), styleOf('operating').color)
    assert.equal('#' + b.status[i].color.getHexString(), styleOf('commissioning').color)
  }
  const viewer = cloneParts(source, { pickable: true })
  const ids = list => list.map(obj => obj.userData.part).filter(Boolean)
  const selection = {}
  const geometry = {}
  for (const key of groups) {
    selection[key] = ids(viewer[key])
    assert.deepEqual(selection[key], ids(parts[key]))
    geometry[key] = fingerprint(merged[key][0])
    assert.ok(geometry[key].meshes)
    const meshes = group => group.children.filter(o => o.isMesh)
    const shared = meshes(b[key][0])
    for (const [i, mesh] of meshes(a[key][0]).entries()) {
      assert.equal(mesh.geometry, shared[i].geometry)
      assert.ok(mesh.castShadow && mesh.receiveShadow)
    }
  }
  assert.ok(Object.values(selection).flat().length)
  return { geometry, selection, statusMaterials: a.status.length }
}

const baseline = inspect(before.mergeObjects)
const candidate = inspect(mergeObjects)
assert.deepEqual(candidate, baseline)
const trials = []
for (let i = 0; i < 12; i++) {
  const row = {}
  for (const key of i % 2 ? ['after', 'before'] : ['before', 'after']) {
    const merge = key === 'before' ? before.mergeObjects : mergeObjects
    const t = performance.now()
    const merged = assemble(merge)
    row[key] = performance.now() - t
    for (const group of merged) group.traverse(obj => obj.geometry?.dispose())
  }
  trials.push(row)
}
console.log(JSON.stringify({ node: process.version, ...candidate, trials }))
