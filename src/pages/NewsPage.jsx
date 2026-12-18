// =============================================================
// NewsPage — IREN 뉴스 (#page=news): [회사 발표 | 언론 보도] 탭 + 종류/매체 칩 + 날짜별 목록
//   회사 발표 = SEC EDGAR 제출(보도자료·실적·공시·내부자) + iren.com 자료실 글(form 'WEB', 자동) + SEC 에 내지 않은 회사 공식 발표(사이트 기록 — companyNews.siteReleases)
//   언론 = Google 뉴스 검색 결과
//   데이터: public/data/news.json (GitHub Action 이 매일 갱신). 제목은 영문 원문이 기준
//   한국어 화면은 원문 아래에 기계 번역 한 줄 (public/data/news-ko.json — 숫자·금액·티커·고유명사 검사를 통과한 것만)
//     언론 탭만 (회사 발표 헤드라인은 공식 문장이라 옮기지 않음) · 회사 발표 중 서식 이름으로 만든 제목은 한국어 이름으로 (filingTitle)
// =============================================================
import './news.css'
import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, ChartLine } from 'lucide-react'
import PageShell from './PageShell.jsx'
import { useAppStore } from '../store/useAppStore.js'
import { useT } from '../i18n/useT.js'
import { loadNews } from '../data/loadFeeds.js'
import { KIND_LABEL, domainOf, itemLabels, filingsAfter, filingTitle, sortNews } from '../data/news.js'
import { siteReleases } from '../data/companyNews.js'

function RelatedSites({sites,item,ko}){
  const text=(item.title_en??item.title??'').toLowerCase()
  const links=sites.filter(s=>text.includes(s.name.toLowerCase()) ||
    (s.id.startsWith('sweetwater-') && /sweetwater(?! [12])|fisher county/.test(text)) ||
    (s.id==='childress' && /horizon [1-6]/.test(text)))
  return links.map(s=><button key={s.id} className="news-chart-btn" onClick={()=>{
    const st=useAppStore.getState()
    st.enterSite3D(s.id)
    st.setMode('progress')
  }}>{ko?s.name_ko:s.name} 3D ↗</button>)
}

const PAGE = 60 // 한 번에 보여 줄 항목 수 ("더 보기"로 늘림)

export default function NewsPage() {
  const t = useT()
  const lang = useAppStore((s) => s.lang)
  const setPage = useAppStore((s) => s.setPage)
  const raw = useAppStore((s) => s.data?.raw)           // 캠퍼스·회사 자료 (아직 못 받았으면 없음 — 그때는 SEC 제출만)
  const asOf = raw?.as_of   // 사이트 숫자의 기준일
  const ko = lang === 'ko'
  const [file, setFile] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('company')
  const [kinds, setKinds] = useState(new Set(['press', 'earnings', 'filing'])) // 내부자 거래는 기본 숨김
  const [source, setSource] = useState(null) // 언론 탭 매체 필터
  const [limit, setLimit] = useState(PAGE)
  const load = () => { setError(null); loadNews().then(setFile).catch((e) => setError(e.message)) }
  useEffect(load, [])
  // 기계 번역: 한국어 화면에서 언론 탭을 열 때만 받음 (없거나 실패하면 원문만 보임)
  const [koFile, setKoFile] = useState(null)
  useEffect(() => {
    if (!ko || tab !== 'press' || koFile) return
    fetch('/data/news-ko.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((f) => f && setKoFile(f)).catch(() => {})
  }, [ko, tab, koFile])
  // 원문 제목 → 번역 (같은 제목이 다른 기사 번호로 또 나와도 같은 번역을 씀)
  const koOf = useMemo(() => new Map(Object.values(koFile?.items ?? {}).map((v) => [v.src, v.ko])), [koFile])
  useEffect(() => setLimit(PAGE), [tab, kinds, source])

  // 회사 발표 = SEC 제출 + 사이트 기록의 회사 공식 발표 중 SEC 제출과 겹치지 않는 것 (GlobeNewswire·회사 X 로만 낸 발표)
  const companyItems = useMemo(() => (file ? sortNews([...file.company.items, ...siteReleases(raw, file.company.items)]) : []), [file, raw])
  const block = file?.[tab]
  // 기준일 뒤에 나온 회사 공시 = 사이트 숫자에 아직 반영 안 됐을 수 있는 것 → 줄마다 표시 + 목록 위 안내
  const pending = useMemo(() => new Set(filingsAfter(file?.company.items, asOf).map((x) => x.id)), [file, asOf])
  // 언론 탭: 매체별 건수 상위 6개를 칩으로
  const topSources = useMemo(() => {
    if (!file) return []
    const n = new Map()
    for (const it of file.press.items) n.set(it.source, (n.get(it.source) ?? 0) + 1)
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [file])
  const items = useMemo(() => {
    if (!block) return []
    return tab === 'company' ? companyItems.filter((i) => kinds.has(i.kind)) : block.items.filter((i) => !source || i.source === source)
  }, [block, companyItems, tab, kinds, source])
  // 날짜별 묶음. 같은 날 같은 제목(예: Form 4 가 7건)은 한 줄로 합치고 ×n 표시
  const groups = useMemo(() => {
    const out = []
    for (const it of items.slice(0, limit)) {
      const g = out.at(-1)
      if (g && g.date === it.date) {
        const same = g.items.find((x) => x.title === it.title && x.kind === it.kind)
        if (same) { same.count = (same.count ?? 1) + 1; continue }
        g.items.push({ ...it })
      } else out.push({ date: it.date, items: [{ ...it }] })
    }
    return out
  }, [items, limit])

  if (error) return <PageShell><p className="page-error">{t.news.loadError} — {error} <button className="lang-btn" onClick={load}>{t.stock.retry}</button></p></PageShell>
  if (!file) return <PageShell><div className="page-loading">{t.loading}</div></PageShell>

  const toggleKind = (k) => setKinds((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })
  return (
    <PageShell className="news-page">
      <h1>{ko?'뉴스·공시':'News & filings'}</h1>
      <div className="context-strip">
        <span>{ko?'자료 반영일':'Reviewed through'} {asOf??'—'}</span>
        <span>{ko?'최근 수집':'Last fetch'} {block.fetched_at?.slice(0,10)??'—'}</span>
        <button onClick={()=>useAppStore.getState().showHq('promises')}>{ko?'경영진 약속 확인':'Management commitments'} ↗</button>
      </div>
      <div className="tabs map-tabs" role="tablist">
        {['company', 'press'].map((k) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t.news[k]} <small>{k === 'company' ? companyItems.length : file[k].items.length}</small></button>)}
      </div>
      <div className="news-chips">
        {tab === 'company'
          ? Object.entries(KIND_LABEL).map(([k, l]) => <button key={k} className={`chip kind-${k}${kinds.has(k) ? ' on' : ''}`} aria-pressed={kinds.has(k)} onClick={() => toggleKind(k)}>{l[ko ? 'ko' : 'en']}</button>)
          : [<button key="all" className={`chip${!source ? ' on' : ''}`} aria-pressed={!source} onClick={() => setSource(null)}>{t.news.all}</button>,
            ...topSources.map(([s, n]) => <button key={s} className={`chip${source === s ? ' on' : ''}`} aria-pressed={source === s} onClick={() => setSource(source === s ? null : s)}>{s} <small>{n}</small></button>)]}
      </div>
      {!block.ok && <p className="page-warn">{block.error} · {t.news.stale}{block.fetched_at ? ` (${block.fetched_at.slice(0, 10)})` : ''}</p>}
      {tab === 'company' && pending.size > 0 && <p className="page-warn">{ko
        ? `기준일(${asOf}) 뒤 회사 공시 ${pending.size}건 — 캠퍼스·계약·지표 숫자에는 아직 반영 전일 수 있어요`
        : `${pending.size} company filing${pending.size > 1 ? 's' : ''} after the as-of date (${asOf}) — campus, contract and KPI numbers may not include ${pending.size > 1 ? 'them' : 'it'} yet`}</p>}
      {groups.length === 0 && <p className="up-hint">{t.news.empty}</p>}
      <ul className="news-list">
        {groups.map((g) => (
          <li key={g.date}>
            <h5>{g.date}</h5>
            {g.items.map((it) => (
              <div key={it.id} className="news-row">
                {tab === 'company' ? <span className={`basis kind-${it.kind}`}>{it.form === 'WEB' ? (ko ? '회사 글' : 'Company post') : KIND_LABEL[it.kind][ko ? 'ko' : 'en']}</span> : <span className="basis kind-press-media">{it.source}</span>}
                <div className="news-body">
                  {/* 제목: 원문 헤드라인 그대로 · 서식 이름으로 만든 제목(title_from 'form')만 한국어 화면에서 한국어 이름 */}
                  {/*   사이트 기록의 회사 발표(from 'site')는 공식 헤드라인이 없어 이 사이트가 정리한 문구 (아래 작은 줄에 그렇게 적음) */}
                  <a href={tab === 'company' ? it.url : it.link} target="_blank" rel="noreferrer">{it.from === 'site' ? (ko ? it.title_ko : it.title_en) : tab === 'company' && ko && it.title_from === 'form' ? filingTitle(it, 'ko') : it.title}{it.count > 1 && <> ×{it.count}</>} <ExternalLink size={11} aria-hidden="true" /></a>
                  {/* 원문 아래 기계 번역 한 줄 (원문이 기준 — 번역은 읽기를 돕는 보조) · 언론 탭만 */}
                  {tab === 'press' && ko && koOf.get(it.title) && <span className="news-ko">{koOf.get(it.title)}<em>기계 번역</em></span>}
                  <small>
                    {it.from === 'site'
                      ? <>{domainOf(it.url)} · {ko ? '회사 발표 · SEC 제출 없음 · 제목은 이 사이트가 정리' : 'company release · not filed with the SEC · summary by this site'}</>
                      : it.form === 'WEB'
                      ? <>iren.com · {ko ? '회사 누리집 글 · SEC 제출 없음' : 'company website post · not filed with the SEC'}</>
                      : tab === 'company'
                      ? <>sec.gov · {it.form}{it.title_from === 'form' && itemLabels(it.items, ko ? 'ko' : 'en').length > 0 && <> · {itemLabels(it.items, ko ? 'ko' : 'en').join(' · ')}</>}{it.title_from === 'exhibit' && ' · Exhibit 99.1'}</>
                      : domainOf(it.source_url || it.link)}
                    {tab === 'company' && pending.has(it.id) && <> · <span className="news-pending">{ko ? '기준일 뒤 · 미반영' : 'after as-of · not in site data yet'}</span></>}
                    {tab === 'company' && <> · <button className="news-chart-btn" onClick={() => setPage('stock', it.date)}><ChartLine size={11} aria-hidden="true" />{t.stock.showOnChart}</button></>}
                    <RelatedSites sites={raw?.sites??[]} item={it} ko={ko}/>
                  </small>
                </div>
              </div>
            ))}
          </li>
        ))}
      </ul>
      {items.length > limit && <button className="lang-btn news-more" onClick={() => setLimit((n) => n + PAGE)}>{t.news.more} ({items.length - limit})</button>}
      <p className="page-note">
        {tab === 'company' ? t.news.companyNote : t.news.pressNote} · {t.news.updated} {(block.fetched_at ?? file.fetched_at).slice(0, 10)} · <a href={block.source.url} target="_blank" rel="noreferrer">{block.source.name}</a> · {t.news.engNote}
      </p>
    </PageShell>
  )
}
