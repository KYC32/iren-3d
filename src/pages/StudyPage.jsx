import { useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAppStore } from '../store/useAppStore.js'
import { lessons } from '../store/hashState.js'
import { money, schedule } from '../data/revenue.js'
import { monthLabel } from '../data/timeline.js'
import FigureDialog from '../ui/FigureDialog.jsx'
import PageShell from './PageShell.jsx'
import FilmLesson from './FilmLesson.jsx'
import './study.css'

const topics = {
  film: {
    figure: 'film', image: '/study/film.jpg', type: ['영상', 'Film'],
    title: ['지구에서 원자까지', 'From Earth to the atom'],
    question: ['데이터센터로 들어가 원자까지 다가가면 무엇이 보일까?', 'What do you see on the way into a data center, down to the atoms?'],
  },
  gpu: {
    figure: 'rack', image: '/boot/gpu-open.avif', type: ['분해도', 'Exploded view'],
    title: ['GPU와 서버 랙', 'GPU and server rack'],
    question: ['서버 랙 안에 GPU가 어떻게 들어갈까?', 'How do individual chips fit into a server rack?'],
  },
  horizon: {
    figure: 'horizon-hall', image: '/study/horizon.jpg', type: ['3D 모형', '3D model'],
    title: ['Horizon 데이터홀 내부', 'Inside a Horizon data hall'],
    question: ['랙 사이로 들어가면 무엇이 보일까?', 'What can you see from the rack aisle?'],
  },
  cooling: {
    figure: 'horizon-hall', image: '/study/cooling.jpg',
    title: ['전기와 액체냉각', 'Power and liquid cooling'],
    question: ['랙에 전기가 들어오고 열이 빠져나가는 길은?', 'How does power reach a rack and heat leave it?'],
  },
  air: {
    figure: 'power-block', image: '/study/air.jpg',
    title: ['매켄지 공랭식 데이터홀', 'Air cooling at Mackenzie'],
    question: ['공기로 서버를 식히는 홀은 구조가 어떻게 다를까?', 'How is an air-cooled server hall laid out?'],
  },
  power: {
    figure: 'sweetwater-1', image: '/study/power.jpg',
    title: ['스위트워터 변전소와 송전망', 'Sweetwater substation and grid'],
    question: ['송전선에서 홀까지 전기는 어떤 길을 거칠까?', 'How does electricity travel from the grid to the hall?'],
  },
  revenue: {
    figure: 'revenue', image: '/media/iren/childress-interior.avif', type: ['계산 예시', 'Calculator'],
    title: ['공정과 매출', 'Construction and revenue'],
    question: ['고객 인수가 늦어지면 분기 매출은 얼마나 달라질까?', 'How does a later acceptance date change quarterly revenue?'],
  },
}

function RevenueLesson({ lang }) {
  const ko = lang === 'ko'
  const { data, loadError, enterSite3D, setMode, selectBuilding } = useAppStore()
  const [months, setMonths] = useState(2)
  const site = data?.sites.find(s => s.id === 'childress')
  const row = site && schedule(data, site).find(r => r.contract.id === 'microsoft-2025' && r.b.id === 'horizon-2')
  const visit = () => {
    enterSite3D(site.id)
    setMode('revenue')
    selectBuilding(row.b.id, true)
  }
  return <div className="study-example">
    <article>
      <h2>{ko ? '공사가 끝나면 매출도 바로 생길까?' : 'When does a finished hall start earning revenue?'}</h2>
      <p>{ko ? '건물의 공정률은 공사가 어디까지 진행됐는지 보여 줍니다. 이 예시에서는 GPU 설치와 시운전을 마치고 고객이 인수한 뒤부터 서비스 매출을 계산합니다.'
        : 'Construction progress tracks physical work. This example counts service revenue after GPU installation, commissioning and customer acceptance.'}</p>
      {!row ? <p role="status">{loadError ? (ko ? '계약 자료를 불러오지 못했습니다.' : 'Contract data unavailable.')
        : data ? (ko ? monthLabel(data.month, lang)+' 기준으로 공개된 Horizon 2 계약 자료가 없습니다.' : 'No public Horizon 2 contract for '+monthLabel(data.month, lang)+'.')
        : (ko ? '계약 자료를 불러오는 중…' : 'Loading contract data…')}</p>
      : <>
        <h3>Childress · Horizon 2</h3>
        <p>{ko ? 'Microsoft 계약 금액을 계약 연수로 나눈 뒤, 전체 IT 전력에서 이 홀이 차지하는 비율을 곱합니다.'
          : 'Divide the Microsoft contract value by its term, then multiply by this hall’s share of the contracted IT capacity.'}</p>
        <p className="study-equation">{money(row.contract.value_usd_bn*1000)} ÷ {row.contract.term_years}{ko ? '년' : ' years'} × ({row.b.it_mw} / {row.contract.it_mw} MW IT) = <b>{money(row.usdM)} / {ko ? '년' : 'year'}</b></p>
        <fieldset>
          <legend>{ko ? '한 분기 중 정상 가동한 기간' : 'Months at full service in a quarter'}</legend>
          {[0,1,2,3].map(n => <button key={n} aria-pressed={n === months} onClick={() => setMonths(n)}>
            {n}{ko ? '개월' : ' mo'}
          </button>)}
        </fieldset>
        <div className="study-result" role="status">
          <span>{ko ? '분기 매출 예시' : 'Illustrative quarterly revenue'} · {money(row.usdM)} × {months}/12</span>
          <strong>{money(row.usdM * months / 12)}</strong>
        </div>
        <p>{ko ? '월별 매출이 같다고 가정한 학습용 추정치입니다. 실제 회계상 매출은 회사 실적에서 확인하세요. 캠퍼스의 분기별 추정치는 가동 일수를 반영합니다.'
          : 'This illustration assumes equal monthly revenue. See reported results for recognized revenue. The campus model prorates by service days.'}</p>
        <a href={row.contract.source} target="_blank" rel="noreferrer">{ko ? 'IREN 계약 발표 원문 ↗' : 'IREN contract announcement ↗'}</a>
        <button className="study-visit" onClick={visit}>{ko ? 'Horizon 2 매출 화면 열기' : 'Explore Horizon 2 revenue'} <ArrowRight size={16}/></button>
      </>}
    </article>
  </div>
}

export default function StudyPage() {
  const { lang, lesson, setLesson, data, enterSite3D, setMode } = useAppStore()
  const ko = lang === 'ko', l = ko ? 0 : 1
  const current = topics[lesson]
  const index = lessons.indexOf(lesson)
  const next = lessons[index + 1]
  const close = () => setLesson(null)
  return <PageShell className="study-page">
    <header className="study-intro">
      <h1>Study</h1>
      <p>{ko ? 'GPU 한 개에서 데이터센터 매출까지' : 'From a single GPU to data center revenue'}</p>
    </header>
    <ol className="study-list">
      {lessons.map((id, i) => {
        const topic = topics[id]
        return <li key={id}>
          <button className="study-topic" onClick={() => setLesson(id)} aria-haspopup="dialog">
            <span className="study-number">{String(i+1).padStart(2,'0')}</span>
            <img src={topic.image} width="120" height="80" alt=""/>
            <span className="study-title"><b>{topic.title[l]}</b><span>{topic.question[l]}</span></span>
            <span className="study-type">{topic.type?.[l] ?? (ko ? '도해' : 'Diagram')}</span>
            <ChevronRight size={17} aria-hidden="true"/>
          </button>
        </li>
      })}
    </ol>
    <section className="study-power">
      <h2>{ko?'전력이 매출이 되기까지':'From power to revenue'}</h2>
      <p>{ko?'초록색 선은 통전이 확인된 구간입니다. 변전소가 켜져도 건물을 완공하고 고객이 인수해야 계약에 따른 서비스가 시작됩니다.':'Green lines show confirmed energization. A powered substation alone cannot deliver cloud service. The hall must be ready and the customer must accept it.'}</p>
      <div>{[
        ['sweetwater-2','progress','계통 확보','Grid secured'],
        ['sweetwater-1','progress','변전소 통전','Energization'],
        ['childress','revenue','인수와 매출','Acceptance & revenue']
      ].map(([id,mode,k,e],i)=>{
        const site=data?.sites.find(s=>s.id===id)
        return site&&<button key={id} onClick={()=>{enterSite3D(id);setMode(mode);useAppStore.getState().setCampusPanelCollapsed(false)}}>
          <small>0{i+1}　{ko?k:e}</small><b>{ko?site.name_ko:site.name} ↗</b>
        </button>
      })}</div>
    </section>
    <FigureDialog name={current?.figure} lang={lang} mode={lesson === 'horizon' ? '3d' : 'figure'}
      onMode={mode => setLesson(mode === '3d' ? 'horizon' : 'cooling')} onClose={close}
      footer={current && <div className="study-pager">
        <button onClick={close}><ChevronLeft size={16}/>{ko ? '목록' : 'Study'}</button>
        <span>{index+1} / {lessons.length}</span>
        {next && <button onClick={() => setLesson(next)}>{ko ? '다음' : 'Next'} · {topics[next].title[l]}<ChevronRight size={16}/></button>}
      </div>}>
      {lesson === 'film' && <FilmLesson lang={lang}/>}
      {lesson === 'revenue' && <RevenueLesson lang={lang}/>}
    </FigureDialog>
  </PageShell>
}
