import { useMemo, useEffect, useRef, memo, lazy, Suspense } from 'react'
import { useFrame } from '@react-three/fiber'
import { Instances, Instance } from '@react-three/drei'
import { DataTexture, RepeatWrapping, LinearMipmapLinearFilter, BufferGeometry, PlaneGeometry, Float32BufferAttribute, Color } from 'three'
import { REAL_TERRAIN_MARGIN, contourSegments, landscapePlants, outerPlants, terrainHeight } from '../campusLandscape.js'
import { LAND_OUTER, landAxis, landFade, roadStrip } from '../campusTerrain.js'
import { campusAppearance } from '../campusAppearance.js'
import { dimAtNight } from '../nightLights.js'
import { thinPlants, vegetationKeep } from '../vegetationQuality.js'
// Only needed for the low-detail fallback when the shared kit fails.
const TexasVegetation = lazy(() => import('./TexasVegetation.jsx'))
const Longhorns = lazy(() => import('./Longhorns.jsx'))

// Small, tileable aggregate texture with mipmaps for distant terrain.
function groundGrain(){
  const n=128, data=new Uint8Array(n*n*4)
  let state=1783
  for(let i=0;i<data.length;i+=4){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    const shade=220+(state>>>27)
    data.set([shade,shade,shade,255],i)
  }
  const texture=new DataTexture(data,n,n)
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.repeat.set(16,16)
  texture.generateMipmaps=true
  texture.minFilter=LinearMipmapLinearFilter
  texture.needsUpdate=true
  return texture
}
// land: 땅이 화면 끝까지 이어지는 부지. 가장자리를 배경색으로 지우는 대신 안개가 먼 곳을 물들임
const FLOOR = new URLSearchParams(window.location.search).get('floor')
function LandscapeGround({ side, profile, land, dim }) {
  const material = useNightDim(dim)
  const grain=useMemo(groundGrain,[])
  useEffect(()=>()=>grain.dispose(),[grain])
  const geometry = useMemo(() => {
    // 실측 지형은 도랑·둔덕이 보이도록 격자를 2배로 촘촘하게
    const segments = (profile.realTerrain ? 96 : 48) + (land ? 2 * LAND_OUTER : 0)
    const geo = new PlaneGeometry(side * 2.7, side * 2.7, segments, segments)
    geo.rotateX(-Math.PI / 2)
    if (land) spreadGrid(geo, landAxis(side, segments - 2 * LAND_OUTER), side * 2.7)
    const positions = geo.attributes.position, colors = []
    const earth = new Color(land?.soil ?? profile.soil), field = new Color(land?.field ?? profile.field), bg = new Color(profile.background)
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i)
      const fade = landFade(x, z, side)
      let noise = .5 + Math.sin(x * .14 + Math.cos(z * .18)) * .25 + Math.cos(z * .19 - x * .08) * .2
      if (land) noise += (.55 + Math.sin(x * .043 + Math.cos(z * .031) * 1.4) * .3 + Math.sin(z * .057 - x * .019) * .2 - noise) * fade // 먼 땅은 넓은 얼룩만
      positions.setY(i, terrainHeight(x, z, side, profile.relief))
      const color = earth.clone().lerp(field, noise)
      if (!land) color.lerp(bg, fade)
      if (profile.prairie) {
        const brush = Math.sin(x*.71+Math.cos(z*.8)) * Math.cos(z*.47+x*.13)
        const clay = Math.cos(x*.34-z*.57+Math.sin(x*.33))
        color.multiplyScalar(1+(.102*brush+.065*clay)*(1-fade))
      }
      colors.push(color.r, color.g, color.b, land ? 1 : 1 - fade * fade * (3 - 2 * fade))
    }
    geo.setAttribute('color', new Float32BufferAttribute(colors, 4))
    geo.computeVertexNormals()
    if (profile.realTerrain) {
      // 음영기복: 북서쪽에서 빛이 온다고 보고 경사면 색을 밝게·어둡게 (완만한 땅의 굴곡을 읽게 함)
      const normals = geo.attributes.normal, tint = geo.attributes.color
      for (let i = 0; i < normals.count; i++) {
        const lit = -normals.getX(i) * .6 - normals.getZ(i) * .6 + normals.getY(i) * .53
        const shade = 1 + Math.max(-.1, Math.min(.1, (lit - .53) * 2))
        tint.setXYZ(i, tint.getX(i) * shade, tint.getY(i) * shade, tint.getZ(i) * shade)
      }
    }
    return geo
  }, [side, profile, land])
  useEffect(() => () => geometry.dispose(), [geometry])
  const simple = land && (FLOOR ?? (window.matchMedia?.('(pointer: coarse)').matches ? land.mobileFloor : 'lit')) === 'simple'
  if (simple) return <mesh geometry={geometry} receiveShadow userData={{ aoReceiver: true }}><meshLambertMaterial ref={material} vertexColors transparent depthWrite={false}/></mesh>
  return <mesh geometry={geometry} receiveShadow userData={{ aoReceiver: true }}><meshStandardMaterial ref={material} map={grain} bumpMap={grain} bumpScale={.035} vertexColors transparent depthWrite={false} roughness={1}/></mesh>
}

// 격자 줄의 위치를 axis 로 바꿔 바깥쪽을 멀리 펼침. 바닥 무늬 간격은 tile 기준으로 그대로 둠
function spreadGrid(geo, axis, tile) {
  const { position, uv } = geo.attributes, n = axis.length
  for (let i = 0; i < position.count; i++) {
    const x = axis[i % n], z = axis[Math.floor(i / n)]
    position.setXYZ(i, x, 0, z)
    uv.setXY(i, x / tile + .5, .5 - z / tile)
  }
}

// 밤에 색을 낮출 재질에 다는 ref. 등고선·차선은 빛을 받지 않는 재질이라 그대로 두면 스스로 빛나 보임
function useNightDim(level) {
  const material = useRef()
  useFrame(() => dimAtNight(material.current, level))
  return material
}

// 실측 등고선: 부지 밖 땅 위에 얇은 선으로 그림. 가장자리로 갈수록 땅처럼 사라짐
function Contours({ side, profile, dim }) {
  const material = useNightDim(dim)
  const geometry = useMemo(() => {
    const points = [], colors = []
    const line = new Color('#6a5c44')
    const put = (x, z) => {
      const fade = Math.min(1, Math.max(0, (Math.hypot(x, z) / side - .8) / .3))
      const near = Math.min(1, Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - side / 2 - REAL_TERRAIN_MARGIN) / 3))  // 부지 경계 근처에선 안 보이게
      points.push(x, terrainHeight(x, z, side, profile.relief) + .03, z)
      // 네 번째 값 = 투명도. 땅과 같은 방식으로 사라져서 낮·밤 배경색이 달라도 선이 튀지 않음
      colors.push(line.r, line.g, line.b, (1 - fade) * near * .8)
    }
    for (const [x1, z1, x2, z2] of contourSegments(profile.realTerrain, profile.contourM)) {
      if (Math.max(Math.abs(x1), Math.abs(z1)) < side / 2 + REAL_TERRAIN_MARGIN || Math.hypot(x1, z1) > side * 1.15) continue
      put(x1, z1); put(x2, z2)
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(points, 3))
    geo.setAttribute('color', new Float32BufferAttribute(colors, 4))
    return geo
  }, [side, profile])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <lineSegments geometry={geometry}><lineBasicMaterial ref={material} vertexColors transparent depthWrite={false}/></lineSegments>
}

// 점 4개(왼뒤·오른뒤·오른앞·왼앞)로 이루어진 네모들을 삼각형 2개씩으로 묶은 도형을 만듦
function quadGeometry(points, colors) {
  const geo = new BufferGeometry(), index = []
  for (let i = 0; i < points.length / 3; i += 4) index.push(i, i + 3, i + 1, i + 1, i + 3, i + 2)
  geo.setAttribute('position', new Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 4))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

// 실측 지형 부지의 도로: 부지 밖으로 이어져 땅을 타고 오르내리다 가장자리에서 사라짐
function TerrainRoad({ side, road, profile, highway, bay, dim, open }) {
  const material = useNightDim(dim)
  const { surface, dashes } = useMemo(() => {
    const strip = roadStrip(side, road.z, road.depth, profile.relief, open)
    if (highway) {
      const {surface,markings} = highway(strip,road,bay)
      return {surface:quadGeometry(surface.points,surface.colors),dashes:quadGeometry(markings.points,markings.colors)}
    }
    const color = new Color(profile.road), north = road.z - road.depth / 2, south = road.z + road.depth / 2
    const points = [], colors = []
    strip.rows.slice(0, -1).forEach((a, i) => {
      const b = strip.rows[i + 1]
      points.push(a.x, a.north, north, b.x, b.north, north, b.x, b.south, south, a.x, a.south, south)
      for (const alpha of [a.alpha, b.alpha, b.alpha, a.alpha]) colors.push(color.r, color.g, color.b, alpha)
    })
    const dashPoints = [], dashColors = []
    for (const d of strip.dashes) {
      dashPoints.push(d.x0, d.y0, road.z - .06, d.x1, d.y1, road.z - .06, d.x1, d.y1, road.z + .06, d.x0, d.y0, road.z + .06)
      for (let i = 0; i < 4; i++) dashColors.push(1, 1, 1, d.alpha)
    }
    return { surface: quadGeometry(points, colors), dashes: quadGeometry(dashPoints, dashColors) }
  }, [side, road, profile, highway, bay, open])
  useEffect(() => () => { surface.dispose(); dashes.dispose() }, [surface, dashes])
  // 땅·등고선이 깊이를 기록하지 않으므로 그리는 순서만 뒤로 미룸
  // aoReceiver: 틈새 그늘이 도로 밑의 부지 턱을 보고 도로 위에 어두운 띠를 그리지 않게 함
  return <group name="terrain-road">
    <mesh geometry={surface} receiveShadow renderOrder={1} userData={{ aoReceiver: true }}><meshStandardMaterial vertexColors transparent depthWrite={false} roughness={1}/></mesh>
    <mesh geometry={dashes} renderOrder={2}><meshBasicMaterial ref={material} vertexColors transparent depthWrite={false}/></mesh>
  </group>
}

function Verge({ position, size, color, dim }) {
  const material = useNightDim(dim)
  return <mesh position={position} receiveShadow><boxGeometry args={size}/><meshStandardMaterial ref={material} color={color} roughness={1}/></mesh>
}

function Vegetation({ plants, profile }) {
  const trees = plants.filter(p => p.type === 0), shrubs = plants.filter(p => p.type === 1 && p.species !== 'prickly-pear'), grass = plants.filter(p => p.type === 2)
  const conifers = trees.filter(p => p.species === 'conifer')
  const broadleaf = trees.filter(p => p.species === 'broadleaf')
  const maples = trees.filter(p => p.species === 'maple')
  const mesquite = trees.filter(p => p.species === 'mesquite')
  const cacti = plants.filter(p => p.species === 'prickly-pear')
  const upright = trees.filter(p => p.species !== 'mesquite')
  return <group>
    {upright.length > 0 && <Instances frames={1} limit={upright.length} castShadow>
      <cylinderGeometry args={[.1, .15, 1.7, 5]}/><meshStandardMaterial color={profile.trunk} roughness={1}/>
      {upright.map((p, i) => <Instance key={i} position={[p.x,p.y+.85*p.scale,p.z]} scale={p.scale}/>)}
    </Instances>}
    {(mesquite.length > 0 || cacti.length > 0) && <TexasVegetation trees={mesquite} cacti={cacti} trunk={profile.trunk}/>}
    {conifers.length > 0 && <Instances frames={1} limit={conifers.length * 2} castShadow receiveShadow>
      <coneGeometry args={[.9, 2.2, 7]}/><meshStandardMaterial roughness={1}/>
      {conifers.flatMap((p, i) => [0,1].map(t => <Instance key={`${i}-${t}`} color={p.color} position={[p.x,p.y+(1.65+t*.8)*p.scale,p.z]} scale={[p.scale*(1-t*.2),p.scale,p.scale*(1-t*.2)]} rotation={[0,p.angle,0]}/>))}
    </Instances>}
    {broadleaf.length > 0 && <Instances frames={1} limit={broadleaf.length * 3} castShadow receiveShadow>
      <icosahedronGeometry args={[1, 1]}/><meshStandardMaterial roughness={1}/>
      {broadleaf.flatMap((p, i) => [0,1,2].map(t => <Instance key={`${i}-${t}`} color={p.color} position={[p.x+Math.cos(p.angle+t*2.1)*.45*p.scale,p.y+(1.45+(t===0?.35:0))*p.scale,p.z+Math.sin(p.angle+t*2.1)*.45*p.scale]} scale={[p.scale*.85,p.scale*.65,p.scale*.85]} rotation={[0,p.angle,0]}/>))}
    </Instances>}
    {maples.length > 0 && <Instances frames={1} limit={maples.length * 5} castShadow receiveShadow>
      <icosahedronGeometry args={[1,1]}/><meshStandardMaterial roughness={1} flatShading/>
      {maples.flatMap((p,i)=>[0,1,2,3,4].map(t=><Instance key={`${i}-${t}`} color={t===0?'#dda448':p.color}
        position={[p.x+(t?Math.cos(p.angle+t*Math.PI/2)*.62*p.scale:0),p.y+(t?1.9:2.5)*p.scale,p.z+(t?Math.sin(p.angle+t*Math.PI/2)*.62*p.scale:0)]}
        scale={[p.scale*(t?.78:.7),p.scale*(t?.8:.9),p.scale*(t?.78:.7)]} rotation={[0,p.angle+t*.4,0]}/>))}
    </Instances>}
    <Instances frames={1} limit={shrubs.length} castShadow>
      <icosahedronGeometry args={[1, 0]}/><meshStandardMaterial roughness={1}/>
      {shrubs.map((p,i)=><Instance key={i} color={p.color} position={[p.x,p.y+p.scale*.35,p.z]} scale={[p.scale,p.scale*.55,p.scale*.8]} rotation={[0,p.angle,0]}/>)}
    </Instances>
    <Instances frames={1} limit={grass.length * 2}>
      <coneGeometry args={[.45,1,3]}/><meshStandardMaterial color={profile.grass} roughness={1}/>
      {grass.flatMap((p,i)=>[0,1].map(t=><Instance key={`${i}-${t}`} position={[p.x+t*.15,p.y+p.scale*.4,p.z]} scale={[p.scale,p.scale,p.scale]} rotation={[.12,p.angle+t,.12]}/>))}
    </Instances>
  </group>
}

// 실제로 쓰는 값(사이트·경관 설정·부지 크기·도로·송전선 위치)이 같으면 다시 그리지 않음.
// SiteView 는 호버·타임라인마다 다시 그려지는데, 식생 인스턴스(숲 사이트 약 1,000개)까지 매번 다시
// 계산하면 끊김이 생김. layout 객체는 날짜마다 새로 만들어지므로 안의 숫자만 비교합니다.
const sameLandscape = (a, b) => a.siteId === b.siteId && a.profile === b.profile && a.assets === b.assets && a.developed===b.developed
  && a.layout.side === b.layout.side && a.layout.road.z === b.layout.road.z
  && a.layout.powerLine.from[1] === b.layout.powerLine.from[1]
export default memo(CampusLandscape, sameLandscape)

function CampusLandscape({ siteId, layout, profile, assets, developed }) {
  const {side, road, powerLine} = layout
  const { night, land } = campusAppearance(siteId) ?? {}, dim = night?.lines
  // 터치 기기에서는 MOBILE_VEGETATION 비율만 그림(기본 1 = 모두)
  const keep = vegetationKeep(!!window.matchMedia?.('(pointer: coarse)').matches)
  const plants = useMemo(() => thinPlants([...landscapePlants(siteId, side, road.z, powerLine.from[1], profile), ...(land ? outerPlants(side, road.z, powerLine.from[1], profile) : [])], keep), [land,siteId,side,road.z,powerLine.from[1],profile,keep])
  return <group name="regional-landscape">
    <LandscapeGround side={side} profile={profile} land={land} dim={night?.land}/>
    {profile.realTerrain && <Contours side={side} profile={profile} dim={dim}/>}
    <TerrainRoad highway={assets?.highway} bay={developed ? layout.receiving : null} side={side} road={road} profile={profile} dim={dim} open={!!land}/>
    {assets ? <assets.Pasture texas={assets.texas} profile={profile} plants={plants} side={side} relief={profile.relief}/> : <Suspense fallback={null}><Vegetation plants={plants} profile={profile}/></Suspense>}
    {assets?.Kangaroos && <assets.Kangaroos side={side} relief={profile.relief}/>}
    {!assets && profile.longhorns && <Suspense fallback={null}><Longhorns side={side} relief={profile.relief}/></Suspense>}
    {/* Cleared perimeter separates the facility from native vegetation. */}
    {[-1,1].map(s=><group key={s}>
      <Verge position={[s*(side/2+.65),-.16,0]} size={[1.3,.1,side]} color={profile.ground} dim={night?.plate}/>
      <Verge position={[0,-.16,s*(side/2+.65)]} size={[side+2.6,.1,1.3]} color={profile.ground} dim={night?.plate}/>
    </group>)}
    {assets?.Ridges && <assets.Ridges side={side}/>}
    {assets?.WindTurbine && [-1,0,1].map((v,i)=><assets.WindTurbine key={i} position={[v*side*.47,profile.realTerrain?terrainHeight(v*side*.47,-side*.96,side,profile.relief):0,-side*.96]} scale={.85+i*.1}/>)}
  </group>
}
