/* Qur'on va Sarf 3 - the browser version. Muallif: Xayrullo Komilov.
 * In the Windows program the window (C#) gives the pages a "host": reciters, audio files, the user's
 * translations, sarf packs and themes, saving and opening files. In a web browser this file does the
 * same with what a browser has: recitations come straight from EveryAyah.com, word audio from
 * audio.qurancdn.com, and what the user adds is kept in the browser (IndexedDB). */
(function () {
  'use strict';
  if (window.chrome && chrome.webview && chrome.webview.hostObjects) return;   // the Windows program
  if (window.top !== window) return;

  var AYAS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,
    77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,
    14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,
    11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
  var VERSES = 6236;
  var RECITERS = [
    ['ghamdi', 'Saad al-G‘omidiy', 'Ghamadi_40kbps'], ['sudais', 'Abdurrahmon as-Sudays', 'Abdurrahmaan_As-Sudais_64kbps'],
    ['shuraym', 'Sa’ud ash-Shurayim', 'Saood_ash-Shuraym_64kbps'], ['alafasy', 'Mishari Roshid al-Afasiy', 'Alafasy_64kbps'],
    ['husary', 'Mahmud Xalil al-Husoriy', 'Husary_64kbps'], ['husary-muallim', 'Al-Husoriy (muallim)', 'Husary_Muallim_128kbps'],
    ['minshawi', 'Muhammad Siddiq al-Minshoviy', 'Minshawy_Murattal_128kbps'], ['abdulbasit', 'Abdulbosit Abdussamad', 'Abdul_Basit_Murattal_64kbps'],
    ['maher', 'Mohir al-Mu’ayqiliy', 'MaherAlMuaiqly128kbps'], ['ayyoub', 'Muhammad Ayyub', 'Muhammad_Ayyoub_64kbps'],
    ['hudhaify', 'Ali al-Huzayfiy', 'Hudhaify_64kbps'], ['dussary', 'Yosir ad-Dusariy', 'Yasser_Ad-Dussary_128kbps'],
    ['qatami', 'Nosir al-Qatomiy', 'Nasser_Alqatami_128kbps'], ['shatri', 'Abu Bakr ash-Shotiriy', 'Abu_Bakr_Ash-Shaatree_64kbps'],
    ['abbad', 'Foris Abbod', 'Fares_Abbad_64kbps'], ['abdulbasit-mujawwad', 'Abdulbosit Abdussamad (mujavvad)', 'Abdul_Basit_Mujawwad_128kbps'],
    ['ajamy', 'Ahmad al-Ajamiy', 'ahmed_ibn_ali_al_ajamy_128kbps'], ['alijaber', 'Ali Jobir', 'Ali_Jaber_64kbps'],
    ['rifai', 'Honi ar-Rifoiy', 'Hani_Rifai_192kbps']];
  var CUSTOM = 'qs.webReciters';

  function json(o) { return JSON.stringify(o); }
  function error(m) { return { error: m }; }
  function customReciters() { try { return JSON.parse(localStorage.getItem(CUSTOM)) || []; } catch (e) { return []; } }
  function findReciter(id) {
    var i, c = customReciters();
    for (i = 0; i < RECITERS.length; i++) if (RECITERS[i][0] === id) return { folder: RECITERS[i][2] };
    for (i = 0; i < c.length; i++) if (c[i].id === id) return { pattern: c[i].pattern };
    return null;
  }

  // ---- what the user added, kept in IndexedDB and handed to the pages as blob: addresses ----
  var files = {};   // 'kind/id' -> { kind, id, item, text, url }
  var db = null;
  function openDb(done) {
    if (!window.indexedDB) { done(); return; }
    var rq;
    try { rq = indexedDB.open('quronvasarf', 1); } catch (e) { done(); return; }
    rq.onupgradeneeded = function () { rq.result.createObjectStore('files', { keyPath: 'key' }); };
    rq.onerror = function () { done(); };
    rq.onsuccess = function () {
      db = rq.result;
      var all = db.transaction('files').objectStore('files').getAll();
      all.onsuccess = function () { (all.result || []).forEach(keep); done(); };
      all.onerror = function () { done(); };
    };
  }
  function mime(kind) { return kind === 'themes' ? 'text/css' : 'text/javascript'; }
  function keep(f) {
    if (files[f.key] && files[f.key].url) URL.revokeObjectURL(files[f.key].url);
    f.url = URL.createObjectURL(new Blob([f.text], { type: mime(f.kind) + ';charset=utf-8' }));
    files[f.key] = f;
  }
  function store(kind, item, text) {
    var f = { key: kind + '/' + item.id, kind: kind, id: item.id, item: item, text: text, t: Date.now() };
    keep(f);
    if (db) try { db.transaction('files', 'readwrite').objectStore('files').put({ key: f.key, kind: kind, id: item.id, item: item, text: text, t: f.t }); } catch (e) {}
  }
  function list(kind) {
    return Object.keys(files).map(function (k) { return files[k]; }).filter(function (f) { return f.kind === kind; })
      .sort(function (a, b) { return a.t - b.t; }).map(function (f) { return f.item; });
  }

  // ---- reading files the user picks ----
  function pick(accept, done) {
    var input = document.createElement('input');
    input.type = 'file'; input.accept = accept; input.style.display = 'none';
    input.onchange = function () { var f = input.files && input.files[0]; input.remove(); if (f) done(f); };
    document.body.appendChild(input);
    input.click();
  }
  function decode(bytes, enc) {
    try { return new TextDecoder(enc || 'utf-8').decode(bytes); } catch (e) { return new TextDecoder('utf-8').decode(bytes); }
  }
  function readBytes(file, done) {
    var r = new FileReader();
    r.onload = function () { done(new Uint8Array(r.result)); };
    r.onerror = function () { done(null); };
    r.readAsArrayBuffer(file);
  }
  // a ZIP archive: its entries from the central directory; stored and deflated entries can be read
  function unzip(bytes) {
    var v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), end = -1, i;
    for (i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('ZIP arxiv emas');
    var n = v.getUint16(end + 10, true), p = v.getUint32(end + 16, true), out = [];
    for (i = 0; i < n; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      var method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true);
      var nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
      var name = decode(bytes.subarray(p + 46, p + 46 + nl));
      var start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      out.push({ name: name.split('/').pop(), full: name, method: method, size: size, data: bytes.subarray(start, start + csize) });
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  function inflate(e) {
    if (e.method === 0) return Promise.resolve(e.data);
    if (e.method !== 8 || !window.DecompressionStream) return Promise.reject(new Error('arxivni ochib bo‘lmadi'));
    var s = new Blob([e.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(s).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function entryText(e, enc) { return inflate(e).then(function (b) { return decode(b, enc); }); }
  function properties(text) {
    var p = {};
    text.split('\n').forEach(function (raw) {
      var line = raw.trim();
      if (!line || line[0] === '#' || line[0] === '!') return;
      var m = /^([^=:]+?)\s*[=:]\s*(.*)$/.exec(line);
      if (!m) return;
      p[m[1].trim().toLowerCase()] = m[2].trim().replace(/\\u([0-9a-fA-F]{4})/g, function (x, h) { return String.fromCharCode(parseInt(h, 16)); })
        .replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t').replace(/\\(.)/g, '$1');
    });
    return p;
  }
  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 40).replace(/[-.]+$/, '');
  }
  // a short fixed code for a name written in other letters (Cyrillic, Arabic...); the same as the window's
  function hash(s) {
    var h = 2166136261; s = String(s || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  function safeId(name) { var s = slug(name); return s.length < 2 ? 't' + hash(name) : s; }
  // "uz" is the translation that comes with the program, so an added one never gets that name
  function translationId(language, name) {
    var lang = slug(language), n = slug(name);
    if (n.length < 2) n = 't' + hash(name);
    var id = lang ? lang + '.' + n : n;
    return id === 'uz' ? 'uz.t' + hash(name) : id;
  }
  // an earlier import named "uz" (a name in Cyrillic letters) clashed with the built-in translation
  function repairClash() {
    var f = files['translations/uz'];
    if (!f) return;
    var id = 'uz.t' + hash(f.item.name);
    host.DeleteItem('translations', 'uz');
    f.item.id = id;
    store('translations', f.item, f.text.replace('qsTranslation({"id":"uz"', 'qsTranslation({"id":"' + id + '"'));
  }
  function baseName(n) { return n.replace(/^.*[\\/]/, '').replace(/\.[^.]*$/, ''); }
  function verseLines(text, delimiter) {
    var raw = text.replace(/\r\n/g, '\n').split(delimiter === '\r\n' ? '\n' : delimiter)
      .map(function (l) { return l.trim(); }).filter(function (l) { return l && l[0] !== '#'; });
    var piped = /^(\d{1,3})\|(\d{1,3})\|(.*)$/;
    if (raw.length && raw.slice(0, 20).every(function (l) { return piped.test(l); })) {
      var start = [0, 0], s, lines = new Array(VERSES), got = 0;
      for (s = 2; s <= 114; s++) start[s] = start[s - 1] + AYAS[s - 2];
      raw.forEach(function (l) {
        var m = piped.exec(l); if (!m) return;
        var su = +m[1], a = +m[2];
        if (su < 1 || su > 114 || a < 1 || a > AYAS[su - 1]) return;
        if (lines[start[su] + a - 1] == null) got++;
        lines[start[su] + a - 1] = m[3].trim();
      });
      if (got < VERSES * 9 / 10) return null;
      for (s = 0; s < VERSES; s++) if (lines[s] == null) lines[s] = '';
      return lines;
    }
    return raw.length >= VERSES ? raw.slice(0, VERSES) : null;
  }

  function importTranslation(file, done) {
    readBytes(file, function (bytes) {
      if (!bytes) { done(error('Faylni o‘qib bo‘lmadi.')); return; }
      var name = baseName(file.name), language = '', direction = '', delimiter = '\n';
      var text;
      if (/\.zip$/i.test(file.name)) {
        var entries;
        try { entries = unzip(bytes); } catch (e) { done(error('Tarjimani o‘qib bo‘lmadi: ' + e.message)); return; }
        var pe = entries.filter(function (e) { return /\.properties$/i.test(e.name); })[0];
        text = (pe ? entryText(pe) : Promise.resolve('')).then(function (pt) {
          var p = properties(pt), enc = p.encoding || 'utf-8';
          if (p.localizedname) name = p.localizedname; else if (p.name) name = p.name;
          language = p.language || ''; direction = p.direction || ''; if (p.linedelimiter) delimiter = p.linedelimiter;
          var data = p.file ? entries.filter(function (e) { return e.name === p.file || e.full === p.file; })[0] : null;
          if (!data) data = entries.filter(function (e) { return e !== pe && e.size > 0; }).sort(function (a, b) { return b.size - a.size; })[0];
          if (!data) throw new Error('Arxivda tarjima matni topilmadi.');
          return entryText(data, enc);
        });
      } else text = Promise.resolve(decode(bytes));
      text.then(function (t) {
        var lines = verseLines(t, delimiter);
        if (!lines) { done(error('Faylda ' + VERSES + ' ta oyat topilmadi. Har bir oyat alohida qatorda yoki «sura|oyat|matn» ko‘rinishida bo‘lsin.')); return; }
        if (direction !== 'rtl' && direction !== 'ltr') {
          var sample = lines.slice(0, 50).join(''), ar = (sample.match(/[؀-ۿ]/g) || []).length,
            lat = (sample.match(/\p{L}/gu) || []).length - ar;
          direction = ar > lat ? 'rtl' : 'ltr';
        }
        var item = { id: translationId(language, name), name: name, language: language, direction: direction };
        var full = { id: item.id, name: name, language: language, direction: direction, lines: lines };
        store('translations', item, 'qsTranslation(' + json(full) + ');\n');
        done(item);
      }).catch(function (e) { done(error('Tarjimani o‘qib bo‘lmadi: ' + (e && e.message || e))); });
    });
  }

  function tsv(text, columns) {
    var rows = [];
    text.replace(/\r\n/g, '\n').split('\n').forEach(function (raw) {
      if (!raw || raw[0] === '#' || !raw.trim()) return;
      var c = raw.split('\t');
      if (c.length >= columns && c[0].trim()) rows.push(c.slice(0, columns).map(function (x) { return x.trim(); }));
    });
    return rows;
  }
  function importSarf(file, done) {
    readBytes(file, function (bytes) {
      var entries;
      try { entries = unzip(bytes); } catch (e) { done(error('Paketni o‘qib bo‘lmadi: ' + e.message)); return; }
      function entry(n) { return entries.filter(function (e) { return e.full.toLowerCase() === n; })[0]; }
      function read(n) { var e = entry(n); return e ? entryText(e) : Promise.resolve(null); }
      if (!entry('sarf.properties') || !entry('ui.tsv')) { done(error('Paketda sarf.properties va ui.tsv bo‘lishi kerak.')); return; }
      Promise.all(['sarf.properties', 'ui.tsv', 'words.tsv', 'lemmas.tsv', 'strings.tsv'].map(read)).then(function (t) {
        var p = properties(t[0]), id = p.id || '';
        if (!/^[\w.-]+\.sarf$/.test(id)) { done(error('sarf.properties: id «.sarf» bilan tugashi kerak.')); return; }
        if (id === 'uz.sarf') { done(error('«uz.sarf» dastur ichidagi o‘zbekcha tilning nomi. Paketga boshqa id bering.')); return; }
        var ui = {}, words = {}, lemmas = {}, strings = {};
        tsv(t[1], 2).forEach(function (r) { ui[r[0]] = r[1]; });
        var miss = ['panel', 'close', 'missing'].filter(function (k) { return !(k in ui); })[0];
        if (miss) { done(error('ui.tsv: «' + miss + '» kaliti yo‘q.')); return; }
        if (t[2]) tsv(t[2], 2).forEach(function (r) { words[r[0]] = r[1]; });
        if (t[3]) tsv(t[3], 3).forEach(function (r) { (lemmas[r[0]] = lemmas[r[0]] || {})[r[1]] = r[2]; });
        if (t[4]) tsv(t[4], 2).forEach(function (r) { strings[r[0]] = r[1]; });
        var name = p.localizedname || id, language = p.language || '', direction = p.direction === 'rtl' ? 'rtl' : 'ltr';
        var pack = { id: id, language: language, direction: direction, name: name, ui: ui, words: words, lemmas: lemmas, strings: strings };
        var item = { id: id, name: name, language: language, words: Object.keys(words).length, lemmas: Object.keys(lemmas).length, strings: Object.keys(strings).length };
        store('sarf', item, 'qsSarfLanguage(' + json(pack) + ');\n');
        done(item);
      }).catch(function (e) { done(error('Paketni o‘qib bo‘lmadi: ' + (e && e.message || e))); });
    });
  }
  function importTheme(file, done) {
    readBytes(file, function (bytes) {
      var css = decode(bytes || new Uint8Array(0));
      if (/@import|url\s*\(\s*['"]?\s*(https?:|\/\/)/i.test(css)) { done(error('Mavzu boshqa saytlardan fayl yuklamasligi kerak (@import yoki url(http…)).')); return; }
      var name = baseName(file.name), item = { id: safeId(name), name: name };
      store('themes', item, css);
      done(item);
    });
  }

  var ready = false, waiting = [];
  var host = window.__qsWebHost = {
    web: true,
    url: function (kind, id, ext) { var f = files[kind + '/' + id]; return f ? f.url : 'data:text/plain,'; },
    ready: function (f) { if (ready) f(); else waiting.push(f); },
    Version: function () { return '3.0'; },
    AudioUrl: function (id, file) {
      if (id === 'words') return 'https://audio.qurancdn.com/wbw/' + file;
      var r = findReciter(id);
      if (r && r.pattern) return r.pattern.replace('{file}', file).replace('{sura}', file.slice(0, 3)).replace('{aya}', file.slice(3, 6));
      return 'https://everyayah.com/data/' + (r ? r.folder : RECITERS[0][2]) + '/' + file;
    },
    Reciters: function () {
      return json(RECITERS.map(function (r) { return { id: r[0], name: r[1], downloaded: 0, total: VERSES, custom: false, note: 'EveryAyah.com' }; })
        .concat(customReciters().map(function (c) { return { id: c.id, name: c.name, downloaded: 0, total: VERSES, custom: true, note: c.pattern }; })));
    },
    AddReciter: function (name, url) {
      name = String(name || '').trim(); url = String(url || '').trim();
      if (!name || !/^https?:\/\//i.test(url)) return json(error('Nom va http(s) manzil kerak.'));
      if (url.indexOf('{') < 0) url = url.replace(/\/?$/, '/') + '{file}';
      var c = customReciters(), r = { id: 'user-' + Date.now().toString(16), name: name, pattern: url };
      c.push(r); localStorage.setItem(CUSTOM, json(c));
      return json({ id: r.id, name: r.name });
    },
    RemoveReciter: function (id) { localStorage.setItem(CUSTOM, json(customReciters().filter(function (c) { return c.id !== id; }))); },
    InPack: function () { return false; },
    Count: function () { return 0; },
    PackList: function () { return '{}'; },
    Download: function () {}, CancelDownload: function () {}, DeletePack: function () {},
    Copy: function (text) {
      try { navigator.clipboard.writeText(String(text)); } catch (e) {
        var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); } catch (e2) {} t.remove();
      }
    },
    SetColors: function () {}, SetTray: function () {},
    FullScreen: function () {
      if (document.fullscreenElement) { document.exitFullscreen(); return false; }
      document.documentElement.requestFullscreen().catch(function () {}); return true;
    },
    Exit: function () { window.close(); },
    Translations: function () { return json(list('translations')); },
    SarfPacks: function () { return json(list('sarf')); },
    Themes: function () { return json(list('themes')); },
    RenameItem: function (kind, id, name) {
      var f = files[kind + '/' + id]; if (!f || !String(name).trim()) return;
      f.item.name = String(name).trim(); store(kind, f.item, f.text);
    },
    DeleteItem: function (kind, id) {
      var k = kind + '/' + id, f = files[k]; if (!f) return;
      URL.revokeObjectURL(f.url); delete files[k];
      if (db) try { db.transaction('files', 'readwrite').objectStore('files').delete(k); } catch (e) {}
    },
    SaveText: function (name, text) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: /\.html?$/i.test(name) ? 'text/html;charset=utf-8' : 'application/json;charset=utf-8' }));
      a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      return true;
    },
    SaveBase64: function (name, b64) {
      var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([u], { type: /\.xlsx$/i.test(name) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/octet-stream' }));
      a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      return true;
    },
    // the browser cannot open a file at once: these take a function that gets the result
    OpenTextAsync: function (accept, done) { pick(accept, function (f) { readBytes(f, function (b) { done(b ? decode(b) : null); }); }); },
    ImportTranslationAsync: function (done) { pick('.txt,.zip', function (f) { importTranslation(f, done); }); },
    ImportRecitationAsync: function (done) { done({ error: 'Audio fayllari bor tilovat ZIP faqat Windows dasturida qo‘shiladi. Brauzerda «Tilovat (*.properties)» fayli orqali qori manzilini qo‘shing.' }); },
    ImportSarfPackAsync: function (done) { pick('.zip', function (f) { importSarf(f, done); }); },
    ImportThemeAsync: function (done) { pick('.css', function (f) { importTheme(f, done); }); }
  };

  openDb(function () { repairClash(); ready = true; waiting.splice(0).forEach(function (f) { f(); }); });
  // installable: the browser keeps the pages (sw.js); needs https or this computer (localhost)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)))
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
})();
