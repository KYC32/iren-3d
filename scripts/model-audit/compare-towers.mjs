// CPU-only experiment. Supply the frozen public/data/infra.json after build.
// Frustum counts below are estimates for these cameras, not measured GPU draws.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Frustum, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera } from 'three'
import { toMonth } from '../../src/data/timeline.js'
import { viewInfra } from '../../src/data/view.js'
import { campusLandscape } from '../../src/scene/campusLandscape.js'
import { groundY, withRealTerrain } from '../../src/scene/campusTerrain.js'
import { tower } from '../../src/scene/childress/electric.js'
import { campusStateAt, layoutCampus } from '../../src/scene/layoutCampus.js'
import { mergeParts, partOf } from '../../src/scene/mergeStatic.js'
import { transmissionPath } from '../../src/scene/powerFlow.js'

const json = path => JSON.parse(readFileSync(path, 'utf8'))
const month = toMonth('2026-12')
const data = viewInfra(json(process.argv[2] ?? 'public/data/infra.json'), month)
const site = data.sites.find(s => s.id === 'childress')._raw
const layout = layoutCampus(site)
const { powerLine } = campusStateAt(layout, site, month)
assert.ok(powerLine.flowActive, 'Transparent pending lines are excluded')
const grid = json('src/scene/terrain/childress.json')
const { relief } = withRealTerrain('childress', campusLandscape('childress'), grid)
const { towers } = transmissionPath(powerLine.from, powerLine.to, (x, z) => groundY(x, z, layout.side, relief))
const positions = towers.map(([x, z, y]) => [x, y, z])
const shape = tower()
const material = new MeshStandardMaterial({ vertexColors: true, roughness: .79 })
const flags = { castShadow: true, receiveShadow: true, raycast: () => null }
const methods = {
  separate: () => positions.map(p => {
    const mesh = new Mesh(shape, material)
    mesh.position.set(...p)
    return Object.assign(mesh, flags)
  }),
  instanced: () => {
    const mesh = new InstancedMesh(shape, material, positions.length)
    const matrix = new Matrix4()
    positions.forEach((p, i) => mesh.setMatrixAt(i, matrix.makeTranslation(...p)))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    return [Object.assign(mesh, flags)]
  },
  merged: () => mergeParts(positions.map(position => partOf(shape, material, { position, ...flags })))
    .map(m => Object.assign(new Mesh(m.geometry, m.material), {
      castShadow: m.castShadow, receiveShadow: m.receiveShadow, raycast: flags.raycast,
    })),
}
function assemble(method) {
  const meshes = methods[method]()
  for (const mesh of meshes) mesh.updateMatrixWorld()
  return meshes
}

const names = Object.keys(methods)
const variants = Object.fromEntries(names.map(key => [key, assemble(key)]))
const bounds = meshes => meshes.reduce((box, mesh) => box.expandByObject(mesh), new Box3())
const reference = bounds(variants.separate)
for (const meshes of Object.values(variants)) {
  const box = bounds(meshes)
  for (const corner of ['min', 'max']) assert.ok(box[corner].distanceTo(reference[corner]) < 1e-5)
  for (const mesh of meshes) {
    assert.equal(mesh.material, material)
    assert.ok(mesh.castShadow && mesh.receiveShadow)
    assert.equal(mesh.raycast(), null)
  }
}
const [instance] = variants.instanced
const [merged] = variants.merged
const colors = shape.attributes.color.array
assert.equal(instance.geometry, shape)
assert.equal(merged.geometry.index.count, shape.index.count * positions.length)
positions.forEach((p, i) => {
  const matrix = new Matrix4()
  instance.getMatrixAt(i, matrix)
  const expected = variants.separate[i].matrixWorld.elements.map(Math.fround)
  assert.deepEqual(matrix.elements, expected)
  const start = colors.length * i
  assert.deepEqual(merged.geometry.attributes.color.array.subarray(start, start + colors.length), colors)
})

// The visible towers share a material. The invisible tap boxes and animated
// conductors stay outside all three variants. Include one tight crop.
const [x, y, z] = positions[0]
const side = layout.side, span = side * 1.15
const lenses = {
  full: [new PerspectiveCamera(30, 390 / 844, .5, 3000), [side * 3, side * 4, side * 3], [0, 0, 0]],
  first: [new PerspectiveCamera(30, 390 / 844, .5, 3000), [x, y + 2, z + 9], [x, y + 2, z]],
  shadow: [new OrthographicCamera(-span, span, span, -span, 1, side * 4), [side * .7, side * 1.4, side * .85], [0, 0, 0]],
}
const estimates = {}
for (const [key, [camera, position, target]] of Object.entries(lenses)) {
  camera.position.set(...position)
  camera.lookAt(...target)
  camera.updateMatrixWorld()
  const f = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  estimates[key] = {}
  for (const [name, meshes] of Object.entries(variants)) {
    const visible = meshes.filter(m => f.intersectsObject(m))
    const triangles = visible.reduce((n, m) => n + m.geometry.index.count / 3 * (m.isInstancedMesh ? m.count : 1), 0)
    estimates[key][name] = { calls: visible.length, triangles }
  }
}

const trials = []
for (let i = 0; i < 12; i++) {
  const trial = {}
  for (let j = 0; j < names.length; j++) {
    const name = names[(i + j) % names.length]
    const t = performance.now()
    const meshes = assemble(name)
    trial[name] = performance.now() - t
    for (const m of meshes) {
      if (m.geometry !== shape) m.geometry.dispose()
      if (m.isInstancedMesh) m.dispose()
    }
  }
  trials.push(trial)
}
console.log(JSON.stringify({ positions, estimates, trials }))
