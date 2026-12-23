import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { buildInfra } from '../../../scripts/build-data.mjs'
import { toMonth } from '../../data/timeline.js'
import { viewInfra } from '../../data/view.js'
import { campusStateAt, layoutCampus } from '../layoutCampus.js'
import { transmissionPath } from '../powerFlow.js'
import { campusOffset } from '../campusCamera.js'
import { HALL, HALLS } from './horizonDesign.js'
import { conductors, gridFrame, powerRoutes } from './powerRoutes.js'

const data = buildInfra()
function grid(date,id='childress') {
  const month=toMonth(date)
  const site=viewInfra(data,month).sites.find(s=>s.id===id)._raw
  const {blocks,cranes,substation:sub,powerLine,flowTargets:targets}=campusStateAt(layoutCampus(site),site,month)
  const path=transmissionPath(powerLine.from,powerLine.to,x=>x < -20 ? .24 : 0)
  const wires=conductors(path)
  return {blocks,cranes,sub,targets,path,wires,runs:powerRoutes(wires,sub,targets)}
}

describe('차일드레스 전력 연결',()=>{
  it('세 가닥이 지형 위의 철탑, 애자, 변전소 가로대와 맞는다',()=>{
    const {path,sub,wires}=grid('2026-11')
    for (const [i,[x,z,y]] of path.towers.entries()) {
      expect(wires[0][i*8][1]).toBeCloseTo(y+4.242)
      expect(wires[1][i*8]).toEqual([x,y+3.4,z-.961])
      expect(wires[2][i*8]).toEqual([x,y+3.4,z+.961])
    }
    expect(wires[0].at(-1)).toEqual([sub.x+1.2,2.973,sub.z])
    expect(wires[0][0][1]-wires[0][4][1]).toBeCloseTo(.5)
  })

  it('현재 연결 대상과 선택 필터를 따르고 빈 필터 결과에서는 변전소에서 끝난다',()=>{
    const {wires,sub,targets,runs}=grid('2026-11')
    const names=routes=>routes.filter(r=>r.buildingId).map(r=>r.buildingId)
    expect(names(runs)).toEqual(['miners','horizon-1','horizon-2'])
    expect(names(powerRoutes(wires,sub,targets.filter(b=>b.status==='commissioning')))).toEqual(['horizon-2'])
    expect(powerRoutes(wires,sub,[]).flatMap(r=>r.points).every(p=>p[0]<=sub.x+1.2)).toBe(true)
  })

  it.each(['2023-05','2026-11','2026-12','2027-06','2029-08'].flatMap(date=>
    viewInfra(data,toMonth(date)).sites.map(s=>[date,s.id])
  ))('%s %s 분기점에서 누적 거리가 일치하고 이웃 건물을 관통하지 않는다',(date,id)=>{
    const {blocks,targets,runs}=grid(date,id)
    expect(runs.filter(r=>r.buildingId)).toHaveLength(targets.length)
    const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
    for (const run of runs.slice(3)) {
      const p=run.points[0], offset=run.distances[0]
      const connected=runs.some(other=>other!==run && other.points.some((end,i)=>{
        if (!i) return false
        const start=other.points[i-1], len=dist(start,p)
        return Math.abs(len+dist(p,end)-dist(start,end))<1e-6 &&
          Math.abs(other.distances[i-1]+len-offset)<1e-6
      }))
      expect(connected).toBe(true)
      for (let i=1;i<run.points.length;i++) {
        expect(run.distances[i]).toBeGreaterThan(run.distances[i-1])
        const a=run.points[i-1], b=run.points[i]
        const hits=blocks.filter(other=>other.buildingId!==run.buildingId &&
          Math.min(a[0],b[0])<other.x+other.w/2+.14 && Math.max(a[0],b[0])>other.x-other.w/2-.14 &&
          Math.min(a[2],b[2])<other.z+other.d/2+.14 && Math.max(a[2],b[2])>other.z-other.d/2-.14)
        expect(hits).toEqual([])
      }
    }
  })

  it('Horizon 의 선은 높은 냉각팬 뒤가 아니라 왼쪽 빈 땅과 앞길로 와서 세 홀의 앞벽에 닿는다',()=>{
    for (const date of ['2025-12','2026-08','2026-12','2027-06','2028-12']) {
      const {sub,targets,wires,runs,cranes}=grid(date)
      const halls=targets.filter(b=>b.model)
      if (date>='2026-08') expect(halls.length).toBeGreaterThan(1)
      for (const b of halls) {
        const end=run=>run.points.at(-1)
        const tap=runs.find(r=>r.buildingId===b.buildingId)
        expect(end(tap)[0]).toBeCloseTo(b.x+HALLS.at(-1))
        expect(end(tap)[1]).toBeGreaterThan(1)
        expect(end(tap)[2]).toBeGreaterThan(b.z+HALL.z+HALL.d/2)
        // 앞벽이 걷힌 건물에서는 바닥에서 끝남
        const opened=powerRoutes(wires,sub,targets.map(t=>t===b ? {...t,open:true} : t)).find(r=>r.buildingId===b.buildingId)
        expect(Math.max(...opened.points.map(p=>p[1]))).toBeLessThan(.3)
        // 자기 건물의 뒤쪽 절반(냉각팬 구역)에는 어떤 선도 들어가지 않음
        for (const p of runs.slice(3).flatMap(r=>r.points))
          expect(Math.abs(p[0]-b.x)<b.w/2+.14 && p[2]>b.z-b.d/2-.14 && p[2]<b.z).toBe(false)
      }
      // 크레인 받침(반지름 약 .45)을 지나지 않음
      for (const c of cranes) for (const r of runs.slice(4)) for (let i=1;i<r.points.length;i++) {
        const [a,b]=[r.points[i-1],r.points[i]]
        const near=(v,lo,hi)=>Math.max(Math.min(lo,hi)-v,v-Math.max(lo,hi),0)
        expect(Math.hypot(near(c.x,a[0],b[0]),near(c.z,a[2],b[2]))).toBeGreaterThan(.45)
      }
    }
  })

  it.each([
    [1440,900,{left:24,right:1416,top:190,bottom:820},820],
    [390,844,{left:18,right:372,top:175,bottom:717},674],
  ])('%s × %s 확대 화면에서 전선과 도착점이 조작부에 가리지 않는다',(w,h,rect,bottom)=>{
    const {path,sub,targets,runs}=grid('2026-11')
    const frame=gridFrame(path,sub,targets,w,h,rect)
    const camera=new PerspectiveCamera(30,w/h,.5,3000)
    camera.position.fromArray(frame.position)
    camera.lookAt(new Vector3(...frame.target))
    const [ox,oy]=campusOffset(frame.distance,w,h,rect)
    camera.position.add(new Vector3(ox,-oy,0).applyQuaternion(camera.quaternion))
    camera.updateMatrixWorld()
    for (const point of runs.flatMap(r=>r.points)) {
      const p=new Vector3(...point).project(camera)
      const x=(p.x+1)*w/2, y=(1-p.y)*h/2
      expect(x).toBeGreaterThan(rect.left)
      expect(x).toBeLessThan(rect.right)
      expect(y).toBeGreaterThan(rect.top)
      expect(y).toBeLessThan(bottom)
    }
  })
})
