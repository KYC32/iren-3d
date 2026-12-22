import { useCallback, useContext, useEffect, useLayoutEffect } from 'react'
import { HqOwner } from './HqCanvas.jsx'
import { facadePair } from './facade.js'

// 마지막 사용자가 떠난 본사 재질이 아직 보유하지 않은 프로그램을 썼다면 해제하지 않고 남긴다.
// 재질이 하나라도 살아 있으면 Three가 그 프로그램을 지우지 않아 다음 방문에 다시 컴파일하지 않는다.
// 프로그램 키마다 재질 하나만 남기고, 남긴 재질은 캔버스가 닫힐 때 HqCanvas가 해제한다.
function keepProgram(owner, item) {
  const properties = owner?.active && item.isMaterial ? owner.gl?.properties : null
  const programs = properties?.has(item) ? properties.get(item).programs : null
  if (!programs?.size) return false
  const fresh = [...programs.keys()].filter(key => !owner.kept.has(key))
  if (!fresh.length) return false
  for (const key of fresh) owner.kept.set(key, item)
  // 다시 그리지 않는 재질이므로 지명 캔버스나 외벽 복제본을 붙잡지 않게 한다.
  for (const [key, value] of Object.entries(item)) if (value?.isTexture) item[key] = null
  return true
}

// 본사에서 직접 만든 것과 ref로 넘긴 재질만 관리한다. R3F 자식이나 공유 캐시를 순회하지 않는다.
const owners = new WeakMap()
function retain(items, owner) {
  const owned = new Set(items.filter(Boolean))
  for (const item of owned) owners.set(item, (owners.get(item) ?? 0) + 1)
  // StrictMode의 재연결과 데이터 교체에서 새 소유자가 먼저 같은 자원을 잡을 수 있게 한다.
  return () => queueMicrotask(() => {
    for (const item of owned) {
      const left = owners.get(item) - 1
      if (left) owners.set(item, left)
      else {
        owners.delete(item)
        if (!keepProgram(owner, item)) item.dispose()
      }
    }
    owned.clear()
  })
}

// 호출 지점별로 인수 개수와 순서를 고정한다. 같은 객체가 여러 슬롯에 있어도 한 번만 해제한다.
export function useHqResources(...items) {
  const owner = useContext(HqOwner)
  useEffect(() => retain(items, owner), [owner, ...items])
}

// JSX 재질용 ref. 해당 요소에 dispose={null}을 함께 줘서 R3F 대신 여기서 한 번만 해제한다.
export function useHqMaterial() {
  const owner = useContext(HqOwner)
  return useCallback(material => material ? retain([material], owner) : undefined, [owner])
}

// 현재 렌더러에 최근 배치 한 벌만 남긴다. 방문별 재질이나 조명 목록은 보관하지 않는다.
const MAX_PAIRS = 54
function currentPairs(owner, { city, floors, level }) {
  const old = owner.current
  if (old && old.city === city && old.floors === floors && old.level === level) return old.pairs
  const pairs = new Map()
  owner.current = {
    city, floors, level, pairs,
    release() {
      for (const pair of pairs.values()) pair.release()
      pairs.clear()
    },
  }
  old?.release()
  return pairs
}

function attachFacade(wall, pairs) {
  const spec = wall.userData.facade
  const key = [spec.style, spec.w, spec.h, spec.oy].join('/')
  const previous = pairs.get(key)
  const pair = facadePair(spec, previous)
  if (pair !== previous && (previous || pairs.size < MAX_PAIRS)) {
    previous?.release()
    pair.release = retain([pair.map, pair.emissiveMap])
    pairs.set(key, pair)
  }
  wall.map = pair.map
  wall.emissiveMap = pair.emissiveMap
}

export function useHqBuildings(parts, layout) {
  const owner = useContext(HqOwner)
  // 커밋된 벽만 첫 프레임 전에 연결한다. 교체된 배치의 활성 벽과 상한 초과분도
  // 각각 마지막 사용자가 떠날 때까지 두 복제본을 잡고 있다.
  useLayoutEffect(() => {
    const pairs = currentPairs(owner, layout)
    const textures = []
    for (const { mats: [wall] } of parts) {
      attachFacade(wall, pairs)
      textures.push(wall.map, wall.emissiveMap)
      layout.nightList.add(wall)
    }
    const release = retain(textures)
    return () => {
      for (const { mats } of parts) layout.nightList.delete(mats[0])
      release()
    }
  }, [parts, layout, owner])
  useEffect(() => retain(parts.flatMap(({ geo, mats: [wall, roof], plantMat }) =>
    [geo, wall, roof, plantMat]), owner), [parts, owner])
}
