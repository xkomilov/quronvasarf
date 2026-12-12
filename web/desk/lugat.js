/* Qur'on va Sarf 3 - Windows. Muallif: Xayrullo Komilov.
 * Lug'at (Qur'on so'zlarini yodlash): har bir surada birinchi marta uchraydigan so'zlar o'zak bo'yicha
 * saralanadi; o'zakni bosganda shu o'zakdan hosil bo'lgan barcha shakllar tarjimasi bilan chiqadi.
 * Yodlangan so'zlar belgilanadi, statistika ko'rsatiladi. Ma'lumot: sarf bazasidagi o'zak oilalari
 * (res/ui/sarf/families.js: [shakl, tur, bob, uchrash soni, birinchi uchragan joy, tarjima, id]). */
(function () {
  'use strict';
  var Q3 = window.Q3, el = Q3.el, toast = Q3.toast;
  var KEY = 'qs.lugat';                       // yodlangan so'zlar: { "o'zak|shakl|tur|bob": vaqt }
  var FAM = null, ROWS = null, TOTAL = 0, loading = null;
  var KNOWN = null;
  var POS = { N: 'ism', ADJ: 'sifat', PN: 'atoqli ot', V: 'fe‘l', PRON: 'olmosh', DEM: 'ishora olmoshi', REL: 'nisbiy olmosh',
    T: 'zamon zarfi', LOC: 'makon zarfi', P: 'old ko‘makchi', NEG: 'inkor harfi', COND: 'shart harfi', CONJ: 'bog‘lovchi', INTG: 'so‘roq harfi' };

  // ---- ma'lumot ----------------------------------------------------------------------------------------
  function load(done) {
    if (ROWS) { done(); return; }
    if (loading) { loading.push(done); return; }
    loading = [done];
    var old = window.sarfFamilies;
    window.sarfFamilies = function (d) { FAM = d; };
    var e = document.createElement('script'); e.src = 'web/res/ui/sarf/families.js'; e.charset = 'utf-8';
    e.onload = e.onerror = function () {
      window.sarfFamilies = old;
      ROWS = []; TOTAL = 0;
      Object.keys(FAM || {}).forEach(function (root) {
        FAM[root].forEach(function (r) {
          var row = { root: root, form: r[0], pos: r[1], bob: r[2], n: r[3], first: r[4], gloss: r[5],
            sura: Math.floor(r[4] / 1e6), aya: Math.floor(r[4] / 1e3) % 1e3 };
          row.key = root + '|' + r[0] + '|' + r[1] + '|' + r[2];
          ROWS.push(row); TOTAL += row.n;
        });
      });
      var f = loading; loading = null;
      f.forEach(function (x) { x(); });
    };
    document.head.appendChild(e);
  }

  function known() { if (!KNOWN) { try { KNOWN = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { KNOWN = {}; } } return KNOWN; }
  function saveKnown() { try { localStorage.setItem(KEY, JSON.stringify(known())); } catch (e) {} if (Q3.lugatRepaint) Q3.lugatRepaint(); }
  function setKnown(row, on) { var k = known(); if (on) k[row.key] = Date.now(); else delete k[row.key]; }

  function posName(r) { return (POS[r.pos] || 'so‘z') + (r.pos === 'V' && r.bob ? ' · ' + r.bob + ' bob' : ''); }
  function byRoot(rows) {
    var m = {};
    rows.forEach(function (r) { (m[r.root] = m[r.root] || []).push(r); });
    return m;
  }
  function stats() {
    var k = known(), words = 0, uses = 0, total = ROWS.length, perSura = {};
    ROWS.forEach(function (r) {
      var p = perSura[r.sura] = perSura[r.sura] || { all: 0, got: 0 };
      p.all++;
      if (k[r.key]) { words++; uses += r.n; p.got++; }
    });
    return { words: words, total: total, uses: uses, pct: TOTAL ? uses * 100 / TOTAL : 0, perSura: perSura };
  }
  function pct(x) { return (x >= 10 ? x.toFixed(0) : x.toFixed(1)).replace('.', ',') + '%'; }

  // ---- oyna ----------------------------------------------------------------------------------------------
  var state = { sura: 1, sort: 'abc', filter: 'all', q: '' };

  function lugat() {
    var box = el('div', { 'class': 'lugat' }), sum = el('div', { 'class': 'lg-sum' }), list = el('div', { 'class': 'list lg-list' });
    var sel = el('select', { title: 'Sura' }), q = el('input', { type: 'text', placeholder: 'Arabcha o‘zak yoki o‘zbekcha tarjima…' });
    var sortSel = el('select', { title: 'Tartib' }, [el('option', { value: 'abc', text: 'Alifbo tartibida' }), el('option', { value: 'freq', text: 'Ko‘p uchraganlari oldin' })]);
    var filSel = el('select', { title: 'Ko‘rsatish' }, [el('option', { value: 'all', text: 'Hammasi' }), el('option', { value: 'todo', text: 'Yodlanmaganlar' }), el('option', { value: 'done', text: 'Yodlanganlar' })]);
    var open = {};                              // ochiq o'zaklar
    var d;

    function fillSura() {
      var st = stats(), cur = sel.value || state.sura;
      sel.innerHTML = '';
      for (var s = 1; s <= 114; s++) {
        var p = st.perSura[s] || { all: 0, got: 0 };
        sel.appendChild(el('option', { value: s, text: s + '. ' + Q3.suraName(s) + (p.all ? ' — ' + p.got + '/' + p.all : ' — yangi so‘z yo‘q') }));
      }
      sel.value = cur;
    }
    function drawSum() {
      var st = stats();
      sum.innerHTML = '';
      sum.appendChild(el('div', { 'class': 'lg-bar' }, [el('i', { style: 'width:' + Math.min(100, st.pct).toFixed(1) + '%' })]));
      sum.appendChild(el('div', { text: 'Yodlangan: ' + st.words + ' / ' + st.total + ' so‘z shakli · Qur’on matnining ≈ ' + pct(st.pct) + ' qismini tushunasiz' }));
    }
    function matches(r) {
      var f = filSel.value, k = known()[r.key];
      if (f === 'todo' && k) return false;
      if (f === 'done' && !k) return false;
      var t = q.value.trim().toLowerCase();
      if (t && r.root.indexOf(t) < 0 && r.form.indexOf(t) < 0 && r.gloss.toLowerCase().indexOf(t) < 0) return false;
      return true;
    }
    function formRow(r, mine) {
      var on = !!known()[r.key];
      var cb = el('input', { type: 'checkbox', title: 'Yodlandi' }); cb.checked = on;
      var row = el('div', { 'class': 'row lg-form' + (mine ? '' : ' other') }, [
        cb,
        el('span', { 'class': 'ar lg-ar', text: r.form }),
        el('div', { 'class': 'grow' }, [el('b', { text: r.gloss }), el('small', { text: posName(r) + ' · Qur’onda ' + r.n + ' marta' + (mine ? '' : ' · birinchi: ' + r.sura + ':' + r.aya) })]),
        el('button', { 'class': 'tb lg-go', title: 'Birinchi uchragan oyatga o‘tish', text: r.sura + ':' + r.aya, onclick: function () { d.close(); Q3.go(Desk.gid(r.sura, r.aya)); } })]);
      cb.onchange = function () { setKnown(r, cb.checked); saveKnown(); drawSum(); fillSura(); redrawHead(row, r.root); };
      return row;
    }
    function redrawHead() { drawList(true); }

    function drawList(keepScroll) {
      var top = list.scrollTop;
      list.innerHTML = '';
      var mine = ROWS.filter(function (r) { return r.sura === Number(sel.value); });
      var groups = byRoot(mine), roots = Object.keys(groups);
      if (!roots.length) list.appendChild(el('div', { 'class': 'row', text: 'Bu surada oldin uchramagan yangi so‘z yo‘q.' }));
      var cnt = function (g) { return g.reduce(function (a, r) { return a + r.n; }, 0); };
      roots.sort(sortSel.value === 'freq' ? function (a, b) { return cnt(groups[b]) - cnt(groups[a]) || (a < b ? -1 : 1); } : function (a, b) { return a === '' ? 1 : b === '' ? -1 : (a < b ? -1 : a > b ? 1 : 0); });
      var shown = 0, total = 0;
      roots.forEach(function (root) {
        var g = groups[root].slice().sort(function (a, b) { return b.n - a.n; });
        var vis = g.filter(matches);
        if (!vis.length) return;
        shown += vis.length; total += g.length;
        var got = g.filter(function (r) { return known()[r.key]; }).length, isOpen = !!open[root];
        var all = FAM[root] || [];
        var head = el('div', { 'class': 'row folder lg-root', onclick: function () { open[root] = !open[root]; drawList(true); } }, [
          el('span', { 'class': 'lg-caret', text: isOpen ? '▾' : '▸' }),
          el('span', { 'class': 'ar lg-rootar', text: root ? root.split('').join(' ') : 'Harf va olmoshlar' }),
          el('div', { 'class': 'grow' }, [el('small', { text: g.length + ' ta yangi so‘z' + (all.length > g.length ? ' · o‘zakning jami ' + all.length + ' shakli' : '') + ' · yodlangan: ' + got + '/' + g.length })]),
          el('button', { 'class': 'tb', title: 'Shu yangi so‘zlarning hammasini belgilash/olib tashlash', text: got === g.length ? 'Olib tashlash' : 'Hammasi yodlandi', onclick: function (e) {
            e.stopPropagation(); var on = got !== g.length; g.forEach(function (r) { setKnown(r, on); }); saveKnown(); drawSum(); fillSura(); drawList(true); } })]);
        list.appendChild(head);
        if (isOpen) {
          // o'zakning barcha shakllari: avval shu suradagi yangilari, keyin boshqa suralarda birinchi uchraganlari
          var forms = ROWS.filter(function (r) { return r.root === root; });
          forms.sort(function (a, b) { return (b.sura === Number(sel.value)) - (a.sura === Number(sel.value)) || b.n - a.n; });
          forms.forEach(function (r) { list.appendChild(formRow(r, r.sura === Number(sel.value))); });
        } else {
          vis.slice(0, 3).forEach(function (r) { list.appendChild(formRow(r, true)); });
          if (vis.length > 3) list.appendChild(el('div', { 'class': 'row lg-more', text: '… yana ' + (vis.length - 3) + ' ta (o‘zakni bosing)', onclick: function () { open[root] = true; drawList(true); } }));
        }
      });
      if (keepScroll) list.scrollTop = top;
      info.textContent = roots.length ? shown + ' ta so‘z ko‘rsatilmoqda' : '';
    }
    var info = el('small', { 'class': 'lg-info' });

    sel.onchange = function () { state.sura = Number(sel.value); open = {}; drawList(); list.scrollTop = 0; };
    sortSel.onchange = function () { state.sort = sortSel.value; drawList(); };
    filSel.onchange = function () { state.filter = filSel.value; drawList(); };
    q.oninput = function () { drawList(); };
    box.appendChild(el('div', { 'class': 'lg-tools' }, [sel, sortSel, filSel, q]));
    box.appendChild(sum); box.appendChild(list); box.appendChild(info);
    box.appendChild(el('p', { 'class': 'lg-note', text: 'Tarjimalar — sun’iy intellekt yozgan qoralama, mutaxassis tekshirmagan. Yodlash maslahati: o‘zakni o‘rganing — bitta o‘zak bilan 5–10 ta so‘z birdan yodlanadi.' }));

    d = Q3.dialog('Lug‘at — Qur’on so‘zlarini yodlash', [box], [
      { label: 'O‘rganish / takrorlash', run: function () { var n = Number(sel.value) || state.sura; d.close(); study(n); return false; } },
      { label: 'Statistika', run: function () { statsDialog(); return false; } },
      { label: 'Yopish', primary: true }], true);
    sel.value = state.sura; sortSel.value = state.sort; filSel.value = state.filter;
    load(function () { fillSura(); sel.value = state.sura; drawSum(); drawList(); });
  }

  function statsDialog() {
    load(function () {
      var st = stats(), k = known(), body = [];
      var days = {}, sd = srs().days; Object.keys(sd).forEach(function (ds) { days[ds] = sd[ds]; });
      var streak = 0, t = new Date(); if (!days[t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate()]) t.setDate(t.getDate() - 1);
      while (days[t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate()]) { streak++; t.setDate(t.getDate() - 1); }
      var rootsDone = 0, rm = byRoot(ROWS);
      Object.keys(rm).forEach(function (root) { if (root && rm[root].every(function (r) { return k[r.key]; })) rootsDone++; });
      var today = new Date(), tk = today.getFullYear() + '-' + (today.getMonth() + 1) + '-' + today.getDate();
      body.push(el('div', { 'class': 'lg-cards' }, [
        card(st.words + ' / ' + st.total, 'yodlangan so‘z shakllari'),
        card(pct(st.pct), 'Qur’on matni tushuniladi'),
        card(String(rootsDone), 'to‘liq yodlangan o‘zak'),
        card((days[tk] || 0) + ' · ' + streak + ' kun', 'bugungi javoblar · ketma-ket kunlar'),
        card(String(dueCount()), 'takrorlash kutmoqda')]));
      var tbl = el('div', { 'class': 'list lg-stat' });
      for (var s = 1; s <= 114; s++) {
        var p = st.perSura[s]; if (!p) continue;
        tbl.appendChild(el('div', { 'class': 'row' }, [el('span', { text: s + '. ' + Q3.suraName(s), style: 'width:180px' }),
          el('div', { 'class': 'lg-bar grow' }, [el('i', { style: 'width:' + (p.got * 100 / p.all).toFixed(1) + '%' })]),
          el('small', { text: p.got + ' / ' + p.all, style: 'width:80px;text-align:right' })]));
      }
      body.push(tbl);
      body.push(el('p', { 'class': 'lg-note', text: 'Matn foizi: yodlangan shakllarning Qur’ondagi uchrash soni jami uchrashga nisbatan. Belgilar shu kompyuterda saqlanadi.' }));
      Q3.dialog('Lug‘at statistikasi', body, [
        { label: 'Belgilarni nolga tushirish', run: function () { if (!confirm('Barcha yodlangan belgilar o‘chiriladi. Davom etasizmi?')) return false; KNOWN = {}; saveKnown(); SRS = { cards: {}, days: {}, goal: srs().goal }; saveSrs(); toast('Belgilar va takrorlash o‘chirildi'); } },
        { label: 'Yopish', primary: true }], true);
    });
  }
  function card(big, small) { return el('div', { 'class': 'lg-card' }, [el('b', { text: big }), el('small', { text: small })]); }

  // ---- o'rganish: kartochka va test, oraliq takrorlash (Leitner: 5 quti) ----------------------------------------
  var SKEY = 'qs.lugat.srs', SRS = null;
  var DAY = 86400000, GAP = [0, 0, 1, 3, 7, 14, 30];        // quti -> keyingi takrorlashgacha kunlar
  function today() { var t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); }
  function srs() {
    if (!SRS) {
      try { SRS = JSON.parse(localStorage.getItem(SKEY)); } catch (e) {}
      if (!SRS || typeof SRS !== 'object') SRS = {};
      SRS.cards = SRS.cards || {}; SRS.days = SRS.days || {}; SRS.goal = SRS.goal || 10;
      SRS.scope = SRS.scope || 'sura'; SRS.mode = SRS.mode || 'card'; SRS.dir = SRS.dir || 'ar';
    }
    return SRS;
  }
  function saveSrs() { try { localStorage.setItem(SKEY, JSON.stringify(srs())); } catch (e) {} }
  function dueCount() { var n = Date.now(), c = srs().cards, k = 0; for (var id in c) if (c[id][1] <= n) k++; return k; }
  function newToday() { var s = srs(); return s.nd === today() ? s.nn || 0 : 0; }
  // javob: to'g'ri bo'lsa quti oshadi (6-qutidan keyin - "yodlandi"), noto'g'ri bo'lsa 1-qutiga qaytadi
  function grade(row, right) {
    var s = srs(), c = s.cards[row.key] || [0, 0, 0], fresh = !s.cards[row.key];
    if (fresh) { s.nd = today(); s.nn = newToday() + 1; }
    if (right) { c[0] = Math.min(6, Math.max(c[0], 1) + 1); c[1] = Date.now() + GAP[c[0]] * DAY; if (c[0] >= 6) setKnown(row, true); }
    else { c[0] = 1; c[1] = Date.now() + 10 * 60000; setKnown(row, false); }
    c[2] = Date.now(); s.cards[row.key] = c;
    s.days[today()] = (s.days[today()] || 0) + 1;
    saveSrs(); saveKnown();
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function buildQueue(scopeSura) {
    var s = srs(), now = Date.now(), k = known(), byKey = {};
    ROWS.forEach(function (r) { byKey[r.key] = r; });
    var due = Object.keys(s.cards).filter(function (id) { return s.cards[id][1] <= now && byKey[id]; })
      .sort(function (a, b) { return s.cards[a][1] - s.cards[b][1]; }).map(function (id) { return byKey[id]; });
    var left = Math.max(0, s.goal - newToday());
    var pool = ROWS.filter(function (r) { return !s.cards[r.key] && !k[r.key] && (s.scope === 'all' || r.sura === scopeSura); })
      .sort(function (a, b) { return b.n - a.n; });
    return { due: due, fresh: pool.slice(0, left), poolSize: pool.length };
  }

  function study(scopeSura) {
    load(function () {
      var s = srs(), body = el('div', { 'class': 'lg-study' }), d, q = buildQueue(scopeSura), queue, idx = 0, done = 0, right = 0, finished = false, shown = false, onKey;
      queue = q.due.concat(q.fresh);

      var setup = el('div', { 'class': 'lg-tools' });
      function opt(label, key, vals) {
        var sel = el('select', { title: label }); vals.forEach(function (v) { sel.appendChild(el('option', { value: v[0], text: v[1] })); });
        sel.value = s[key]; sel.onchange = function () { s[key] = key === 'goal' ? Number(sel.value) : sel.value; saveSrs(); restart(); };
        return sel;
      }
      setup.appendChild(opt('Yangi so‘zlar manbai', 'scope', [['sura', 'Yangi so‘zlar: ' + Q3.suraName(scopeSura) + ' surasi'], ['all', 'Yangi so‘zlar: hamma sura (ko‘p uchraganlari)']]));
      setup.appendChild(opt('Usul', 'mode', [['card', 'Kartochka'], ['test', 'Test (4 variant)']]));
      setup.appendChild(opt('Yo‘nalish', 'dir', [['ar', 'Arabcha → o‘zbekcha'], ['uz', 'O‘zbekcha → arabcha']]));
      setup.appendChild(opt('Kunlik yangi so‘zlar', 'goal', [[5, 'Kuniga 5 yangi'], [10, 'Kuniga 10 yangi'], [20, 'Kuniga 20 yangi'], [30, 'Kuniga 30 yangi'], [50, 'Kuniga 50 yangi']]));
      var head = el('div', { 'class': 'lg-sum' }), stage = el('div', { 'class': 'lg-stage' });
      body.appendChild(setup); body.appendChild(head); body.appendChild(stage);

      function restart() { q = buildQueue(scopeSura); queue = q.due.concat(q.fresh); idx = 0; done = 0; right = 0; finished = false; shown = false; draw(); }
      function drawHead() {
        head.innerHTML = '';
        var total = queue.length;
        head.appendChild(el('div', { 'class': 'lg-bar' }, [el('i', { style: 'width:' + (total ? Math.min(100, done * 100 / total).toFixed(1) : 0) + '%' })]));
        head.appendChild(el('div', { text: 'Takrorlash: ' + q.due.length + ' · yangi: ' + q.fresh.length + ' (bugun ' + newToday() + '/' + s.goal + ') · javob berilgan: ' + done + (done ? ' · to‘g‘ri: ' + Math.round(right * 100 / done) + '%' : '') }));
      }
      function answer(row, ok) {
        grade(row, ok); done++; if (ok) right++;
        if (!ok && queue.indexOf(row, idx + 1) < 0) queue.splice(Math.min(queue.length, idx + 4), 0, row);   // xato so'z shu mashg'ulotda yana so'raladi
        idx++; shown = false; draw();
      }
      function face(row, front) {
        if (front === 'ar') return el('div', { 'class': 'ar lg-big', text: row.form });
        return el('div', { 'class': 'lg-bigtr', text: row.gloss });
      }
      function meta(row) { return el('small', { 'class': 'lg-meta', text: posName(row) + ' · Qur’onda ' + row.n + ' marta · o‘zak: ' + row.root.split('').join(' ') }); }
      function draw() {
        drawHead(); stage.innerHTML = '';
        if (idx >= queue.length) {
          finished = true;
          stage.appendChild(el('div', { 'class': 'lg-done' }, [el('h3', { text: queue.length ? 'Mashg‘ulot tugadi!' : 'Hozircha takrorlanadigan so‘z yo‘q' }),
            el('p', { text: queue.length ? done + ' ta javob, to‘g‘ri: ' + Math.round(right * 100 / Math.max(1, done)) + '%. Keyingi takrorlash: ' + dueCount() + ' ta so‘z navbat kutmoqda.' : (newToday() >= s.goal ? 'Bugungi yangi so‘zlar rejasi bajarildi (' + s.goal + '). Ertaga davom eting yoki kunlik sonni oshiring.' : 'Bu manbada yangi so‘z qolmadi. Boshqa sura yoki «hamma sura» ni tanlang.') })]));
          return;
        }
        finished = false;
        var row = queue[idx], front = s.dir;
        var fresh = !s.cards[row.key];
        stage.appendChild(el('div', { 'class': 'lg-card2' }, [el('small', { text: fresh ? 'YANGI SO‘Z' : s.cards[row.key][0] + '-quti' }), face(row, front)]));
        if (s.mode === 'test') {
          var pool = ROWS.filter(function (r) { return r !== row && r.pos === row.pos && r.gloss !== row.gloss; });
          var opts = shuffle(shuffle(pool).slice(0, 3).concat([row]));
          var wrap = el('div', { 'class': 'lg-opts' }), locked = false;
          opts.forEach(function (o, i) {
            var b = el('button', { 'class': 'btn light lg-opt' }, [el('span', { 'class': 'lg-n', text: String(i + 1) }), front === 'ar' ? el('span', { text: o.gloss }) : el('span', { 'class': 'ar lg-arbtn', text: o.form })]);
            b.onclick = function () {
              if (locked) return; locked = true;
              var ok = o === row; b.classList.add(ok ? 'ok' : 'bad');
              if (!ok) [].forEach.call(wrap.children, function (x, j) { if (opts[j] === row) x.classList.add('ok'); });
              stage.appendChild(meta(row));
              if (ok) setTimeout(function () { if (queue[idx] === row) answer(row, true); }, 650);
              else stage.appendChild(el('button', { 'class': 'btn lg-next', text: 'Davom etish', onclick: function () { answer(row, false); } }));
            };
            wrap.appendChild(b);
          });
          stage.appendChild(wrap);
        } else if (!shown) {
          stage.appendChild(el('button', { 'class': 'btn lg-reveal', text: 'Javobni ko‘rsatish (Probel)', onclick: function () { shown = true; draw(); } }));
        } else {
          stage.appendChild(el('div', { 'class': 'lg-ans' }, [front === 'ar' ? el('div', { 'class': 'lg-bigtr', text: row.gloss }) : el('div', { 'class': 'ar lg-big', text: row.form }), meta(row)]));
          stage.appendChild(el('div', { 'class': 'lg-grade' }, [
            el('button', { 'class': 'btn light bad', text: 'Bilmadim (1)', onclick: function () { answer(row, false); } }),
            el('button', { 'class': 'btn good', text: 'Bildim (2)', onclick: function () { answer(row, true); } })]));
        }
      }
      onKey = function (e) {
        if (finished || !d || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
        var row = queue[idx]; if (!row) return;
        if (s.mode === 'test') {
          var n = Number(e.key), bs = stage.querySelectorAll('.lg-opt');
          if (n >= 1 && n <= bs.length) { bs[n - 1].click(); e.preventDefault(); }
          else if (e.key === 'Enter' || e.key === ' ') { var nx = stage.querySelector('.lg-next'); if (nx) { nx.click(); e.preventDefault(); } }
        } else if (!shown) { if (e.key === ' ' || e.key === 'Enter') { shown = true; draw(); e.preventDefault(); } }
        else if (e.key === '1') { answer(row, false); e.preventDefault(); }
        else if (e.key === '2' || e.key === ' ' || e.key === 'Enter') { answer(row, true); e.preventDefault(); }
      };
      window.addEventListener('keydown', onKey);
      d = Q3.dialog('Lug‘at — o‘rganish', [body], [{ label: 'Yopish', primary: true }], true);
      d.onclose = function () { window.removeEventListener('keydown', onKey); };
      draw();
    });
  }
  Q3.lugatStudy = function () { study(state.sura); };

  // ---- chop etish, PDF, Excel -----------------------------------------------------------------------------
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // tanlangan suradagi (0 - hamma sura) yangi so'zlar: sura, o'zak (alifbo), uchrash soni bo'yicha
  function collect(sura, filter) {
    var k = known(), cards = srs().cards;
    return ROWS.filter(function (r) {
      if (sura && r.sura !== sura) return false;
      if (filter === 'todo' && k[r.key]) return false;
      if (filter === 'done' && !k[r.key]) return false;
      return true;
    }).sort(function (a, b) {
      return a.sura - b.sura || (a.root === '' ? 1 : b.root === '' ? -1 : (a.root < b.root ? -1 : a.root > b.root ? 1 : 0)) || b.n - a.n;
    }).map(function (r) {
      r.done = !!k[r.key]; r.box = cards[r.key] ? cards[r.key][0] : 0;
      // o'xshash shakllar: shu o'zakdan hosil bo'lgan boshqa shakllar (yuklamalar guruhida yo'q)
      r.similar = r.root ? byRootAll()[r.root].filter(function (x) { return x !== r; }).sort(function (x, y) { return y.n - x.n; }) : [];
      return r;
    });
  }
  var ROOTS = null;
  function byRootAll() {
    if (!ROOTS) { ROOTS = {}; ROWS.forEach(function (r) { (ROOTS[r.root] = ROOTS[r.root] || []).push(r); }); }
    return ROOTS;
  }
  function title(sura, filter) {
    return 'Lug‘at — ' + (sura ? Q3.suraName(sura) + ' surasi (' + sura + ')' : 'hamma suralar') +
      (filter === 'todo' ? ' · yodlanmaganlar' : filter === 'done' ? ' · yodlanganlar' : '');
  }
  function printHtml(rows, head) {
    var h = ['<h1>' + esc(head) + '</h1><p class="lp-sub">' + rows.length + ' ta so‘z shakli (o‘xshash shakllar kirintirilgan holda ko‘rsatilgan) · ' + new Date().toLocaleDateString('uz') + ' · Qur’on va Sarf</p><table class="lp"><thead><tr><th>№</th><th>Shakl</th><th>Tarjima</th><th>Turi</th><th>Soni</th><th>Oyat</th><th>✓</th></tr></thead><tbody>'];
    var lastS = -1, lastR = null, i = 0, group = [];
    var kn = known();
    function flush() {
      // o'xshash shakllar: shu o'zakning guruhdagi so'zlardan boshqa shakllari, tabulyatsiya bilan
      var seen = {}, mine = {};
      group.forEach(function (r) { mine[r.key] = 1; });
      group.forEach(function (r) { r.similar.forEach(function (x) {
        if (mine[x.key] || seen[x.key]) return; seen[x.key] = 1;
        h.push('<tr class="lp-sim"><td class="lp-tab">↳</td><td class="ar lp-ar lp-simar">' + esc(x.form) + '</td><td class="lp-simtr">' + esc(x.gloss) + '</td><td>' + esc(posName(x)) + '</td><td>' + x.n + '</td><td>' + x.sura + ':' + x.aya + '</td><td class="lp-box">' + (kn[x.key] ? '☑' : '☐') + '</td></tr>');
      }); });
      group = [];
    }
    rows.forEach(function (r) {
      if (r.sura !== lastS || r.root !== lastR) flush();
      if (r.sura !== lastS) { h.push('<tr class="lp-sura"><td colspan="7">' + r.sura + '. ' + esc(Q3.suraName(r.sura)) + '</td></tr>'); lastS = r.sura; lastR = null; }
      if (r.root !== lastR) { h.push('<tr class="lp-root"><td colspan="7"><span class="ar">' + esc(r.root ? r.root.split('').join(' ') : 'Harf va olmoshlar') + '</span></td></tr>'); lastR = r.root; }
      h.push('<tr><td>' + (++i) + '</td><td class="ar lp-ar">' + esc(r.form) + '</td><td>' + esc(r.gloss) + '</td><td>' + esc(posName(r)) + '</td><td>' + r.n + '</td><td>' + r.sura + ':' + r.aya + '</td><td class="lp-box">' + (r.done ? '☑' : '☐') + '</td></tr>');
      group.push(r);
    });
    flush();
    h.push('</tbody></table><p class="lp-sub">Tarjimalar — sun’iy intellekt yozgan qoralama, mutaxassis tekshirmagan.</p>');
    return h.join('');
  }
  // sahifaning o'zida vaqtincha qo'yiladi: chop etishda faqat shu ko'rinadi
  function printNow(rows, head, toPdf) {
    var old = document.getElementById('lgprint'); if (old) old.remove();
    var box = el('div', { id: 'lgprint' }); box.innerHTML = printHtml(rows, head);
    document.body.appendChild(box); document.body.classList.add('lgprinting');
    function cleanup() { document.body.classList.remove('lgprinting'); box.remove(); window.removeEventListener('afterprint', cleanup); }
    if (toPdf && Q3.host && !Q3.webHost) {
      var name = head.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').slice(0, 80) + '.pdf', path = '';
      try { path = Q3.host.AskPdf(name) || ''; } catch (e) { path = ''; }
      if (!path) { cleanup(); return; }
      Q3.host.StartPdf(path); toast('PDF tayyorlanmoqda…');
      var tries = 0, t = setInterval(function () {
        var st = ''; try { st = Q3.host.PdfState(); } catch (e) { st = 'error'; }
        if (st === 'wait' && ++tries < 300) return;
        clearInterval(t); cleanup(); toast(st === 'ok' ? 'PDF saqlandi' : 'PDF saqlab bo‘lmadi');
      }, 300);
      return;
    }
    window.addEventListener('afterprint', cleanup);
    if (toPdf) toast('Chop etish oynasida «PDF sifatida saqlash» ni tanlang');
    setTimeout(function () { try { window.print(); } catch (e) { cleanup(); toast('Chop etib bo‘lmadi'); } }, 150);
  }

  // .xlsx: oddiy ZIP (siqmasdan) + inline satrlar
  var CRC = null;
  function crc32(b) {
    if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    var x = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) x = CRC[(x ^ b[i]) & 255] ^ (x >>> 8);
    return (x ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, now = new Date();
    var time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    function u16(v) { return [v & 255, (v >> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f[0]), data = enc.encode(f[1]), crc = crc32(data);
      var local = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(time), u16(date), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(local), name, data);
      central.push([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(time), u16(date), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset)), name);
      offset += local.length + name.length + data.length;
    });
    var cdStart = offset, cdSize = 0;
    central.forEach(function (c) { var a = c.length !== undefined && c instanceof Uint8Array ? c : new Uint8Array(c); parts.push(a); cdSize += a.length; });
    parts.push(new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(cdStart), u16(0))));
    var len = 0; parts.forEach(function (p) { len += p.length; });
    var out = new Uint8Array(len), at = 0; parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  function colName(i) { return String.fromCharCode(65 + i); }
  function xlsx(rows, sheetTitle) {
    var heads = ['Sura №', 'Sura', 'O‘zak', 'Shakl', 'Turi', 'Tarjima', 'O‘xshash shakl', 'O‘xshash shakl tarjimasi', 'Uchrash soni', 'Birinchi oyat', 'Yodlandi', 'Quti'];
    function cell(ci, ri, v, style) {
      var ref = colName(ci) + ri;
      if (typeof v === 'number') return '<c r="' + ref + '"' + (style ? ' s="' + style + '"' : '') + '><v>' + v + '</v></c>';
      return '<c r="' + ref + '" t="inlineStr"' + (style ? ' s="' + style + '"' : '') + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
    }
    var data = ['<row r="1">' + heads.map(function (h, i) { return cell(i, 1, h, 1); }).join('') + '</row>'];
    var ri = 1, kn = known(), cards = srs().cards;
    function put(vals) { ri++; data.push('<row r="' + ri + '">' + vals.map(function (v, ci) { return cell(ci, ri, v, ci === 3 || ci === 6 ? 2 : 0); }).join('') + '</row>'); }
    rows.forEach(function (r) {
      put([r.sura, suraName(r.sura), r.root, r.form, posName(r), r.gloss, '', '', r.n, r.sura + ':' + r.aya, r.done ? 'Ha' : '', r.box || 0]);
      // o'xshash shakllar: har biri alohida qatorda, tarjimasi asosiy shakl tarjimasidan keyingi ustunlarda
      r.similar.forEach(function (x) {
        put([r.sura, suraName(r.sura), r.root, '', posName(x), '', x.form, x.gloss, x.n, x.sura + ':' + x.aya, kn[x.key] ? 'Ha' : '', cards[x.key] ? cards[x.key][0] : 0]);
      });
    });
    var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    var widths = [8, 16, 12, 16, 16, 40, 16, 40, 12, 14, 10, 8];
    return zip([
      ['[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Lug‘at" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', X + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><sz val="16"/><name val="Traditional Arabic"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9F0EE"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>'],
      ['xl/worksheets/sheet1.xml', X + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + data.join('') + '</sheetData><autoFilter ref="A1:L' + ri + '"/></worksheet>']
    ]);
  }
  function toBase64(u8) { var s = '', n = 0x8000; for (var i = 0; i < u8.length; i += n) s += String.fromCharCode.apply(null, u8.subarray(i, i + n)); return btoa(s); }

  function exportDialog(kind) {
    load(function () {
      var sura = el('select'), fil = el('select', null, [el('option', { value: 'all', text: 'Hammasi' }), el('option', { value: 'todo', text: 'Faqat yodlanmaganlar' }), el('option', { value: 'done', text: 'Faqat yodlanganlar' })]);
      sura.appendChild(el('option', { value: 0, text: 'Hamma suralar (' + ROWS.length + ' so‘z)' }));
      var st = stats();
      for (var s = 1; s <= 114; s++) if (st.perSura[s]) sura.appendChild(el('option', { value: s, text: s + '. ' + Q3.suraName(s) + ' — ' + st.perSura[s].all + ' ta yangi so‘z' }));
      sura.value = state.sura;
      var names = { print: 'Lug‘atni chop etish', pdf: 'Lug‘atni PDF ga saqlash', xlsx: 'Lug‘atni Excel (.xlsx) ga eksport qilish' };
      var label = { print: 'Chop etish', pdf: 'PDF saqlash', xlsx: 'Excel saqlash' };
      Q3.dialog(names[kind], [el('div', { 'class': 'form' }, [el('label', { text: 'Qaysi suraning yangi so‘zlari' }), sura, el('label', { text: 'Qaysi so‘zlar' }), fil,
        el('p', { 'class': 'lg-note', text: kind === 'xlsx' ? 'Jadval: sura, o‘zak, shakl, turi, tarjima, uchrash soni, birinchi oyat, yodlandi belgisi va quti.' : 'O‘zak bo‘yicha guruhlangan jadval: shakl, tarjima, turi, uchrash soni, oyat va yodlandi belgisi.' + (Q3.webHost && kind === 'pdf' ? ' Brauzerda chop etish oynasidan «PDF sifatida saqlash» ni tanlang.' : '') })])],
      [{ label: label[kind], primary: true, run: function () {
        var rows = collect(Number(sura.value), fil.value);
        if (!rows.length) { toast('Tanlangan shartga mos so‘z yo‘q'); return false; }
        var head = title(Number(sura.value), fil.value);
        if (kind === 'xlsx') {
          if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
          var ok = Q3.host.SaveBase64(head.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').slice(0, 80) + '.xlsx', toBase64(xlsx(rows)), 'Excel jadvali (*.xlsx)|*.xlsx');
          if (ok) toast('Excel fayli saqlandi: ' + rows.length + ' qator');
        } else setTimeout(function () { printNow(rows, head, kind === 'pdf'); }, 50);
      } }, { label: 'Bekor qilish' }]);
    });
  }
  Q3.lugatPrint = function () { exportDialog('print'); };
  Q3.lugatPdf = function () { exportDialog('pdf'); };
  Q3.lugatXlsx = function () { exportDialog('xlsx'); };
  Q3.lugatStats = statsDialog;

  // ---- o'qish oynasida belgilash: har bir so'z qaysi lug'at so'ziga tegishli -----------------------------------
  var CODE = null, LEM = null, mapLoading = null;
  function loadMap(done) {
    if (CODE) { done(); return; }
    if (mapLoading) { mapLoading.push(done); return; }
    mapLoading = [done];
    load(function () {
      var e = document.createElement('script'); e.src = 'web/data/index.js'; e.charset = 'utf-8';
      e.onload = e.onerror = function () {
        var idx = window.QS_INDEX || {};
        LEM = {}; CODE = new Map();
        ROWS.forEach(function (r) { var k = r.root + '|' + r.form; (LEM[k] = LEM[k] || []).push(r); });
        Object.keys(idx).forEach(function (root) {
          Object.keys(idx[root]).forEach(function (lemma) {
            var k = root + '|' + lemma; if (!LEM[k]) return;
            idx[root][lemma].forEach(function (c) { CODE.set(c, k); });
          });
        });
        var f = mapLoading; mapLoading = null; f.forEach(function (x) { x(); });
      };
      document.head.appendChild(e);
    });
  }
  // null - so'z lug'atda yo'q (yuklama va h.k.), 'known' - yodlangan, 'unknown' - yodlanmagan
  Q3.lugatState = function (s, a, k) {
    if (!CODE) return undefined;
    var lk = CODE.get(s * 1e6 + a * 1e3 + k); if (!lk) return null;
    var kn = known();
    return LEM[lk].some(function (r) { return kn[r.key]; }) ? 'known' : 'unknown';
  };
  Q3.lugatReady = function (cb) { loadMap(cb); };
  // The word clicked in the reader: its dictionary entry and the other forms of the same root (for the analysis panel).
  var ROOTS = null;
  function view(r) { return { key: r.key, form: r.form, gloss: r.gloss, pos: posName(r), n: r.n, first: r.sura + ':' + r.aya, known: !!known()[r.key] }; }
  Q3.lugatWord = function (s, a, k) {
    if (!CODE) return undefined;
    var lk = CODE.get(s * 1e6 + a * 1e3 + k); if (!lk) return null;
    var main = LEM[lk], root = main[0].root;
    if (!ROOTS) { ROOTS = {}; ROWS.forEach(function (r) { (ROOTS[r.root] = ROOTS[r.root] || []).push(r); }); }
    var similar = root ? ROOTS[root].filter(function (r) { return main.indexOf(r) < 0; }).sort(function (x, y) { return y.n - x.n; }) : [];
    return { root: root, main: main.map(view), similar: similar.map(view) };
  };
  Q3.lugatSet = function (key, on) {
    for (var i = 0; i < ROWS.length; i++) if (ROWS[i].key === key) { setKnown(ROWS[i], on); break; }
    saveKnown();
  };
  Q3.lugatRepaint = function () {
    try { var w = document.getElementById('page').contentWindow; if (w && w.lugatRepaint) w.lugatRepaint(); } catch (e) {}
  };

  // ---- jarayonni faylga saqlash va qayta yuklash --------------------------------------------------------------
  function saveProgress() {
    var text = JSON.stringify({ app: 'Qur’on va Sarf', kind: 'lugat', version: 1, saved: new Date().toISOString(), known: known(), srs: srs() }, null, 1);
    if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
    if (Q3.host.SaveText('lugat-jarayon.json', text, 'Lug‘at jarayoni (*.json)|*.json')) toast('Lug‘at jarayoni saqlandi');
  }
  function loadProgress() {
    function got(text) {
      if (!text) return;
      var d; try { d = JSON.parse(text); } catch (e) { d = null; }
      if (!d || d.kind !== 'lugat' || typeof d.known !== 'object') { Q3.dialog('Yuklab bo‘lmadi', [el('p', { text: 'Bu Lug‘at jarayoni fayli emas.' })], [{ label: 'Yopish', primary: true }]); return; }
      var k = known(), added = 0, s = srs(), cards = (d.srs && d.srs.cards) || {};
      Object.keys(d.known).forEach(function (key) { if (!k[key]) added++; if (!k[key] || d.known[key] < k[key]) k[key] = d.known[key]; });
      Object.keys(cards).forEach(function (key) { var c = s.cards[key]; if (!c || (cards[key][2] || 0) > (c[2] || 0)) s.cards[key] = cards[key]; });
      var days = (d.srs && d.srs.days) || {}; Object.keys(days).forEach(function (ds) { s.days[ds] = Math.max(s.days[ds] || 0, days[ds]); });
      saveKnown(); saveSrs(); Q3.lugatRepaint();
      toast('Yuklandi: ' + added + ' ta yangi yodlangan so‘z qo‘shildi');
    }
    if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
    if (Q3.webHost) Q3.host.OpenTextAsync('.json', got); else got(Q3.host.OpenText('Lug‘at jarayoni (*.json)|*.json'));
  }
  Q3.lugatSave = saveProgress; Q3.lugatLoad = loadProgress;

  Q3.lugat = lugat;
})();
