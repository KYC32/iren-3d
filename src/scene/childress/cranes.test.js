import { describe, it, expect } from 'vitest'
import { Raycaster, Mesh, Vector3, MeshBasicMaterial, DoubleSide } from 'three'
import { readFileSync } from 'node:fs'
import { works } from './construction.js'
import { design } from './horizonDesign.js'
import { cranePose, compactMast, hookBottom, craneMast, craneJib, mastHeight, CRANE_SCALE } from './equipment.js'
import { layoutCampus, campusStateAt } from '../layoutCampus.js'

const PHASES = ['footings', 'frame', 'closed', 'electrical', 'cooling', 'delivery']
const solid = new MeshBasicMaterial({ side: DoubleSide })
// 크레인은 공사 칸의 오른쪽 뒤 모서리 바깥에 섬 (layoutCampus 의 cranes)
const base = { x: 2 + 0.6, z: -3 + 0.6 }
const DOWN = new Vector3(0, -1, 0)

function clearance(h, phase, seed) {
  const site = new Mesh(h === 'Horizon' ? design.works(phase) : works(h, phase), solid)
  site.geometry.computeBoundingBox()
  site.updateMatrixWorld()
  const mast = compactMast(site.geometry.boundingBox.max.y)
  const ray = new Raycaster()
  let least = Infinity, floor = Infinity
  // 가장 느린 움직임의 한 주기(2π / 0.11 ≈ 57초)를 여러 번 도는 동안 0.5초마다 확인
  for (let t = 0; t < 300; t += 0.5) {
    const { yaw, reach, drop } = cranePose(t, seed, true)
    const bottom = hookBottom(mast, drop), r = reach * CRANE_SCALE
    ray.set(new Vector3(base.x + Math.cos(yaw) * r, mast, base.z - Math.sin(yaw) * r), DOWN)
    const hit = ray.intersectObject(site)[0]
    least = Math.min(least, bottom - (hit?.point.y ?? 0))
    floor = Math.min(floor, bottom)
  }
  return { least, floor, mast }
}

describe('작은 크레인', () => {
  for (const h of [1.9, 2.4, 'Horizon']) for (const phase of PHASES) {
    it(`${phase} (높이 ${h}): 움직이는 동안 고리가 지붕·골조·바닥에 닿지 않고, 전보다 낮음`, () => {
      for (const seed of [0, 3, 6]) {
        const { least, floor, mast } = clearance(h, phase, seed)
        expect(least).toBeGreaterThan(0.15)
        expect(floor).toBeGreaterThan(0.3)
        expect(mast).toBeLessThan(mastHeight * 0.8)
      }
    })
  }
  it('균형추가 옆 칸 건물에 닿지 않음 (칸 사이 1.4, 크레인은 그 안쪽 0.6)', () => {
    const jib = craneJib()
    jib.computeBoundingBox()
    const tail = -jib.boundingBox.min.x * CRANE_SCALE, half = 0.283 * CRANE_SCALE // 균형추 폭의 절반
    for (let t = 0; t < 300; t += 0.5) {
      const { yaw } = cranePose(t, 1, true)
      expect(Math.abs(Math.cos(yaw)) * tail + Math.abs(Math.sin(yaw)) * half).toBeLessThan(1.4 - 0.6 + 0.03) // 건물 벽은 칸보다 0.03 안쪽
    }
  })
  it('기본 크레인의 모양은 그대로', () => {
    const g = craneMast()
    g.computeBoundingBox()
    expect(g.boundingBox.max.y).toBeCloseTo(mastHeight, 1)
    expect(cranePose(0, 0)).toEqual(cranePose(0, 0, false))
  })
  it('차일드레스의 크레인 수는 어느 달이든 공사 중 건물 수와 같음', () => {
    const site = JSON.parse(readFileSync('data/companies/iren.json', 'utf8')).sites.find((s) => s.id === 'childress')
    const L = layoutCampus(site)
    for (let m = 2024 * 12; m < 2029 * 12; m++) {
      const S = campusStateAt(L, site, m)
      const active = new Set(S.blocks.filter((b) => b.status === 'under_construction' && !b.asLot).map((b) => b.buildingId))
      expect(S.cranes.map((c) => c.buildingId).sort()).toEqual([...active].sort())
    }
  })
})
