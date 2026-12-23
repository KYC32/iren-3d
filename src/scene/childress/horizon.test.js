import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { Matrix4, PerspectiveCamera, Quaternion, Triangle, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { prepare, cloneParts, makeRacks } from '../buildings/horizonModel.js'
import { design, HALLS } from './horizonDesign.js'
import { counts, notes, HALL, PER_ROW } from './horizon.js'
import { estimateHall } from '../../data/hallEstimate.js'
import { horizonCamera, sections } from '../viewer/horizonCamera.js'

const buffer=gunzipSync(readFileSync(new URL('../../../public/models/horizon-hall.glb.gz',import.meta.url)))
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'')
const model=prepare(gltf.scene)

describe('내부 3D 보기: 홀 3동 중 1동',()=>{
  it('원본 GLB의 부품 구성과 설명 글을 유지하고 달라진 대수와 근거만 덮어쓴다',()=>{
    const root=gltf.scene.getObjectByName('Horizon_hall')
    for(const mode of ['open','closed','always']) {
      const originals=root.children.filter(o=>o.userData.show===mode && o.userData.part!=='racks')
      expect(model.parts[mode].map(o=>o.userData.part)).toEqual(originals.map(o=>o.userData.part))
      for(const [i,mesh] of model.parts[mode].entries()){
        const {part,label_en}=originals[i].userData
        expect(mesh.userData).toEqual({...originals[i].userData,...notes[part]})
        if(!notes[part]?.label_en) expect(mesh.userData.label_en).toBe(label_en)
        const {position,normal,color}=mesh.geometry.attributes
        expect([position,normal,color].every(a=>a.count===position.count&&a.array.every(Number.isFinite))).toBe(true)
      }
    }
    expect(Object.keys(model.flows)).toEqual(['power','supply','return'])
    expect(cloneParts(model).status).toHaveLength(2)
  })

  it('상태색 변경은 해당 홀에 한정된다',()=>{
    const a=cloneParts(model), b=cloneParts(model)
    a.status[0].color.set(0x123456)
    expect(b.status[0].color.getHex()).not.toBe(0x123456)
  })

  it('캠퍼스 세 홀의 랙과 추정 랙 수, 내부 보기의 랙 수가 맞는다',()=>{
    const {racks}=estimateHall({kind:'datahall_liquid',it_mw:50,gpu:{model:'GB300 NVL72'}})
    expect(design.racks.spots).toHaveLength(racks)
    expect(model.slots).toHaveLength(racks/HALLS.length)
    expect(model.racks.count).toBe(model.slots.length)
    expect(counts).toEqual({racks:model.slots.length,total:racks})
    for(const text of [model.racks.basis_ko,model.racks.basis_en]) expect(text).toContain(String(racks))
  })

  it('랙이 홀 벽 안에 서고 서로 겹치지 않으며 근접용이 더 세밀하다',()=>{
    const {x0,x1,zc,w}=HALL
    for(const [x,,z] of model.slots){
      expect(x-.3).toBeGreaterThan(x0); expect(x+.3).toBeLessThan(x1)
      expect(Math.abs(z-zc)+.65).toBeLessThan(w/2)
    }
    const xs=model.slots.slice(0,PER_ROW).map(s=>s[0]).sort((a,b)=>a-b)
    for(let i=1;i<xs.length;i++) expect(xs[i]-xs[i-1]).toBeGreaterThan(.576)
    const [racks]=makeRacks(design.racks.spots)
    expect(racks.count).toBe(design.racks.spots.length)
    expect(model.rackHi[0].geometry.index.count).toBeGreaterThan(model.rackLo[0].geometry.index.count)
  })
})

describe('캠퍼스 외형',()=>{
  const {yard,closed,open,windows,strip,stripOpen,works,racks,flows,top}=design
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
  it('밤 불빛과 상태 띠가 세 홀에 모두 있다',()=>{
    for(const g of [windows,strip,stripOpen]) for(const x of HALLS){
      const p=g.attributes.position
      expect(Array.from({length:p.count},(_,i)=>Math.abs(p.getX(i)-x)).some(d=>d<.6)).toBe(true)
    }
  })
  it('외벽이 선 공사 모형과 완공 외형의 높이가 이어진다',()=>{
    const hall=closed.boundingBox.max.y
    expect(Math.abs(shapes.closed.boundingBox.max.y-hall)).toBeLessThan(.2)
    expect(Math.abs(shapes.delivery.boundingBox.max.y-top)).toBeLessThan(.2)
    expect(Math.max(closed.boundingBox.max.y,yard.boundingBox.max.y)-top).toBeLessThan(.35)
  })
  it('랙 348대가 낮은 앞벽 안쪽에 서고 흐름 선이 칸 안에 머문다',()=>{
    const spots=racks.spots
    expect(spots).toHaveLength(348)
    const m=new Matrix4().compose(new Vector3(...racks.position),new Quaternion(),new Vector3(...racks.scale))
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
    const v={id:'aisle',pos:[4.6,2.3,-5],target:[-8,1.3,-5]}
    expect(horizonCamera(v,.46)).toBe(v)
  })
})
