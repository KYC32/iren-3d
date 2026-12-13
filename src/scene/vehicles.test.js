import { describe, expect, it } from 'vitest'
import { Triangle } from 'three'
import { PROP_SIZE } from './campusProps.js'
import { deliveryLights, vehicleGeometry } from './vehicles.js'

const vehicles = ['sedan','suv','hatchback','pickup','van','delivery']

describe('차량 모형', () => {
  it.each(vehicles)('%s의 바퀴가 지면에 닿고 차체와 거울이 배치 범위 안에 있다', kind => {
    const model = vehicleGeometry(kind)
    const { min, max } = model.boundingBox
    const limit = kind === 'delivery' ? { w:1, l:3 } : PROP_SIZE[kind]
    expect(min.y).toBeCloseTo(0)
    expect(Math.max(-min.x,max.x)).toBeLessThanOrEqual(limit.w/2)
    expect(Math.max(-min.z,max.z)).toBeLessThanOrEqual(limit.l/2)
    expect(max.x).toBeCloseTo(-min.x)
    const wheels = new Set()
    const vertices = model.attributes.position
    for (let i=0; i<vertices.count; i++) {
      if (vertices.getY(i) === 0) wheels.add(Math.sign(vertices.getX(i)) + ':' + vertices.getZ(i))
    }
    expect(wheels.size).toBe(kind === 'delivery' ? 6 : 4)
  })

  it.each(vehicles)('%s의 모든 면에 색과 유효한 삼각형이 있고 같은 차종은 모형을 재사용한다', kind => {
    const g = vehicleGeometry(kind)
    expect(vehicleGeometry(kind)).toBe(g)
    const { position, normal, color } = g.attributes
    expect(color.count).toBe(position.count)
    expect([position, normal, color].every(attr => attr.array.every(Number.isFinite))).toBe(true)
    const tri = new Triangle()
    let minArea = Infinity
    for (let i=0; i<g.index.count; i+=3) {
      tri.a.fromBufferAttribute(position,g.index.getX(i))
      tri.b.fromBufferAttribute(position,g.index.getX(i+1))
      tri.c.fromBufferAttribute(position,g.index.getX(i+2))
      minArea = Math.min(minArea,tri.getArea())
    }
    expect(minArea).toBeGreaterThan(0)
  })

  it('트럭 전조등은 진행 방향 맨 앞에 좌우 대칭으로 놓인다', () => {
    const { max } = vehicleGeometry('delivery').boundingBox
    const [left,right] = deliveryLights
    expect(left).toEqual([-right[0],right[1],right[2]])
    expect(left[2]).toBeGreaterThan(max.z)
    expect(left[2]-max.z).toBeLessThan(.01)
    expect(left[1]).toBeGreaterThan(0)
  })
})
