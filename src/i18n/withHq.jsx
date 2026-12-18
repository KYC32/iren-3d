import { useEffect } from 'react'
import { useAppStore } from '../store/useAppStore.js'

// 본사·약속 카드에서만 필요하다. 같은 화면의 여러 카드가 한 요청을 공유한다.
export function withHq(Component) {
  return function Localized(props) {
    const h = useAppStore(s => s.hqDictionary)
    useEffect(() => useAppStore.getState().watchHq(), [])
    return h ? <Component {...props} h={h} /> : null
  }
}
