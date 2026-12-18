// 현재 언어(store.lang)에 맞는 문자열 사전을 돌려주는 훅.
// 사용법: const t = useT();  t.kpi.operating
import { useAppStore } from '../store/useAppStore.js'

export function useT() {
  return useAppStore((s) => s.dictionary)
}

// 사이트/건물처럼 "name_ko" 가 있을 때 언어에 맞는 이름을 고릅니다.
export function pickName(obj, lang) {
  if (lang === 'ko' && obj.name_ko) return obj.name_ko
  return obj.name
}
