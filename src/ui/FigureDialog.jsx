// Study and the campus panel share a single viewer. Heavy models only load on demand.
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Box, PencilRuler, X } from 'lucide-react'
import './figureDialog.css'

const HorizonViewer = lazy(() => import('../scene/viewer/HorizonViewer.jsx'))
const rackEn = new URL('../../scripts/anatomy/rack/rack-light.html', import.meta.url).href

const titles = {
  film: ['지구에서 원자까지', 'From Earth to the atom'],
  rack: ['GPU와 서버 랙', 'GPU and server rack'],
  'power-block': ['매켄지 · 공랭식 데이터홀', 'Mackenzie · Air-cooled hall'],
  'horizon-hall': ['Horizon · 액체냉각 데이터홀', 'Horizon · Liquid-cooled hall'],
  'sweetwater-1': ['스위트워터 1 · 변전소와 송전망', 'Sweetwater 1 · Grid and substation'],
  revenue: ['공정과 매출', 'Construction and revenue'],
}

// Preserve the current camera and selection while a rack is being inspected.
function HallModel({ lang }) {
  const [rackOpen, setRackOpen] = useState(false)
  return <>
    <HorizonViewer lang={lang} paused={rackOpen} onRack={() => setRackOpen(true)} />
    <FigureDialog name={rackOpen ? 'rack' : null} lang={lang} onClose={() => setRackOpen(false)} />
  </>
}

export default function FigureDialog({ name, lang, view, mode, onMode, onClose, heading, children, footer }) {
  const ko = lang === 'ko'
  const dialog = useRef(null)
  useEffect(() => {
    const d = dialog.current
    if (name && !d.open) d.showModal()
    if (!name && d.open) d.close()
  }, [name])
  const hall = name === 'horizon-hall'
  const show3d = hall && mode === '3d'
  const src = name === 'rack' ? (ko ? '/rack.html' : rackEn)
    : name && !show3d && !children ? `/figures/${name}.${ko ? 'ko' : 'en'}.html${view ? '#' + view : ''}` : null
  const title = heading ?? titles[name]?.[ko ? 0 : 1] ?? name
  return (
    <dialog ref={dialog} className="facts-figure" aria-label={title} onCancel={e => { e.preventDefault(); e.stopPropagation(); onClose() }}>
      <div className="facts-figure-head">
        <b>{title}</b>
        {hall && (
          <div className="facts-figure-tabs" role="group" aria-label={ko ? '보기' : 'View'}>
            <button type="button" aria-pressed={show3d} onClick={() => onMode('3d')}>
              <Box size={15} aria-hidden="true" />{ko ? '내부 3D' : 'Inside in 3D'}
            </button>
            <button type="button" aria-pressed={!show3d} onClick={() => onMode('figure')}>
              <PencilRuler size={15} aria-hidden="true" />{ko ? '전기·냉각 도해' : 'Power & cooling'}
            </button>
          </div>
        )}
        {src && <a href={src} target="_blank" rel="noreferrer">{ko ? '새 창' : 'New tab'}<ArrowUpRight size={12} aria-hidden="true" /></a>}
        <button type="button" autoFocus onClick={onClose} aria-label={ko ? '닫기' : 'Close'}><X size={20} aria-hidden="true" /></button>
      </div>
      {src && <iframe key={src} src={src} title={title} />}
      {show3d && (
        <Suspense fallback={<div className="facts-figure-wait">{ko ? '3D 모형 화면을 여는 중…' : 'Opening the 3D model…'}</div>}>
          <HallModel lang={lang} />
        </Suspense>
      )}
      {children}
      {footer}
    </dialog>
  )
}
