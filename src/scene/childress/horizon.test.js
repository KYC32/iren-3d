import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { prepare, cloneParts, makeRacks } from '../buildings/horizonModel.js'
import { horizonCamera, sections } from '../viewer/horizonCamera.js'

const buffer=gunzipSync(readFileSync(new URL('../../../public/models/horizon-hall.glb.gz',import.meta.url)))
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'')
const model=prepare(gltf.scene)

describe('Horizon 3D 데이터 연결',()=>{
  it('원본 GLB의 설비 정보, 선택 식별자와 흐름 경로를 유지한다',()=>{
    const detail=cloneParts(model,{pickable:true})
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

  it('캠퍼스 병합 전후 설비 색이 같고 상태색 변경은 해당 홀에 한정된다',()=>{
    const a=cloneParts(model), b=cloneParts(model)
    const combined=a.always[0].children[0].geometry.attributes.color
    const expected=model.parts.always.map(p=>p.geometry.attributes.color)
    expect(combined.count).toBe(expected.reduce((sum,c)=>sum+c.count,0))
    let offset=0
    for(const c of expected) {
      expect(combined.getX(offset)).toBe(c.getX(0))
      expect(combined.getY(offset)).toBe(c.getY(0))
      expect(combined.getZ(offset)).toBe(c.getZ(0))
      offset+=c.count
    }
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
