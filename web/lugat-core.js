/* Qur'on va Sarf - Android. Muallif: Xayrullo Komilov.
 * Lug'at (so'zlarni yodlash) - umumiy qism: ma'lumot, yodlangan so'zlar, takrorlash (Leitner), eksport.
 * Ma'lumot: sarf bazasidagi o'zak oilalari (res/ui/sarf/families.js:
 * [shakl, tur, bob, uchrash soni, birinchi uchragan joy, tarjima, id]) va so'zlar indeksi (data/index.js). */
(function () {
  'use strict';
  var KEY = 'qs.lugat', SKEY = 'qs.lugat.srs';
  var FAM = null, ROWS = null, TOTAL = 0, loading = null, CODE = null, LEM = null, mapLoading = null;
  var KNOWN = null, SRS = null, pickDone = null, pickHooked = false;
  var POS = { N: 'ism', ADJ: 'sifat', PN: 'atoqli ot', V: 'fe‘l', PRON: 'olmosh', DEM: 'ishora olmoshi', REL: 'nisbiy olmosh',
    T: 'zamon zarfi', LOC: 'makon zarfi', P: 'old ko‘makchi', NEG: 'inkor harfi', COND: 'shart harfi', CONJ: 'bog‘lovchi', INTG: 'so‘roq harfi' };
  var DAY = 86400000, GAP = [0, 0, 1, 3, 7, 14, 30];     // quti -> keyingi takrorlashgacha kunlar

  function script(src, done) {
    var e = document.createElement('script'); e.src = src; e.charset = 'utf-8';
    e.onload = e.onerror = function () { done(); };
    document.head.appendChild(e);
  }
  function suraName(s) { return window.SURAS ? SURAS[s - 1][0] : String(s); }

  // ---- ma'lumot ------------------------------------------------------------------------------------------
  function load(done) {
    if (ROWS) { done(); return; }
    if (loading) { loading.push(done); return; }
    loading = [done];
    var old = window.sarfFamilies;
    window.sarfFamilies = function (d) { FAM = d; };
    script('res/ui/sarf/families.js', function () {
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
    });
  }
  // every word of the Qur'an -> its vocabulary entry (for the marks in the reader)
  function loadMap(done) {
    if (CODE) { done(); return; }
    if (mapLoading) { mapLoading.push(done); return; }
    mapLoading = [done];
    load(function () {
      script('data/index.js', function () {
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
      });
    });
  }

  // ---- yodlangan so'zlar va takrorlash -------------------------------------------------------------------------
  function known() { if (!KNOWN) KNOWN = App.load(KEY, {}) || {}; return KNOWN; }
  function saveKnown() { App.store(KEY, known()); }
  function setKnown(row, on) { var k = known(); if (on) k[row.key] = Date.now(); else delete k[row.key]; }
  function today() { var t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); }
  function srs() {
    if (!SRS) {
      SRS = App.load(SKEY, {});
      if (!SRS || typeof SRS !== 'object') SRS = {};
      SRS.cards = SRS.cards || {}; SRS.days = SRS.days || {}; SRS.goal = SRS.goal || 10;
      SRS.scope = SRS.scope || 'sura'; SRS.mode = SRS.mode || 'card'; SRS.dir = SRS.dir || 'ar';
    }
    return SRS;
  }
  function saveSrs() { App.store(SKEY, srs()); }
  function dueCount() { var n = Date.now(), c = srs().cards, k = 0; for (var id in c) if (c[id][1] <= n) k++; return k; }
  function newToday() { var s = srs(); return s.nd === today() ? s.nn || 0 : 0; }
  // to'g'ri javob - quti oshadi (6-qutidan keyin "yodlandi"), noto'g'ri - 1-qutiga qaytadi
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
  function stats() {
    var k = known(), words = 0, uses = 0, perSura = {};
    ROWS.forEach(function (r) {
      var p = perSura[r.sura] = perSura[r.sura] || { all: 0, got: 0 };
      p.all++;
      if (k[r.key]) { words++; uses += r.n; p.got++; }
    });
    return { words: words, total: ROWS.length, uses: uses, pct: TOTAL ? uses * 100 / TOTAL : 0, perSura: perSura };
  }
  function streak() {
    var days = srs().days, n = 0, t = new Date();
    function ds(d) { return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
    if (!days[ds(t)]) t.setDate(t.getDate() - 1);
    while (days[ds(t)]) { n++; t.setDate(t.getDate() - 1); }
    return n;
  }
  function pct(x) { return (x >= 10 ? x.toFixed(0) : x.toFixed(1)).replace('.', ',') + '%'; }
  function posName(r) { return (POS[r.pos] || 'so‘z') + (r.pos === 'V' && r.bob ? ' · ' + r.bob + ' bob' : ''); }

  // reader marks: null - not in the vocabulary, 'known' or 'unknown'
  function state(s, a, k) {
    if (!CODE) return undefined;
    var lk = CODE.get(s * 1e6 + a * 1e3 + k); if (!lk) return null;
    var kn = known();
    return LEM[lk].some(function (r) { return kn[r.key]; }) ? 'known' : 'unknown';
  }

  // so'z paneli uchun: bosilgan so'zning lug'at yozuvi va shu o'zakning o'xshash shakllari
  function view(r) { return { key: r.key, form: r.form, gloss: r.gloss, pos: posName(r), n: r.n, known: !!known()[r.key] }; }
  function word(s, a, k) {
    if (!CODE) return undefined;
    var lk = CODE.get(s * 1e6 + a * 1e3 + k); if (!lk) return null;
    var main = LEM[lk], root = main[0].root;
    var similar = root ? byRootAll()[root].filter(function (r) { return main.indexOf(r) < 0; }).sort(function (x, y) { return y.n - x.n; }) : [];
    return { root: root, main: main.map(view), similar: similar.map(view) };
  }
  function setKey(key, on) {
    for (var i = 0; i < ROWS.length; i++) if (ROWS[i].key === key) { setKnown(ROWS[i], on); break; }
    saveKnown();
  }

  // ---- chop etish va eksport ---------------------------------------------------------------------------------
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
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
    return 'Lug‘at — ' + (sura ? suraName(sura) + ' surasi (' + sura + ')' : 'hamma suralar') +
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
      if (r.sura !== lastS) { h.push('<tr class="lp-sura"><td colspan="7">' + r.sura + '. ' + esc(suraName(r.sura)) + '</td></tr>'); lastS = r.sura; lastR = null; }
      if (r.root !== lastR) { h.push('<tr class="lp-root"><td colspan="7"><span class="ar">' + esc(r.root ? r.root.split('').join(' ') : 'Harf va olmoshlar') + '</span></td></tr>'); lastR = r.root; }
      h.push('<tr><td>' + (++i) + '</td><td class="ar lp-ar">' + esc(r.form) + '</td><td>' + esc(r.gloss) + '</td><td>' + esc(posName(r)) + '</td><td>' + r.n + '</td><td>' + r.sura + ':' + r.aya + '</td><td class="lp-box">' + (r.done ? '☑' : '☐') + '</td></tr>');
      group.push(r);
    });
    flush();
    h.push('</tbody></table><p class="lp-sub">Tarjimalar — sun’iy intellekt yozgan qoralama, mutaxassis tekshirmagan.</p>');
    return h.join('');
  }
  // the sheet is put on the page for a moment: only it shows when printing (the system print window offers "Save as PDF")
  function printNow(rows, head) {
    var old = document.getElementById('lgprint'); if (old) old.remove();
    var box = App.el('div', { id: 'lgprint' }); box.innerHTML = printHtml(rows, head);
    document.body.appendChild(box); document.body.classList.add('lgprinting');
    function cleanup() { document.body.classList.remove('lgprinting'); box.remove(); window.removeEventListener('afterprint', cleanup); }
    window.addEventListener('afterprint', cleanup);
    setTimeout(function () {
      if (App.native && App.native.printPage) { App.call('printPage', head.replace(/[\\/:*?"<>|]/g, '').slice(0, 60)); setTimeout(cleanup, 4000); }
      else { try { window.print(); } catch (e) { cleanup(); } }
    }, 200);
  }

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
    central.forEach(function (c) { var a = c instanceof Uint8Array ? c : new Uint8Array(c); parts.push(a); cdSize += a.length; });
    parts.push(new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(cdStart), u16(0))));
    var len = 0; parts.forEach(function (p) { len += p.length; });
    var out = new Uint8Array(len), at = 0; parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  function colName(i) { return String.fromCharCode(65 + i); }
  function xlsx(rows) {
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
  function utf8Base64(text) { return toBase64(new TextEncoder().encode(text)); }

  // fayl saqlash: ilovada - tizimning "Saqlash" oynasi; brauzerda - yuklab olish
  function saveFile(name, mime, base64) {
    if (App.native && App.native.saveFile) { App.call('saveFile', name, mime, base64); return; }
    var bin = atob(base64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: mime })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    App.toast('Fayl yuklab olindi');
  }
  function openFile(done) {
    if (App.native && App.native.openFile) {
      pickDone = done;
      if (!pickHooked) { pickHooked = true; App.listen(function (e) { if (e.type === 'picked' && pickDone) { var f = pickDone; pickDone = null; f(e.text); } }); }
      App.call('openFile'); return;
    }
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = function () { var f = inp.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { done(String(r.result)); }; r.readAsText(f); };
    inp.click();
  }
  function saveProgress() {
    var text = JSON.stringify({ app: 'Qur’on va Sarf', kind: 'lugat', version: 1, saved: new Date().toISOString(), known: known(), srs: srs() }, null, 1);
    saveFile('lugat-jarayon.json', 'application/json', utf8Base64(text));
  }
  // birlashtirib yuklaydi: hech narsa o'chmaydi. Qaytaradi: nechta yangi yodlangan so'z qo'shildi, yoki -1 (noto'g'ri fayl)
  function mergeProgress(text) {
    var d; try { d = JSON.parse(text); } catch (e) { d = null; }
    if (!d || d.kind !== 'lugat' || typeof d.known !== 'object') return -1;
    var k = known(), added = 0, s = srs(), cards = (d.srs && d.srs.cards) || {};
    Object.keys(d.known).forEach(function (key) { if (!k[key]) added++; if (!k[key] || d.known[key] < k[key]) k[key] = d.known[key]; });
    Object.keys(cards).forEach(function (key) { var c = s.cards[key]; if (!c || (cards[key][2] || 0) > (c[2] || 0)) s.cards[key] = cards[key]; });
    var days = (d.srs && d.srs.days) || {}; Object.keys(days).forEach(function (ds) { s.days[ds] = Math.max(s.days[ds] || 0, days[ds]); });
    saveKnown(); saveSrs();
    return added;
  }
  function exportXlsx(rows, head) {
    saveFile(head.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').slice(0, 80) + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', toBase64(xlsx(rows)));
  }
  function reset() { KNOWN = {}; saveKnown(); SRS = { cards: {}, days: {}, goal: srs().goal }; saveSrs(); }

  window.Lugat = {
    load: load, loadMap: loadMap, rows: function () { return ROWS; }, fam: function () { return FAM; }, total: function () { return TOTAL; },
    word: word, setKey: setKey, known: known, saveKnown: saveKnown, setKnown: setKnown, srs: srs, saveSrs: saveSrs, dueCount: dueCount, newToday: newToday,
    grade: grade, shuffle: shuffle, buildQueue: buildQueue, stats: stats, streak: streak, pct: pct, posName: posName, state: state,
    collect: collect, title: title, printNow: printNow, exportXlsx: exportXlsx, saveProgress: saveProgress, openFile: openFile,
    mergeProgress: mergeProgress, reset: reset, suraName: suraName, today: today
  };
})();
