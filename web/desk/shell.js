/* Qur'on va Sarf 3 - Windows. Muallif: Xayrullo Komilov.
 * The window: menu bar (the menus of version 1.0), the tool bar that replaces its left panel
 * (sura and verse, moving around, details, search box), the reader page and the player bar.
 * search.js adds the search panel, dialogs.js the dialogs. All share window.Q3. */
(function () {
  'use strict';
  var N = window.__qsNative || null;
  var host = null;
  try { host = N && N.host ? N.host() : null; } catch (e) {}
  var S = Desk.settings();
  // The Windows window gives a proxy that answers every property name (so host.web is always truthy there):
  // the browser stand-in is recognised by identity instead.
  var Q3 = window.Q3 = { N: N, host: host, S: S, webHost: !!(host && window.__qsWebHost && host === window.__qsWebHost) };

  // ---- small helpers ---------------------------------------------------------------------------------
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) for (var a in attrs) {
      var v = attrs[a];
      if (v === null || v === undefined || v === false) continue;
      if (a === 'text') e.textContent = v;
      else if (a === 'html') e.innerHTML = v;
      else if (a.slice(0, 2) === 'on') e.addEventListener(a.slice(2), v);
      else e.setAttribute(a, v === true ? '' : v);
    }
    (children || []).forEach(function (c) { if (c !== null && c !== undefined && c !== false) e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
    return e;
  }
  function call(name) {
    if (!N || !N[name]) return null;
    var r = N[name].apply(N, Array.prototype.slice.call(arguments, 1));
    if (typeof r === 'string' && r.length && (r[0] === '{' || r[0] === '[')) { try { return JSON.parse(r); } catch (e) {} }
    return r;
  }
  function hostCall(name) {
    if (!host) return null;
    try {
      var r = host[name].apply(host, Array.prototype.slice.call(arguments, 1));
      if (typeof r === 'string' && r.length && (r[0] === '{' || r[0] === '[')) { try { return JSON.parse(r); } catch (e) {} }
      return r;
    } catch (e) { toast('Xato: ' + (e && e.message || e)); return null; }
  }
  var ICONS = {
    back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z', fwd: 'M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4z',
    first: 'M6 6h2v12H6zm3.5 6 8.5 6V6z', last: 'M16 6h2v12h-2zM6 18l8.5-6L6 6z',
    prev: 'M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z', next: 'M8.6 7.4 10 6l6 6-6 6-1.4-1.4 4.6-4.6z',
    play: 'M8 5v14l11-7z', pause: 'M6 19h4V5H6zm8-14v14h4V5z', stop: 'M6 6h12v12H6z',
    info: 'M11 7h2v2h-2zm0 4h2v6h-2zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
    search: 'M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z',
    random: 'M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4zm.3 9.4-1.4 1.4 3.1 3.1L14.5 20H20v-5.5l-2 2z'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg>'; }
  function tb(name, title, run, text) {
    var b = el('button', { 'class': 'tb', title: title, 'aria-label': title, html: (name ? icon(name) : '') + (text ? '<span>' + text + '</span>' : '') });
    b.addEventListener('click', run);
    return b;
  }
  var toastTimer;
  function toast(text) {
    var t = document.getElementById('toast');
    if (!t) { t = el('div', { id: 'toast', 'class': 'toast' }); document.body.appendChild(t); }
    t.textContent = text; t.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.style.display = 'none'; }, 3000);
  }
  function save() { Desk.save(S); }
  function suraName(s) { return Desk.name(s, S.names); }
  function refText(g) { var p = Desk.ref(g); return suraName(p.s) + ' ' + p.s + ':' + p.a; }
  Q3.el = el; Q3.call = call; Q3.hostCall = hostCall; Q3.icon = icon; Q3.toast = toast; Q3.save = save;
  Q3.suraName = suraName; Q3.refText = refText;

  // ---- look -------------------------------------------------------------------------------------------
  function applyLook() {
    var b = document.body;
    b.className = b.className.replace(/\btheme-\S+/g, '').trim();
    b.classList.add('theme-' + S.theme);
    document.documentElement.style.setProperty('--qfont', S.font === 'QuranFont' ? 'QuranFont' : '"' + S.font + '"');
    var custom = document.getElementById('user-theme');
    if (/^user-/.test(S.theme)) {
      if (!custom) { custom = el('link', { id: 'user-theme', rel: 'stylesheet' }); document.head.appendChild(custom); }
      custom.href = Desk.userUrl('themes', S.theme.slice(5), '.css');
    } else if (custom) custom.remove();
    setTimeout(function () { try { call('setColors', getComputedStyle(b).getPropertyValue('--bar').trim()); } catch (e) {} }, 50);
    document.getElementById('toolbar').hidden = !S.toolbar;
    document.getElementById('details').hidden = !S.details;
    document.getElementById('player').hidden = !S.player;
  }
  // after a change of settings: the look at once, the page again when its content changes
  function changed(reload) {
    save(); applyLook();
    if (reload) go(cur, { reload: true, record: false, focus: focusG >= 0 ? undefined : false, g: focusG >= 0 ? focusG : cur });
    else if (R) { var t = R.top(), p = Desk.ref(t); R.apply(); R.scrollTo(p.s, p.a); }
    drawToolbar(); update();
  }
  Q3.applyLook = applyLook; Q3.changed = changed;

  // ---- the reader page and moving around --------------------------------------------------------------------
  var frame = document.getElementById('page');
  var R = null, range = null, pending = null, cur = 0, focusG = -1, past = [], ahead = [];
  function label(r) {
    var p = Desk.ref(r.from);
    switch (r.mode) {
      case 'juz': return r.index + '-juz';
      case 'hizb': return 'Hizb ' + Desk.hizbText(r.index);
      case 'page': return r.index + '-sahifa';
      case 'ruku': return r.index + '-ruku‘ · ' + p.s + '. ' + suraName(p.s) + ' ' + p.a + '–' + Desk.ref(r.to - 1).a;
      case 'count': return p.s + '. ' + suraName(p.s) + ' ' + p.a + '–' + Desk.ref(r.to - 1).a;
      default: return p.s + '. ' + suraName(p.s);
    }
  }
  function go(g, o) {
    o = o || {};
    g = Math.max(0, Math.min(Desk.TOTAL - 1, Math.floor(g)));
    if (o.record !== false && R) record();
    var r = Desk.range(S.paging, g, S.pageSize);
    if (R && range && r.from === range.from && r.to === range.to && !o.reload) { show(g, o); return; }
    range = r; R = null; pending = { g: g, o: o };
    frame.src = 'web/reader.html?from=' + r.from + '&to=' + r.to;
    cur = g; update();
  }
  function show(g, o) {
    var p = Desk.ref(g);
    if (o.focus === false) { focusG = -1; R.focus(0, 0); if (g !== range.from) R.scrollTo(p.s, p.a); }
    else { focusG = g; R.focus(p.s, p.a, g === range.from && !o.mark ? false : (o.scroll || 'always')); }
    if (o.mark) R.mark(o.mark); else if (o.clear !== false) R.clearMarks();
    cur = g; update(); remember();
  }
  function record() { past.push(focusG >= 0 ? focusG : cur); if (past.length > 100) past.shift(); ahead = []; drawHistory(); }
  function history(dir) {
    var from = dir < 0 ? past : ahead, to = dir < 0 ? ahead : past;
    if (!from.length) return;
    to.push(focusG >= 0 ? focusG : cur);
    go(from.pop(), { record: false });
    drawHistory();
  }
  function remember() { Desk.write('qs.last3', focusG >= 0 ? focusG : cur); }
  function base() { return focusG >= 0 && R && R.has(focusG) ? focusG : cur; }
  function aya(d) { go(base() + d, { record: false, scroll: true }); }
  function sura(d) { var s = Desk.ref(base()).s + d; if (s >= 1 && s <= 114) go(Desk.gid(s, 1)); }
  function page(d) {
    if (!range) return;
    if (d > 0 && range.to < Desk.TOTAL) go(range.to, { focus: false });
    else if (d < 0 && range.from > 0) go(Desk.range(S.paging, range.from - 1, S.pageSize).from, { focus: false });
  }
  function part(list, finder, d, max) {
    var i = finder(base()) + d;
    if (d < 0 && Desk.gid(list[finder(base())][0], list[finder(base())][1]) < base()) i = finder(base());
    if (i >= 1 && i <= max) go(Desk.gid(list[i][0], list[i][1]));
  }
  function juz(d) { part(QuranData.Juz, Desk.juzOf, d, 30); }
  function ruku(d) { part(QuranData.Ruku, Desk.rukuOf, d, Desk.RUKUS); }
  function rukuGo(n) { n = Math.max(1, Math.min(Desk.RUKUS, Math.floor(n) || 1)); go(Desk.rukuStart(n)); }
  function hizb(d) { part(QuranData.HizbQaurter, Desk.quarterOf, d, 240); }
  function sajda(d) {
    var b = base(), list = Desk.sajdas().map(function (x) { return Desk.gid(x[0], x[1]); }), t = null;
    if (d > 0) { for (var i = 0; i < list.length; i++) if (list[i] > b) { t = list[i]; break; } }
    else for (var j = list.length - 1; j >= 0; j--) if (list[j] < b) { t = list[j]; break; }
    if (t === null) toast(d > 0 ? 'Bundan keyin sajda oyati yo‘q' : 'Bundan oldin sajda oyati yo‘q'); else go(t);
  }
  function random() { go(Math.floor(Math.random() * Desk.TOTAL)); }
  Q3.go = go; Q3.aya = aya; Q3.sura = sura; Q3.page = page; Q3.juz = juz; Q3.hizb = hizb; Q3.ruku = ruku; Q3.rukuGo = rukuGo; Q3.sajda = sajda;
  Q3.random = random; Q3.history = history; Q3.base = base; Q3.label = label;
  Q3.reader = function () { return R; }; Q3.range = function () { return range; };

  // What the reader page calls (window.parent.QS).
  window.QS = {
    readerReady: function (api) {
      R = api;
      var p = pending; pending = null;
      if (p) {
        var g = p.o.g !== undefined ? p.o.g : p.g;
        if (g === range.from && !p.o.mark && p.o.focus !== true) { focusG = p.o.focus === false ? -1 : g; if (focusG >= 0) R.focus(Desk.ref(g).s, Desk.ref(g).a, false); cur = g; update(); remember(); }
        else show(g, p.o);
      }
      var st = call('state'); if (st) onState(st);
      document.title = 'Qur’on va Sarf — ' + label(range);
    },
    position: function (g) { cur = g; if (focusG >= 0 && !(R && R.has(focusG))) focusG = -1; update(); if (focusG < 0) remember(); },
    neighbours: function (from, to) {
      return { prev: from > 0 ? label(Desk.range(S.paging, from - 1, S.pageSize)) : '', next: to < Desk.TOTAL ? label(Desk.range(S.paging, to, S.pageSize)) : '' };
    },
    page: page, history: history,
    zoom: function (d) { zoom(d); },
    key: function (e) { return key(e); },
    setTajweed: function (on) { setTajweed(on); },
    ayaMenu: function (s, a, x, y) {
      var r = frame.getBoundingClientRect(), g = Desk.gid(s, a);
      focusG = g; update();
      openMenu(Q3.ayaItems(g), r.left + x, r.top + y);
    },
    searchForm: function (word) { if (Q3.searchForm) Q3.searchForm(word); },
    lugatReady: function (cb) { if (Q3.lugatReady) Q3.lugatReady(cb); },
    lugatState: function (s, a, k) { return Q3.lugatState ? Q3.lugatState(s, a, k) : null; },
    lugatWord: function (s, a, k) { return Q3.lugatWord ? Q3.lugatWord(s, a, k) : null; },
    lugatSet: function (key, on) { if (Q3.lugatSet) Q3.lugatSet(key, on); }
  };
  // the window's own text: never the frame's title
  window.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement === frame) closeMenus(); }, 0); });

  function zoom(d) {
    if (d === 0) { S.ar = Desk.DEFAULTS.ar; S.tr = Desk.DEFAULTS.tr; }
    else { S.ar = Math.max(20, Math.min(96, S.ar + 3 * d)); S.tr = Math.max(11, Math.min(34, S.tr + d)); }
    save(); if (R) R.apply();
    toast('Arabcha ' + S.ar + ' px · Tarjima ' + S.tr + ' px');
  }
  function setTajweed(on) {
    S.tajweed = !!on; save();
    if (R) R.setTajweed(S.tajweed);
    drawToolbar();
    toast(S.tajweed ? 'Tajvid rejimi: rangli harfni bosing' : 'Tasrif rejimi: so‘zni bosing — jadvallar ochiq');
  }
  Q3.zoom = zoom; Q3.setTajweed = setTajweed;

  // ---- tool bar ------------------------------------------------------------------------------------------
  var bar = document.getElementById('toolbar'), ui = {};
  function drawHistory() { if (ui.back) { ui.back.disabled = !past.length; ui.fwd.disabled = !ahead.length; } }
  function drawToolbar() {
    bar.innerHTML = '';
    ui.back = tb('back', 'Orqaga (Backspace)', function () { history(-1); });
    ui.fwd = tb('fwd', 'Oldinga', function () { history(1); });
    bar.appendChild(el('div', { 'class': 'grp' }, [ui.back, ui.fwd]));
    bar.appendChild(el('div', { 'class': 'sep' }));
    ui.sura = el('select', { id: 'sura', title: 'Sura (Ctrl+G)' });
    for (var s = 1; s <= 114; s++) ui.sura.appendChild(el('option', { value: s, text: s + '. ' + suraName(s) }));
    ui.sura.onchange = function () { go(Desk.gid(Number(ui.sura.value), 1)); };
    ui.aya = el('select', { id: 'aya', title: 'Oyat' });
    ui.aya.onchange = gotoInput;
    var goBtn = el('button', { 'class': 'tb', text: 'O‘tish', title: 'Oyatga o‘tish', onclick: gotoInput });
    bar.appendChild(el('div', { 'class': 'grp' }, [el('label', { 'for': 'sura', text: 'Sura' }), ui.sura, el('label', { 'for': 'aya', text: 'Oyat' }), ui.aya, goBtn]));
    // moving by ruku‘: previous / number list (1-556) / next
    ui.ruku = el('select', { id: 'ruku', title: 'Ruku‘ raqami (1–' + Desk.RUKUS + ')' });
    for (var r = 1; r <= Desk.RUKUS; r++) ui.ruku.appendChild(el('option', { value: r, text: r }));
    ui.ruku.onchange = function () { rukuGo(Number(ui.ruku.value)); frame.focus(); };
    bar.appendChild(el('div', { 'class': 'grp' }, [
      tb(null, 'Oldingi ruku‘ (Ctrl+Shift+←)', function () { ruku(-1); }, '‹'),
      el('label', { 'for': 'ruku', text: 'Ruku‘' }), ui.ruku,
      tb(null, 'Keyingi ruku‘ (Ctrl+Shift+→)', function () { ruku(1); }, '›')]));
    bar.appendChild(el('div', { 'class': 'sep' }));
    var seg = el('div', { 'class': 'seg2', role: 'tablist', title: 'Tajvid: rangli harflar va qoidalar · Tasrif: so‘z jadvallari' }, [
      el('button', { 'class': S.tajweed ? 'on' : '', text: 'Tajvid', onclick: function () { if (!S.tajweed) setTajweed(true); } }),
      el('button', { 'class': S.tajweed ? '' : 'on', text: 'Tasrif', onclick: function () { if (S.tajweed) setTajweed(false); } })]);
    bar.appendChild(el('div', { 'class': 'grp' }, [seg,
      tb(null, 'Matnni kichiklashtirish (Ctrl+−)', function () { zoom(-1); }, 'A−'),
      tb(null, 'Matnni kattalashtirish (Ctrl++)', function () { zoom(1); }, 'A+'),
      (function () { var b = tb('info', 'Tafsilotlar paneli', function () { S.details = !S.details; changed(); }); if (S.details) b.classList.add('on'); return b; })()]));
    // the universal search box: Arabic, translation, root or dictionary form
    ui.q = el('input', { id: 'q', type: 'search', list: 'q-history', placeholder: 'Qidirish: arabcha, tarjima yoki o‘zak…', title: 'Qidirish (Ctrl+F)', autocomplete: 'off' });
    var dl = el('datalist', { id: 'q-history' });
    (S.history || []).forEach(function (h) { dl.appendChild(el('option', { value: h })); });
    ui.mode = el('select', { id: 'mode', title: 'Qidiruv turi' });
    [['auto', 'Hammasi'], ['ar', 'Arabcha matn'], ['tr', 'Tarjima'], ['root', 'O‘zak'], ['lemma', 'Lug‘at shakli']].forEach(function (m) {
      ui.mode.appendChild(el('option', { value: m[0], text: m[1] }));
    });
    ui.mode.value = S.searchMode || 'auto';
    ui.mode.onchange = function () { S.searchMode = ui.mode.value; save(); if (Q3.searchRun && ui.q.value.trim()) Q3.searchRun(); else if (Q3.searchHint) Q3.searchHint(); };
    ui.q.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); if (Q3.searchRun) Q3.searchRun(); } if (e.key === 'Escape') { ui.q.blur(); } };
    ui.q.oninput = function () { if (Q3.searchInput) Q3.searchInput(); };
    bar.appendChild(el('div', { 'class': 'grp', id: 'searchbox' }, [ui.q, dl, ui.mode,
      tb('search', 'Qidirish', function () { if (Q3.searchRun) Q3.searchRun(); }, 'Qidirish')]));
    drawHistory(); update();
  }
  Q3.ui = ui; Q3.drawToolbar = drawToolbar;
  // the verse list of the sura shown in the sura list
  function ayaOptions(s) {
    if (Number(ui.aya.getAttribute('data-s')) === s) return;
    ui.aya.innerHTML = '';
    for (var a = 1, n = Desk.count(s); a <= n; a++) ui.aya.appendChild(el('option', { value: a, text: a }));
    ui.aya.setAttribute('data-s', s);
  }
  function gotoInput() {
    var s = Number(ui.sura.value), a = Math.max(1, Math.min(Desk.count(s), Number(ui.aya.value) || 1));
    go(Desk.gid(s, a));
    frame.focus();
  }

  // the line under the tool bar: the "Tafsilotlar" table of version 1.0
  var details = document.getElementById('details');
  function update() {
    var g = focusG >= 0 ? focusG : cur, p = Desk.ref(g);
    if (ui.sura && document.activeElement !== ui.sura) ui.sura.value = p.s;
    if (ui.aya && document.activeElement !== ui.aya) { ayaOptions(p.s); ui.aya.value = p.a; }
    if (ui.ruku && document.activeElement !== ui.ruku) ui.ruku.value = Desk.rukuOf(g);
    {
      var first = Desk.gid(p.s, 1), lastG = first + Desk.count(p.s) - 1;
      var j1 = Desk.juzOf(first), j2 = Desk.juzOf(lastG), pg1 = Desk.pageOf(first), pg2 = Desk.pageOf(lastG);
      details.innerHTML = '';
      [[null, el('b', { text: p.s + '. ' + Desk.name(p.s, 'uz') })], [null, el('span', { 'class': 'ar', text: QuranData.Sura[p.s][4] })],
        ['Oyatlar soni', Desk.count(p.s)], ['Nozil bo‘lgan joyi', Desk.place(p.s)], ['Nozil bo‘lish tartibi', Desk.order(p.s)],
        ['Ruku’lar', Desk.rukus(p.s)], ['Joriy ruku‘', Desk.rukuOf(g) + ' (suradagi ' + Desk.rukuInSura(Desk.rukuOf(g)) + '-ruku)'], ['Juz', j1 === j2 ? j1 : j1 + '–' + j2], ['Sahifa', pg1 === pg2 ? pg1 : pg1 + '–' + pg2],
        ['Joriy oyat', p.s + ':' + p.a]].forEach(function (x) {
        details.appendChild(x[0] ? el('span', null, [x[0] + ': ', el('b', { text: String(x[1]) })]) : x[1]);
      });
    }
  }
  Q3.update = update;

  // ---- menus ------------------------------------------------------------------------------------------------
  var openMenus = [];
  function closeMenus(from) {
    from = from || 0;
    while (openMenus.length > from) { var m = openMenus.pop(); m.el.remove(); }
    if (!from) Array.prototype.forEach.call(document.querySelectorAll('#menubar > button.open'), function (b) { b.classList.remove('open'); });
  }
  function value(x) { return typeof x === 'function' ? x() : x; }
  function openMenu(items, x, y, level) {
    level = level || 0;
    closeMenus(level);
    var m = el('div', { 'class': 'menu', role: 'menu' }), entry = { el: m, items: [], hot: -1 };
    value(items).forEach(function (it) {
      if (!it) return;
      if (it.sep) { m.appendChild(el('hr')); return; }
      if (it.note) { m.appendChild(el('div', { 'class': 'note', text: it.note })); return; }
      var checked = value(it.check), sub = it.items;
      var b = el('button', { 'class': 'mi' + (sub ? ' sub' : ''), role: 'menuitem', disabled: value(it.disabled) ? true : null }, [
        el('span', { 'class': 'ck', text: checked ? (it.radio ? '●' : '✓') : '' }),
        it.swatch ? el('span', { 'class': 'sw', style: 'background:' + it.swatch }) : null,
        el('span', { 'class': 'lb', text: value(it.label) }),
        it.key ? el('span', { 'class': 'kb', text: it.key }) : null]);
      var open = function () {
        var r = b.getBoundingClientRect();
        openMenu(sub, r.right - 2, r.top - 5, level + 1);
      };
      b.addEventListener('mouseenter', function () {
        setHot(entry, entry.items.indexOf(b));
        if (sub) open(); else closeMenus(level + 1);
      });
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (sub) { open(); return; }
        closeMenus();
        if (it.run) it.run();
      });
      b._open = sub ? open : null; b._run = it.run;
      entry.items.push(b);
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var w = m.offsetWidth, h = m.offsetHeight;
    if (x + w > window.innerWidth) x = level ? Math.max(0, x - w - (openMenus[level - 1] ? openMenus[level - 1].el.offsetWidth : 0) + 4) : window.innerWidth - w - 4;
    if (y + h > window.innerHeight) y = Math.max(4, window.innerHeight - h - 4);
    m.style.left = x + 'px'; m.style.top = y + 'px';
    openMenus.push(entry);
    return entry;
  }
  function setHot(entry, i) {
    entry.items.forEach(function (b, j) { b.classList.toggle('hot', j === i); });
    entry.hot = i;
    if (i >= 0) entry.items[i].scrollIntoView({ block: 'nearest' });
  }
  document.addEventListener('mousedown', function (e) {
    if (!openMenus.length) return;
    if (e.target.closest && (e.target.closest('.menu') || e.target.closest('#menubar > button'))) return;
    closeMenus();
  });
  Q3.openMenu = openMenu; Q3.closeMenus = closeMenus;

  var menubar = document.getElementById('menubar'), MENUS = [];
  function drawMenubar() {
    menubar.innerHTML = '';
    MENUS.forEach(function (m, i) {
      var b = el('button', { role: 'menuitem', 'aria-haspopup': 'true', html: '<span class="u">' + m.label.charAt(0) + '</span>' + m.label.slice(1) });
      var open = function () {
        closeMenus();
        b.classList.add('open');
        var r = b.getBoundingClientRect();
        openMenu(m.items, r.left, r.bottom + 1);
        openMenus[0].top = i;
      };
      b.addEventListener('mousedown', function (e) { e.preventDefault(); if (b.classList.contains('open')) closeMenus(); else open(); });
      b.addEventListener('mouseenter', function () { if (openMenus.length && !b.classList.contains('open')) open(); });
      b._open = open;
      menubar.appendChild(b);
    });
    menubar.appendChild(el('span', { 'class': 'brand' }, [el('img', { src: 'web/logo.png', alt: '' }), 'Xayrullo Komilov loyihasi']));
  }
  function topMenu(i) { var bs = menubar.querySelectorAll('button'); i = (i + bs.length) % bs.length; bs[i]._open(); }
  Q3.setMenus = function (menus) { MENUS = menus; drawMenubar(); };

  // ---- keyboard: menu navigation and the shortcuts of version 1.0 ---------------------------------------------------
  var KEYS = {};
  Q3.bind = function (combo, run) { KEYS[combo] = run; };
  function combo(e) {
    var c = e.code || '', k;
    if (/^Key[A-Z]$/.test(c)) k = c.slice(3);
    else if (/^Digit\d$/.test(c)) k = c.slice(5);
    else if (/^Arrow/.test(c)) k = c.slice(5);
    else k = { Period: '.', Comma: ',', Equal: '=', Minus: '-', NumpadAdd: '+', NumpadSubtract: '-', Backspace: 'Backspace',
      Escape: 'Esc', Enter: 'Enter', Space: 'Space', Tab: 'Tab', PageUp: 'PageUp', PageDown: 'PageDown', Home: 'Home', End: 'End' }[c] || (/^F\d+$/.test(c) ? c : e.key);
    return (e.ctrlKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + (e.altKey ? 'Alt+' : '') + k;
  }
  function menuKey(e) {
    var m = openMenus[openMenus.length - 1];
    if (!m) return false;
    var k = e.key;
    if (k === 'Escape') { if (openMenus.length > 1) closeMenus(openMenus.length - 1); else closeMenus(); return true; }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      var n = m.items.length, i = m.hot, step = k === 'ArrowDown' ? 1 : -1;
      for (var t = 0; t < n; t++) { i = (i + step + n) % n; if (!m.items[i].disabled) break; }
      setHot(m, i); return true;
    }
    if (k === 'ArrowRight') {
      var b = m.items[m.hot];
      if (b && b._open) { b._open(); setHot(openMenus[openMenus.length - 1], 0); }
      else if (openMenus[0].top !== undefined) topMenu(openMenus[0].top + 1);
      return true;
    }
    if (k === 'ArrowLeft') {
      if (openMenus.length > 1) closeMenus(openMenus.length - 1);
      else if (openMenus[0].top !== undefined) topMenu(openMenus[0].top - 1);
      return true;
    }
    if (k === 'Enter' || k === ' ') { var h = m.items[m.hot]; if (h) h.click(); return true; }
    return false;
  }
  var MNEMONIC = {};
  function key(e) {
    if (menuKey(e)) return true;
    if (Q3.dialogOpen && Q3.dialogOpen()) return false;
    var c = combo(e);
    if (e.altKey && !e.ctrlKey && !e.shiftKey && /^[A-Z]$/.test(c.slice(4))) {
      var i = MNEMONIC[c.slice(4)];
      if (i !== undefined) { topMenu(i); setHot(openMenus[0], 0); return true; }
    }
    var run = KEYS[c];
    if (!run) return false;
    run(e);
    return true;
  }
  Q3.setMnemonics = function (map) { MNEMONIC = map; };
  window.addEventListener('keydown', function (e) {
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (openMenus.length && menuKey(e)) { e.preventDefault(); return; }
    if (typing && !/^(F\d+)$/.test(e.key) && !(e.ctrlKey && !e.altKey && /^Key[FGQBDPS]$/.test(e.code)) && e.key !== 'Escape') return;
    if (e.key === 'Escape' && Q3.closeTop && Q3.closeTop()) { e.preventDefault(); return; }
    if (key(e)) e.preventDefault();
  });
  // a bare Alt press puts the menu bar under the keyboard, as in Windows programs
  var altOnly = false;
  window.addEventListener('keydown', function (e) { altOnly = e.key === 'Alt'; }, true);
  window.addEventListener('keyup', function (e) {
    if (e.key === 'Alt' && altOnly) { e.preventDefault(); if (openMenus.length) closeMenus(); else { topMenu(0); setHot(openMenus[0], 0); } }
    altOnly = false;
  });
  Q3.key = key;

  // ---- player bar ------------------------------------------------------------------------------------------
  var player = document.getElementById('player'), pl = {};
  function playFrom(g) {
    var p = Desk.ref(g);
    call('play', p.s, p.a, !!S.continuous);
  }
  function playPause() {
    var st = call('state');
    if (!st) { toast('Tilovat faqat dasturning o‘zida ishlaydi'); return; }
    if (st.playing) call('toggle'); else playFrom(base());
  }
  Q3.playFrom = playFrom; Q3.playPause = playPause;
  function options() { return call('options') || { repeat: 1, gap: 0, volume: 1, bismillah: 'auto' }; }
  function setOption(k, v) { var o = {}; o[k] = v; call('setOptions', JSON.stringify(o)); drawPlayer(); }
  Q3.options = options; Q3.setOption = setOption;
  var REPEATS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], GAPS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 7, 10];
  Q3.REPEATS = REPEATS; Q3.GAPS = GAPS;
  function drawPlayer() {
    player.innerHTML = '';
    var o = options();
    pl.reciter = el('select', { title: 'Qori' });
    (call('reciters') || []).forEach(function (r) {
      pl.reciter.appendChild(el('option', { value: r.id, selected: r.selected ? true : null,
        text: r.name + (r.downloaded >= r.total ? ' · oflayn' : r.downloaded > 0 ? ' · qisman oflayn' : '') }));
    });
    pl.reciter.onchange = function () { call('setReciter', pl.reciter.value); };
    pl.prev = el('button', { 'class': 'pbtn', title: 'Oldingi oyat (Ctrl+Alt+−)', html: icon('first'), onclick: function () { call('skip', -1); } });
    pl.play = el('button', { 'class': 'pbtn play', title: 'Ijro etish / pauza (Ctrl+P)', html: icon('play'), onclick: playPause });
    pl.stop = el('button', { 'class': 'pbtn', title: 'To‘xtatish (Ctrl+S)', html: icon('stop'), onclick: function () { call('stop'); } });
    pl.next = el('button', { 'class': 'pbtn', title: 'Keyingi oyat (Ctrl+Alt+=)', html: icon('last'), onclick: function () { call('skip', 1); } });
    pl.text = el('div', null, ['—']);
    pl.bar = el('div', { 'class': 'bar' }, [el('i')]);
    pl.status = el('div', { 'class': 'status' }, [pl.text, pl.bar]);
    pl.repeat = el('select', { title: 'Har bir oyatni necha marta o‘qish (oyat qatoridagi ↻ shu oyat uchun ustun turadi)' });
    REPEATS.forEach(function (n) { pl.repeat.appendChild(el('option', { value: n, selected: n === Number(o.repeat) ? true : null, text: n === 1 ? 'Takrorsiz' : n + ' marta' })); });
    pl.repeat.onchange = function () { setOption('repeat', Number(pl.repeat.value)); };
    pl.gap = el('select', { title: 'Oyatlar orasidagi tanaffus' });
    GAPS.forEach(function (n) { pl.gap.appendChild(el('option', { value: n, selected: n === Number(o.gap) ? true : null, text: n ? n + ' s' : 'Oraliqsiz' })); });
    pl.gap.onchange = function () { setOption('gap', Number(pl.gap.value)); };
    pl.vol = el('input', { type: 'range', min: 0, max: 100, value: Math.round(o.volume * 100), title: 'Ovoz balandligi' });
    pl.vol.oninput = function () { call('setOptions', JSON.stringify({ volume: pl.vol.value / 100 })); };
    pl.cont = el('input', { type: 'checkbox', checked: S.continuous ? true : null });
    pl.cont.onchange = function () { S.continuous = pl.cont.checked; save(); call('setOptions', JSON.stringify({ continuous: S.continuous })); };
    [pl.reciter, pl.prev, pl.play, pl.stop, pl.next, pl.status,
      el('label', null, ['Takrorlash', pl.repeat]), el('label', null, ['Oraliq', pl.gap]),
      el('label', { title: 'Keyingi oyatga o‘tish' }, [pl.cont, 'Uzluksiz']), el('label', null, ['🔊', pl.vol])].forEach(function (c) { player.appendChild(c); });
    onState(call('state') || {});
  }
  Q3.drawPlayer = drawPlayer;
  var lastKey = null, tick = null;
  function onState(st) {
    if (!pl.text) return;
    pl.play.innerHTML = icon(st.playing && !st.paused ? 'pause' : 'play');
    pl.text.innerHTML = '';
    var name = st.reciter ? st.reciter.name : 'Qori';
    if (st.playing && st.sura) {
      pl.text.appendChild(el('b', { text: suraName(st.sura) + ' ' + st.sura + ':' + st.aya + (st.basmala ? ' (bismilloh)' : '') }));
      pl.text.appendChild(document.createTextNode(' · ' + name + ' · ' + (st.offline ? 'oflayn' : 'onlayn') + ' · ' +
        (st.loading ? 'yuklanmoqda…' : st.waiting ? 'tanaffus…' : st.paused ? 'to‘xtatilgan' : 'o‘qilmoqda') +
        (st.speed && st.speed !== 1 ? ' · x' + st.speed : '') + (st.repeat > 1 ? ' · ↻ ' + st.round + '/' + st.repeat : '')));
      var k = st.sura + ':' + st.aya;
      // the reader follows the recitation to the next page
      if (k !== lastKey && !st.paused) {
        var g = Desk.gid(st.sura, st.aya);
        if (range && (g < range.from || g >= range.to) && !pending) go(g, { record: false, focus: false });
      }
      lastKey = k;
    } else {
      pl.text.appendChild(el('b', { text: name }));
      pl.text.appendChild(document.createTextNode(' · ' + (st.offline ? 'oflayn' : 'onlayn') + ' · ijro etish uchun ▶ yoki Ctrl+P'));
      lastKey = null;
    }
    clearInterval(tick);
    if (st.playing) tick = setInterval(progress, 400); progress();
  }
  function progress() {
    var p = call('progress') || { t: 0, d: 0 };
    pl.bar.firstChild.style.width = p.d ? Math.min(100, p.t * 100 / p.d) + '%' : '0';
  }
  var shellListeners = [];
  Q3.listen = function (f) { shellListeners.push(f); };
  window.onShellNative = function (e) {
    if (e.type === 'state') onState(e);
    else if (e.type === 'error') toast(e.message);
    shellListeners.forEach(function (f) { try { f(e); } catch (x) {} });
  };

  // ---- start ----------------------------------------------------------------------------------------------------
  Q3.start = function () {
    applyLook();
    drawToolbar();
    drawPlayer();
    if (host) try { host.SetTray(!!S.tray); } catch (e) {}
    var last = Desk.read('qs.last3', null);
    var g = S.resume && typeof last === 'number' ? last : 0;
    go(g, { record: false, focus: g ? true : false });
  };
})();
