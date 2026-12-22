// Interaction schedule for one document. Called from an ego-browser round with a
// configured page. The plan runs inside the page so serial CDP round trips do not
// stretch it. Needs a build from scripts/quality/build.mjs.
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

// 2 s idle, 30 s drag (PART 02 path: 12% width, 6 cycles, 300 moves), 5 s idle,
// 10 short drags (1.5 s) each followed by 1.5 s idle, 3 wheel bursts with 1.5 s idle.
export const PLAN = { lead: 2000, long: 300, idle: 5000, shorts: 10, short: 15, rest: 1500, wheels: 3, wheel: 5, wheelGap: 50 }

function schedule({ mobile, hq, plan }) {
  const canvas = document.querySelector('.canvas-wrap canvas')
  const x = Math.round(innerWidth * (hq ? 0.24 : 0.4)), y = Math.round(innerHeight * 0.48)
  if (document.elementFromPoint(x, y) !== canvas) throw Error('Obstructed canvas')
  const start = window.__iren.begin().start
  window.__quality.begin()
  window.irenQuality = null
  const marks = []
  let lastX = x, lag = 0
  const pointer = (type, clientX) => {
    canvas.dispatchEvent(new PointerEvent(type, { pointerId: 12, isPrimary: true, clientX, clientY: y,
      movementX: clientX - lastX, bubbles: true, cancelable: true,
      buttons: type === 'pointerup' ? 0 : 1, button: type === 'pointermove' ? -1 : 0,
      pointerType: mobile ? 'touch' : 'mouse' }))
    lastX = clientX
  }
  // Absolute due times avoid drift. Each step is [offset ms, action].
  const steps = []
  let at = plan.lead
  const drag = (moves, phase) => {
    steps.push([at, () => { pointer('pointerdown', x); marks.push({ type: 'down', phase, t: performance.now() }) }])
    for (let i = 1; i <= moves; i++) {
      at += 100
      steps.push([at, () => pointer('pointermove', Math.round(x + innerWidth * 0.12 * Math.sin(2 * Math.PI * i / 50)))])
    }
    at += 100
    steps.push([at, () => { pointer('pointerup', lastX); marks.push({ type: 'up', phase, t: performance.now() }) }])
  }
  drag(plan.long, 'long')
  at += plan.idle
  for (let n = 0; n < plan.shorts; n++) { drag(plan.short, 'short'); at += plan.rest }
  for (let n = 0; n < plan.wheels; n++) {
    for (let i = 0; i < plan.wheel; i++) {
      steps.push([at, () => canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: i % 2 ? 100 : -100,
        clientX: x, clientY: y, bubbles: true, cancelable: true }))])
      at += plan.wheelGap
    }
    steps.push([at, () => marks.push({ type: 'wheel', t: performance.now() })])
    at += plan.rest
  }
  const total = at
  let i = 0
  const next = () => {
    if (i === steps.length) {
      setTimeout(() => {
        const frames = window.__iren.end().frames
        const quality = window.__quality.end()
        window.irenQuality = { start, total, frames, ...quality, marks, maxLag: lag, visible: !document.hidden }
      }, Math.max(0, start + total + 500 - performance.now()))
      return
    }
    const [offset, act] = steps[i]
    setTimeout(() => {
      lag = Math.max(lag, performance.now() - (start + offset))
      act(); i++; next()
    }, Math.max(0, Math.ceil(start + offset - performance.now())))
  }
  next()
  return { start, total }
}

export async function interaction(page, { mobile, hq, plan = PLAN, timeout = 150_000 }) {
  const { start, total } = await page.evaluate(schedule, { mobile, hq, plan })
  const deadline = Date.now() + timeout
  while (!await page.evaluate(() => !!window.irenQuality)) {
    if (Date.now() >= deadline) throw Error('Interaction plan did not finish')
    await pause(500)
  }
  const record = await page.evaluate(() => { const r = window.irenQuality; delete window.irenQuality; return r })
  if (!record.visible) throw Error('Document hidden during plan')
  return { ...record, start, total }
}
