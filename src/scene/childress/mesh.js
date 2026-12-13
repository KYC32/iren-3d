// Bake the small coloured pieces of a static object into one indexed mesh.
// Dimensions are full extents except for ellipsoid radii and tube end radii.
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute,
  IcosahedronGeometry, Matrix3, Matrix4, Quaternion, SphereGeometry, Vector3,
} from 'three'

const cube = new BoxGeometry()
const pebble = new IcosahedronGeometry(1, 0)
const crown = new IcosahedronGeometry(1, 1)
const oval = new SphereGeometry(1, 10, 7)
const cylinders = new Map()
const up = new Vector3(0, 1, 0)
const zero = [0, 0, 0]
const unit = [1, 1, 1]

export class Kit {
  positions = []
  normals = []
  colors = []
  indices = []

  add(geo, color, at = zero, scale = unit, rotation = zero) {
    const q = rotation.isQuaternion ? rotation : new Quaternion().setFromEuler(new Euler(...rotation))
    const transform = new Matrix4().compose(new Vector3(...at), q, new Vector3(...scale))
    const normalMatrix = new Matrix3().getNormalMatrix(transform)
    const { position, normal, color: tint } = geo.attributes
    const base = this.positions.length / 3
    const c = new Color(color)
    const v = new Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(transform)
      this.positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix)
      this.normals.push(v.x, v.y, v.z)
      if (tint) this.colors.push(tint.getX(i)*c.r, tint.getY(i)*c.g, tint.getZ(i)*c.b)
      else this.colors.push(c.r, c.g, c.b)
    }
    const index = geo.index
    for (let i = 0; i < (index?.count ?? position.count); i++) this.indices.push(base + (index ? index.getX(i) : i))
    return this
  }

  box(color, at, size, rotation) { this.add(cube, color, at, size, rotation) }
  oval(color, at, radii, rotation) { this.add(oval, color, at, radii, rotation) }
  leaf(color, at, radii, rotation, full = false) { this.add(full ? crown : pebble, color, at, radii, rotation) }

  span(geo, color, from, to, width, depth) {
    const a = new Vector3(...from), b = new Vector3(...to)
    const dir = b.clone().sub(a), len = dir.length()
    if (len < 1e-6) return
    const q = new Quaternion().setFromUnitVectors(up, dir.normalize())
    this.add(geo, color, a.lerp(b, .5).toArray(), [width, len, depth], q)
  }

  beam(color, a, b, width, depth = width) { this.span(cube, color, a, b, width, depth) }
  tube(color, a, b, r, end = r, sides = 8) {
    const ratio = Math.round(end / r * 100) / 100
    const key = sides + '/' + ratio
    if (!cylinders.has(key)) cylinders.set(key, new CylinderGeometry(ratio, 1, 1, sides))
    this.span(cylinders.get(key), color, a, b, r, r)
  }

  // Join variable elliptical sections perpendicular to local Z. A face colour
  // function lets markings follow the skin without layering extra spheres.
  skin(sections, color, n = 12) {
    const rings = sections.map(([z, y, rx, ry]) => Array.from({length:n}, (_, i) => {
      const t = i * 2 * Math.PI / n
      return new Vector3(rx * Math.cos(t), y + ry * Math.sin(t), z)
    }))
    const face = (a,b,c,d,tint) => {
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      const col = new Color(tint)
      const j = this.positions.length / 3
      for (const v of [a,b,c,d]) {
        this.positions.push(v.x,v.y,v.z)
        this.normals.push(normal.x,normal.y,normal.z)
        this.colors.push(col.r,col.g,col.b)
      }
      this.indices.push(j,j+1,j+2,j,j+2,j+3)
    }
    for (let i = 0; i < n; i++) {
      const k = (i+1)%n
      for (let j = 1; j < rings.length; j++) {
        const a = rings[j-1], b = rings[j]
        face(a[i],a[k],b[k],b[i],typeof color === 'function' ? color(j-1,i) : color)
      }
    }
  }

  finish() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
}

export function randomSource(seed) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}
