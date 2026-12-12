/* Qur'on va Sarf 3 - Windows. Muallif: Xayrullo Komilov.
 * Shared by the window (shell) and the reader page: settings, verse numbering and the
 * page ranges (sura, juz, hizb quarter, mushaf page, N verses). Needs data/meta.js (Tanzil). */
(function () {
  'use strict';
  var KEY = 'qs.desk';
  var DEFAULTS = {
    theme: 'samarqand', ar: 40, tr: 17, font: 'QuranFont', layout: 'mixed', quranBlock: false,
    trans: ['uz'], tajweed: true, paging: 'sura', pageSize: 10, names: 'uz', perPage: 40,
    toolbar: true, details: true, player: true, continuous: true, sarfFull: false, sarfLang: 'uz.sarf',
    tray: false, lugatMark: 'off', ruku: true, resume: true, searchW: 440, searchOpen: false, history: []
  };
  function read(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v === null || v === undefined ? fallback : v; }
    catch (e) { return fallback; }
  }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function settings() {
    var s = read(KEY, {}) || {};
    for (var k in DEFAULTS) if (!(k in s)) s[k] = JSON.parse(JSON.stringify(DEFAULTS[k]));
    return s;
  }

  var Q = window.QuranData, SU = Q.Sura, TOTAL = 6236;
  // Tanzil lists the start of every ruku; one more entry closes the last one, as the other lists have.
  if (Q.Ruku[Q.Ruku.length - 1][0] !== 115) Q.Ruku.push([115, 1]);
  var RUKUS = Q.Ruku.length - 2;
  function count(s) { return SU[s][1]; }
  function gid(s, a) { return s > 114 ? TOTAL : SU[s][0] + a - 1; }
  function ref(g) {
    g = Math.max(0, Math.min(TOTAL - 1, g));
    var lo = 1, hi = 114;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (SU[m][0] <= g) lo = m; else hi = m - 1; }
    return { s: lo, a: g - SU[lo][0] + 1 };
  }
  // list: Tanzil [ [], [sura, aya], ..., [115, 1] ] -> the part (1-based) holding verse g
  function partOf(list, g) {
    var lo = 1, hi = list.length - 2;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (gid(list[m][0], list[m][1]) <= g) lo = m; else hi = m - 1; }
    return lo;
  }
  function bounds(list, i) { return [gid(list[i][0], list[i][1]), gid(list[i + 1][0], list[i + 1][1])]; }
  var PAGING = {
    sura: 'Sura bo‘yicha', count: 'Oyatlar soni bo‘yicha', hizb: 'Hizb choragi bo‘yicha', juz: 'Juz bo‘yicha', ruku: 'Ruku‘lar bo‘yicha', page: 'Mushaf sahifasi bo‘yicha'
  };
  // The page of the reader that holds verse g.
  function range(mode, g, size) {
    var p = ref(g), b, i, total;
    if (mode === 'juz') { i = partOf(Q.Juz, g); b = bounds(Q.Juz, i); total = 30; }
    else if (mode === 'hizb') { i = partOf(Q.HizbQaurter, g); b = bounds(Q.HizbQaurter, i); total = 240; }
    else if (mode === 'ruku') { i = partOf(Q.Ruku, g); b = bounds(Q.Ruku, i); total = RUKUS; }
    else if (mode === 'page') { i = partOf(Q.Page, g); b = bounds(Q.Page, i); total = 604; }
    else if (mode === 'count') {
      size = Math.max(1, size || 10);
      var first = gid(p.s, 1); i = Math.floor((p.a - 1) / size) + 1; total = Math.ceil(count(p.s) / size);
      b = [first + (i - 1) * size, Math.min(first + count(p.s), first + i * size)];
    } else { mode = 'sura'; i = p.s; total = 114; b = [gid(p.s, 1), gid(p.s, 1) + count(p.s)]; }
    return { mode: mode, from: b[0], to: b[1], index: i, total: total };
  }
  function juzOf(g) { return partOf(Q.Juz, g); }
  function quarterOf(g) { return partOf(Q.HizbQaurter, g); }
  function pageOf(g) { return partOf(Q.Page, g); }
  function rukuOf(g) { return partOf(Q.Ruku, g); }
  function rukuStart(i) { return gid(Q.Ruku[i][0], Q.Ruku[i][1]); }
  // the number of the ruku that ends with verse g, or 0
  function rukuEndingAt(g) { var i = partOf(Q.Ruku, g); return gid(Q.Ruku[i + 1][0], Q.Ruku[i + 1][1]) - 1 === g ? i : 0; }
  // the number of ruku i inside its own sura
  function rukuInSura(i) { var s = Q.Ruku[i][0], k = i; while (k > 1 && Q.Ruku[k - 1][0] === s) k--; return i - k + 1; }
  function hizbText(q) { var h = Math.floor((q - 1) / 4) + 1, r = (q - 1) % 4; return h + (r ? ' ' + ['', '¼', '½', '¾'][r] : ''); }

  // Sura names: Uzbek (project), Arabic, or the Tanzil transliteration.
  function name(s, mode) {
    var u = window.SURAS ? SURAS[s - 1][0] : SU[s][5];
    if (mode === 'ar') return SU[s][4];
    if (mode === 'tr') return SU[s][5];
    if (mode === 'both') return u + ' · ' + SU[s][4];
    return u;
  }
  function place(s) { return SU[s][7] === 'Meccan' ? 'Makka' : 'Madina'; }

  window.Desk = {
    KEY: KEY, DEFAULTS: DEFAULTS, read: read, write: write, settings: settings,
    save: function (s) { write(KEY, s); },
    TOTAL: TOTAL, count: count, gid: gid, ref: ref, range: range, PAGING: PAGING,
    RUKUS: RUKUS, rukuOf: rukuOf, rukuStart: rukuStart, rukuEndingAt: rukuEndingAt, rukuInSura: rukuInSura,
    juzOf: juzOf, quarterOf: quarterOf, pageOf: pageOf, hizbText: hizbText, partOf: partOf, bounds: bounds,
    name: name, place: place, order: function (s) { return SU[s][2]; }, rukus: function (s) { return SU[s][3]; },
    sajdas: function () { return Q.Sajda.slice(1); },
    // a translation, sarf pack or theme the user added: served by the window, or kept by the browser
    userUrl: function (kind, id, ext) {
      try { var w = window.top.__qsWebHost; if (w) return w.url(kind, id, ext); } catch (e) {}
      return 'https://data.quronvasarf.example/' + kind + '/' + id + ext;
    }
  };
})();
