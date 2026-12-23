// =============================================================
// horizonModel.js — Horizon 홀 3D 모형(GLB)을 받아 쓰기 좋게 정리
// -------------------------------------------------------------
// 내부 3D 보기(viewer/HorizonViewer): Horizon 의 홀 3동 중 1동 → loadHorizonModel
//   모양은 childress/horizon.js·racks.js, 부품 설명 글은 scripts/blender/horizon-hall.py → public/models/horizon-hall.glb.gz (meshopt GLB 를 gzip 으로 한 번 더)
// 캠퍼스 화면(HorizonHall): 랙만 가져다 씀 → makeRacks (GLB 를 받지 않음)
// 지연 로딩되는 두 화면에서만 import → GLTFLoader·meshopt 해제기와 함께 따로 떨어진 묶음이 됨 (첫 화면 예산과 무관)
// =============================================================
import { InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D } from 'three'
import { horizonParts, slots, flows, notes, statusBands } from '../childress/horizon.js'
import { horizonRack } from '../childress/racks.js'
import { readJson } from '../horizonHall.js'
import { loadPackedGlb } from './packedGlb.js'   // gzip GLB 받기·풀기·읽기 (캠퍼스 소품과 공용)
import { withYard } from '../yardLight.js'

const MODEL_URL = '/models/horizon-hall.glb.gz'
const noHit = () => null   // 마우스 판정에서 뺌
const dummy = new Object3D()

// ---------- 모형 받기 (한 번만 받음) ----------
let modelPromise = null
export function loadHorizonModel() {
  modelPromise ??= loadPackedGlb(MODEL_URL).then((gltf) => prepare(gltf.scene))
  return modelPromise
}

// 읽은 장면 → 부품 묶음 (show: always 늘 · closed 지붕을 덮었을 때 · open 걷었을 때) + 랙 틀·자리 + 흐름 선 + 홀 크기
//   GLB 에서는 부품 이름과 설명 글, 상태 띠 재질을 쓰고, 모양·자리·대수는 childress/horizon.js 가 정함
export function prepare(scene) {
  const root = scene.getObjectByName('Horizon_hall') ?? scene
  const parts = { always: [], closed: [], open: [] }
  const surfaces = horizonParts()
  const material = new MeshStandardMaterial({ vertexColors:true, roughness:.73, metalness:.08 })
  const described = ({ slots: _, flows: __, ...data }) => ({ ...data, ...notes[data.part] })
  let racks = {}
  for (const child of root.children) {
    const data = described(child.userData)
    if (data.part === 'racks') { racks = data; continue }
    const list = parts[data.show]
    if (!list) continue
    const band = data.part === 'status'
    let paint = material
    if (band) child.traverse((o) => { if (o.isMesh) paint = o.material })
    const mesh = new Mesh(band ? statusBands[data.show] : surfaces[data.part], paint)
    mesh.name = child.name
    mesh.userData = data
    list.push(mesh)
  }
  return {
    root,                                       // 부품 좌표의 기준 틀 (scripts/wasmcmp 의 합치기 비교가 씀)
    info: root.userData,                        // 근거 요약 (note_ko/en), 부지·건물 크기
    lot: readJson(root.userData.lot_m, [60, 90]),
    parts,
    racks,                                      // 랙 부품 정보 (이름·하는 일·근거)
    rackLo: [new Mesh(horizonRack(false), material)],
    rackHi: [new Mesh(horizonRack(true), material)],
    slots,
    flows,
  }
}

// 확대 창의 사본: 기하·재질은 같이 쓰고, 상태색 띠 재질만 따로 (색을 바꾸려고). 부품을 눌러 고를 수 있게 하나씩 그대로 둠
export function cloneParts(model) {
  const status = []
  const copy = (list) => list.map((part) => {
    const c = part.clone(true)
    c.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = o.receiveShadow = true
      if (o.material?.name === 'HZ_status') {
        o.material = o.material.clone()
        status.push(o.material)
      }
    })
    return c
  })
  return { always: copy(model.parts.always), closed: copy(model.parts.closed), open: copy(model.parts.open), status }
}

// 랙 자리 하나의 행렬 (위치 + 세로축 회전)
export function slotMatrix([x, y, z, rot], out = new Matrix4()) {
  dummy.position.set(x, y, z)
  dummy.rotation.set(0, rot, 0)
  dummy.scale.set(1, 1, 1)
  dummy.updateMatrix()
  return out.copy(dummy.matrix)
}

// 틀(여러 재질 조각)마다 InstancedMesh 하나 — capacity 대까지 찍을 수 있게
export function makeInstanced(templates, capacity, { pickable = false } = {}) {
  return templates.map((tpl) => {
    const inst = new InstancedMesh(tpl.geometry, tpl.material, Math.max(1, capacity))
    if (!pickable) inst.raycast = noHit
    inst.castShadow = inst.receiveShadow = true
    return inst
  })
}

// 캠퍼스용: 멀리용 틀을 모든 자리에 찍음. 밤 마당 조명을 받는 재질을 씀 (확대 창은 좌표 단위가 달라 받지 않음)
const campusRack = { geometry: horizonRack(false), material: withYard(new MeshStandardMaterial({ vertexColors: true, roughness: .73, metalness: .08 })) }
export function makeRacks(slots) {
  const meshes = makeInstanced([campusRack], slots.length)
  const m = new Matrix4()
  slots.forEach((slot, i) => {
    slotMatrix(slot, m)
    meshes.forEach((inst) => inst.setMatrixAt(i, m))
  })
  meshes.forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true
    inst.computeBoundingSphere()
  })
  return meshes
}
