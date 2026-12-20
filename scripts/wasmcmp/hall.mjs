// PART 12: the Horizon hall parts as the campus merges them, from GLB bytes. Browser and Node.
import { Matrix4 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { prepare } from '../../src/scene/buildings/horizonModel.js'

export async function hallPartsFromGlb(arrayBuffer) {
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.parseAsync(arrayBuffer, '')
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
