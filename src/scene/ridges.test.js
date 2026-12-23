import { it, expect } from 'vitest'
import { ridgePoint } from './buildings/Ridges.jsx'
import { layoutCampus } from './layoutCampus.js'
import infra from '../../public/data/infra.json'

it('커낼플랫츠 능선은 부지·도로·송전선 밖에 있고, 실제보다 압도적으로 높게 그리지 않음', () => {
  const { side, road, powerLine } = layoutCampus(infra.sites.find((s) => s.id === 'canal-flats'))
  for (let i = 0; i <= 30; i++) for (let j = 0; j <= 8; j++) {
    const [x, y, z] = ridgePoint(side, i, j)
    expect(Math.hypot(x, z)).toBeGreaterThan(side * 1.2)
    expect(z).toBeLessThan(road.z - road.depth)
    expect(Math.hypot(x - powerLine.from[0], z - powerLine.from[1])).toBeGreaterThan(5) // 첫 송전탑 둘레
    expect(y).toBeLessThan(side * .22)
  }
})
