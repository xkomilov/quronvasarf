/* Qur'on va Sarf 3 - Windows. Muallif: Xayrullo Komilov.
 * The menus of the window (Fayl, Ko'rinish, O'tish, Audio, Xatcho'plar, Vositalar, Dastur haqida),
 * their shortcuts, and the dialogs they open. */
(function () {
  'use strict';
  var Q3 = window.Q3, el = Q3.el, S = Q3.S, call = Q3.call, hostCall = Q3.hostCall, toast = Q3.toast;

  // ---- dialogs ------------------------------------------------------------------------------------------
  var dialogs = [];
  function dialog(title, body, buttons, wide) {
    var box = el('div', { 'class': 'dlg' + (wide ? ' wide' : ''), role: 'dialog', 'aria-label': title }, [
      el('h2', null, [el('img', { src: 'web/logo.png', alt: '' }), title]), el('div', { 'class': 'body' }, body)]);
    var bg = el('div', { 'class': 'dlg-bg' }, [box]);
    var d = { bg: bg, close: function () { bg.remove(); dialogs.splice(dialogs.indexOf(d), 1); if (d.onclose) d.onclose(); } };
    var row = el('div', { 'class': 'btns' });
    (buttons || [{ label: 'Yopish' }]).forEach(function (b) {
      row.appendChild(el('button', { 'class': 'btn' + (b.primary ? '' : ' light'), text: b.label, onclick: function () {
        if (b.run && b.run(d) === false) return;
        d.close();
      } }));
    });
    box.appendChild(row);
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) d.close(); });
    document.body.appendChild(bg);
    dialogs.push(d);
    var first = box.querySelector('input, select, textarea, button.btn:not(.light)');
    if (first) setTimeout(function () { first.focus(); }, 0);
    return d;
  }
  Q3.dialog = dialog;
  Q3.dialogOpen = function () { return dialogs.length > 0; };
  Q3.closeTop = function () {
    if (dialogs.length) { dialogs[dialogs.length - 1].close(); return true; }
    var R = Q3.reader(); if (R && R.closePanel()) return true;
    return Q3.closeSearch();
  };
  function row(label, control, hint) {
    return [el('label', { text: label }), hint ? el('div', null, [control, el('div', { 'class': 'muted', text: hint })]) : control];
  }
  function select(options, value) {
    var s = el('select');
    options.forEach(function (o) { s.appendChild(el('option', { value: o[0], text: o[1], selected: String(o[0]) === String(value) ? true : null })); });
    return s;
  }
  function check(on) { return el('input', { type: 'checkbox', checked: on ? true : null }); }

  // ---- bookmarks: folders of verses, kept in the window's storage; export and import as JSON files ---------
  function marks() {
    var m = Desk.read('qs.bookmarks', null);
    if (!m || !m.folders) {
      m = { folders: [{ name: 'Xatcho‘plar', desc: '', items: [] }] };
      // version 2 kept single marks
      (Desk.read('qs.marks', []) || []).forEach(function (x) { m.folders[0].items.push({ s: x.s, a: x.a, name: x.s + ':' + x.a, note: '', t: x.t || Date.now() }); });
      Desk.write('qs.bookmarks', m);
    }
    return m;
  }
  function saveMarks(m) { Desk.write('qs.bookmarks', m); var R = Q3.reader(); if (R) R.refreshMarks(); }
  function itemName(it) { return it.name || (Q3.suraName(it.s) + ' ' + it.s + ':' + it.a); }
  function openItem(it) { Q3.go(Desk.gid(it.s, it.a)); }

  function addBookmark(g) {
    if (g === undefined) g = Q3.base();
    var p = Desk.ref(g), m = marks();
    Q3.loadData(function () {
      var name = el('input', { type: 'text', value: Q3.suraName(p.s) + ' ' + p.s + ':' + p.a });
      var folder = select(m.folders.map(function (f, i) { return [i, f.name]; }).concat([['new', '+ Yangi papka…']]), S.lastFolder || 0);
      var newName = el('input', { type: 'text', placeholder: 'Yangi papka nomi', style: 'display:none;margin-top:6px' });
      folder.onchange = function () { newName.style.display = folder.value === 'new' ? '' : 'none'; if (folder.value === 'new') newName.focus(); };
      var note = el('textarea', { rows: 3, placeholder: 'Izoh (ixtiyoriy)' });
      note.value = (Q3.transText('uz', g) || '').slice(0, 160);
      dialog('Oyatga xatcho‘p qo‘yish', [el('div', { 'class': 'form' }, [].concat(
        [el('label', { text: 'Oyat' }), el('div', { 'class': 'ar', style: 'font-size:22px;line-height:1.8', text: Q3.verseText(g) })],
        row('Nomi', name), row('Papka', el('div', null, [folder, newName])), row('Izoh', note)))],
        [{ label: 'Saqlash', primary: true, run: function () {
          var i = folder.value;
          if (i === 'new') {
            if (!newName.value.trim()) { newName.focus(); return false; }
            m.folders.push({ name: newName.value.trim(), desc: '', items: [] }); i = m.folders.length - 1;
          }
          i = Number(i);
          m.folders[i].items.push({ s: p.s, a: p.a, name: name.value.trim() || p.s + ':' + p.a, note: note.value.trim(), t: Date.now() });
          S.lastFolder = i; Q3.save(); saveMarks(m); drawMenus();
          toast('Xatcho‘p qo‘shildi: ' + m.folders[i].name);
        } }, { label: 'Bekor qilish' }]);
    });
  }
  function references(g) {
    if (g === undefined) g = Q3.base();
    var p = Desk.ref(g), list = el('div', { 'class': 'list' }), found = 0;
    marks().folders.forEach(function (f) {
      f.items.forEach(function (it) {
        if (it.s !== p.s || it.a !== p.a) return;
        found++;
        list.appendChild(el('div', { 'class': 'row' }, [el('div', { 'class': 'grow' }, [itemName(it), el('small', { text: f.name + (it.note ? ' · ' + it.note : '') })])]));
      });
    });
    if (!found) list.appendChild(el('div', { 'class': 'row muted', text: 'Bu oyat hech qaysi xatcho‘pda yo‘q.' }));
    dialog('Havolalar: ' + Q3.suraName(p.s) + ' ' + p.s + ':' + p.a, [list,
      el('p', { 'class': 'muted', text: 'Oyatga qo‘yilgan barcha xatcho‘plar shu yerda ko‘rinadi.' })],
      [{ label: 'Xatcho‘p qo‘yish…', run: function () { setTimeout(function () { addBookmark(g); }, 0); } }, { label: 'Yopish', primary: true }]);
  }
  function manageBookmarks() {
    var m = marks(), sel = null, list = el('div', { 'class': 'list', style: 'max-height:420px' });
    function draw() {
      list.innerHTML = '';
      m.folders.forEach(function (f, fi) {
        var fr = el('div', { 'class': 'row folder' + (sel && sel[0] === fi && sel[1] < 0 ? ' on' : '') }, [
          el('div', { 'class': 'grow', text: '📁 ' + f.name + ' (' + f.items.length + ')' })]);
        fr.onclick = function () { sel = [fi, -1]; draw(); };
        list.appendChild(fr);
        f.items.forEach(function (it, ii) {
          var r = el('div', { 'class': 'row' + (sel && sel[0] === fi && sel[1] === ii ? ' on' : ''), style: 'padding-left:28px' }, [
            el('div', { 'class': 'grow' }, [itemName(it), el('small', { text: it.s + ':' + it.a + (it.note ? ' · ' + it.note : '') })]),
            el('button', { 'class': 'btn small light', text: 'Ochish', onclick: function (e) { e.stopPropagation(); d.close(); openItem(it); } })]);
          r.onclick = function () { sel = [fi, ii]; draw(); };
          r.ondblclick = function () { d.close(); openItem(it); };
          list.appendChild(r);
        });
      });
    }
    function cur() { return sel ? (sel[1] < 0 ? m.folders[sel[0]] : m.folders[sel[0]].items[sel[1]]) : null; }
    function act(fn) { return function () { fn(); saveMarks(m); draw(); drawMenus(); }; }
    var tools = el('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px' }, [
      el('button', { 'class': 'btn small light', text: 'Yangi papka', onclick: act(function () {
        var n = prompt('Papka nomi:', 'Yangi papka'); if (n && n.trim()) { m.folders.push({ name: n.trim(), desc: '', items: [] }); sel = [m.folders.length - 1, -1]; }
      }) }),
      el('button', { 'class': 'btn small light', text: 'Nomini o‘zgartirish', onclick: act(function () {
        var c = cur(); if (!c) return; var n = prompt('Yangi nom:', c.name || itemName(c)); if (n && n.trim()) c.name = n.trim();
      }) }),
      el('button', { 'class': 'btn small light', text: 'Izoh', onclick: act(function () {
        var c = cur(); if (!c || sel[1] < 0) return; var n = prompt('Izoh:', c.note || ''); if (n !== null) c.note = n.trim();
      }) }),
      el('button', { 'class': 'btn small light', text: '↑', title: 'Yuqoriga', onclick: act(function () { move(-1); }) }),
      el('button', { 'class': 'btn small light', text: '↓', title: 'Pastga', onclick: act(function () { move(1); }) }),
      el('button', { 'class': 'btn small light', text: 'O‘chirish', onclick: act(function () {
        if (!sel) return;
        if (sel[1] < 0) { if (m.folders.length < 2) { toast('Kamida bitta papka qoladi'); return; } if (confirm('«' + m.folders[sel[0]].name + '» papkasi ichidagilari bilan o‘chirilsinmi?')) m.folders.splice(sel[0], 1); }
        else m.folders[sel[0]].items.splice(sel[1], 1);
        sel = null;
      }) }),
      el('button', { 'class': 'btn small light', text: 'Eksport…', onclick: exportMarks }),
      el('button', { 'class': 'btn small light', text: 'Import…', onclick: function () { importMarks(function (n) { m = n; sel = null; draw(); }); } })]);
    function move(d) {
      if (!sel) return;
      var arr = sel[1] < 0 ? m.folders : m.folders[sel[0]].items, i = sel[1] < 0 ? sel[0] : sel[1], j = i + d;
      if (j < 0 || j >= arr.length) return;
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      if (sel[1] < 0) sel[0] = j; else sel[1] = j;
    }
    draw();
    var d = dialog('Xatcho‘plarni boshqarish', [tools, list, el('p', { 'class': 'muted', text: 'Ikki marta bosilgan xatcho‘p oyatni ochadi. To‘plamni fayl sifatida saqlab, boshqa kompyuterga ko‘chirish mumkin (Eksport / Import).' })],
      [{ label: 'Yopish', primary: true }], true);
  }
  function exportMarks() {
    var text = JSON.stringify({ app: 'Qur’on va Sarf', kind: 'bookmarks', version: 1, folders: marks().folders }, null, 1);
    if (Q3.host) { if (hostCall('SaveText', 'xatchoplar.json', text, 'Xatcho‘plar (*.json)|*.json')) toast('Xatcho‘plar saqlandi'); }
    else toast('Faqat dasturning o‘zida ishlaydi');
  }
  // the Windows window answers at once; a web browser answers when the user has picked the file
  function hostAsync(name, args, accept, done) {
    if (Q3.webHost) {
      var a = name === 'OpenText' ? [accept] : [];
      Q3.host[name + 'Async'].apply(Q3.host, a.concat([function (r) { done(r); }]));
    } else done(hostCall.apply(null, [name].concat(args)));
  }
  function importMarks(done) {
    if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
    hostAsync('OpenText', ['Xatcho‘plar (*.json)|*.json'], '.json', function (text) { if (text) importMarksText(text, done); });
  }
  function importMarksText(text, done) {
    try {
      var o = JSON.parse(text), m = marks(), add = 0;
      (o.folders || []).forEach(function (f) {
        var items = (f.items || []).filter(function (it) { return it.s >= 1 && it.s <= 114 && it.a >= 1 && it.a <= Desk.count(it.s); });
        add += items.length;
        m.folders.push({ name: String(f.name || 'Import'), desc: String(f.desc || ''), items: items.map(function (it) {
          return { s: Number(it.s), a: Number(it.a), name: String(it.name || ''), note: String(it.note || ''), t: Number(it.t) || Date.now() };
        }) });
      });
      saveMarks(m); drawMenus(); toast(add + ' ta xatcho‘p qo‘shildi');
      if (done) done(m);
    } catch (e) { toast('Bu fayl xatcho‘plar fayli emas'); }
  }

  // ---- translations, sarf language, themes, reciters -----------------------------------------------------------
  function translations() { return [{ id: 'uz', name: 'Muhammad Sodiq Muhammad Yusuf (o‘zbekcha, lotin)', builtIn: true }].concat(hostCall('Translations') || []); }
  function toggleTrans(id) {
    var list = (S.trans || []).slice(), i = list.indexOf(id);
    if (i >= 0) { if (list.length === 1) { toast('Kamida bitta tarjima ko‘rinib turadi'); return; } list.splice(i, 1); } else list.push(id);
    S.trans = list; Q3.changed(true);
  }
  function translationsDialog() {
    var box = el('div', { 'class': 'list' });
    function draw() {
      box.innerHTML = '';
      translations().forEach(function (t) {
        var c = check((S.trans || []).indexOf(t.id) >= 0);
        c.onchange = function () { toggleTrans(t.id); draw(); };
        box.appendChild(el('div', { 'class': 'row' }, [c, el('div', { 'class': 'grow' }, [t.name, el('small', { text: t.builtIn ? 'Dastur bilan birga' : (t.language || '') + ' · ' + (t.direction === 'rtl' ? 'o‘ngdan chapga' : 'chapdan o‘ngga') })]),
          t.builtIn ? null : el('button', { 'class': 'btn small light', text: 'Nomi', onclick: function () { var n = prompt('Tarjima nomi:', t.name); if (n && n.trim()) { hostCall('RenameItem', 'translations', t.id, n.trim()); draw(); Q3.changed(true); } } }),
          t.builtIn ? null : el('button', { 'class': 'btn small light', text: 'O‘chirish', onclick: function () {
            if (!confirm('«' + t.name + '» tarjimasi o‘chirilsinmi?')) return;
            hostCall('DeleteItem', 'translations', t.id); S.trans = (S.trans || []).filter(function (x) { return x !== t.id; });
            if (!S.trans.length) S.trans = ['uz'];
            Q3.changed(true); draw(); drawMenus();
          } })]));
      });
    }
    draw();
    dialog('Tarjimalarni tanlash', [el('p', { 'class': 'muted', text: 'Belgilangan tarjimalar har bir oyat ostida ko‘rsatiladi va tarjimada qidirishda ishlatiladi.' }), box],
      [{ label: 'Tarjima qo‘shish…', run: function () { importTranslation(draw); return false; } }, { label: 'Yopish', primary: true }]);
  }
  function importTranslation(done) {
    if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
    hostAsync('ImportTranslation', [], '', function (r) {
      if (!r) return;
      if (r.error) { alertBox('Tarjima qo‘shilmadi', r.error); return; }
      if ((S.trans || []).indexOf(r.id) < 0) S.trans = (S.trans || ['uz']).concat([r.id]);
      Q3.changed(true); drawMenus();
      toast('Tarjima qo‘shildi: ' + r.name);
      if (done) done();
    });
  }
  // a recitation file: lines  name=Qori ismi  and  url=https://everyayah.com/data/Papka/
  function importRecitationProps() {
    if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
    hostAsync('OpenText', ['Tilovat (*.properties)|*.properties;*.txt'], '.properties,.txt', function (text) {
      if (!text) return;
      var o = {};
      String(text).replace(/^\uFEFF/, '').split(/\r?\n/).forEach(function (l) {
        var m = l.match(/^\s*([A-Za-z_.-]+)\s*[=:]\s*(.*?)\s*$/); if (m && l.trim()[0] !== '#') o[m[1].toLowerCase()] = m[2];
      });
      if (!o.name || !o.url) { alertBox('Tilovat qo‘shilmadi', 'Faylda «name=Qori ismi» va «url=https://…» qatorlari bo‘lishi kerak.'); return; }
      var r = call('addReciter', o.name, o.url) || {};
      if (r.error) { alertBox('Tilovat qo‘shilmadi', r.error); return; }
      call('setReciter', r.id); Q3.drawPlayer(); drawMenus(); toast('Qori qo‘shildi va tanlandi: ' + o.name);
    });
  }
  // a ZIP with qori.properties (name=, url= is optional) and the verse files 001001.mp3 … 114006.mp3
  function importRecitationZip() {
    if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
    hostAsync('ImportRecitation', [], '', function (r) {
      if (!r) return;
      if (r.error) { alertBox('Tilovat qo‘shilmadi', r.error); return; }
      call('refreshReciters'); call('setReciter', r.id); Q3.drawPlayer(); drawMenus();
      toast('Qori qo‘shildi: ' + r.name + ' (' + r.files + ' ta oyat fayli)');
    });
  }
  function alertBox(title, text) { dialog(title, [el('p', { text: text })], [{ label: 'Yopish', primary: true }]); }

  function sarfLanguageDialog() {
    var box = el('div', { 'class': 'list' });
    function draw() {
      box.innerHTML = '';
      [{ id: 'uz.sarf', name: 'O‘zbekcha', builtIn: true }].concat(hostCall('SarfPacks') || []).forEach(function (p) {
        var r = el('input', { type: 'radio', name: 'sarf-lang', checked: S.sarfLang === p.id ? true : null });
        r.onchange = function () { S.sarfLang = p.id; Q3.changed(true); };
        box.appendChild(el('div', { 'class': 'row' }, [r, el('div', { 'class': 'grow' }, [p.name, el('small', { text: p.builtIn ? 'Dastur bilan birga' : p.id + ' · ' + p.words + ' so‘z, ' + p.lemmas + ' o‘zak, ' + p.strings + ' ibora' })]),
          p.builtIn ? null : el('button', { 'class': 'btn small light', text: 'O‘chirish', onclick: function () {
            if (!confirm('«' + p.name + '» paketi o‘chirilsinmi?')) return;
            hostCall('DeleteItem', 'sarf', p.id); if (S.sarfLang === p.id) { S.sarfLang = 'uz.sarf'; Q3.changed(true); } draw();
          } })]));
      });
    }
    draw();
    dialog('Sarf tahlili tili', [el('p', { 'class': 'muted', text: 'So‘z tahlili paneli shu tilda ko‘rsatiladi. Paketda bo‘lmagan yorliqlar o‘zbekcha chiqadi. Paket tuzilishi dastur jildidagi PAKET-FORMATI.txt da.' }), box],
      [{ label: 'Sarf ZIP paketini qo‘shish…', run: function () { importSarf(draw); return false; } }, { label: 'Yopish', primary: true }]);
  }
  function importSarf(done) {
    if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
    hostAsync('ImportSarfPack', [], '', function (r) {
      if (!r) return;
      if (r.error) { alertBox('Sarf paketi qo‘shilmadi', r.error); return; }
      S.sarfLang = r.id; Q3.changed(true);
      toast('Sarf paketi qo‘shildi va faollashtirildi: ' + r.name);
      if (done) done();
    });
  }

  var THEMES = [['samarqand', 'Samarqand'], ['lavh', 'Lavh'], ['qolyozma', 'Qo‘lyozma'], ['osmon', 'Osmon'], ['oq', 'Oq'], ['kecha', 'Kecha']];
  function themes() { return THEMES.concat((hostCall('Themes') || []).map(function (t) { return ['user-' + t.id, t.name]; })); }
  function setTheme(id) { S.theme = id; Q3.changed(); }
  function themeDialog() {
    var box = el('div', { 'class': 'list' });
    function draw() {
      box.innerHTML = '';
      (hostCall('Themes') || []).forEach(function (t) {
        box.appendChild(el('div', { 'class': 'row' }, [el('div', { 'class': 'grow', text: t.name }),
          el('button', { 'class': 'btn small light', text: 'Tanlash', onclick: function () { setTheme('user-' + t.id); } }),
          el('button', { 'class': 'btn small light', text: 'O‘chirish', onclick: function () {
            hostCall('DeleteItem', 'themes', t.id); if (S.theme === 'user-' + t.id) setTheme('samarqand'); draw(); drawMenus();
          } })]));
      });
      if (!box.children.length) box.appendChild(el('div', { 'class': 'row muted', text: 'Qo‘shilgan mavzu yo‘q.' }));
    }
    draw();
    var sample = 'body.theme-user-NOM {\n  --bg: #f4efe4;  --card: #fffaf0;  --ink: #2b2118;  --muted: #7a6a55;  --line: #e2d6bf;\n  --brand: #6b3e1f;  --brand2: #a0672a;  --gold: #c08a2d;  --gold-soft: #f6ead0;  --hl: #ffd869;\n  --bar: #4e2f16;  --bar-ink: #ffffff;  --tool: #efe3c8;  --sel: #f1e6cc;\n}';
    dialog('Mavzular', [el('p', { text: 'Mavzu — ranglarni belgilaydigan CSS fayl. NOM o‘rniga fayl nomini (kichik harflarda) yozing, masalan «mening-mavzum.css» uchun body.theme-user-mening-mavzum.' }),
      el('textarea', { rows: 6, readonly: true, style: 'font-family:Consolas,monospace;font-size:12px' }, [sample]), el('h3', { text: 'Qo‘shilgan mavzular', style: 'font-size:13px' }), box],
      [{ label: 'Mavzu qo‘shish…', run: function () {
        if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return false; }
        hostAsync('ImportTheme', [], '', function (r) {
          if (!r) return;
          if (r.error) { alertBox('Mavzu qo‘shilmadi', r.error); return; }
          setTheme('user-' + r.id); draw(); drawMenus(); toast('Mavzu qo‘shildi: ' + r.name);
        });
        return false;
      } }, { label: 'Yopish', primary: true }]);
  }

  function reciterDialog() {
    var name = el('input', { type: 'text', placeholder: 'Masalan: Qori ismi' });
    var url = el('input', { type: 'text', placeholder: 'https://everyayah.com/data/Papka_nomi/' });
    var box = el('div', { 'class': 'list' });
    function draw() {
      box.innerHTML = '';
      (call('reciters') || []).filter(function (r) { return r.custom; }).forEach(function (r) {
        box.appendChild(el('div', { 'class': 'row' }, [el('div', { 'class': 'grow' }, [r.name, el('small', { text: r.note })]),
          el('button', { 'class': 'btn small light', text: 'O‘chirish', onclick: function () { if (confirm(r.name + ' o‘chirilsinmi?')) { call('removeReciter', r.id); draw(); Q3.drawPlayer(); drawMenus(); } } })]));
      });
      if (!box.children.length) box.appendChild(el('div', { 'class': 'row muted', text: 'Qo‘shilgan qori yo‘q.' }));
    }
    draw();
    dialog('Qori (tilovat) qo‘shish', [el('div', { 'class': 'form' }, [].concat(row('Qori ismi', name),
      row('Audio manzili', url, 'Oyat fayllari turgan papka (001001.mp3 … 114006.mp3), yoki {sura} va {aya} (3 xonali) yoki {file} qatnashgan manzil.'))),
      el('h3', { text: 'Qo‘shilgan qorilar', style: 'font-size:13px' }), box],
      [{ label: 'Qo‘shish', primary: true, run: function () {
        if (!Q3.N) { toast('Faqat dasturning o‘zida ishlaydi'); return false; }
        var r = call('addReciter', name.value, url.value) || {};
        if (r.error) { toast(r.error); return false; }
        call('setReciter', r.id); Q3.drawPlayer(); drawMenus(); toast('Qori qo‘shildi va tanlandi'); name.value = ''; url.value = ''; draw(); return false;
      } }, { label: 'Yopish' }]);
  }

  // offline audio: every verse of a reciter, and every word (for the sarf panel)
  function packsDialog() {
    if (!Q3.N) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
    if (Q3.webHost) {
      alertBox('Oflayn audio', 'Brauzer versiyasida tilovat va so‘zlar audiosi internetdan (EveryAyah.com, audio.qurancdn.com) tinglanadi. To‘liq oflayn audio paketlari Windows dasturida yuklab olinadi.');
      return;
    }
    var box = el('div', { 'class': 'list', style: 'max-height:440px' });
    function mb(n) { return n >= 1024 ? (n / 1024).toFixed(1).replace('.', ',') + ' GB' : Math.round(n) + ' MB'; }
    function draw() {
      box.innerHTML = '';
      var packs = call('packs') || {}, list = (call('reciters') || []).map(function (r) { return [r.id, 'Tilovat: ' + r.name]; }).concat([['words', 'So‘zlarning arabcha audiosi']]);
      list.forEach(function (x) {
        var p = packs[x[0]];
        if (!p) return;
        var pct = p.total ? Math.floor(p.downloaded * 100 / p.total) : 0;
        var status = p.active ? 'Yuklanmoqda: ' + pct + '%' + (p.failed ? ' · ' + p.failed + ' ta xato' : '')
          : p.downloaded >= p.total ? 'Yuklangan' + (p.sizeMb ? ' · ' + mb(p.sizeMb) : '')
          : p.downloaded > 0 ? pct + '% yuklangan' + (p.sizeMb ? ' · jami ≈ ' + mb(p.sizeMb) : '') : 'Yuklanmagan' + (p.sizeMb ? ' · ≈ ' + mb(p.sizeMb) : '');
        var info = el('div', { 'class': 'grow' }, [x[1], el('small', { text: status })]);
        if (p.active || (p.downloaded > 0 && p.downloaded < p.total)) { var pr = el('div', { 'class': 'progress' }, [el('i')]); pr.firstChild.style.width = pct + '%'; info.appendChild(pr); }
        var b = el('button', { 'class': 'btn small' + (p.active || p.downloaded >= p.total ? ' light' : ''),
          text: p.active ? 'To‘xtatish' : p.downloaded >= p.total ? 'O‘chirish' : 'Yuklab olish', onclick: function () {
            if (p.active) call('cancelDownload');
            else if (p.downloaded >= p.total) { if (confirm(x[1] + ' kompyuterdan o‘chirilsinmi?')) call('deletePack', x[0]); }
            else call('download', x[0]);
            setTimeout(draw, 300);
          } });
        box.appendChild(el('div', { 'class': 'row' }, [info, b]));
      });
    }
    draw();
    var d = dialog('Oflayn audio', [el('p', { 'class': 'muted', text: 'Yuklangan fayllar shu kompyuterda saqlanadi va internetsiz ishlaydi. Bir vaqtda bitta paket yuklanadi; to‘xtasa, qayta bosing — qolgan joyidan davom etadi.' }), box],
      [{ label: 'Yopish', primary: true }], true);
    var off = function (e) { if (e.type === 'download' && dialogs.indexOf(d) >= 0) draw(); };
    Q3.listen(off);
  }

  // ---- settings ---------------------------------------------------------------------------------------------------
  var FONTS = [['QuranFont', 'Scheherazade (dastur bilan)'], ['KFGQPC Uthman Taha Naskh', 'KFGQPC Uthman Taha Naskh (o‘rnatilgan bo‘lsa)'],
    ['Amiri', 'Amiri (o‘rnatilgan bo‘lsa)'], ['Traditional Arabic', 'Traditional Arabic'], ['Arabic Typesetting', 'Arabic Typesetting'], ['Segoe UI', 'Segoe UI']];
  var LAYOUTS = [['mixed', 'Aralash (oyat va tarjimasi)'], ['quran', 'Faqat Qur’on'], ['trans', 'Faqat tarjima'], ['side', 'Yonma-yon (alohida ustunlar)']];
  var PAGINGS = [['sura', 'Sura bo‘yicha'], ['count', 'Oyatlar soni bo‘yicha'], ['hizb', 'Hizb choragi bo‘yicha'], ['juz', 'Juz bo‘yicha'], ['ruku', 'Ruku‘lar bo‘yicha'], ['page', 'Mushaf sahifasi bo‘yicha']];
  var NAMES = [['uz', 'O‘zbekcha'], ['tr', 'Transliteratsiya (Tanzil)'], ['ar', 'Arabcha'], ['both', 'O‘zbekcha va arabcha']];
  function settingsDialog(tab) {
    var o = Q3.options(), tabs = el('div', { 'class': 'tabs' }), pages = {}, body = el('div');
    var f = {
      names: select(NAMES, S.names), perPage: el('input', { type: 'number', min: 5, max: 500, value: S.perPage }),
      resume: check(S.resume), tray: check(S.tray), ruku: check(S.ruku),
      theme: select(themes(), S.theme), font: select(FONTS, S.font), ar: el('input', { type: 'number', min: 20, max: 96, value: S.ar }),
      tr: el('input', { type: 'number', min: 11, max: 34, value: S.tr }), layout: select(LAYOUTS, S.layout), block: check(S.quranBlock),
      paging: select(PAGINGS, S.paging), pageSize: el('input', { type: 'number', min: 1, max: 300, value: S.pageSize }), tajweed: check(S.tajweed),
      reciter: select((call('reciters') || []).map(function (r) { return [r.id, r.name]; }), ((call('reciters') || []).filter(function (r) { return r.selected; })[0] || {}).id),
      continuous: check(S.continuous), repeat: select(Q3.REPEATS.map(function (n) { return [n, n === 1 ? 'Takrorsiz' : n + ' marta']; }), o.repeat),
      gap: select(Q3.GAPS.map(function (n) { return [n, n ? n + ' soniya' : 'Oraliqsiz']; }), o.gap),
      bismillah: select([['auto', 'Vaziyatga qarab (har sura boshida)'], ['never', 'O‘qilmasin']], o.bismillah),
      volume: el('input', { type: 'range', min: 0, max: 100, value: Math.round(o.volume * 100) })
    };
    pages.Umumiy = el('div', { 'class': 'form' }, [].concat(row('Sura nomlari', f.names), row('Sahifadagi qidiruv natijalari soni', f.perPage),
      row('Ishga tushganda', el('label', null, [f.resume, ' oxirgi o‘qilgan oyatni ochish'])),
      row('Oyna kichraytirilganda', el('label', null, [f.tray, ' bildirishnomalar sohasiga yashirish']))));
    pages['Ko‘rinish'] = el('div', { 'class': 'form' }, [].concat(row('Mavzu', f.theme), row('Arabcha shrift', f.font), row('Arabcha matn o‘lchami (px)', f.ar),
      row('Tarjima o‘lchami (px)', f.tr), row('Joylashuv', f.layout), row('Qur’on matni', el('label', null, [f.block, ' yaxlit matn (faqat Qur’on joylashuvida)'])),
      row('Sahifalash usuli', f.paging), row('Bir sahifadagi oyatlar', f.pageSize, '«Oyatlar soni bo‘yicha» usulida'), row('Ruku‘ belgisi', el('label', null, [f.ruku, ' ruku‘ tugaydigan oyatda «ع» belgisini ko‘rsatish'])), row('So‘z bosilganda', el('label', null, [f.tajweed, ' Tajvid rejimi (o‘chiq bo‘lsa — Tasrif)']))));
    pages.Audio = el('div', { 'class': 'form' }, [].concat(row('Qori', f.reciter), row('Uzluksiz ijro', el('label', null, [f.continuous, ' keyingi oyatga o‘tish'])),
      row('Takrorlash', f.repeat, 'Oyat qatoridagi ↻ shu oyat uchun ustun turadi'), row('Oraliq', f.gap), row('Bismilloh', f.bismillah), row('Ovoz balandligi', f.volume),
      row('Oflayn audio', el('button', { 'class': 'btn small light', text: 'Paketlarni boshqarish…', onclick: packsDialog }))));
    Object.keys(pages).forEach(function (k) {
      tabs.appendChild(el('button', { text: k, onclick: function () { show(k); } }));
    });
    function show(k) {
      body.innerHTML = ''; body.appendChild(pages[k]);
      Array.prototype.forEach.call(tabs.children, function (b) { b.classList.toggle('on', b.textContent === k); });
    }
    show(tab || 'Umumiy');
    dialog('Sozlamalar', [tabs, body], [{ label: 'Saqlash', primary: true, run: function () {
      var reload = f.ruku.checked !== S.ruku || f.names.value !== S.names || f.paging.value !== S.paging || Number(f.pageSize.value) !== S.pageSize;
      S.ruku = f.ruku.checked; S.names = f.names.value; S.perPage = Math.max(5, Number(f.perPage.value) || 40); S.resume = f.resume.checked; S.tray = f.tray.checked;
      S.theme = f.theme.value; S.font = f.font.value; S.ar = Math.max(20, Math.min(96, Number(f.ar.value) || 40)); S.tr = Math.max(11, Math.min(34, Number(f.tr.value) || 17));
      S.layout = f.layout.value; S.quranBlock = f.block.checked; S.paging = f.paging.value; S.pageSize = Math.max(1, Number(f.pageSize.value) || 10);
      var tj = f.tajweed.checked !== S.tajweed; S.tajweed = f.tajweed.checked; S.continuous = f.continuous.checked;
      if (Q3.host) try { Q3.host.SetTray(S.tray); } catch (e) {}
      call('setOptions', JSON.stringify({ repeat: Number(f.repeat.value), gap: Number(f.gap.value), bismillah: f.bismillah.value, volume: f.volume.value / 100, continuous: S.continuous }));
      if (f.reciter.value && Q3.N) call('setReciter', f.reciter.value);
      Q3.changed(reload);
      if (tj && !reload) { var R = Q3.reader(); if (R) R.setTajweed(S.tajweed); }
      Q3.drawPlayer(); drawMenus();
    } }, { label: 'Bekor qilish' }], true);
  }

  function pageSizeDialog() {
    var n = el('input', { type: 'number', min: 1, max: 300, value: S.pageSize });
    dialog('Oyatlar soni bo‘yicha sahifalash', [el('div', { 'class': 'form' }, row('Bir sahifadagi oyatlar soni', n))],
      [{ label: 'Tasdiqlash', primary: true, run: function () { S.pageSize = Math.max(1, Number(n.value) || 10); S.paging = 'count'; Q3.changed(true); drawMenus(); } }, { label: 'Bekor qilish' }]);
  }
  function gotoDialog() {
    var t = el('input', { type: 'text', placeholder: 'sura:oyat — masalan 2:255 yoki 36' });
    var r = el('input', { type: 'number', min: 1, max: Desk.RUKUS, placeholder: '1–' + Desk.RUKUS });
    var cur = Desk.rukuOf(Q3.base());
    dialog('O‘tish', [el('div', { 'class': 'form' }, [].concat(row('Sura va oyat', t, 'Sura raqami yoki «sura:oyat»'),
      row('Ruku‘ raqami', r, 'Qur’on bo‘ylab 1–' + Desk.RUKUS + ' (hozir: ' + cur + '). Ruku‘ raqami yozilsa, shu ruku‘ ochiladi.')))],
      [{ label: 'O‘tish', primary: true, run: function () {
        if (r.value.trim() !== '') {
          var n = Number(r.value);
          if (!(n >= 1 && n <= Desk.RUKUS) || n !== Math.floor(n)) { toast('Ruku‘ raqami 1 dan ' + Desk.RUKUS + ' gacha'); return false; }
          Q3.rukuGo(n); return;
        }
        var m = t.value.trim().match(/^(\d{1,3})(?:\s*[:.\s]\s*(\d{1,3}))?$/);
        if (!m || m[1] < 1 || m[1] > 114) { toast('Masalan: 2:255'); return false; }
        var s = Number(m[1]), a = Math.min(Desk.count(s), Math.max(1, Number(m[2]) || 1));
        Q3.go(Desk.gid(s, a));
      } }, { label: 'Bekor qilish' }]);
    [t, r].forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.target.closest('.dlg').querySelector('.btn:not(.light)').click(); }); });
    t.focus();
  }

  function legendDialog() {
    var box = el('div', { 'class': 'legend' });
    Object.keys(TAJWEED).forEach(function (c) {
      box.appendChild(el('span', { 'class': 's ar', style: 'color:' + TAJWEED[c][1], text: '●' }));
      box.appendChild(el('span', { text: TAJWEED[c][0] }));
    });
    dialog('Tajvid ranglari', [el('p', { 'class': 'muted', text: 'Tajvid rejimida rangli harfni bossangiz, so‘zning barcha qoidalari va talaffuzi chiqadi.' }), box]);
  }
  // the colours of sarf.css (tj-a … tj-q) and their names
  var TAJWEED = {
    a: ['Hamzatul vasl', '#9a9a9a'], b: ['Lomi shamsiya', '#9a9a9a'], c: ['O‘qilmaydigan harf', '#9a9a9a'], d: ['G‘unna', '#ff7e1e'],
    e: ['Ixfo', '#9400a8'], f: ['Ixfo shafaviy', '#d500b7'], g: ['Idg‘om (g‘unnali)', '#169777'], h: ['Idg‘om (g‘unnasiz)', '#168000'],
    i: ['Idg‘om shafaviy', '#58b800'], j: ['Idg‘om mutajonisayn', '#9a9a9a'], k: ['Idg‘om mutaqoribayn', '#9a9a9a'], l: ['Iqlob', '#169fd9'],
    m: ['Qalqala', '#dd0008'], n: ['Tabiiy mad (2 harakat)', '#3d9df0'], o: ['Joiz mad (2–6 harakat)', '#5b6cff'], p: ['Vojib mad (4–5 harakat)', '#1d2fd8'],
    q: ['Lozim mad (6 harakat)', '#8a1253']
  };

  function aboutDialog() {
    var v = call('version') || '3.0';
    dialog('Dastur haqida', [el('div', { 'class': 'about' }, [
      el('p', null, [el('b', { text: 'Qur’on va Sarf' }), ' · Windows · versiya ' + v]),
      el('p', { text: 'Qur’on matnini o‘qish, tarjimasi bilan solishtirish, so‘zlarning sarf (morfologiya) tahlili, tasrif jadvallari, tajvid ranglari va tilovatni tinglash uchun dastur.' }),
      el('p', null, ['Muallif: ', el('b', { text: 'Xayrullo Komilov' }), '. Mustaqil loyiha: oyna, o‘quvchi, qidiruv, pleyer va sarf paneli shu loyiha uchun yozilgan.']),
      el('p', { text: 'Manbalar: Qur’on matni (Usmoniy) va metama’lumotlar (juz, hizb, sahifa, sajda, nozil tartibi) — Tanzil.net (CC BY 3.0), o‘zgartirilmagan. Tarjima — Muhammad Sodiq Muhammad Yusuf. Sarf tahlili, tasrif va lug‘at ma’lumotlari — loyihaning o‘z bazasi (SARF-MANBALARI.txt). Tilovat — EveryAyah.com, so‘zlar audiosi — Quran.com (QuranCDN). Shrift — Scheherazade (SIL Open Font License).' }),
      el('p', null, ['Maxfiylik: dastur hech qanday shaxsiy ma’lumot yig‘maydi. ', el('a', { href: 'https://xkomilov.github.io/quronvasarf/privacy.html', target: '_blank', rel: 'noopener', text: 'Maxfiylik siyosati' })])])],
      [{ label: 'Qisqa tugmalar', run: function () { setTimeout(keysDialog, 0); } }, { label: 'Yopish', primary: true }]);
  }
  function keysDialog() {
    var box = el('div', { 'class': 'kbd' });
    SHORTCUTS.forEach(function (k) { box.appendChild(el('span', { text: k[1] })); box.appendChild(el('span', { text: k[0] })); });
    dialog('Qisqa tugmalar', [box,
      el('p', { 'class': 'muted', text: 'Alt tugmasi menyu qatorini ochadi; Alt+harf — shu harf bilan boshlangan menyu. Oyat raqamini bosish yoki oyat ustida o‘ng tugma — oyat menyusi.' })], null, true);
  }

  function saveAs() {
    var R = Q3.reader(), r = Q3.range();
    if (!R || !r) return;
    Q3.loadData(function () {
      var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
      var ids = (S.trans || ['uz']), html = ['<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><title>' + esc(Q3.label(r)) + ' — Qur’on va Sarf</title>',
        '<style>body{font-family:Segoe UI,sans-serif;max-width:900px;margin:20px auto;padding:0 16px;color:#12303b}h1{font-size:20px;color:#0f4c81}',
        '.a{border-bottom:1px solid #ddd;padding:10px 0}.q{font-family:"KFGQPC Uthman Taha Naskh",Scheherazade,"Traditional Arabic",serif;font-size:28px;direction:rtl;text-align:right;line-height:2}',
        '.t{font-size:15px;margin-top:4px}.s{text-align:center;font-size:18px;font-weight:600;margin:18px 0 6px}small{color:#777}</style></head><body>',
        '<h1>' + esc(Q3.label(r)) + '</h1>'];
      for (var g = r.from; g < r.to; g++) {
        var p = Desk.ref(g);
        if (p.a === 1) html.push('<div class="s">' + p.s + '. ' + esc(Desk.name(p.s, 'uz')) + ' · ' + esc(QuranData.Sura[p.s][4]) + '</div>');
        html.push('<div class="a"><div class="q">' + esc(Q3.verseText(g)) + ' ﴿' + p.a + '﴾</div>');
        ids.forEach(function (id) { html.push('<div class="t">' + p.a + '. ' + esc(Q3.transText(id, g)) + '</div>'); });
        html.push('</div>');
      }
      html.push('<p><small>Qur’on matni: Tanzil.net (CC BY 3.0). Tarjima: Muhammad Sodiq Muhammad Yusuf. «Qur’on va Sarf» dasturida saqlangan.</small></p></body></html>');
      if (!Q3.host) { toast('Faqat dasturning o‘zida ishlaydi'); return; }
      if (hostCall('SaveText', Q3.label(r).replace(/[\\/:*?"<>|]/g, '') + '.html', html.join('\n'), 'Veb sahifa (*.html)|*.html')) toast('Sahifa saqlandi');
    });
  }
  function print() { try { document.getElementById('page').contentWindow.print(); } catch (e) { toast('Chop etib bo‘lmadi'); } }
  function copyVerse(g, withTrans) {
    Q3.loadData(function () {
      var p = Desk.ref(g), t = Q3.verseText(g) + (withTrans ? '\n' + (S.trans || ['uz']).map(function (id) { return Q3.transText(id, g); }).join('\n') : '') +
        '\n(' + Q3.suraName(p.s) + ' ' + p.s + ':' + p.a + ')';
      call('copy', t); toast('Nusxa olindi');
    });
  }
  function fullScreen() {
    if (Q3.host) { try { Q3.host.FullScreen(); } catch (e) {} return; }
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen();
  }
  function reload() { var R = Q3.reader(); Q3.go(Q3.base(), { reload: true, record: false, focus: R && R.focused() >= 0 ? undefined : false }); }

  // ---- the verse menu (verse number or right click) -----------------------------------------------------
  Q3.ayaItems = function (g) {
    var p = Desk.ref(g);
    return [
      { note: Q3.suraName(p.s) + ' ' + p.s + ':' + p.a },
      { label: 'Shu oyatdan tinglash', key: 'Ctrl+P', run: function () { Q3.playFrom(g); } },
      { label: 'Faqat shu oyatni tinglash', run: function () { call('play', p.s, p.a, false); } },
      { sep: true },
      { label: 'Xatcho‘p qo‘yish…', key: 'Ctrl+D', run: function () { addBookmark(g); } },
      { label: 'Havolalarni ko‘rsatish…', key: 'Ctrl+Shift+F', run: function () { references(g); } },
      { sep: true },
      { label: 'Arabcha matndan nusxa olish', run: function () { copyVerse(g, false); } },
      { label: 'Tarjimasi bilan nusxa olish', run: function () { copyVerse(g, true); } }
    ];
  };

  // ---- the menus -------------------------------------------------------------------------------------------
  function radio(list, get, set) { return list.map(function (x) { return { label: x[1], radio: true, check: function () { return String(get()) === String(x[0]); }, run: function () { set(x[0]); } }; }); }
  function playState() { return call('state') || {}; }
  var SHORTCUTS = [];
  function drawMenus() {
    var reciters = function () { return call('reciters') || []; };
    var menus = [
      { label: 'Fayl', items: [
        { label: 'Sahifani saqlash…', key: 'Ctrl+Shift+S', run: saveAs },
        { label: 'Chop etish…', key: 'Ctrl+Shift+P', run: print },
        { sep: true },
        { label: 'Chiqish', key: 'Ctrl+Q', run: function () { if (Q3.host) Q3.host.Exit(); else window.close(); } }] },
      { label: 'Ko‘rinish', items: function () { return [
        { label: 'Qayta yuklash', key: 'Ctrl+R', run: reload },
        { label: 'Oyna kichraytirilganda yashirish', check: S.tray, run: function () { S.tray = !S.tray; Q3.save(); if (Q3.host) Q3.host.SetTray(S.tray); } },
        { label: 'Tajvid ranglari', items: [
          { label: 'Yoqilgan (Tajvid rejimi)', check: S.tajweed, run: function () { Q3.setTajweed(!S.tajweed); } },
          { label: 'Ranglar jadvali…', run: legendDialog }, { sep: true }].concat(Object.keys(TAJWEED).map(function (c) { return { label: TAJWEED[c][0], swatch: TAJWEED[c][1], disabled: true }; })) },
        { label: 'Tarjima', items: function () {
          return translations().map(function (t) { return { label: t.name, check: (S.trans || []).indexOf(t.id) >= 0, run: function () { toggleTrans(t.id); } }; })
            .concat([{ sep: true }, { label: 'Tarjimalarni tanlash…', key: 'Ctrl+Shift+T', run: translationsDialog }, { label: 'Tarjima qo‘shish…', run: function () { importTranslation(); } }]);
        } },
        { label: 'Sahifalash usuli', items: radio(PAGINGS, function () { return S.paging; }, function (v) { if (v === 'count') pageSizeDialog(); else { S.paging = v; Q3.changed(true); } }) },
        { label: 'Joylashuv', items: radio(LAYOUTS, function () { return S.layout; }, function (v) { S.layout = v; Q3.changed(); }).concat([{ sep: true },
          { label: 'Qur’on matni yaxlit (faqat Qur’on joylashuvida)', check: S.quranBlock, run: function () { S.quranBlock = !S.quranBlock; if (S.quranBlock) S.layout = 'quran'; Q3.changed(); } }]) },
        { label: 'Mavzu', items: function () { return radio(themes(), function () { return S.theme; }, setTheme).concat([{ sep: true }, { label: 'Mavzu qo‘shish…', run: themeDialog }]); } },
        { label: 'Arabcha shrift', items: radio(FONTS, function () { return S.font; }, function (v) { S.font = v; Q3.changed(); }) },
        { label: 'Sura nomlari', items: radio(NAMES, function () { return S.names; }, function (v) { S.names = v; Q3.changed(true); }) },
        { label: 'Matnni kattalashtirish', key: 'Ctrl++', run: function () { Q3.zoom(1); } },
        { label: 'Matnni kichiklashtirish', key: 'Ctrl+−', run: function () { Q3.zoom(-1); } },
        { label: 'Asl o‘lcham', key: 'Ctrl+0', run: function () { Q3.zoom(0); } },
        { label: 'Panel', items: [
          { label: 'Asboblar paneli', check: S.toolbar, run: function () { S.toolbar = !S.toolbar; Q3.changed(); } },
          { label: 'Tafsilotlar paneli', check: S.details, run: function () { S.details = !S.details; Q3.changed(); } },
          { label: 'Qidiruv paneli', key: 'Ctrl+F', check: !document.getElementById('search').hidden, run: function () { Q3.searchToggle(); } },
          { label: 'Tilovat paneli', key: 'F4', check: S.player, run: function () { S.player = !S.player; Q3.changed(); } }] },
        { sep: true },
        { label: 'To‘liq ekran', key: 'F11', run: fullScreen }]; } },
      { label: 'O‘tish', items: [
        { label: 'Tasodifiy oyat', key: 'Ctrl+Shift+R', run: Q3.random },
        { label: 'O‘tish…', key: 'Ctrl+G', run: gotoDialog },
        { sep: true },
        { label: 'Keyingi sura', key: 'Ctrl+Alt+↓', run: function () { Q3.sura(1); } },
        { label: 'Oldingi sura', key: 'Ctrl+Alt+↑', run: function () { Q3.sura(-1); } },
        { label: 'Keyingi oyat', key: 'Alt+→', run: function () { Q3.aya(1); } },
        { label: 'Oldingi oyat', key: 'Alt+←', run: function () { Q3.aya(-1); } },
        { sep: true },
        { label: 'Keyingi sahifa', key: 'Alt+↓', run: function () { Q3.page(1); } },
        { label: 'Oldingi sahifa', key: 'Alt+↑', run: function () { Q3.page(-1); } },
        { sep: true },
        { label: 'Keyingi hizb choragi', key: 'Ctrl+Alt+→', run: function () { Q3.hizb(1); } },
        { label: 'Oldingi hizb choragi', key: 'Ctrl+Alt+←', run: function () { Q3.hizb(-1); } },
        { sep: true },
        { label: 'Keyingi ruku‘', key: 'Ctrl+Shift+→', run: function () { Q3.ruku(1); } },
        { label: 'Oldingi ruku‘', key: 'Ctrl+Shift+←', run: function () { Q3.ruku(-1); } },
        { sep: true },
        { label: 'Keyingi juz', key: 'Ctrl+.', run: function () { Q3.juz(1); } },
        { label: 'Oldingi juz', key: 'Ctrl+,', run: function () { Q3.juz(-1); } },
        { sep: true },
        { label: 'Keyingi sajda oyati', run: function () { Q3.sajda(1); } },
        { label: 'Oldingi sajda oyati', run: function () { Q3.sajda(-1); } },
        { sep: true },
        { label: 'Orqaga', key: 'Backspace', run: function () { Q3.history(-1); } },
        { label: 'Oldinga', key: 'Shift+Backspace', run: function () { Q3.history(1); } }] },
      { label: 'Audio', items: function () { var st = playState(), o = Q3.options(); return [
        { label: st.playing && !st.paused ? 'Pauza' : 'Ijro etish', key: 'Ctrl+P', run: Q3.playPause },
        { label: 'To‘xtatish', key: 'Ctrl+S', disabled: !st.playing, run: function () { call('stop'); } },
        { label: 'Keyingi oyat', key: 'Ctrl+Alt+=', disabled: !st.playing, run: function () { call('skip', 1); } },
        { label: 'Oldingi oyat', key: 'Ctrl+Alt+−', disabled: !st.playing, run: function () { call('skip', -1); } },
        { sep: true },
        { label: 'Uzluksiz ijro', check: S.continuous, run: function () { S.continuous = !S.continuous; Q3.save(); call('setOptions', JSON.stringify({ continuous: S.continuous })); Q3.drawPlayer(); } },
        { label: 'Takrorlash', items: radio(Q3.REPEATS.map(function (n) { return [n, n === 1 ? 'Takrorsiz' : n + ' marta']; }), function () { return o.repeat; }, function (v) { Q3.setOption('repeat', Number(v)); }) },
        { label: 'Oraliq', items: radio(Q3.GAPS.map(function (n) { return [n, n ? n + ' soniya' : 'Oraliqsiz']; }), function () { return o.gap; }, function (v) { Q3.setOption('gap', Number(v)); }) },
        { label: 'Bismilloh', items: radio([['auto', 'Vaziyatga qarab'], ['never', 'O‘qilmasin']], function () { return o.bismillah; }, function (v) { Q3.setOption('bismillah', v); }) },
        { sep: true },
        { label: 'Tilovat paneli', key: 'F4', check: S.player, run: function () { S.player = !S.player; Q3.changed(); } },
        { label: 'Tilovat (qori)', items: function () {
          return reciters().map(function (r) { return { label: r.name + (r.downloaded >= r.total ? ' · oflayn' : ''), radio: true, check: r.selected, run: function () { call('setReciter', r.id); Q3.drawPlayer(); } }; })
            .concat([{ sep: true }, { label: 'Qori qo‘shish…', run: reciterDialog }]);
        } },
        { label: 'Oflayn audio…', run: packsDialog }]; } },
      { label: 'Xatcho‘plar', items: function () {
        var m = marks();
        return [
          { label: 'Xatcho‘plarni boshqarish…', key: 'Ctrl+B', run: manageBookmarks },
          { label: 'Oyatga xatcho‘p qo‘yish…', key: 'Ctrl+D', run: function () { addBookmark(); } },
          { label: 'Havolalarni ko‘rsatish…', key: 'Ctrl+Shift+F', run: function () { references(); } },
          { label: 'Xatcho‘plarni eksport qilish…', run: exportMarks },
          { label: 'Xatcho‘plarni import qilish…', run: function () { importMarks(); } },
          { sep: true }].concat(m.folders.map(function (f) {
          return { label: f.name + ' (' + f.items.length + ')', items: f.items.length ? f.items.map(function (it) { return { label: itemName(it), run: function () { openItem(it); } }; })
            : [{ label: 'Bo‘sh', disabled: true }] };
        }));
      } },
      { label: 'Lug‘at', items: [
        { label: 'Lug‘atni ochish…', key: 'Ctrl+L', run: function () { Q3.lugat(); } },
        { label: 'O‘rganish va takrorlash (kartochka, test)…', key: 'Ctrl+Shift+L', run: function () { Q3.lugatStudy(); } },
        { label: 'Statistika…', run: function () { Q3.lugatStats(); } },
        { sep: true },
        { label: 'O‘qishda so‘zlarni belgilash', items: radio([['off', 'Belgilamaslik'], ['unknown', 'Yodlanmagan so‘zlarni ajratish'], ['known', 'Yodlangan so‘zlarni ajratish']], function () { return S.lugatMark || 'off'; }, function (v) { S.lugatMark = v; Q3.save(); Q3.changed(); }) },
        { label: 'Jarayonni faylga saqlash…', run: function () { Q3.lugatSave(); } },
        { label: 'Jarayonni fayldan yuklash…', run: function () { Q3.lugatLoad(); } },
        { sep: true },
        { label: 'Chop etish…', run: function () { Q3.lugatPrint(); } },
        { label: 'PDF sifatida saqlash…', run: function () { Q3.lugatPdf(); } },
        { label: 'Excel (.xlsx) ga eksport qilish…', run: function () { Q3.lugatXlsx(); } }] },
      { label: 'Vositalar', items: [
        { label: 'Qo‘shish', items: [
          { label: 'Tarjima…', run: function () { importTranslation(); } },
          { label: 'Sarf ZIP paketini qo‘shish…', run: function () { importSarf(); } },
          { label: 'Mavzu…', run: themeDialog },
          { label: 'Tilovat (*.properties)…', run: importRecitationProps },
          { label: 'Tilovat ZIP (*.recit.zip)…', run: importRecitationZip },
          { label: 'Qori (tilovat)…', run: reciterDialog }] },
        { label: 'Sarf tahlili tili…', run: sarfLanguageDialog },
        { label: 'Qidiruv', key: 'Ctrl+F', run: Q3.searchFocus },
        { label: 'Oflayn audio…', run: packsDialog },
        { sep: true },
        { label: 'Sozlamalar…', run: function () { settingsDialog(); } }] },
      { label: 'Dastur haqida', items: [
        { label: 'Qisqa tugmalar…', key: 'F1', run: keysDialog },
        { label: 'Dastur haqida…', run: aboutDialog }] }
    ];
    Q3.setMenus(menus);
    var mn = { F: 0, K: 1, O: 2, A: 3, X: 4, L: 5, V: 6, D: 7 };
    Q3.setMnemonics(mn);
  }
  Q3.drawMenus = drawMenus;

  // ---- shortcuts (as in version 1.0, plus a few new ones) ------------------------------------------------------
  var B = function (combo, label, run) { Q3.bind(combo, run); if (label) SHORTCUTS.push([combo.replace('Up', '↑').replace('Down', '↓').replace('Left', '←').replace('Right', '→'), label]); };
  B('Ctrl+Shift+S', 'Sahifani saqlash', saveAs);
  B('Ctrl+Shift+P', 'Chop etish', print);
  B('Ctrl+Q', 'Chiqish', function () { if (Q3.host) Q3.host.Exit(); });
  B('Ctrl+R', 'Qayta yuklash', reload);
  B('Ctrl+L', 'Lug‘at (so‘zlarni yodlash)', function () { Q3.lugat(); });
  B('Ctrl+Shift+L', 'Lug‘atni takrorlash', function () { Q3.lugatStudy(); });
  B('F5', null, reload);
  B('F11', 'To‘liq ekran', fullScreen);
  B('Ctrl+Shift+R', 'Tasodifiy oyat', Q3.random);
  B('Ctrl+G', 'Oyatga o‘tish', gotoDialog);
  B('Ctrl+Alt+Down', 'Keyingi sura', function () { Q3.sura(1); });
  B('Ctrl+Alt+Up', 'Oldingi sura', function () { Q3.sura(-1); });
  B('Alt+Right', 'Keyingi oyat', function () { Q3.aya(1); });
  B('Alt+Left', 'Oldingi oyat', function () { Q3.aya(-1); });
  B('Alt+Down', 'Keyingi sahifa', function () { Q3.page(1); });
  B('Alt+Up', 'Oldingi sahifa', function () { Q3.page(-1); });
  B('Ctrl+Shift+Right', 'Keyingi ruku‘', function () { Q3.ruku(1); });
  B('Ctrl+Shift+Left', 'Oldingi ruku‘', function () { Q3.ruku(-1); });
  B('Ctrl+Alt+Right', 'Keyingi hizb choragi', function () { Q3.hizb(1); });
  B('Ctrl+Alt+Left', 'Oldingi hizb choragi', function () { Q3.hizb(-1); });
  B('Ctrl+.', 'Keyingi juz', function () { Q3.juz(1); });
  B('Ctrl+,', 'Oldingi juz', function () { Q3.juz(-1); });
  B('Backspace', 'Orqaga', function () { Q3.history(-1); });
  B('Shift+Backspace', 'Oldinga', function () { Q3.history(1); });
  B('Ctrl+P', 'Ijro etish / pauza', Q3.playPause);
  B('Ctrl+S', 'Tilovatni to‘xtatish', function () { call('stop'); });
  B('Ctrl+Alt+=', 'Tilovat: keyingi oyat', function () { call('skip', 1); });
  B('Ctrl+Alt+-', 'Tilovat: oldingi oyat', function () { call('skip', -1); });
  B('F4', 'Tilovat paneli', function () { S.player = !S.player; Q3.changed(); });
  B('Ctrl+B', 'Xatcho‘plarni boshqarish', manageBookmarks);
  B('Ctrl+D', 'Oyatga xatcho‘p qo‘yish', function () { addBookmark(); });
  B('Ctrl+Shift+F', 'Havolalarni ko‘rsatish', function () { references(); });
  B('Ctrl+Shift+T', 'Tarjimalarni tanlash', translationsDialog);
  B('Ctrl+F', 'Qidiruv', Q3.searchFocus);
  B('F3', 'Keyingi natija', function () { Q3.searchStep(1); });
  B('Shift+F3', 'Oldingi natija', function () { Q3.searchStep(-1); });
  B('Ctrl+=', 'Matnni kattalashtirish', function () { Q3.zoom(1); });
  B('Ctrl+Shift+=', null, function () { Q3.zoom(1); });
  B('Ctrl++', null, function () { Q3.zoom(1); });
  B('Ctrl+-', 'Matnni kichiklashtirish', function () { Q3.zoom(-1); });
  B('Ctrl+0', 'Asl o‘lcham', function () { Q3.zoom(0); });
  B('F1', 'Qisqa tugmalar', function () { keysDialog(); });

  drawMenus();
})();
