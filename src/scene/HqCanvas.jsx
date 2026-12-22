import { createContext, useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'

// 본사 화면을 떠나도 유지되는 렌더러별 수명. 실제 외벽 코드는 HqView에서만 불러온다.
export const HqOwner = createContext(null)

export default function HqCanvas({ children }) {
  const gl = useThree(s => s.gl)
  // kept: 프로그램 키마다 그 프로그램을 쓴 본사 재질 하나 (다음 방문의 셰이더 재컴파일을 피함)
  const owner = useMemo(() => ({ gl, kept: new Map() }), [gl])
  useEffect(() => {
    owner.active = true
    return () => {
      owner.active = false
      queueMicrotask(() => {
        if (!owner.active) {
          owner.current?.release()
          owner.current = null
          for (const material of new Set(owner.kept.values())) material.dispose()
          owner.kept.clear()
        }
      })
    }
  }, [owner])
  return <HqOwner.Provider value={owner}>{children}</HqOwner.Provider>
}
