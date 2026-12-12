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
  function saveKnown() { try { localStorage.setItem(KEY, JSON.stringify(known())); } catch (e) {} }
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
      { label: 'Statistika', run: function () { statsDialog(); return false; } },
      { label: 'Yopish', primary: true }], true);
    sel.value = state.sura; sortSel.value = state.sort; filSel.value = state.filter;
    load(function () { fillSura(); sel.value = state.sura; drawSum(); drawList(); });
  }

  function statsDialog() {
    load(function () {
      var st = stats(), k = known(), body = [];
      var days = {}; Object.keys(k).forEach(function (key) { var t = new Date(k[key]); var ds = t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); days[ds] = (days[ds] || 0) + 1; });
      var streak = 0, t = new Date(); if (!days[t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate()]) t.setDate(t.getDate() - 1);
      while (days[t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate()]) { streak++; t.setDate(t.getDate() - 1); }
      var rootsDone = 0, rm = byRoot(ROWS);
      Object.keys(rm).forEach(function (root) { if (root && rm[root].every(function (r) { return k[r.key]; })) rootsDone++; });
      var today = new Date(), tk = today.getFullYear() + '-' + (today.getMonth() + 1) + '-' + today.getDate();
      body.push(el('div', { 'class': 'lg-cards' }, [
        card(st.words + ' / ' + st.total, 'yodlangan so‘z shakllari'),
        card(pct(st.pct), 'Qur’on matni tushuniladi'),
        card(String(rootsDone), 'to‘liq yodlangan o‘zak'),
        card((days[tk] || 0) + ' · ' + streak + ' kun', 'bugun · ketma-ket kunlar')]));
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
        { label: 'Belgilarni nolga tushirish', run: function () { if (!confirm('Barcha yodlangan belgilar o‘chiriladi. Davom etasizmi?')) return false; KNOWN = {}; saveKnown(); toast('Belgilar o‘chirildi'); } },
        { label: 'Yopish', primary: true }], true);
    });
  }
  function card(big, small) { return el('div', { 'class': 'lg-card' }, [el('b', { text: big }), el('small', { text: small })]); }

  Q3.lugat = lugat;
})();
