// PART 12 inputs from the repository data, for golden tests and the bench. Node only.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Matrix4 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

export const hqFile = () => readJson('public/data/hq-city.json')

// The Horizon hall as the campus loads it: prepare() on the GLB, then the parts mergeObjects() collects.
export async function hallParts() {
  const glb = gunzipSync(readFileSync(resolve(root, 'public/models/horizon-hall.glb.gz')))
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '')
  const { prepare } = await import('../../src/scene/buildings/horizonModel.js')
  const model = prepare(gltf.scene)
  return Object.fromEntries(['always', 'closed', 'open'].map(k => [k, collectParts(model.parts[k], model.root)]))
}

// Same traversal as mergeObjects() in src/scene/mergeStatic.js, returning only the mergeable parts.
export function collectParts(objects, frame) {
  frame.updateMatrixWorld(true)
  const inv = new Matrix4().copy(frame.matrixWorld).invert()
  const parts = []
  for (const obj of objects) obj.traverse((o) => {
    if (!o.visible) return
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !o.geometry.morphAttributes?.position) {
      parts.push({ geometry: o.geometry, material: o.material, matrix: new Matrix4().multiplyMatrices(inv, o.matrixWorld), castShadow: o.castShadow, receiveShadow: o.receiveShadow })
    }
  })
  return parts
}
