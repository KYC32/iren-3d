// 영상 자막 시험 — 자막 숫자가 지금 자료와 같은지 (예전엔 글로 박아 둬서 '9개 사이트'·'2026.10.06 기준'이 낡았음)
import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { buildCards, NARRATION, OG_CARD, SHOTS, DURATION } from './storyboard.js'
import { buildInfra } from '../../scripts/build-data.mjs'
import { viewInfra, asOfMonth } from '../data/view.js'
import { totalsAt, powerAt, siteMetricsAt, monthLabel, toMonth } from '../data/timeline.js'
import { latestMetric } from '../data/reportedMetrics.js'
import { campusStatus, statusNames } from '../ui/campusStatus.js'
import koText from '../i18n/ko.json'
import enText from '../i18n/en.json'

const raw = buildInfra()
const m = asOfMonth(raw.as_of)
const data = viewInfra(raw, m)
const total = totalsAt(data.observedRaw ?? data.raw, m)
const site = (id) => raw.sites.find((s) => s.id === id)
const view = (id) => data.sites.find((s) => s.id === id)   // 사이트 화면이 쓰는 확인 기록 상태
const text = (c) => [c.title, c.sub, c.text, c.note, ...(c.stats ?? [])].filter(Boolean).join(' ')

describe('buildCards — 자료로 만든 자막', () => {
  const ko = buildCards(data, 'ko', koText.status)
  const en = buildCards(data, 'en', enText.status)
  it('첫 제목의 사이트 수·확보 전력이 지금 자료와 같음', () => {
    expect(ko[0].sub).toContain(`${total.sites}개 사이트`)
    expect(ko[0].sub).toContain(`${Math.round(total.secured / 100) / 10}GW`)
    expect(en[0].sub).toContain(`${total.sites} sites`)
  })
  it('마무리 카드: 확보 전력 · 회사 지표 · 정보 기준일', () => {
    const outro = ko.find((c) => c.kind === 'outro')
    expect(outro.title).toContain(`${Math.round(total.secured / 100) / 10}GW`)
    expect(outro.note).toContain(`${raw.as_of.replaceAll('-', '.')} 기준`)
    expect(outro.stats.join(' ')).toContain('계약 ARR >$4bn')
    expect(outro.stats.join(' ')).toContain('계약 잔액 $20.3bn')
    expect(en.find((c) => c.kind === 'outro').note).toContain(`as of ${raw.as_of}`)
  })
  it('캠퍼스 숫자: 차일드레스 계통·변전소·채굴동, 스위트워터 1 계통·통전 달', () => {
    const all = ko.map(text).join(' | ')
    expect(all).toContain(`계통 ${powerAt(site('childress'), m).secured}MW · 자사 변전소 ${site('childress').substation.voltage}`)
    expect(all).toContain(`채굴동 약 ${siteMetricsAt(view('childress')._raw, m).mining}MW`)
    expect(all).toContain('1.4GW 변전소 통전 완료 (2026.05)')
  })
  it('장면 제목은 한국어 영상도 원문 지명·명칭 그대로 (Childress, Texas — 2026-10-28 사용자 지시)', () => {
    expect(ko.filter((c) => c.kind === 'header').map((c) => c.title)).toEqual(['Childress, Texas', 'Sweetwater 1, Texas'])
    expect(ko.map(text).join(' ')).toContain('Sweetwater 2와 합쳐')
    expect(en.filter((c) => c.kind === 'header').map((c) => c.title)).toEqual(['Childress, Texas', 'Sweetwater 1, Texas'])
  })
  it('시간표는 그대로 (카드 9장, 영상 안)', () => {
    expect(ko).toHaveLength(9)
    expect(ko.map((c) => c.kind)).toEqual(['title', 'header', 'caption', 'caption', 'caption', 'header', 'caption', 'caption', 'outro'])
    for (const c of [...ko, ...en]) expect(c.t0 < c.t1 && c.t1 <= DURATION).toBe(true)
  })
})

describe('자막이 사이트의 상태 줄과 같은 말을 함', () => {
  const cards = { ko: buildCards(data, 'ko', koText.status), en: buildCards(data, 'en', enText.status) }
  const captions = (lang) => cards[lang].filter((c) => c.kind === 'caption')
  const status = (id, b) => view(id).buildings.find((x) => x.id === b).status
  it.each([['ko', statusNames(koText.status, true)], ['en', statusNames(enText.status, false)]])('%s: 건물 자막의 상태 말과 점 색이 그 건물의 확인 기록 상태', (lang, names) => {
    const [h1, h24, mining, sw1, sw2] = captions(lang)
    const said = (c, ...ids) => { for (const [s, b] of ids) expect(c.text.toLowerCase(), b).toContain(names[status(s, b)].toLowerCase()) }
    said(h1, ['childress', 'horizon-1'])
    said(h24, ['childress', 'horizon-2'], ['childress', 'horizon-3'], ['childress', 'horizon-4'])
    said(mining, ['childress', 'miners'])
    said(sw1, ['sweetwater-1', 'sw1-phase1'])
    expect(sw2.text.toLowerCase()).toContain(names[view('sweetwater-2').status].toLowerCase())
    expect([h1, h24, mining, sw1, sw2].map((c) => c.tone)).toEqual([status('childress', 'horizon-1'), status('childress', 'horizon-2'), status('childress', 'miners'), status('sweetwater-1', 'sw1-phase1'), view('sweetwater-2').status])
  })
  it('채굴동 자막이 제목 아래 상태 줄과 같은 말 (채굴동 폐쇄중)', () => {
    const line = campusStatus(view('childress'), m, koText.status, true).groups.flatMap((g) => g.items.map((x) => x.text))
    expect(line).toContain('채굴동 폐쇄중')
    expect(captions('ko')[2].text).toMatch(/^채굴동 .*폐쇄중/)
  })
  it.each(['ko', 'en'])('%s: 0MW 라고 적지 않고, 목표를 말하면 날짜를 함께 적음', (lang) => {
    for (const c of cards[lang]) {
      expect(text(c)).not.toMatch(/(^|[^\d.])0 ?[MG]W/)
      if (/목표|target/i.test(text(c))) expect(text(c)).toMatch(/20\d\d/)
    }
  })
  it('채굴동의 목표는 회사 전체의 연말 목표로만 적음 (차일드레스의 폐쇄 날짜는 발표되지 않음)', () => {
    // 근거가 바뀌어 이 부지의 날짜가 나오면 자막도 다시 볼 것
    expect(raw.research.claims.find((c) => c.id === 'miners-status-target')).toMatchObject({ effective: '2026-12', basis: 'target', summary_ko: expect.stringContaining('사이트별 날짜 미공개') })
    expect(captions('ko')[2].text).toMatch(/회사 목표 2026년 말$/)
    expect(captions('en')[2].text).toMatch(/company target end-2026$/)
    for (const l of ['ko', 'en']) expect(captions(l)[2].text).not.toMatch(/12월|Dec/)
    expect(NARRATION.ko.map((x) => x.say).join(' ')).not.toMatch(/채굴동[^.]*(목표|연말|닫)/)
  })
  // 읽을 시간: 화면에 떠 있는 시간(나타나고 사라지는 시간 포함)으로 나눈 글자 수. 마무리 카드는 멈춘 정리 화면이라 뺌
  it.each([['ko', 12], ['en', 17]])('%s: 제목과 자막은 1초에 %i자를 넘지 않음', (lang, max) => {
    for (const c of cards[lang].filter((x) => ['title', 'caption'].includes(x.kind))) {
      const s = [c.title, c.sub, c.text].filter(Boolean).join(' ')
      expect(s.length / (c.t1 - c.t0), s).toBeLessThanOrEqual(max)
    }
  })
  it.each(['ko', 'en'])('%s: 자막은 겹치지 않고 제 장면 안에 있음', (lang) => {
    const list = captions(lang)
    list.forEach((c, i) => {
      const shot = SHOTS.find((s) => c.t0 >= s.t0 && c.t0 < s.t1)
      expect(shot.type).toBe('site')
      expect(c.t1).toBeLessThanOrEqual(shot.t1)
      if (i) expect(c.t0).toBeGreaterThanOrEqual(list[i - 1].t1)
    })
  })
  it('마무리 카드의 지표마다 그 값의 날짜를 적음', () => {
    const at = (key) => latestMetric(raw.companies[0].metrics, key).as_of
    const dates = ['contracted_arr_usd_bn', 'contracted_backlog_usd_bn', 'gpus_total'].map(at)
    expect(dates.every((d) => /^\d{4}-\d{2}$/.test(d))).toBe(true)
    expect(cards.ko.at(-1).statDates).toEqual(dates.map((d) => `${d.replace('-', '.')} 기준`))
    expect(cards.en.at(-1).statDates).toEqual(dates.map((d) => `as of ${monthLabel(toMonth(d), 'en')}`))
  })
  it('총 GPU 는 주문을 포함한 수라고 적음', () => {
    expect(cards.ko.at(-1).stats.join(' ')).toContain('설치+주문')
    expect(cards.en.at(-1).stats.join(' ')).toContain('incl. orders')
  })
  it('첫 제목의 숫자는 기준일 값이라고 적음 (지구본의 날짜는 과거부터 흐름)', () => {
    expect(cards.ko[0].sub).toContain(raw.as_of.slice(0, 7).replace('-', '.') + ' 기준')
  })
  it('첫 장면의 날짜는 기준일에서 끝남 (끝 달을 글로 박지 않음)', () => {
    expect(SHOTS[0].date).toEqual({ from: '2024-01' })
  })
})

describe('OG_CARD — 링크 미리보기 문구', () => {
  it('낡을 수 있는 숫자·날짜를 적지 않음 (3D 라는 이름만 예외)', () => {
    for (const c of Object.values(OG_CARD)) expect(`${c.title} ${c.sub} ${c.note}`.replaceAll('3D', '')).not.toMatch(/\d/)
  })
  it('한국어 문구가 페이지의 og:title 과 같음', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
    expect(html).toContain(`<meta property="og:title" content="${OG_CARD.ko.title} · ${OG_CARD.ko.sub}" />`)
  })
  it('공유 그림의 대체 글이 두 곳 모두 있고 낡을 숫자가 없음', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
    const alts = ['og:image:alt', 'twitter:image:alt'].map((k) => html.match(new RegExp(`"${k}" content="([^"]+)"`))?.[1])
    expect(alts[0]).toContain('실제 배치와 다릅니다')
    expect(alts[1]).toBe(alts[0])
    expect(alts[0].replaceAll('3D', '')).not.toMatch(/\d/)
  })
})
