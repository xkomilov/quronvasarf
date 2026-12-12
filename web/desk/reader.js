/* Qur'on va Sarf 3 - Windows reader page. Muallif: Xayrullo Komilov.
 * Draws the verses of the page, each with its own audio row (listen, speed, repetitions),
 * reports the reading position to the window and takes its commands (window.R). */
(function () {
  'use strict';
  var S = Desk.settings(), RD = window.Reader, QS = RD.top, N = window.Native || null;
  var from = RD.from, to = RD.to;

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) for (var a in attrs) {
      if (a === 'text') e.textContent = attrs[a];
      else if (a === 'html') e.innerHTML = attrs[a];
      else if (a.slice(0, 2) === 'on') e.addEventListener(a.slice(2), attrs[a]);
      else e.setAttribute(a, attrs[a]);
    }
    (children || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function call(name) {
    if (!N || !N[name]) return null;
    var r = N[name].apply(N, Array.prototype.slice.call(arguments, 1));
    if (typeof r === 'string' && r.length && (r[0] === '{' || r[0] === '[')) { try { return JSON.parse(r); } catch (e) {} }
    return r;
  }
  var listeners = [];
  window.onNative = function (e) { for (var i = 0; i < listeners.length; i++) listeners[i](e); };
  function listen(f) { listeners.push(f); }
  var toastTimer;
  function toast(text) {
    var t = document.getElementById('toast');
    if (!t) { t = el('div', { id: 'toast', 'class': 'toast' }); document.body.appendChild(t); }
    t.textContent = text; t.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.style.display = 'none'; }, 2600);
  }
  var DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function arabicNumber(n) { return String(n).replace(/[0-9]/g, function (d) { return DIGITS[d]; }); }
  function speedText(v) { return 'x' + (v === 1 ? '1.0' : String(v)); }
  function stripBasmala(text) {
    var w = text.split(' ');
    return w.length > 4 && w[0].charAt(0) === 'ب' && w[1] === 'ٱللَّهِ' && w[3] === 'ٱلرَّحِيمِ'
      ? w.slice(4).join(' ') : text;
  }

  // ---- look -------------------------------------------------------------------------------
  function apply() {
    S = Desk.settings();
    var b = document.body;
    b.className = b.className.replace(/\b(theme|layout)-\S+/g, '').replace(/\bquran-block\b/g, '').trim();
    b.classList.add('theme-' + S.theme, 'layout-' + S.layout);
    if (S.quranBlock && S.layout === 'quran') b.classList.add('quran-block');
    var r = document.documentElement.style;
    r.setProperty('--ar-size', S.ar + 'px'); r.setProperty('--tr-size', S.tr + 'px');
    r.setProperty('--qfont', S.font === 'QuranFont' ? 'QuranFont' : '"' + S.font + '"');
    var custom = document.getElementById('user-theme');
    if (/^user-/.test(S.theme)) {
      if (!custom) { custom = el('link', { id: 'user-theme', rel: 'stylesheet' }); document.head.appendChild(custom); }
      custom.href = Desk.userUrl('themes', S.theme.slice(5), '.css');
    } else if (custom) custom.remove();
  }
  apply();

  // ---- verses ------------------------------------------------------------------------------
  var reader = document.getElementById('reader');
  var QDATA = RD.QDATA;
  var transList = (S.trans || ['uz']).filter(function (id) { return id === 'uz' || RD.TRANS[id]; });
  if (!transList.length) transList = ['uz'];
  function transText(id, s, a) {
    if (id === 'uz') return QDATA[s].uz[a - 1];
    var t = RD.TRANS[id];
    return t && t.lines[Desk.gid(s, a)] || '';
  }
  function transName(id) { return id === 'uz' ? 'Muhammad Sodiq Muhammad Yusuf' : RD.TRANS[id].name; }

  // speed and repetitions of every verse of the page, per sura
  var ayaPb = {};
  function pbOf(s) { if (!ayaPb[s]) ayaPb[s] = call('ayaPlayback', s) || {}; return ayaPb[s]; }
  function setAyaPb(s, n, speed, repeat) {
    repeat = Math.max(1, Math.min(10, repeat));
    var pb = pbOf(s);
    if (speed === 1 && repeat === 1) delete pb[n]; else pb[n] = [speed, repeat];
    call('setAyaPlayback', s, n, speed, repeat);
  }
  var redraw = {};
  listen(function (e) {
    if (e.type !== 'ayaReset') return;
    if (ayaPb[e.sura]) delete ayaPb[e.sura][e.aya];
    if (redraw[e.sura + '_' + e.aya]) redraw[e.sura + '_' + e.aya]();
  });
  function ayaTools(s, n) {
    var row = el('div', { 'class': 'aya-tools' });
    var listenBtn = el('button', { 'class': 'aya-listen', title: 'Oyatni tinglash (qayta bosilsa to‘xtaydi)', 'aria-label': n + '-oyatni tinglash' },
      [el('img', { src: 'res/ui/sarf/headphones.png', alt: '' })]);
    listenBtn.onclick = function () { window.javaFunction('SARF::PLAY_AYA', s, n); };
    var seg = el('div', { 'class': 'pb-seg', role: 'group', 'aria-label': 'Tezlik' });
    var count = el('b', { 'class': 'pb-count' });
    function value() { return pbOf(s)[n] || [1, 1]; }
    function draw() {
      var v = value();
      seg.innerHTML = '';
      [0.5, 0.75, 1].forEach(function (sp) {
        seg.appendChild(el('button', { 'class': v[0] === sp ? 'on' : '', text: speedText(sp), title: 'Oyat tezligi',
          onclick: function () { setAyaPb(s, n, sp, value()[1]); draw(); } }));
      });
      count.textContent = '↻ ' + v[1];
      row.classList.toggle('custom', v[0] !== 1 || v[1] !== 1);
    }
    var less = el('button', { 'class': 'pb-step', text: '−', title: 'Kamroq qaytarish', onclick: function () { setAyaPb(s, n, value()[0], value()[1] - 1); draw(); } });
    var more = el('button', { 'class': 'pb-step', text: '+', title: 'Ko‘proq qaytarish', onclick: function () { setAyaPb(s, n, value()[0], value()[1] + 1); draw(); } });
    draw();
    redraw[s + '_' + n] = draw;
    [listenBtn, seg, el('div', { 'class': 'pb-rep', title: 'Qaytarish soni' }, [less, count, more])].forEach(function (c) { row.appendChild(c); });
    return row;
  }

  var marks = Desk.read('qs.bookmarks', null);
  function marked(s, a) {
    var key = s + ':' + a, found = false;
    ((marks && marks.folders) || []).forEach(function (f) { f.items.forEach(function (i) { if (i.s + ':' + i.a === key) found = true; }); });
    return found;
  }

  for (var g = from; g < to; g++) {
    var p = Desk.ref(g), s = p.s, n = p.a, data = QDATA[s];
    if (!data) continue;
    if (n === 1) {
      reader.appendChild(el('div', { 'class': 'sura-head' }, [el('div', { 'class': 'ar', text: 'سُورَةُ ' + window.SURAS[s - 1][1] }),
        el('div', { 'class': 'uz' }, [s + '. ' + Desk.name(s, S.names === 'ar' ? 'uz' : S.names) + ' surasi',
          el('small', { text: ' · ' + Desk.count(s) + ' oyat · ' + Desk.place(s) })])]));
      if (s !== 1 && s !== 9 && QDATA[1]) {
        var b = el('div', { 'class': 'bismillah' });
        b.appendChild(el('span', { 'data-sarf-sura': '1', 'data-sarf-aya': '1', text: QDATA[1].ar[0] }));
        reader.appendChild(b);
      }
    }
    var text = n === 1 && s !== 1 && s !== 9 ? stripBasmala(data.ar[0]) : data.ar[n - 1];
    var q = el('div', { 'class': 'quran', lang: 'ar' });
    q.appendChild(el('span', { 'data-sarf-sura': String(s), 'data-sarf-aya': String(n), text: text }));
    q.appendChild(document.createTextNode(' '));
    q.appendChild(el('a', { id: 'sign_' + s + '_' + n, 'class': 'ayaSign', href: 'javascript:void(0)', title: s + ':' + n + ' — oyat menyusi',
      text: '﴿' + arabicNumber(n) + '﴾', onclick: ayaMenu.bind(null, s, n) }));
    var rk = S.ruku ? Desk.rukuEndingAt(g) : 0;
    if (rk) {
      q.appendChild(document.createTextNode(' '));
      q.appendChild(el('span', { 'class': 'rukuSign', title: rk + '-ruku‘ shu oyatda tugaydi (' + s + '-suradagi ' + Desk.rukuInSura(rk) + '-ruku‘)' },
        ['ع', el('sup', { text: String(Desk.rukuInSura(rk)) })]));
    }
    var box = el('div', { 'class': 'aya' + (marked(s, n) ? ' marked' : ''), id: s + '_' + n, 'data-g': String(g) }, [q]);
    transList.forEach(function (id) {
      var t = RD.TRANS[id], d = t && t.direction === 'rtl' ? 'rtl' : 'ltr';
      var div = el('div', { 'class': 'trans', lang: t ? t.language || '' : 'uz', dir: d, 'data-t': id });
      if (transList.length > 1) div.appendChild(el('span', { 'class': 'tname', text: transName(id) }));
      div.appendChild(document.createTextNode(n + '. ' + transText(id, s, n)));
      box.appendChild(div);
    });
    box.appendChild(ayaTools(s, n));
    box.addEventListener('contextmenu', function (e) {
      if (e.target.closest && e.target.closest('.sarf-panel')) return;
      var bx = e.currentTarget; e.preventDefault();
      ayaMenu(Number(bx.id.split('_')[0]), Number(bx.id.split('_')[1]), e);
    });
    reader.appendChild(box);
  }
  // page navigation under the last verse
  if (QS) {
    var nav = el('div', { 'class': 'page-nav' }), info = QS.neighbours(from, to);
    var prevBtn = el('button', { onclick: function () { QS.page(-1); } }, ['‹ Oldingi sahifa', el('small', { text: info.prev || '' })]);
    var nextBtn = el('button', { onclick: function () { QS.page(1); } }, ['Keyingi sahifa ›', el('small', { text: info.next || '' })]);
    prevBtn.disabled = !info.prev; nextBtn.disabled = !info.next;
    nav.appendChild(prevBtn); nav.appendChild(nextBtn);
    reader.appendChild(nav);
  }

  function ayaMenu(s, n, event) {
    if (event && event.preventDefault) event.preventDefault();
    if (!QS) return;
    var x = 0, y = 0;
    if (event && event.clientX !== undefined && (event.clientX || event.clientY)) { x = event.clientX; y = event.clientY; }
    else { var r = document.getElementById('sign_' + s + '_' + n).getBoundingClientRect(); x = r.left; y = r.bottom; }
    focus(s, n, false);
    QS.ayaMenu(s, n, x, y);
  }

  // ---- position, focus and search marks ------------------------------------------------------
  var focused = null;
  function boxOf(s, a) { return document.getElementById(s + '_' + a); }
  function focus(s, a, scroll) {
    if (focused) focused.classList.remove('focus');
    focused = boxOf(s, a);
    if (!focused) return false;
    focused.classList.add('focus');
    if (scroll) {
      var r = focused.getBoundingClientRect();
      if (scroll === 'always' || r.top < 0 || r.bottom > window.innerHeight) focused.scrollIntoView({ block: 'start' });
    }
    return true;
  }
  function topAya() {
    var boxes = reader.getElementsByClassName('aya');
    for (var i = 0; i < boxes.length; i++) if (boxes[i].getBoundingClientRect().bottom > 20) return Number(boxes[i].getAttribute('data-g'));
    return from;
  }
  var scrollTimer;
  window.addEventListener('scroll', function () {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () { if (QS) QS.position(topAya()); }, 200);
    hideTip();
  }, { passive: true });

  // Lug'at (vocabulary) marks: the words not yet memorised (or the memorised ones) are tinted
  var lgTimer = null;
  function applyLugat() {
    var mode = Desk.settings().lugatMark || 'off';
    Array.prototype.forEach.call(document.querySelectorAll('.lg-unk, .lg-kn'), function (w) { w.classList.remove('lg-unk', 'lg-kn'); });
    if (mode === 'off' || !QS || !QS.lugatReady) return;
    QS.lugatReady(function () {
      Array.prototype.forEach.call(document.querySelectorAll('[data-sarf-aya]'), function (anchor) {
        var s = Number(anchor.getAttribute('data-sarf-sura')), a = Number(anchor.getAttribute('data-sarf-aya'));
        Array.prototype.forEach.call(anchor.querySelectorAll('[data-tj]'), function (w) {
          var st = QS.lugatState(s, a, Number(w.getAttribute('data-tj')));
          if (st === 'unknown' && mode === 'unknown') w.classList.add('lg-unk');
          else if (st === 'known' && mode === 'known') w.classList.add('lg-kn');
        });
      });
    });
  }
  window.lugatRepaint = applyLugat;
  if ((Desk.settings().lugatMark || 'off') !== 'off') {
    new MutationObserver(function () { clearTimeout(lgTimer); lgTimer = setTimeout(applyLugat, 250); }).observe(document.body, { childList: true, subtree: true });
    setTimeout(applyLugat, 300);
  }

  // Search marks: dictionary words by their number in the verse (data-tj), or text pieces.
  var MARKS = /[ً-ٰٟۖ-ۭـ]/g;
  function fold(s) { return s.replace(MARKS, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه'); }
  var markTimer = null;
  function clearMarks() {
    clearInterval(markTimer);
    Array.prototype.forEach.call(document.querySelectorAll('.qs-hit'), function (e) { e.classList.remove('qs-hit'); });
    Array.prototype.forEach.call(document.querySelectorAll('.trans mark'), function (m) { m.replaceWith(document.createTextNode(m.textContent)); });
  }
  function mark(spec) {
    clearMarks();
    if (!spec) return;
    var box = boxOf(spec.s, spec.a);
    if (!box) return;
    var arTerms = (spec.ar || []).map(fold).filter(Boolean), trTerms = (spec.tr || []).filter(Boolean);
    if (trTerms.length) Array.prototype.forEach.call(box.querySelectorAll('.trans'), function (t) { markText(t, trTerms, spec.caseSensitive); });
    var tries = 0;
    function words() {
      var anchor = box.querySelector('[data-sarf-aya="' + spec.a + '"]');
      if (!anchor) return true;
      if (!anchor.getAttribute('data-sarf-bound') && ++tries < 40) return false;
      Array.prototype.forEach.call(anchor.querySelectorAll('[data-tj]'), function (w) {
        var k = Number(w.getAttribute('data-tj')), t = fold(w.getAttribute('data-tj-text') || w.textContent);
        var hit = (spec.words || []).indexOf(k) >= 0 || arTerms.some(function (term) { return t.indexOf(term) >= 0; });
        if (hit) w.classList.add('qs-hit');
      });
      return true;
    }
    if (!words()) markTimer = setInterval(function () { if (words()) clearInterval(markTimer); }, 150);
  }
  function markText(node, terms, caseSensitive) {
    var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null, false), list = [], t;
    while ((t = walker.nextNode())) if (!(t.parentNode.classList && t.parentNode.classList.contains('tname'))) list.push(t);
    var norm = function (x) { return caseSensitive ? x : x.toLowerCase().replace(/[’‘'`ʻʼ]/g, '‘'); };
    list.forEach(function (tn) {
      var text = tn.nodeValue, low = norm(text), ranges = [];
      terms.forEach(function (term) {
        var needle = norm(term), i = 0;
        while (needle && (i = low.indexOf(needle, i)) >= 0) { ranges.push([i, i + needle.length]); i += needle.length; }
      });
      if (!ranges.length) return;
      ranges.sort(function (x, y) { return x[0] - y[0]; });
      var frag = document.createDocumentFragment(), at = 0;
      ranges.forEach(function (r) {
        if (r[0] < at) return;
        frag.appendChild(document.createTextNode(text.slice(at, r[0])));
        frag.appendChild(el('mark', { text: text.slice(r[0], r[1]) }));
        at = r[1];
      });
      frag.appendChild(document.createTextNode(text.slice(at)));
      tn.parentNode.replaceChild(frag, tn);
    });
  }

  // ---- recitation -------------------------------------------------------------------------------
  var lastPlayed = null;
  function onState(st) {
    var old = document.querySelector('.aya.current'); if (old) old.classList.remove('current', 'reciting', 'fetching');
    if (!st.sura || !st.playing) { lastPlayed = null; return; }
    var box = boxOf(st.sura, st.aya);
    if (!box) return;
    box.classList.add('current');
    box.classList.toggle('reciting', !!st.playing && !st.paused && !st.loading);
    box.classList.toggle('fetching', !!st.loading);
    var key = st.sura + ':' + st.aya;
    if (st.playing && key !== lastPlayed && !document.body.classList.contains('sarf-open')) {
      var r = box.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    lastPlayed = key;
  }
  listen(function (e) { if (e.type === 'state') onState(e); else if (e.type === 'error') toast(e.message); });
  if (N) onState(call('state') || {});

  // ---- tajvid and tasrif ------------------------------------------------------------------------
  function lockTasrif(panel) {
    var on = !!Desk.settings().tajweed;
    Array.prototype.forEach.call(panel.querySelectorAll('.sarf-action-schema, .sarf-action-bob'), function (b) {
      if (!b.hasAttribute('data-own')) b.setAttribute('data-own', b.disabled ? '1' : '0');
      b.disabled = on || b.getAttribute('data-own') === '1';
      if (on && b.getAttribute('aria-expanded') === 'true') b.click();
      b.title = on ? 'Tasrif rejimida ochiladi' : '';
    });
    Array.prototype.forEach.call(panel.querySelectorAll('.sarf-tasrif-controls'), function (c) {
      var note = c.nextElementSibling && c.nextElementSibling.classList.contains('tasrif-note') ? c.nextElementSibling : null;
      if (on && !note) {
        var go = el('button', { 'class': 'tasrif-go', text: '«Tasrif»', onclick: function () { if (QS) QS.setTajweed(false); } });
        note = el('div', { 'class': 'tasrif-note', role: 'note' }, ['Tasrif va Boblar jadvallarini ko‘rish uchun ', go, ' tugmasini bosing']);
        c.parentNode.insertBefore(note, c.nextSibling);
      } else if (!on && note) note.remove();
    });
  }
  function setTajweed(on) {
    if (window.sarfTajweed) window.sarfTajweed(on);
    hideTip();
    var p = document.getElementById('sarf-analysis'); if (p) lockTasrif(p);
  }

  var tip = null, tipListen = null;
  function hideTip() {
    if (tip) { tip.remove(); tip = null; tipListen = null; }
    Array.prototype.forEach.call(document.querySelectorAll('.tj-picked, .tj-word'), function (o) { o.classList.remove('tj-picked', 'tj-word'); });
  }
  function ruleOf(e) { return (e.className.match(/(?:^|\s)tj-([a-q])(?:\s|$)/) || [])[1]; }
  function ruleText(code) { var t = (window.sarfTajweedRules || {})[code] || ''; var p = t.split(' — '); return [p[0], p.slice(1).join(' — ')]; }
  function ruleRow(code, letters, picked) {
    var r = ruleText(code);
    return el('div', { 'class': 'tj-rule' + (picked ? ' picked' : '') }, [
      el('span', { 'class': 'tj-sample tj-' + code, text: letters }),
      el('div', null, [el('b', { text: r[0] }), el('span', { text: r[1] })])]);
  }
  function showTip(t) {
    hideTip();
    var word = t.closest('[data-tj-text]'), anchor = t.closest('[data-sarf-aya]');
    var pickedCode = ruleOf(t), rows = [], seen = {};
    t.classList.add('tj-picked');
    if (word) {
      word.classList.add('tj-word');
      Array.prototype.forEach.call(word.querySelectorAll('[class*="tj-"]'), function (p) {
        var c = ruleOf(p); if (!c) return;
        if (seen[c]) { seen[c].letters += ' ' + p.textContent; return; }
        seen[c] = { code: c, letters: p.textContent }; rows.push(seen[c]);
      });
    }
    if (!rows.length) rows.push({ code: pickedCode, letters: t.textContent });
    var head = el('div', { 'class': 'tj-head' }, [el('span', { 'class': 'tj-whole', text: word ? word.getAttribute('data-tj-text') : t.textContent })]);
    if (word && anchor) {
      var s = Number(anchor.getAttribute('data-sarf-sura')), a = Number(anchor.getAttribute('data-sarf-aya')), w = Number(word.getAttribute('data-tj')) + 1;
      tipListen = el('button', { 'class': 'sarf-listen tj-listen', title: 'So‘zni tinglash', 'aria-label': 'So‘zni tinglash' },
        [el('img', { src: 'res/ui/sarf/headphones.png', alt: '' })]);
      tipListen.onclick = function (e) { e.stopPropagation(); call('playWord', s, a, w); };
      head.appendChild(tipListen);
    }
    tip = el('div', { 'class': 'tj-tip', role: 'dialog' }, [head].concat(rows.map(function (r) { return ruleRow(r.code, r.letters, r.code === pickedCode); })));
    tip.onclick = hideTip;
    document.body.appendChild(tip);
    var rect = t.getBoundingClientRect(), h = tip.offsetHeight;
    tip.style.top = Math.max(8, rect.top - h - 10 > 8 ? rect.top - h - 10 : Math.min(rect.bottom + 10, window.innerHeight - h - 8)) + 'px';
  }
  listen(function (e) {
    if (e.type !== 'word' || !tipListen) return;
    tipListen.classList.toggle('busy', e.status === 'loading');
    tipListen.classList.toggle('playing', e.status === 'playing');
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[class^="tj-"], [class*=" tj-"]');
    if (t && t.classList.contains('tj-word')) t = null;
    if (!Desk.settings().tajweed || !t || !ruleOf(t) || !t.closest('#reader')) {
      if (!(e.target.closest && e.target.closest('.tj-tip'))) hideTip();
      return;
    }
    e.preventDefault(); e.stopPropagation();
    showTip(t);
  }, true);

  // ---- the sarf panel -----------------------------------------------------------------------------
  window.sarfOpened = function () {
    var panel = document.getElementById('sarf-analysis');
    if (!panel) return;
    document.body.classList.add('sarf-open');
    var placeListen = function () {
      var close = panel.querySelector('.sarf-close'), l = panel.querySelector('.sarf-listen');
      if (close && l && close.offsetWidth) l.style.right = (10 + close.offsetWidth + 16) + 'px';
      var full = panel.querySelector('.sarf-full-btn');
      if (full && l) full.style.right = (parseInt(l.style.right, 10) || 110) + 50 + 'px';
    };
    if (!panel.getAttribute('data-app')) {
      panel.setAttribute('data-app', '1');
      var listenBtn = el('button', { 'class': 'sarf-listen', title: 'So‘zni tinglash', 'aria-label': 'So‘zni tinglash' },
        [el('img', { src: 'res/ui/sarf/headphones.png', alt: '' })]);
      listenBtn.onclick = function () { var w = RD.lastWord(); if (w) call('playWord', w.s, w.a, w.w); };
      panel.appendChild(listenBtn);
      // like a document window: the panel can fill the page (also by double-clicking its title)
      var full = el('button', { 'class': 'sarf-full-btn' });
      var drawFull = function () {
        var on = !!Desk.settings().sarfFull, t = on ? 'Kichraytirish' : 'To‘liq ochish';
        document.body.classList.toggle('sarf-full', on);
        full.title = t; full.setAttribute('aria-label', t);
        full.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (on
          ? 'M8 4h2v6H4V8h4zm6 0h2v4h4v2h-6zM4 14h6v6H8v-4H4zm10 0h6v2h-4v4h-2z'
          : 'M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z') + '"/></svg>';
      };
      var toggleFull = function () { var st = Desk.settings(); st.sarfFull = !st.sarfFull; Desk.save(st); drawFull(); };
      full.onclick = toggleFull;
      panel.addEventListener('dblclick', function (e) { if (e.target.closest && e.target.closest('h2')) toggleFull(); });
      panel.appendChild(full);
      drawFull();
      listen(function (e) {
        if (e.type !== 'word') return;
        listenBtn.classList.toggle('busy', e.status === 'loading');
        listenBtn.classList.toggle('playing', e.status === 'playing');
      });
      new MutationObserver(function () {
        if (panel.style.display === 'none') document.body.classList.remove('sarf-open');
      }).observe(panel, { attributes: true, attributeFilter: ['style'] });
    }
    placeListen();
    lugatStrip(panel);
    enlargeArabic(panel);
    lockTasrif(panel);
  };
  // Lug'at strip in the word panel: tick the word as memorised, see the other forms of its root.
  function lugatStrip(panel) {
    var old = panel.querySelector('.lg-strip'); if (old) old.remove();
    var w = RD.lastWord(); if (!w || !QS || !QS.lugatReady) return;
    QS.lugatReady(function () {
      var info = QS.lugatWord(w.s, w.a, w.w - 1), again = panel.querySelector('.lg-strip');
      if (again) again.remove();
      if (!info) return;
      var box = el('div', { 'class': 'lg-strip' });
      function line(r, sub) {
        var cb = el('input', { type: 'checkbox', 'aria-label': 'Yodlandi' }); cb.checked = r.known;
        cb.onchange = function () { QS.lugatSet(r.key, cb.checked); };
        return el('label', { 'class': 'lg-line' + (sub ? ' lg-sub' : '') }, [cb, el('span', { 'class': 'app-ar lg-f', text: r.form }),
          el('span', { 'class': 'lg-g', text: r.gloss }), el('small', { text: r.pos + ' · ' + r.n + ' marta' })]);
      }
      box.appendChild(el('b', { 'class': 'lg-h', text: 'Lug‘at — yodlandi' }));
      info.main.forEach(function (r) { box.appendChild(line(r, false)); });
      if (info.similar.length) {
        var det = el('details', { 'class': 'lg-sim' }, [el('summary', { text: 'O‘xshash shakllar (' + info.similar.length + ')' })]);
        info.similar.forEach(function (r) { det.appendChild(line(r, true)); });
        box.appendChild(det);
      }
      var h2 = panel.querySelector('h2');
      if (h2 && h2.nextSibling) panel.insertBefore(box, h2.nextSibling); else panel.appendChild(box);
    });
  }
  // Arabic inside the Uzbek explanations is wrapped so it can be shown larger.
  var ARABIC_RUN = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]+(?:[\s‌]+[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]+)*/g;
  var enlarging = false, watched = false;
  function enlargeArabic(panel) {
    if (enlarging) return;
    enlarging = true;
    var walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT, null, false), nodes = [], n;
    while ((n = walker.nextNode())) {
      if (!/[؀-ۿ]/.test(n.nodeValue)) continue;
      var skip = false;
      for (var e = n.parentNode; e && e !== panel; e = e.parentNode)
        if (e.classList && (e.classList.contains('sarf-ar') || e.classList.contains('app-ar'))) { skip = true; break; }
      if (!skip) nodes.push(n);
    }
    nodes.forEach(function (t) {
      var text = t.nodeValue, frag = document.createDocumentFragment(), at = 0, m;
      ARABIC_RUN.lastIndex = 0;
      while ((m = ARABIC_RUN.exec(text))) {
        frag.appendChild(document.createTextNode(text.slice(at, m.index)));
        var sp = document.createElement('span'); sp.className = 'app-ar'; sp.dir = 'rtl'; sp.lang = 'ar'; sp.textContent = m[0];
        frag.appendChild(sp); at = m.index + m[0].length;
      }
      frag.appendChild(document.createTextNode(text.slice(at)));
      t.parentNode.replaceChild(frag, t);
    });
    enlarging = false;
    if (!watched) {
      watched = true;
      new MutationObserver(function () { enlargeArabic(panel); lockTasrif(panel); }).observe(panel, { childList: true, subtree: true });
    }
  }
  function closePanel() {
    var panel = document.getElementById('sarf-analysis');
    if (panel && panel.style.display !== 'none') { var c = panel.querySelector('.sarf-close'); if (c) { c.click(); return true; } }
    return false;
  }

  // ---- keys go to the window's menu shortcuts ---------------------------------------------------------
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && (tip || closePanel())) { hideTip(); e.preventDefault(); return; }
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (QS && !typing && QS.key(e)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.addEventListener('mouseup', function (e) { if (QS && (e.button === 3 || e.button === 4)) { e.preventDefault(); QS.history(e.button === 3 ? -1 : 1); } });
  window.addEventListener('wheel', function (e) {
    if (!e.ctrlKey || !QS) return;
    e.preventDefault(); QS.zoom(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });

  window.R = {
    apply: apply, focus: focus, mark: mark,
    scrollTo: function (s, a) { var b = boxOf(s, a); if (b) b.scrollIntoView({ block: 'start' }); }, clearMarks: clearMarks, setTajweed: setTajweed, closePanel: closePanel,
    range: function () { return { from: from, to: to }; },
    has: function (g) { return g >= from && g < to; },
    top: topAya,
    print: function () { window.print(); },
    html: function () { return '<!DOCTYPE html>\n' + document.documentElement.outerHTML; },
    focused: function () { return focused ? Number(focused.getAttribute('data-g')) : -1; },
    refreshMarks: function () {
      marks = Desk.read('qs.bookmarks', null);
      Array.prototype.forEach.call(reader.getElementsByClassName('aya'), function (b) {
        var p = b.id.split('_'); b.classList.toggle('marked', marked(Number(p[0]), Number(p[1])));
      });
    }
  };
  if (QS) QS.readerReady(window.R);
})();
