import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { Euler, Matrix4, PerspectiveCamera, Quaternion, Triangle, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { prepare, cloneParts, interiorParts, makeRacks } from '../buildings/horizonModel.js'
import { design } from './horizonDesign.js'
import { horizonCamera, sections } from '../viewer/horizonCamera.js'

const buffer=gunzipSync(readFileSync(new URL('../../../public/models/horizon-hall.glb.gz',import.meta.url)))
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'')
const model=prepare(gltf.scene)

describe('Horizon 3D 데이터 연결',()=>{
  it('원본 GLB의 설비 정보, 선택 식별자와 흐름 경로를 유지한다',()=>{
    const detail=cloneParts(model)
    expect(detail.status).toHaveLength(2)
    expect(Object.keys(model.flows)).toEqual(['power','supply','return'])
    expect(model.building).toMatchObject({w:56,d:24,cx:0,cz:-32})
    for(const mode of ['open','closed','always']) {
      const originals=model.root.children.filter(o=>o.userData.show===mode)
      expect(detail[mode].map(o=>o.userData)).toEqual(originals.map(o=>o.userData))
      for(const obj of detail[mode]){
        if (obj.userData.part==='racks'||obj.userData.part==='status') continue
        const {position,normal,color}=obj.geometry.attributes
        expect([position,normal,color].every(a=>a.array.every(Number.isFinite))).toBe(true)
        expect(color.count).toBe(position.count)
      }
    }
  })

  it('캠퍼스용 속 설비는 상태 띠를 빼고 원본 색 그대로 합친다',()=>{
    const parts=model.parts.open.filter(p=>p.userData.part!=='status'&&p.geometry)
    const colors=[]
    interiorParts(model).traverse(o=>{
      if(!o.isMesh) return
      expect(o.material.name).not.toBe('HZ_status')
      colors.push(o.geometry.attributes.color)
    })
    expect(colors).toHaveLength(1)
    expect(colors[0].count).toBe(parts.reduce((sum,p)=>sum+p.geometry.attributes.color.count,0))
    let offset=0
    for(const {geometry:{attributes:{color:c}}} of parts) {
      for(const get of ['getX','getY','getZ']) expect(colors[0][get](offset)).toBe(c[get](0))
      offset+=c.count
    }
  })

  it('상태색 변경은 해당 홀에 한정된다',()=>{
    const a=cloneParts(model), b=cloneParts(model)
    a.status[0].color.set(0x123456)
    expect(b.status[0].color.getHex()).not.toBe(0x123456)
  })

  it('348개 랙 인스턴스가 원본 위치에 놓이며 근접용이 더 세밀하다',()=>{
    expect(model.slots).toHaveLength(348)
    const [racks]=makeRacks(model)
    expect(racks.count).toBe(model.slots.length)
    const m=new Matrix4(), v=new Vector3()
    for(const [i,[x,y,z]] of model.slots.entries()) {
      racks.getMatrixAt(i,m)
      v.setFromMatrixPosition(m)
      expect(v.distanceTo(new Vector3(x,y,z))).toBeLessThan(.00001)
    }
    expect(model.rackHi[0].geometry.index.count).toBeGreaterThan(model.rackLo[0].geometry.index.count)
  })
})

describe('캠퍼스 외형',()=>{
  const {yard,closed,open,windows,strip,stripOpen,works,interior,flows,top}=design
  const phases=['footings','frame','closed','electrical','cooling','delivery']
  const shapes={yard,closed,open,windows,strip,stripOpen,...Object.fromEntries(phases.map(p=>[p,works(p)]))}
  it.each(Object.entries(shapes))('%s: 삼각형이 유효하고 옆 칸과 도로 쪽으로 넘어가지 않는다',(_,g)=>{
    const {position,normal,color}=g.attributes, {min,max}=g.boundingBox
    expect([position,normal,color].every(a=>a.count===position.count&&a.array.every(Number.isFinite))).toBe(true)
    const tri=new Triangle()
    let least=Infinity
    for(let i=0;i<g.index.count;i+=3){
      tri.setFromAttributeAndIndices(position,...[0,1,2].map(j=>g.index.getX(i+j)))
      least=Math.min(least,tri.getArea())
    }
    expect(least).toBeGreaterThan(0)
    expect(Math.max(-min.x,max.x)).toBeLessThan(2.2)
    expect(Math.max(-min.z,max.z)).toBeLessThan(3.3)
    expect(min.y).toBeGreaterThanOrEqual(-.001)
  })
  it('외벽이 선 공사 모형과 완공 외형의 높이가 이어진다',()=>{
    for(const p of ['closed','delivery']) expect(Math.abs(shapes[p].boundingBox.max.y-top)).toBeLessThan(.6)
    expect(Math.max(closed.boundingBox.max.y,yard.boundingBox.max.y)-top).toBeLessThan(.35)
  })
  it('랙 348대가 낮은 앞벽 안쪽에 서고 흐름 선이 칸 안에 머문다',()=>{
    const spots=interior.spots??model.slots
    expect(spots).toHaveLength(348)
    const m=new Matrix4().compose(new Vector3(...interior.position),new Quaternion().setFromEuler(new Euler(...interior.rotation)),new Vector3(...interior.scale))
    const v=new Vector3(), {min,max}=open.boundingBox
    for(const [x,y,z] of spots){
      v.set(x,y,z).applyMatrix4(m)
      expect(v.x).toBeGreaterThan(min.x); expect(v.x).toBeLessThan(max.x)
      expect(v.z).toBeGreaterThan(min.z); expect(v.z).toBeLessThan(max.z)
    }
    for(const line of Object.values(flows).flat()) for(const [x,,z] of line){
      expect(Math.abs(x)).toBeLessThan(2.05)
      expect(Math.abs(z)).toBeLessThan(3.05)
    }
  })
})

describe('실내 확대 시점',()=>{
  it.each([[390,756],[320,556],[768,920],[1440,756],[812,300]])('%s × %s 화면에서 대상 모서리를 자르지 않는다',(w,h)=>{
    const aspect=w/h, camera=new PerspectiveCamera(40,aspect,.1,1500)
    for(const [id,{center,half}] of Object.entries(sections)) {
      const v=horizonCamera({id,pos:[42,36,55],target:[0,0,0]},aspect)
      camera.position.fromArray(v.pos)
      camera.lookAt(...v.target)
      camera.updateMatrixWorld()
      expect(camera.position.distanceTo(new Vector3(...v.target))).toBeLessThan(420)
      const [x,y,z]=half
      for(const a of [-x,x]) for(const b of [-y,y]) for(const c of [-z,z]) {
        const ndc=new Vector3(...center).add(new Vector3(a,b,c)).project(camera)
        expect(Math.abs(ndc.x)).toBeLessThan(.92)
        expect(Math.abs(ndc.y)).toBeLessThan(.8)
      }
    }
  })
  it('랙 사이는 기기 방향이 바뀌어도 같은 자리다',()=>{
    const v={id:'aisle',pos:[-5.5,2.5,-22.4],target:[-5.5,1.4,-34]}
    expect(horizonCamera(v,.46)).toBe(v)
  })
})
