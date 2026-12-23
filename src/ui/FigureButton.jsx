import { useState } from 'react'
import { Box } from 'lucide-react'
import FigureDialog from './FigureDialog.jsx'
import { figureIcon } from './figureIcons.js'

const drawingLabels = {
  'horizon-hall': ['전기·냉각 도해', 'Power & cooling'],
  'power-block': ['공랭 홀과 전력 경로', 'Air-cooled hall & power'],
  'sweetwater-1': ['변전소와 전력 경로', 'Substation & power'],
}

// SiteFacts opens its original observation view. Building details offer only available views.
export default function FigureButton({ name, lang, label, view, building }) {
  const [mode, setMode] = useState(null)
  const Icon = figureIcon(name)
  const ko = lang === 'ko'
  const hall = name === 'horizon-hall'
  const construction = building?.status === 'under_construction'
  const heading = hall && building
    ? building.name + ' · ' + (construction
      ? (ko ? '완공 후 예시' : 'Illustrative completed hall')
      : (ko ? '액체냉각 데이터홀' : 'Liquid-cooled hall'))
    : undefined
  const drawing = drawingLabels[name]?.[ko ? 0 : 1]
  return <>
    {building ? <div className="building-views">
      {hall && <button type="button" onClick={() => setMode('3d')} aria-haspopup="dialog">
        <Box size={16} aria-hidden="true" />{ko ? '내부 3D 보기' : 'Inside in 3D'}
      </button>}
      <button type="button" onClick={() => setMode('figure')} aria-haspopup="dialog">
        <Icon size={16} aria-hidden="true" />{drawing}
      </button>
      {hall && <small>{construction
        ? (ko ? '공사 중인 건물입니다. 3D는 완공 후 홀 3동 중 1동의 예시입니다.' : 'Under construction. The model shows an example of one of its three finished halls.')
        : (ko ? '3D와 도해는 홀 3동 중 1동을 보여 줍니다. 설비 배치와 랙 수는 예시입니다.' : 'The model and drawing show one of its three halls. Equipment layout and rack counts are illustrative.')}</small>}
    </div> : <button className="facts-figure-btn" type="button" onClick={() => setMode('figure')} aria-haspopup="dialog">
      <Icon size={14} aria-hidden="true" />{label}
    </button>}
    <FigureDialog name={mode ? name : null} lang={lang} heading={heading} view={view} mode={mode} onMode={setMode} onClose={() => setMode(null)} />
  </>
}
