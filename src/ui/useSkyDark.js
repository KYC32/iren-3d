// 지금 3D 캠퍼스 배경의 하늘 — 캔버스 위 글자(제목·면책 문구) 색을 바꾸는 데 씀
//   지금(현지) 모드는 그 부지의 실제 해 높이를 따름 (1분마다 다시 확인): 지평선 4° 아래면 밤, 9° 아래면 노을
import { useEffect, useState } from 'react'
import { useAppStore, selectSelectedSite } from '../store/useAppStore.js'
import { sunPosition, toneOf } from '../scene/sun.js'

export function useSkyTone() {
  const mode = useAppStore((s) => s.skyMode)
  const surface = useAppStore((s) => s.surface)
  const site = useAppStore(selectSelectedSite)
  const [, setTick] = useState(0)
  useEffect(() => {
    if (mode !== 'live') return
    const id = setInterval(() => setTick((t) => t + 1), 60000)
    return () => clearInterval(id)
  }, [mode])
  if (surface !== '3d' || !site) return ''
  return toneOf(mode, mode === 'live' ? sunPosition(new Date(), site.lat, site.lng).elevation : 90)
}
export const useSkyDark = () => useSkyTone() === 'dark'
