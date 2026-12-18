import CompanyRevenue from '../ui/CompanyRevenue.jsx'
import './portfolio.css'
import ContractsPanel from '../ui/ContractsPanel.jsx'
import Upcoming from '../ui/Upcoming.jsx'
import { DataReview, useReview } from '../ui/DataReview.jsx'
import { money,schedule,sumAnnual } from '../data/revenue.js'
import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import PageShell from './PageShell.jsx'
import KpiBar from '../ui/KpiBar.jsx'
import TimelineSlider from '../ui/TimelineSlider.jsx'
import SiteNews from '../ui/SiteNews.jsx' // 캠퍼스 최근 소식 목록 (캠퍼스 패널과 같은 조각)
import PortfolioObserve from './PortfolioObserve.jsx' // 캠퍼스별 위성 사진·지역 규제 카드
import { useAppStore } from '../store/useAppStore.js'
import { useT, pickName } from '../i18n/useT.js'
import { siteMetrics } from '../data/loadSites.js'
import { styleOf } from '../data/statusStyle.js'
import { fmtMw } from '../data/format.js'
import { monthLabel } from '../data/timeline.js'
import { siteNewsAt } from '../data/siteNews.js'


export default function PortfolioPage() {
  const t = useT()
  const lang = useAppStore((s) => s.lang)
  const data = useAppStore((s) => s.data)
  const month = useAppStore((s) => s.month)
  const asOfMonth = useAppStore((s) => s.asOfMonth)
  const setPage = useAppStore((s) => s.setPage)
  const ko = lang === 'ko'
  const [tab,setTab]=useState(()=>useAppStore.getState().tour?1:0)
  const check=useReview()
  if (!data) return <PageShell><div className="page-loading">{t.loading}</div></PageShell>
  // 캠퍼스별 숫자: 확보 전력(계통 연결 용량) · AI 가동(고객 인수 포함) · 채굴 · 건설·시운전 · 계획 — 지금 고른 날짜 기준
  //   (채굴 열이 있어야 차일드레스처럼 채굴동이 남은 곳의 합이 확보 전력과 맞음)
  const rows = data.sites.map((s) => ({ site: s, m: siteMetrics(s), contracts:schedule(data,s) }))
  // 캠퍼스별 최근 소식: 표와 같은 순서, 지금 고른 달까지 소식이 있는 캠퍼스만
  //   제목의 'O월까지'는 기준일을 넘지 않음 (미래 날짜를 골라도 소식은 기준일까지의 실제 발표뿐)
  const news = rows.map(({ site: s }) => ({ site: s, items: siteNewsAt(s, month) })).filter((r) => r.items.length > 0)
  const newsUntil = monthLabel(Math.min(month, asOfMonth ?? month), lang)
  // 사이트 기준일보다 뒤에 나온 공시만 (파일이 예전 기준일로 만들어졌어도 지금 기준일로 다시 거름)
  const asOf = data.raw?.as_of
  const pending = (check?.pending ?? []).filter((p) => asOf && p.date > asOf)
  const open = (id) => { const st = useAppStore.getState(); st.enterSite3D(id) }
  return (
    <PageShell className="portfolio-page">
      <h1>{ko?'사업 현황':'Business overview'}</h1>
      <nav className="business-tabs">{(ko?['매출','캠퍼스','계약','예정 일정']:['Revenue','Campuses','Contracts','Upcoming']).map((label,i)=>
        <button key={i} aria-pressed={tab===i} onClick={()=>setTab(i)}>{label}</button>)}</nav>
      {pending.length > 0 && <p className="page-warn">{ko
        ? `기준일(${asOf}) 뒤 회사 공시 ${pending.length}건 (가장 최근 ${pending[0].date} · ${pending[0].form}) — 아래 숫자에는 아직 반영 전일 수 있어요 · `
        : `${pending.length} company filing${pending.length > 1 ? 's' : ''} after the as-of date ${asOf} (latest ${pending[0].date} · ${pending[0].form}) — the numbers below may not include ${pending.length > 1 ? 'them' : 'it'} yet · `}
        <button type="button" className="news-chart-btn" onClick={() => setPage('news')}>{ko ? '뉴스에서 보기' : 'See in News'}</button></p>}
      <div className="portfolio-timeline"><TimelineSlider /></div>
      {tab===0&&<CompanyRevenue data={data} lang={lang}/>}
      {tab===2&&<ContractsPanel/>}
      {tab===3&&<Upcoming/>}
      {tab===1&&<>
      <KpiBar mode="portfolio" />
      <p className="table-scroll-hint">{ko ? "표를 좌우로 밀어 AI 가동·채굴·건설·계획을 확인하세요." : "Swipe the table to see AI live, mining, construction and plans."}</p>
      <div className="pf-table-wrap" tabIndex={0} role="region" aria-label={ko ? "캠퍼스별 전력 현황" : "Campus power table"}>
        <table className="pf-table">
          <caption>{ko ? `캠퍼스별 · ${monthLabel(month, lang)} 기준 · 이름을 누르면 3D로 열림` : `By campus · as of ${monthLabel(month, lang)} · click a name to open it in 3D`}</caption>
          <thead><tr>
            <th>{ko ? '캠퍼스' : 'Campus'}</th><th>{ko ? '상태' : 'Status'}</th>
            <th>{ko ? '확보 전력' : 'Secured'}</th><th>{ko?'인수분 / 전체 연간 추정':'Accepted / total per year'}</th><th>{t.kpi2.ai}</th><th>{ko ? '채굴' : 'Mining'}</th><th>{t.kpi2.building}</th><th>{t.kpi.planned}</th>
          </tr></thead>
          <tbody>{rows.map(({ site: s, m, contracts }) => (
            <tr key={s.id}>
              <td><button type="button" onClick={() => open(s.id)}><b>{pickName(s, lang)}</b><ArrowUpRight size={11} aria-hidden="true" /></button><small>{s.country} · {s.region}</small></td>
              <td><span className="pf-status"><i style={{ background: styleOf(s.status).color }} />{t.status[s.status]}</span></td>
              <td>{s.grid_mw ? fmtMw(s.grid_mw) : '—'}</td>
              <td>{contracts.length?<button type="button" onClick={()=>{open(s.id);useAppStore.getState().setMode('revenue')}}>
                {money(sumAnnual(contracts.filter(c=>c.accepted)))} / {money(sumAnnual(contracts))} ↗</button>:'—'}</td>
              <td>{m.ai ? fmtMw(m.ai) : '—'}</td>
              <td>{m.mining ? fmtMw(m.mining) : '—'}</td>
              <td>{m.building ? fmtMw(m.building) : '—'}</td>
              {/* 계획 전력: 계통 미확보 계획만 있는 부지(레드뱅크)는 그 규모를 흐리게 (캠퍼스 패널·KPI 판과 같은 표현 — 합계엔 안 넣음) */}
              <td>{m.planned ? fmtMw(m.planned) : !s.grid_mw && s.planned?.mw
                ? <span className="pf-unsecured">{fmtMw(s.planned.mw)}<small>{ko ? '계통 미확보' : 'grid not secured'}</small></span>
                : '—'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="page-note">{ko
        ? '연간 추정은 건물에 배정한 계약 기준입니다. — 표시는 산정 보류입니다. 확보 전력 = 계통에 연결(또는 확보)한 용량. AI 가동에는 고객 인수 확인분 포함. 과거 날짜는 "그때 공개된 자료", 기준일 뒤는 회사 목표 기준의 전망입니다.'
        : 'Annual estimates use linked contracts. A dash marks unavailable values. Secured = grid capacity connected or secured. AI live includes customer-accepted capacity. Past dates show what was public then; dates after the as-of date follow company targets.'}</p>
      <PortfolioObserve sites={data.sites} month={month} restrictions={data.raw.restrictions} lang={lang} onOpen={open} />
      {news.length > 0 && <section className="pf-news" aria-labelledby="pf-news-title">
        <h3 id="pf-news-title">{ko ? `최근 소식 · ${newsUntil}까지` : `Recent news · through ${newsUntil}`}</h3>
        <div className="pf-news-grid">{news.map(({ site: s, items }) => (
          <section key={s.id} className="pf-news-site" aria-label={pickName(s, lang)}>
            <SiteNews items={items} lang={lang} title={<h4>{pickName(s, lang)}</h4>} />
          </section>
        ))}</div>
      </section>}
      </>}
      <DataReview report={check} ko={ko}/>
    </PageShell>
  )
}
