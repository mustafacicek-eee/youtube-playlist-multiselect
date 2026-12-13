/*
 * Playlist Çoklu Seçim — ui.js
 * Geliştirici: Mustafa Çiçek — https://github.com/mustafacicek-eee · MIT Lisansı
 * Arayüz ve işlem akışı. Not: YouTube "Trusted Types" zorunlu kılıyor;
 * bu yüzden innerHTML hiç kullanılmaz, tüm DOM createElement/textContent ile kurulur.
 */
(function (root) {
  'use strict';
  const M = root.__msx;
  if (!M || !M.core || !M.api || !M.i18n || M.uiLoaded) return;
  M.uiLoaded = true;
  const { core, api } = M;

  // ---------- Dil ----------
  // Kullanıcının seçtiği dil youtube.com localStorage'ında tutulur; seçim yoksa sayfanın (YouTube'un) dili kullanılır.
  const LANG_KEY = 'msx.lang.v1';
  const { STR, NAMES: LANG_NAMES, pick: pickLang } = M.i18n; // metinler i18n.js içinde
  const hasLang = (l) => Object.prototype.hasOwnProperty.call(STR, l);
  const autoLang = () => pickLang(document.documentElement.lang || navigator.language || 'en');
  let LANG = (() => {
    try { const v = localStorage.getItem(LANG_KEY); if (v && hasLang(v)) return v; } catch (_) { /* yok say */ }
    return autoLang();
  })();
  /** Hata metni: api.js'in kod verdiği hatalar seçili dile çevrilir; diğerleri (YouTube'un kendi mesajı vb.) olduğu gibi gösterilir. */
  const errText = (e) => {
    const k = e && e.code ? 'err' + e.code : null;
    return k && STR.en[k] != null ? t(k, ...(e.args || [])) : ((e && e.message) || String(e));
  };
  const t = (k, ...a) => {
    let s = STR[LANG][k] != null ? STR[LANG][k] : (STR.en[k] != null ? STR.en[k] : k);
    a.forEach((v, i) => { s = s.split('{' + i + '}').join(String(v)); });
    return s;
  };

  // ---------- DOM yardımcısı (innerHTML yok) ----------
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      for (const k of Object.keys(props)) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'checked' || k === 'value' || k === 'disabled' || k === 'hidden' || k === 'tabIndex') el[k] = v;
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    return el;
  }
  /** "<b>x</b> metin" biçimli basit şablonu güvenli düğümlere çevirir (yalnızca <b>). */
  function rich(str) {
    const out = [];
    const re = /<b>(.*?)<\/b>/g;
    let last = 0, m;
    while ((m = re.exec(str))) {
      if (m.index > last) out.push(str.slice(last, m.index));
      out.push(h('b', { text: m[1] }));
      last = re.lastIndex;
    }
    if (last < str.length) out.push(str.slice(last));
    return out;
  }
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); };

  // ---------- Durum ----------
  const S = {
    open: false, playlistId: null, title: '', total: null, items: [], rows: new Map(), selected: new Set(),
    anchor: null, focus: null, filter: '', visible: [], busy: false, changed: false, loadToken: 0, placing: false,
  };
  // RegEx arama modu (youtube.com localStorage'ında hatırlanır)
  const REGEX_KEY = 'msx.regex.v1';
  let REGEX = (() => { try { return localStorage.getItem(REGEX_KEY) === '1'; } catch (_) { return false; } })();
  let filterError = null;
  const keyOf = (it) => it.setVideoId || ('i' + it.index + ':' + it.videoId);
  const itemByKey = () => new Map(S.items.map((it) => [keyOf(it), it]));
  const selectedItems = () => S.items.filter((it) => S.selected.has(keyOf(it)));
  const isMix = (id) => /^RD/.test(id || '');
  const canEdit = () => api.isLoggedIn() && !isMix(S.playlistId);
  // Beğenilen videolar (LL): yalnızca kaldırma (= beğeniyi geri alma) desteklenir; sıralama, ekleme/yapıştırma
  // ve silinmiş video temizliği kapalı.
  const isLiked = (id) => id === 'LL';
  const canReorder = () => canEdit() && !isLiked(S.playlistId);

  // Pano özelliği 1.3.3'te kaldırıldı; önceki sürümlerden kalan pano verisi silinir (anahtar yoksa hiçbir şey olmaz).
  try { localStorage.removeItem('msx.clipboard.v1'); } catch (_) { /* yok say */ }

  // ---------- İskelet ----------
  const host = h('div', { id: 'msx-host' });
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.appendChild(h('style', { text: M.css }));

  // Başlatıcı: solda paneli açan düğme, sağda onu bu sekmede gizleyen çarpı (sayfa yenilenince geri gelir).
  // Sürüklenerek taşınabilir; konum youtube.com localStorage'ında tutulur (eklenti güncellemelerinde korunur).
  let launcherDismissed = false;
  const launcherGrip = h('span', { class: 'lgrip', 'aria-hidden': 'true' }, '⋮⋮');
  /** Başlatıcı simgesi: işaretli kutu (SVG; yazı tipine/emojiye bağlı değil, her sistemde aynı görünür). */
  function launcherIcon() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    for (const [k, v] of [['viewBox', '0 0 24 24'], ['width', '18'], ['height', '18'], ['fill', 'none'], ['stroke', 'currentColor'],
      ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true'], ['class', 'licon']]) svg.setAttribute(k, v);
    const rect = document.createElementNS(NS, 'rect');
    for (const [k, v] of [['x', '3.5'], ['y', '3.5'], ['width', '17'], ['height', '17'], ['rx', '3.5']]) rect.setAttribute(k, v);
    const tick = document.createElementNS(NS, 'path');
    tick.setAttribute('d', 'M8 12.5l2.8 2.8L16.5 9');
    svg.appendChild(rect);
    svg.appendChild(tick);
    return svg;
  }
  const launcherLabel = h('span', { text: t('launcher') });
  // Üç bölüm: tutamaç (yalnızca sürükler) | ana düğme (paneli açar) | × (gizler); her biri ayrı çizgi ve üzerine gelince gri vurgu.
  const launcherMain = h('button', { class: 'lmain', type: 'button', title: 'Playlist Multiselect', onclick: () => openPanel() }, launcherIcon(), launcherLabel);
  const launcherHide = h('button', { class: 'lhide', type: 'button', title: t('hide'), 'aria-label': t('hide'), onclick: () => { launcherDismissed = true; updateLauncher(); } }, '✕');
  const launcher = h('div', { class: 'launcher', hidden: true }, launcherGrip, launcherMain, launcherHide);

  const POS_KEY = 'msx.launcherPos.v1';
  let launcherPos = (() => {
    try {
      const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
    } catch (_) { return null; }
  })();
  function setLauncherXY(x, y) {
    launcher.style.left = x + 'px';
    launcher.style.top = y + 'px';
    launcher.style.bottom = 'auto';
  }
  /** Kayıtlı konumu uygular; pencere küçüldüyse ekranın içine çeker (kayda dokunmaz). */
  function placeLauncher() {
    if (!launcherPos || launcher.hidden) return;
    const r = launcher.getBoundingClientRect();
    const c = core.clampPos(launcherPos.x, launcherPos.y, r.width, r.height, window.innerWidth, window.innerHeight);
    setLauncherXY(c.x, c.y);
  }
  let drag = null;
  let suppressClick = false;
  // Hareketler basıldığı andan itibaren tüm pencerede dinlenir: fare hızlı çekilip ilk hareket olayı düğmenin
  // dışında oluşsa bile sürükleme kaçmaz. Bırakınca dinleyiciler kaldırılır.
  function listenDrag(on) {
    const f = on ? window.addEventListener : window.removeEventListener;
    f.call(window, 'pointermove', onDragMove, true);
    f.call(window, 'pointerup', endDrag, true);
    f.call(window, 'pointercancel', endDrag, true);
  }
  // Tarayıcının yerleşik sürükle-bırakı engellenir. Neden: düğme fareyle hemen kaydığı için tarayıcı birkaç piksel sonra
  // basılan noktada alttaki YouTube öğesini (küçük resim/bağlantı) bulup onu sürüklemeye başlıyor ve bizim sürüklemeyi
  // pointercancel ile kesiyordu (canlı gözlem, 2026-12-13). mousedown'ın varsayılanı engellenince click yine çalışır.
  launcher.addEventListener('mousedown', (e) => {
    if (e.button === 0 && !e.target.closest('.lhide')) e.preventDefault();
  });
  window.addEventListener('dragstart', (e) => { if (drag) e.preventDefault(); }, true);
  launcher.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.lhide')) return;
    const r = launcher.getBoundingClientRect();
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, w: r.width, h: r.height, moved: false };
    listenDrag(true);
  });
  function onDragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    // Tuş pencere dışında bırakıldıysa pointerup gelmeyebilir: tuş artık basılı değilse sürüklemeyi bitir.
    if (e.pointerType === 'mouse' && e.buttons === 0) { endDrag(e); return; }
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (!drag.moved) {
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return; // küçük kıpırdama tıklama sayılır
      drag.moved = true;
      try { launcher.setPointerCapture(e.pointerId); } catch (_) { /* yok say */ }
      launcher.classList.add('dragging');
    }
    e.preventDefault();
    const c = core.clampPos(drag.ox + dx, drag.oy + dy, drag.w, drag.h, window.innerWidth, window.innerHeight);
    setLauncherXY(c.x, c.y);
  }
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    listenDrag(false);
    const d = drag;
    drag = null;
    if (!d.moved) return;
    launcher.classList.remove('dragging');
    const r = launcher.getBoundingClientRect();
    launcherPos = { x: Math.round(r.left), y: Math.round(r.top) };
    try { localStorage.setItem(POS_KEY, JSON.stringify(launcherPos)); } catch (_) { /* yok say */ }
    suppressClick = true; // sürüklemenin sonundaki tıklama paneli açmasın
    setTimeout(() => { suppressClick = false; }, 0);
  }
  launcher.addEventListener('click', (e) => {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  window.addEventListener('resize', placeLauncher);
  const elTitle = h('h2');
  const elSub = h('div', { class: 'sub' });
  const elSearch = h('input', { class: 'search', type: 'text', placeholder: t('search') });
  const elRegex = h('button', { class: 'btn re', type: 'button', onclick: () => toggleRegex() }, 'RegEx');
  const SORT_LABEL = { '': 'sortPh', 'title-asc': 'sTitleAsc', 'title-desc': 'sTitleDesc', 'channel-asc': 'sChannel', 'duration-asc': 'sDurAsc', 'duration-desc': 'sDurDesc', reverse: 'sReverse', shuffle: 'sShuffle' };
  const elSort = h('select', { class: 'btn', title: t('sortPh') },
    Object.keys(SORT_LABEL).map((v) => h('option', { value: v, text: t(SORT_LABEL[v]) })));
  const elChannel = h('select', { class: 'btn', title: t('byChannel') });
  const DUR_LABEL = { lt1: 'dLt1', '1to10': 'd1to10', '10to30': 'd10to30', '30to60': 'd30to60', gt60: 'dGt60', unknown: 'dUnknown' };
  const elDuration = h('select', { class: 'btn', title: t('byDuration') },
    h('option', { value: '', text: t('byDuration') }),
    core.DURATION_PRESETS.map((p) => h('option', { value: p.id, text: t(DUR_LABEL[p.id]) })),
    h('option', { value: 'custom', text: t('dCustom') }));
  const elWarn = h('div', { class: 'warn', hidden: true });
  const elList = h('div', { class: 'list', role: 'listbox', 'aria-multiselectable': 'true' });
  const elInfo = h('span');
  const elKeys = h('span', { class: 'kbd', text: t('keys') });
  const btn = (label, onclick, cls) => h('button', { class: 'btn' + (cls ? ' ' + cls : ''), onclick }, label);
  const B = {
    selMatches: btn(t('selMatches'), toggleMatches),
    all: btn(t('all'), () => selectVisible()),
    none: btn(t('none'), () => setSelection([])),
    invert: btn(t('invert'), invertSelection),
    dups: btn(t('dups'), selectDuplicates),
    findDead: btn(t('findDead'), () => doFindDead()),
    copyTo: btn(t('copyTo'), () => doCopyOrMove(false), 'primary'),
    moveTo: btn(t('moveTo'), () => doCopyOrMove(true)),
    toTop: btn(t('toTop'), () => doMoveSelection('top')),
    toBottom: btn(t('toBottom'), () => doMoveSelection('bottom')),
    placeBtn: btn(t('placeBtn'), () => startPlacing()),
    remove: btn(t('remove'), doRemove, 'danger'),
  };
  // Yer seçme modu şeridi (Şuraya taşı…)
  const elPlaceText = h('span');
  const elPlaceCancel = h('button', { class: 'btn', type: 'button', onclick: () => stopPlacing() }, t('cancel'));
  const elPlace = h('div', { class: 'place', hidden: true, role: 'status' }, elPlaceText, h('span', { class: 'kbd', text: 'Esc' }), elPlaceCancel);
  const elToastText = h('span');
  const elToastBtns = h('div');
  const elToastClose = h('button', { title: t('close'), onclick: () => hideToast() }, '✕');
  const elToast = h('div', { class: 'toast', hidden: true, role: 'status' }, elToastText, elToastBtns, elToastClose);

  // Dil seçici (başlıkta): her dil kendi adıyla listelenir. Değişiklik engellenirse (işlem sürüyor) eski değere döner.
  const elLang = h('select', { class: 'btn lang', onchange: () => { setLang(elLang.value); elLang.value = LANG; } },
    Object.keys(LANG_NAMES).filter(hasLang).map((c) => h('option', { value: c, text: LANG_NAMES[c], lang: c.replace('_', '-') })));
  const elReloadBtn = h('button', { class: 'icon', title: t('reload'), onclick: () => load() }, '↻');
  const elCloseBtn = h('button', { class: 'icon', title: t('close'), onclick: () => closePanel() }, '✕');

  // ---------- Değerlendirme bağlantısı (Firefox → AMO, diğerleri → Chrome Web Store) ----------
  // Sayaç youtube.com localStorage'ında tutulur; RATE_AFTER başarılı işlemden sonra istek bir kez gösterilir, bir daha gösterilmez.
  const IS_FIREFOX = /\bFirefox\//.test(navigator.userAgent);
  const RATE_URL = IS_FIREFOX
    ? 'https://addons.mozilla.org/firefox/addon/playlist-multiselect-youtube/'
    : 'https://chromewebstore.google.com/detail/playlist-multiselect-for/agfihjpibpbhipecedomcfcebeieonad';
  const RATE_KEY = 'msx.rate.v1';
  const RATE_AFTER = 5;
  const openRate = () => { window.open(RATE_URL, '_blank', 'noopener,noreferrer'); };
  function rateDue() {
    if (!RATE_URL) return false;
    try {
      const st = JSON.parse(localStorage.getItem(RATE_KEY) || '{}') || {};
      if (st.asked) return false;
      st.n = (st.n | 0) + 1;
      if (st.n >= RATE_AFTER) st.asked = 1;
      localStorage.setItem(RATE_KEY, JSON.stringify(st));
      return !!st.asked;
    } catch (_) { return false; }
  }
  const elRate = RATE_URL ? h('a', { href: RATE_URL, target: '_blank', rel: 'noopener noreferrer', title: IS_FIREFOX ? 'Firefox Add-ons' : 'Chrome Web Store', text: t('rate') }) : null;

  // İsteğe bağlı destek bağlantısı (GitHub Sponsors); diğer künye bağlantılarıyla aynı görünümde.
  const elSupport = h('a', { href: 'https://github.com/sponsors/mustafacicek-eee', target: '_blank', rel: 'noopener noreferrer', title: 'GitHub Sponsors', text: t('support') });
  // Hata bildirme: Chrome'da mağazanın destek alanı; Firefox'ta (AMO'da yerleşik destek alanı yok) GitHub Issues.
  const BUG_URL = IS_FIREFOX
    ? 'https://github.com/mustafacicek-eee/youtube-playlist-multiselect/issues'
    : 'https://chromewebstore.google.com/detail/playlist-multiselect-for/agfihjpibpbhipecedomcfcebeieonad/support';
  const elBug = h('a', { href: BUG_URL, target: '_blank', rel: 'noopener noreferrer', title: IS_FIREFOX ? 'GitHub Issues' : 'Chrome Web Store', text: t('bug') });
  const panel = h('div', { class: 'panel', hidden: true, tabIndex: -1, role: 'dialog', 'aria-label': 'Playlist Multiselect' },
    h('div', { class: 'head' },
      h('div', { class: 'ttl' }, elTitle, elSub),
      elLang, elReloadBtn, elCloseBtn),
    elWarn,
    h('div', { class: 'bar' }, elSearch, elRegex, B.selMatches),
    h('div', { class: 'bar' }, B.all, B.none, B.invert, B.dups, B.findDead),
    h('div', { class: 'bar sels' }, elChannel, elDuration, elSort),
    elPlace,
    elList,
    h('div', { class: 'foot' },
      h('div', { class: 'info' }, elInfo, elKeys),
      h('div', { class: 'row2' }, B.copyTo, B.moveTo, B.toTop, B.toBottom, B.placeBtn, B.remove),
      h('div', { class: 'credit' },
        'Mustafa Çiçek · ',
        h('a', { href: 'https://www.linkedin.com/in/mustafacicek-eee/', target: '_blank', rel: 'noopener noreferrer', text: 'LinkedIn' }),
        ' · ',
        h('a', { href: 'https://github.com/mustafacicek-eee/youtube-playlist-multiselect', target: '_blank', rel: 'noopener noreferrer', text: 'GitHub' }),
        ' · ',
        elSupport,
        RATE_URL && ' · ',
        elRate,
        ' · ',
        elBug)),
    elToast);

  shadow.appendChild(launcher);
  shadow.appendChild(panel);

  function mount() {
    if (!host.isConnected) (document.body || document.documentElement).appendChild(host);
  }

  // ---------- Dil değiştirme ----------
  function syncLangToggle() {
    elLang.value = LANG;
    elLang.title = t('langLabel');
    elLang.setAttribute('aria-label', t('langLabel'));
    panel.setAttribute('lang', LANG.replace('_', '-'));
    launcher.setAttribute('lang', LANG.replace('_', '-'));
  }
  syncLangToggle();
  syncRegexUI();
  /** Kurulumda bir kez yazılan sabit etiketleri seçili dile göre yeniden yazar. */
  function relabel() {
    launcherLabel.textContent = t('launcher');
    launcherHide.title = t('hide');
    launcherHide.setAttribute('aria-label', t('hide'));
    syncRegexUI();
    elSort.title = t('sortPh');
    for (const o of elSort.options) if (SORT_LABEL[o.value] != null) o.textContent = t(SORT_LABEL[o.value]);
    elDuration.title = t('byDuration');
    for (const o of elDuration.options) {
      o.textContent = o.value === '' ? t('byDuration') : o.value === 'custom' ? t('dCustom') : t(DUR_LABEL[o.value]);
    }
    elChannel.title = t('byChannel');
    rebuildChannelOptions();
    for (const k of Object.keys(B)) B[k].textContent = t(k);
    elKeys.textContent = t('keys');
    elSupport.textContent = t('support');
    if (elRate) elRate.textContent = t('rate');
    elBug.textContent = t('bug');
    elReloadBtn.title = t('reload');
    elCloseBtn.title = t('close');
    elToastClose.title = t('close');
    elPlaceCancel.textContent = t('cancel');
    syncPlaceUI();
    syncFilterMsg();
    const em = elList.querySelector('[data-empty]');
    if (em) em.textContent = t('empty');
    const er = elList.querySelector('[data-error]');
    if (er && S.loadError) er.textContent = t('error', errText(S.loadError)); // yükleme hatası da yeni dile çevrilir
    if (S.rows.size || em) updateSub(); // yükleme sürerken alt başlığa dokunma; ilerleme metni zaten yeni dille yazılır
    updateWarn();
    updateFooter();
    syncLangToggle();
  }
  function setLang(l) {
    if (l === LANG || !hasLang(l) || S.busy || modalOpen) return;
    LANG = l;
    try { localStorage.setItem(LANG_KEY, l); } catch (_) { /* yok say */ }
    closeMenu();
    relabel();
  }

  // ---------- Tema ----------
  function syncTheme() {
    host.setAttribute('data-theme', document.documentElement.hasAttribute('dark') ? 'dark' : 'light');
  }

  // ---------- Açma / kapama ----------
  function currentListId() {
    try { return new URLSearchParams(location.search).get('list'); } catch (_) { return null; }
  }
  function openPanel() {
    const id = currentListId();
    if (!id) return;
    syncTheme();
    S.open = true;
    panel.hidden = false;
    launcher.hidden = true;
    if (S.playlistId !== id || !S.items.length) load();
    panel.focus();
  }
  function closePanel() {
    stopPlacing();
    S.open = false;
    panel.hidden = true;
    closeMenu();
    updateLauncher();
  }
  function updateLauncher() {
    mount();
    const id = currentListId();
    const eligible = !!id && location.pathname === '/playlist'; // video izleme sayfasında (/watch) gösterilmez
    if (S.open && id !== S.playlistId) { closePanel(); S.items = []; S.selected.clear(); }
    launcher.hidden = !eligible || S.open || launcherDismissed;
    placeLauncher();
  }

  // ---------- Yükleme ----------
  async function load() {
    const id = currentListId() || S.playlistId;
    if (!id) return;
    stopPlacing(); // liste yeniden çizilir; yer seçme modu iptal
    const token = ++S.loadToken;
    const sameList = S.playlistId === id;
    const keepSel = sameList ? new Set(S.selected) : new Set();
    S.playlistId = id;
    elTitle.textContent = sameList && S.title ? S.title : '…';
    elSub.textContent = t('loading', '');
    clear(elList);
    S.rows.clear();
    try {
      const data = await api.fetchPlaylist(id, (n, total) => {
        if (token === S.loadToken) elSub.textContent = t('loading', total ? n + '/' + total : n);
      });
      if (token !== S.loadToken) return;
      S.items = data.items;
      S.title = data.title || id;
      S.total = data.total;
      const keys = new Set(S.items.map(keyOf));
      S.selected = new Set([...keepSel].filter((k) => keys.has(k)));
      if (S.anchor && !keys.has(S.anchor)) S.anchor = null;
      if (S.focus && !keys.has(S.focus)) S.focus = null;
      renderList();
    } catch (e) {
      if (token !== S.loadToken) return;
      elTitle.textContent = id;
      elSub.textContent = '';
      clear(elList);
      S.loadError = e;
      elList.appendChild(h('div', { class: 'empty', 'data-error': '1', text: t('error', errText(e)) }));
    }
    updateWarn();
    updateFooter();
  }

  function updateWarn() {
    const msgs = [];
    if (!api.isLoggedIn()) msgs.push(t('notLoggedIn'));
    else if (isMix(S.playlistId)) msgs.push(t('notEditable'));
    if (S.playlistId === 'LL') msgs.push(t('likedNote'));
    if (S.changed) msgs.push(t('changedNote'));
    clear(elWarn);
    elWarn.hidden = !msgs.length;
    msgs.forEach((m, i) => { if (i) elWarn.appendChild(h('br')); elWarn.appendChild(document.createTextNode(m)); });
    if (S.changed) {
      elWarn.appendChild(h('br'));
      elWarn.appendChild(h('button', { class: 'btn', style: 'margin-top:6px', onclick: () => location.reload() }, t('refreshPage')));
    }
  }

  // ---------- Liste çizimi ----------
  function renderList() {
    elTitle.textContent = S.title;
    updateSub();
    clear(elList);
    S.rows.clear();
    if (!S.items.length) { elList.appendChild(h('div', { class: 'empty', 'data-empty': '1', text: t('empty') })); return; }
    const seen = new Set();
    const frag = document.createDocumentFragment();
    S.items.forEach((it, i) => {
      const k = keyOf(it);
      const isDup = seen.has(it.videoId);
      seen.add(it.videoId);
      const cb = h('input', { type: 'checkbox', tabIndex: -1, 'aria-label': it.title });
      const row = h('div', { class: 'row', role: 'option', 'data-key': k },
        cb,
        h('div', { class: 'idx', text: String(i + 1) }),
        h('img', { src: 'https://i.ytimg.com/vi/' + encodeURIComponent(it.videoId) + '/mqdefault.jpg', loading: 'lazy', alt: '', referrerpolicy: 'no-referrer' }),
        h('div', { class: 'meta' },
          h('div', { class: 't', title: it.title, text: it.title }),
          h('div', { class: 'c' }, it.channel || '', isDup ? h('span', { class: 'dup', text: '• dup' }) : null)),
        h('div', { class: 'd', text: it.durationText || '' }));
      S.rows.set(k, { row, cb, item: it });
      frag.appendChild(row);
    });
    elList.appendChild(frag);
    elList.appendChild(h('div', { class: 'empty', hidden: true, 'data-nomatch': '1', text: t('noMatch') }));
    applyFilter();
    refreshSelectionUI();
  }

  function updateSub() {
    const hidden = S.total != null && S.total > S.items.length ? S.total - S.items.length : 0;
    const dur = S.items.reduce((a, it) => a + (it.duration || 0), 0);
    elSub.textContent = t('videos', S.items.length) + ' · ' + t('total', core.formatDuration(dur));
    if (!hidden) return;
    // "N erişilemeyen video YouTube tarafından gizli" notu: tıklanınca gizli videolar penceresi açılır (destekleniyorsa).
    const note = t('hiddenNote', hidden).replace(/^\s*·\s*/, '');
    elSub.appendChild(document.createTextNode(' · '));
    if (S.playlistId && !isMix(S.playlistId) && !isLiked(S.playlistId)) {
      elSub.appendChild(h('button', { class: 'sublink', type: 'button', onclick: () => doFindDead() }, note));
    } else elSub.appendChild(document.createTextNode(note));
  }

  function applyFilter() {
    S.filter = elSearch.value;
    S.visible = [];
    const matcher = core.makeMatcher(S.filter, REGEX);
    filterError = matcher.error;
    for (const it of S.items) {
      const k = keyOf(it);
      const r = S.rows.get(k);
      if (!r) continue;
      const vis = matcher.test(it);
      r.row.hidden = !vis;
      if (vis) S.visible.push(k);
    }
    const nm = elList.querySelector('[data-nomatch]');
    if (nm) nm.hidden = !!S.visible.length || !S.items.length;
    syncFilterMsg();
    rebuildChannelOptions();
    updateFooter();
  }

  /** Geçersiz RegEx'i arama kutusunda ve "eşleşme yok" satırında gösterir. */
  function syncFilterMsg() {
    const bad = !!filterError;
    elSearch.classList.toggle('bad', bad);
    elSearch.setAttribute('aria-invalid', bad ? 'true' : 'false');
    elSearch.title = bad ? t('badRegex', filterError) : '';
    const nm = elList.querySelector('[data-nomatch]');
    if (nm) nm.textContent = bad ? t('badRegex', filterError) : t('noMatch');
  }

  function syncRegexUI() {
    elRegex.classList.toggle('on', REGEX);
    elRegex.setAttribute('aria-pressed', REGEX ? 'true' : 'false');
    elRegex.title = t(REGEX ? 'regexOn' : 'regexOff');
    elRegex.setAttribute('aria-label', elRegex.title);
    elSearch.placeholder = t(REGEX ? 'searchRe' : 'search');
  }

  function toggleRegex() {
    REGEX = !REGEX;
    try { localStorage.setItem(REGEX_KEY, REGEX ? '1' : '0'); } catch (_) { /* yok say */ }
    syncRegexUI();
    applyFilter();
    elSearch.focus();
  }

  function rebuildChannelOptions() {
    const byKey = itemByKey();
    const groups = core.channelGroups(S.visible.map((k) => byKey.get(k)).filter(Boolean));
    clear(elChannel);
    elChannel.appendChild(h('option', { value: '', text: t('byChannel') }));
    groups.forEach((g, i) => elChannel.appendChild(h('option', { value: String(i), text: g.channel + ' (' + g.count + ')' })));
    elChannel._groups = groups;
  }

  function refreshSelectionUI() {
    for (const [k, r] of S.rows) {
      const on = S.selected.has(k);
      r.row.classList.toggle('sel', on);
      r.row.setAttribute('aria-selected', on ? 'true' : 'false');
      r.cb.checked = on;
      r.row.classList.toggle('focus', k === S.focus);
    }
    updateFooter();
  }

  function updateFooter() {
    const sel = selectedItems();
    clear(elInfo);
    if (sel.length) {
      // Seçili süre / listenin toplam süresi (başlıktaki toplamla aynı hesap)
      const dur = sel.reduce((a, it) => a + (it.duration || 0), 0);
      const total = S.items.reduce((a, it) => a + (it.duration || 0), 0);
      rich(t('selected', sel.length, core.formatDuration(dur) + ' / ' + core.formatDuration(total))).forEach((n) => elInfo.appendChild(typeof n === 'string' ? document.createTextNode(n) : n));
    } else {
      elInfo.textContent = t('selHint');
    }
    // "Eşleşenleri seç" görünenlerin hepsi zaten seçiliyse "seçimi kaldır"a döner.
    B.selMatches.textContent = allVisibleSelected() ? t('deselMatches') : t('selMatches');
    // "Tekrarları seç" yalnızca listede tekrar eden video varsa, sayısıyla görünür.
    const nDups = core.findDuplicateKeys(S.items, keyOf).length;
    B.dups.hidden = !nDups;
    B.dups.textContent = nDups ? t('dups') + ' (' + nDups + ')' : t('dups');
    const has = sel.length > 0;
    const busy = S.busy;
    const edit = canEdit();
    const logged = api.isLoggedIn();
    B.copyTo.disabled = busy || !has || !logged;
    B.moveTo.disabled = busy || !has || !edit;
    B.toTop.disabled = busy || !has || !canReorder();
    B.toBottom.disabled = busy || !has || !canReorder();
    B.placeBtn.disabled = busy || !has || !canReorder();
    if (S.placing && (busy || !has || !canReorder())) stopPlacing(); // seçim boşaldıysa mod kapanır
    B.remove.disabled = busy || !has || !edit;
    elSort.disabled = busy || !canReorder() || S.items.length < 2;
    B.findDead.disabled = busy || !S.playlistId || isMix(S.playlistId) || isLiked(S.playlistId);
    elChannel.disabled = busy || !S.visible.length;
    elDuration.disabled = busy || !S.visible.length;
  }

  // ---------- Seçim ----------
  function setSelection(keys) { S.selected = new Set(keys); refreshSelectionUI(); }
  function toggle(k) { if (S.selected.has(k)) S.selected.delete(k); else S.selected.add(k); }
  function selectVisible() {
    S.selected = new Set(S.visible);
    refreshSelectionUI();
  }
  function allVisibleSelected() {
    return S.visible.length > 0 && S.visible.every((k) => S.selected.has(k));
  }
  /** Görünen (aramaya uyan) videoları seçime ekler; hepsi zaten seçiliyse yalnızca onların seçimini kaldırır. */
  function toggleMatches() {
    if (allVisibleSelected()) S.visible.forEach((k) => S.selected.delete(k));
    else S.visible.forEach((k) => S.selected.add(k));
    refreshSelectionUI();
  }
  function invertSelection() {
    const vis = new Set(S.visible);
    for (const k of vis) toggle(k);
    refreshSelectionUI();
  }
  /** Görünen öğelerden koşula uyanları seçime ekler; eklenen yeni sayıyı bildirir. */
  function selectWhere(pred) {
    const byKey = itemByKey();
    let matched = 0, added = 0;
    for (const k of S.visible) {
      const it = byKey.get(k);
      if (!it || !pred(it)) continue;
      matched++;
      if (!S.selected.has(k)) { S.selected.add(k); added++; }
    }
    refreshSelectionUI();
    if (!matched) toast(t('noneMatched'));
    else toast(t('addedSel', added) + (S.filter.trim() ? ' ' + t('filterNote') : ''));
  }
  const selectChannel = (name) => selectWhere((it) => (it.channel || '').trim() === name);

  async function pickCustomRange() {
    const minIn = h('input', { type: 'text', inputmode: 'decimal', placeholder: '0', 'aria-label': t('minLabel') });
    const maxIn = h('input', { type: 'text', inputmode: 'decimal', placeholder: '∞', 'aria-label': t('maxLabel') });
    const err = h('div', { class: 'muted' });
    let done = null;
    const submit = () => {
      const r = core.parseMinuteRange(minIn.value, maxIn.value);
      if (!r) { err.textContent = t('badRange'); return; }
      done(r);
    };
    [minIn, maxIn].forEach((el) => el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }));
    const body = [
      h('div', { class: 'field' }, h('label', { text: t('minLabel') }), minIn, h('label', { text: t('maxLabel') }), maxIn),
      h('div', { class: 'muted', text: t('maxHint') }),
      err,
      h('div', { class: 'acts' },
        h('button', { class: 'btn', onclick: () => done(null) }, t('cancel')),
        h('button', { class: 'btn primary', onclick: submit }, t('selectBtn'))),
    ];
    const p = modal(t('customTitle'), body, []);
    const overlay = panel.lastElementChild;
    done = (v) => overlay._done(v);
    minIn.focus();
    return p;
  }

  function selectDuplicates() {
    setSelection(core.findDuplicateKeys(S.items, keyOf));
    if (!S.selected.size) toast(t('nothingToDo'));
  }
  function rangeSelect(toKey) {
    const from = S.anchor && S.visible.includes(S.anchor) ? S.anchor : toKey;
    const a = S.visible.indexOf(from), b = S.visible.indexOf(toKey);
    const [lo, hi] = a < b ? [a, b] : [b, a];
    for (let i = lo; i <= hi; i++) S.selected.add(S.visible[i]);
  }
  function setFocus(k, scroll) {
    S.focus = k;
    if (scroll && S.rows.get(k)) S.rows.get(k).row.scrollIntoView({ block: 'nearest' });
  }

  elList.addEventListener('click', (e) => {
    if (S.placing) { // yer seçme modu: tıklanan videonun üst/alt yarısına göre taşı (seçim değişmez)
      const d = dropTarget(e);
      if (d && d.where) { stopPlacing(); doMoveSelection(d.where === 'above' ? { before: d.k } : { after: d.k }); }
      return;
    }
    const row = e.target.closest('.row');
    if (!row || S.busy) return;
    const k = row.getAttribute('data-key');
    if (e.shiftKey) rangeSelect(k);
    else { toggle(k); S.anchor = k; }
    setFocus(k, false);
    refreshSelectionUI();
    panel.focus({ preventScroll: true });
  });
  elList.addEventListener('mousedown', (e) => { if (e.shiftKey) e.preventDefault(); });
  elList.addEventListener('contextmenu', (e) => {
    stopPlacing();
    const row = e.target.closest('.row');
    if (!row) return;
    e.preventDefault();
    const k = row.getAttribute('data-key');
    // Seçim yoksa tıklanan satır seçilir. Seçim varken seçili olmayan satıra sağ tıklanırsa seçim korunur ve
    // menü o satırı hedef olarak sunar (Seçilenleri bunun üstüne/altına taşı).
    if (!S.selected.size) { S.selected = new Set([k]); S.anchor = k; }
    setFocus(k, false);
    refreshSelectionUI();
    openMenu(e.clientX, e.clientY, k);
  });
  elSearch.addEventListener('input', () => applyFilter());
  elChannel.addEventListener('change', () => {
    const g = elChannel._groups && elChannel._groups[Number(elChannel.value)];
    elChannel.value = '';
    if (g && !S.busy) selectChannel(g.channel);
  });
  elDuration.addEventListener('change', async () => {
    const v = elDuration.value;
    elDuration.value = '';
    if (!v || S.busy) return;
    if (v === 'custom') {
      const r = await pickCustomRange();
      if (r) selectWhere((it) => core.inDurationRange(it, r));
      return;
    }
    const preset = core.DURATION_PRESETS.find((p) => p.id === v);
    if (preset) selectWhere((it) => core.inDurationRange(it, preset));
  });
  elSort.addEventListener('change', () => {
    const v = elSort.value;
    elSort.value = '';
    if (v) doSort(v, elSort.querySelector('option[value="' + v + '"]').textContent);
  });

  // ---------- Yer seçme modu (Şuraya taşı…) ----------
  // Düğmeye basınca liste moda girer: fare bir videonun üst yarısındaysa üstüne, alt yarısındaysa altına bir çizgi çıkar;
  // tıklanınca seçilenler oraya taşınır. Seçili videolar hedef olamaz. Esc / İptal / düğmeye yeniden basmak modu kapatır.
  let dropMark = null;
  function clearDropMark() {
    if (!dropMark) return;
    dropMark.row.classList.remove('drop-above', 'drop-below');
    dropMark = null;
  }
  function syncPlaceUI() {
    elPlace.hidden = !S.placing;
    elList.classList.toggle('placing', S.placing);
    B.placeBtn.classList.toggle('on', S.placing);
    elPlaceText.textContent = t('placeHint');
  }
  function startPlacing() {
    if (S.placing) { stopPlacing(); return; }
    if (!S.selected.size || S.busy || !canReorder()) return;
    closeMenu();
    S.placing = true;
    syncPlaceUI();
    panel.focus({ preventScroll: true });
  }
  function stopPlacing() {
    if (!S.placing) return;
    S.placing = false;
    clearDropMark();
    syncPlaceUI();
  }
  /** Fare olayından hedef: {row, k, where: 'above'|'below'|null}; seçili satırda where = null. */
  function dropTarget(e) {
    const row = e.target && e.target.closest ? e.target.closest('.row') : null;
    if (!row || !elList.contains(row)) return null;
    const k = row.getAttribute('data-key');
    if (S.selected.has(k)) return { row, k, where: null };
    const r = row.getBoundingClientRect();
    return { row, k, where: e.clientY < r.top + r.height / 2 ? 'above' : 'below' };
  }
  elList.addEventListener('mousemove', (e) => {
    if (!S.placing) return;
    const d = dropTarget(e);
    if (d && dropMark && d.row === dropMark.row && d.where === dropMark.where) return;
    clearDropMark();
    if (d && d.where) { d.row.classList.add('drop-' + d.where); dropMark = { row: d.row, where: d.where }; }
  });
  elList.addEventListener('mouseleave', () => clearDropMark());

  // ---------- Bağlam menüsü ----------
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  function openMenu(x, y, k) {
    closeMenu();
    const mi = (label, fn, dis, kbd) => h('button', { disabled: !!dis, onclick: () => { closeMenu(); fn(); } }, h('span', { text: label }), kbd ? h('span', { class: 'kbd', text: kbd }) : null);
    const edit = canEdit();
    const has = S.selected.size > 0;
    // Seçili olmayan satır = taşıma hedefi: yalnızca seçim komutları ve "bunun üstüne/altına taşı" gösterilir.
    // (Kopyala/Kaldır gibi komutlar burada gösterilmez; tıklanan satıra değil seçime uygulanacakları karışmasın.)
    const asTarget = has && !S.selected.has(k);
    const selectCmds = [
      mi(t('menuSelectOnly'), () => { setSelection([k]); S.anchor = k; }),
      (() => {
        const it = itemByKey().get(k);
        const ch = it && (it.channel || '').trim();
        if (!ch) return null;
        const byKey = itemByKey();
        const n = S.visible.filter((x) => { const y = byKey.get(x); return y && (y.channel || '').trim() === ch; }).length;
        return mi(t('menuChannel', n), () => selectChannel(ch));
      })(),
      h('hr'),
    ];
    menuEl = asTarget
      ? h('div', { class: 'menu', role: 'menu' }, selectCmds,
        mi(t('menuAbove'), () => doMoveSelection({ before: k }), !canReorder()),
        mi(t('menuBelow'), () => doMoveSelection({ after: k }), !canReorder()))
      : h('div', { class: 'menu', role: 'menu' }, selectCmds,
        mi(t('copyTo'), () => doCopyOrMove(false), !has || !api.isLoggedIn()),
        mi(t('moveTo'), () => doCopyOrMove(true), !has || !edit),
        mi(t('toTop'), () => doMoveSelection('top'), !has || !canReorder()),
        mi(t('toBottom'), () => doMoveSelection('bottom'), !has || !canReorder()),
        h('hr'),
        mi(t('remove'), doRemove, !has || !edit, 'Del'));
    panel.appendChild(menuEl);
    const r = menuEl.getBoundingClientRect();
    menuEl.style.left = Math.max(4, Math.min(x, window.innerWidth - r.width - 4)) + 'px';
    menuEl.style.top = Math.max(4, Math.min(y, window.innerHeight - r.height - 4)) + 'px';
  }
  panel.addEventListener('mousedown', (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); });

  // ---------- Klavye ----------
  panel.addEventListener('keydown', (e) => {
    e.stopPropagation(); // YouTube kısayolları (k, j, boşluk…) tetiklenmesin
    const inField = /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '') && e.target.type !== 'checkbox';
    const mod = e.metaKey || e.ctrlKey;
    if (S.placing && e.key === 'Escape') { e.preventDefault(); stopPlacing(); return; }
    if (S.placing && !inField) { if (e.key !== 'Tab') e.preventDefault(); return; } // modda liste kısayolları kapalı (ör. Del)
    if (e.key === 'Escape') {
      e.preventDefault();
      if (menuEl) return closeMenu();
      if (modalOpen) return modalCancel && modalCancel();
      if (inField && elSearch.value) { elSearch.value = ''; applyFilter(); return; }
      if (S.selected.size) return setSelection([]);
      return closePanel();
    }
    if (inField || modalOpen || S.busy) return;
    let k = e.key.toLowerCase();
    // Latin dışı klavye düzenlerinde (Kiril vb.) Ctrl+C gibi tuşlarda key harfi farklı gelir; tuşun fiziksel konumuna (code) düşülür.
    // Latin harfleri (ö, ç, ş…) dönüştürülmez; böylece Türkçe gibi düzenlerde istenmeyen kısayol tetiklenmez.
    if (mod && !/^\p{Script=Latin}$/u.test(k) && /^Key[A-Z]$/.test(e.code || '')) k = e.code.slice(3).toLowerCase();
    if (mod && k === 'a') { e.preventDefault(); selectVisible(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && S.selected.size && canEdit()) { e.preventDefault(); doRemove(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!S.visible.length) return;
      let i = S.visible.indexOf(S.focus);
      i = i === -1 ? 0 : Math.max(0, Math.min(S.visible.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
      const nk = S.visible[i];
      if (e.shiftKey) { if (!S.anchor) S.anchor = S.focus || nk; rangeSelect(nk); }
      setFocus(nk, true);
      refreshSelectionUI();
      return;
    }
    if (e.key === ' ' && S.focus) { e.preventDefault(); toggle(S.focus); S.anchor = S.focus; refreshSelectionUI(); }
  });
  // Panel dışına tıklama/kaydırmanın YouTube'a gitmesini engellemeye gerek yok; yalnızca klavye yalıtılır.
  panel.addEventListener('keyup', (e) => e.stopPropagation());
  panel.addEventListener('keypress', (e) => e.stopPropagation());

  // ---------- Modal ----------
  let modalOpen = false;
  let modalCancel = null;
  function modal(title, bodyNodes, buttons, { dismissible = true } = {}) {
    stopPlacing();
    return new Promise((resolve) => {
      const overlay = h('div', { class: 'overlay' });
      const done = (v) => { overlay.remove(); modalOpen = false; modalCancel = null; panel.focus({ preventScroll: true }); resolve(v); };
      const acts = h('div', { class: 'acts' }, buttons.map((b) =>
        h('button', { class: 'btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), onclick: () => done(b.value) }, b.label)));
      const box = h('div', { class: 'modal', role: 'alertdialog' }, h('h3', { text: title }), bodyNodes, buttons.length ? acts : null);
      overlay.appendChild(box);
      if (dismissible) overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) done(null); });
      modalOpen = true;
      modalCancel = dismissible ? () => done(null) : null;
      panel.appendChild(overlay);
      const primary = acts.querySelector('.primary');
      if (primary) primary.focus();
      overlay._done = done;
    });
  }
  const confirmBox = (msg, danger) => modal(t('confirm'), h('p', { text: msg }), [
    { label: t('cancel'), value: false },
    { label: t('ok'), value: true, primary: true, danger: !!danger },
  ]).then((v) => v === true);

  // İlerleme göstergesi
  let prog = null;
  function progressOpen(label) {
    const bar = h('div');
    const txt = h('p', { text: label || t('working') });
    const overlay = h('div', { class: 'overlay' }, h('div', { class: 'modal' }, h('h3', { text: t('working') }), txt, h('div', { class: 'progress' }, bar)));
    panel.appendChild(overlay);
    modalOpen = true;
    prog = { overlay, bar, txt };
  }
  function progress(label, done, total) {
    if (!prog) return;
    prog.txt.textContent = label;
    prog.bar.style.width = total ? Math.round((done / total) * 100) + '%' : '100%';
  }
  function progressClose() { if (prog) { prog.overlay.remove(); prog = null; modalOpen = false; } }

  // Toast
  let toastTimer = null;
  function toast(msg, actions, isErr) {
    elToastText.textContent = msg;
    clear(elToastBtns);
    (actions || []).forEach((a) => elToastBtns.appendChild(h('button', { onclick: () => { hideToast(); a.fn(); } }, a.label)));
    elToast.classList.toggle('err', !!isErr);
    elToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, isErr ? 15000 : (actions && actions.length ? 12000 : 5000));
  }
  function hideToast() { elToast.hidden = true; clearTimeout(toastTimer); }
  /** Başarılı toplu işlem bildirimi; sırası geldiyse bir kerelik değerlendirme isteğini ekler. */
  function doneToast(msg, actions) {
    if (rateDue()) toast(msg + ' ' + t('rateAsk'), (actions || []).concat([{ label: t('rate'), fn: openRate }]));
    else toast(msg, actions);
  }

  async function runTask(fn) {
    if (S.busy) return;
    stopPlacing();
    S.busy = true;
    updateFooter();
    progressOpen();
    try {
      await fn();
    } catch (e) {
      console.warn('[Playlist Multiselect]', e, e && e.detail);
      progressClose();
      toast(t('error', errText(e)), null, true);
    } finally {
      progressClose();
      S.busy = false;
      updateFooter();
    }
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function reloadAfterChange() {
    S.changed = true;
    await wait(700);
    await load();
  }

  // ---------- Hedef liste seçici ----------
  async function pickTarget(forMove) {
    const sample = (selectedItems()[0] || S.items[0] || {}).videoId;
    let chosen = null;
    const listBox = h('div', { class: 'plist' }, h('div', { class: 'empty', text: t('loadingLists') }));
    const idInput = h('input', { type: 'text', placeholder: t('pasteId') });
    const idErr = h('div', { class: 'muted' });
    const nameInput = h('input', { type: 'text', placeholder: t('newName') });
    const privSel = h('select', { class: 'btn' },
      h('option', { value: 'PRIVATE', text: t('pPrivate') }),
      h('option', { value: 'UNLISTED', text: t('pUnlisted') }),
      h('option', { value: 'PUBLIC', text: t('pPublic') }));
    let resolveFn = null;
    const body = [
      listBox,
      h('div', { class: 'field' }, idInput, h('button', { class: 'btn', onclick: () => {
        const id = core.extractPlaylistId(idInput.value);
        if (!id) { idErr.textContent = t('badId'); return; }
        resolveFn({ type: 'existing', id, title: id });
      } }, t('useId'))),
      idErr,
      h('div', { class: 'muted', text: t('newList') }),
      h('div', { class: 'field' }, nameInput, privSel, h('button', { class: 'btn primary', onclick: () => {
        const name = nameInput.value.trim();
        if (!name) { nameInput.focus(); return; }
        resolveFn({ type: 'new', title: name, privacy: privSel.value });
      } }, t('create'))),
    ];
    const p = modal(forMove ? t('pickTargetMove') : t('pickTarget'), body, [{ label: t('cancel'), value: null }]);
    const overlay = panel.lastElementChild;
    resolveFn = (v) => { chosen = v; overlay._done(v); };
    api.listMyPlaylists(sample).then((lists) => {
      clear(listBox);
      const all = [{ id: 'WL', title: t('watchLater'), privacy: '' }].concat(lists.filter((l) => l.id !== 'WL'))
        .filter((l) => l.id !== S.playlistId && l.id !== 'LL');
      if (all.length <= 1 && !lists.length) listBox.appendChild(h('div', { class: 'empty', text: t('noLists') }));
      const PRIV = { PRIVATE: t('pPrivate'), UNLISTED: t('pUnlisted'), PUBLIC: t('pPublic') };
      all.forEach((l) => listBox.appendChild(h('button', { onclick: () => resolveFn({ type: 'existing', id: l.id, title: l.title }) },
        l.title, l.privacy ? h('span', { class: 'pv', text: PRIV[l.privacy] || l.privacy }) : null)));
    }).catch(() => { clear(listBox); listBox.appendChild(h('div', { class: 'empty', text: t('noLists') })); });
    const r = await p;
    return r || chosen;
  }

  // ---------- İşlemler ----------
  /**
   * Eklemeden sonra hedef listeyi okur; eklenen videolar henüz görünmüyorsa kısa aralıklarla yeniden dener.
   * core.orderAddedBlock sonucunu ya da (setVideoId eksikse) null döndürür.
   */
  async function readAddedBlock(playlistId, beforeSet, wanted) {
    let st = null;
    for (const ms of [800, 1500, 3000]) {
      await wait(ms);
      const tl = await api.fetchPlaylist(playlistId);
      st = core.orderAddedBlock(tl.items, beforeSet, wanted);
      if (!st || st.newCount >= wanted.length) return st;
    }
    return st; // hepsi görünmediyse görünenlerle devam edilir; sonuç ayrıca doğrulanır
  }

  /**
   * Eklenen videoları hedefte kaynaktaki sıraya getirir. YouTube'un "yeni videoları en üste ekle" ayarı açık listede
   * 50'lik ekleme grupları ters sıraya giriyor (canlı test, 2026-12-09). Videolar yeni yerlerinde kalır; yalnızca
   * kendi aralarındaki sıra düzeltilir. Ayar kapalıysa taşıma gerekmez, hiçbir değişiklik yapılmaz.
   * Videolar zaten eklenmiş olduğundan hata fırlatmaz: true = sıra doğrulandı, false = düzeltilemedi/doğrulanamadı.
   */
  async function fixAddedOrder(playlistId, beforeSet, wanted) {
    if (wanted.length < 2) return true;
    try {
      let batch = 20;
      let lastMoves = Infinity;
      for (let attempt = 0; attempt < 3; attempt++) {
        progress(t('verifying'), 0, 0);
        const st = await readAddedBlock(playlistId, beforeSet, wanted);
        if (!st || st.newCount < wanted.length) return false;
        const plan = core.planReorder(st.keys, st.desired);
        if (!plan.moves.length) return true;
        // Önceki denemeden sonra ilerleme yoksa (ör. liste otomatik sıralanıyor) gereksiz istek gönderilmez.
        if (attempt === 2 || plan.moves.length >= lastMoves) return false;
        lastMoves = plan.moves.length;
        await api.applyMoves(playlistId, plan.moves, (d, n) => progress(t('moving', d, n), d, n), batch);
        batch = 1; // sunucu toplu taşımayı farklı yorumladıysa kalanlar tek tek denenir
      }
    } catch (e) {
      console.warn('[Playlist Multiselect] order fix', e, e && e.detail);
    }
    return false;
  }

  /** Hedefe ekler; {added, skipped, targetId, targetTitle, orderOk} döner (orderOk: true/false; hedef okunamadıysa null). */
  async function addToTarget(target, videoIds) {
    const unique = Array.from(new Set(videoIds));
    if (target.type === 'new') {
      progress(t('creating'), 0, 0);
      const first = unique.slice(0, 50);
      const id = await api.createPlaylist(target.title, target.privacy, first);
      const rest = unique.slice(50);
      if (rest.length) await api.addVideos(id, rest, (d, n) => progress(t('adding', d + first.length, n + first.length), d, n));
      // İlk 50 video tek istekte oluşturmayla girer ve sırası korunur; birden fazla grup varsa sıra kontrol edilir.
      const orderOk = rest.length ? await fixAddedOrder(id, new Set(), unique) : true;
      return { added: unique.length, skipped: 0, targetId: id, targetTitle: target.title, orderOk };
    }
    if (target.id === S.playlistId) throw new Error(t('sameList'));
    let existing = new Set();
    let beforeSet = null;
    progress(t('readingTarget'), 0, 0);
    let targetTitle = target.title;
    try {
      const tl = await api.fetchPlaylist(target.id);
      existing = new Set(tl.items.map((x) => x.videoId));
      if (tl.items.every((x) => x.setVideoId)) beforeSet = new Set(tl.items.map((x) => x.setVideoId));
      if (tl.title) targetTitle = tl.title;
    } catch (_) { /* hedef okunamazsa tekrar kontrolü ve sıra düzeltmesi yapılmadan eklenir */ }
    const toAdd = unique.filter((v) => !existing.has(v));
    if (toAdd.length) await api.addVideos(target.id, toAdd, (d, n) => progress(t('adding', d, n), d, n));
    const orderOk = beforeSet ? await fixAddedOrder(target.id, beforeSet, toAdd) : null;
    return { added: toAdd.length, skipped: unique.length - toAdd.length, targetId: target.id, targetTitle, orderOk };
  }

  async function doCopyOrMove(isMove) {
    const items = selectedItems();
    if (!items.length || S.busy) return;
    if (overLimit(items.length)) return;
    const target = await pickTarget(isMove);
    if (!target) return;
    if (isMove && !(await confirmBox(t('confirmMove', items.length, target.title), false))) return;
    let res = null;
    let ok = false;
    await runTask(async () => {
      res = await addToTarget(target, items.map((x) => x.videoId));
      if (isMove) {
        await api.removeItems(S.playlistId, items, (d, n) => progress(t('removing', d, n), d, n));
        S.selected.clear();
        progress(t('verifying'), 0, 0);
        await reloadAfterChange();
      }
      ok = true;
    });
    if (!ok || !res) return;
    const openBtn = { label: t('openList'), fn: () => { location.href = '/playlist?list=' + encodeURIComponent(res.targetId); } };
    const msg = isMove ? t('doneMove', items.length) + (res.skipped ? ' ' + t('doneAddSkip', res.added, res.skipped) : '')
      : (res.skipped ? t('doneAddSkip', res.added, res.skipped) : t('doneAdd', res.added));
    if (res.orderOk === false) toast(msg + ' ' + t('orderFixFail'), [openBtn], true);
    else doneToast(msg, [openBtn]);
  }

  async function doRemove() {
    const items = selectedItems();
    if (!items.length || S.busy || !canEdit()) return;
    if (overLimit(items.length)) return;
    if (!(await confirmBox(t('confirmRemove', items.length), true))) return;
    let ok = false;
    const pid = S.playlistId;
    await runTask(async () => {
      await api.removeItems(pid, items, (d, n) => progress(t('removing', d, n), d, n));
      ok = true;
      S.selected.clear();
      progress(t('verifying'), 0, 0);
      await reloadAfterChange();
    });
    if (!ok) return;
    if (isLiked(pid)) { toast(t('doneRemove', items.length)); return; } // LL'de "Geri ekle" = toplu beğeni; sunulmaz
    const vids = items.map((x) => x.videoId);
    toast(t('doneRemove', items.length) + ' ' + t('undoNote'), [{ label: t('undo'), fn: () => runTask(async () => {
      const beforeSet = S.playlistId === pid && S.items.every((x) => x.setVideoId) ? new Set(S.items.map((x) => x.setVideoId)) : null;
      await api.addVideos(pid, vids, (d, n) => progress(t('adding', d, n), d, n));
      const orderOk = beforeSet ? await fixAddedOrder(pid, beforeSet, Array.from(new Set(vids))) : null;
      progress(t('verifying'), 0, 0);
      await reloadAfterChange();
      if (orderOk === false) toast(t('doneAdd', vids.length) + ' ' + t('orderFixFail'), null, true);
      else toast(t('doneAdd', vids.length));
    }) }]);
  }

  /** İstenen sıraya getirir; toplu gönderim doğrulanamazsa tek tek yeniden dener. */
  async function applyOrder(desiredKeys) {
    if (S.items.some((it) => !it.setVideoId)) throw new Error(t('needSetIds'));
    const pid = S.playlistId;
    let batch = 20;
    let totalMoves = 0;
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = S.items.map(keyOf);
      const want = desiredKeys.filter((k) => current.includes(k));
      // Yükleme arasında listeye eklenmiş öğeler varsa sona koy
      current.forEach((k) => { if (!want.includes(k)) want.push(k); });
      const plan = core.planReorder(current, want);
      if (!plan.moves.length) return totalMoves;
      await api.applyMoves(pid, plan.moves, (d, n) => progress(t('moving', d, n), d, n), batch);
      totalMoves += plan.moves.length;
      progress(t('verifying'), 0, 0);
      await reloadAfterChange();
      const now = S.items.map(keyOf);
      if (now.length === want.length && now.every((k, i) => k === want[i])) return totalMoves;
      batch = 1; // sunucu toplu taşımayı farklı yorumladıysa tek tek dene
    }
    throw new Error(t('orderMismatch'));
  }

  /** where: 'top' | 'bottom' | { before: anahtar } | { after: anahtar } */
  async function doMoveSelection(where) {
    if (!S.selected.size || S.busy || !canReorder()) return;
    const desired = core.orderWithSelectionAt(S.items.map(keyOf), S.selected, where);
    if (!desired) return;
    const plan = core.planReorder(S.items.map(keyOf), desired);
    if (!plan.moves.length) { toast(t('nothingToDo')); return; }
    if (overLimit(plan.moves.length)) return;
    let n = null;
    await runTask(async () => { n = await applyOrder(desired); });
    if (n != null) doneToast(t('doneOrder', n));
  }

  async function doSort(mode, label) {
    if (S.busy || !canReorder() || S.items.length < 2) return;
    const desired = core.sortItems(S.items, mode).map(keyOf);
    const plan = core.planReorder(S.items.map(keyOf), desired);
    if (!plan.moves.length) { toast(t('nothingToDo')); return; }
    if (overLimit(plan.moves.length)) return;
    if (!(await confirmBox(t('confirmSort', label, plan.moves.length), false))) return;
    let n = null;
    await runTask(async () => { n = await applyOrder(desired); });
    if (n != null) doneToast(t('doneOrder', n));
  }

  // ---------- Silinmiş / özel videolar ----------
  /**
   * Gizli satırın yeri, YouTube sayfasındaki numaralarla: "N. ile N+1. video arasında" (N = önündeki görünen video sayısı).
   * YouTube gizli satırı göstermez ve numaralandırırken atlar; gizli satırın kendi sıra numarası bu yüzden kullanılmaz.
   */
  function deadPos(before, visible) {
    if (before == null) return '';
    if (before <= 0) return t('deadStart');
    if (before >= visible) return t('deadEnd', before);
    return t('deadBetween', before, before + 1);
  }
  const ytLink = (videoId) => h('a', { href: 'https://www.youtube.com/watch?v=' + encodeURIComponent(videoId),
    target: '_blank', rel: 'noopener noreferrer', title: videoId, text: t('openYt') + ' ↗' });
  function deadRow(title, pos, videoId, tag, tagClass) {
    return h('div', { class: 'deadrow' },
      h('div', { class: 'dinfo' },
        h('div', { class: 'dttl', text: title }),
        // Konumun yanında açıkça "YouTube göstermiyor": kullanıcı o iki videonun arasına bakıp bir şey bulamayınca şaşırmasın.
        h('div', { class: 'dpos' }, pos ? pos + ' (' + t('deadNotShown') + ') · ' : '', ytLink(videoId))),
      h('span', { class: 'pv' + (tagClass ? ' ' + tagClass : ''), text: tag }));
  }
  function deadModal(res) {
    const del = res.dead.filter((d) => d.kind === 'deleted');
    const prv = res.dead.filter((d) => d.kind === 'private');
    const incDel = h('input', { type: 'checkbox', checked: del.length > 0, disabled: !del.length });
    const incPrv = h('input', { type: 'checkbox', checked: prv.length > 0, disabled: !prv.length });
    const byIndex = (a, b) => (a.index ?? 1e9) - (b.index ?? 1e9);
    const visible = res.visibleRows != null ? res.visibleRows : S.items.length;
    const listBox = h('div', { class: 'plist' }, res.dead.slice().sort(byIndex).map((d) =>
      deadRow(t('deadUnavail'), deadPos(d.before, visible), d.videoId, d.kind === 'deleted' ? t('deadDeleted') : t('deadPrivate'), 'bad')));
    const rList = (res.restrictedList || []).slice().sort(byIndex);
    const restrictedBox = rList.length ? h('div', { class: 'plist' }, rList.map((r) =>
      deadRow(r.title || t('deadUnavail'), deadPos(r.before, visible), r.videoId, t('deadRegion')))) : null;
    // YouTube'un bildirdiği toplam (sayfadaki "414 video") ve görünen sayı; toplam bilinmiyorsa görünen + gizli.
    const total = typeof S.total === 'number' && S.total > visible ? S.total : visible + res.hiddenTotal;
    const edit = canEdit();
    let done = null;
    const removeBtn = h('button', { class: 'btn primary danger', onclick: () => {
      const chosen = res.dead.filter((d) => (d.kind === 'deleted' && incDel.checked) || (d.kind === 'private' && incPrv.checked));
      done(chosen);
    } }, t('remove'));
    const sync = () => { removeBtn.disabled = !edit || !((incDel.checked && del.length) || (incPrv.checked && prv.length)); };
    incDel.addEventListener('change', sync);
    incPrv.addEventListener('change', sync);
    const body = [
      h('p', { text: t('deadCount', total, visible) + (res.dead.length ? ' ' + t('deadWhy') : '') }),
      res.dead.length ? listBox : h('p', { text: t('deadNone') }),
      res.restricted ? h('p', { text: t('deadRestricted', res.restricted) }) : null,
      restrictedBox,
      res.unknown ? h('p', { text: t('deadUnknown', res.unknown) }) : null,
      res.dead.length ? h('div', { class: 'field' },
        del.length ? h('label', { class: 'chk' }, incDel, ' ', t('deadIncDeleted', del.length)) : null,
        prv.length ? h('label', { class: 'chk' }, incPrv, ' ', t('deadIncPrivate', prv.length)) : null) : null,
      res.dead.length ? h('div', { class: 'muted', text: edit ? t('deadNoUndo') : t('deadLogin') }) : null,
      h('div', { class: 'acts' },
        h('button', { class: 'btn', onclick: () => done(null) }, t(res.dead.length ? 'cancel' : 'ok')),
        res.dead.length ? removeBtn : null),
    ];
    sync();
    const p = modal(t('deadHead', res.hiddenTotal), body, []);
    const overlay = panel.lastElementChild;
    done = (v) => overlay._done(v);
    return p;
  }

  // ---------- Tek işlem sınırı ----------
  // YouTube'un kısa sürede kabul ettiği düzenleme sayısı belgelenmemiş; büyük işlemler yarıda kesilmesin diye
  // tek işlemde en fazla MAX_CHANGES değişiklik (eklenen/kaldırılan video ya da taşıma) yapılır. Aşılırsa işlem hiç başlamaz.
  const MAX_CHANGES = 1000;
  function overLimit(n) {
    if (n <= MAX_CHANGES) return false;
    toast(t('tooMany', MAX_CHANGES, n), null, true);
    return true;
  }

  async function doFindDead() {
    if (S.busy || !S.playlistId || isLiked(S.playlistId)) return;
    const pid = S.playlistId;
    const scanProgress = (phase, a, b) => phase === 'scan' ? progress(t('scanHidden', a), 0, 0) : progress(t('checkingDead', a, b), a, b);
    let res = null;
    await runTask(async () => { res = await api.findDeadVideos(pid, S.items.map((x) => x.videoId), scanProgress); });
    if (!res) return;
    if (res.noHidden || !res.hiddenTotal) { toast(t('noHidden')); return; }
    const chosen = await deadModal(res);
    if (!chosen || !chosen.length || !canEdit()) return;
    if (overLimit(chosen.length)) return;
    let out = null;
    await runTask(async () => {
      await api.removeDead(pid, chosen, (d, n) => progress(t('removing', d, n), d, n));
      progress(t('verifying'), 0, 0);
      await wait(800);
      const again = await api.findDeadVideos(pid, S.items.map((x) => x.videoId));
      const left = new Set(again.dead.map((d) => d.videoId));
      const ids = Array.from(new Set(chosen.map((c) => c.videoId)));
      out = { removed: ids.filter((v) => !left.has(v)).length, left: ids.filter((v) => left.has(v)).length };
      S.changed = true;
      await load();
    });
    if (out) { if (out.left) toast(t('deadPartial', out.removed, out.left), null, true); else doneToast(t('deadDone', out.removed)); }
  }

  // ---------- SPA gezinme takibi ----------
  let lastHref = '';
  function onNav() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    updateLauncher();
  }
  document.addEventListener('yt-navigate-finish', onNav, true);
  window.addEventListener('popstate', onNav);
  setInterval(onNav, 1000);
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['dark'] });

  function init() { mount(); syncTheme(); onNav(); }
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init, { once: true });
})(globalThis);
