// 영상 자막 시험 — 자막 숫자가 지금 자료와 같은지 (예전엔 글로 박아 둬서 '9개 사이트'·'2026.10.06 기준'이 낡았음)
import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { buildCards, OG_CARD, DURATION } from './storyboard.js'
import { buildInfra } from '../../scripts/build-data.mjs'
import { viewInfra, asOfMonth } from '../data/view.js'
import { totalsAt, powerAt, siteMetricsAt } from '../data/timeline.js'

const raw = buildInfra()
const m = asOfMonth(raw.as_of)
const data = viewInfra(raw, m)
const total = totalsAt(data.observedRaw ?? data.raw, m)
const site = (id) => raw.sites.find((s) => s.id === id)
const text = (c) => [c.title, c.sub, c.text, c.note, ...(c.stats ?? [])].filter(Boolean).join(' ')

describe('buildCards — 자료로 만든 자막', () => {
  const ko = buildCards(data, 'ko')
  const en = buildCards(data, 'en')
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
    expect(all).toContain(`채굴동 ${siteMetricsAt(site('childress'), m).mining}MW`)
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
