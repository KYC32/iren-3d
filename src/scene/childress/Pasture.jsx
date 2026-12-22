import { memo, useMemo } from 'react'
import { Copies } from './Model.jsx'
import { sage, grass } from './plants.js'
import { treeFor, regionalTree } from './regionalPlants.js'
const greenery = { 3: sage(), 5: grass() }
const distant = { 3: sage(true), 5: grass(true) }
const names = ['mesquite-green','mesquite-ochre','mesquite-sage','sage','prickly-pear','prairie-grass']

export const Pasture = memo(function Pasture({plants,side,relief,profile,texas}) {
  const {batches,trees} = useMemo(()=>{
    const groups = names.map(()=>[]), trees={}
    for (const p of plants) {
      if (p.type===0 && p.species!=='mesquite') {
        const name=treeFor(profile,p)
        ;(trees[name]??=[]).push(p)
        continue
      }
      const i = p.type===0 ? Math.floor(p.angle*3/(2*Math.PI)) : p.type===2 ? 5 : p.species==='prickly-pear' ? 4 : 3
      groups[i].push(p)
    }
    return {batches:groups,trees}
  },[plants,profile])
  return <>
    {Object.entries(trees).map(([name,group])=><Copies key={name} name={name} {...regionalTree(name)} pixels={58} placements={group}/>)}
    {batches.map((group,i)=>group.length>0&&<Copies key={i} name={names[i]} shape={greenery[i] ?? texas.near[i]} coarse={distant[i] ?? texas.far[i]} pixels={i<3 ? 54 : i===5 ? 11 : 25} placements={group} castShadow={i!==5}/>)}
    {profile.longhorns && <texas.Herd side={side} relief={relief}/>}
  </>
})
