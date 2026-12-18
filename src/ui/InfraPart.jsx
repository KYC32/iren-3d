import { useEffect, useState } from 'react'
import { loadInfraPart } from '../data/loadInfraPart.js'
import { useAppStore } from '../store/useAppStore.js'

// 요약을 받기 전에 메뉴를 연 경우에도 '기록 없음'으로 보이지 않게 한다.
export default function InfraPart({ part, children }) {
  const snapshot = useAppStore(s => s.data?.raw.snapshot)
  const ko = useAppStore(s => s.lang === 'ko')
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!snapshot) return
    let active = true
    loadInfraPart(snapshot, part).then(
      data => { if (active) setResult({ snapshot, part, data }) },
      () => { if (active) setResult({ snapshot, part, error: true }) },
    )
    return () => { active = false }
  }, [snapshot, part, attempt])

  if (!snapshot || result?.snapshot !== snapshot || result.part !== part) {
    return <p className="sp-empty" role="status">{ko ? '자료를 불러오는 중…' : 'Loading…'}</p>
  }
  if (result.error) return <div className="sp-empty" role="alert">
    <p>{ko ? '이 버전의 자료를 받지 못했습니다. 계속되면 새로고침해 주세요.' : 'Could not load this version. Reload the page if this continues.'}</p>
    <button type="button" onClick={() => { setResult(null); retry(n => n + 1) }}>{ko ? '다시 시도' : 'Retry'}</button>
  </div>
  return children(result.data)
}
