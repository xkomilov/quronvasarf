/* Qur'on va Sarf - Android. Muallif: Xayrullo Komilov.
 * Ruku' (Qur'on bo'limlari) bo'yicha yordamchi: boshlanish oyatlari data/ruku.js dan (Tanzil, o'zgartirilmagan). */
(function () {
  'use strict';
  var LIST = window.RUKU || [];           // LIST[i - 1] = [sura, oyat] - i-ruku' boshlanishi
  var TOTAL = LIST.length;
  function count(s) { return window.SURAS[s - 1][2]; }
  // the ruku' that holds verse a of sura s (1-based)
  function of(s, a) {
    var lo = 1, hi = TOTAL;
    while (lo < hi) {
      var m = (lo + hi + 1) >> 1;
      if (LIST[m - 1][0] < s || (LIST[m - 1][0] === s && LIST[m - 1][1] <= a)) lo = m; else hi = m - 1;
    }
    return lo;
  }
  // first and last verse of ruku' i
  function range(i) {
    var s = LIST[i - 1][0], from = LIST[i - 1][1];
    var to = i < TOTAL && LIST[i][0] === s ? LIST[i][1] - 1 : count(s);
    return { s: s, from: from, to: to };
  }
  // the number of ruku' i inside its sura
  function inSura(i) { var k = i; while (k > 1 && LIST[k - 2][0] === LIST[i - 1][0]) k--; return i - k + 1; }
  // the ruku' that ends with verse a of sura s, or 0
  function endingAt(s, a) { var i = of(s, a); return range(i).to === a ? i : 0; }
  function href(i) {
    var r = range(i);
    return App.settings.paging === 'ruku' ? 'read.html?r=' + i : 'read.html?s=' + r.s + '&a=' + r.from;
  }
  window.Ruku = { TOTAL: TOTAL, of: of, range: range, inSura: inSura, endingAt: endingAt, href: href };
})();
