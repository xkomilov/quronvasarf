/* Qur'on va Sarf - Windows. Muallif: Xayrullo Komilov.
 * window.Native for the Windows window: the same calls the pages make on Android.
 * Recitation plays in the page; the window serves the audio from packs or its cache
 * (https://audio.quronvasarf.example/<reciter>/<file>) and keeps the downloads.
 * The window opens shell.html, which keeps the player; the pages run in its frame, so
 * recitation goes on while the reader moves between pages. */
(function () {
  'use strict';
  // In the Windows window the host injects this file into every page; in a web browser the pages load it
  // themselves and web-host.js stands in for the window (see desk/web-host.js).
  if (window.Native || window.__qsNative) return;
  var webview = !!(window.chrome && chrome.webview && chrome.webview.hostObjects);
  var webHost = null;
  try { webHost = window.top.__qsWebHost || null; } catch (e) {}
  if (!webview && !webHost) return;
  if (window.top !== window) { __qsFrame(); return; }
  if (!document.querySelector || !/\/shell\.html$/.test(location.pathname)) return;
  // Qur'on va Sarf 3: the window (shell.html) has the menus, the tool bars and the player bar.
  var host = webview ? chrome.webview.hostObjects.sync.host : webHost;
  var AUDIO = 'https://audio.quronvasarf.example/';
  var AYAS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,
    77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,
    14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,
    11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
  var PREFS = 'qs.player';

  function prefs() { try { return JSON.parse(localStorage.getItem(PREFS)) || {}; } catch (e) { return {}; } }
  function savePrefs(p) { try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch (e) {} }
  function pad(n) { n = String(n); while (n.length < 3) n = '0' + n; return n; }
  function audioUrl(id, file) { return webview ? AUDIO + id + '/' + file : host.AudioUrl(id, file); }
  function ayaFile(s, a) { return pad(s) + pad(a) + '.mp3'; }

  var reciterList = null;
  function reciters() { if (!reciterList) reciterList = JSON.parse(host.Reciters()); return reciterList; }
  function reciter() {
    var id = prefs().reciter, list = reciters();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }

  // Speed and repetition belong to single verses: pb["<sura>_<aya>"] = [speed, repeat].
  function pb(s, a) { var v = a ? (prefs().pb || {})[s + '_' + a] : null; return v || [1, 1]; }
  function setPb(s, a, v) {
    var p = prefs(); p.pb = p.pb || {};
    if (v) p.pb[s + '_' + a] = v; else delete p.pb[s + '_' + a];
    savePrefs(p);
  }

  // Everything below follows the Android player: aya 0 is the basmala before verse 1.
  var media = null, wordMedia = null;
  var sura = 0, aya = 0, round = 1, continuous = true, playing = false, paused = false, loading = false, generation = 0;

  // Window options (Audio menu): every verse read N times, a pause between verses, volume, basmala.
  function opt(k, d) { var v = prefs()[k]; return v === undefined || v === null ? d : v; }
  function own(s, a) { return !!(a && (prefs().pb || {})[s + '_' + a]); }
  function speed() { return pb(sura, aya)[0]; }
  function repeat() { return own(sura, aya) ? pb(sura, aya)[1] : Math.max(1, opt('repeat', 1)); }
  function basmala() { return opt('bismillah', 'auto') !== 'never'; }

  function page() { var f = document.getElementById('page'); return f && f.contentWindow; }
  function emit(event) {
    try { if (window.onShellNative) window.onShellNative(event); } catch (e) {}
    var w = page(); try { if (w && w.onNative) w.onNative(event); } catch (e) {}
  }
  window.__qsEmit = emit;
  function error(message) { emit({ type: 'error', message: message }); }
  function word(status) { emit({ type: 'word', status: status }); }

  function state() {
    var r = reciter(), o = {
      type: 'state', playing: playing, paused: paused, loading: loading,
      reciter: { id: r.id, name: r.name }, speed: speed(), repeat: repeat(), round: round,
      continuous: continuous, waiting: !!gapTimer
    };
    if (playing) { o.sura = sura; o.aya = Math.max(1, aya); o.basmala = aya === 0; }
    o.offline = playing ? host.InPack(r.id, aya === 0 ? ayaFile(1, 1) : ayaFile(sura, aya)) : host.Count(r.id) >= 6236;
    return o;
  }
  function changed() { emit(state()); session(); }

  function applySpeed() { if (media) { media.preservesPitch = true; media.playbackRate = speed(); media.volume = volume(); } }
  function volume() { return Math.max(0, Math.min(1, Number(opt('volume', 1)))); }
  var gapTimer = null;
  function clearGap() { if (gapTimer) { clearTimeout(gapTimer); gapTimer = null; } }

  function stopMedia() {
    if (!media) return;
    var m = media; media = null;
    m.onended = m.onerror = m.onplaying = null;
    try { m.pause(); m.removeAttribute('src'); m.load(); } catch (e) {}
  }

  function play(s, a, cont) {
    stopMedia();
    clearGap();
    generation++;
    continuous = !!cont;
    playing = true; paused = false;
    sura = s;
    aya = (a === 1 && s !== 1 && s !== 9 && basmala()) ? 0 : a;
    round = 1;
    load();
  }

  function load() {
    var gen = generation, r = reciter();
    var file = aya === 0 ? ayaFile(1, 1) : ayaFile(sura, aya);
    var m = new Audio();
    m.preload = 'auto';
    media = m;
    loading = true;
    m.onplaying = function () { if (gen === generation && loading) { loading = false; changed(); } };
    m.onended = function () { if (gen === generation) next(); };
    m.onerror = function () {
      if (gen !== generation) return;
      stop();
      error('Tilovatni yuklab bo‘lmadi. Internet aloqasini tekshiring.');
    };
    m.src = audioUrl(r.id, file);
    applySpeed();
    changed();
    if (!paused) start(m, gen);
    prefetch();
  }

  function start(m, gen) {
    var p = m.play();
    if (p && p.catch) p.catch(function () { if (gen === generation && media === m && !paused) { loading = false; paused = true; changed(); } });
    applySpeed();
  }

  function following() {
    var s = sura, a = aya + 1;
    if (a > AYAS[s - 1]) {
      if (s === 114) return null;
      s++;
      a = s === 9 || !basmala() ? 1 : 0;
    }
    return [s, a];
  }

  // Asking for the next verse makes the window put it in its cache while this one plays.
  var ahead = null;
  function prefetch() {
    if (!continuous && aya !== 0) return;
    var n = following();
    if (!n) return;
    var url = audioUrl(reciter().id, n[1] === 0 ? ayaFile(1, 1) : ayaFile(n[0], n[1]));
    if (!webview) { try { ahead = new Audio(); ahead.preload = 'auto'; ahead.src = url; } catch (e) {} return; }
    try { fetch(url, { method: 'GET' }).then(function (r) { return r.arrayBuffer(); }).catch(function () {}); } catch (e) {}
  }

  function next() {
    // Repeat the verse (not the basmala) as many times as chosen.
    if (aya !== 0 && round < repeat() && media) {
      round++;
      media.currentTime = 0;
      start(media, generation);
      changed();
      return;
    }
    // A verse read several times goes back to x1.0 and once after its last repetition.
    if (aya !== 0 && repeat() > 1) { setPb(sura, aya, null); emit({ type: 'ayaReset', sura: sura, aya: aya }); }
    round = 1;
    if (!continuous && aya !== 0) { stop(); return; }
    var n = following();
    if (!n) { stop(); return; }
    stopMedia();
    var go = function () { gapTimer = null; sura = n[0]; aya = n[1]; load(); };
    // the pause between verses (not after the basmala)
    var gap = Number(opt('gap', 0)) || 0;
    if (gap > 0 && aya !== 0) { var gen = generation; gapTimer = setTimeout(function () { if (gen === generation) go(); }, gap * 1000); changed(); }
    else go();
  }

  function toggle() {
    if (!playing) return;
    // paused in the pause between verses: the next verse waits until play is pressed again
    if (gapTimer) { clearGap(); var n = following(); if (!n) { stop(); return; } sura = n[0]; aya = n[1]; paused = true; changed(); return; }
    if (paused && !media) { paused = false; load(); return; }
    if (media) { if (paused) start(media, generation); else media.pause(); }
    paused = !paused;
    changed();
  }

  function skip(delta) {
    if (!playing) return;
    var s = sura, a = Math.max(1, aya) + delta;
    if (a < 1) { if (s === 1) a = 1; else { s--; a = AYAS[s - 1]; } }
    else if (a > AYAS[s - 1]) { if (s === 114) a = AYAS[113]; else { s++; a = 1; } }
    play(s, a, continuous);
  }

  function stop() {
    stopMedia();
    clearGap();
    generation++;
    playing = false; paused = false; loading = false;
    changed();
  }

  function playWord(s, a, w) {
    if (playing && !paused) toggle();
    if (wordMedia) { wordMedia.onended = wordMedia.onerror = null; wordMedia.pause(); }
    var m = new Audio(audioUrl('words', pad(s) + '_' + pad(a) + '_' + pad(w) + '.mp3'));
    wordMedia = m;
    word('loading');
    m.onplaying = function () { if (wordMedia === m) word('playing'); };
    m.onended = function () { if (wordMedia === m) { wordMedia = null; word('idle'); } };
    m.onerror = function () {
      if (wordMedia !== m) return;
      wordMedia = null; word('idle');
      error('So‘z audiosini ochib bo‘lmadi. Internet aloqasini tekshiring.');
    };
    var p = m.play();
    if (p && p.catch) p.catch(function () {});
  }

  // Media keys and the Windows media overlay.
  function session() {
    var ms = navigator.mediaSession;
    if (!ms || !window.MediaMetadata) return;
    if (!playing) { ms.playbackState = 'none'; return; }
    ms.playbackState = paused ? 'paused' : 'playing';
    var w = page(), name = w && w.SURAS ? w.SURAS[sura - 1][0] : String(sura);
    ms.metadata = new MediaMetadata({ title: name + ' ' + sura + ':' + Math.max(1, aya), artist: reciter().name, album: 'Qur’on va Sarf' });
  }
  if (navigator.mediaSession) {
    var ms = navigator.mediaSession;
    try {
      ms.setActionHandler('play', function () { if (paused) toggle(); });
      ms.setActionHandler('pause', function () { if (!paused) toggle(); });
      ms.setActionHandler('previoustrack', function () { skip(-1); });
      ms.setActionHandler('nexttrack', function () { skip(1); });
      ms.setActionHandler('stop', stop);
    } catch (e) {}
  }

  window.__qsNative = {
    platform: function () { return 'Windows'; },
    version: function () { return host.Version(); },
    state: function () { return JSON.stringify(state()); },
    play: function (s, a, cont) { play(Number(s), Number(a), cont); },
    toggle: toggle, stop: stop,
    skip: function (d) { skip(Number(d)); },
    playWord: function (s, a, w) { playWord(Number(s), Number(a), Number(w)); },
    reciters: function () {
      var cur = reciter().id, list = JSON.parse(host.Reciters());
      list.forEach(function (r) { r.selected = r.id === cur; });
      return JSON.stringify(list);
    },
    setReciter: function (id) {
      var was = playing && !paused, s = sura, a = Math.max(1, aya);
      var p = prefs(); p.reciter = id; savePrefs(p);
      if (was) play(s, a, continuous); else changed();
    },
    setAyaPlayback: function (s, a, sp, rep) {
      s = Number(s); a = Number(a); sp = Number(sp); rep = Number(rep);
      sp = sp <= 0.5 ? 0.5 : sp <= 0.75 ? 0.75 : 1;
      rep = Math.max(1, Math.min(10, Math.round(rep) || 1));
      setPb(s, a, sp === 1 && rep === 1 ? null : [sp, rep]);
      if (s === sura && a === aya) { if (!paused) applySpeed(); if (round > rep) round = rep; }
      changed();
    },
    ayaPlayback: function (s) {
      var all = prefs().pb || {}, out = {}, prefix = s + '_';
      for (var k in all) if (k.indexOf(prefix) === 0) out[k.slice(prefix.length)] = all[k];
      return JSON.stringify(out);
    },
    packs: function () { return host.PackList(); },
    download: function (id) { host.Download(String(id)); },
    cancelDownload: function () { host.CancelDownload(); },
    deletePack: function (id) { host.DeletePack(String(id)); },
    copy: function (text) { host.Copy(String(text)); },
    // Windows has no share sheet here: the text goes to the clipboard.
    share: function (text) {
      host.Copy(String(text));
      emit({ type: 'error', message: 'Matn nusxalandi — uni istalgan joyga qo‘yishingiz mumkin.' });
    },
    setColors: function (bar) { host.SetColors(String(bar)); },
    // Audio menu options: { repeat, gap, volume, bismillah }
    options: function () {
      return JSON.stringify({ repeat: opt('repeat', 1), gap: opt('gap', 0), volume: volume(), bismillah: opt('bismillah', 'auto'),
        continuous: opt('continuous', true) });
    },
    setOptions: function (json) {
      var o = typeof json === 'string' ? JSON.parse(json) : json, p = prefs();
      ['repeat', 'gap', 'volume', 'bismillah', 'continuous'].forEach(function (k) { if (k in o) p[k] = o[k]; });
      savePrefs(p);
      if ('continuous' in o && playing) continuous = !!o.continuous;
      applySpeed();
      changed();
    },
    // how far the verse being read has gone, for the bar under the text
    progress: function () {
      var m = media;
      return JSON.stringify(m && playing ? { t: m.currentTime || 0, d: isFinite(m.duration) ? m.duration : 0 } : { t: 0, d: 0 });
    },
    addReciter: function (name, url) { var r = host.AddReciter(String(name), String(url)); reciterList = null; return r; },
    removeReciter: function (id) {
      if (reciter().id === id) { var p = prefs(); delete p.reciter; savePrefs(p); }
      host.RemoveReciter(String(id)); reciterList = null; changed();
    },
    host: function () { return host; }
  };

  window.addEventListener('pagehide', function () { stopMedia(); });
})();

// In the page frame: the player of the shell, and the back keys.
function __qsFrame() {
  'use strict';
  try { window.Native = window.top.__qsNative; } catch (e) { return; }
  // Back: Alt+←, the mouse back button or Backspace outside text fields, as the Android back button.
  function back() {
    var v = window.appBack ? window.appBack() : 'exit';
    if (v && v !== 'handled' && v !== 'exit') location.href = v;
  }
  window.addEventListener('keydown', function (e) {
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if ((e.altKey && e.key === 'ArrowLeft') || e.key === 'BrowserBack' || (e.key === 'Backspace' && !typing)) { e.preventDefault(); back(); }
  });
  window.addEventListener('mouseup', function (e) { if (e.button === 3) { e.preventDefault(); back(); } });
  // the window title follows the page
  window.addEventListener('DOMContentLoaded', function () { try { if (!window.top.QS) window.top.document.title = document.title; } catch (e) {} });
}
