import ko from './ko.json?url&no-inline'
import en from './en.json?url&no-inline'
import hqKo from './hq-ko.json?url&no-inline'
import hqEn from './hq-en.json?url&no-inline'

const main = { ko, en }
const hq = { ko: hqKo, en: hqEn }

// Vite가 내용 해시를 붙인 JSON. 실패한 요청은 캐시에서 빼 같은 화면에서 다시 시도한다.
async function read(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(String(response.status))
  const dict = await response.json()
  if (!dict?.status || !(dict.menu || dict.tabs)) throw new Error('Invalid dictionary')
  return dict
}

export function languageState(set, get, lang, request = read) {
  const cache = new Map()
  const load = url => {
    if (!cache.has(url)) cache.set(url, request(url).catch(error => {
      cache.delete(url)
      throw error
    }))
    return cache.get(url)
  }
  let generation = 0
  let hqUsers = 0

  async function loadHq() {
    const current = get().lang
    set({ hqError: false })
    try {
      const hqDictionary = await load(hq[current])
      if (get().lang === current) set({ hqDictionary })
    } catch {
      if (hqUsers && get().lang === current) set({ hqError: true })
    }
  }

  async function loadLanguage(next = get().lang) {
    const id = ++generation
    if (get().dictionary && next === get().lang) {
      set({ pendingLang: null, languageError: false })
      return
    }
    set({ pendingLang: next, languageError: false })
    try {
      const dictionary = await load(main[next])
      if (generation !== id) return
      // 전환 중 처음 열린 본사 카드도 포함한다. 준비될 때까지 기존 화면과 언어를 유지한다.
      const hqDictionary = hqUsers ? await load(hq[next]) : null
      if (generation === id) set({ lang: next, dictionary, hqDictionary, pendingLang: null, hqError: false })
    } catch {
      if (generation === id) set({ pendingLang: null, languageError: true })
    }
  }

  return {
    lang, dictionary: null, pendingLang: null, languageError: false, loadLanguage,
    hqDictionary: null, hqError: false, loadHq,
    watchHq() {
      if (++hqUsers === 1 && !get().hqDictionary) loadHq()
      return () => {
        if (--hqUsers === 0 && get().hqError) set({ hqError: false })
      }
    },
    toggleLang: () => loadLanguage((get().pendingLang ?? get().lang) === 'ko' ? 'en' : 'ko'),
  }
}
