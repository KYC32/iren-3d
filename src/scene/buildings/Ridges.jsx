import { useEffect, useMemo } from 'react'
import { BufferGeometry, Color, Float32BufferAttribute } from 'three'

// 커낼플랫츠 계곡 뒤의 능선 (축약 표현). 처음 카메라가 보는 뒤쪽(-x, -z)을 부채꼴로 감쌈
//   겹 수 = 앞 능선과 뒤 능선. 기슭은 숲색, 위로 갈수록 바위색
const COLS = 30, ROWS = 8
const FOOT = new Color('#64806a'), ROCK = new Color('#93a39b')

// 부지 한 변(side) 기준으로 능선의 점 위치 [x, y, z] 를 돌려줌. i = 가로 순서, j = 앞에서 뒤
export function ridgePoint(side, i, j) {
  const u = i / COLS, v = j / ROWS
  const angle = Math.PI * (1.02 + u * .72) // 왼쪽 도로와 앞쪽은 비움
  const r = side * (1.38 + v * 1.05 + Math.sin(i * .9) * .03)
  const crest = Math.sin(Math.PI * v) ** .8 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** .45
  const peaks = .6 + .27 * Math.sin(i * .52 + j * .35) + .13 * Math.sin(i * 1.23 + 1 + j * .8)
  return [Math.cos(angle) * r, -.6 + crest * peaks * side * .2, Math.sin(angle) * r]
}

export function Ridges({ side }) {
  const geometry = useMemo(() => {
    const points = [], colors = [], index = [], color = new Color()
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
      const p = ridgePoint(side, i, j)
      points.push(...p)
      color.lerpColors(FOOT, ROCK, Math.min(1, Math.max(0, p[1] / side * 5 - .15)))
      colors.push(color.r, color.g, color.b)
      if (i < COLS && j < ROWS) { const a = j * (COLS + 1) + i, b = a + COLS + 1; index.push(a, a + 1, b, a + 1, b + 1, b) }
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(points, 3))
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geo.setIndex(index)
    geo.computeVertexNormals()
    return geo
  }, [side])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh name="ridges" geometry={geometry}><meshStandardMaterial vertexColors roughness={1} flatShading side={2} /></mesh>
}
