import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, OctahedronGeometry, Quaternion, Vector3, Euler } from 'three'
import { Kit, randomSource } from './mesh.js'

// The crown has a lighter upper surface and a darker underside. A repeatable
// deformation at each vertex keeps adjacent triangles joined at every scale.
function foliage(seed) {
  const g = new IcosahedronGeometry(1,1)
  const {position:p,normal:n} = g.attributes
  const tint=[], smooth=n.clone()
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const amount=Math.sin(18*x-11*y+7*z+seed)
    const r=1+.209*amount
    p.setXYZ(i,x*r,y*(1-.20*amount)+.12*x,z*r)
    const value=.87+.42*y+.12*amount
    tint.push(value,value,value*.92)
  }
  g.computeVertexNormals()
  const v=new Vector3(), w=new Vector3()
  for (let i=0;i<n.count;i++){
    v.fromBufferAttribute(n,i).lerp(w.fromBufferAttribute(smooth,i),.53).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
  }
  g.setAttribute('color',new Float32BufferAttribute(tint,3))
  return g
}
const leaves=[foliage(14),foliage(32),foliage(61)]
const bud=new OctahedronGeometry(1)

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
const leaf=bladeShape(.098), blade=bladeShape(.192)

// The trees share their footprint with the original pasture. Low, open forks
// let the ground show through the canopy from a grazing camera angle.
export function mesquite(variant = 0, coarse = false) {
  const k = new Kit(), rand = randomSource(629 + variant * 103)
  const spray = randomSource(681 + variant * 102)
  const bark = 0x664c35, wood = 0x836145
  const tones = [
    [0x4f6241,0x718345,0x8f9b55,0xa5ab60],
    [0x586342,0x7a8244,0x989f56,0xb7b76b],
    [0x465e41,0x627a48,0x7d904e,0x9baa64],
  ][variant]
  k.tube(bark,[0,-.12,0],[-.07,.41,.04],.142,.105,7)
  for (let i=0; i<5; i++) {
    const t = i*1.257 + rand()*.48
    const x = Math.cos(t), z = Math.sin(t), h = 1.19 + rand()*.544
    const fork = [x*.42,h*.57,z*.4]
    const tip = [x*(.82+rand()*.27),h,z*.88]
    k.tube(bark,[-.07,.37,.04],fork,.092,.061,6)
    k.tube(wood,fork,tip,.065,.022,6)
    k.tube(bark,[0,.14,0],[x*.352,-.069,z*.32],.067,.021,5)
    const split = [tip[0]-.43*z,h+.22,tip[2]+x*.38]
    k.tube(wood,fork,split,.048,.013,5)
    k.tube(wood,fork,[x*.31,1.79,z*.3],.052,.017,5)
    const turn = [rand()*.19,t,rand()*.18]
    const top=[x*.368,1.804+rand()*.342,z*.399]
    if (coarse) {
      k.leaf(tones[1],tip,[.69,.305,.561],turn)
      k.leaf(tones[2],split,[.498,.287,.52],turn)
      k.leaf(tones[2],top,[.696,.321,.55],turn)
      continue
    }
    k.add(leaves[i%3],tones[1],tip,[.59,.219,.468],turn)
    k.add(leaves[(i+1)%3],tones[2],split,[.423,.218,.436],turn)
    k.add(leaves[(i+2)%3],tones[2],top,[.58,.259,.46],turn)
    const stub=[tip[0]-.29*x+.328*z,h-.197,tip[2]-.29*z-.328*x]
    k.tube(wood,fork,stub,.035,.014,5)
    k.add(leaves[i%3],tones[0],stub,[.329,.161,.274],turn)
    // Separated sprays break up the silhouette at the edge of the canopy.
    for (const [j,center] of [tip,split,top].entries()) {
      for (let a=0;a<6;a++) {
        const angle=spray()*6.283
        const radius=.117+spray()*.163
        const at=[center[0]+radius*Math.cos(angle),center[1]+.088,center[2]+radius*Math.sin(angle)]
        k.add(leaf,tones[j===0?2:3],at,[.218+spray()*.15,.32,.112],[0,-angle,spray()*.433-.21])
      }
    }
  }
  return k.finish()
}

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

export function pear(coarse = false) {
  const k = new Kit()
  // Connected flat pads with changing growth direction, red pears on the tips.
  const pad = (x,y,z,size,turn,tilt,c,fruit) => {
    k.leaf(c,[x,y,z],[.3*size,.48*size,.107*size],[0,turn,tilt],!coarse)
    if (coarse) return
    const q = new Quaternion().setFromEuler(new Euler(0,turn,tilt))
    for (const s of [-1,1]) for (let j=0;j<7;j++) {
      const px=j===0 ? 0 : .151*Math.cos(j*Math.PI/3)
      const py=j===0 ? 0 : .283*Math.sin(j*Math.PI/3)
      const pz=(j===0 ? .104 : .087)*s
      const p = new Vector3(px,py,pz).multiplyScalar(size).applyQuaternion(q).add(new Vector3(x,y,z))
      k.add(bud,0xc3c781,p.toArray(),[.021*size,.024*size,.017*size],q)
    }
    if (!fruit) return
    for (const side of [-1,1]) {
      const a = tilt + side*.24
      k.leaf(side<0 ? 0xdd873c : 0xac4535,
        [x-Math.cos(turn)*Math.sin(a)*size*.48,y+Math.cos(a)*size*.48,z+Math.sin(turn)*Math.sin(a)*size*.48],
        [.066,.095,.065],[0,turn,a])
    }
  }
  pad(0,.36,0,1,0,-.11,0x4b7146)
  pad(-.32,.82,0,1.05,.13,.78,0x65854b)
  pad(.33,.94,.03,1.07,-.22,-.54,0x749450)
  pad(-.69,1.35,.14,.89,.7,.36,0x899e53,true)
  pad(-.29,1.42,-.09,.73,-.2,-.32,0x91a35c)
  pad(.62,1.51,.07,.88,.04,-.35,0x96a85d,true)
  pad(.03,.69,.34,.79,1.38,.97,0x6d914e)
  pad(-.03,1.09,.54,.52,1.42,-.18,0x95ac60,true)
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
