import { describe, it, expect } from 'vitest'
import { InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera, Triangle } from 'three'
import { buildInfra } from '../../../scripts/build-data.mjs'
import { viewInfra } from '../../data/view.js'
import { stages } from '../../data/revenue.js'
import { toMonth } from '../../data/timeline.js'
import { campusProps, PROP_SIZE } from '../campusProps.js'
import { campusStateAt, layoutCampus } from '../layoutCampus.js'
import { longhornPose } from '../longhornMotion.js'
import { mesquite, pear } from './texasPlants.js'
import { grass, sage } from './plants.js'
import { vegetationLod } from './vegetationLod.js'
import { longhorn, headPivot, legPivots } from './cattle.js'
import { survey, highway } from './commonGround.js'
import { worksPhase, works } from './construction.js'
import { miningSheds, hallShell, roofRotors } from './halls.js'
import { cabinet, horizonRack } from './racks.js'
import { loader, cone, container, craneMast, craneJib, hook, mastHeight, maxDrop } from './equipment.js'
import { dockRoute } from './dockRoute.js'
import { vehicleGeometry } from '../vehicles.js'
import { substation, tower } from './electric.js'
import { parking, perimeter, roads, receiving } from './grounds.js'

const data=buildInfra(), month=toMonth(data.as_of)
const site=viewInfra(data,month).sites.find(s=>s.id==='childress')._raw
const layout=layoutCampus(site)
const state=campusStateAt(layout,site,month)
const props=campusProps({...layout,...state})
const equipment={loader:loader(),cone:cone(),container:container()}
const plants=[mesquite(0),mesquite(1),mesquite(2),sage(),pear(),grass()]
const coarse=[mesquite(0,true),mesquite(1,true),mesquite(2,true),sage(true),pear(true),grass(true)]
const phases=['frame','footings','closed','electrical','cooling','delivery']
const hall={h:1.9,liquid:false}
const models={
  ...equipment,...longhorn(),...plants,craneMast:craneMast(),craneJib:craneJib(),hook:hook(),
  tower:tower(),substation:substation(),perimeter:perimeter(layout),roads:roads(layout),parking:parking(props.parking),receiving:receiving(),
  cabinet:cabinet(.075,false),rack:horizonRack(true),rotors:roofRotors(),mine:miningSheds(true),air:hallShell(hall),
  open:hallShell({...hall,open:true}),survey:survey(),
  ...Object.fromEntries(phases.map(p=>[p,works(2.4,p)])),
}

describe('차일드레스 에셋',()=>{
  it.each(Object.entries(models))('%s의 삼각형, 법선, 꼭짓점 색이 유효하다',(_,g)=>{
    const {position,normal,color}=g.attributes
    expect(normal.count).toBe(position.count)
    expect(color.count).toBe(position.count)
    expect([position,normal,color].every(attr=>attr.array.every(Number.isFinite))).toBe(true)
    const tri=new Triangle()
    let smallest=Infinity
    for(let i=0;i<g.index.count;i+=3) {
      tri.setFromAttributeAndIndices(position,g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2))
      smallest=Math.min(smallest,tri.getArea())
    }
    expect(smallest).toBeGreaterThan(0)
    expect(g.boundingSphere.radius).toBeGreaterThan(0)
  })

  it.each(Object.keys(equipment))('%s의 폭과 길이가 배치 기준 이내이며 지면에 닿는다',kind=>{
    const {min,max}=equipment[kind].boundingBox
    expect(Math.max(-min.x,max.x)).toBeLessThanOrEqual(PROP_SIZE[kind].w/2)
    expect(Math.max(-min.z,max.z)).toBeLessThanOrEqual(PROP_SIZE[kind].l/2)
    expect(min.y).toBeCloseTo(0,4)
  })

  it('트럭의 공용 도착점과 주차 구획을 유지한다',()=>{
    expect(props.parking.cars).toHaveLength(8)
    expect(models.parking.boundingBox.max.x).toBeCloseTo(props.parking.w/2)
    expect(models.receiving.boundingBox.max.z).toBeCloseTo(layout.receiving.d/2)
    for (const truck of state.trucks) {
      expect(truck.targetBuildingId).toBeNull()
      expect(truck.path.at(-1)).toEqual([layout.receiving.x,layout.receiving.z])
    }
    const {x,w}=layout.receiving
    const vertices=models.perimeter.attributes.position
    for(let i=0;i<vertices.count;i++){
      if(vertices.getZ(i)>layout.receiving.z) expect(Math.abs(vertices.getX(i)-x)).toBeGreaterThan(w/2)
    }
  })

  it('높이와 투명도가 노면 양 끝의 표본을 따른다',()=>{
    const rows=[{x:0,north:1,south:2,alpha:1},{x:1,north:2,south:3,alpha:0}]
    const result=highway({rows,dashes:[]},layout.road,layout.receiving)
    expect(result.surface.points.slice(12,24).filter((_,i)=>i%3===1)).toEqual([1,2,3,2])
    expect(result.surface.colors.slice(16,32).filter((_,i)=>i%4===3)).toEqual([1,0,0,1])
    expect(result.markings.points.length).toBeGreaterThan(0)
  })

  it('부지 조성과 설비 반입을 구별하고 근거가 없으면 공통 골조만 쓴다',()=>{
    const current=id=>worksPhase(stages('childress',id,toMonth('2026-11')))
    expect(current('horizon-3')).toBe('delivery')
    expect(current('horizon-4')).toBe('cooling')
    expect(current('horizon-5')).toBe('footings')
    expect(current('horizon-6')).toBe('footings')
    expect(current('air-cooled-nvidia')).toBe('frame')
    expect(worksPhase(stages('childress','horizon-3',toMonth('2026-10')))).toBe('frame')
    expect(models.footings.boundingBox.max.y).toBeLessThan(1)
    expect(models.frame.boundingBox.max.y).toBeGreaterThan(2.4)
    expect(models.closed.index.count).toBeLessThan(models.electrical.index.count)
    expect(models.electrical.index.count).toBeLessThan(models.cooling.index.count)
    expect(models.cooling.index.count).toBeLessThan(models.delivery.index.count)
  })

  it('가장 낮은 인양 훅도 설비 지붕보다 높다',()=>{
    expect(mastHeight-maxDrop+models.hook.boundingBox.min.y).toBeGreaterThan(models.delivery.boundingBox.max.y)
  })
  it('풀을 뜯을 때 주둥이가 땅을 뚫지 않고 발굽이 지면에서 뜨지 않는다',()=>{
    const p=longhornPose(0,0,layout.side,.22,true)
    const head=models.head.clone().rotateX(p.head).translate(...headPivot)
    head.computeBoundingBox()
    expect(head.boundingBox.min.y+.06).toBeGreaterThan(-.02)
    expect(head.boundingBox.min.y+.06).toBeLessThan(.15)
    for (const [i,pivot] of legPivots.entries()) {
      const hoof=(i%2?models.fore:models.hind).boundingBox.min.y
      expect(Math.abs((pivot[1]+hoof)*p.scale+.06)).toBeLessThan(.024)
    }
  })
})

describe('작게 보이는 식생',()=>{
  it('종마다 먼 모형은 근접 모형보다 가볍다',()=>{
    const counts=[12,11,7,80,20,230]
    const cost=shapes=>shapes.reduce((sum,g,i)=>sum+g.index.count/3*counts[i],0)
    expect(coarse.every((g,i)=>g.index.count<plants[i].index.count)).toBe(true)
    expect(cost(coarse)).toBeLessThan(cost(plants)*.25)
  })

  it('카메라가 이동할 때 같은 개체를 두 번 그리지 않고 경계에서 깜빡이지 않는다',()=>{
    const camera=new PerspectiveCamera(90,1,.05,1000)
    const batch=g=>new InstancedMesh(g,new MeshBasicMaterial(),2)
    const near=batch(plants[0]),far=batch(coarse[0])
    const update=vegetationLod([{x:0,y:0,z:0,scale:1},{x:0,y:0,z:-90,scale:1}],1,10)
    const view=(z,force=false)=>{
      camera.position.z=z
      update(camera,200,near,far,force)
      expect(near.count+far.count).toBe(2)
      return near.count
    }
    expect(view(20,true)).toBe(0)
    expect(view(10)).toBe(0)
    expect(view(8)).toBe(1)
    const m=new Matrix4()
    far.getMatrixAt(0,m)
    expect(m.elements[14]).toBe(-90)
    expect(view(10)).toBe(1)
    expect(view(12)).toBe(0)
  })
})

describe('하역장 진입 경로',()=>{
  const {pose,arrival}=dockRoute(state.trucks[0].path)
  const dock=layout.receiving
  it('도로에서 꺾을 때 위치와 방향이 연속이고 공용 하역장 안에서 감속해 멈춘다',()=>{
    let prev=pose(0,0,false)
    for(let t=.01;t<arrival+.2;t+=.01) {
      const p=pose(t,0,false)
      expect(Math.hypot(p.x-prev.x,p.z-prev.z)).toBeLessThan(.04001)
      expect(Math.abs(p.angle-prev.angle)).toBeLessThan(.0092)
      prev=p
    }
    expect(prev).toMatchObject({x:dock.x,y:.07,z:dock.z,angle:-Math.PI})
    expect(pose(0,1,true)).toEqual(pose(44,1,true))
  })
  it('적재함 모서리와 거울이 출입 기둥과 안전 표식을 침범하지 않는다',()=>{
    const {min,max}=vehicleGeometry('delivery').boundingBox
    let offset=0
    for(let t=0;t<=arrival;t+=.025) {
      const p=pose(t,0,false)
      for(const x of [min.x,max.x]) for(const z of [min.z,max.z]) {
        const px=p.x+x*Math.cos(p.angle)+z*Math.sin(p.angle)
        const pz=p.z-x*Math.sin(p.angle)+z*Math.cos(p.angle)
        if(pz<=dock.z+dock.d/2) offset=Math.max(offset,Math.abs(px-dock.x))
      }
    }
    expect(offset).toBeLessThan(1.388)
  })
})
