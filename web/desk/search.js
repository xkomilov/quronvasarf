/* Qur'on va Sarf 3 - Windows. Muallif: Xayrullo Komilov.
 * The universal search panel: one box for the Arabic text (with or without vowel marks),
 * the translations, a root (o'zak) or a dictionary form (lug'at shakli) of the sarf data.
 * Words: all must occur; "several words" in quotes as they stand; -word must not occur; a|b either.
 * Results are sorted by relevance, verse order, order of revelation or verse length. */
(function () {
  'use strict';
  var Q3 = window.Q3, el = Q3.el, S = Q3.S;
  var panel = document.getElementById('search'), splitter = document.getElementById('splitter');
  var DATA = {}, loadedSuras = 0, TR = {}, INDEX = null, FOLDED = null, LEMMAS = null;
  var ready = null, waiting = [];

  // ---- data: the 114 suras, the chosen translations and the word index ----------------------------------------
  function load(done) {
    if (ready === true) { done(); return; }
    waiting.push(done);
    if (ready === false) return;
    ready = false;
    var parts = 116, got = 0;
    function one() { if (++got === parts) { ready = true; prepare(); waiting.splice(0).forEach(function (f) { f(); }); } }
    var old = window.quranSura;
    window.quranSura = function (s, d) { DATA[s] = d; loadedSuras++; if (old) try { old(s, d); } catch (e) {} };
    window.qsTranslation = function (t) { TR[t.id] = t; };
    for (var s = 1; s <= 114; s++) script('web/data/' + s + '.js', one);
    script('web/data/index.js', one);
    var user = (S.trans || []).filter(function (id) { return id !== 'uz'; });
    parts += user.length;
    user.forEach(function (id) { script(Desk.userUrl('translations', id, '.js'), one); });
    one();
  }
  function script(src, done) {
    var e = document.createElement('script'); e.src = src; e.charset = 'utf-8';
    e.onload = e.onerror = function () { done(); };
    document.head.appendChild(e);
  }
  Q3.loadData = load;
  Q3.verseText = function (g) { var p = Desk.ref(g); return DATA[p.s] ? DATA[p.s].ar[p.a - 1] : ''; };
  Q3.transText = function (id, g) {
    var p = Desk.ref(g);
    if (id === 'uz') return DATA[p.s] ? DATA[p.s].uz[p.a - 1] : '';
    return TR[id] ? TR[id].lines[g] || '' : '';
  };

  var MARK = /[ً-ٰٟۖ-ۭـ]/;
  var FOLD = { 'ٱ': 'ا', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ى': 'ي', 'ة': 'ه' };
  // the folded text and, for every folded letter, where it stands in the original
  function foldAr(s, keepMarks) {
    var out = '', at = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (c === 'ـ') continue;
      if (!keepMarks && MARK.test(c)) continue;
      out += keepMarks ? c : (FOLD[c] || c); at.push(i);
    }
    return { text: out, at: at };
  }
  function fold(s) { return foldAr(s).text; }
  function normTr(s, cs) { s = s.replace(/[’‘'`ʻʼ]/g, '‘'); return cs ? s : s.toLowerCase(); }
  function sarfNorm(s) { return s.replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/[^ء-غف-ي]/g, ''); }
  function stripBasmala(text) {
    var w = text.split(' ');
    return w.length > 4 && w[0].charAt(0) === 'ب' && w[1] === 'ٱللَّهِ' && w[3] === 'ٱلرَّحِيمِ'
      ? w.slice(4).join(' ') : text;
  }

  var AR = [], AR_FOLD = [];
  function prepare() {
    for (var g = 0; g < Desk.TOTAL; g++) {
      var p = Desk.ref(g), t = DATA[p.s] ? DATA[p.s].ar[p.a - 1] : '';
      if (p.a === 1 && p.s !== 1 && p.s !== 9) t = stripBasmala(t);
      AR[g] = t; AR_FOLD[g] = fold(t);
    }
    INDEX = window.QS_INDEX || {};
    FOLDED = {}; LEMMAS = {};
    Object.keys(INDEX).forEach(function (root) {
      var total = 0;
      Object.keys(INDEX[root]).forEach(function (lemma) {
        var n = INDEX[root][lemma].length; total += n;
        var f = fold(lemma);
        (LEMMAS[f] = LEMMAS[f] || []).push({ root: root, lemma: lemma, n: n });
      });
      if (root) FOLDED[fold(root)] = { root: root, n: total };
    });
  }

  // ---- the panel --------------------------------------------------------------------------------------
  var ui = {}, results = [], spec = null, pageNo = 0, chosenLemma = null, picked = -1;
  function draw() {
    panel.innerHTML = '';
    ui.title = el('h3', { text: 'Qidiruv' });
    panel.appendChild(el('header', null, [ui.title, el('button', { 'class': 'x', title: 'Yopish (Esc)', text: '×', onclick: function () { toggle(false); } })]));
    ui.diac = el('input', { type: 'checkbox', checked: S.sDiac ? true : null });
    ui.whole = el('input', { type: 'checkbox', checked: S.sWhole ? true : null });
    ui.cs = el('input', { type: 'checkbox', checked: S.sCase ? true : null });
    ui.scope = el('select');
    [['all', 'Butun Qur’on'], ['sura', 'Shu sura'], ['juz', 'Shu juz'], ['page', 'Shu sahifa']].forEach(function (o) { ui.scope.appendChild(el('option', { value: o[0], text: o[1] })); });
    ui.scope.value = S.sScope || 'all';
    ui.sort = el('select');
    [['rel', 'Moslik darajasi'], ['order', 'Oyatlar tartibi'], ['nuzul', 'Nozil bo‘lish tartibi'], ['len', 'Oyat uzunligi']].forEach(function (o) { ui.sort.appendChild(el('option', { value: o[0], text: o[1] })); });
    ui.sort.value = S.sSort || 'rel';
    [ui.diac, ui.whole, ui.cs, ui.scope].forEach(function (c) { c.onchange = function () { keep(); if (spec) run(); }; });
    ui.sort.onchange = function () { keep(); if (results.length) { sortResults(); pageNo = 0; render(); } };
    panel.appendChild(el('div', { 'class': 'opts' }, [
      el('label', { title: 'Arabcha matnda harakat va belgilarni ham solishtirish' }, [ui.diac, 'Harakatlarni hisobga olish']),
      el('label', null, [ui.whole, 'Butun so‘z']),
      el('label', { title: 'Tarjimada katta-kichik harflarni farqlash' }, [ui.cs, 'Katta-kichik harf']),
      el('label', null, ['Qamrov', ui.scope]), el('label', null, ['Saralash mezoni', ui.sort])]));
    ui.help = el('div', { 'class': 'help' });
    ui.suggest = el('div', { 'class': 'suggest', hidden: true });
    ui.chips = el('div', { 'class': 'chips', hidden: true });
    ui.info = el('div', { 'class': 'info' });
    ui.hits = el('div', { id: 'hits' });
    ui.pager = el('div', { 'class': 'pager', hidden: true });
    [ui.help, ui.suggest, ui.chips, ui.info, ui.hits, ui.pager].forEach(function (c) { panel.appendChild(c); });
    hint();
  }
  function keep() {
    S.sDiac = ui.diac.checked; S.sWhole = ui.whole.checked; S.sCase = ui.cs.checked; S.sScope = ui.scope.value; S.sSort = ui.sort.value;
    Q3.save();
  }
  function mode() { return Q3.ui.mode ? Q3.ui.mode.value : 'auto'; }
  function hint() {
    if (!ui.help) return;
    var m = mode();
    ui.help.textContent = m === 'root' ? 'O‘zak harflarini yozing: صبر yoki ص ب ر. Yozish davomida mos o‘zaklar chiqadi.'
      : m === 'lemma' ? 'Lug‘at shaklini yozing: صَبْر, كِتَٰب… Harakatlarsiz yozsangiz ham topiladi.'
      : m === 'tr' ? 'Tarjimada: so‘zlar (hammasi bo‘lsin), "aniq ibora", -chiqarib tashlash, a|b (yoki).'
      : m === 'ar' ? 'Arabcha matnda: harakatlarsiz yozish mumkin. "ibora", -so‘z, a|b ham ishlaydi.'
      : 'Arabcha yozsangiz — Qur’on matnida, lotincha yozsangiz — tarjimada. O‘zak va lug‘at shakli ham taklif qilinadi.';
  }
  Q3.searchHint = hint;
  function toggle(on) {
    if (on === undefined) on = panel.hidden;
    panel.hidden = !on; splitter.hidden = !on;
    S.searchOpen = on; Q3.save();
    if (on) { if (!ui.hits) draw(); panel.style.width = (S.searchW || 440) + 'px'; }
  }
  Q3.searchToggle = toggle;
  Q3.searchFocus = function () { toggle(true); var q = Q3.ui.q; if (q) { q.focus(); q.select(); } };
  Q3.closeSearch = function () { if (panel.hidden) return false; toggle(false); return true; };

  // drag the edge to make the panel wider or narrower
  splitter.addEventListener('mousedown', function (e) {
    e.preventDefault();
    var x0 = e.clientX, w0 = panel.offsetWidth, cover = el('div', { style: 'position:fixed;inset:0;z-index:950;cursor:col-resize' });
    document.body.appendChild(cover); splitter.classList.add('drag');
    function move(ev) { panel.style.width = Math.max(300, Math.min(window.innerWidth * 0.7, w0 + x0 - ev.clientX)) + 'px'; }
    function up() { cover.remove(); splitter.classList.remove('drag'); S.searchW = panel.offsetWidth; Q3.save(); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); }
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  });

  // ---- queries ---------------------------------------------------------------------------------------------
  function parse(q) {
    var terms = [], re = /(-?)"([^"]+)"|(\S+)/g, m;
    while ((m = re.exec(q))) {
      var neg = !!m[1], raw = m[2] !== undefined ? m[2] : m[3];
      if (!m[2] && raw.charAt(0) === '-' && raw.length > 1) { neg = true; raw = raw.slice(1); }
      var alts = raw.split('|').filter(Boolean);
      if (alts.length) terms.push({ neg: neg, alts: alts });
    }
    return terms;
  }
  var LETTER = /[ء-يٱ-ۓA-Za-zÀ-ɏЀ-ӿ‘0-9]/;
  function find(hay, needle, whole, out) {
    var n = 0, i = 0;
    while (needle && (i = hay.indexOf(needle, i)) >= 0) {
      var ok = !whole || ((i === 0 || !LETTER.test(hay.charAt(i - 1))) && (i + needle.length >= hay.length || !LETTER.test(hay.charAt(i + needle.length))));
      if (ok) { n++; if (out) out.push([i, i + needle.length]); }
      i += needle.length;
    }
    return n;
  }
  function inScope(g) {
    var sc = ui.scope ? ui.scope.value : 'all', b = Q3.base();
    if (sc === 'sura') return Desk.ref(g).s === Desk.ref(b).s;
    if (sc === 'juz') return Desk.juzOf(g) === Desk.juzOf(b);
    if (sc === 'page') { var r = Q3.range(); return !r || (g >= r.from && g < r.to); }
    return true;
  }
  function textSearch(q, arabic) {
    var terms = parse(q), diac = ui.diac.checked, whole = ui.whole.checked, cs = ui.cs.checked, out = [];
    var trIds = (S.trans || ['uz']).filter(function (id) { return id === 'uz' || TR[id]; });
    terms.forEach(function (t) { t.needles = t.alts.map(function (a) { return arabic ? (diac ? foldAr(a, true).text : fold(a)) : normTr(a, cs); }); });
    if (!terms.some(function (t) { return !t.neg; })) return out;
    for (var g = 0; g < Desk.TOTAL; g++) {
      if (!inScope(g)) continue;
      var hays = arabic ? [diac ? foldAr(AR[g], true).text : AR_FOLD[g]] : trIds.map(function (id) { return normTr(Q3.transText(id, g), cs); });
      var score = 0, ok = true;
      for (var i = 0; i < terms.length && ok; i++) {
        var t = terms[i], n = 0;
        t.needles.forEach(function (nd) { hays.forEach(function (h) { n += find(h, nd, whole); }); });
        if (t.neg ? n > 0 : n === 0) ok = false; else if (!t.neg) score += n;
      }
      if (ok) out.push({ g: g, score: score });
    }
    return out;
  }
  // root / dictionary form: the verses with those words, and the words' numbers for marking
  function wordSearch(entries) {
    var by = {};
    entries.forEach(function (en) {
      INDEX[en.root][en.lemma].forEach(function (code) {
        var s = Math.floor(code / 1e6), a = Math.floor(code / 1e3) % 1000, k = code % 1000, g = Desk.gid(s, a);
        if (!inScope(g)) return;
        var r = by[g] || (by[g] = { g: g, score: 0, words: [] });
        r.score++; r.words.push(k);
      });
    });
    return Object.keys(by).map(function (k) { return by[k]; });
  }
  function rootEntries(root) { return Object.keys(INDEX[root]).map(function (l) { return { root: root, lemma: l, n: INDEX[root][l].length }; }).sort(function (a, b) { return b.n - a.n; }); }
  function rootKey(q) { return fold(q).replace(/[^ء-ي]/g, ''); }

  function sortResults() {
    var how = ui.sort.value;
    results.sort(function (x, y) {
      if (how === 'rel') return y.score - x.score || x.g - y.g;
      if (how === 'nuzul') { var a = Desk.order(Desk.ref(x.g).s), b = Desk.order(Desk.ref(y.g).s); return a - b || x.g - y.g; }
      if (how === 'len') return AR_FOLD[x.g].length - AR_FOLD[y.g].length || x.g - y.g;
      return x.g - y.g;
    });
  }

  function remember(q) {
    var h = (S.history || []).filter(function (x) { return x !== q; });
    h.unshift(q); S.history = h.slice(0, 25); Q3.save();
    var dl = document.getElementById('q-history');
    if (dl) { dl.innerHTML = ''; S.history.forEach(function (x) { dl.appendChild(el('option', { value: x })); }); }
  }

  function run(lemmaPick) {
    var q = (Q3.ui.q.value || '').trim();
    toggle(true);
    if (!q) { ui.info.textContent = 'Qidirish uchun so‘z yozing.'; ui.hits.innerHTML = ''; ui.pager.hidden = true; return; }
    ui.info.textContent = 'Matn yuklanmoqda…';
    load(function () { search(q, lemmaPick); });
  }
  Q3.searchRun = function () { chosenLemma = null; run(); };

  function search(q, lemmaPick) {
    var m = mode(), arabic = /[؀-ۿ]/.test(q);
    ui.suggest.hidden = true; ui.chips.hidden = true; ui.chips.innerHTML = ''; picked = -1;
    spec = { q: q, mode: m };
    if (m === 'root' || m === 'lemma') {
      if (!arabic) { results = []; spec.msg = 'O‘zak va lug‘at shakli arab harflarida yoziladi.'; render(); return; }
      var entries;
      if (m === 'root') {
        var key = rootKey(q), found = FOLDED[key];
        if (!found) { results = []; spec.msg = suggestRoots(key); render(); return; }
        entries = rootEntries(found.root);
        spec.title = 'O‘zak ' + found.root.split('').join(' ');
      } else {
        var f = fold(q).replace(/\s+/g, ''), list = LEMMAS[f];
        if (!list) {
          list = [];
          Object.keys(LEMMAS).forEach(function (k) { if (k.indexOf(f) >= 0) list = list.concat(LEMMAS[k]); });
          list.sort(function (a, b) { return b.n - a.n; });
          if (!list.length) { results = []; spec.msg = 'Bunday lug‘at shakli topilmadi.'; render(); return; }
          if (list.length > 1 && !lemmaPick) { results = []; lemmaChips(list.slice(0, 60), 'Mos lug‘at shakllari — birini tanlang:'); spec.msg = list.length + ' ta mos shakl'; render(); return; }
        }
        entries = list;
        if (entries.length > 1) lemmaChips(entries, null);
        spec.title = 'Lug‘at shakli ' + q;
      }
      if (m === 'root' && entries.length > 1) lemmaChips(entries, null);
      var use = chosenLemma ? entries.filter(function (e) { return e.lemma === chosenLemma; }) : entries;
      results = wordSearch(use.length ? use : entries);
      spec.words = true;
    } else {
      var ar = m === 'ar' || (m === 'auto' && arabic);
      if (m === 'tr' && arabic) ar = false;
      results = textSearch(q, ar);
      spec.ar = ar; spec.terms = parse(q).filter(function (t) { return !t.neg; }).reduce(function (a, t) { return a.concat(t.alts); }, []);
      if (m === 'auto' && arabic) offerWordSearch(q);
    }
    remember(q);
    sortResults(); pageNo = 0; render();
  }
  function suggestRoots(key) {
    var list = Object.keys(FOLDED).filter(function (k) { return key && k.indexOf(key) === 0; })
      .concat(Object.keys(FOLDED).filter(function (k) { return key && k.indexOf(key) > 0; }))
      .map(function (k) { return FOLDED[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 60);
    var msg = list.length ? 'Bunday o‘zak yo‘q. Mos o‘zaklar:' : 'Bunday o‘zak topilmadi.';
    if (!list.length) return msg;
    ui.chips.hidden = false;
    list.forEach(function (r) {
      ui.chips.appendChild(el('button', { 'class': 'chip', onclick: function () { Q3.ui.q.value = r.root; chosenLemma = null; run(); } },
        [el('span', { 'class': 'ar', text: r.root.split('').join(' ') }), ' ', el('small', { text: r.n })]));
    });
    return msg;
  }
  function lemmaChips(list, title) {
    ui.chips.hidden = false;
    if (title) ui.chips.appendChild(el('span', { 'class': 'muted', text: title }));
    else ui.chips.appendChild(el('button', { 'class': 'chip' + (chosenLemma ? '' : ' on'), text: 'Barcha shakllar', onclick: function () { chosenLemma = null; run(); } }));
    list.forEach(function (e) {
      ui.chips.appendChild(el('button', { 'class': 'chip' + (chosenLemma === e.lemma ? ' on' : ''), title: e.root ? 'O‘zak: ' + e.root : '',
        onclick: function () {
          if (title) { Q3.ui.q.value = e.lemma; chosenLemma = e.lemma; run(true); }
          else { chosenLemma = e.lemma; run(true); }
        } }, [el('span', { 'class': 'ar', text: e.lemma }), ' ', el('small', { text: e.n })]));
    });
  }
  // an Arabic word that is also a root or a dictionary form: offer those searches too
  function offerWordSearch(q) {
    var key = rootKey(q), bits = [];
    // a word with the article or a joined particle: try it without them too
    if (!FOLDED[key] && !LEMMAS[key]) { var bare = key.replace(/^(?:وال|فال|بال|كال|ال|و|ف|ب)/, ''); if (bare.length > 1 && (FOLDED[bare] || LEMMAS[bare])) { key = bare; q = bare; } }
    if (FOLDED[key]) bits.push(['root', FOLDED[key].root, 'o‘zak «' + FOLDED[key].root.split('').join(' ') + '» (' + FOLDED[key].n + ' so‘z)']);
    var lf = fold(q).replace(/\s+/g, '');
    if (LEMMAS[lf]) bits.push(['lemma', LEMMAS[lf][0].lemma, 'lug‘at shakli «' + LEMMAS[lf][0].lemma + '»']);
    if (!bits.length) return;
    ui.suggest.hidden = false; ui.suggest.innerHTML = '';
    ui.suggest.appendChild(document.createTextNode('Yana qidirish: '));
    bits.forEach(function (b, i) {
      if (i) ui.suggest.appendChild(document.createTextNode(' · '));
      ui.suggest.appendChild(el('a', { text: b[2], onclick: function () { Q3.ui.mode.value = b[0]; Q3.ui.q.value = b[1]; chosenLemma = null; run(); } }));
    });
  }

  // ---- results ----------------------------------------------------------------------------------------------
  function highlightAr(text, terms, diac) {
    var frag = document.createDocumentFragment(), f = foldAr(text, diac), ranges = [];
    terms.forEach(function (t) {
      var needle = diac ? foldAr(t, true).text : fold(t), out = [];
      find(f.text, needle, ui.whole.checked, out);
      out.forEach(function (r) {
        var a = f.at[r[0]], b = f.at[r[1] - 1] + 1;
        while (b < text.length && MARK.test(text.charAt(b))) b++;
        ranges.push([a, b]);
      });
    });
    return wrap(text, ranges, frag);
  }
  function highlightTr(text, terms) {
    var low = normTr(text, ui.cs.checked), ranges = [];
    terms.forEach(function (t) { var out = []; find(low, normTr(t, ui.cs.checked), ui.whole.checked, out); ranges = ranges.concat(out); });
    return wrap(text, ranges, document.createDocumentFragment());
  }
  function wrap(text, ranges, frag) {
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var at = 0;
    ranges.forEach(function (r) {
      if (r[0] < at) return;
      frag.appendChild(document.createTextNode(text.slice(at, r[0])));
      frag.appendChild(el('mark', { text: text.slice(r[0], r[1]) }));
      at = r[1];
    });
    frag.appendChild(document.createTextNode(text.slice(at)));
    return frag;
  }
  // words counted as the sarf code counts them, so the numbers of the index fit
  function markWords(text, keys) {
    var frag = document.createDocumentFragment(), re = /\S+/g, m, at = 0, k = -1;
    while ((m = re.exec(text))) {
      if (!sarfNorm(m[0])) continue;
      k++;
      if (keys.indexOf(k) < 0) continue;
      frag.appendChild(document.createTextNode(text.slice(at, m.index)));
      frag.appendChild(el('span', { 'class': 'w', text: m[0] }));
      at = m.index + m[0].length;
    }
    frag.appendChild(document.createTextNode(text.slice(at)));
    return frag;
  }
  function render() {
    ui.hits.innerHTML = '';
    var per = Math.max(5, Number(S.perPage) || 40), pages = Math.ceil(results.length / per);
    ui.title.textContent = spec ? 'Qidiruv: ' + (spec.title || '«' + spec.q + '»') : 'Qidiruv';
    if (spec) {
      var words = 0; results.forEach(function (r) { words += r.score; });
      ui.info.textContent = results.length ? results.length + ' ta oyat · ' + words + ' ta moslik' + (pages > 1 ? ' · ' + (pageNo + 1) + '/' + pages + '-sahifa' : '')
        : spec.msg || 'Hech narsa topilmadi.';
    }
    var trIds = (S.trans || ['uz']).filter(function (id) { return id === 'uz' || TR[id]; });
    results.slice(pageNo * per, pageNo * per + per).forEach(function (r, i) {
      var p = Desk.ref(r.g), arText = AR[r.g];
      var ar = el('div', { 'class': 'ar', lang: 'ar' }, [spec.words ? markWords(arText, r.words) : spec.ar ? highlightAr(arText, spec.terms, ui.diac.checked) : document.createTextNode(arText)]);
      var box = el('div', { 'class': 'hit', tabindex: 0, 'data-i': pageNo * per + i }, [
        el('div', { 'class': 'ref' }, [Q3.suraName(p.s) + ' ' + p.s + ':' + p.a, el('small', { text: Desk.juzOf(r.g) + '-juz · ' + Desk.pageOf(r.g) + '-sahifa' })]),
        ar]);
      trIds.forEach(function (id, j) {
        if (spec.ar && j > 0) return;
        var t = Q3.transText(id, r.g);
        box.appendChild(el('div', { 'class': 'tr', dir: TR[id] && TR[id].direction === 'rtl' ? 'rtl' : 'ltr' },
          [p.a + '. ', !spec.ar && !spec.words ? highlightTr(t, spec.terms) : document.createTextNode(t)]));
      });
      box.addEventListener('click', function () { open(r, box); });
      box.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(r, box); });
      ui.hits.appendChild(box);
    });
    ui.hits.scrollTop = 0;
    ui.pager.innerHTML = ''; ui.pager.hidden = pages < 2;
    if (pages > 1) {
      var btn = function (label, n, on) { return el('button', { 'class': on ? 'on' : '', text: label, disabled: n < 0 || n >= pages ? true : null, onclick: function () { pageNo = n; render(); } }); };
      ui.pager.appendChild(btn('‹', pageNo - 1));
      for (var n = 0; n < pages; n++) {
        if (pages > 12 && Math.abs(n - pageNo) > 3 && n !== 0 && n !== pages - 1) { if (n === pageNo - 4 || n === pageNo + 4) ui.pager.appendChild(el('span', { text: '…' })); continue; }
        ui.pager.appendChild(btn(String(n + 1), n, n === pageNo));
      }
      ui.pager.appendChild(btn('›', pageNo + 1));
    }
  }
  function open(r, box) {
    Array.prototype.forEach.call(ui.hits.querySelectorAll('.hit.on'), function (b) { b.classList.remove('on'); });
    box.classList.add('on'); picked = Number(box.getAttribute('data-i'));
    var p = Desk.ref(r.g);
    Q3.go(r.g, { mark: { s: p.s, a: p.a, words: spec.words ? r.words : null, ar: spec.ar ? spec.terms : null,
      tr: !spec.ar && !spec.words ? spec.terms : null, caseSensitive: ui.cs.checked } });
  }
  // F3 / Shift+F3: the next or the previous result
  Q3.searchStep = function (d) {
    if (!results.length) return;
    var per = Math.max(5, Number(S.perPage) || 40), i = Math.max(0, Math.min(results.length - 1, picked + d));
    if (Math.floor(i / per) !== pageNo) { pageNo = Math.floor(i / per); render(); }
    var box = ui.hits.querySelector('[data-i="' + i + '"]');
    if (box) { box.scrollIntoView({ block: 'nearest' }); open(results[i], box); }
  };

  // a form in the sarf panel ("Qur'onda shu o'zakdan kelgan shakllar"): every verse with it
  Q3.searchForm = function (word) {
    Q3.ui.mode.value = 'lemma'; Q3.ui.q.value = word; chosenLemma = null;
    load(function () {
      var f = fold(word).replace(/\s+/g, '');
      var exact = LEMMAS[f] && LEMMAS[f].filter(function (e) { return e.lemma === word; });
      if (exact && exact.length) chosenLemma = word;
      run(true);
    });
  };
  Q3.searchInput = function () {
    if (mode() !== 'root' || !ui.chips || panel.hidden) return;
    var q = Q3.ui.q.value.trim();
    if (!/[؀-ۿ]/.test(q)) return;
    load(function () {
      ui.chips.innerHTML = ''; ui.chips.hidden = true;
      ui.info.textContent = FOLDED[rootKey(q)] ? 'Enter — «' + FOLDED[rootKey(q)].root + '» o‘zagi bo‘yicha qidirish' : suggestRoots(rootKey(q));
    });
  };

  if (S.searchOpen) toggle(true);
})();
