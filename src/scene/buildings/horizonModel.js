// =============================================================
// horizonModel.js — Horizon 홀 3D 모형(GLB)을 받아 쓰기 좋게 정리
// -------------------------------------------------------------
// 확대 보기 창(viewer/HorizonViewer)은 모형 전체를, 캠퍼스 화면(HorizonHall)은 속 설비와 랙만 씀 → 모형은 한 번만 받음
// 캠퍼스 외형은 childress/horizonDesign.js, 모형의 외형과 설비는 childress/horizon.js, childress/racks.js에서 제작합니다.
// 위치·계통·부품 설명과 상태 띠의 원본 설계도: scripts/blender/horizon-hall.py → public/models/horizon-hall.glb.gz (meshopt GLB 를 gzip 으로 한 번 더)
// 지연 로딩되는 두 화면에서만 import → GLTFLoader·meshopt 해제기와 함께 따로 떨어진 묶음이 됨 (첫 화면 예산과 무관)
// =============================================================
import { Box3, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D } from 'three'
import { horizonParts } from '../childress/horizon.js'
import { horizonRack } from '../childress/racks.js'
import { readJson } from '../horizonHall.js'
import { loadPackedGlb } from './packedGlb.js'   // gzip GLB 받기·풀기·읽기 (캠퍼스 소품과 공용)
import { withYard } from '../yardLight.js'
import { mergeObjects } from '../mergeStatic.js' // 움직이지 않는 부품을 겉모습별로 합쳐 그리기 호출을 줄임

const MODEL_URL = '/models/horizon-hall.glb.gz'
const noHit = () => null   // 마우스 판정에서 뺌
const dummy = new Object3D()

// ---------- 모형 받기 (한 번만 받아 모든 화면이 같이 씀) ----------
let modelPromise = null
export function loadHorizonModel() {
  modelPromise ??= loadPackedGlb(MODEL_URL).then((gltf) => prepare(gltf.scene))
  return modelPromise
}

// 읽은 장면 → 부품 묶음 (show: always 늘 · closed 닫혔을 때 · open 속을 열었을 때) + 랙 틀·자리 + 흐름 선 + 건물 크기
export function prepare(scene) {
  scene.updateMatrixWorld(true)
  const root = scene.getObjectByName('Horizon_hall') ?? scene
  const parts = { always: [], closed: [], open: [] }
  const racks = root.getObjectByName('HZ_racks')?.userData ?? {}
  const slots = readJson(racks.slots, [])
  const surfaces = horizonParts(slots)
  const material = new MeshStandardMaterial({ vertexColors:true, roughness:.73, metalness:.08 })
  for (const child of root.children) {
    const list = parts[child.userData?.show]
    if (!list) continue
    const shape = surfaces[child.userData.part]
    // Preserve the status materials and the part cards from the original GLB.
    if (!shape) { list.push(child); continue }
    const detail = new Mesh(shape, material)
    detail.name = child.name
    detail.userData = child.userData
    detail.matrixWorld.copy(root.matrixWorld)
    list.push(detail)
  }
  const box = new Box3().setFromObject(root.getObjectByName('HZ_shell'))
  return {
    root,                                       // 부품 좌표의 기준 틀 (캠퍼스용 합친 부품을 만들 때 씀)
    info: root.userData,                        // 근거 요약 (note_ko/en), 부지·건물 크기, 랙 수
    lot: readJson(root.userData.lot_m, [60, 90]),
    parts,
    racks,                                      // 랙 부품 정보 (이름·하는 일·근거)
    rackLo: [new Mesh(horizonRack(false), material)],
    rackHi: [new Mesh(horizonRack(true), material)],
    slots,
    flows: readJson(root.getObjectByName('HZ_flows')?.userData.flows, {}),
    building: { cx: (box.min.x + box.max.x) / 2, cz: (box.min.z + box.max.z) / 2, w: box.max.x - box.min.x, d: box.max.z - box.min.z, h: box.max.y },
  }
}

// 캠퍼스에서는 밤 마당 조명을 받는 재질을 씀 (확대 창은 원래 재질 그대로 — 좌표 단위가 달라 엉뚱한 곳이 밝아짐)
const yardCopies = new WeakMap()
function yardCopy(material) {
  if (!yardCopies.has(material)) yardCopies.set(material, withYard(material.clone()))
  return yardCopies.get(material)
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

// 캠퍼스용 속 설비(전기실·CDU·천장 배관) 한 벌. 벽의 상태색 띠는 캠퍼스 외형이 따로 그린다
export function interiorParts(model) {
  model.interior ??= mergeObjects(model.parts.open.filter((o) => o.userData.part !== 'status'), model.root)
  const c = model.interior.clone(true)
  c.traverse((o) => {
    if (!o.isMesh) return
    o.raycast = noHit
    o.castShadow = o.receiveShadow = true
    o.material = yardCopy(o.material)
  })
  return c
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

// 캠퍼스용: 멀리용 틀을 모든 자리에 찍음 (slots 를 주면 그 자리에)
export function makeRacks(model, slots = model.slots) {
  const meshes = makeInstanced(model.rackLo, slots.length)
  meshes.forEach((inst) => { inst.material = yardCopy(inst.material) })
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
