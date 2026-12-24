// 영상 위 자막: 축척 막대, 단계 이름, 그림 안내, 이름표. 영상에 새기지 않고 사이트가 그려서 말과 화면 크기에 맞춤
// 매 장 바뀌는 값은 React 를 거치지 않고 바로 씀. update(시각) 를 FilmPlayer 가 부름
import { useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { alphaAt, bars, coverBox, lengthText, placeTag, sideOf, smooth, tagAt } from './captions.js'

export default function FilmCaptions({ cut, lang, ref }) {
  const D = cut.captions, L = lang === 'en' ? 'en' : 'ko'
  const root = useRef(), size = useRef({ W: 0, H: 0 }), last = useRef(0), now = useRef(-1), sides = useRef([])
  const [say, setSay] = useState('')
  const show = (el, a) => { const v = a < 0.01 ? 0 : a; if (el.dataset.a !== String(v)) { el.dataset.a = v; el.style.opacity = v; el.style.visibility = v ? 'visible' : 'hidden' } }

  function update(t) {
    const el = root.current; if (!el) return
    last.current = t
    const { W, H } = size.current, box = coverBox(W, H, cut.aspect), tall = H > W, q = (s) => el.querySelectorAll(s)
    el.style.setProperty('--all', 1 - smooth(...D.off, t)) // 끝에서는 글자 뒤의 어두운 바탕도 함께 사라짐 (3D 로 이어질 때 밝기가 튀지 않게)
    bars(D, t, box.h, W * (tall ? 0.09 : 0.046)).forEach((b, i) => {
      const [line, text] = [q('.film-scale i')[i], q('.film-scale b')[i]]
      line.style.width = `${b.px}px`; show(line, b.line); show(text, b.text)
      const s = lengthText(D.units, b.n, L); if (text.textContent !== s) text.textContent = s
    })
    q('.film-line').forEach((n, i) => show(n, alphaAt(D.lines[i].t, t)))
    q('.film-src').forEach((n, i) => show(n, alphaAt(D.notes[i].t, t)))
    q('.film-tag').forEach((n, i) => {
      const p = tagAt(D.tags[i], t); if (!p) return show(n, 0)
      const [lead, dot, text] = n.children, edge = { side: tall ? 14 : 28, top: 84 }, width = text.offsetWidth
      const side = (sides.current[i] ??= sideOf(D.tags[i], box, W, width, edge, tall)), c = placeTag(p, D.tags[i].off, box, W, H, width, edge, tall, side)
      show(n, c.a)
      lead.firstChild.setAttribute('d', `M${c.X} ${c.Y}L${c.x} ${c.y}h${c.s * 12}`)
      dot.style.transform = `translate(${c.X}px,${c.Y}px)`
      text.style.transform = `translate(${c.s > 0 ? c.x + 20 : c.x - 20 - width}px,${c.y}px) translateY(-50%)`
    })
    const i = D.lines.findIndex((l) => l[L].length > 1 && t > l.t[1] && t < l.t[2]) // 화면을 읽어 주는 기능에는 단계 이름만 한 번씩
    if (i >= 0 && i !== now.current) { now.current = i; setSay(D.lines[i][L].join(', ')) }
  }
  useImperativeHandle(ref, () => ({ update }))
  useLayoutEffect(() => {
    const fit = () => { size.current = { W: root.current.clientWidth, H: root.current.clientHeight }; now.current = -1; sides.current = []; update(last.current) }
    fit(); const ro = new ResizeObserver(fit); ro.observe(root.current); return () => ro.disconnect()
  }, [cut, lang])

  return <div className="film-cap" ref={root}>
    <div aria-hidden="true">
      {D.tags.map((g, i) => <div className="film-tag" key={i}><svg><path /></svg><i /><span>{g[L]}</span></div>)}
      <div className="film-foot">
        <div className="film-lines">{D.lines.map((l, i) => <div className="film-line" key={i}><strong>{l[L][0]}</strong><p>{l[L].slice(1).map((s) => <span key={s}>{s}</span>)}</p></div>)}</div>
        <div className="film-left">
          <div className="film-scale"><i /><i /><b /><b /></div>
          <div className="film-srcs">{D.notes.map((l, i) => <p className="film-src" key={i}>{l[L].map((s) => <span key={s}>{s}</span>)}</p>)}</div>
        </div>
      </div>
    </div>
    <p className="film-say" aria-live="polite">{say}</p>
  </div>
}
