import { BufferGeometry, Float32BufferAttribute, OctahedronGeometry } from 'three'
import { Kit, randomSource } from './mesh.js'

export const bud=new OctahedronGeometry(1)

// A blade tapers at both ends and folds over the midrib. Its 8 faces
// also give the reverse side a different highlight when seen from below.
function bladeShape(arch) {
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([
    0,0,0, .48,arch,-1, .48,arch,1, .51,arch+.069,0, .51,arch-.038,0, 1,0,0,
  ],3))
  g.setIndex([0,3,1, 0,2,3, 1,3,5, 2,5,3, 0,1,4, 0,4,2, 1,5,4, 2,4,5])
  g.computeVertexNormals()
  return g
}
export const leaf=bladeShape(.098), blade=bladeShape(.192)

export function sage(coarse = false) {
  const k = new Kit(), rand=randomSource(554)
  if (coarse) {
    k.leaf(0x607347,[0,.349,0],[.642,.403,.642])
    for (let i=0;i<9;i++) k.add(leaf, i%2 ? 0x8d9d6a : 0xa3a964,[0,.324,0],[.851,.737,.239],[0,i*2.4,.24+i*.138])
    return k.finish()
  }
  const shades = [0x64764c,0x829250,0x9ba465,0x87976a,0xb7bc76]
  for (let i=0;i<12;i++) {
    const t=i*2.4, r=.194+rand()*.288
    const x=Math.cos(t)*r, z=Math.sin(t)*r, h=.755-r*.64+rand()*.185
    k.tube(0x906f49,[0,-.054,0],[x,h,z],.043,.012,4)
    for (let j=0;j<7;j++) {
      const phase=t+j*2.272, f=.243+j*.119
      const pitch=.079+rand()*.62+f*.574
      k.add(leaf,shades[Math.floor((f*.74+rand()*.26)*shades.length)],[x*f,h*f,z*f],
        [.243+rand()*.171,.363,.123],[0,-phase,pitch])
    }
  }
  return k.finish()
}

export function grass(coarse = false) {
  const k = new Kit(), rand = randomSource(366)
  for (let i=0;i<(coarse?5:15);i++) {
    const t = i*2.4, x=Math.cos(t), z=Math.sin(t)
    const h = .556+rand()*.403
    k.add(blade,[0xa49144,0xb2a45f,0xc4b276,0x918d4f][i%4],[x*.114,-.046,z*.114],[h,h,.057],[0,-t,.37+rand()*1.12])
    if (!coarse && i%5===0) {
      const stem=h+.256
      k.tube(0xa59455,[0,0,0],[x*.27,stem,z*.27],.017,.008,3)
      for (let j=0;j<5;j++) {
        const mid=j*.038
        k.add(bud,j%2?0xd7bd80:0xc4a559,[x*(.24+mid*.257),stem-.155+mid,z*(.24+mid*.257)],
          [.043,.086,.032],[0,-t,j%2===0?-.52:.23])
      }
    }
  }
  return k.finish()
}
