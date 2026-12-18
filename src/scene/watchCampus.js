// 해시 적용은 날짜·페이지·부지를 여러 번에 나눠 쓴다. 요약의 해당 시점에 있는 부지만 읽는다.
export function watchCampus(store, terrain, view) {
  const target = () => {
    const s = store.getState()
    if (s.page || s.surface !== '3d' || !s.data) return
    const id = s.pending?.type === 'site' ? s.pending.id : s.view === 'site' && s.selectedSiteId
    return id && s.data.sites.find(site => site.id === id)
  }
  let queued = false
  let active = true
  let last
  let loaded
  function prepare() {
    const site = target()
    if (!active || site === last) return
    last = site
    if (!site) return
    terrain(site.id)
    if (loaded) return loaded.prepareCampus(site, store.getState().data.companies)
    view().then(module => {
      if (!active || site !== target()) return
      loaded = module
      module?.prepareCampus(site, store.getState().data.companies)
    }).catch(() => {}) // 실제 진입점의 lazy·오류 경계가 실패를 표시한다.
  }
  const stop = store.subscribe((s, prev) => {
    // 이미 열린 3D에서 확정된 선택은 다음 렌더를 기다리지 않는다.
    if (loaded && s.data === prev.data && s.selectedSiteId !== prev.selectedSiteId) return prepare()
    if (queued || (s.data === prev.data && s.page === prev.page && s.view === prev.view &&
        s.surface === prev.surface && s.selectedSiteId === prev.selectedSiteId && s.pending === prev.pending)) return
    queued = true
    queueMicrotask(() => {
      queued = false
      prepare()
    })
  })
  return () => { active = false; stop() }
}
