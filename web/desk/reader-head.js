/* Qur'on va Sarf 3 - Windows reader page, the part that runs in <head>. Muallif: Xayrullo Komilov.
 * Reads the page range from the address, loads the verses of its suras and the chosen
 * translations, and connects sarf.js to the window (window.javaFunction). */
(function () {
  'use strict';
  var USER = 'https://data.quronvasarf.example/';
  var params = new URLSearchParams(location.search), S = Desk.settings();
  var from = Math.max(0, Math.min(Desk.TOTAL - 1, parseInt(params.get('from'), 10) || 0));
  var to = Math.max(from + 1, Math.min(Desk.TOTAL, parseInt(params.get('to'), 10) || Desk.gid(Desk.ref(from).s + 1, 1)));
  var first = Desk.ref(from).s, last = Desk.ref(to - 1).s;
  var QDATA = {}, TRANS = {};
  window.quranSura = function (s, data) { QDATA[s] = data; };
  // An added translation: { id, name, language, direction, lines: [6236 verses] }
  window.qsTranslation = function (t) { TRANS[t.id] = t; };
  var need = {};
  for (var s = first; s <= last; s++) need[s] = 1;
  // the basmala above a sura is the first verse of al-Fatiha
  for (s = first; s <= last; s++) if (s !== 1 && s !== 9 && Desk.gid(s, 1) >= from) need[1] = 1;
  for (s in need) document.write('<script src="data/' + s + '.js"><\/script>');
  (S.trans || []).forEach(function (id) {
    if (id !== 'uz' && /^[\w.-]+$/.test(id)) document.write('<script charset="utf-8" src="' + Desk.userUrl('translations', id, '.js') + '"><\/script>');
  });

  var top = null;
  try { top = window.parent !== window && window.parent.QS ? window.parent.QS : null; } catch (e) {}
  var lastWord = null;
  window.javaFunction = function (cmd) {
    var a = arguments, N = window.Native;
    switch (cmd) {
      case 'SARF::TAJWEED': return !!Desk.settings().tajweed;
      case 'SARF::SPLIT': return false;
      case 'SARF::PLAY_AYA': {
        var st = N ? JSON.parse(N.state()) : null;
        if (st && st.playing && st.sura === a[1] && st.aya === a[2]) N.stop();
        else if (N) N.play(a[1], a[2], !!Desk.settings().continuous);
        return true;
      }
      // a form in "Qur'onda shu o'zakdan kelgan shakllar": every verse with this dictionary form
      case 'SARF::QURAN_SEARCH':
        if (top) top.searchForm(String(a[2]), Number(a[3]) || 0, Number(a[4]) || 0);
        return true;
      case 'SARF::ANALYSIS_A2':
        lastWord = { s: Number(a[9]), a: Number(a[10]), w: Number(a[11]) };
        setTimeout(function () { if (window.sarfOpened) window.sarfOpened(); }, 0);
        return false; // the analysis is shown in the page itself
    }
    return undefined;
  };

  var uzLang = null, setLang = null;
  window.Reader = {
    params: params, from: from, to: to, first: first, last: last, QDATA: QDATA, TRANS: TRANS, top: top, USER: USER,
    lastWord: function () { return lastWord; },
    // Keep the Uzbek sarf language: an added pack takes its missing labels from it.
    hookLanguage: function () {
      setLang = window.sarfSetLanguage;
      window.sarfSetLanguage = function (d) { uzLang = d; setLang(d); };
    },
    languagePack: function () {
      var id = Desk.settings().sarfLang;
      if (!id || id === 'uz.sarf' || !/^[\w.-]+$/.test(id)) return;
      window.qsSarfLanguage = function (p) {
        var ui = {}, k;
        for (k in (uzLang && uzLang.ui) || {}) ui[k] = uzLang.ui[k];
        for (k in p.ui || {}) ui[k] = p.ui[k];
        setLang({ id: p.id, language: p.language, direction: p.direction || 'ltr', name: p.name, ui: ui,
          words: p.words || {}, lemmas: p.lemmas || {}, strings: p.strings || {} });
      };
      document.write('<script charset="utf-8" src="' + Desk.userUrl('sarf', id, '.js') + '"><\/script>');
    }
  };
})();
