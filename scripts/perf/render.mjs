import { appendFileSync } from 'node:fs'
import { configure, profiles, routes } from './measure.mjs'
import { drop, frameStats } from './frames.mjs'

const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const nameOf = key => key === 'hq' ? 'hq' : 'site-' + (key === 'night' ? 'childress' : key)
const save = (file, row) => appendFileSync(file, JSON.stringify(row) + '\n')

async function waitScene(page, key, phase) {
  await page.waitForFunction(({ name, phase }) => {
    const p = window.__iren?.page
    return p?.name === name && !!p[phase] && !document.hidden
  }, { name: nameOf(key), phase }, { timeout: 25_000 })
}

async function pointer(page, profile, key) {
  const { width, height, mobile } = profiles[profile]
  const y = Math.round(height * 0.48)
  // Sydney's CEO cards overlap the normal center.
  const center = Math.round(width * (key === 'hq' ? 0.24 : 0.4))
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [center, y])
  if (hit !== 'CANVAS') throw Error('Obstructed control target: ' + hit)
  return async (phase, offset = 0) => {
    const x = Math.round(center + offset * width * 0.12)
    if (mobile) {
      const type = ['touchStart', 'touchMove', 'touchEnd'][phase]
      await page.cdp('Input.dispatchTouchEvent', { type, touchPoints: phase === 2 ? [] : [{ x, y, id: 1 }] })
    } else {
      const type = ['mousePressed', 'mouseMoved', 'mouseReleased'][phase]
      await page.cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: phase === 2 ? 0 : 1, clickCount: 1 })
    }
  }
}

async function firstInput(page, profile, key) {
  await waitScene(page, key, 'interactive')
  const move = await pointer(page, profile, key)
  await move(0)
  try {
    await move(1, 0.7)
    await waitScene(page, key, 'response')
  } finally { await move(2, 0.7) }
  await waitScene(page, key, 'detail')
  return page.evaluate(() => {
    const { page, cpu, last, memory } = window.__iren
    return { ...page, cpu, last, memory: memory(), fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
      size: [innerWidth, innerHeight, devicePixelRatio], clock: new Date().toISOString(), hash: location.hash }
  })
}

// A second, identical external counter on both builds. A tick must draw to the
// default framebuffer. Shadow/depth-only and empty animation ticks cannot count.
function startDrawCounter({ mobile, hq }) {
  const proto = WebGL2RenderingContext.prototype
  const canvas = document.querySelector('.canvas-wrap canvas')
  const x = Math.round(innerWidth * (hq ? 0.24 : 0.4)), y = Math.round(innerHeight * 0.48)
  if (document.elementFromPoint(x, y) !== canvas) throw Error('Obstructed canvas')
  const original = {}
  const frames = []
  const targets = new WeakMap()
  for (const key of ['bindFramebuffer', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    original[key] = proto[key]
    proto[key] = function (...args) {
      const result = original[key].apply(this, args)
      if (key === 'bindFramebuffer') {
        if (args[0] !== this.READ_FRAMEBUFFER) targets.set(this, args[1])
      } else if (!targets.get(this) && this.canvas === canvas) {
        const tick = document.timeline.currentTime
        if (frames.at(-1)?.tick !== tick) frames.push({ tick, t: performance.now() })
      }
      return result
    }
  }
  const begin = window.__iren?.begin() ?? { start: performance.now() }
  // Schedule inside the page. Serial CDP round trips can stretch a 30 s
  // trajectory by seconds. The first-input test above still uses real CDP input.
  window.irenTrace = null
  let lastX = x, lag = 0, i = 0
  const send = (type, clientX) => {
    canvas.dispatchEvent(new PointerEvent(type, { pointerId: 11, isPrimary: true,
      clientX, clientY: y, movementX: clientX - lastX, bubbles: true, cancelable: true,
      buttons: type === 'pointerup' ? 0 : 1, button: type === 'pointermove' ? -1 : 0,
      pointerType: mobile ? 'touch' : 'mouse' }))
    lastX = clientX
  }
  const schedule = () => {
    const due = begin.start + 100 * (i + 1)
    setTimeout(() => {
      lag = Math.max(lag, performance.now() - due)
      i++
      send('pointermove', Math.round(x + innerWidth * 0.12 * Math.sin(2 * Math.PI * i / 50)))
      if (i < 300) schedule()
      else finish()
    }, Math.max(0, Math.ceil(due - performance.now())))
  }
  function finish() {
    if (performance.now() - begin.start < 30_000) { setTimeout(finish, 1); return }
    send('pointerup', x)
    Object.assign(proto, original)
    const result = window.__iren?.end()
    window.irenTrace = { frames, result, end: performance.now(), visible: !document.hidden, maxLag: lag }
  }
  send('pointerdown', x)
  schedule()
  return begin
}

async function gesture(page, profile, key) {
  const begin = await page.evaluate(startDrawCounter, { mobile: profiles[profile].mobile, hq: key === 'hq' })
  // A single long browser wait can block the other pages' commands for
  // 30 seconds. Release the bridge between checks so lanes can start together.
  const deadline = performance.now() + 45_000
  while (!await page.evaluate(() => !!window.irenTrace)) {
    if (performance.now() >= deadline) throw Error('Gesture did not finish')
    await pause(500)
  }
  const { frames, result, end, visible, maxLag } = await page.evaluate(() => {
    const trace = window.irenTrace
    delete window.irenTrace
    return trace
  })
  if (!visible || end - begin.start < 30_000) throw Error('Incomplete window')
  const controls = result ? result.controls - begin.controls : null
  if (controls === 0) throw Error('No camera control event')
  return { start: begin.start, duration: end - begin.start, controls, maxLag,
    display: frameStats(frames, begin.start), draws: frames,
    renderer: result ? frameStats(result.frames, begin.start) : null, frames: result?.frames }
}

async function memory(page) {
  const heap = await page.cdp('Runtime.getHeapUsage')
  return { heap, ...await page.evaluate(() => ({ t: performance.now(), ...window.__iren.memory() })) }
}

async function cycles(page, record) {
  await waitScene(page, 'childress', 'detail')
  await pause(1500)
  record({ cycle: 0, key: 'childress', memory: await memory(page) })
  for (let cycle = 1; cycle <= 10; cycle++) {
    for (const key of ['sweetwater-1', 'prince-george', 'hq', 'childress']) {
      const hash = key === 'childress' ? '#site=childress&surface=3d' : routes[key].slice(1)
      await page.evaluate(value => { location.hash = value }, hash)
      await waitScene(page, key, 'detail')
      await pause(key === 'childress' ? 1500 : 450)
      record({ cycle, key, memory: await memory(page) })
    }
  }
  await pause(15_000)
  record({ cycle: 10, key: 'childress', settled: true, memory: await memory(page) })
}

async function trial(page, profile, config, key, index) {
  const { origin, task, output } = config
  const record = data => save(output, { task, profile, key, index, ...data })
  await page.goto('about:blank')
  await page.cdp('Network.setCacheDisabled', { cacheDisabled: true })
  await page.goto(origin + routes[key])
  if (task === 'render') {
    record(await firstInput(page, profile, key))
  } else if (task === 'cycles') {
    await cycles(page, record)
  } else {
    if (task === 'plain') {
      await page.waitForFunction(() => !window.__iren && performance.getEntriesByType('resource')
        .some(e => e.name.endsWith('horizon-hall.glb.gz')))
    } else await waitScene(page, key, 'detail')
    await page.waitForFunction(() => performance.now() >= 10_000, undefined, { timeout: 20_000 })
    const before = await gesture(page, profile, key)
    record({ phase: 'initial', ...before })
    if (task === 'soak') {
      // Keep the same scene running and use the page clock, not a fixed host delay.
      while (await page.evaluate(t => performance.now() < t, before.start + 300_000)) await pause(500)
      const after = await gesture(page, profile, key)
      const gap = after.start - before.start
      if (gap < 300_000 || gap > 301_000) throw Error('Invalid five minute interval: ' + gap)
      record({ phase: 'fiveMinutes', ...after, drop: drop(before.display, after.display) })
    }
  }
  console.log(task, key, profile, index, 'ok')
}

export async function run(task, config) {
  const pages = config.lanes.map(([l, profile]) => ({ page: task.page(l), profile }))
  const cleanup = []
  try {
    for (const { page, profile } of pages) cleanup.push(await configure(page, profile))
    for (const key of config.keys) for (let i = 0; i < config.runs; i++) {
      const runs = await Promise.allSettled(pages.map(({ page, profile }) => trial(page, profile, config, key, i)))
      for (const result of runs) if (result.status === 'rejected') throw result.reason
    }
  } finally {
    await Promise.all(cleanup.map(fn => fn()))
  }
}
