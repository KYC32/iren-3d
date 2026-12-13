import {describe,expect,it} from 'vitest'
import {buildInfra} from '../../scripts/build-data.mjs'
import {checkRevenue} from '../../scripts/lib/revenue-evidence.mjs'
import {elapsedTargets,review} from '../../scripts/lib/review.mjs'
import {campusStateAt,layoutCampus} from '../scene/layoutCampus.js'
import {regionalTree,treeFor} from '../scene/childress/regionalPlants.js'
import {campusLandscape} from '../scene/campusLandscape.js'
import {worksPhase} from '../scene/childress/construction.js'
import evidence from '../../data/revenue.json'
import {gridStatus} from './gridStatus.js'
import {toMonth} from './timeline.js'
import {viewInfra} from './view.js'
import {stages,schedule} from './revenue.js'

const raw=buildInfra()
const at=d=>viewInfra(raw,toMonth(d))
describe('공정·매출 근거',()=>{
  it('공시 전에는 단계를 숨기고 미공개 세부 단계는 계획으로 바꾸지 않는다',()=>{
    expect(stages('sweetwater-1','sw1-phase1',toMonth('2026-04'))).toBeNull()
    const partial=stages('sweetwater-1','sw1-phase1',toMonth('2026-05'))
    expect(partial).toBe('2??????')
    expect(worksPhase(partial)).toBe('frame')
  })
  it('매출 근거의 날짜, 건물, 공정 수, 중복 및 합계를 검사한다',()=>{
    expect(checkRevenue(evidence,raw)).toEqual([])
    for(const change of [
      e=>{e.results[0].total+=3},e=>e.snapshots.reverse(),
      e=>e.snapshots.push(e.snapshots.at(-1)),e=>e.snapshots[0].checkpoints.x='2222222',
      e=>e.snapshots[0].checkpoints['sw1-phase1']='001',
    ]){
      const bad=structuredClone(evidence)
      change(bad)
      expect(checkRevenue(bad,raw).length).toBeGreaterThan(0)
    }
  })
  it('기한이 지난 목표를 자동 인수 처리하지 않는다',()=>{
    const open=d=>elapsedTargets(raw,d).some(r=>r.building==='horizon-2')
    expect(open('2027-01-31')).toBe(false)
    expect(open('2027-02-01')).toBe(true)
    const data=at('2028-04')
    expect(schedule(data,data.sites.find(s=>s.id==='childress')).find(r=>r.b.id==='horizon-2').accepted).toBe(false)
  })
  it('보조 자료가 없어도 공정은 남고 수집 실패를 명시한다',()=>{
    const report=review(raw,{},()=>null,'2026-12-13')
    expect(report.sources.find(s=>s.key==='company').state).toBe('error')
    expect(report.sources.find(s=>s.key==='infra').state).toBe('ok')
    expect(report.satellite).toEqual({})
  })
  it('매켄지 착공은 발표일부터 반영한다',()=>{
    const phase=d=>at(d).sites.find(s=>s.id==='mackenzie').buildings.find(b=>b.id==='mk-liquid-2027').status
    expect(phase('2026-10')).toBe('planned')
    expect(phase('2026-11')).toBe('under_construction')
  })
})
describe('10개 캠퍼스의 전력·식생',()=>{
  it.each(['2026-12','2029-12'])('%s 전망 속 목표에도 전류를 켜지 않는다',date=>{
    const {sites,month}=at(date)
    expect(sites).toHaveLength(10)
    for(const s of sites){
      const state=campusStateAt(layoutCampus(s._raw),s._raw,month)
      expect(state.powerLine.flowActive).toBe(gridStatus(s,true).live)
      if(!state.powerLine.flowActive)expect(state.flowTargets).toEqual([])
      expect(campusLandscape(s.id).source).toMatch(/^https:/)
    }
  })
  it.each([['mackenzie','conifer','spruce'],['prince-george','maple','maple'],['kiowa','broadleaf','hickory'],['badajoz','broadleaf','oak'],['bundey','broadleaf','eucalyptus']])('%s 현장 모델과 원경 모델이 서로 다른 정밀도를 갖는다',(id,species,name)=>{
    expect(treeFor(campusLandscape(id),{species})).toBe(name)
    const {shape,coarse}=regionalTree(name)
    expect(shape.attributes.position.count).toBeGreaterThan(coarse.attributes.position.count)
    expect(Number.isFinite(shape.boundingSphere.radius)).toBe(true)
  })
})
