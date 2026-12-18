// 지형, 공통 모델과 현재 화면에 필요한 묶음을 동시에 시작한다.
// 같은 기능 조합은 부지와 무관하게 한 Promise를 사용한다 (React.use).
const imports = {
  common: () => import('./childress/assets.js'),
  developed: () => import('./childress/developed.js'),
  field: () => import('./childress/Field.jsx'),
  grid: () => import('./childress/Utility.jsx'),
  texas: () => import('./childress/Texas.jsx'),
  kangaroos: () => import('./buildings/Kangaroos.jsx'),
  turbines: () => import('./buildings/WindTurbine.jsx'),
  ridges: () => import('./buildings/Ridges.jsx'),
}

export function modelKeys(profile, developed, connected) {
  const keys = ['common']
  if (developed) keys.push('developed')
  else if (profile) keys.push('field')
  if (connected) keys.push('grid')
  if (profile?.longhorns || profile?.mesquite || profile?.pricklyPear) keys.push('texas')
  for (const feature of ['kangaroos', 'turbines', 'ridges']) {
    if (profile?.[feature]) keys.push(feature)
  }
  return keys
}

export function modelLoader(loaders = imports) {
  const requests = new Map()
  const failed = new Set()
  return (keys, retry = false) => {
    const key = keys.join('/')
    if (retry && failed.delete(key)) requests.delete(key)
    if (!requests.has(key)) {
      const request = Promise.all(keys.map(name => loaders[name]()))
        .then(parts => Object.assign({}, ...parts))
        .catch(error => {
          failed.add(key)
          console.warn('[3D] 캠퍼스 상세 모형을 받지 못해 기본 모형으로 표시합니다.', error)
          return null
        })
      requests.set(key, request)
    }
    return requests.get(key)
  }
}

export const loadCampusModels = modelLoader()
