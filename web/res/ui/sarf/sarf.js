(function () {
  var all={}, pending={}, lang, families={}, tables={}, nounLinks={}, selected=null, panel, content, title, closer;
  var base='res/ui/sarf/';
  var tajweed={}, tajweedPending={}, tajweedOn=false, painted=[];
  function get(obj,k){return obj&&Object.prototype.hasOwnProperty.call(obj,k)?obj[k]:null;}
  function arrayIndex(values,value){
    for(var i=0;i<values.length;i++)if(values[i]===value)return i;
    return -1;
  }
  function literal(s){return get(lang&&lang.strings,s)||s;}
  function tag(k){return get(lang&&lang.ui,'tag.'+k)||text(k);}
  function text(k){return get(lang&&lang.ui,k)||k;}
  function node(tag,s,cls){var e=document.createElement(tag); if(cls)e.className=cls;
    if(s!==undefined&&s!==null)e.appendChild(document.createTextNode(s)); return e;}
  function on(el,event,fn){if(el.addEventListener)el.addEventListener(event,fn,false);else el.attachEvent('on'+event,fn);}
  function norm(s){return s.replace(/[ٱأإآ]/g,'ا').replace(/ى/g,'ي').replace(/[^\u0621-\u063a\u0641-\u064a]/g,'');}
  function script(path,fail){
    var e=node('script');e.type='text/javascript'; e.charset='utf-8'; e.src=base+path;
    if(fail)e.onerror=fail;
    document.getElementsByTagName('head')[0].appendChild(e);
  }
  window.sarfRead=function(data){
    all[data[0]]=data[1];
    var callbacks=pending[data[0]]||[];
    delete pending[data[0]];
    for(var i=0;i<callbacks.length;i++)callbacks[i](data[1]);
  };
  window.sarfFamilies=function(data){families=data;};
  window.sarfNouns=function(data){nounLinks=data;};
  window.sarfTables=function(data){tables=data;};
  window.sarfAppendTables=function(data){
    for(var key in data)if(Object.prototype.hasOwnProperty.call(data,key))tables[key]=data[key];
  };
  window.sarfSetLanguage=function(data){lang=data;};
  window.sarfAppendLanguage=function(data){
    for(var section in data)for(var key in data[section])
      if(Object.prototype.hasOwnProperty.call(data[section],key))lang[section][key]=data[section][key];
  };
  function load(s,fn){
    if(all[s]){fn(all[s]);return;}
    if(pending[s]){pending[s].push(fn);return;}
    pending[s]=[fn];script('read/'+s+'.js',function(){
      delete pending[s];
      if(content)content.appendChild(node('p',text('loadError')));
    });
  }
  function attached(e){while(e){if(e===document.body)return true;e=e.parentNode;}return false;}
  function bind(anchor,data,s,a){
    if(!attached(anchor)||anchor.getAttribute('data-sarf-bound'))return;
    var runs=[], keys=[], i;
    function collect(e){
      for(var c=e.firstChild;c;c=c.nextSibling){
        if(c.nodeType===3){
          var str=c.nodeValue, re=/\S+/g, m, hits=[];
          while((m=re.exec(str))!==null){
            var k=norm(m[0]);
            if(k){keys.push(k);hits.push([m.index,m[0],keys.length-1]);}
          }
          if(hits.length)runs.push([c,hits]);
        }else if(c.nodeType===1)collect(c);
      }
    }
    collect(anchor);
    var signature=keys.join(' '), options=data[1], positions;
    for(i=0;i<options.length;i++)if(options[i][0]===signature){positions=options[i][1];break;}
    if(!positions)return;
    anchor.setAttribute('data-sarf-bound','1');
    for(i=0;i<runs.length;i++){
      var old=runs[i][0], hits=runs[i][1], end=0, fragment=document.createDocumentFragment();
      for(var j=0;j<hits.length;j++){
        var m=hits[j], value=m[1], position=positions[m[2]];
        fragment.appendChild(document.createTextNode(old.nodeValue.substring(end,m[0])));
        var piece=position?word(value,anchor,s,a,position):node('span',value);
        piece.setAttribute('data-tj',String(m[2]));piece.setAttribute('data-tj-text',value);
        fragment.appendChild(piece);
        end=m[0]+value.length;
      }
      fragment.appendChild(document.createTextNode(old.nodeValue.substring(end)));
      old.parentNode.replaceChild(fragment,old);
    }
  }
  function word(value,anchor,s,a,pos){
    var e=node('span',value,'sarf-word');e.tabIndex=0;e.setAttribute('role','button');e.title=text('panel');
    function activate(event){
      event=event||window.event;if(event&&event.stopPropagation)event.stopPropagation();
      if(selected)selected.className='sarf-word';
      selected=e;e.className='sarf-word sarf-selected';
      try{render(anchor,s,a,pos,value);}catch(err){window.alert(text('loadError'));}
    }
    on(e,'click',activate);
    on(e,'keydown',function(event){event=event||window.event; if(event.keyCode===13||event.keyCode===32){
      if(event.preventDefault)event.preventDefault();event.returnValue=false;activate(event);
    }});
    return e;
  }
  function arabic(value,style){
    var e=node('span',value,'sarf-ar');e.dir='rtl';e.lang='ar';
    if(style){e.style.fontFamily=style.fontFamily;e.style.fontSize=style.fontSize;e.style.fontStyle=style.fontStyle;
      e.style.fontWeight=style.fontWeight;e.style.lineHeight=style.lineHeight;e.style.color=style.color;}
    return e;
  }
  function styleOf(e){return e.currentStyle||window.getComputedStyle&&window.getComputedStyle(e,null);}
  function leaf(parent,label,value){if(value){var p=node('div',null,'sarf-line');p.appendChild(node('strong',label+' · '));
    if(typeof value==='string')p.appendChild(document.createTextNode(value));else p.appendChild(value);
    parent.appendChild(p);}}
  function label(parent,s){parent.appendChild(node('h3',s));}
  function gloss(root,lemma,pos,bob){
    if(lang&&lang.id==='uz.sarf'){
      var rows=get(families,root)||[];
      for(var i=0;i<rows.length;i++){
        var r=rows[i];
        if(r[0]===lemma&&r[1]===pos&&r[2]===(bob||'')&&r[5])return r[5];
      }
    }
    return get(get(lang&&lang.lemmas,root),lemma);
  }
  function group(parent,name,render){
    var b=node('button',name,'sarf-group'), box=node('div',null,'sarf-body');box.style.display='none';
    b.setAttribute('aria-expanded','false');
    on(b,'click',function(){var open=box.style.display==='none';box.style.display=open?'block':'none';
      b.setAttribute('aria-expanded',open?'true':'false');if(open&&!box.firstChild)render(box);});
    parent.appendChild(b);parent.appendChild(box);
  }
  function headingCell(row,label,scope,span){
    var cell=node('th',label);
    if(scope)cell.scope=scope;
    if(span)cell.colSpan=span;
    row.appendChild(cell);
    return cell;
  }
  function formCell(row,form,style){
    var cell=node('td');
    if(form){
      cell.appendChild(arabic(form[0],style));
      cell.appendChild(node('div',literal(form[1])||text('missing')));
    }
    row.appendChild(cell);
    return cell;
  }
  var personCodes=['3MS','3MD','3MP','3FS','3FD','3FP','2MS','2MD','2MP','2FS','2FD','2FP','1S','1P'];
  var schemeColumns={1:'past',2:'present',6:'lam',7:'lamma',8:'ma',9:'la',10:'lan',11:'thirdCommand',12:'prohibit',13:'command',14:'prohibit'};
  // Ism fo'il va ism maf'ulning solim tuslanishi: muzakkar va muannas; birlik, ikkilik, ko'plik.
  // Solim ko'plik olmaydigan sifatlar (أَعْمَى، أَصَمُّ، غَضْبَانُ) va birikmalar uchun null qaytadi.
  function declineNominal(word){
    var w=word.replace(/[\u06d6-\u06ed\u0640]/g,'').replace(/([\u064b-\u0650\u0652])\u0651/g,'\u0651$1')
      .replace(/^([\u0621-\u064a])\u0651/,'$1');
    if(/[\u0627\u0670]\u062a\u064c?$/.test(w)&&w.replace(/[\u064b-\u0652\u0670]/g,'').length>4)return null;
    // Birikma, "al" artiklli, muannas, ko'plik va siniq ko'plik shakllari qayta tuslanmaydi.
    if(/\s|^[\u0627\u0671]\u0644|\u0629[\u064b-\u064d]?$|\u064f$|^[\u0621-\u064a]\u064e\u0648\u064e\u0627/.test(w))return null;
    var maqsur=w.match(/^(.*)(?:\u064b[\u0649\u0627]|[\u0649\u0627]\u064b)$/), stem, join;
    if(maqsur){
      stem=maqsur[1];
      return [w,stem+'\u064e\u064a\u064e\u0627\u0646\u0650',stem+'\u064e\u0648\u0652\u0646\u064e',
        stem+'\u064e\u0627\u0629\u064c',stem+'\u064e\u0627\u062a\u064e\u0627\u0646\u0650',stem+'\u064e\u064a\u064e\u0627\u062a\u064c'];
    }
    if(/[\u0649\u0627]$/.test(w))return null;
    if(/\u064d$/.test(w)){
      stem=w.slice(0,-1);
      join=stem.replace(/\u0621$/,'\u0626')+'\u0650\u064a';
      return [w,join+'\u064e\u0627\u0646\u0650',stem+'\u064f\u0648\u0646\u064e',
        join+'\u064e\u0629\u064c',join+'\u064e\u062a\u064e\u0627\u0646\u0650',join+'\u064e\u0627\u062a\u064c'];
    }
    stem=w.replace(/\u064c$/,'');
    if(/[\u064b-\u0650\u0652]$/.test(stem))return null;
    var singular=stem+'\u064c', feminine=stem+'\u064e\u0629\u064c', feminineDual=stem+'\u064e\u062a\u064e\u0627\u0646\u0650';
    if(/\u0623$/.test(stem)){
      join=stem.slice(0,-1);
      return [singular,join+'\u0622\u0646\u0650',join+'\u0624\u064f\u0648\u0646\u064e',feminine,feminineDual,join+'\u0622\u062a\u064c'];
    }
    join=stem.replace(/(\u064a\u0652?)\u0621$/,'$1\u0626');
    return [singular,join+'\u064e\u0627\u0646\u0650',join+'\u064f\u0648\u0646\u064e',
      join+'\u064e\u0629\u064c',join+'\u064e\u062a\u064e\u0627\u0646\u0650',join+'\u064e\u0627\u062a\u064c'];
  }
  // Qur'ondagi shakl ko'plik, muannas yoki izofadagi so'z bo'lsa, tuslash uchun birlik asosi.
  var nominalSingulars={
    'مُنفِقِينَ':'مُنْفِقٌ','مُفْسِدُونَ':'مُفْسِدٌ','مُبَشِّرِينَ':'مُبَشِّرٌ','رَّٰكِعِينَ':'رَاكِعٌ','قَابِلِ':'قَابِلٌ',
    'مُطَلَّقَةٌ':'مُطَلَّقٌ','لَّٰعِنُونَ':'لَاعِنٌ','مَنْكُوحَةٌ':'مَنْكُوحٌ','مُطَهِّرُ':'مُطَهِّرٌ','مُّطَهَّرَةٌ':'مُطَهَّرٌ',
    'مُطَهَّرُونَ':'مُطَهَّرٌ','مُنقَلِبُونَ':'مُنْقَلِبٌ','صَٰدِقِينَ':'صَادِقٌ','مُسْتَغْفِرِينَ':'مُسْتَغْفِرٌ',
    'مُتَطَهِّرِينَ':'مُتَطَهِّرٌ','مُطَّهِّرِينَ':'مُطَّهِّرٌ','مَّقْبُوضَةٌ':'مَقْبُوضٌ','خَافِيَةٌ':'خَافٍ','مُصَوِّرُ':'مُصَوِّرٌ',
    'مُّغْنُونَ':'مُغْنٍ','نَّٰزِعَٰتِ':'نَازِعٌ','مَّوْضُوعَةٌ':'مَوْضُوعٌ','مُصَلِّينَ':'مُصَلٍّ','قَٰنِتُونَ':'قَانِتٌ',
    'مُؤَلَّفَةِ':'مُؤَلَّفٌ','مُّصْبِحِينَ':'مُصْبِحٌ','مُبَوَّأَ':'مُبَوَّأٌ','مُتَوَكِّلِينَ':'مُتَوَكِّلٌ','مُمِدُّ':'مُمِدٌّ',
    'غَوَاشٍ':'غَاشٍ','مَغْشِىِّ':'مَغْشِيٌّ','مَغْلُولَةٌ':'مَغْلُولٌ','مُنَٰفِقِينَ':'مُنَافِقٌ',
    'مُّسْتَبْشِرَةٌ':'مُسْتَبْشِرٌ','فَآئِزُونَ':'فَائِزٌ','حَٰمِدُونَ':'حَامِدٌ','مُخْزِى':'مُخْزٍ'
  };
  // Solim ko'plik olmaydigan sifatlar.
  var irregularNominals={
    'أَعْمَى':['أَعْمَى','أَعْمَيَانِ','عُمْيٌ','عَمْيَاءُ','عَمْيَاوَانِ','عُمْيٌ'],
    'أَصَمُّ':['أَصَمُّ','أَصَمَّانِ','صُمٌّ','صَمَّاءُ','صَمَّاوَانِ','صُمٌّ'],
    'غَضْبَانُ':['غَضْبَانُ','غَضْبَانَانِ','غِضَابٌ','غَضْبَى','غَضْبَيَانِ','غِضَابٌ'],
    'ظَمْآنُ':['ظَمْآنُ','ظَمْآنَانِ','ظِمَاءٌ','ظَمْأَى','ظَمْأَيَانِ','ظِمَاءٌ']
  };
  // Predlogli ism maf'ulda so'z o'zgarmaydi, uchinchi shaxs olmoshi jins va songa ko'ra o'zgaradi.
  var prepositionPronouns={
    'له':'لَهُ لَهُمَا لَهُمْ لَهَا لَهُمَا لَهُنَّ',
    'به':'بِهِ بِهِمَا بِهِمْ بِهَا بِهِمَا بِهِنَّ',
    'فيه':'فِيهِ فِيهِمَا فِيهِمْ فِيهَا فِيهِمَا فِيهِنَّ',
    'اليه':'إِلَيْهِ إِلَيْهِمَا إِلَيْهِمْ إِلَيْهَا إِلَيْهِمَا إِلَيْهِنَّ',
    'عليه':'عَلَيْهِ عَلَيْهِمَا عَلَيْهِمْ عَلَيْهَا عَلَيْهِمَا عَلَيْهِنَّ',
    'عنه':'عَنْهُ عَنْهُمَا عَنْهُمْ عَنْهَا عَنْهُمَا عَنْهُنَّ',
    'منه':'مِنْهُ مِنْهُمَا مِنْهُمْ مِنْهَا مِنْهُمَا مِنْهُنَّ'
  };
  // Harakat va shadda yozilish tartibi har xil bo'lishi mumkin.
  function getByWord(map,word){
    function ordered(s){return s.replace(/\u0627\u0653/g,'\u0622').replace(/([\u064b-\u0650\u0652])\u0651/g,'\u0651$1');}
    var wanted=ordered(word);
    for(var key in map)if(map.hasOwnProperty(key)&&ordered(key)===wanted)return map[key];
    return null;
  }
  // Faqat g'oib (3-shaxs) ustunlari uchun olti shakl.
  function personForms(word){
    var phrase=word.match(/^(\S+) (\S+)$/), result=[], j;
    if(phrase){
      var list=get(prepositionPronouns,norm(phrase[2]));
      if(!list)return null;
      var pronouns=list.split(' ');
      for(j=0;j<pronouns.length;j++)result.push([phrase[1]+' '+pronouns[j]]);
      return result;
    }
    var forms=getByWord(irregularNominals,word)||declineNominal(getByWord(nominalSingulars,word)||word);
    if(!forms)return null;
    for(j=0;j<6;j++)result.push([forms[j]]);
    return result;
  }
  function declinedExamples(examples){
    var result=[], seen={};
    for(var i=0;i<examples.length;i++){
      var columns=personForms(examples[i][0]);
      if(!columns||get(seen,nominalKey(columns[0][0])))continue;
      seen[nominalKey(columns[0][0])]=true;
      result.push(columns);
    }
    return result;
  }
  // Participles are listed for the third person only; the other columns stay empty.
  function declinedRow(row,declined,count,style){
    for(var j=0;j<6;j++){
      var cell=row.appendChild(node('td'));
      for(var k=0;k<declined.length;k++)for(var n=0;n<declined[k][j].length;n++){
        var line=node('div');
        line.appendChild(arabic(declined[k][j][n],style));
        cell.appendChild(line);
      }
    }
    row.appendChild(node('td')).colSpan=count-6;
  }
  function schemeApplies(number,person,passive){
    if((number===11||number===12)&&person>=6&&(person<12||!passive))return false;
    if((number===13||number===14)&&(person<6||(person>=12&&!passive)))return false;
    return true;
  }
  function schemeForm(entry,number,person,passive){
    if(!schemeApplies(number,person,passive))return null;
    var id=number===13&&passive?'thirdCommand':schemeColumns[number];
    var column=arrayIndex(entry.columnIds,id), rows=passive?entry.passive:entry.active;
    return rows&&column>=0?rows[person][column+2]:null;
  }
  function showFormStatus(cell,key){
    cell.appendChild(node('span',text(key),'sarf-form-status'));
  }
  function nominalBand(segment){
    var flags='|'+segment[2]+'|';
    if(flags.indexOf('|VN|')>=0)return 3;
    if(flags.indexOf('|PCPL|')>=0)return flags.indexOf('|PASS|')>=0?5:4;
    return 0;
  }
  function a2NominalBand(band){return band>=3&&band<=5||band>=15&&band<=22;}
  function nominalKey(word){
    return word.replace(/[\u06d6-\u06ed\u0653\u0640]/g,'').replace(/\u0670/g,'ا')
      .replace(/^([\u0621-\u064a])ّ/,'$1').replace(/[ًٌٍَُِْ]ا?$/,'');
  }
  // Transitive verbs whose passive meaning is not recorded must not be called lazim (intransitive).
  var transitiveNoPassive={'erishmoq':1,'haj qilmoq':1,'umra qilmoq':1,'kechirmoq':1,'xos qilmoq':1,
    'keltirmoq, taqdim etmoq':1,'qaramoq':1,'ahd qilmoq':1,'asramoq':1,'qistab so‘ramoq':1,'qirib tashlamoq':1,
    'oziq olmoq':1,'saqlanmoq':1,'mahkam tutmoq':1,'tark etmoq':1,'kamaytirmoq':1,'fol ochib ulush so‘ramoq':1,
    'mahkam tutinmoq':1,'ehson qilmoq':1,'chegaradan oshmoq':1,'muvofiq kelmoq':1,'(dushmanni) xursand qilmoq':1,
    'olovda kuymoq':1,'rost aytmoq':1,'qo‘l urmoq':1};
  function isLazim(entry){return !entry.passive&&!get(transitiveNoPassive,entry.meaning);}
  function nominalExamples(entry,form){
    var alternatives=form[5]||[], examples=form[2]?[[form[2],form[4]]].concat(alternatives):alternatives;
    examples=examples.concat(get(entry.review24,form[0])||[]);
    // The same form may come from the scheme and from the corpus review: show it once, keeping the sourced copy.
    var unique=[], at;
    for(var k=0;k<examples.length;k++){
      at=-1;
      for(var m=0;m<unique.length;m++)if(unique[m][0]===examples[k][0]){at=m;break;}
      if(at<0)unique.push(examples[k]);
      else if(!unique[at][2]&&examples[k][2])unique[at]=examples[k];
    }
    return unique;
  }
  // nouns.js maps "root|lemma" to the verb table of a verbal noun (masdar), or to '' for an ism jomid,
  // from which no other noun is formed. Participles and other derived nouns are not listed.
  function nounType(stem){
    if(!stem)return null;
    if(/^(DEM|REL|PRON)$/.test(stem[1]))return {jomid:true};
    if(!/^(N|ADJ|PN|T|LOC|IMPN)$/.test(stem[1])||/\|PCPL(\||$)/.test(stem[2]))return null;
    var name=stem[6]+'|'+(stem[4]||stem[0]);
    if(!Object.prototype.hasOwnProperty.call(nounLinks,name))return null;
    var key=nounLinks[name];
    if(!key)return {jomid:true};
    return get(tables,key)?{key:key}:null;
  }
  function selectNoun(stem,word,meaning){
    if(!stem||!/^(N|ADJ|PN|DEM|REL|PRON|T|LOC|IMPN)$/.test(stem[1]))return null;
    var type=nounType(stem);
    if(type&&type.jomid)return null;
    if(type){
      var table=get(tables,type.key), number=table.bobNumber||'';
      return {word:word,meaning:meaning,stem:stem,band:3,masdar:true,entry:table,
        verb:[table.title,'V','',stem[6],type.key.split('|')[1],/^[IVX]+$/.test(number)?number:'I',stem[6]]};
    }
    var root=stem[6], family=get(families,root)||[], band=nominalBand(stem), matches=[], candidates=[];
    var key=nominalKey(stem[4]||stem[0]);
    for(var i=0;root&&i<family.length;i++){
      var related=family[i], entry=related[1]==='V'&&get(tables,root+'|'+related[0]);
      if(!entry||stem[5]&&related[2]!==stem[5])continue;
      var candidate={entry:entry,verb:[entry.title,'V','',root,related[0],related[2],root]};
      candidates.push(candidate);
      for(var j=0;j<entry.amsila.length;j++){
        var form=entry.amsila[j];
        if(!a2NominalBand(form[0])||band&&band!==form[0])continue;
        var examples=nominalExamples(entry,form);
        for(var k=0;k<examples.length;k++)if(nominalKey(examples[k][0])===key){
          matches.push({candidate:candidate,band:form[0]});break;
        }
      }
    }
    var chosen=matches.length===1?matches[0].candidate:band&&stem[5]&&candidates.length===1?candidates[0]:null;
    return {word:word,meaning:meaning,stem:stem,band:matches.length===1?matches[0].band:band,
      entry:chosen&&chosen.entry,verb:chosen&&chosen.verb};
  }
  function rootBobSelection(root){
    var study=get(bobStudies,root), family=get(families,root)||[], lexicalRows=get(lexiconBobRows,root)||[];
    var rows=study?study.rows.slice():[], seen={}, attestedBobs={}, i;
    for(i=0;i<rows.length;i++)attestedBobs[rows[i][0]]=true;
    for(i=0;!study&&i<family.length;i++){
      var entry=family[i][1]==='V'&&get(tables,root+'|'+family[i][0]);
      if(!entry)continue;
      var row=corpusBobRow(entry,family[i][2]), signature=row.slice(0,6).join('|');
      if(get(seen,signature))continue;
      seen[signature]=true;
      attestedBobs[row[0]]=true;
      rows.push(row);
    }
    var dictionaryRoot=dictionarySpelling(root);
    appendLexicalBobRows(rows,attestedBobs,lexicalRows,dictionaryRoot);
    return completeBobRows({rows:rows,sources:study?study.sources:'corpusBobSources',
      dictionaryRoot:lexicalRows.length?dictionaryRoot:null},-1,root.length===4);
  }
  function selectNounBob(noun){
    var stem=noun.stem, selection=noun.verb?findBobSelection(noun.verb,noun.entry):null;
    if(!selection){
      selection=rootBobSelection(stem[6]);
      // Highlight the noun's own bob; for form I only when the root records a single such verb.
      var bob=stem[5]||'', matches=[];
      for(var i=0;bob&&i<selection.study.rows.length;i++){
        var row=selection.study.rows[i];
        if(row[0].split(' ')[0]===bob&&(bob!=='I'||row[3]||row[4]))matches.push(i);
      }
      if(matches.length&&(bob!=='I'||matches.length===1))selection.index=matches[0];
    }
    if(noun.masdar){
      // Highlight the verb of the verbal noun itself, not merely the first verb of its bob.
      var own=corpusBobRow(noun.entry,noun.verb[5]), rows=selection.study.rows;
      for(var k=0;own[3]&&k<rows.length;k++)
        if(rows[k][3]&&nominalKey(rows[k][3])===nominalKey(own[3])&&
           nominalKey(rows[k][4]||'')===nominalKey(own[4]||'')){selection.index=k;break;}
    }
    selection.noun=noun;
    return selection;
  }
  function nominalTemplate(){
    var sample=get(tables,'نصر|نَصَرَ'), rows=[];
    if(!sample)return null;
    for(var i=0;i<sample.amsila.length;i++)rows.push([sample.amsila[i][0],sample.amsila[i][1]]);
    return {active:sample.active,amsila:rows};
  }
  function selectedNounCell(cell,noun,style){
    var selected=node('div',null,'sarf-current-form');
    selected.style.backgroundColor='#ffd869';
    selected.appendChild(arabic(noun.word,style));
    if(noun.meaning)selected.appendChild(document.createTextNode(' · '+noun.meaning));
    cell.appendChild(selected);
  }
  function schemeTable(box,entry,selection,style){
    var noun=selection.noun, full=noun&&noun.masdar;
    // A verbal noun shows the whole paradigm of its verb; other nouns only the nominal bands.
    var nominalOnly=noun&&!full;
    var t=node('table',null,'sarf-paired-table sarf-a2-table');
    t.dir='ltr';
    var top=t.appendChild(node('thead')).insertRow(-1);
    headingCell(top,text('category'),'col');
    var person=arrayIndex(personCodes,selection.person);
    for(var j=0;j<entry.active.length;j++){
      var subject=headingCell(top,null,'col');
      subject.appendChild(arabic(entry.active[j][0],style));
      subject.appendChild(node('div',literal(entry.active[j][1])));
      if(j===person)subject.className='sarf-current-form';
    }
    var body=t.appendChild(node('tbody'));
    var rows=entry.amsila||[];
    for(var i=0;i<rows.length;i++){
      var form=rows[i], number=form[0], name=number+' · '+literal(form[1]), column=get(schemeColumns,number);
      var row=body.insertRow(-1);
      if(!column){
        var nominalHeading=headingCell(row,name,'row');
        var cell=row.appendChild(node('td',null,'sarf-a2-nominal'));
        cell.colSpan=entry.active.length;
        if(nominalOnly&&!a2NominalBand(number))continue;
        if(noun&&number===noun.band)selectedNounCell(cell,noun,style);
        if(noun&&!noun.entry)continue;
        var examples=nominalExamples(entry,form);
        for(j=0;j<examples.length;j++){
          var example=node('div');
          example.appendChild(arabic(examples[j][0],style));
          if(examples[j][1])example.appendChild(document.createTextNode(' · '+literal(examples[j][1])));
          if(examples[j][2]){
            var evidence=node('a',' · '+text('formAttested'),'sarf-form-status');
            evidence.href=examples[j][2];
            evidence.title=examples[j][2];
            example.appendChild(evidence);
          }
          cell.appendChild(example);
        }
        if(!examples.length){
          var rule=get(entry.review24Rules,number);
          if(rule){
            cell.appendChild(node('span',literal(rule[0])));
            var grammarSource=node('a',' · '+text('grammarRuleSource'),'sarf-form-status');
            grammarSource.href=rule[1];
            cell.appendChild(grammarSource);
          }else showFormStatus(cell,entry.review24&&number<=5?'formAbsentInCorpus':'formNeedsReview');
        }
        var declined=number===4||number===5?declinedExamples(examples):[];
        if(declined.length){
          nominalHeading.rowSpan=2;
          declinedRow(body.insertRow(-1),declined,entry.active.length,style);
        }
        continue;
      }
      for(var voice=0;voice<2;voice++){
        if(voice)row=body.insertRow(-1);
        var caption=headingCell(row,name,'row');
        caption.appendChild(node('div',text(voice?'passive':'active')));
        for(j=0;j<entry.active.length;j++){
          var value=nominalOnly?null:schemeForm(entry,number,j,!!voice);
          var result=formCell(row,value,style);
          if(!nominalOnly&&!value)showFormStatus(result,!schemeApplies(number,j,!!voice)?'formNotApplicable':
            voice&&!entry.passive?(isLazim(entry)&&get(lang.ui,'formIntransitive')?'formIntransitive':'formPassiveUnverified'):'formNotRecorded');
          if(value&&j===person&&number===selection.number&&!!voice===selection.passive)
            result.className='sarf-current-form';
        }
      }
    }
    box.appendChild(t);
    box.appendChild(node('p',text('schemeSource')));
  }
  function showBob(box,entry,style){
    if(!entry.bobNumber){leaf(box,text('bob'),literal(entry.bob));return;}
    var line=node('div',null,'sarf-line');
    var title=text('numberedBob').replace('{number}',entry.bobNumber);
    line.appendChild(node('strong',title));
    if(entry.bob)line.appendChild(document.createTextNode(' · '+literal(entry.bob)));
    function appendPattern(label,value){
      if(!value)return;
      var part=node('span');
      part.style.whiteSpace='nowrap';
      part.appendChild(document.createTextNode(' · '+text(label)+' '));
      part.appendChild(arabic(value,style));
      line.appendChild(part);
    }
    appendPattern('pastPattern',entry.bobPast);
    appendPattern('presentPattern',entry.bobPresent);
    box.appendChild(line);
  }
  function tasrif(box,entries,selection,style){
    var noun=selection.noun;
    if(noun){
      var model=noun.entry||nominalTemplate();
      if(!model)return;
      selectedNounCell(box,noun,style);
      if(noun.entry){
        leaf(box,text('nounParentVerb'),arabic(noun.entry.title,style));
        showBob(box,noun.entry,style);
      }
      if(!noun.band)box.appendChild(node('p',text('nounBandUnknown')));
      schemeTable(box,model,selection,style);
      return;
    }
    if(!entries.length){
      return;
    }
    for(var i=0;i<entries.length;i++){
      var entry=entries[i], heading=node('h3');
      heading.appendChild(arabic(entry.title,style));
      if(entry.meaning)heading.appendChild(document.createTextNode(' · '+literal(entry.meaning)));
      box.appendChild(heading);
      showBob(box,entry,style);
      if(entry.formNote)box.appendChild(node('p',literal(entry.formNote)));
      if(entry.passiveNote)box.appendChild(node('p',literal(entry.passiveNote)));
      else if(!entry.passive)box.appendChild(node('p',text(isLazim(entry)&&get(lang.ui,'intransitiveNote')?'intransitiveNote':'passiveUnavailable')));
      schemeTable(box,entry,selection,style);
    }
  }
  // Forms are attested in Lison al-arab. The notes describe the patterns in Shazo al-arf.
  var spendingBobRows=[
    ['I · 1-bob','فَعَلَ','يَفْعُلُ','نَفَقَ','يَنْفُقُ','xaridorgir bo‘lmoq','Sulosiy mujarradning birinchi qolipi. Asosiy ma’no lug‘atdan olinadi.'],
    ['I · 4-bob','فَعِلَ','يَفْعَلُ','نَفِقَ','يَنْفَقُ','tugamoq','Sulosiy mujarradning to‘rtinchi qolipi. Harakatlar o‘zgarganda shu o‘zakning boshqa lug‘aviy ma’nosi kelishi mumkin.'],
    ['II','فَعَّلَ','يُفَعِّلُ','نَفَّقَ','يُنَفِّقُ','tovarni o‘tkazmoq','Asosiy ishni kuchaytirishi yoki takroriy qilib ko‘rsatishi mumkin. Masalan, طَافَ — «aylandi», طَوَّفَ — «ko‘p aylandi». Ayrim fe’llarda ishni yuzaga keltirish ma’nosini ham beradi.'],
    ['III','فَاعَلَ','يُفَاعِلُ','نَافَقَ','يُنَافِقُ','munofiqlik qilmoq','Asosiy ishga boshqa ishtirokchini qo‘shishi mumkin. Masalan, مَشَى — «yurdi», مَاشَى — «birov bilan birga yurdi».'],
    ['IV','أَفْعَلَ','يُفْعِلُ','أَنْفَقَ','يُنْفِقُ','sarflamoq, ehson qilmoq','Ko‘pincha asosiy ishni birovga qildirish yoki uni yuzaga keltirish tusini beradi. Masalan, ذَهَبَ — «ketdi», أَذْهَبَ — «ketkazdi».'],
    ['V','تَفَعَّلَ','يَتَفَعَّلُ','تَنَفَّقَ','يَتَنَفَّقُ','inidan chiqmoq','Asosiy ishni bajarish uchun o‘zini undash yoki zo‘r berish tusini berishi mumkin. Masalan, صَبَرَ — «sabr qildi», تَصَبَّرَ — «o‘zini sabr qilishga undadi».'],
    ['VIII','اِفْتَعَلَ','يَفْتَعِلُ','اِنْتَفَقَ','يَنْتَفِقُ','inidan chiqmoq','I bobdagi ishning natijasi kimda yoki nimada yuz berganini ko‘rsatishi mumkin. Masalan, جَمَعَ — «yig‘di», اِجْتَمَعَ — «yig‘ildi».'],
    ['X','اِسْتَفْعَلَ','يَسْتَفْعِلُ','اِسْتَنْفَقَ','يَسْتَنْفِقُ','sarflamoq, ishlatib tugatmoq','Asosiy ishni so‘rash yoki unga erishishga urinish tusini berishi mumkin. Masalan, غَفَرَ — «kechirdi», اِسْتَغْفَرَ — «kechirim so‘radi».']
  ];
  // Al-Mu'jam al-wasit, entry عبد, and the Qur'anic concordance of Forms I and II.
  var worshipBobRows=[
    ['I · 1-bob','فَعَلَ','يَفْعُلُ','عَبَدَ','يَعْبُدُ','ibodat qilmoq','Sulosiy mujarradning birinchi qolipi. Bu ma’no lug‘atda shu qolipda keladi.'],
    ['I · 4-bob','فَعِلَ','يَفْعَلُ','عَبِدَ','يَعْبَدُ','pushaymon bo‘lmoq','Sulosiy mujarradning to‘rtinchi qolipi ruhiy holatni bildirishi mumkin.'],
    ['I · 5-bob','فَعُلَ','يَفْعُلُ','عَبُدَ','يَعْبُدُ','qul naslidan bo‘lmoq','Sulosiy mujarradning beshinchi qolipi doimiy sifat yoki holatni bildirishi mumkin.'],
    ['II','فَعَّلَ','يُفَعِّلُ','عَبَّدَ','يُعَبِّدُ','qul qilmoq, bo‘ysundirmoq','I bobdagi ish yoki holatni boshqada yuzaga keltirish tusini bera oladi. Masalan, فَرِحَ — «xursand bo‘ldi», فَرَّحَ — «xursand qildi».'],
    ['IV','أَفْعَلَ','يُفْعِلُ','أَعْبَدَ','يُعْبِدُ','qul qilmoq','I bobdagi ishni birovga qildirish yoki boshqada bir holatni yuzaga keltirish tusini beradi. Masalan, ذَهَبَ — «ketdi», أَذْهَبَ — «ketkazdi».'],
    ['V','تَفَعَّلَ','يَتَفَعَّلُ','تَعَبَّدَ','يَتَعَبَّدُ','ibodatga berilmoq, ibodat uchun yolg‘iz qolmoq','Asosiy ishga ongli ravishda zo‘r berish yoki o‘zini shu ishga undash tusini berishi mumkin. Masalan, صَبَرَ — «sabr qildi», تَصَبَّرَ — «o‘zini sabr qilishga undadi».'],
    ['VIII','اِفْتَعَلَ','يَفْتَعِلُ','اِعْتَبَدَ','يَعْتَبِدُ','qul qilib olmoq','Biror narsani o‘zi uchun tanlash yoki olish tusini berishi mumkin. Masalan, خَتَمَ — «muhrladi», اِخْتَتَمَ — «o‘ziga muhr uzuk oldi».'],
    ['X','اِسْتَفْعَلَ','يَسْتَفْعِلُ','اِسْتَعْبَدَ','يَسْتَعْبِدُ','qullikka solmoq','Asosiy ishni so‘rash, unga erishishga urinish yoki boshqa kishini muayyan holatga keltirish tusini olishi mumkin.']
  ];
  var bobStudies={
    'نفق':{rows:spendingBobRows, selections:{III:3,IV:4}, sources:'bobTableSources'},
    'عبد':{rows:worshipBobRows, selections:{I:0,II:3}, sources:'worshipBobSources'}
  };
  var bobMeanings={
    I:'Sulosiy mujarrad. Asosiy ma’no lug‘atdan olinadi, moziy va muzore’ harakatlari uning qolipini belgilaydi.',
    II:spendingBobRows[2][6],
    III:spendingBobRows[3][6],
    IV:spendingBobRows[4][6],
    V:'Asosiy ishga zo‘r berish yoki II bobda bajarilgan ishning ta’siri namoyon bo‘lishini bildirishi mumkin. Masalan, كَسَّرَ — «sindirib tashladi», تَكَسَّرَ — «sinib ketdi».',
    VI:'Harakatning o‘zaro yoki birgalikda bajarilishini bildirishi mumkin. Masalan, كَتَبَ — «yozdi», تَكَاتَبَ — «bir-biriga yozdi».',
    VII:'Asosiy ishning ta’siri yoki natijasini bildirishi mumkin. Masalan, كَسَرَ — «sindirdi», اِنْكَسَرَ — «sindi».',
    VIII:spendingBobRows[6][6],
    IX:'Rang yoki belgining paydo bo‘lishi yoki kuchayishini bildirishi mumkin.',
    X:spendingBobRows[7][6]
  };
  var bobPatterns={
    II:['فَعَّلَ','يُفَعِّلُ'], III:['فَاعَلَ','يُفَاعِلُ'], IV:['أَفْعَلَ','يُفْعِلُ'],
    V:['تَفَعَّلَ','يَتَفَعَّلُ'], VI:['تَفَاعَلَ','يَتَفَاعَلُ'],
    VII:['اِنْفَعَلَ','يَنْفَعِلُ'], VIII:['اِفْتَعَلَ','يَفْتَعِلُ'],
    IX:['اِفْعَلَّ','يَفْعَلُّ'], X:['اِسْتَفْعَلَ','يَسْتَفْعِلُ'],
    XI:['اِفْعَالَّ','يَفْعَالُّ'], XII:['اِفْعَوْعَلَ','يَفْعَوْعِلُ'],
    XIII:['اِفْعَوَّلَ','يَفْعَوِّلُ']
  };
  var simpleBobPatterns=[
    ['فَعَلَ','يَفْعُلُ'],['فَعَلَ','يَفْعِلُ'],['فَعَلَ','يَفْعَلُ'],
    ['فَعِلَ','يَفْعَلُ'],['فَعُلَ','يَفْعُلُ'],['فَعِلَ','يَفْعِلُ']
  ];
  var quadriliteralBobPatterns=[
    ['فَعْلَلَ','يُفَعْلِلُ'],['تَفَعْلَلَ','يَتَفَعْلَلُ'],
    ['اِفْعَنْلَلَ','يَفْعَنْلِلُ'],['اِفْعَلَلَّ','يَفْعَلِلُّ']
  ];
  var mulhaqBobPatterns=[
    quadriliteralBobPatterns[0],['فَوْعَلَ','يُفَوْعِلُ'],['فَيْعَلَ','يُفَيْعِلُ'],
    ['فَعْوَلَ','يُفَعْوِلُ'],['فَعْنَلَ','يُفَعْنِلُ'],['فَعْلَى','يُفَعْلِي'],
    quadriliteralBobPatterns[1],['تَفَوْعَلَ','يَتَفَوْعَلُ'],['تَفَيْعَلَ','يَتَفَيْعَلُ'],
    ['تَفَعْوَلَ','يَتَفَعْوَلُ'],['تَمَفْعَلَ','يَتَمَفْعَلُ'],
    quadriliteralBobPatterns[2],['اِفْعَنْلَى','يَفْعَنْلِي']
  ];
  bobMeanings.XI='Rang yoki belgining kuchli darajasini ifodalashi mumkin.';
  bobMeanings.XII='Harakat yoki belgining kuchayishi, takrorlanishi yoki yoyilishini ifodalashi mumkin.';
  bobMeanings.XIII='Harakat yoki belgining kuchli namoyon bo‘lishini ifodalashi mumkin.';
  function dictionaryBob(id,past,present,meaning,note){
    var pattern=get(bobPatterns,id);
    return [id,pattern[0],pattern[1],past,present,meaning,note||bobMeanings[id]];
  }
  bobStudies['عون']={selections:{III:2,IV:3,VI:4,X:5},sources:'fatihaBobSources',rows:[
    ['I · 1-bob','فَعَلَ','يَفْعُلُ','عَانَ','يَعُونُ','o‘rta yoshga yetmoq','Sulosiy mujarrad. Bu ma’no lug‘atda ayol yoki sigirga nisbatan keladi.'],
    dictionaryBob('II','عَوَّنَ','يُعَوِّنُ','yordam bermoq'),
    dictionaryBob('III','عَاوَنَ','يُعَاوِنُ','birovga yordam bermoq'),
    dictionaryBob('IV','أَعَانَ','يُعِينُ','yordam bermoq'),
    dictionaryBob('VI','تَعَاوَنَ','يَتَعَاوَنُ','bir-biriga yordam bermoq'),
    dictionaryBob('X','اِسْتَعَانَ','يَسْتَعِينُ','yordam so‘ramoq')
  ]};
  bobStudies['هدي']={selections:{I:0,VIII:6},sources:'fatihaBobSources',rows:[
    ['I · 2-bob','فَعَلَ','يَفْعِلُ','هَدَى','يَهْدِي','yo‘l ko‘rsatmoq, hidoyat qilmoq',bobMeanings.I],
    dictionaryBob('II','هَدَّى','يُهَدِّي','hadya yubormoq'),
    dictionaryBob('III','هَادَى','يُهَادِي','hadya almashmoq'),
    dictionaryBob('IV','أَهْدَى','يُهْدِي','hadya qilmoq'),
    dictionaryBob('V','تَهَدَّى','يَتَهَدَّى','to‘g‘ri yo‘lni izlamoq'),
    dictionaryBob('VI','تَهَادَى','يَتَهَادَى','bir-biriga hadya yubormoq'),
    dictionaryBob('VIII','اِهْتَدَى','يَهْتَدِي','to‘g‘ri yo‘lni topmoq'),
    dictionaryBob('X','اِسْتَهْدَى','يَسْتَهْدِي','hidoyat so‘ramoq')
  ]};
  bobStudies['نعم']={selections:{II:3,IV:5},sources:'fatihaBobSources',rows:[
    ['I · 4-bob','فَعِلَ','يَفْعَلُ','نَعِمَ','يَنْعَمُ','farovon yashamoq, huzur topmoq',bobMeanings.I],
    ['I · 5-bob','فَعُلَ','يَفْعُلُ','نَعُمَ','يَنْعُمُ','yumshoq bo‘lmoq',bobMeanings.I],
    ['I · jomid','','','نِعْمَ','','naqadar yaxshi','Tuslanmaydigan maqtov fe’li.'],
    dictionaryBob('II','نَعَّمَ','يُنَعِّمُ','farovon hayot kechirishiga imkon bermoq'),
    dictionaryBob('III','نَاعَمَ','يُنَاعِمُ','rohatda yashamoq, rohat baxsh etmoq'),
    dictionaryBob('IV','أَنْعَمَ','يُنْعِمُ','ne’mat bermoq, in’om qilmoq'),
    dictionaryBob('V','تَنَعَّمَ','يَتَنَعَّمُ','rohatda yashamoq'),
    dictionaryBob('VI','تَنَاعَمَ','يَتَنَاعَمُ','rohatda yashamoq')
  ]};
  bobStudies['وعد']={selections:{I:0,III:1,IV:2,VI:3},sources:'promiseBobSources',rows:[
    ['I · 2-bob','فَعَلَ','يَفْعِلُ','وَعَدَ','يَعِدُ','va’da bermoq',bobMeanings.I],
    dictionaryBob('III','وَاعَدَ','يُوَاعِدُ','va’dalashmoq, uchrashuvga kelishmoq'),
    dictionaryBob('IV','أَوْعَدَ','يُوعِدُ','do‘q qilmoq, tahdid qilmoq'),
    dictionaryBob('VI','تَوَاعَدَ','يَتَوَاعَدُ','o‘zaro va’dalashmoq')
  ]};
  bobStudies['كذب']={selections:{I:0,II:1},sources:'lieBobSources',rows:[
    ['I · 2-bob','فَعَلَ','يَفْعِلُ','كَذَبَ','يَكْذِبُ','yolg‘on gapirmoq',bobMeanings.I],
    dictionaryBob('II','كَذَّبَ','يُكَذِّبُ','yolg‘onga chiqarmoq, inkor etmoq',
      'I bobda odam yolg‘on gapiradi. II bobda boshqa kishini yoki uning xabarini yolg‘onga chiqaradi.'),
    dictionaryBob('III','كَاذَبَ','يُكَاذِبُ','bir-birini yolg‘onchilikda ayblamoq',
      'Yolg‘on nisbatini ikki tomon o‘rtasidagi munosabatga aylantiradi.'),
    dictionaryBob('IV','أَكْذَبَ','يُكْذِبُ','yolg‘onini ochmoq, yolg‘onchiga chiqarmoq',
      'Birovning yolg‘onini oshkor qilish yoki uni yolg‘onga undash ma’nosini bera oladi.'),
    dictionaryBob('V','تَكَذَّبَ','يَتَكَذَّبُ','ataylab yolg‘on to‘qimoq',
      'Fe’l egasi yolg‘onni o‘zi to‘qishiga yoki shunga zo‘r berishiga urg‘u beradi.'),
    dictionaryBob('VI','تَكَاذَبَ','يَتَكَاذَبُ','bir-biriga yolg‘on gapirmoq',
      'I bobdagi ish ishtirokchilar o‘rtasida o‘zaro bajariladi.')
  ]};

  function corpusBobRow(entry,bob){
    var past=entry.active[0][arrayIndex(entry.columnIds,'past')+2];
    var present=entry.active[0][arrayIndex(entry.columnIds,'present')+2];
    // The reviewed paradigm identifies the verb as II, III or IV when the corpus labels it I.
    if(bob==='I'&&/^(II|III|IV)$/.test(entry.bobNumber))bob=entry.bobNumber;
    var id=bob==='I'&&entry.bobNumber?'I · '+entry.bobNumber+'-bob':bob;
    var note=get(bobMeanings,bob);
    if(bob==='XII'&&entry.bobPast===quadriliteralBobPatterns[3][0]){
      id='XII · ruboiy IV';
      note='Qur’on korpusidagi XII belgi bu fe’l uchun ruboiy mazidning to‘rtinchi qolipiga to‘g‘ri keladi. Qolip holatga kirish yoki holatning qaror topishini bildirishi mumkin.';
    }
    if(!past||!present){
      id=bob+' · '+text('bobLimited');
      note=past?'Moziy shakli ishlatiladi. Muzore’ katagi bo‘sh qoldirilgan.':
        present?'Muzore’ shakli ishlatiladi. Moziy katagi bo‘sh qoldirilgan.':
          'Fe’l buyruq shaklida ishlatiladi. Moziy va muzore’ juftligi berilmaydi.';
    }
    return [id,past&&entry.bobPast,present&&entry.bobPresent,
      past?past[0]:present?'':entry.title,present&&present[0],entry.meaning,note||literal(entry.bob)];
  }
  bobStudies['نصر']={selections:{I:0,II:1,III:2,V:3,VI:4,VIII:5,X:6},sources:'nasrBobSources',rows:[
    ['I · 1-bob','فَعَلَ','يَفْعُلُ','نَصَرَ','يَنْصُرُ','yordam bermoq, qo‘llab-quvvatlamoq',bobMeanings.I],
    dictionaryBob('II','نَصَّرَ','يُنَصِّرُ','nasroniy qilmoq','II bob bu yerda kishini muayyan dinga kiritish ma’nosini beradi.'),
    dictionaryBob('III','نَاصَرَ','يُنَاصِرُ','o‘zaro yordam bermoq','I bobdagi yordam berish harakati ikki tomon o‘rtasida yuz beradi.'),
    dictionaryBob('V','تَنَصَّرَ','يَتَنَصَّرُ','nasroniylikni qabul qilmoq','Kishining o‘zi shu holatga kirishini bildiradi.'),
    dictionaryBob('VI','تَنَاصَرَ','يَتَنَاصَرُ','bir-biriga yordam bermoq','Bir guruhdagi kishilar bir-biriga yordam beradi.'),
    dictionaryBob('VIII','اِنْتَصَرَ','يَنْتَصِرُ','g‘alaba qozonmoq, ustun kelmoq','Fe’l egasi raqibidan ustun kelganini bildiradi.'),
    dictionaryBob('X','اِسْتَنْصَرَ','يَسْتَنْصِرُ','yordam so‘ramoq','I bobdagi yordam berishni boshqa kishidan so‘rash ma’nosini qo‘shadi.')
  ]};
  bobStudies['غفر']={selections:{I:0,X:4},sources:'maghfiratBobSources',rows:[
    ['I · 2-bob','فَعَلَ','يَفْعِلُ','غَفَرَ','يَغْفِرُ','kechirmoq, mag‘firat qilmoq',bobMeanings.I],
    dictionaryBob('V','تَغَفَّرَ','يَتَغَفَّرُ','mag‘ofir yelimini termoq','V bob bu yerda o‘zakning yelimga oid boshqa lug‘aviy ma’nosidan hosil bo‘lgan.'),
    dictionaryBob('VI','تَغَافَرَ','يَتَغَافَرُ','bir-biriga mag‘firat tilamoq','I bobdagi kechirish ma’nosiga o‘zaro tilak bildirish tusi qo‘shiladi.'),
    dictionaryBob('VIII','اِغْتَفَرَ','يَغْتَفِرُ','aybini kechirmoq','Bu fe’lda VIII bob I bobdagi kechirish ma’nosini saqlaydi.'),
    dictionaryBob('X','اِسْتَغْفَرَ','يَسْتَغْفِرُ','mag‘firat so‘ramoq','X bob I bobdagi kechirishni so‘rash ma’nosini qo‘shadi.'),
    dictionaryBob('XI','اِغْفَارَّ','يَغْفَارُّ','matoning asta-sekin tuki chiqmoq','XI bob bu yerda matodagi o‘zgarishning asta-sekin yuz berishini bildiradi.')
  ]};
  bobStudies['عفو']={selections:{I:0},sources:'pardonBobSources',rows:[
    ['I · 1-bob','فَعَلَ','يَفْعُلُ','عَفَا','يَعْفُو','afv etmoq',bobMeanings.I],
    dictionaryBob('II','عَفَّى','يُعَفِّي','izni o‘chirmoq','O‘zakning iz yo‘qolishiga oid ma’nosi olinib, izni o‘chirish harakati ifodalanadi.'),
    dictionaryBob('IV','أَعْفَى','يُعْفِي','vazifa yoki majburiyatdan ozod qilmoq','I bobdagi afv etishga yaqin ma’no vazifa yoki majburiyatni soqit qilishga tatbiq etiladi.'),
    dictionaryBob('V','تَعَفَّى','يَتَعَفَّى','yo‘qolib ketmoq, izsiz qolmoq','II bobdagi o‘chirish harakatining natijasi ifodalanadi.'),
    dictionaryBob('VI','تَعَافَى','يَتَعَافَى','sog‘aymoq','O‘zakning ofiyatga oid ma’nosi olinib, sog‘likning tiklanishi ifodalanadi.'),
    dictionaryBob('VIII','اِعْتَفَى','يَعْتَفِي','birovdan ehson umidida so‘ramoq','VIII bob bu yerda o‘zakning ehson so‘rashga oid boshqa lug‘aviy ma’nosini saqlaydi.'),
    dictionaryBob('X','اِسْتَعْفَى','يَسْتَعْفِي','vazifadan ozod etishni so‘ramoq','X bob majburiyatdan ozod qilishni so‘rash ma’nosini bildiradi.')
  ]};
  bobStudies['كتب']={selections:{I:0,III:2,VIII:6},sources:'writingBobSources',rows:[
    ['I · 1-bob','فَعَلَ','يَفْعُلُ','كَتَبَ','يَكْتُبُ','yozmoq, bitmoq',bobMeanings.I],
    dictionaryBob('II','كَتَّبَ','يُكَتِّبُ','yozishni o‘rgatmoq, yozdirmoq','I bobdagi yozishni birovga qildirish ma’nosini oladi.'),
    dictionaryBob('III','كَاتَبَ','يُكَاتِبُ','xat yozishmoq, yozma bitim tuzmoq','I bobdagi yozish harakati boshqa kishi bilan yozishuv yoki bitimga aylanadi.'),
    dictionaryBob('IV','أَكْتَبَ','يُكْتِبُ','yozishni o‘rgatmoq, aytib yozdirmoq','I bobdagi yozishning bajarilishiga boshqa kishi sabab bo‘ladi.'),
    dictionaryBob('V','تَكَتَّبَ','يَتَكَتَّبُ','jamlanmoq, qo‘shin bo‘lib to‘planmoq','Bu yerda ma’no yozishdan ko‘ra o‘zakning guruhga ajratishga oid ma’nosi bilan bog‘liq.'),
    dictionaryBob('VI','تَكَاتَبَ','يَتَكَاتَبُ','bir-biriga xat yozmoq','I bobdagi yozish harakatini ikki tomon bir-biriga nisbatan bajaradi.'),
    dictionaryBob('VIII','اِكْتَتَبَ','يَكْتَتِبُ','ro‘yxatga yozilmoq, o‘zi uchun ko‘chirtirmoq','I bobdagi yozish fe’l egasiga yoki uning manfaatiga bog‘lanadi.'),
    dictionaryBob('X','اِسْتَكْتَبَ','يَسْتَكْتِبُ','yozib berishni so‘ramoq','I bobdagi ishni boshqa kishidan so‘rash ma’nosini qo‘shadi.')
  ]};
  // The dictionary attests these verbs under their roots independently of Qur'an occurrences.
  var lexiconBobRows={
    'وقب':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَقَبَ", "يَقِبُ", "botmoq, qorong‘ilik cho‘kmoq", bobMeanings.I],
      dictionaryBob("IV","أَوْقَبَ","يُوقِبُ","kiritmoq, och qolmoq")
    ],
    'تبب':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "تَبَّ", "يَتِبُّ", "uzilmoq, halok bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","تَبَّبَ","يُتَبِّبُ","halok qilmoq"),
      dictionaryBob("IV","أَتَبَّ","يُتِبُّ","quvvatsizlantirmoq"),
      dictionaryBob("X","اسْتَتَبَّ","يَسْتَتِبُّ","ravshan va barqaror bo‘lmoq")
    ],
    'نحر':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَحَرَ", "يَنْحَرُ", "bo‘g‘iz tubidan so‘ymoq", bobMeanings.I],
      dictionaryBob("II","نَحَّرَ","يُنَحِّرُ","ko‘plab so‘ymoq"),
      dictionaryBob("III","نَاحَرَ","يُنَاحِرُ","urishmoq, talashmoq"),
      dictionaryBob("VI","تَنَاحَرَ","يَتَنَاحَرُ","bir-birini qirmoq"),
      dictionaryBob("VIII","انْتَحَرَ","يَنْتَحِرُ","o‘z joniga qasd qilmoq")
    ],
    'وسط':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَسَطَ", "يَسِطُ", "o‘rtasida bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَسُطَ", "يَوْسُطُ", "sharafli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَسَّطَ","يُوَسِّطُ","o‘rtaga qo‘ymoq"),
      dictionaryBob("IV","أَوْسَطَ","يُوسِطُ","o‘rtasiga kirmoq"),
      dictionaryBob("V","تَوَسَّطَ","يَتَوَسَّطُ","o‘rtacha bo‘lmoq, vositachilik qilmoq")
    ],
    'حصل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَصَلَ", "يَحْصُلُ", "qolmoq, hosil bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","حَصَّلَ","يُحَصِّلُ","ajratib yuzaga chiqarmoq"),
      dictionaryBob("IV","أَحْصَلَ","يُحْصِلُ","g‘o‘ra tugmoq"),
      dictionaryBob("V","تَحَصَّلَ","يَتَحَصَّلُ","to‘planmoq")
    ],
    'سفع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَفَعَ", "يَسْفَعُ", "ushlab kuch bilan tortmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَفِعَ", "يَسْفَعُ", "qoramtir-qizg‘ish tusli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","سَفَّعَ","يُسَفِّعُ","kuydirib qoraytirmoq"),
      dictionaryBob("III","سَافَعَ","يُسَافِعُ","urishmoq"),
      dictionaryBob("V","تَسَفَّعَ","يَتَسَفَّعُ","o‘tda isinmoq"),
      dictionaryBob("VIII","اسْتَفَعَ","يَسْتَفِعُ","kiyim kiymoq")
    ],
    'سجو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَجَا", "يَسْجُو", "sokinlashmoq", bobMeanings.I],
      dictionaryBob("II","سَجَّى","يُسَجِّي","ustini yopmoq"),
      dictionaryBob("III","سَاجَى","يُسَاجِي","tegmoq"),
      dictionaryBob("IV","أَسْجَى","يُسْجِي","sokinlashmoq"),
      dictionaryBob("V","تَسَجَّى","يَتَسَجَّى","o‘ranmoq")
    ],
    'قلي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَلَى", "يَقْلِي", "yomon ko‘rmoq, qovurmoq", bobMeanings.I],
      dictionaryBob("V","تَقَلَّى","يَتَقَلَّى","bezovta ag‘darilmoq"),
      dictionaryBob("VI","تَقَالَى","يَتَقَالَى","bir-birini yomon ko‘rmoq")
    ],
    'قهر':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "قَهَرَ", "يَقْهَرُ", "g‘olib kelmoq, bo‘ysundirmoq", bobMeanings.I],
      dictionaryBob("IV","أَقْهَرَ","يُقْهِرُ","mag‘lub holga tushmoq")
    ],
    'لظي':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَظِيَ", "يَلْظَى", "alanga olmoq", bobMeanings.I],
      dictionaryBob("II","لَظَّى","يُلَظِّي","alanga oldirmoq"),
      dictionaryBob("V","تَلَظَّى","يَتَلَظَّى","lovullamoq")
    ],
    'دمدم':[
      ["Ruboiy II", "تَفَعْلَلَ", "يَتَفَعْلَلُ", "تَدَمْدَمَ", "يَتَدَمْدَمُ", "jarohat bitmoq", bobMeanings.I].concat(["https://www.arabicacademy.gov.eg/ar/search_engine/roots/%D8%AF%D9%85%D8%AF%D9%85"])
    ],
    'طحو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَحَا", "يَطْحُو", "yoymoq, to‘shamoq", bobMeanings.I],
      dictionaryBob("II","طَحَّى","يُطَحِّي","yoyilib cho‘zilmoq"),
      dictionaryBob("V","تَطَحَّى","يَتَطَحَّى","yoyilib yotmoq")
    ],
    'لهم':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَهِمَ", "يَلْهَمُ", "bir yutishda yutmoq", bobMeanings.I],
      dictionaryBob("IV","أَلْهَمَ","يُلْهِمُ","ilhom bermoq"),
      dictionaryBob("V","تَلَهَّمَ","يَتَلَهَّمُ","yutib yubormoq"),
      dictionaryBob("VIII","الْتَهَمَ","يَلْتَهِمُ","yamlab yutmoq"),
      dictionaryBob("X","اسْتَلْهَمَ","يَسْتَلْهِمُ","ilhom so‘ramoq")
    ],
    'دسو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَسَا", "يَدْسُو", "kamaymoq, xor bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","دَسَّى","يُدَسِّي","ko‘mib xor qilmoq")
    ],
    'قحم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَحَمَ", "يَقْحُمُ", "o‘zini og‘ir ishga urmoq", bobMeanings.I],
      dictionaryBob("II","قَحَّمَ","يُقَحِّمُ","ichiga tiqmoq"),
      dictionaryBob("IV","أَقْحَمَ","يُقْحِمُ","majburan kiritmoq"),
      dictionaryBob("V","تَقَحَّمَ","يَتَقَحَّمُ","o‘zini urib kirmoq"),
      dictionaryBob("VII","انْقَحَمَ","يَنْقَحِمُ","urilib kirmoq"),
      dictionaryBob("VIII","اقْتَحَمَ","يَقْتَحِمُ","yorib kirmoq")
    ],
    'سمن':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَمِنَ", "يَسْمَنُ", "semirmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "سَمُنَ", "يَسْمُنُ", "semiz bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","سَمَّنَ","يُسَمِّنُ","semirtirmoq"),
      dictionaryBob("IV","أَسْمَنَ","يُسْمِنُ","semirtirmoq, to‘ydirmoq"),
      dictionaryBob("V","تَسَمَّنَ","يَتَسَمَّنُ","semirmoq"),
      dictionaryBob("X","اسْتَسْمَنَ","يَسْتَسْمِنُ","semiz sanamoq")
    ],
    'نصب':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَصَبَ", "يَنْصِبُ", "tiklamoq, o‘rnatmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَصِبَ", "يَنْصَبُ", "charchamoq", bobMeanings.I],
      dictionaryBob("II","نَصَّبَ","يُنَصِّبُ","tiklamoq, tayinlamoq"),
      dictionaryBob("III","نَاصَبَ","يُنَاصِبُ","ochiq dushmanlik qilmoq"),
      dictionaryBob("IV","أَنْصَبَ","يُنْصِبُ","charchatmoq"),
      dictionaryBob("V","تَنَصَّبَ","يَتَنَصَّبُ","tik turmoq"),
      dictionaryBob("VIII","انْتَصَبَ","يَنْتَصِبُ","tiklanmoq, qad ko‘tarmoq")
    ],
    'سطح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَطَحَ", "يَسْطَحُ", "yoymoq, tekislamoq", bobMeanings.I],
      dictionaryBob("II","سَطَّحَ","يُسَطِّحُ","tekislamoq, yassilamoq"),
      dictionaryBob("V","تَسَطَّحَ","يَتَسَطَّحُ","yoyilmoq"),
      dictionaryBob("VII","انْسَطَحَ","يَنْسَطِحُ","yoyilib yotmoq")
    ],
    'وسق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَسَقَ", "يَسِقُ", "yig‘moq, o‘z ichiga olmoq", bobMeanings.I],
      dictionaryBob("II","وَسَّقَ","يُوَسِّقُ","vasq-vasq qilib o‘lchamoq"),
      dictionaryBob("III","وَاسَقَ","يُوَاسِقُ","tenglashmoq"),
      dictionaryBob("IV","أَوْسَقَ","يُوسِقُ","yuklamoq"),
      dictionaryBob("VIII","اتَّسَقَ","يَتَّسِقُ","to‘lmoq, uyg‘unlashmoq"),
      dictionaryBob("X","اسْتَوْسَقَ","يَسْتَوْسِقُ","tartibga tushmoq")
    ],
    'رين':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "رَانَ", "يَرِينُ", "kir va zang bosib qoplamoq", bobMeanings.I],
      dictionaryBob("IV","أَرَانَ","يُرِينُ","moli halok bo‘lmoq")
    ],
    'غمز':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَمَزَ", "يَغْمِزُ", "ko‘z qismoq, turtmoq", bobMeanings.I],
      dictionaryBob("IV","أَغْمَزَ","يُغْمِزُ","zaif sanamoq"),
      dictionaryBob("VI","تَغَامَزَ","يَتَغَامَزُ","bir-biriga ko‘z qismoq"),
      dictionaryBob("VIII","اغْتَمَزَ","يَغْتَمِزُ","ayblamoq")
    ],
    'نثر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَثَرَ", "يَنْثُرُ", "sochmoq", bobMeanings.I],
      dictionaryBob("II","نَثَّرَ","يُنَثِّرُ","ko‘p sochmoq"),
      dictionaryBob("III","نَاثَرَ","يُنَاثِرُ","sochishda bellashmoq"),
      dictionaryBob("VI","تَنَاثَرَ","يَتَنَاثَرُ","sochilmoq"),
      dictionaryBob("VIII","انْتَثَرَ","يَنْتَثِرُ","tarqalib ketmoq"),
      dictionaryBob("X","اسْتَنْثَرَ","يَسْتَنْثِرُ","burnidan suv chiqarib tashlamoq")
    ],
    'كدر':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "كَدِرَ", "يَكْدَرُ", "loyqalanmoq", bobMeanings.I],
      dictionaryBob("II","كَدَّرَ","يُكَدِّرُ","loyqalatmoq, xafa qilmoq"),
      dictionaryBob("V","تَكَدَّرَ","يَتَكَدَّرُ","xiralashmoq"),
      dictionaryBob("VII","انْكَدَرَ","يَنْكَدِرُ","to‘kilib sochilmoq")
    ],
    'عطل':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَطِلَ", "يَعْطَلُ", "xoli qolmoq", bobMeanings.I],
      dictionaryBob("II","عَطَّلَ","يُعَطِّلُ","qarovsiz qoldirmoq"),
      dictionaryBob("V","تَعَطَّلَ","يَتَعَطَّلُ","ishsiz qolmoq")
    ],
    'كشط':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَشَطَ", "يَكْشِطُ", "shilmoq, o‘chirmoq", bobMeanings.I],
      dictionaryBob("V","تَكَشَّطَ","يَتَكَشَّطُ","bo‘linib tarqalmoq"),
      dictionaryBob("VII","انْكَشَطَ","يَنْكَشِطُ","shilinmoq")
    ],
    'سعر':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَعَرَ", "يَسْعَرُ", "olov yoqmoq", bobMeanings.I],
      dictionaryBob("II","سَعَّرَ","يُسَعِّرُ","lovillatmoq, narx qo‘ymoq"),
      dictionaryBob("IV","أَسْعَرَ","يُسْعِرُ","yoqmoq"),
      dictionaryBob("V","تَسَعَّرَ","يَتَسَعَّرُ","alangalanmoq")
    ],
    'نفس':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "نَفُسَ", "يَنْفُسُ", "qimmatli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","نَفَّسَ","يُنَفِّسُ","yengillatmoq"),
      dictionaryBob("III","نَافَسَ","يُنَافِسُ","musobaqalashmoq"),
      dictionaryBob("V","تَنَفَّسَ","يَتَنَفَّسُ","nafas olmoq, tong otmoq"),
      dictionaryBob("VI","تَنَافَسَ","يَتَنَافَسُ","bir-biridan o‘zishga intilmoq")
    ],
    'صدي':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَدِيَ", "يَصْدَى", "qattiq chanqamoq", bobMeanings.I],
      dictionaryBob("II","صَدَّى","يُصَدِّي","qarsak chalmoq"),
      dictionaryBob("III","صَادَى","يُصَادِي","murosa qilmoq"),
      dictionaryBob("IV","أَصْدَى","يُصْدِي","aks-sado bermoq"),
      dictionaryBob("V","تَصَدَّى","يَتَصَدَّى","yuzlanmoq, qarshi turmoq")
    ],
    'قبر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَبَرَ", "يَقْبِرُ", "dafn etmoq", bobMeanings.I],
      dictionaryBob("IV","أَقْبَرَ","يُقْبِرُ","qabrga qo‘ydirmoq")
    ],
    'غطش':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَطَشَ", "يَغْطِشُ", "qorong‘i bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَطِشَ", "يَغْطَشُ", "ko‘zi xiralashmoq", bobMeanings.I],
      dictionaryBob("IV","أَغْطَشَ","يُغْطِشُ","qorong‘i qilmoq"),
      dictionaryBob("V","تَغَطَّشَ","يَتَغَطَّشُ","ko‘z xiralashmoq"),
      dictionaryBob("VI","تَغَاطَشَ","يَتَغَاطَشُ","bilmaslikka olmoq")
    ],
    'دحو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَحَا", "يَدْحُو", "yoymoq, tekislamoq", bobMeanings.I]
    ],
    'رسو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَسَا", "يَرْسُو", "sobit turmoq, langar tashlamoq", bobMeanings.I],
      dictionaryBob("IV","أَرْسَى","يُرْسِي","mustahkam o‘rnatmoq")
    ],
    'فرج':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَرَجَ", "يَفْرِجُ", "yormoq, ochmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَرِجَ", "يَفْرَجُ", "qo‘rqoq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","فَرَّجَ","يُفَرِّجُ","kengaytirmoq, g‘amni ketkazmoq"),
      dictionaryBob("IV","أَفْرَجَ","يُفْرِجُ","tarqalmoq, qo‘yib yubormoq"),
      dictionaryBob("V","تَفَرَّجَ","يَتَفَرَّجُ","ochilmoq, tomosha qilmoq"),
      dictionaryBob("VII","انْفَرَجَ","يَنْفَرِجُ","kengaymoq, ko‘tarilmoq")
    ],
    'وقت':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَقَتَ", "يَقِتُ", "vaqt belgilamoq", bobMeanings.I],
      dictionaryBob("II","وَقَّتَ","يُوَقِّتُ","vaqtini tayin qilmoq"),
      dictionaryBob("VI","تَوَاقَتَ","يَتَوَاقَتُ","bir vaqtda sodir bo‘lmoq")
    ],
    'برق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَرَقَ", "يَبْرُقُ", "yaltiramoq, chaqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَرِقَ", "يَبْرَقُ", "dahshatdan ko‘zi qamashmoq", bobMeanings.I],
      dictionaryBob("II","بَرَّقَ","يُبَرِّقُ","ko‘zini chaqchaytirmoq"),
      dictionaryBob("IV","أَبْرَقَ","يُبْرِقُ","chaqmoq chaqmoq")
    ],
    'حرك':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَرُكَ", "يَحْرُكُ", "qimirlamoq", bobMeanings.I],
      dictionaryBob("II","حَرَّكَ","يُحَرِّكُ","qimirlatmoq"),
      dictionaryBob("V","تَحَرَّكَ","يَتَحَرَّكُ","harakatlanmoq")
    ],
    'لفف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَفَّ", "يَلُفُّ", "o‘ramoq", bobMeanings.I],
      dictionaryBob("II","لَفَّفَ","يُلَفِّفُ","mahkam o‘ramoq"),
      dictionaryBob("V","تَلَفَّفَ","يَتَلَفَّفُ","o‘ranmoq"),
      dictionaryBob("VIII","الْتَفَّ","يَلْتَفُّ","o‘ralmoq, chirmashmoq")
    ],
    'مطو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَطَا", "يَمْطُو", "tez yurmoq, cho‘zmoq", bobMeanings.I],
      dictionaryBob("V","تَمَطَّى","يَتَمَطَّى","cho‘zilmoq, kerilib yurmoq")
    ],
    'نقر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَقَرَ", "يَنْقُرُ", "chalmoq, o‘ymoq, surishtirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَقِرَ", "يَنْقَرُ", "kambag‘allashmoq", bobMeanings.I],
      dictionaryBob("II","نَقَّرَ","يُنَقِّرُ","sinchiklab tekshirmoq"),
      dictionaryBob("III","نَاقَرَ","يُنَاقِرُ","tortishmoq"),
      dictionaryBob("IV","أَنْقَرَ","يُنْقِرُ","tiyilmoq"),
      dictionaryBob("V","تَنَقَّرَ","يَتَنَقَّرُ","izlab surishtirmoq"),
      dictionaryBob("VIII","انْتَقَرَ","يَنْتَقِرُ","o‘yib kovlamoq")
    ],
    'عبس':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَبَسَ", "يَعْبِسُ", "qovog‘ini solmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَبِسَ", "يَعْبَسُ", "kirlanmoq", bobMeanings.I],
      dictionaryBob("II","عَبَّسَ","يُعَبِّسُ","qovog‘ini solmoq")
    ],
    'بسر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَسَرَ", "يَبْسُرُ", "shoshmoq, yuzini burishtirmoq", bobMeanings.I],
      dictionaryBob("III","بَاسَرَ","يُبَاسِرُ","vaqtidan oldin talab qilmoq"),
      dictionaryBob("IV","أَبْسَرَ","يُبْسِرُ","xurmo g‘o‘ra bo‘lmoq"),
      dictionaryBob("VIII","ابْتَسَرَ","يَبْتَسِرُ","vaqtidan oldin boshlamoq")
    ],
    'سفر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَفَرَ", "يَسْفُرُ", "yarashtirmoq, elchilik qilmoq", bobMeanings.I],
      dictionaryBob("II","سَفَّرَ","يُسَفِّرُ","safarga jo‘natmoq"),
      dictionaryBob("III","سَافَرَ","يُسَافِرُ","safar qilmoq"),
      dictionaryBob("IV","أَسْفَرَ","يُسْفِرُ","yorishmoq"),
      dictionaryBob("VII","انْسَفَرَ","يَنْسَفِرُ","ochilmoq"),
      dictionaryBob("X","اسْتَسْفَرَ","يَسْتَسْفِرُ","elchi qilmoq")
    ],
    'بتل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَتَلَ", "يَبْتُلُ", "kesmoq, ajratmoq", bobMeanings.I],
      dictionaryBob("II","بَتَّلَ","يُبَتِّلُ","Allohga ixlos bilan yuzlanmoq"),
      dictionaryBob("V","تَبَتَّلَ","يَتَبَتَّلُ","uzilib ibodatga berilmoq"),
      dictionaryBob("VII","انْبَتَلَ","يَنْبَتِلُ","uzilmoq")
    ],
    'مهل':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "مَهَلَ", "يَمْهَلُ", "shoshmaslik", bobMeanings.I],
      dictionaryBob("II","مَهَّلَ","يُمَهِّلُ","muhlat bermoq"),
      dictionaryBob("IV","أَمْهَلَ","يُمْهِلُ","muhlat bermoq"),
      dictionaryBob("V","تَمَهَّلَ","يَتَمَهَّلُ","shoshmay ish qilmoq"),
      dictionaryBob("X","اسْتَمْهَلَ","يَسْتَمْهِلُ","muhlat so‘ramoq")
    ],
    'رجف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَجَفَ", "يَرْجُفُ", "qattiq titramoq", bobMeanings.I],
      dictionaryBob("IV","أَرْجَفَ","يُرْجِفُ","vahimali mish-mish tarqatmoq"),
      dictionaryBob("VIII","ارْتَجَفَ","يَرْتَجِفُ","qaltiramoq"),
      dictionaryBob("X","اسْتَرْجَفَ","يَسْتَرْجِفُ","boshini qimirlatmoq")
    ],
    'حري':[
      dictionaryBob("V","تَحَرَّى","يَتَحَرَّى","to‘g‘risini izlab intilmoq").concat(["https://arabiclexicon.hawramani.com/%D8%AD%D8%B1%D9%8A/"])
    ],
    'وفض':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَفَضَ", "يَفِضُ", "chopmoq, shoshmoq", bobMeanings.I],
      dictionaryBob("IV","أَوْفَضَ","يُوفِضُ","shoshib yugurmoq"),
      dictionaryBob("X","اسْتَوْفَضَ","يَسْتَوْفِضُ","hurkib qochmoq")
    ],
    'وعي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَعَى", "يَعِي", "yodda saqlamoq, anglamoq", bobMeanings.I],
      dictionaryBob("II","وَعَّى","يُوَعِّي","ongini oshirmoq"),
      dictionaryBob("IV","أَوْعَى","يُوعِي","idishga solmoq, asramoq"),
      dictionaryBob("X","اسْتَوْعَى","يَسْتَوْعِي","hammasini qamrab olmoq")
    ],
    'دكك':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَكَّ", "يَدُكُّ", "urib tekislamoq, parchalamoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/%D8%AF%D9%83%D9%83/"])
    ],
    'حضض':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَضَّ", "يَحُضُّ", "undamoq", bobMeanings.I],
      dictionaryBob("II","حَضَّضَ","يُحَضِّضُ","qattiq undamoq"),
      dictionaryBob("VI","تَحَاضَّ","يَتَحَاضُّ","bir-birini undamoq")
    ],
    'سطر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَطَرَ", "يَسْطُرُ", "yozmoq", bobMeanings.I],
      dictionaryBob("II","سَطَّرَ","يُسَطِّرُ","satrlab yozmoq"),
      dictionaryBob("IV","أَسْطَرَ","يُسْطِرُ","o‘qishda adashmoq"),
      dictionaryBob("VIII","اسْتَطَرَ","يَسْتَطِرُ","yozmoq")
    ],
    'دهن':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَهَنَ", "يَدْهُنُ", "moylamoq, suti kamaymoq", bobMeanings.I],
      dictionaryBob("II","دَهَّنَ","يُدَهِّنُ","moylamoq"),
      dictionaryBob("III","دَاهَنَ","يُدَاهِنُ","murosasozlik qilmoq"),
      dictionaryBob("IV","أَدْهَنَ","يُدْهِنُ","ichidagining aksini ko‘rsatmoq"),
      dictionaryBob("V","تَدَهَّنَ","يَتَدَهَّنُ","moylanmoq")
    ],
    'وسم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَسَمَ", "يَسِمُ", "tamg‘a bosmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَسُمَ", "يَوْسُمُ", "chiroyli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَسَّمَ","يُوَسِّمُ","mavsumda hozir bo‘lmoq"),
      dictionaryBob("III","وَاسَمَ","يُوَاسِمُ","husnda bellashmoq"),
      dictionaryBob("V","تَوَسَّمَ","يَتَوَسَّمُ","alomatidan fahmlamoq")
    ],
    'صرم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "صَرَمَ", "يَصْرِمُ", "kesmoq, uzmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "صَرُمَ", "يَصْرُمُ", "keskir bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","صَرَّمَ","يُصَرِّمُ","bo‘laklamoq"),
      dictionaryBob("III","صَارَمَ","يُصَارِمُ","aloqani uzmoq"),
      dictionaryBob("IV","أَصْرَمَ","يُصْرِمُ","uzish vaqti kelmoq"),
      dictionaryBob("V","تَصَرَّمَ","يَتَصَرَّمُ","uzilmoq, o‘tib ketmoq"),
      dictionaryBob("VII","انْصَرَمَ","يَنْصَرِمُ","tugamoq")
    ],
    'زلق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَلَقَ", "يَزْلُقُ", "toymoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "زَلِقَ", "يَزْلَقُ", "toyib ketmoq", bobMeanings.I],
      dictionaryBob("II","زَلَّقَ","يُزَلِّقُ","silliqlamoq"),
      dictionaryBob("IV","أَزْلَقَ","يُزْلِقُ","toydirmoq"),
      dictionaryBob("VII","انْزَلَقَ","يَنْزَلِقُ","sirpanmoq")
    ],
    'حيض':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَاضَ", "يَحِيضُ", "hayz ko‘rmoq", bobMeanings.I],
      dictionaryBob("II","حَيَّضَ","يُحَيِّضُ","suvni oqizmoq"),
      dictionaryBob("V","تَحَيَّضَ","يَتَحَيَّضُ","hayz ko‘rmoq, hayz kunlarida namozdan to‘xtamoq")
    ],
    'عسر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَسَرَ", "يَعْسُرُ", "qiyinlashmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَسِرَ", "يَعْسَرُ", "qiyin bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَسُرَ", "يَعْسُرُ", "og‘irlashmoq", bobMeanings.I],
      dictionaryBob("II","عَسَّرَ","يُعَسِّرُ","qiyinlashtirmoq"),
      dictionaryBob("III","عَاسَرَ","يُعَاسِرُ","qattiq muomala qilmoq"),
      dictionaryBob("IV","أَعْسَرَ","يُعْسِرُ","kambag‘allashmoq"),
      dictionaryBob("V","تَعَسَّرَ","يَتَعَسَّرُ","qiyinlashmoq"),
      dictionaryBob("VI","تَعَاسَرَ","يَتَعَاسَرُ","kelisholmay qolmoq"),
      dictionaryBob("VIII","اعْتَسَرَ","يَعْتَسِرُ","majburlamoq"),
      dictionaryBob("X","اسْتَعْسَرَ","يَسْتَعْسِرُ","qiyin bo‘lmoq")
    ],
    'خرب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَرَبَ", "يَخْرُبُ", "o‘g‘ri bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَرِبَ", "يَخْرَبُ", "vayron bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَرَّبَ","يُخَرِّبُ","buzmoq, vayron qilmoq"),
      dictionaryBob("IV","أَخْرَبَ","يُخْرِبُ","vayron qilmoq"),
      dictionaryBob("V","تَخَرَّبَ","يَتَخَرَّبُ","vayron bo‘lmoq"),
      dictionaryBob("X","اسْتَخْرَبَ","يَسْتَخْرِبُ","eskirib teshilmoq")
    ],
    'وجف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَجَفَ", "يَجِفُ", "titramoq, bezovta bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَوْجَفَ","يُوجِفُ","ulovni tez choptirmoq"),
      dictionaryBob("X","اسْتَوْجَفَ","يَسْتَوْجِفُ","olib ketmoq")
    ],
    'فسح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "فَسَحَ", "يَفْسَحُ", "joy bermoq, kengaytirmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "فَسُحَ", "يَفْسُحُ", "keng bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","فَسَّحَ","يُفَسِّحُ","kengaytirmoq"),
      dictionaryBob("IV","أَفْسَحَ","يُفْسِحُ","kengaytirmoq"),
      dictionaryBob("V","تَفَسَّحَ","يَتَفَسَّحُ","kengayib o‘tirmoq"),
      dictionaryBob("VI","تَفَاسَحَ","يَتَفَاسَحُ","bir-biriga joy bermoq"),
      dictionaryBob("VII","انْفَسَحَ","يَنْفَسِحُ","kengaymoq")
    ],
    'قبس':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَبَسَ", "يَقْبِسُ", "o‘t olmoq, yoqmoq", bobMeanings.I],
      dictionaryBob("IV","أَقْبَسَ","يُقْبِسُ","o‘t yoki ilm bermoq"),
      dictionaryBob("VIII","اقْتَبَسَ","يَقْتَبِسُ","nur olmoq, iqtibos keltirmoq")
    ],
    'اني':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "أَنَى", "يَأْنِي", "vaqti kelmoq, yaqinlashmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَنِيَ", "يَأْنَى", "shoshilmaslik, kechikmoq", bobMeanings.I]
    ],
    'بدع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "بَدَعَ", "يَبْدَعُ", "o‘xshashsiz yaratmoq", bobMeanings.I],
      dictionaryBob("II","بَدَّعَ","يُبَدِّعُ","bid’atda ayblamoq"),
      dictionaryBob("IV","أَبْدَعَ","يُبْدِعُ","betakror ish qilmoq"),
      dictionaryBob("V","تَبَدَّعَ","يَتَبَدَّعُ","bid’at chiqarmoq"),
      dictionaryBob("VIII","ابْتَدَعَ","يَبْتَدِعُ","o‘ylab chiqarmoq"),
      dictionaryBob("X","اسْتَبْدَعَ","يَسْتَبْدِعُ","g‘aroyib sanamoq")
    ],
    'رجج':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَجَّ", "يَرُجُّ", "qattiq silkitmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَجَّ", "يَرَجُّ", "titramoq, notinch bo‘lmoq", bobMeanings.I]
    ],
    'بسس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَسَّ", "يَبُسُّ", "maydalamoq, talab qilib harakat qilmoq", bobMeanings.I]
    ],
    'حرث':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَرَثَ", "يَحْرُثُ", "yer haydamoq, ekin ekmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْرَثَ","يُحْرِثُ","ulovni toliqtirmoq, ekishga yer bermoq"),
      dictionaryBob("VIII","احْتَرَثَ","يَحْتَرِثُ","dehqonchilik qilmoq")
    ],
    'فكه':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَكِهَ", "يَفْكَهُ", "xushchaqchaq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","فَكَّهَ","يُفَكِّهُ","meva bermoq, xursand qilmoq"),
      dictionaryBob("III","فَاكَهَ","يُفَاكِهُ","hazillashmoq"),
      dictionaryBob("V","تَفَكَّهَ","يَتَفَكَّهُ","meva yemoq, hayratlanmoq, afsuslanmoq")
    ],
    'نفذ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَفَذَ", "يَنْفُذُ", "o‘tib ketmoq, amalga oshmoq", bobMeanings.I],
      dictionaryBob("II","نَفَّذَ","يُنَفِّذُ","ijro etmoq"),
      dictionaryBob("IV","أَنْفَذَ","يُنْفِذُ","o‘tkazmoq"),
      dictionaryBob("VI","تَنَافَذَ","يَتَنَافَذُ","hukm uchun bir-biriga yetib bormoq")
    ],
    'طمث':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "طَمَثَ", "يَطْمِثُ", "qo‘l tekkizmoq, hayz ko‘rmoq", bobMeanings.I]
    ],
    'زجر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَجَرَ", "يَزْجُرُ", "qaytarmoq, po‘pisa qilmoq", bobMeanings.I],
      dictionaryBob("VII","انْزَجَرَ","يَنْزَجِرُ","qaytmoq, tiyilmoq"),
      dictionaryBob("VIII","ازْدَجَرَ","يَزْدَجِرُ","tiyilmoq, po‘pisa qilib qaytarmoq")
    ],
    'كدي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَدَى", "يَكْدِي", "xasislik qilmoq, kam bermoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "كَدِيَ", "يَكْدَى", "hidi ketmoq", bobMeanings.I],
      dictionaryBob("IV","أَكْدَى","يُكْدِي","qattiq yerga yetib qazishdan to‘xtamoq, berishdan to‘xtamoq")
    ],
    'ازف':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَزِفَ", "يَأْزَفُ", "yaqinlashmoq, shoshilmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D9%81/"]),
      dictionaryBob("IV","آزَفَ","يُؤْزِفُ","shoshirmoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D9%81/"]),
      dictionaryBob("VI","تَآزَفَ","يَتَآزَفُ","bir-biriga yaqinlashmoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D9%81/"])
    ],
    'مور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَارَ", "يَمُورُ", "to‘lqinlanib qimirlamoq", bobMeanings.I],
      dictionaryBob("IV","أَمَارَ","يُمِيرُ","to‘zg‘itmoq, oqizmoq"),
      dictionaryBob("V","تَمَوَّرَ","يَتَمَوَّرُ","chayqalmoq"),
      dictionaryBob("VII","اِنْمَارَ","يَنْمَارُ","(jun) to‘kilmoq")
    ],
    'دعع':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَعَّ", "يَدُعُّ", "qo‘pollik bilan itarmoq", bobMeanings.I],
      dictionaryBob("IV","أَدَعَّ","يُدِعُّ","oilasi ko‘paymoq")
    ],
    'الت':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "أَلَتَ", "يَأْلِتُ", "kamaytirmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/%D8%A3%D9%84%D8%AA/"]),
      dictionaryBob("IV","آلَتَ","يُؤْلِتُ","kamaytirmoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D9%84%D8%AA/"])
    ],
    'هجع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "هَجَعَ", "يَهْجَعُ", "kechasi uxlamoq", bobMeanings.I],
      dictionaryBob("II","هَجَّعَ","يُهَجِّعُ","qattiq uxlamoq"),
      dictionaryBob("IV","أَهْجَعَ","يُهْجِعُ","uxlatmoq, ochlikni bosmoq")
    ],
    'صكك':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَكَّ", "يَصُكُّ", "qattiq urmoq, itarmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَكَّ", "يَصَكُّ", "tizzalari bir-biriga urilmoq", bobMeanings.I],
      dictionaryBob("VIII","اِصْطَكَّ","يَصْطَكُّ","bir-biriga urilmoq")
    ],
    'فرش':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَرَشَ", "يَفْرُشُ", "yoymoq, to‘shamoq", bobMeanings.I],
      dictionaryBob("II","فَرَّشَ","يُفَرِّشُ","qanot qoqmoq, (ekin) yoyilmoq"),
      dictionaryBob("IV","أَفْرَشَ","يُفْرِشُ","to‘shak egasi bo‘lmoq, shox yoymoq"),
      dictionaryBob("V","تَفَرَّشَ","يَتَفَرَّشُ","qanot yoymoq"),
      dictionaryBob("VII","اِنْفَرَشَ","يَنْفَرِشُ","yoyilmoq"),
      dictionaryBob("VIII","اِفْتَرَشَ","يَفْتَرِشُ","to‘shab olmoq, yoyilmoq")
    ],
    'لفظ':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "لَفَظَ", "يَلْفِظُ", "og‘izdan chiqarmoq, aytmoq", bobMeanings.I],
      dictionaryBob("V","تَلَفَّظَ","يَتَلَفَّظُ","talaffuz qilmoq")
    ],
    'حيد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَادَ", "يَحِيدُ", "og‘ib ketmoq, qochmoq", bobMeanings.I],
      dictionaryBob("II","حَيَّدَ","يُحَيِّدُ","betaraf qilmoq"),
      dictionaryBob("III","حَايَدَ","يُحَايِدُ","chetlab o‘tmoq, betaraf qolmoq"),
      dictionaryBob("IV","أَحَادَ","يُحِيدُ","burib yubormoq")
    ],
    'نقب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَقَبَ", "يَنْقُبُ", "teshmoq, yer kezmoq, surishtirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَقِبَ", "يَنْقَبُ", "teshilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "نَقُبَ", "يَنْقُبُ", "boshliq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","نَقَّبَ","يُنَقِّبُ","chuqur izlamoq, yer kezmoq"),
      dictionaryBob("III","نَاقَبَ","يُنَاقِبُ","to‘satdan uchratmoq"),
      dictionaryBob("V","تَنَقَّبَ","يَتَنَقَّبُ","niqob tutmoq"),
      dictionaryBob("VIII","اِنْتَقَبَ","يَنْتَقِبُ","niqob tutmoq")
    ],
    'محن':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "مَحَنَ", "يَمْحَنُ", "sinamoq, qiynamoq", bobMeanings.I],
      dictionaryBob("II","مَحَّنَ","يُمَحِّنُ","terini yumshatmoq"),
      dictionaryBob("VIII","اِمْتَحَنَ","يَمْتَحِنُ","imtihon qilmoq, sinamoq")
    ],
    'نبز':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَبَزَ", "يَنْبِزُ", "ayblamoq, laqab qo‘ymoq", bobMeanings.I],
      dictionaryBob("II","نَبَّزَ","يُنَبِّزُ","ko‘p laqab qo‘ymoq"),
      dictionaryBob("VI","تَنَابَزَ","يَتَنَابَزُ","bir-birini laqab bilan chaqirmoq")
    ],
    'جسس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَسَّ", "يَجُسُّ", "qo‘l bilan ushlab ko‘rmoq, surishtirmoq", bobMeanings.I],
      dictionaryBob("V","تَجَسَّسَ","يَتَجَسَّسُ","josuslik qilmoq"),
      dictionaryBob("VIII","اِجْتَسَّ","يَجْتَسُّ","paypaslab ko‘rmoq")
    ],
    'غيب':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَابَ", "يَغِيبُ", "ko‘zdan yo‘qolmoq", bobMeanings.I],
      dictionaryBob("II","غَيَّبَ","يُغَيِّبُ","yashirmoq"),
      dictionaryBob("III","غَايَبَ","يُغَايِبُ","g‘oyibdan gapirmoq"),
      dictionaryBob("IV","أَغَابَ","يُغِيبُ","(ayolning) eri safarda bo‘lmoq"),
      dictionaryBob("V","تَغَيَّبَ","يَتَغَيَّبُ","yo‘q bo‘lmoq"),
      dictionaryBob("VIII","اِغْتَابَ","يَغْتَابُ","g‘iybat qilmoq")
    ],
    'ليت':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "لَاتَ", "يَلِيتُ", "kamaytirmoq, to‘smoq", bobMeanings.I],
      dictionaryBob("IV","أَلَاتَ","يُلِيتُ","kamaytirmoq, to‘sib qo‘ymoq")
    ],
    'وقر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَقَرَ", "يَقِرُ", "quloqni og‘ir qilmoq, vazmin o‘tirmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/%D9%88%D9%82%D8%B1/"]),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَقُرَ", "يَوْقُرُ", "vazmin, salobatli bo‘lmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/%D9%88%D9%82%D8%B1/"]),
      dictionaryBob("II","وَقَّرَ","يُوَقِّرُ","ulug‘lamoq, hurmat qilmoq").concat(["https://arabiclexicon.hawramani.com/%D9%88%D9%82%D8%B1/"]),
      dictionaryBob("IV","أَوْقَرَ","يُوقِرُ","og‘ir yuk ortmoq").concat(["https://arabiclexicon.hawramani.com/%D9%88%D9%82%D8%B1/"]),
      dictionaryBob("V","تَوَقَّرَ","يَتَوَقَّرُ","vazminlik qilmoq").concat(["https://arabiclexicon.hawramani.com/%D9%88%D9%82%D8%B1/"]),
      dictionaryBob("X","اِسْتَوْقَرَ","يَسْتَوْقِرُ","yukini og‘ir olmoq").concat(["https://arabiclexicon.hawramani.com/%D9%88%D9%82%D8%B1/"])
    ],
    'شغل':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "شَغَلَ", "يَشْغَلُ", "band qilmoq, egallamoq", bobMeanings.I],
      dictionaryBob("II","شَغَّلَ","يُشَغِّلُ","ishlatmoq, ish bermoq"),
      dictionaryBob("VI","تَشَاغَلَ","يَتَشَاغَلُ","o‘zini band ko‘rsatmoq"),
      dictionaryBob("VIII","اِشْتَغَلَ","يَشْتَغِلُ","ishlamoq, mashg‘ul bo‘lmoq")
    ],
    'ظفر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "ظَفَرَ", "يَظْفِرُ", "tirnog‘ini botirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ظَفِرَ", "يَظْفَرُ", "g‘alaba qozonmoq, qo‘lga kiritmoq", bobMeanings.I],
      dictionaryBob("II","ظَفَّرَ","يُظَفِّرُ","g‘olib qilmoq, (o‘simlik) nish urmoq"),
      dictionaryBob("IV","أَظْفَرَ","يُظْفِرُ","g‘olib qilmoq"),
      dictionaryBob("VI","تَظَافَرَ","يَتَظَافَرُ","o‘zaro yordamlashmoq")
    ],
    'ازر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "أَزَرَ", "يَأْزِرُ", "o‘rab olmoq, quvvat bermoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D8%B1/"]),
      dictionaryBob("II","أَزَّرَ","يُؤَزِّرُ","izor kiydirmoq, kuchaytirmoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D8%B1/"]),
      dictionaryBob("III","آزَرَ","يُؤَازِرُ","yordam bermoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D8%B1/"]),
      dictionaryBob("V","تَأَزَّرَ","يَتَأَزَّرُ","izor o‘ramoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D8%B1/"]),
      dictionaryBob("VI","تَآزَرَ","يَتَآزَرُ","bir-birini quvvatlamoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D8%B1/"]),
      dictionaryBob("VIII","اِئْتَزَرَ","يَأْتَزِرُ","izor kiymoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D8%B2%D8%B1/"])
    ],
    'وتر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَتَرَ", "يَتِرُ", "zarar yetkazmoq, kamaytirmoq", bobMeanings.I],
      dictionaryBob("II","وَتَّرَ","يُوَتِّرُ","yoy ipini tortmoq"),
      dictionaryBob("III","وَاتَرَ","يُوَاتِرُ","ketma-ket qilmoq"),
      dictionaryBob("IV","أَوْتَرَ","يُوتِرُ","vitr namozini o‘qimoq"),
      dictionaryBob("V","تَوَتَّرَ","يَتَوَتَّرُ","taranglashmoq"),
      dictionaryBob("VI","تَوَاتَرَ","يَتَوَاتَرُ","ketma-ket kelmoq")
    ],
    'حفو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَفَا", "يَحْفُو", "ikrom qilmoq, bermoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَفِيَ", "يَحْفَى", "yalangoyoq yurmoq", bobMeanings.I],
      dictionaryBob("III","حَافَى","يُحَافِي","tortishmoq"),
      dictionaryBob("IV","أَحْفَى","يُحْفِي","qistab so‘ramoq, tagidan qirqmoq"),
      dictionaryBob("V","تَحَفَّى","يَتَحَفَّى","mehribonlik ko‘rsatmoq"),
      dictionaryBob("VIII","اِحْتَفَى","يَحْتَفِي","yalangoyoq yurmoq, iliq kutib olmoq"),
      dictionaryBob("X","اِسْتَحْفَى","يَسْتَحْفِي","surishtirib so‘ramoq")
    ],
    'عيي':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَيِيَ", "يَعْيَا", "ojiz qolmoq, gapira olmaslik", bobMeanings.I],
      dictionaryBob("II","عَيَّا","يُعَيِّي","jumboqli gap aytmoq"),
      dictionaryBob("III","عَايَا","يُعَايِي","jumboq so‘ramoq"),
      dictionaryBob("IV","أَعْيَا","يُعْيِي","charchamoq, charchatmoq"),
      dictionaryBob("V","تَعَيَّا","يَتَعَيَّا","ishda ojiz qolmoq"),
      dictionaryBob("VI","تَعَايَا","يَتَعَايَا","o‘zini ojizga solmoq"),
      dictionaryBob("X","اِسْتَعْيَا","يَسْتَعْيِي","ishda ojizlik sezmoq")
    ],
    'غلي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَلَى", "يَغْلِي", "qaynamoq", bobMeanings.I],
      dictionaryBob("II","غَلَّى","يُغَلِّي","uzoqdan salom bermoq, qaynatmoq"),
      dictionaryBob("IV","أَغْلَى","يُغْلِي","qaynatmoq"),
      dictionaryBob("V","تَغَلَّى","يَتَغَلَّى","xushbo‘ylik surtmoq")
    ],
    'عتل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَتَلَ", "يَعْتُلُ", "qattiq sudramoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَتِلَ", "يَعْتَلُ", "yomonlikka shoshilmoq", bobMeanings.I],
      dictionaryBob("V","تَعَتَّلَ","يَتَعَتَّلُ","ergashib yurmoq"),
      dictionaryBob("VII","اِنْعَتَلَ","يَنْعَتِلُ","bo‘ysunib sudralmoq")
    ],
    'عشو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَشَا", "يَعْشُو", "kechasi yaxshi ko‘rmaslik, ko‘z yummoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَشِيَ", "يَعْشَى", "ko‘zi xiralashmoq", bobMeanings.I],
      dictionaryBob("II","عَشَّى","يُعَشِّي","kechki ovqat bermoq, muloyimlik qilmoq"),
      dictionaryBob("IV","أَعْشَى","يُعْشِي","kechki ovqat bermoq, ko‘zini xira qilmoq"),
      dictionaryBob("V","تَعَشَّى","يَتَعَشَّى","kechki ovqat yemoq"),
      dictionaryBob("VI","تَعَاشَى","يَتَعَاشَى","o‘zini ko‘rmaganga solmoq"),
      dictionaryBob("VIII","اِعْتَشَى","يَعْتَشِي","kechqurun yo‘lga chiqmoq"),
      dictionaryBob("X","اِسْتَعْشَى","يَسْتَعْشِي","hayron holda topmoq, o‘t yorug‘ida yo‘l topmoq")
    ],
    'اسف':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَسِفَ", "يَأْسَفُ", "qayg‘urmoq, afsuslanmoq", bobMeanings.I],
      dictionaryBob("IV","آسَفَ","يُؤْسِفُ","qayg‘uga solmoq, g‘azablantirmoq"),
      dictionaryBob("V","تَأَسَّفَ","يَتَأَسَّفُ","afsuslanmoq")
    ],
    'لذذ':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَذَّ", "يَلَذُّ", "mazali bo‘lmoq, lazzatlanmoq", bobMeanings.I],
      dictionaryBob("II","لَذَّذَ","يُلَذِّذُ","lazzat bermoq"),
      dictionaryBob("V","تَلَذَّذَ","يَتَلَذَّذُ","lazzat olmoq"),
      dictionaryBob("VI","تَلَاذَّ","يَتَلَاذُّ","bir-biridan lazzatlanmoq"),
      dictionaryBob("X","اِسْتَلَذَّ","يَسْتَلِذُّ","lazzatli topmoq")
    ],
    'برم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَرَمَ", "يَبْرُمُ", "arqonni eshmoq, puxtalamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَرِمَ", "يَبْرَمُ", "zerikmoq, bezor bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَبْرَمَ","يُبْرِمُ","puxta eshmoq, ishni qat’iy hal qilmoq"),
      dictionaryBob("V","تَبَرَّمَ","يَتَبَرَّمُ","zerikib noliymoq")
    ],
    'شرع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "شَرَعَ", "يَشْرَعُ", "joriy qilmoq, boshlamoq, suvga tushmoq", bobMeanings.I],
      dictionaryBob("II","شَرَّعَ","يُشَرِّعُ","qonun qilib bermoq, yo‘lni keng ochmoq"),
      dictionaryBob("IV","أَشْرَعَ","يُشْرِعُ","yo‘l ochmoq, suvga olib bormoq"),
      dictionaryBob("VIII","اِشْتَرَعَ","يَشْتَرِعُ","qonun joriy qilmoq, ergashmoq")
    ],
    'وبق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَبَقَ", "يَبِقُ", "halok bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "وَبِقَ", "يَوْبَقُ", "halok bo‘lmoq, qarzga botmoq", bobMeanings.I],
      ["I · 6-bob", "فَعِلَ", "يَفْعِلُ", "وَبِقَ", "يَبِقُ", "halok bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَوْبَقَ","يُوبِقُ","halok qilmoq"),
      dictionaryBob("X","اِسْتَوْبَقَ","يَسْتَوْبِقُ","halok bo‘lmoq")
    ],
    'صير':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "صَارَ", "يَصِيرُ", "bo‘lib qolmoq, qaytib bormoq", bobMeanings.I],
      dictionaryBob("II","صَيَّرَ","يُصَيِّرُ","bir holatga keltirmoq"),
      dictionaryBob("IV","أَصَارَ","يُصِيرُ","aylantirmoq"),
      dictionaryBob("V","تَصَيَّرَ","يَتَصَيَّرُ","o‘xshab ketmoq")
    ],
    'ستر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَتَرَ", "يَسْتُرُ", "yashirmoq, to‘smoq", bobMeanings.I],
      dictionaryBob("II","سَتَّرَ","يُسَتِّرُ","yaxshilab yashirmoq"),
      dictionaryBob("III","سَاتَرَ","يُسَاتِرُ","adovatini sezdirmaslik"),
      dictionaryBob("V","تَسَتَّرَ","يَتَسَتَّرُ","yashirinmoq"),
      dictionaryBob("VII","اِنْسَتَرَ","يَنْسَتِرُ","berkinmoq"),
      dictionaryBob("VIII","اِسْتَتَرَ","يَسْتَتِرُ","o‘ranib olmoq, yashirinmoq")
    ],
    'قيض':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَاضَ", "يَقِيضُ", "yorilmoq, yormoq", bobMeanings.I],
      dictionaryBob("II","قَيَّضَ","يُقَيِّضُ","taqdir qilib biriktirmoq"),
      dictionaryBob("III","قَايَضَ","يُقَايِضُ","molni molga almashmoq"),
      dictionaryBob("V","تَقَيَّضَ","يَتَقَيَّضُ","qulab tushmoq"),
      dictionaryBob("VI","تَقَايَضَ","يَتَقَايَضُ","o‘zaro mol almashmoq"),
      dictionaryBob("VII","اِنْقَاضَ","يَنْقَاضُ","qulamoq, yorilmoq"),
      dictionaryBob("VIII","اِقْتَاضَ","يَقْتَاضُ","tag-tomiri bilan yo‘qotmoq")
    ],
    'لغو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَغَا", "يَلْغُو", "bekor bo‘lmoq, behuda gapirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَغِيَ", "يَلْغَى", "behuda gapirmoq, berilib ketmoq", bobMeanings.I],
      dictionaryBob("III","لَاغَى","يُلَاغِي","hazillashmoq"),
      dictionaryBob("IV","أَلْغَى","يُلْغِي","bekor qilmoq"),
      dictionaryBob("X","اِسْتَلْغَى","يَسْتَلْغِي","gapirtirib ko‘rmoq")
    ],
    'فوض':[
      dictionaryBob("II","فَوَّضَ","يُفَوِّضُ","ishni birovga topshirmoq").concat(["https://arabiclexicon.hawramani.com/%D9%81%D9%88%D8%B6/"]),
      dictionaryBob("III","فَاوَضَ","يُفَاوِضُ","sheriklashmoq, muzokara qilmoq").concat(["https://arabiclexicon.hawramani.com/%D9%81%D9%88%D8%B6/"]),
      dictionaryBob("VI","تَفَاوَضَ","يَتَفَاوَضُ","mol-mulkda sherik bo‘lmoq, so‘zlashib olmoq").concat(["https://arabiclexicon.hawramani.com/%D9%81%D9%88%D8%B6/"])
    ],
    'سحب':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَحَبَ", "يَسْحَبُ", "yerda sudramoq", bobMeanings.I],
      dictionaryBob("IV","أَسْحَبَ","يُسْحِبُ","sudratmoq"),
      dictionaryBob("V","تَسَحَّبَ","يَتَسَحَّبُ","birovning haqqini o‘zlashtirmoq"),
      dictionaryBob("VII","اِنْسَحَبَ","يَنْسَحِبُ","chiqib ketmoq, chekinmoq")
    ],
    'سجر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَجَرَ", "يَسْجُرُ", "to‘lmoq, to‘ldirmoq, (tandirni) qizdirmoq", bobMeanings.I],
      dictionaryBob("II","سَجَّرَ","يُسَجِّرُ","to‘ldirmoq, suvni otiltirmoq"),
      dictionaryBob("III","سَاجَرَ","يُسَاجِرُ","do‘stlashmoq"),
      dictionaryBob("VII","اِنْسَجَرَ","يَنْسَجِرُ","to‘lmoq, ketma-ket kelmoq")
    ],
    'مرح':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَرِحَ", "يَمْرَحُ", "haddan quvonmoq, kerilib yurmoq", bobMeanings.I],
      dictionaryBob("II","مَرَّحَ","يُمَرِّحُ","toyni o‘rgatmoq, charmni yog‘lamoq"),
      dictionaryBob("IV","أَمْرَحَ","يُمْرِحُ","quvontirib yubormoq")
    ],
    'قشعر':[
      ["Ruboiy II", "تَفَعْلَلَ", "يَتَفَعْلَلُ", "تَقَشْعَرَ", "يَتَقَشْعَرُ", "badani junjikmoq", bobMeanings.I].concat(["https://www.arabicacademy.gov.eg/ar/search_engine/roots/%D9%82%D8%B4%D8%B9%D8%B1"])
    ],
    'كور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَارَ", "يَكُورُ", "tez yurmoq, yuk ko‘tarmoq", bobMeanings.I],
      dictionaryBob("II","كَوَّرَ","يُكَوِّرُ","o‘ramoq, dumaloq qilib bog‘lamoq"),
      dictionaryBob("IV","أَكَارَ","يُكِيرُ","xor tutmoq"),
      dictionaryBob("V","تَكَوَّرَ","يَتَكَوَّرُ","o‘ralmoq, to‘planmoq"),
      dictionaryBob("VIII","اِكْتَارَ","يَكْتَارُ","yiqitilmoq")
    ],
    'هيج':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "هَاجَ", "يَهِيجُ", "qo‘zg‘almoq, (o‘simlik) qurib sarg‘aymoq", bobMeanings.I],
      dictionaryBob("II","هَيَّجَ","يُهَيِّجُ","qo‘zg‘atmoq"),
      dictionaryBob("III","هَايَجَ","يُهَايِجُ","qo‘zg‘atib urushmoq"),
      dictionaryBob("IV","أَهَاجَ","يُهِيجُ","qo‘zg‘atmoq"),
      dictionaryBob("V","تَهَيَّجَ","يَتَهَيَّجُ","avj olmoq"),
      dictionaryBob("VI","تَهَايَجَ","يَتَهَايَجُ","urushga tashlanishmoq"),
      dictionaryBob("VIII","اِهْتَاجَ","يَهْتَاجُ","qo‘zg‘almoq")
    ],
    'شمز':[
      ["Ruboiy IV", "اِفْعَلَلَّ", "يَفْعَلِلُّ", "اِشْمَأَزَّ", "يَشْمَئِزُّ", "nafratlanmoq, ko‘ngli aynimoq", bobMeanings.I]
    ],
    'صعق':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَعِقَ", "يَصْعَقُ", "hushdan ketmoq, halok bo‘lmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/%D8%B5%D8%B9%D9%82/"]),
      dictionaryBob("IV","أَصْعَقَ","يُصْعِقُ","hushdan ketkazmoq").concat(["https://arabiclexicon.hawramani.com/%D8%B5%D8%B9%D9%82/"])
    ],
    'شرق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَرَقَ", "يَشْرُقُ", "(quyosh) chiqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَرِقَ", "يَشْرَقُ", "tiqilib qolmoq, aralashmoq", bobMeanings.I],
      dictionaryBob("II","شَرَّقَ","يُشَرِّقُ","sharqqa yurmoq"),
      dictionaryBob("IV","أَشْرَقَ","يُشْرِقُ","chiqib yoritmoq, nurlanmoq"),
      dictionaryBob("V","تَشَرَّقَ","يَتَشَرَّقُ","oftobda isinmoq"),
      dictionaryBob("VII","اِنْشَرَقَ","يَنْشَرِقُ","yorilmoq")
    ],
    'لوت':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَاتَ", "يَلُوتُ", "so‘ralmagan narsani aytib bermoq", bobMeanings.I],
      dictionaryBob("IV","أَلَاتَ","يُلِيتُ","haqidan kamaytirmoq")
    ],
    'سور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَارَ", "يَسُورُ", "sakramoq, tashlanmoq", bobMeanings.I],
      dictionaryBob("II","سَوَّرَ","يُسَوِّرُ","devor bilan o‘ramoq, bilaguzuk taqmoq"),
      dictionaryBob("III","سَاوَرَ","يُسَاوِرُ","ustiga tashlanmoq"),
      dictionaryBob("V","تَسَوَّرَ","يَتَسَوَّرُ","devor oshib o‘tmoq, bilaguzuk taqmoq"),
      dictionaryBob("VI","تَسَاوَرَ","يَتَسَاوَرُ","bir-biriga tashlanmoq")
    ],
    'شطط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَطَّ", "يَشُطُّ", "uzoqlashmoq, haddan oshmoq", bobMeanings.I],
      dictionaryBob("II","شَطَّطَ","يُشَطِّطُ","haddan juda oshirmoq"),
      dictionaryBob("III","شَاطَّ","يُشَاطُّ","adolatsizlikda yengmoq"),
      dictionaryBob("IV","أَشَطَّ","يُشِطُّ","uzoqlashmoq, haqdan og‘moq"),
      dictionaryBob("VIII","اِشْتَطَّ","يَشْتَطُّ","uzoqlashmoq, hukmda haddan oshmoq")
    ],
    'حنث':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَنِثَ", "يَحْنَثُ", "qasamini buzmoq", bobMeanings.I],
      dictionaryBob("II","حَنَّثَ","يُحَنِّثُ","qasamini buzdirmoq"),
      dictionaryBob("IV","أَحْنَثَ","يُحْنِثُ","qasamini buzdirmoq"),
      dictionaryBob("V","تَحَنَّثَ","يَتَحَنَّثُ","ibodat qilmoq, gunohdan chiqishga intilmoq")
    ],
    'نزف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَزَفَ", "يَنْزِفُ", "tugab qolmoq, qonini oqizmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْزَفَ","يُنْزِفُ","hech narsasi qolmamoq"),
      dictionaryBob("X","اِسْتَنْزَفَ","يَسْتَنْزِفُ","oxirigacha sarflab tugatmoq")
    ],
    'روغ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَاغَ", "يَرُوغُ", "pisib burilmoq, aylanma qilmoq", bobMeanings.I],
      dictionaryBob("II","رَوَّغَ","يُرَوِّغُ","taomni yog‘ bilan shimdirmoq"),
      dictionaryBob("III","رَاوَغَ","يُرَاوِغُ","aldab chalg‘itmoq"),
      dictionaryBob("IV","أَرَاغَ","يُرِيغُ","aldamoq, istamoq"),
      dictionaryBob("V","تَرَوَّغَ","يَتَرَوَّغُ","(ulov) yerda ag‘anamoq"),
      dictionaryBob("VI","تَرَاوَغَ","يَتَرَاوَغُ","bir-birini aldamoq"),
      dictionaryBob("VIII","اِرْتَاغَ","يَرْتَاغُ","istab izlamoq")
    ],
    'زفف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَفَّ", "يَزُفُّ", "kelinni uzatmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "زَفَّ", "يَزَفُّ", "(qush) patli bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَزَفَّ","يُزِفُّ","tezlamoq"),
      dictionaryBob("X","اِسْتَزَفَّ","يَسْتَزِفُّ","yengiltak qilmoq")
    ],
    'تلل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "تَلَّ", "يَتُلُّ", "yiqilmoq, yiqitmoq", bobMeanings.I],
      dictionaryBob("II","تَلَّلَ","يُتَلِّلُ","yerga urmoq"),
      dictionaryBob("IV","أَتَلَّ","يُتِلُّ","(suvni) to‘kmoq")
    ],
    'ابق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَبَقَ", "يَأْبُقُ", "(qul) qochib ketmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَبِقَ", "يَأْبَقُ", "(qul) qochib ketmoq", bobMeanings.I],
      dictionaryBob("V","تَأَبَّقَ","يَتَأَبَّقُ","yashirinmoq, inkor qilmoq")
    ],
    'سهم':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَهَمَ", "يَسْهَمُ", "rangi o‘zgarmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "سَهُمَ", "يَسْهُمُ", "ozib rangi o‘chmoq", bobMeanings.I],
      dictionaryBob("II","سَهَّمَ","يُسَهِّمُ","o‘q shaklida naqshlamoq"),
      dictionaryBob("III","سَاهَمَ","يُسَاهِمُ","qur’a tashlashmoq"),
      dictionaryBob("IV","أَسْهَمَ","يُسْهِمُ","qur’a solmoq, ulush bermoq"),
      dictionaryBob("VI","تَسَاهَمَ","يَتَسَاهَمُ","o‘zaro qur’a tashlamoq"),
      dictionaryBob("VIII","اِسْتَهَمَ","يَسْتَهِمُ","o‘zaro qur’a tashlamoq")
    ],
    'لقم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَقَمَ", "يَلْقُمُ", "yo‘lning og‘zini to‘smoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَقِمَ", "يَلْقَمُ", "tez yutmoq", bobMeanings.I],
      dictionaryBob("II","لَقَّمَ","يُلَقِّمُ","luqma tutqazmoq"),
      dictionaryBob("IV","أَلْقَمَ","يُلْقِمُ","luqma yedirmoq"),
      dictionaryBob("V","تَلَقَّمَ","يَتَلَقَّمُ","yutmoq"),
      dictionaryBob("VIII","اِلْتَقَمَ","يَلْتَقِمُ","yutib yubormoq")
    ],
    'مسخ':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "مَسَخَ", "يَمْسَخُ", "suratini xunukka o‘zgartirmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "مَسُخَ", "يَمْسُخُ", "(taom) bemaza bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَمْسَخَ","يُمْسِخُ","(shish) qaytmoq"),
      dictionaryBob("VIII","اِمْتَسَخَ","يَمْتَسِخُ","qilichni sug‘urmoq")
    ],
    'بور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَارَ", "يَبُورُ", "halok bo‘lmoq, kasodga uchramoq", bobMeanings.I],
      dictionaryBob("II","بَوَّرَ","يُبَوِّرُ","yerni ekmay qoldirmoq"),
      dictionaryBob("IV","أَبَارَ","يُبِيرُ","halok qilmoq"),
      dictionaryBob("VIII","اِبْتَارَ","يَبْتَارُ","sinab bilmoq")
    ],
    'مزق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "مَزَقَ", "يَمْزِقُ", "yirtmoq", bobMeanings.I],
      dictionaryBob("II","مَزَّقَ","يُمَزِّقُ","parcha-parcha qilmoq"),
      dictionaryBob("III","مَازَقَ","يُمَازِقُ","yugurishda o‘zishga urinmoq"),
      dictionaryBob("V","تَمَزَّقَ","يَتَمَزَّقُ","yirtilib parchalanmoq")
    ],
    'اوب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "آبَ", "يَؤُوبُ", "qaytmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/%D8%A3%D9%88%D8%A8/"]),
      dictionaryBob("II","أَوَّبَ","يُؤَوِّبُ","(tasbehni) qaytarmoq, kun bo‘yi yo‘l yurmoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D9%88%D8%A8/"]),
      dictionaryBob("III","آوَبَ","يُؤَاوِبُ","yurishda bahslashmoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D9%88%D8%A8/"]),
      dictionaryBob("V","تَأَوَّبَ","يَتَأَوَّبُ","kechasi kelmoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D9%88%D8%A8/"]),
      dictionaryBob("VIII","اِئْتَابَ","يَأْتَابُ","qaytib kelmoq").concat(["https://arabiclexicon.hawramani.com/%D8%A3%D9%88%D8%A8/"])
    ],
    'عمد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَمَدَ", "يَعْمِدُ", "tirgak bilan tiklamoq, qasd qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَمِدَ", "يَعْمَدُ", "(o‘rkach) shishmoq", bobMeanings.I],
      dictionaryBob("II","عَمَّدَ","يُعَمِّدُ","ustun bilan tikmoq"),
      dictionaryBob("IV","أَعْمَدَ","يُعْمِدُ","tirgak qo‘ymoq"),
      dictionaryBob("V","تَعَمَّدَ","يَتَعَمَّدُ","qasddan qilmoq"),
      dictionaryBob("VI","تَعَامَدَ","يَتَعَامَدُ","tik burchak hosil qilmoq"),
      dictionaryBob("VII","اِنْعَمَدَ","يَنْعَمِدُ","tirgakka tayanib turmoq"),
      dictionaryBob("VIII","اِعْتَمَدَ","يَعْتَمِدُ","suyanmoq, tayanmoq")
    ],
    'سلق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَلَقَ", "يَسْلُقُ", "baqirmoq, til bilan ozor bermoq, qaynatmoq", bobMeanings.I],
      dictionaryBob("IV","أَسْلَقَ","يُسْلِقُ","bo‘ri ovlamoq"),
      dictionaryBob("V","تَسَلَّقَ","يَتَسَلَّقُ","devorga tirmashib chiqmoq"),
      dictionaryBob("VII","اِنْسَلَقَ","يَنْسَلِقُ","(til) po‘st tashlamoq")
    ],
    'اسر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "أَسَرَ", "يَأْسِرُ", "bog‘lamoq, asir olmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَسِرَ", "يَأْسَرُ", "(siydik) tutilib qolmoq", bobMeanings.I],
      dictionaryBob("X","اِسْتَأْسَرَ","يَسْتَأْسِرُ","asirlikka taslim bo‘lmoq")
    ],
    'خضع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "خَضَعَ", "يَخْضَعُ", "bo‘ysunmoq, bosh egmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَضِعَ", "يَخْضَعُ", "bo‘yin egik bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَضَّعَ","يُخَضِّعُ","go‘shtni to‘g‘ramoq"),
      dictionaryBob("III","خَاضَعَ","يُخَاضِعُ","mayin so‘zlashmoq"),
      dictionaryBob("IV","أَخْضَعَ","يُخْضِعُ","bo‘ysundirmoq"),
      dictionaryBob("V","تَخَضَّعَ","يَتَخَضَّعُ","o‘zini kamtar ko‘rsatmoq, yolvormoq"),
      dictionaryBob("VIII","اِخْتَضَعَ","يَخْتَضِعُ","bo‘ysunmoq")
    ],
    'برج':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَرَجَ", "يَبْرُجُ", "ko‘tarilib ko‘rinmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَرِجَ", "يَبْرَجُ", "(ko‘z) katta va chiroyli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","بَرَّجَ","يُبَرِّجُ","burj qurmoq, bezamoq"),
      dictionaryBob("IV","أَبْرَجَ","يُبْرِجُ","burj qurmoq"),
      dictionaryBob("V","تَبَرَّجَ","يَتَبَرَّجُ","bezanib o‘zini ko‘rsatmoq")
    ],
    'زوج':[
      dictionaryBob("II","زَوَّجَ","يُزَوِّجُ","juftlamoq, uylantirmoq"),
      dictionaryBob("III","زَاوَجَ","يُزَاوِجُ","juftlashtirmoq"),
      dictionaryBob("IV","أَزْوَجَ","يُزْوِجُ","qo‘shmoq, juftlamoq"),
      dictionaryBob("V","تَزَوَّجَ","يَتَزَوَّجُ","uylanmoq"),
      dictionaryBob("VI","تَزَاوَجَ","يَتَزَاوَجُ","juft bo‘lmoq"),
      dictionaryBob("VIII","اِزْدَوَجَ","يَزْدَوِجُ","juftlashmoq")
    ],
    'ودع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "وَدَعَ", "يَدَعُ", "tashlamoq, tinch bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَدُعَ", "يَوْدُعُ", "osoyishta bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَدَّعَ","يُوَدِّعُ","xayrlashmoq"),
      dictionaryBob("III","وَادَعَ","يُوَادِعُ","yarashmoq"),
      dictionaryBob("IV","أَوْدَعَ","يُودِعُ","omonatga bermoq"),
      dictionaryBob("V","تَوَدَّعَ","يَتَوَدَّعُ","xayrlashmoq"),
      dictionaryBob("VI","تَوَادَعَ","يَتَوَادَعُ","bir-biri bilan xayrlashmoq"),
      dictionaryBob("VIII","اِتَّدَعَ","يَتَّدِعُ","osoyishta turmoq"),
      dictionaryBob("X","اِسْتَوْدَعَ","يَسْتَوْدِعُ","omonat topshirmoq")
    ],
    'دنو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَنَا", "يَدْنُو", "yaqin bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "دَنِيَ", "يَدْنَى", "past, xasis bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","دَنَّى","يُدَنِّي","yaqinlashtirmoq"),
      dictionaryBob("III","دَانَى","يُدَانِي","yaqin bo‘lmoq"),
      dictionaryBob("IV","أَدْنَى","يُدْنِي","yaqinlashtirmoq"),
      dictionaryBob("V","تَدَنَّى","يَتَدَنَّى","asta yaqinlashmoq"),
      dictionaryBob("VI","تَدَانَى","يَتَدَانَى","bir-biriga yaqinlashmoq"),
      dictionaryBob("X","اِسْتَدْنَى","يَسْتَدْنِي","yaqinlashishni so‘ramoq")
    ],
    'شفق':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَفِقَ", "يَشْفَقُ", "qo‘rqib ehtiyot bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَشْفَقَ","يُشْفِقُ","qo‘rqmoq, rahm qilmoq")
    ],
    'جفو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَفَا", "يَجْفُو", "yopishmay turmoq, yiroq bo‘lmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "جَفَى", "يَجْفِي", "sabzavotni ildizi bilan yulmoq, tashlamoq", bobMeanings.I],
      dictionaryBob("III","جَافَى","يُجَافِي","uzoqlashtirmoq"),
      dictionaryBob("IV","أَجْفَى","يُجْفِي","uzoqlashtirmoq, (ulovni) charchatib qo‘ymoq"),
      dictionaryBob("VI","تَجَافَى","يَتَجَافَى","o‘rnidan ko‘tarilib yiroqlashmoq"),
      dictionaryBob("VIII","اِجْتَفَى","يَجْتَفِي","joyidan olib tashlamoq"),
      dictionaryBob("X","اِسْتَجْفَى","يَسْتَجْفِي","qo‘pol sanamoq")
    ],
    'صعر':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَعِرَ", "يَصْعَرُ", "bo‘yni yoki yuzi bir yonga qiyshaymoq", bobMeanings.I],
      dictionaryBob("II","صَعَّرَ","يُصَعِّرُ","kibrlanib yuzini burmoq"),
      dictionaryBob("III","صَاعَرَ","يُصَاعِرُ","yuzini burmoq"),
      dictionaryBob("IV","أَصْعَرَ","يُصْعِرُ","kibr bilan yuzini burmoq"),
      dictionaryBob("V","تَصَعَّرَ","يَتَصَعَّرُ","yuzini burib kibrlanmoq"),
      dictionaryBob("VI","تَصَاعَرَ","يَتَصَاعَرُ","yuzini burib olmoq"),
      dictionaryBob("IX","اِصْعَرَّ","يَصْعَرُّ","juda tez yurmoq")
    ],
    'قصد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَصَدَ", "يَقْصِدُ", "to‘g‘ri bo‘lmoq, mo‘tadil bo‘lmoq, qasd qilmoq", bobMeanings.I],
      dictionaryBob("II","قَصَّدَ","يُقَصِّدُ","she’rni sayqallamoq"),
      dictionaryBob("IV","أَقْصَدَ","يُقْصِدُ","(o‘q) nishonga tegmoq"),
      dictionaryBob("V","تَقَصَّدَ","يَتَقَصَّدُ","sinib parchalanmoq"),
      dictionaryBob("VII","اِنْقَصَدَ","يَنْقَصِدُ","sinmoq"),
      dictionaryBob("VIII","اِقْتَصَدَ","يَقْتَصِدُ","tejamkor va mo‘tadil bo‘lmoq")
    ],
    'سبغ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَبَغَ", "يَسْبُغُ", "to‘liq va keng bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَسْبَغَ","يُسْبِغُ","to‘liq va mo‘l qilmoq")
    ],
    'بلس':[
      dictionaryBob("IV","أَبْلَسَ","يُبْلِسُ","hayratdan yoki hujjati qolmay jim qolmoq")
    ],
    'حبر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَبَرَ", "يَحْبُرُ", "shodlantirmoq, ne’matlantirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَبِرَ", "يَحْبَرُ", "shodlanmoq, yashnamoq", bobMeanings.I],
      dictionaryBob("II","حَبَّرَ","يُحَبِّرُ","bezamoq, chiroyli qilmoq"),
      dictionaryBob("IV","أَحْبَرَ","يُحْبِرُ","(yer) yashnamoq, shodlantirmoq")
    ],
    'مسو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَسَا", "يَمْسُو", "va’da berib kechiktirmoq", bobMeanings.I],
      dictionaryBob("II","مَسَّى","يُمَسِّي","kechki salom bermoq"),
      dictionaryBob("III","مَاسَى","يُمَاسِي","masxara qilmoq"),
      dictionaryBob("IV","أَمْسَى","يُمْسِي","kechga kirmoq"),
      dictionaryBob("VIII","اِمْتَسَى","يَمْتَسِي","bor narsani butunlay olmoq")
    ],
    'مهد':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "مَهَدَ", "يَمْهَدُ", "to‘shak solmoq, hozirlamoq", bobMeanings.I],
      dictionaryBob("II","مَهَّدَ","يُمَهِّدُ","tekislab tayyorlamoq"),
      dictionaryBob("V","تَمَهَّدَ","يَتَمَهَّدُ","o‘rnashmoq, osonlashmoq"),
      dictionaryBob("VIII","اِمْتَهَدَ","يَمْتَهِدُ","(o‘rkach) yoyilib ko‘tarilmoq, o‘zi uchun qozonmoq"),
      dictionaryBob("X","اِسْتَمْهَدَ","يَسْتَمْهِدُ","to‘shak solmoq")
    ],
    'خطط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَطَّ", "يَخُطُّ", "yozmoq, chiziq tortmoq", bobMeanings.I],
      dictionaryBob("II","خَطَّطَ","يُخَطِّطُ","chiziqlar bilan bo‘lmoq, rejalamoq"),
      dictionaryBob("VIII","اِخْتَطَّ","يَخْتَطُّ","chizib belgilamoq")
    ],
    'وكز':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَكَزَ", "يَكِزُ", "musht tushirmoq, turtmoq", bobMeanings.I],
      dictionaryBob("V","تَوَكَّزَ","يَتَوَكَّزُ","hozirlanmoq, suyanmoq")
    ],
    'صرخ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَرَخَ", "يَصْرُخُ", "qattiq baqirmoq", bobMeanings.I],
      dictionaryBob("II","صَرَّخَ","يُصَرِّخُ","juda qattiq baqirmoq"),
      dictionaryBob("IV","أَصْرَخَ","يُصْرِخُ","yordamga yetib kelmoq"),
      dictionaryBob("V","تَصَرَّخَ","يَتَصَرَّخُ","zo‘rma-zo‘raki baqirmoq"),
      dictionaryBob("VI","تَصَارَخَ","يَتَصَارَخُ","birgalikda faryod qilmoq"),
      dictionaryBob("VIII","اِصْطَرَخَ","يَصْطَرِخُ","faryod qilmoq"),
      dictionaryBob("X","اِسْتَصْرَخَ","يَسْتَصْرِخُ","yordamga chaqirmoq")
    ],
    'ذود':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ذَادَ", "يَذُودُ", "haydab qaytarmoq, himoya qilmoq", bobMeanings.I],
      dictionaryBob("II","ذَوَّدَ","يُذَوِّدُ","qattiq haydamoq"),
      dictionaryBob("IV","أَذَادَ","يُذِيدُ","haydashga yordam bermoq")
    ],
    'صدر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَدَرَ", "يَصْدُرُ", "chiqmoq, e’lon qilinmoq", bobMeanings.I],
      dictionaryBob("II","صَدَّرَ","يُصَدِّرُ","oldinga o‘tkazmoq, so‘zboshi yozmoq"),
      dictionaryBob("III","صَادَرَ","يُصَادِرُ","musodara qilmoq"),
      dictionaryBob("IV","أَصْدَرَ","يُصْدِرُ","chiqarmoq, qaytarmoq"),
      dictionaryBob("V","تَصَدَّرَ","يَتَصَدَّرُ","to‘rda o‘tirmoq"),
      dictionaryBob("X","اِسْتَصْدَرَ","يَسْتَصْدِرُ","chiqarilishini so‘ramoq")
    ],
    'اجر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَجَرَ", "يَأْجُرُ", "yollanib ishlamoq, mukofotlamoq", bobMeanings.I],
      dictionaryBob("II","أَجَّرَ","يُؤَجِّرُ","ijaraga bermoq"),
      dictionaryBob("III","آجَرَ","يُؤَاجِرُ","yollamoq"),
      dictionaryBob("IV","آجَرَ","يُؤْجِرُ","ijaraga bermoq"),
      dictionaryBob("VIII","اِئْتَجَرَ","يَأْتَجِرُ","savob talab qilmoq"),
      dictionaryBob("X","اِسْتَأْجَرَ","يَسْتَأْجِرُ","yollamoq, ijaraga olmoq")
    ],
    'بطر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَطَرَ", "يَبْطُرُ", "yormoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَطِرَ", "يَبْطَرُ", "hovliqib, kibrlanib ketmoq", bobMeanings.I],
      dictionaryBob("IV","أَبْطَرَ","يُبْطِرُ","hovliqtirib yubormoq")
    ],
    'نوا':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَاءَ", "يَنُوءُ", "og‘ir yuk bilan zo‘rg‘a turmoq", bobMeanings.I],
      dictionaryBob("III","نَاوَأَ","يُنَاوِئُ","dushmanlik qilmoq"),
      dictionaryBob("IV","أَنَاءَ","يُنِيءُ","(osmon) bulut bilan qoplanmoq"),
      dictionaryBob("X","اِسْتَنَاءَ","يَسْتَنِيءُ","hadya so‘ramoq")
    ],
    'وزع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "وَزَعَ", "يَزَعُ", "tiyib turmoq", bobMeanings.I],
      dictionaryBob("II","وَزَّعَ","يُوَزِّعُ","taqsimlamoq, tarqatmoq"),
      dictionaryBob("III","وَازَعَ","يُوَازِعُ","to‘sqinlik qilmoq"),
      dictionaryBob("IV","أَوْزَعَ","يُوزِعُ","rag‘batlantirmoq, ilhom bermoq"),
      dictionaryBob("V","تَوَزَّعَ","يَتَوَزَّعُ","o‘zaro bo‘lib olmoq"),
      dictionaryBob("VIII","اِتَّزَعَ","يَتَّزِعُ","tiyilmoq"),
      dictionaryBob("X","اِسْتَوْزَعَ","يَسْتَوْزِعُ","ilhom so‘ramoq")
    ],
    'حطم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَطَمَ", "يَحْطِمُ", "sindirmoq, ezmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَطِمَ", "يَحْطَمُ", "qarilikdan ozib ketmoq", bobMeanings.I],
      dictionaryBob("II","حَطَّمَ","يُحَطِّمُ","parchalab tashlamoq"),
      dictionaryBob("IV","أَحْطَمَ","يُحْطِمُ","(yer) quruq xasga to‘lmoq"),
      dictionaryBob("V","تَحَطَّمَ","يَتَحَطَّمُ","parchalanmoq"),
      dictionaryBob("VII","اِنْحَطَمَ","يَنْحَطِمُ","tiqilishib yopirilmoq")
    ],
    'بسم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَسَمَ", "يَبْسِمُ", "jilmaymoq", bobMeanings.I],
      dictionaryBob("V","تَبَسَّمَ","يَتَبَسَّمُ","tabassum qilmoq"),
      dictionaryBob("VIII","اِبْتَسَمَ","يَبْتَسِمُ","kulimsiramoq")
    ],
    'ردف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَدَفَ", "يَرْدُفُ", "ortiga mingashmoq, ergashmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَدِفَ", "يَرْدَفُ", "ortidan yetib kelmoq", bobMeanings.I],
      dictionaryBob("III","رَادَفَ","يُرَادِفُ","mingashuvchiga ko‘nmoq"),
      dictionaryBob("IV","أَرْدَفَ","يُرْدِفُ","ortiga mingashtirmoq, ketma-ket kelmoq"),
      dictionaryBob("V","تَرَدَّفَ","يَتَرَدَّفُ","ortidan ergashmoq"),
      dictionaryBob("VI","تَرَادَفَ","يَتَرَادَفُ","ketma-ket kelmoq"),
      dictionaryBob("VIII","اِرْتَدَفَ","يَرْتَدِفُ","ortiga mingashmoq"),
      dictionaryBob("X","اِسْتَرْدَفَ","يَسْتَرْدِفُ","mingashtirishni so‘ramoq")
    ],
    'فزع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "فَزَعَ", "يَفْزَعُ", "cho‘chib tisarilmoq, yordamga bormoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَزِعَ", "يَفْزَعُ", "qo‘rqmoq", bobMeanings.I],
      dictionaryBob("II","فَزَّعَ","يُفَزِّعُ","qo‘rqitmoq"),
      dictionaryBob("IV","أَفْزَعَ","يُفْزِعُ","qo‘rqitmoq, yordam bermoq")
    ],
    'تقن':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "تَقِنَ", "يَتْقَنُ", "mohir bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","تَقَّنَ","يُتَقِّنُ","yerni loyqa suv bilan o‘g‘itlamoq"),
      dictionaryBob("IV","أَتْقَنَ","يُتْقِنُ","puxta qilmoq"),
      dictionaryBob("V","تَتَقَّنَ","يَتَتَقَّنُ","(quduqdan) loy chiqmoq")
    ],
    'كبب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَبَّ", "يَكُبُّ", "yuztuban tashlamoq", bobMeanings.I],
      dictionaryBob("II","كَبَّبَ","يُكَبِّبُ","kalava qilib o‘ramoq"),
      dictionaryBob("IV","أَكَبَّ","يُكِبُّ","yuztuban yiqilmoq, berilib shug‘ullanmoq"),
      dictionaryBob("V","تَكَبَّبَ","يَتَكَبَّبُ","g‘ujlanib qolmoq"),
      dictionaryBob("VI","تَكَابَّ","يَتَكَابُّ","tiqilishmoq"),
      dictionaryBob("VII","اِنْكَبَّ","يَنْكَبُّ","mukka tushmoq")
    ],
    'حصحص':[
      ["Ruboiy II", "تَفَعْلَلَ", "يَتَفَعْلَلُ", "تَحَصْحَصَ", "يَتَحَصْحَصُ", "yerga yopishib tekislanmoq", bobMeanings.I].concat(["https://www.arabicacademy.gov.eg/ar/search_engine/roots/%D8%AD%D8%B5%D8%AD%D8%B5"])
    ],
    'كبكب':[
      ["Ruboiy II", "تَفَعْلَلَ", "يَتَفَعْلَلُ", "تَكَبْكَبَ", "يَتَكَبْكَبُ", "shovqin bilan to‘planmoq", bobMeanings.I].concat(["https://www.arabicacademy.gov.eg/ar/search_engine/roots/%D9%83%D8%A8%D9%83%D8%A8"])
    ],
    'فرر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَرَّ", "يَفُرُّ", "yoshini bilish uchun hayvon tishini ochib ko‘rmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَرَّ", "يَفِرُّ", "qochmoq", bobMeanings.I],
      dictionaryBob("III","فَارَّ","يُفَارُّ","bir-birining ahvolini surishtirmoq"),
      dictionaryBob("IV","أَفَرَّ","يُفِرُّ","qochirmoq"),
      dictionaryBob("VI","تَفَارَّ","يَتَفَارُّ","bir-biridan qochishmoq"),
      dictionaryBob("VIII","اِفْتَرَّ","يَفْتَرُّ","jilmaymoq, yaraqlamoq")
    ],
    'فلق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَلَقَ", "يَفْلِقُ", "yormoq", bobMeanings.I],
      dictionaryBob("II","فَلَّقَ","يُفَلِّقُ","qattiq yormoq"),
      dictionaryBob("IV","أَفْلَقَ","يُفْلِقُ","hayratlanarli ish ko‘rsatmoq"),
      dictionaryBob("V","تَفَلَّقَ","يَتَفَلَّقُ","yorilib ketmoq"),
      dictionaryBob("VII","اِنْفَلَقَ","يَنْفَلِقُ","yorilmoq"),
      dictionaryBob("VIII","اِفْتَلَقَ","يَفْتَلِقُ","semirmoq, to‘lishmoq")
    ],
    'زلف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَلَفَ", "يَزْلُفُ", "yaqinlashmoq, yaqinlashtirmoq", bobMeanings.I],
      dictionaryBob("II","زَلَّفَ","يُزَلِّفُ","gapga qo‘shib oshirmoq"),
      dictionaryBob("IV","أَزْلَفَ","يُزْلِفُ","yaqinlashtirmoq, to‘plamoq"),
      dictionaryBob("V","تَزَلَّفَ","يَتَزَلَّفُ","yaqinlashishga intilmoq"),
      dictionaryBob("VIII","اِزْدَلَفَ","يَزْدَلِفُ","yaqinlashmoq")
    ],
    'مرض':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَرِضَ", "يَمْرَضُ", "kasal bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","مَرَّضَ","يُمَرِّضُ","bemorni parvarish qilmoq"),
      dictionaryBob("III","مَارَضَ","يُمَارِضُ","fikrida o‘zini aldamoq"),
      dictionaryBob("IV","أَمْرَضَ","يُمْرِضُ","kasalmand bo‘lib qolmoq"),
      dictionaryBob("VI","تَمَارَضَ","يَتَمَارَضُ","o‘zini kasallikka solmoq")
    ],
    'عبث':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَبَثَ", "يَعْبِثُ", "aralashtirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَبِثَ", "يَعْبَثُ", "behuda ish qilmoq", bobMeanings.I],
      dictionaryBob("III","عَابَثَ","يُعَابِثُ","hazillashmoq")
    ],
    'هيم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "هَامَ", "يَهِيمُ", "sarson kezmoq", bobMeanings.I],
      dictionaryBob("II","هَيَّمَ","يُهَيِّمُ","ishqqa giriftor qilmoq"),
      dictionaryBob("V","تَهَيَّمَ","يَتَهَيَّمُ","chiroyli yurmoq"),
      dictionaryBob("VIII","اِهْتَامَ","يَهْتَامُ","o‘zi uchun chora izlab topmoq")
    ],
    'رتل':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَتِلَ", "يَرْتَلُ", "tekis va chiroyli tizilmoq", bobMeanings.I],
      dictionaryBob("II","رَتَّلَ","يُرَتِّلُ","dona-dona o‘qimoq"),
      dictionaryBob("V","تَرَتَّلَ","يَتَرَتَّلُ","shoshmay gapirmoq")
    ],
    'مرج':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَرَجَ", "يَمْرُجُ", "aralashtirmoq, qo‘yib yubormoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَرِجَ", "يَمْرَجُ", "aralashib ketmoq", bobMeanings.I],
      dictionaryBob("IV","أَمْرَجَ","يُمْرِجُ","qo‘shmoq, o‘tlovga qo‘yib yubormoq")
    ],
    'قتر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَتَرَ", "يَقْتُرُ", "xasislik qilmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَتَرَ", "يَقْتِرُ", "ro‘zg‘orni tor qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَتِرَ", "يَقْتَرُ", "(go‘sht) hid taratmoq", bobMeanings.I],
      dictionaryBob("II","قَتَّرَ","يُقَتِّرُ","qisib xarjlamoq"),
      dictionaryBob("IV","أَقْتَرَ","يُقْتِرُ","kambag‘allashmoq"),
      dictionaryBob("V","تَقَتَّرَ","يَتَقَتَّرُ","g‘azablanib shaylanmoq"),
      dictionaryBob("VI","تَقَاتَرَ","يَتَقَاتَرُ","bir-birini aldamoq"),
      dictionaryBob("VIII","اِقْتَتَرَ","يَقْتَتِرُ","ovchi pistaga berkinmoq")
    ],
    'زني':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "زَنَى", "يَزْنِي", "zino qilmoq", bobMeanings.I],
      dictionaryBob("II","زَنَّى","يُزَنِّي","zinoga undamoq"),
      dictionaryBob("III","زَانَى","يُزَانِي","zino qilmoq"),
      dictionaryBob("IV","أَزْنَى","يُزْنِي","zinoga undamoq")
    ],
    'عبا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "عَبَأَ", "يَعْبَأُ", "tayyorlamoq, e’tibor bermoq", bobMeanings.I],
      dictionaryBob("II","عَبَّأَ","يُعَبِّئُ","saflamoq, qadoqlamoq"),
      dictionaryBob("VIII","اِعْتَبَأَ","يَعْتَبِئُ","egallab olmoq")
    ],
    'جلد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "جَلَدَ", "يَجْلِدُ", "darra urmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَلِدَ", "يَجْلَدُ", "(yerga) qirov tushmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "جَلُدَ", "يَجْلُدُ", "chidamli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","جَلَّدَ","يُجَلِّدُ","muqovalamoq"),
      dictionaryBob("III","جَالَدَ","يُجَالِدُ","qilichlashmoq"),
      dictionaryBob("IV","أَجْلَدَ","يُجْلِدُ","majbur qilmoq"),
      dictionaryBob("V","تَجَلَّدَ","يَتَجَلَّدُ","o‘zini bardoshli tutmoq"),
      dictionaryBob("VI","تَجَالَدَ","يَتَجَالَدُ","o‘zaro urishmoq"),
      dictionaryBob("VIII","اِجْتَلَدَ","يَجْتَلِدُ","zarbalashmoq")
    ],
    'شيع':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "شَاعَ", "يَشِيعُ", "yoyilmoq", bobMeanings.I],
      dictionaryBob("IV","أَشَاعَ","يُشِيعُ","tarqatmoq")
    ],
    'غضض':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَضَّ", "يَغُضُّ", "ko‘zni tiymoq, pasaytirmoq", bobMeanings.I],
      dictionaryBob("II","غَضَّضَ","يُغَضِّضُ","yangi narsa yemoq"),
      dictionaryBob("IV","أَغَضَّ","يُغِضُّ","kamaymoq"),
      dictionaryBob("VII","اِنْغَضَّ","يَنْغَضُّ","(ko‘z) pastga tushmoq"),
      dictionaryBob("VIII","اِغْتَضَّ","يَغْتَضُّ","qadrini tushirmoq")
    ],
    'حيف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَافَ", "يَحِيفُ", "zulm qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَيِفَ", "يَحْيَفُ", "(yer) yomg‘irsiz qolmoq", bobMeanings.I],
      dictionaryBob("V","تَحَيَّفَ","يَتَحَيَّفُ","chetidan kamaytirmoq")
    ],
    'سلل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَلَّ", "يَسُلُّ", "sug‘urib olmoq", bobMeanings.I],
      dictionaryBob("IV","أَسَلَّ","يُسِلُّ","ochiq hujum qilmoq"),
      dictionaryBob("V","تَسَلَّلَ","يَتَسَلَّلُ","yashirincha sirg‘alib chiqmoq"),
      dictionaryBob("VII","اِنْسَلَّ","يَنْسَلُّ","bildirmay chiqib ketmoq"),
      dictionaryBob("VIII","اِسْتَلَّ","يَسْتَلُّ","sug‘urmoq")
    ],
    'لجج':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "لَجَّ", "يَلِجُّ", "qaysarlik bilan davom etmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَجَّ", "يَلَجُّ", "janjalda o‘jarlik qilmoq", bobMeanings.I],
      dictionaryBob("II","لَجَّجَ","يُلَجِّجُ","(kema) tubsiz suvga kirmoq"),
      dictionaryBob("III","لَاجَّ","يُلَاجُّ","o‘jarlik bilan tortishmoq"),
      dictionaryBob("IV","أَلَجَّ","يُلِجُّ","to‘lqinga chiqmoq"),
      dictionaryBob("V","تَلَجَّجَ","يَتَلَجَّجُ","birovning molini da’vo qilmoq"),
      dictionaryBob("X","اِسْتَلَجَّ","يَسْتَلِجُّ","qasamida qaysarlik qilmoq")
    ],
    'لفح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "لَفَحَ", "يَلْفَحُ", "(olov) yuzni kuydirmoq", bobMeanings.I]
    ],
    'خسا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "خَسَأَ", "يَخْسَأُ", "daf bo‘lmoq, quvmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَسِئَ", "يَخْسَأُ", "xor bo‘lib uzoqlashmoq", bobMeanings.I],
      dictionaryBob("III","خَاسَأَ","يُخَاسِئُ","tosh otishmoq"),
      dictionaryBob("VI","تَخَاسَأَ","يَتَخَاسَأُ","o‘zaro tosh otishmoq"),
      dictionaryBob("VII","اِنْخَسَأَ","يَنْخَسِئُ","toliqmoq, daf bo‘lmoq")
    ],
    'ذهل':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "ذَهَلَ", "يَذْهَلُ", "unutmoq, g‘ofil qolmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ذَهِلَ", "يَذْهَلُ", "hushidan adashmoq", bobMeanings.I]
    ],
    'هون':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَانَ", "يَهُونُ", "xor bo‘lmoq, yengil bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","هَوَّنَ","يُهَوِّنُ","yengillatmoq, xo‘rlamoq"),
      dictionaryBob("III","هَاوَنَ","يُهَاوِنُ","o‘ziga yumshoqlik qilmoq"),
      dictionaryBob("IV","أَهَانَ","يُهِينُ","xo‘rlamoq"),
      dictionaryBob("VI","تَهَاوَنَ","يَتَهَاوَنُ","beparvolik qilmoq"),
      dictionaryBob("X","اِسْتَهَانَ","يَسْتَهِينُ","mensimaslik")
    ],
    'صبب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَبَّ", "يَصُبُّ", "quymoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَبَّ", "يَصَبُّ", "oshiq bo‘lib intilmoq", bobMeanings.I],
      dictionaryBob("V","تَصَبَّبَ","يَتَصَبَّبُ","oqib tushmoq"),
      dictionaryBob("VI","تَصَابَّ","يَتَصَابُّ","qolganini quyib ichmoq"),
      dictionaryBob("VII","اِنْصَبَّ","يَنْصَبُّ","quyilmoq"),
      dictionaryBob("VIII","اِصْطَبَّ","يَصْطَبُّ","o‘ziga quymoq")
    ],
    'صهر':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "صَهَرَ", "يَصْهَرُ", "eritmoq", bobMeanings.I],
      dictionaryBob("III","صَاهَرَ","يُصَاهِرُ","quda-anda bo‘lmoq"),
      dictionaryBob("IV","أَصْهَرَ","يُصْهِرُ","yaqinlashmoq, kuyov bo‘lmoq"),
      dictionaryBob("VI","تَصَاهَرَ","يَتَصَاهَرُ","o‘zaro quda bo‘lishmoq"),
      dictionaryBob("VII","اِنْصَهَرَ","يَنْصَهِرُ","erimoq"),
      dictionaryBob("VIII","اِصْطَهَرَ","يَصْطَهِرُ","yog‘ni eritib yemoq")
    ],
    'عظم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَظَمَ", "يَعْظُمُ", "suyagiga urmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَظُمَ", "يَعْظُمُ", "ulug‘ bo‘lmoq, katta bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","عَظَّمَ","يُعَظِّمُ","ulug‘lamoq"),
      dictionaryBob("IV","أَعْظَمَ","يُعْظِمُ","katta deb bilmoq"),
      dictionaryBob("V","تَعَظَّمَ","يَتَعَظَّمُ","kibrlanmoq"),
      dictionaryBob("VI","تَعَاظَمَ","يَتَعَاظَمُ","o‘zini katta tutmoq"),
      dictionaryBob("X","اِسْتَعْظَمَ","يَسْتَعْظِمُ","ulkan sanamoq")
    ],
    'وجب':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَجَبَ", "يَجِبُ", "lozim bo‘lmoq, yiqilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَجُبَ", "يَوْجُبُ", "qo‘rqoq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَجَّبَ","يُوَجِّبُ","charchamoq, kuniga bir marta yedirmoq"),
      dictionaryBob("III","وَاجَبَ","يُوَاجِبُ","majbur qilmoq"),
      dictionaryBob("IV","أَوْجَبَ","يُوجِبُ","vojib qilmoq"),
      dictionaryBob("VI","تَوَاجَبَ","يَتَوَاجَبُ","garov bog‘lashmoq"),
      dictionaryBob("X","اِسْتَوْجَبَ","يَسْتَوْجِبُ","loyiq bo‘lmoq")
    ],
    'هدم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "هَدَمَ", "يَهْدِمُ", "buzmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "هَدِمَ", "يَهْدَمُ", "(quduq) o‘pirilmoq", bobMeanings.I],
      dictionaryBob("II","هَدَّمَ","يُهَدِّمُ","vayron qilmoq"),
      dictionaryBob("IV","أَهْدَمَ","يُهْدِمُ","sutni ivitmoq"),
      dictionaryBob("V","تَهَدَّمَ","يَتَهَدَّمُ","asta-sekin qulamoq"),
      dictionaryBob("VII","اِنْهَدَمَ","يَنْهَدِمُ","qulamoq")
    ],
    'سطو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَطَا", "يَسْطُو", "hamla qilmoq", bobMeanings.I]
    ],
    'سلب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَلَبَ", "يَسْلُبُ", "tortib olmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَلِبَ", "يَسْلَبُ", "motam libosi kiymoq", bobMeanings.I],
      dictionaryBob("II","سَلَّبَ","يُسَلِّبُ","motam tutmoq"),
      dictionaryBob("IV","أَسْلَبَ","يُسْلِبُ","(daraxt) hosilini to‘kmoq"),
      dictionaryBob("V","تَسَلَّبَ","يَتَسَلَّبُ","motam libosiga kirmoq"),
      dictionaryBob("VIII","اِسْتَلَبَ","يَسْتَلِبُ","yulib olmoq")
    ],
    'قصم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَصَمَ", "يَقْصِمُ", "sindirib parchalamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَصِمَ", "يَقْصَمُ", "(tish) o‘rtasidan sinmoq", bobMeanings.I],
      dictionaryBob("V","تَقَصَّمَ","يَتَقَصَّمُ","parcha-parcha bo‘lmoq"),
      dictionaryBob("VII","اِنْقَصَمَ","يَنْقَصِمُ","sinib ketmoq")
    ],
    'ركض':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَكَضَ", "يَرْكُضُ", "chopmoq, tepmoq", bobMeanings.I],
      dictionaryBob("III","رَاكَضَ","يُرَاكِضُ","chopishda bellashmoq"),
      dictionaryBob("IV","أَرْكَضَ","يُرْكِضُ","(qorindagi bola) qimirlamoq"),
      dictionaryBob("VI","تَرَاكَضَ","يَتَرَاكَضُ","birga chopishmoq"),
      dictionaryBob("VIII","اِرْتَكَضَ","يَرْتَكِضُ","chopmoq, tipirchilamoq")
    ],
    'دمغ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَمَغَ", "يَدْمُغُ", "miyasiga urmoq", bobMeanings.I],
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "دَمَغَ", "يَدْمَغُ", "yanchib yo‘q qilmoq", bobMeanings.I],
      dictionaryBob("II","دَمَّغَ","يُدَمِّغُ","yog‘ bilan yumshatmoq"),
      dictionaryBob("IV","أَدْمَغَ","يُدْمِغُ","chaynamay yutmoq")
    ],
    'حسر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَسَرَ", "يَحْسُرُ", "ochilmoq, ochmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَسِرَ", "يَحْسَرُ", "afsuslanmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَسُرَ", "يَحْسُرُ", "(ko‘z) tolmoq", bobMeanings.I],
      dictionaryBob("II","حَسَّرَ","يُحَسِّرُ","charchatmoq, patini to‘kmoq"),
      dictionaryBob("IV","أَحْسَرَ","يُحْسِرُ","holdan toydirmoq"),
      dictionaryBob("V","تَحَسَّرَ","يَتَحَسَّرُ","hasrat chekmoq"),
      dictionaryBob("VII","اِنْحَسَرَ","يَنْحَسِرُ","ochilib qolmoq, chekinmoq"),
      dictionaryBob("X","اِسْتَحْسَرَ","يَسْتَحْسِرُ","charchab zerikmoq")
    ],
    'فتر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَتَرَ", "يَفْتُرُ", "susaymoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَتَرَ", "يَفْتِرُ", "bo‘shashmoq", bobMeanings.I],
      dictionaryBob("II","فَتَّرَ","يُفَتِّرُ","iliqlashtirmoq, susaytirmoq"),
      dictionaryBob("IV","أَفْتَرَ","يُفْتِرُ","kuchsizlantirmoq")
    ],
    'فتق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَتَقَ", "يَفْتُقُ", "yorib ajratmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَتَقَ", "يَفْتِقُ", "so‘kib ajratmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَتِقَ", "يَفْتَقُ", "semirib yorilmoq", bobMeanings.I],
      dictionaryBob("II","فَتَّقَ","يُفَتِّقُ","maydalab yormoq"),
      dictionaryBob("IV","أَفْتَقَ","يُفْتِقُ","(bulut) tarqalmoq"),
      dictionaryBob("V","تَفَتَّقَ","يَتَفَتَّقُ","yorilmoq"),
      dictionaryBob("VII","اِنْفَتَقَ","يَنْفَتِقُ","ajralib ketmoq")
    ],
    'كلا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "كَلَأَ", "يَكْلَأُ", "qo‘riqlamoq, kechikmoq", bobMeanings.I],
      dictionaryBob("II","كَلَّأَ","يُكَلِّئُ","bay puli olmoq"),
      dictionaryBob("III","كَالَأَ","يُكَالِئُ","kuzatib turmoq"),
      dictionaryBob("IV","أَكْلَأَ","يُكْلِئُ","(yer) o‘tga boy bo‘lmoq"),
      dictionaryBob("V","تَكَلَّأَ","يَتَكَلَّأُ","bay puli olmoq"),
      dictionaryBob("VIII","اِكْتَلَأَ","يَكْتَلِئُ","hushyor turmoq"),
      dictionaryBob("X","اِسْتَكْلَأَ","يَسْتَكْلِئُ","qarz muddatini surdirmoq")
    ],
    'نطق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَطَقَ", "يَنْطِقُ", "gapirmoq", bobMeanings.I],
      dictionaryBob("II","نَطَّقَ","يُنَطِّقُ","gapirtirmoq, belbog‘ bog‘lamoq"),
      dictionaryBob("III","نَاطَقَ","يُنَاطِقُ","suhbatlashmoq"),
      dictionaryBob("IV","أَنْطَقَ","يُنْطِقُ","gapirtirmoq"),
      dictionaryBob("V","تَنَطَّقَ","يَتَنَطَّقُ","belbog‘ bog‘lamoq"),
      dictionaryBob("VI","تَنَاطَقَ","يَتَنَاطَقُ","bir-biri bilan gaplashmoq"),
      dictionaryBob("VIII","اِنْتَطَقَ","يَنْتَطِقُ","belini bog‘lamoq"),
      dictionaryBob("X","اِسْتَنْطَقَ","يَسْتَنْطِقُ","so‘roq qilmoq")
    ],
    'نكس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَكَسَ", "يَنْكُسُ", "to‘ntarmoq", bobMeanings.I],
      dictionaryBob("II","نَكَّسَ","يُنَكِّسُ","egmoq, aksiga qaytarmoq"),
      dictionaryBob("V","تَنَكَّسَ","يَتَنَكَّسُ","to‘ntarilmoq"),
      dictionaryBob("VIII","اِنْتَكَسَ","يَنْتَكِسُ","ag‘darilmoq, kasali qaytalamoq")
    ],
    'نفش':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَفَشَ", "يَنْفُشُ", "titmoq, tunda o‘tlamoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَفَشَ", "يَنْفِشُ", "titilib yoyilmoq", bobMeanings.I],
      dictionaryBob("II","نَفَّشَ","يُنَفِّشُ","(paxtani) titmoq"),
      dictionaryBob("IV","أَنْفَشَ","يُنْفِشُ","molni tunda o‘tlatib qo‘ymoq"),
      dictionaryBob("V","تَنَفَّشَ","يَتَنَفَّشُ","hurpaymoq"),
      dictionaryBob("VIII","اِنْتَفَشَ","يَنْتَفِشُ","titilmoq, yungi hurpaymoq")
    ],
    'فهم':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَهِمَ", "يَفْهَمُ", "tushunmoq", bobMeanings.I],
      dictionaryBob("II","فَهَّمَ","يُفَهِّمُ","anglatmoq"),
      dictionaryBob("IV","أَفْهَمَ","يُفْهِمُ","tushuntirmoq"),
      dictionaryBob("V","تَفَهَّمَ","يَتَفَهَّمُ","asta-sekin anglamoq"),
      dictionaryBob("VI","تَفَاهَمَ","يَتَفَاهَمُ","kelishib olmoq"),
      dictionaryBob("X","اِسْتَفْهَمَ","يَسْتَفْهِمُ","so‘rab bilmoq")
    ],
    'غوص':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَاصَ", "يَغُوصُ", "sho‘ng‘imoq", bobMeanings.I],
      dictionaryBob("II","غَوَّصَ","يُغَوِّصُ","sho‘ng‘itmoq")
    ],
    'نسل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَسَلَ", "يَنْسُلُ", "ajralib tushmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَسَلَ", "يَنْسِلُ", "yopirilib tez yurmoq", bobMeanings.I],
      dictionaryBob("II","نَسَّلَ","يُنَسِّلُ","(pat) to‘kilmoq"),
      dictionaryBob("IV","أَنْسَلَ","يُنْسِلُ","bola tug‘dirmoq, to‘kmoq"),
      dictionaryBob("VI","تَنَاسَلَ","يَتَنَاسَلُ","nasl qoldirib ko‘paymoq"),
      dictionaryBob("VIII","اِنْتَسَلَ","يَنْتَسِلُ","sug‘urilib tushmoq")
    ],
    'طوي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "طَوَى", "يَطْوِي", "o‘ramoq, buklamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "طَوِيَ", "يَطْوَى", "och qolmoq", bobMeanings.I],
      dictionaryBob("V","تَطَوَّى","يَتَطَوَّى","kulcha bo‘lib o‘ralmoq"),
      dictionaryBob("VII","اِنْطَوَى","يَنْطَوِي","o‘ralmoq, ichiga olmoq")
    ],
    'خلع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "خَلَعَ", "يَخْلَعُ", "yechmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "خَلُعَ", "يَخْلُعُ", "hayosiz bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَلَّعَ","يُخَلِّعُ","yechmoq, bo‘g‘inlarini chiqarmoq"),
      dictionaryBob("III","خَالَعَ","يُخَالِعُ","mol evaziga taloq so‘ramoq"),
      dictionaryBob("V","تَخَلَّعَ","يَتَخَلَّعُ","bo‘shashib yurmoq"),
      dictionaryBob("VI","تَخَالَعَ","يَتَخَالَعُ","kelishib ajrashmoq"),
      dictionaryBob("VII","اِنْخَلَعَ","يَنْخَلِعُ","chiqib ketmoq, yuragi chiqmoq"),
      dictionaryBob("VIII","اِخْتَلَعَ","يَخْتَلِعُ","yechib olmoq")
    ],
    'وكا':[
      dictionaryBob("III","وَاكَأَ","يُوَاكِئُ","qo‘liga tayanmoq"),
      dictionaryBob("IV","أَوْكَأَ","يُوكِئُ","suyanmoq, suyantirmoq"),
      dictionaryBob("V","تَوَكَّأَ","يَتَوَكَّأُ","suyanmoq"),
      dictionaryBob("VIII","اِتَّكَأَ","يَتَّكِئُ","yonboshlab suyanmoq")
    ],
    'هشش':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَشَّ", "يَهُشُّ", "tayoq bilan barg qoqmoq", bobMeanings.I],
      dictionaryBob("II","هَشَّشَ","يُهَشِّشُ","quvontirmoq"),
      dictionaryBob("VIII","اِهْتَشَّ","يَهْتَشُّ","xursand bo‘lib intilmoq"),
      dictionaryBob("X","اِسْتَهَشَّ","يَسْتَهِشُّ","yengil sanamoq")
    ],
    'ضمم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ضَمَّ", "يَضُمُّ", "qo‘shmoq, bag‘riga olmoq", bobMeanings.I],
      dictionaryBob("VI","تَضَامَّ","يَتَضَامُّ","jipslashmoq"),
      dictionaryBob("VII","اِنْضَمَّ","يَنْضَمُّ","qo‘shilmoq"),
      dictionaryBob("VIII","اِضْطَمَّ","يَضْطَمُّ","yig‘ilib qamramoq")
    ],
    'قذف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَذَفَ", "يَقْذِفُ", "uloqtirmoq, tuhmat qilmoq", bobMeanings.I],
      dictionaryBob("VI","تَقَاذَفَ","يَتَقَاذَفُ","bir-biriga otishmoq")
    ],
    'وني':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَنَى", "يَنِي", "sustlashmoq", bobMeanings.I],
      dictionaryBob("II","وَنَّى","يُوَنِّي","sustlashmoq"),
      dictionaryBob("IV","أَوْنَى","يُونِي","charchatmoq"),
      dictionaryBob("VI","تَوَانَى","يَتَوَانَى","sustkashlik qilmoq")
    ],
    'سحت':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَحَتَ", "يَسْحَتُ", "ildizi bilan yo‘qotmoq", bobMeanings.I],
      dictionaryBob("II","سَحَّتَ","يُسَحِّتُ","harom mol topmoq"),
      dictionaryBob("IV","أَسْحَتَ","يُسْحِتُ","qirib tashlamoq, haromga botmoq")
    ],
    'خيل':[
      dictionaryBob("II","خَيَّلَ","يُخَيِّلُ","xayolga keltirmoq"),
      dictionaryBob("III","خَايَلَ","يُخَايِلُ","g‘oz kerilib bellashmoq"),
      dictionaryBob("IV","أَخَالَ","يُخِيلُ","(osmon) yomg‘ir alomatini bermoq"),
      dictionaryBob("V","تَخَيَّلَ","يَتَخَيَّلُ","tasavvur qilmoq"),
      dictionaryBob("VI","تَخَايَلَ","يَتَخَايَلُ","ko‘ziga ko‘rinmoq"),
      dictionaryBob("VIII","اِخْتَالَ","يَخْتَالُ","kekkaymoq"),
      dictionaryBob("X","اِسْتَخَالَ","يَسْتَخِيلُ","bulutga qarab yomg‘ir kutmoq")
    ],
    'طول':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَالَ", "يَطُولُ", "uzun bo‘lmoq, cho‘zilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "طَوِلَ", "يَطْوَلُ", "(tuyaning) labi osilib qolmoq", bobMeanings.I],
      dictionaryBob("II","طَوَّلَ","يُطَوِّلُ","uzaytirmoq"),
      dictionaryBob("III","طَاوَلَ","يُطَاوِلُ","cho‘zmoq, bellashmoq"),
      dictionaryBob("IV","أَطَالَ","يُطِيلُ","uzoq davom ettirmoq"),
      dictionaryBob("V","تَطَوَّلَ","يَتَطَوَّلُ","marhamat qilmoq"),
      dictionaryBob("VI","تَطَاوَلَ","يَتَطَاوَلُ","cho‘zilmoq, tajovuz qilmoq"),
      dictionaryBob("X","اِسْتَطَالَ","يَسْتَطِيلُ","cho‘zilib ketmoq, haddan oshmoq")
    ],
    'نسف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَسَفَ", "يَنْسِفُ", "qo‘porib sovurmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْسَفَ","يُنْسِفُ","(shamol) qattiq esmoq"),
      dictionaryBob("VI","تَنَاسَفَ","يَتَنَاسَفُ","pichirlashmoq"),
      dictionaryBob("VIII","اِنْتَسَفَ","يَنْتَسِفُ","pichirlab gapirmoq")
    ],
    'خشع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "خَشَعَ", "يَخْشَعُ", "bosh egmoq, pasaymoq", bobMeanings.I],
      dictionaryBob("V","تَخَشَّعَ","يَتَخَشَّعُ","kamtarlik bilan yolvormoq"),
      dictionaryBob("VI","تَخَاشَعَ","يَتَخَاشَعُ","xushu’li bo‘lib ko‘rinmoq"),
      dictionaryBob("VIII","اِخْتَشَعَ","يَخْتَشِعُ","bo‘yin egmoq")
    ],
    'عنو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَنَا", "يَعْنُو", "bo‘ysunmoq, xor bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَنِيَ", "يَعْنَى", "mashaqqat chekmoq", bobMeanings.I],
      dictionaryBob("IV","أَعْنَى","يُعْنِي","(yer) o‘simlik chiqarmoq")
    ],
    'جوع':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَاعَ", "يَجُوعُ", "och qolmoq", bobMeanings.I],
      dictionaryBob("II","جَوَّعَ","يُجَوِّعُ","och qoldirmoq"),
      dictionaryBob("IV","أَجَاعَ","يُجِيعُ","och qoldirmoq"),
      dictionaryBob("V","تَجَوَّعَ","يَتَجَوَّعُ","ataylab och yurmoq"),
      dictionaryBob("X","اِسْتَجَاعَ","يَسْتَجِيعُ","tez-tez yemoq")
    ],
    'عري':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَرِيَ", "يَعْرَى", "yalang‘ochlanmoq", bobMeanings.I],
      dictionaryBob("IV","أَعْرَى","يُعْرِي","ochiq yerga chiqmoq, tashlab qo‘ymoq"),
      dictionaryBob("V","تَعَرَّى","يَتَعَرَّى","yechinmoq")
    ],
    'ظما':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ظَمِئَ", "يَظْمَأُ", "chanqamoq", bobMeanings.I],
      dictionaryBob("II","ظَمَّأَ","يُظَمِّئُ","chanqatmoq"),
      dictionaryBob("IV","أَظْمَأَ","يُظْمِئُ","chanqatmoq"),
      dictionaryBob("V","تَظَمَّأَ","يَتَظَمَّأُ","chanqoqqa sabr qilmoq")
    ],
    'ضحو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ضَحَا", "يَضْحُو", "oftobga chiqmoq, ko‘rinmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ضَحِيَ", "يَضْحَى", "oftobda qolmoq", bobMeanings.I],
      dictionaryBob("IV","أَضْحَى","يُضْحِي","choshgohga kirmoq"),
      dictionaryBob("V","تَضَحَّى","يَتَضَحَّى","choshgohda ovqatlanmoq"),
      dictionaryBob("X","اِسْتَضْحَى","يَسْتَضْحِي","choshgohda ovqatlanmoq")
    ],
    'شعل':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "شَعَلَ", "يَشْعَلُ", "alanga olmoq, yoqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَعِلَ", "يَشْعَلُ", "sochiga oq oralamoq", bobMeanings.I],
      dictionaryBob("II","شَعَّلَ","يُشَعِّلُ","qattiq yoqmoq"),
      dictionaryBob("IV","أَشْعَلَ","يُشْعِلُ","o‘t yoqmoq"),
      dictionaryBob("V","تَشَعَّلَ","يَتَشَعَّلُ","lovullamoq"),
      dictionaryBob("VIII","اِشْتَعَلَ","يَشْتَعِلُ","alanga olmoq")
    ],
    'مثل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَثَلَ", "يَمْثُلُ", "tik turmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "مَثُلَ", "يَمْثُلُ", "fazilatli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","مَثَّلَ","يُمَثِّلُ","tasvirlamoq, jazolab a’zosini kesmoq"),
      dictionaryBob("III","مَاثَلَ","يُمَاثِلُ","o‘xshamoq"),
      dictionaryBob("IV","أَمْثَلَ","يُمْثِلُ","qasos olmoq"),
      dictionaryBob("V","تَمَثَّلَ","يَتَمَثَّلُ","gavdalanmoq, misol keltirmoq"),
      dictionaryBob("VI","تَمَاثَلَ","يَتَمَاثَلُ","bir-biriga o‘xshamoq"),
      dictionaryBob("VIII","اِمْتَثَلَ","يَمْتَثِلُ","buyruqni bajarmoq")
    ],
    'هزز':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَزَّ", "يَهُزُّ", "silkitmoq", bobMeanings.I],
      dictionaryBob("II","هَزَّزَ","يُهَزِّزُ","silkitmoq"),
      dictionaryBob("V","تَهَزَّزَ","يَتَهَزَّزُ","silkinmoq"),
      dictionaryBob("VIII","اِهْتَزَّ","يَهْتَزُّ","silkinmoq, jonlanmoq")
    ],
    'ازز':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَزَّ", "يَؤُزُّ", "qaynab tovush chiqarmoq, gij-gijlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَزَّ", "يَأَزُّ", "odam bilan to‘lmoq", bobMeanings.I],
      dictionaryBob("V","تَأَزَّزَ","يَتَأَزَّزُ","to‘lqinlanmoq"),
      dictionaryBob("VIII","اِئْتَزَّ","يَأْتَزُّ","bezovta bo‘lmoq")
    ],
    'هيا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "هَاءَ", "يَهَاءُ", "ko‘rinishi chiroyli bo‘lmoq, shaylanmoq", bobMeanings.I],
      dictionaryBob("II","هَيَّأَ","يُهَيِّئُ","tayyorlamoq, yengillashtirmoq"),
      dictionaryBob("V","تَهَيَّأَ","يَتَهَيَّأُ","hozirlanmoq"),
      dictionaryBob("VI","تَهَايَأَ","يَتَهَايَأُ","bir ishga kelishmoq")
    ],
    'نشر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَشَرَ", "يَنْشُرُ", "yoymoq, tiriltirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَشِرَ", "يَنْشَرُ", "yoyilmoq, tarqalmoq", bobMeanings.I],
      dictionaryBob("II","نَشَّرَ","يُنَشِّرُ","keng yoymoq"),
      dictionaryBob("III","نَاشَرَ","يُنَاشِرُ","birga yoymoq"),
      dictionaryBob("IV","أَنْشَرَ","يُنْشِرُ","qayta tiriltirmoq"),
      dictionaryBob("V","تَنَشَّرَ","يَتَنَشَّرُ","yoyilmoq"),
      dictionaryBob("VIII","اِنْتَشَرَ","يَنْتَشِرُ","tarqalmoq"),
      dictionaryBob("X","اِسْتَنْشَرَ","يَسْتَنْشِرُ","yoyishni so‘ramoq")
    ],
    'زور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَارَ", "يَزُورُ", "ziyorat qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "زَوِرَ", "يَزْوَرُ", "ko‘kragi qiyshiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","زَوَّرَ","يُزَوِّرُ","soxtalashtirmoq"),
      dictionaryBob("IV","أَزَارَ","يُزِيرُ","ziyorat qildirmoq"),
      dictionaryBob("V","تَزَوَّرَ","يَتَزَوَّرُ","yolg‘on gapirmoq"),
      dictionaryBob("VI","تَزَاوَرَ","يَتَزَاوَرُ","ziyoratlashmoq, og‘ib o‘tmoq"),
      dictionaryBob("IX","اِزْوَرَّ","يَزْوَرُّ","chetga og‘moq"),
      dictionaryBob("X","اِسْتَزَارَ","يَسْتَزِيرُ","ziyoratga chaqirmoq")
    ],
    'غرب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَرَبَ", "يَغْرُبُ", "botmoq, ko‘zdan yo‘qolmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَرِبَ", "يَغْرَبُ", "qoraymoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "غَرُبَ", "يَغْرُبُ", "yurtidan uzoqlashmoq, g‘alati bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","غَرَّبَ","يُغَرِّبُ","g‘arbga ketmoq"),
      dictionaryBob("IV","أَغْرَبَ","يُغْرِبُ","g‘aroyib narsa keltirmoq"),
      dictionaryBob("V","تَغَرَّبَ","يَتَغَرَّبُ","musofir bo‘lmoq"),
      dictionaryBob("VIII","اِغْتَرَبَ","يَغْتَرِبُ","vatandan uzoqda yashamoq"),
      dictionaryBob("X","اِسْتَغْرَبَ","يَسْتَغْرِبُ","qattiq kulmoq, ajablanmoq")
    ],
    'لطف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَطَفَ", "يَلْطُفُ", "mehr bilan muomala qilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "لَطُفَ", "يَلْطُفُ", "nozik bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","لَطَّفَ","يُلَطِّفُ","yumshatmoq"),
      dictionaryBob("III","لَاطَفَ","يُلَاطِفُ","muloyim muomala qilmoq"),
      dictionaryBob("IV","أَلْطَفَ","يُلْطِفُ","muloyim so‘ramoq, siylamoq"),
      dictionaryBob("V","تَلَطَّفَ","يَتَلَطَّفُ","ehtiyotkorlik bilan muloyim ish tutmoq"),
      dictionaryBob("VI","تَلَاطَفَ","يَتَلَاطَفُ","o‘zaro muloyim bo‘lmoq"),
      dictionaryBob("X","اِسْتَلْطَفَ","يَسْتَلْطِفُ","yoqimli deb topmoq")
    ],
    'شوي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "شَوَى", "يَشْوِي", "olovda pishirmoq, kuydirmoq", bobMeanings.I],
      dictionaryBob("II","شَوَّى","يُشَوِّي","kabob yedirmoq"),
      dictionaryBob("IV","أَشْوَى","يُشْوِي","kabob bermoq"),
      dictionaryBob("VIII","اِشْتَوَى","يَشْتَوِي","kabob qilib olmoq")
    ],
    'حلي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَلَى", "يَحْلِي", "taqinchoq bilan bezamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَلِيَ", "يَحْلَى", "taqinchoq taqmoq", bobMeanings.I],
      dictionaryBob("II","حَلَّى","يُحَلِّي","bezamoq"),
      dictionaryBob("V","تَحَلَّى","يَتَحَلَّى","bezanmoq")
    ],
    'حفف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَفَّ", "يَحُفُّ", "o‘rab olmoq", bobMeanings.I],
      dictionaryBob("II","حَفَّفَ","يُحَفِّفُ","tirikchiligi torlashmoq"),
      dictionaryBob("IV","أَحَفَّ","يُحِفُّ","shitirlatib chopmoq"),
      dictionaryBob("VIII","اِحْتَفَّ","يَحْتَفُّ","qirqib olmoq"),
      dictionaryBob("X","اِسْتَحَفَّ","يَسْتَحِفُّ","butunlay olib qo‘ymoq")
    ],
    'حور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَارَ", "يَحُورُ", "qaytmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَوِرَ", "يَحْوَرُ", "ko‘zining oq-qorasi tiniq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","حَوَّرَ","يُحَوِّرُ","oqartirmoq"),
      dictionaryBob("III","حَاوَرَ","يُحَاوِرُ","suhbatlashmoq, bahslashmoq"),
      dictionaryBob("IX","اِحْوَرَّ","يَحْوَرُّ","shahlo ko‘zli bo‘lmoq")
    ],
    'بيد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَادَ", "يَبِيدُ", "yo‘q bo‘lib ketmoq", bobMeanings.I],
      dictionaryBob("IV","أَبَادَ","يُبِيدُ","qirib yo‘q qilmoq")
    ],
    'ذرو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ذَرَا", "يَذْرُو", "uchirib sochmoq", bobMeanings.I],
      dictionaryBob("II","ذَرَّى","يُذَرِّي","shamolga sovurmoq"),
      dictionaryBob("IV","أَذْرَى","يُذْرِي","sochmoq, to‘kmoq"),
      dictionaryBob("V","تَذَرَّى","يَتَذَرَّى","panalanmoq"),
      dictionaryBob("X","اِسْتَذْرَى","يَسْتَذْرِي","panaga olinmoq")
    ],
    'غدر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَدَرَ", "يَغْدِرُ", "xiyonat qilmoq, ahdni buzmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَدِرَ", "يَغْدَرُ", "xiyonat qilmoq, ortda qolmoq", bobMeanings.I],
      dictionaryBob("III","غَادَرَ","يُغَادِرُ","tark etmoq, qoldirmoq"),
      dictionaryBob("IV","أَغْدَرَ","يُغْدِرُ","qoldirmoq"),
      dictionaryBob("V","تَغَدَّرَ","يَتَغَدَّرُ","ortda qolmoq"),
      dictionaryBob("VIII","اِغْتَدَرَ","يَغْتَدِرُ","kokil o‘rmoq"),
      dictionaryBob("X","اِسْتَغْدَرَ","يَسْتَغْدِرُ","ko‘lmaklar hosil bo‘lmoq")
    ],
    'دحض':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "دَحَضَ", "يَدْحَضُ", "toyib ketmoq, botil bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَدْحَضَ","يُدْحِضُ","puchga chiqarmoq")
    ],
    'صحب':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَحِبَ", "يَصْحَبُ", "hamroh bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","صَاحَبَ","يُصَاحِبُ","hamrohlik qilmoq"),
      dictionaryBob("IV","أَصْحَبَ","يُصْحِبُ","hamroh tutmoq, bo‘ysunmoq"),
      dictionaryBob("VIII","اِصْطَحَبَ","يَصْطَحِبُ","o‘zi bilan olib yurmoq"),
      dictionaryBob("X","اِسْتَصْحَبَ","يَسْتَصْحِبُ","yonidan qo‘ymaslik")
    ],
    'ضيف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "ضَافَ", "يَضِيفُ", "mehmon bo‘lib tushmoq, moyil bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","ضَيَّفَ","يُضَيِّفُ","mehmon qilmoq"),
      dictionaryBob("IV","أَضَافَ","يُضِيفُ","qo‘shmoq, mehmon qilmoq"),
      dictionaryBob("V","تَضَيَّفَ","يَتَضَيَّفُ","mehmon bo‘lib kelmoq"),
      dictionaryBob("VI","تَضَايَفَ","يَتَضَايَفُ","torayib bormoq"),
      dictionaryBob("VII","اِنْضَافَ","يَنْضَافُ","qo‘shilmoq")
    ],
    'قضض':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَضَّ", "يَقُضُّ", "buzib qulatmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَضَّ", "يَقَضُّ", "qum-toshli bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَقَضَّ","يُقِضُّ","notinch qilmoq, uyqusiz qolmoq"),
      dictionaryBob("V","تَقَضَّضَ","يَتَقَضَّضُ","sho‘ng‘ib tushmoq"),
      dictionaryBob("VII","اِنْقَضَّ","يَنْقَضُّ","qulab tushmoq")
    ],
    'عيب':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَابَ", "يَعِيبُ", "ayblamoq, nuqsonli qilmoq", bobMeanings.I],
      dictionaryBob("II","عَيَّبَ","يُعَيِّبُ","ayblamoq"),
      dictionaryBob("IV","أَعَابَ","يُعِيبُ","nuqsonli qilmoq"),
      dictionaryBob("V","تَعَيَّبَ","يَتَعَيَّبُ","ayb topmoq")
    ],
    'موج':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَاجَ", "يَمُوجُ", "to‘lqinlanmoq", bobMeanings.I],
      dictionaryBob("V","تَمَوَّجَ","يَتَمَوَّجُ","to‘lqin urmoq")
    ],
    'جوس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَاسَ", "يَجُوسُ", "kezib izg‘imoq", bobMeanings.I],
      dictionaryBob("VIII","اِجْتَاسَ","يَجْتَاسُ","aylanib yurmoq")
    ],
    'تبر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "تَبَرَ", "يَتْبِرُ", "halok bo‘lmoq, halok qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "تَبِرَ", "يَتْبَرُ", "halok bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","تَبَّرَ","يُتَبِّرُ","vayron qilmoq")
    ],
    'نهر':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَهَرَ", "يَنْهَرُ", "kuch bilan oqmoq, jerkimoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَهِرَ", "يَنْهَرُ", "ko‘p va mo‘l bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْهَرَ","يُنْهِرُ","kunduzga kirmoq, kuch bilan oqmoq"),
      dictionaryBob("VIII","اِنْتَهَرَ","يَنْتَهِرُ","qattiq jerkimoq"),
      dictionaryBob("X","اِسْتَنْهَرَ","يَسْتَنْهِرُ","oqib ketmoq, kengaymoq")
    ],
    'بذر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَذَرَ", "يَبْذُرُ", "urug‘ sochmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَذِرَ", "يَبْذَرُ", "ko‘paymoq, isrof qilmoq", bobMeanings.I],
      dictionaryBob("II","بَذَّرَ","يُبَذِّرُ","isrof qilib sochmoq"),
      dictionaryBob("V","تَبَذَّرَ","يَتَبَذَّرُ","sochilib ketmoq"),
      dictionaryBob("X","اِسْتَبْذَرَ","يَسْتَبْذِرُ","(bulut) suvini tez sochmoq")
    ],
    'وزن':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَزَنَ", "يَزِنُ", "tortmoq, o‘lchamoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَزُنَ", "يَوْزُنُ", "vazmin fikrli bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","وَازَنَ","يُوَازِنُ","muvozanatlamoq, solishtirmoq"),
      dictionaryBob("IV","أَوْزَنَ","يُوزِنُ","o‘zini bir ishga ko‘ndirmoq"),
      dictionaryBob("VI","تَوَازَنَ","يَتَوَازَنُ","muvozanatda bo‘lmoq"),
      dictionaryBob("VIII","اِتَّزَنَ","يَتَّزِنُ","mo‘tadil bo‘lmoq")
    ],
    'نغض':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَغَضَ", "يَنْغُضُ", "qaltirab qimirlamoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَغَضَ", "يَنْغِضُ", "qaltirab qimirlamoq", bobMeanings.I],
      dictionaryBob("IV","أَنْغَضَ","يُنْغِضُ","(boshni) chayqamoq"),
      dictionaryBob("V","تَنَغَّضَ","يَتَنَغَّضُ","qimirlamoq")
    ],
    'حنك':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَنَكَ", "يَحْنُكُ", "tanglayini ishqalamoq, jilov solmoq", bobMeanings.I],
      dictionaryBob("II","حَنَّكَ","يُحَنِّكُ","tanglayini ko‘tarmoq"),
      dictionaryBob("IV","أَحْنَكَ","يُحْنِكُ","tajribali qilmoq"),
      dictionaryBob("VIII","اِحْتَنَكَ","يَحْتَنِكُ","jilovlab olmoq"),
      dictionaryBob("X","اِسْتَحْنَكَ","يَسْتَحْنِكُ","ildizi bilan yeb bitirmoq")
    ],
    'فزز':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَزَّ", "يَفِزُّ", "cho‘chimoq", bobMeanings.I],
      dictionaryBob("IV","أَفَزَّ","يُفِزُّ","cho‘chitmoq"),
      dictionaryBob("VI","تَفَازَّ","يَتَفَازُّ","bir-biriga ustun kelishga urinmoq"),
      dictionaryBob("X","اِسْتَفَزَّ","يَسْتَفِزُّ","qo‘zg‘atib bezovta qilmoq")
    ],
    'جلب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَلَبَ", "يَجْلُبُ", "shovqin solmoq, keltirmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "جَلَبَ", "يَجْلِبُ", "keltirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَلِبَ", "يَجْلَبُ", "to‘planmoq", bobMeanings.I],
      dictionaryBob("II","جَلَّبَ","يُجَلِّبُ","baqirib shovqin solmoq"),
      dictionaryBob("IV","أَجْلَبَ","يُجْلِبُ","to‘planmoq, hayqirib undamoq"),
      dictionaryBob("V","تَجَلَّبَ","يَتَجَلَّبُ","yangi o‘t qidirmoq"),
      dictionaryBob("VIII","اِجْتَلَبَ","يَجْتَلِبُ","keltirib olmoq"),
      dictionaryBob("X","اِسْتَجْلَبَ","يَسْتَجْلِبُ","keltirilishini so‘ramoq")
    ],
    'زجو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَجَا", "يَزْجُو", "oson bitmoq, rivojlanmoq", bobMeanings.I],
      dictionaryBob("II","زَجَّى","يُزَجِّي","asta haydamoq"),
      dictionaryBob("IV","أَزْجَى","يُزْجِي","asta haydab yurgizmoq"),
      dictionaryBob("V","تَزَجَّى","يَتَزَجَّى","ozga qanoat qilmoq")
    ],
    'هجد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَجَدَ", "يَهْجُدُ", "uxlamoq, tunda bedor bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","هَجَّدَ","يُهَجِّدُ","uxlatmoq, uyg‘otmoq"),
      dictionaryBob("IV","أَهْجَدَ","يُهْجِدُ","uxlamoq, uxlatmoq"),
      dictionaryBob("V","تَهَجَّدَ","يَتَهَجَّدُ","tunda uyg‘onib namoz o‘qimoq")
    ],
    'رقي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "رَقَى", "يَرْقِي", "dam solib o‘qimoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَقِيَ", "يَرْقَى", "yuqoriga chiqmoq", bobMeanings.I],
      dictionaryBob("II","رَقَّى","يُرَقِّي","ko‘tarmoq, martabasini oshirmoq"),
      dictionaryBob("V","تَرَقَّى","يَتَرَقَّى","bosqichma-bosqich ko‘tarilmoq"),
      dictionaryBob("VI","تَرَاقَى","يَتَرَاقَى","yuksalib bormoq"),
      dictionaryBob("VIII","اِرْتَقَى","يَرْتَقِي","ko‘tarilmoq"),
      dictionaryBob("X","اِسْتَرْقَى","يَسْتَرْقِي","dam solishni so‘ramoq")
    ],
    'خبو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَبَا", "يَخْبُو", "(olov) pasayib o‘chmoq", bobMeanings.I],
      dictionaryBob("IV","أَخْبَى","يُخْبِي","chodir tikmoq, (olovni) o‘chirmoq"),
      dictionaryBob("V","تَخَبَّى","يَتَخَبَّى","chodir qilib olmoq"),
      dictionaryBob("X","اِسْتَخْبَى","يَسْتَخْبِي","chodir tikib kirmoq")
    ],
    'خفت':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَفَتَ", "يَخْفُتُ", "pasaymoq, jim bo‘lmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَفَتَ", "يَخْفِتُ", "pasaymoq, jim bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","خَافَتَ","يُخَافِتُ","ovozini pasaytirmoq"),
      dictionaryBob("VI","تَخَافَتَ","يَتَخَافَتُ","past ovozda gaplashmoq")
    ],
    'روح':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَاحَ", "يَرُوحُ", "kechki payt yurmoq, bormoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَوِحَ", "يَرْوَحُ", "keng bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","رَوَّحَ","يُرَوِّحُ","orom bermoq, yelpimoq"),
      dictionaryBob("III","رَاوَحَ","يُرَاوِحُ","navbatma-navbat qilmoq"),
      dictionaryBob("IV","أَرَاحَ","يُرِيحُ","orom bermoq, qo‘raga qaytarmoq"),
      dictionaryBob("V","تَرَوَّحَ","يَتَرَوَّحُ","kechki payt yurmoq"),
      dictionaryBob("VI","تَرَاوَحَ","يَتَرَاوَحُ","navbatlashmoq"),
      dictionaryBob("VIII","اِرْتَاحَ","يَرْتَاحُ","quvonib yengil tortmoq"),
      dictionaryBob("X","اِسْتَرَاحَ","يَسْتَرِيحُ","orom olmoq")
    ],
    'ميد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "مَادَ", "يَمِيدُ", "chayqalmoq, tebranmoq", bobMeanings.I],
      dictionaryBob("IV","أَمَادَ","يُمِيدُ","bermoq, in’om qilmoq"),
      dictionaryBob("VIII","اِمْتَادَ","يَمْتَادُ","berishini so‘ramoq")
    ],
    'خسف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَسَفَ", "يَخْسِفُ", "yerga yutmoq, yuttirmoq", bobMeanings.I],
      dictionaryBob("IV","أَخْسَفَ","يُخْسِفُ","(ko‘z) ko‘r bo‘lmoq"),
      dictionaryBob("VII","اِنْخَسَفَ","يَنْخَسِفُ","yerga cho‘kmoq")
    ],
    'جار':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَأَرَ", "يَجْأَرُ", "ovoz chiqarib yolvormoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَئِرَ", "يَجْأَرُ", "ko‘ksiga tiqilmoq", bobMeanings.I]
    ],
    'شهو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَهَا", "يَشْهُو", "yaxshi ko‘rib xohlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَهِيَ", "يَشْهَى", "xohlamoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "شَهُوَ", "يَشْهُو", "mazali bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَشْهَى","يُشْهِي","ishtahali qilmoq"),
      dictionaryBob("V","تَشَهَّى","يَتَشَهَّى","qayta-qayta xohlamoq"),
      dictionaryBob("VIII","اِشْتَهَى","يَشْتَهِي","qattiq xohlamoq")
    ],
    'دسس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَسَّ", "يَدُسُّ", "yashirmoq, ko‘mmoq", bobMeanings.I],
      dictionaryBob("II","دَسَّسَ","يُدَسِّسُ","yashirib kiritmoq")
    ],
    'عتب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَتَبَ", "يَعْتُبُ", "bir oyoqda sakramoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَتَبَ", "يَعْتِبُ", "bir oyoqda sakramoq", bobMeanings.I],
      dictionaryBob("II","عَتَّبَ","يُعَتِّبُ","kechikmoq, ostona yasamoq"),
      dictionaryBob("III","عَاتَبَ","يُعَاتِبُ","gina qilmoq"),
      dictionaryBob("IV","أَعْتَبَ","يُعْتِبُ","ginadan so‘ng rozi qilmoq"),
      dictionaryBob("V","تَعَتَّبَ","يَتَعَتَّبُ","bir-biriga gina qilmoq"),
      dictionaryBob("VI","تَعَاتَبَ","يَتَعَاتَبُ","o‘zaro gina qilmoq"),
      dictionaryBob("VIII","اِعْتَتَبَ","يَعْتَتِبُ","yuz o‘girib qaytmoq"),
      dictionaryBob("X","اِسْتَعْتَبَ","يَسْتَعْتِبُ","rozi qilishni so‘ramoq")
    ],
    'نفد':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَفِدَ", "يَنْفَدُ", "tugab bitmoq", bobMeanings.I],
      dictionaryBob("III","نَافَدَ","يُنَافِدُ","hujjatini kesish uchun tortishmoq"),
      dictionaryBob("IV","أَنْفَدَ","يُنْفِدُ","tugatmoq"),
      dictionaryBob("VI","تَنَافَدَ","يَتَنَافَدُ","hujjat keltirib tortishmoq"),
      dictionaryBob("VIII","اِنْتَفَدَ","يَنْتَفِدُ","oxirigacha olmoq"),
      dictionaryBob("X","اِسْتَنْفَدَ","يَسْتَنْفِدُ","butunlay sarflamoq")
    ],
    'لهو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَهَا", "يَلْهُو", "o‘ynamoq, ovunmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَهِيَ", "يَلْهَى", "yaxshi ko‘rib qolmoq", bobMeanings.I],
      dictionaryBob("II","لَهَّى","يُلَهِّي","ovutmoq, chalg‘itmoq"),
      dictionaryBob("III","لَاهَى","يُلَاهِي","yaqinlashmoq"),
      dictionaryBob("IV","أَلْهَى","يُلْهِي","chalg‘itmoq"),
      dictionaryBob("V","تَلَهَّى","يَتَلَهَّى","ovunmoq, chalg‘ib qolmoq"),
      dictionaryBob("VI","تَلَاهَى","يَتَلَاهَى","birga o‘ynab ovunmoq"),
      dictionaryBob("X","اِسْتَلْهَى","يَسْتَلْهِي","to‘xtatib turmoq")
    ],
    'سلك':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَلَكَ", "يَسْلُكُ", "(yo‘lga) kirmoq, kiritmoq", bobMeanings.I],
      dictionaryBob("II","سَلَّكَ","يُسَلِّكُ","tiqinini ochib tozalamoq"),
      dictionaryBob("IV","أَسْلَكَ","يُسْلِكُ","kiritmoq")
    ],
    'عرج':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَرَجَ", "يَعْرُجُ", "ko‘tarilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَرِجَ", "يَعْرَجُ", "cho‘loq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","عَرَّجَ","يُعَرِّجُ","burilmoq, yo‘l-yo‘lakay to‘xtamoq"),
      dictionaryBob("IV","أَعْرَجَ","يُعْرِجُ","cho‘loq qilmoq"),
      dictionaryBob("V","تَعَرَّجَ","يَتَعَرَّجُ","egri-bugri bo‘lmoq"),
      dictionaryBob("VI","تَعَارَجَ","يَتَعَارَجُ","o‘zini cho‘loq ko‘rsatmoq"),
      dictionaryBob("VII","اِنْعَرَجَ","يَنْعَرِجُ","burilmoq, og‘moq")
    ],
    'سكر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَكَرَ", "يَسْكُرُ", "tinchimoq, bosilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَكِرَ", "يَسْكَرُ", "mast bo‘lmoq, to‘lmoq", bobMeanings.I],
      dictionaryBob("II","سَكَّرَ","يُسَكِّرُ","qattiq mast qilmoq, (ko‘zni) to‘smoq"),
      dictionaryBob("IV","أَسْكَرَ","يُسْكِرُ","mast qilmoq"),
      dictionaryBob("VI","تَسَاكَرَ","يَتَسَاكَرُ","o‘zini mast ko‘rsatmoq")
    ],
    'قنط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَنَطَ", "يَقْنُطُ", "butunlay noumid bo‘lmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَنَطَ", "يَقْنِطُ", "butunlay noumid bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَنِطَ", "يَقْنَطُ", "butunlay noumid bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","قَنَّطَ","يُقَنِّطُ","noumid qilmoq"),
      dictionaryBob("IV","أَقْنَطَ","يُقْنِطُ","noumid qilmoq")
    ],
    'فضح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "فَضَحَ", "يَفْضَحُ", "aybini ochmoq, sharmanda qilmoq", bobMeanings.I],
      dictionaryBob("III","فَاضَحَ","يُفَاضِحُ","aybini ochmoq"),
      dictionaryBob("VI","تَفَاضَحَ","يَتَفَاضَحُ","bir-birining aybini ochmoq"),
      dictionaryBob("VII","اِنْفَضَحَ","يَنْفَضِحُ","sharmanda bo‘lmoq"),
      dictionaryBob("VIII","اِفْتَضَحَ","يَفْتَضِحُ","aybi ochilmoq")
    ],
    'خفض':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَفَضَ", "يَخْفِضُ", "pasaytirmoq, tushirmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "خَفُضَ", "يَخْفُضُ", "(turmush) farovon bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَفَّضَ","يُخَفِّضُ","kamaytirmoq, yengillatmoq"),
      dictionaryBob("VII","اِنْخَفَضَ","يَنْخَفِضُ","pastga tushmoq"),
      dictionaryBob("VIII","اِخْتَفَضَ","يَخْتَفِضُ","pasaymoq")
    ],
    'صدع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "صَدَعَ", "يَصْدَعُ", "yormoq, ochiq aytmoq", bobMeanings.I],
      dictionaryBob("II","صَدَّعَ","يُصَدِّعُ","qattiq yormoq, boshni og‘ritmoq"),
      dictionaryBob("V","تَصَدَّعَ","يَتَصَدَّعُ","yorilmoq, tarqalmoq"),
      dictionaryBob("VII","اِنْصَدَعَ","يَنْصَدِعُ","yorilmoq")
    ],
    'خيب':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَابَ", "يَخِيبُ", "noumid bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَيَّبَ","يُخَيِّبُ","noumid qilmoq")
    ],
    'جرع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَرَعَ", "يَجْرَعُ", "yutmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَرِعَ", "يَجْرَعُ", "(arqon tolasi) buralib chiqmoq", bobMeanings.I],
      dictionaryBob("II","جَرَّعَ","يُجَرِّعُ","qultumlab ichirmoq"),
      dictionaryBob("IV","أَجْرَعَ","يُجْرِعُ","arqon tolasini yo‘g‘on eshmoq"),
      dictionaryBob("V","تَجَرَّعَ","يَتَجَرَّعُ","qultumlab yutmoq"),
      dictionaryBob("VIII","اِجْتَرَعَ","يَجْتَرِعُ","yutmoq, ketma-ket qultumlamoq")
    ],
    'سوغ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَاغَ", "يَسُوغُ", "tomoqdan oson o‘tmoq, joiz bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","سَوَّغَ","يُسَوِّغُ","joiz qilmoq"),
      dictionaryBob("IV","أَسَاغَ","يُسِيغُ","yoqimli qilib yutmoq"),
      dictionaryBob("X","اِسْتَسَاغَ","يَسْتَسِيغُ","yoqimli sanamoq")
    ],
    'جزع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَزَعَ", "يَجْزَعُ", "kesmoq, bo‘laklamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَزِعَ", "يَجْزَعُ", "sabrsizlik qilmoq", bobMeanings.I],
      dictionaryBob("II","جَزَّعَ","يُجَزِّعُ","(xurmo) qisman pishmoq"),
      dictionaryBob("IV","أَجْزَعَ","يُجْزِعُ","sabrsizlikka solmoq"),
      dictionaryBob("V","تَجَزَّعَ","يَتَجَزَّعُ","parchalanmoq"),
      dictionaryBob("VII","اِنْجَزَعَ","يَنْجَزِعُ","o‘rtasidan uzilmoq"),
      dictionaryBob("VIII","اِجْتَزَعَ","يَجْتَزِعُ","kesib olmoq")
    ],
    'جثث':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَثَّ", "يَجُثُّ", "sug‘urmoq, (ari) g‘uvillamoq", bobMeanings.I],
      dictionaryBob("VII","اِنْجَثَّ","يَنْجَثُّ","uzilmoq, sug‘urilmoq"),
      dictionaryBob("VIII","اِجْتَثَّ","يَجْتَثُّ","ildizi bilan sug‘urmoq")
    ],
    'حصي':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَصِيَ", "يَحْصَى", "(yer) mayda toshli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","حَصَّى","يُحَصِّي","asramoq"),
      dictionaryBob("IV","أَحْصَى","يُحْصِي","sanab adog‘iga yetmoq"),
      dictionaryBob("V","تَحَصَّى","يَتَحَصَّى","saqlanmoq")
    ],
    'شخص':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "شَخَصَ", "يَشْخَصُ", "ko‘tarilmoq, (ko‘z) tikilib qolmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "شَخُصَ", "يَشْخُصُ", "gavdali bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","شَخَّصَ","يُشَخِّصُ","aniqlab ajratmoq"),
      dictionaryBob("IV","أَشْخَصَ","يُشْخِصُ","jo‘natish vaqti yetmoq"),
      dictionaryBob("V","تَشَخَّصَ","يَتَشَخَّصُ","aniq bo‘lmoq")
    ],
    'زول':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَالَ", "يَزُولُ", "ko‘chmoq, yo‘q bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","زَوَّلَ","يُزَوِّلُ","ketkazmoq"),
      dictionaryBob("III","زَاوَلَ","يُزَاوِلُ","shug‘ullanmoq"),
      dictionaryBob("IV","أَزَالَ","يُزِيلُ","ketkazmoq, yo‘qotmoq"),
      dictionaryBob("V","تَزَوَّلَ","يَتَزَوَّلُ","zakiy yigit bo‘lmoq"),
      dictionaryBob("VII","اِنْزَالَ","يَنْزَالُ","ketmoq, ajralmoq"),
      dictionaryBob("X","اِسْتَزَالَ","يَسْتَزِيلُ","ketishini kutmoq")
    ],
    'جهر':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَهَرَ", "يَجْهَرُ", "oshkor bo‘lmoq, ovozni ko‘tarmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَهِرَ", "يَجْهَرُ", "quyoshdan ko‘zi qamashmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "جَهُرَ", "يَجْهُرُ", "ovozi baland bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","جَاهَرَ","يُجَاهِرُ","oshkora qilmoq"),
      dictionaryBob("IV","أَجْهَرَ","يُجْهِرُ","baland ovoz bilan tanilmoq, oshkor qilmoq"),
      dictionaryBob("VI","تَجَاهَرَ","يَتَجَاهَرُ","o‘zini ko‘zi qamashgandek ko‘rsatmoq"),
      dictionaryBob("VIII","اِجْتَهَرَ","يَجْتَهِرُ","to‘siqsiz ko‘rmoq"),
      ["Mulhaq 4", "فَعْوَلَ", "يُفَعْوِلُ", "جَهْوَرَ", "يُجَهْوِرُ", "ovozini ko‘tarib gapirmoq", bobMeanings.I]
    ],
    'سيل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "سَالَ", "يَسِيلُ", "oqmoq", bobMeanings.I],
      dictionaryBob("II","سَيَّلَ","يُسَيِّلُ","oqizmoq"),
      dictionaryBob("IV","أَسَالَ","يُسِيلُ","oqizmoq, eritmoq"),
      dictionaryBob("V","تَسَيَّلَ","يَتَسَيَّلُ","oqmoq"),
      dictionaryBob("VI","تَسَايَلَ","يَتَسَايَلُ","har tomondan oqib kelmoq")
    ],
    'مكث':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَكَثَ", "يَمْكُثُ", "to‘xtab kutmoq, turib qolmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "مَكُثَ", "يَمْكُثُ", "turib qolmoq", bobMeanings.I],
      dictionaryBob("II","مَكَّثَ","يُمَكِّثُ","turishga undamoq"),
      dictionaryBob("IV","أَمْكَثَ","يُمْكِثُ","turishga undamoq"),
      dictionaryBob("V","تَمَكَّثَ","يَتَمَكَّثُ","shoshmay kutmoq")
    ],
    'محو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَحَا", "يَمْحُو", "o‘chirmoq, izini yo‘qotmoq", bobMeanings.I],
      dictionaryBob("V","تَمَحَّى","يَتَمَحَّى","aybini o‘chirishlarini so‘ramoq"),
      dictionaryBob("VII","اِنْمَحَى","يَنْمَحِي","o‘chib ketmoq")
    ],
    'طرح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "طَرَحَ", "يَطْرَحُ", "tashlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "طَرِحَ", "يَطْرَحُ", "uzoqlashmoq", bobMeanings.I],
      dictionaryBob("II","طَرَّحَ","يُطَرِّحُ","tashlamoq, (binoni) juda baland qilmoq"),
      dictionaryBob("III","طَارَحَ","يُطَارِحُ","suhbatlashib bahslashmoq"),
      dictionaryBob("V","تَطَرَّحَ","يَتَطَرَّحُ","holsiz odamdek yurmoq"),
      dictionaryBob("VI","تَطَارَحَ","يَتَطَارَحُ","o‘zaro suhbatlashmoq"),
      dictionaryBob("VIII","اِطَّرَحَ","يَطَّرِحُ","tashlab yubormoq")
    ],
    'لقط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَقَطَ", "يَلْقُطُ", "yerdan terib olmoq", bobMeanings.I],
      dictionaryBob("III","لَاقَطَ","يُلَاقِطُ","ro‘parasida turmoq"),
      dictionaryBob("V","تَلَقَّطَ","يَتَلَقَّطُ","har yerdan terib yig‘moq"),
      dictionaryBob("VIII","اِلْتَقَطَ","يَلْتَقِطُ","topib olmoq")
    ],
    'رتع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "رَتَعَ", "يَرْتَعُ", "mo‘l-ko‘llikda yeb-ichib yayramoq", bobMeanings.I],
      dictionaryBob("IV","أَرْتَعَ","يُرْتِعُ","serob o‘tloqqa tushmoq, o‘t undirmoq")
    ],
    'سول':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَالَ", "يَسَالُ", "so‘ramoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَوِلَ", "يَسْوَلُ", "osilib bo‘shashmoq", bobMeanings.I],
      dictionaryBob("II","سَوَّلَ","يُسَوِّلُ","yomonlikni chiroyli qilib ko‘rsatmoq"),
      dictionaryBob("V","تَسَوَّلَ","يَتَسَوَّلُ","tilanchilik qilmoq")
    ],
    'كرم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَرَمَ", "يَكْرُمُ", "saxiylikda g‘olib kelmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "كَرُمَ", "يَكْرُمُ", "saxiy, olijanob bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","كَرَّمَ","يُكَرِّمُ","ulug‘lamoq"),
      dictionaryBob("III","كَارَمَ","يُكَارِمُ","saxiylikda bellashmoq"),
      dictionaryBob("IV","أَكْرَمَ","يُكْرِمُ","hurmat qilmoq, izzatlamoq"),
      dictionaryBob("V","تَكَرَّمَ","يَتَكَرَّمُ","marhamat ko‘rsatmoq"),
      dictionaryBob("VI","تَكَارَمَ","يَتَكَارَمُ","(past ishdan) o‘zini yuqori tutmoq"),
      dictionaryBob("X","اِسْتَكْرَمَ","يَسْتَكْرِمُ","asl, a’losini izlamoq")
    ],
    'غلق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَلَقَ", "يَغْلِقُ", "eshikni yopmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَلِقَ", "يَغْلَقُ", "ochilishi qiyin bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","غَلَّقَ","يُغَلِّقُ","mahkam yopmoq"),
      dictionaryBob("III","غَالَقَ","يُغَالِقُ","garov bog‘lashmoq"),
      dictionaryBob("IV","أَغْلَقَ","يُغْلِقُ","yopib qulflamoq"),
      dictionaryBob("VII","اِنْغَلَقَ","يَنْغَلِقُ","yopilmoq"),
      dictionaryBob("X","اِسْتَغْلَقَ","يَسْتَغْلِقُ","tushunish yoki ochish qiyin bo‘lmoq")
    ],
    'هيت':[
      dictionaryBob("II","هَيَّتَ","يُهَيِّتُ","baqirib chaqirmoq")
    ],
    'قدد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَدَّ", "يَقُدُّ", "uzunasiga yirtmoq, kesmoq", bobMeanings.I],
      dictionaryBob("II","قَدَّدَ","يُقَدِّدُ","tilib quritmoq"),
      dictionaryBob("V","تَقَدَّدَ","يَتَقَدَّدُ","yorilmoq, bo‘linib ketmoq"),
      dictionaryBob("VII","اِنْقَدَّ","يَنْقَدُّ","yirtilmoq")
    ],
    'سجن':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَجَنَ", "يَسْجُنُ", "qamamoq", bobMeanings.I],
      dictionaryBob("II","سَجَّنَ","يُسَجِّنُ","qamamoq, xurmo tagiga chuqur qazimoq")
    ],
    'شغف':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "شَغَفَ", "يَشْغَفُ", "qalbini egallamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَغِفَ", "يَشْغَفُ", "qattiq sevib qolmoq", bobMeanings.I],
      dictionaryBob("V","تَشَغَّفَ","يَتَشَغَّفُ","qalbini egallab bezovta qilmoq")
    ],
    'لوم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَامَ", "يَلُومُ", "malomat qilmoq", bobMeanings.I],
      dictionaryBob("II","لَوَّمَ","يُلَوِّمُ","qattiq malomat qilmoq"),
      dictionaryBob("III","لَاوَمَ","يُلَاوِمُ","bir-birini malomat qilmoq"),
      dictionaryBob("IV","أَلَامَ","يُلِيمُ","malomatga loyiq ish qilmoq"),
      dictionaryBob("V","تَلَوَّمَ","يَتَلَوَّمُ","to‘xtalib kutmoq"),
      dictionaryBob("VIII","اِلْتَامَ","يَلْتَامُ","malomatni qabul qilmoq"),
      dictionaryBob("X","اِسْتَلَامَ","يَسْتَلِيمُ","malomatga sazovor bo‘lmoq")
    ],
    'صبو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَبَا", "يَصْبُو", "moyil bo‘lmoq, o‘yin-kulgiga berilmoq", bobMeanings.I]
    ],
    'عصر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَصَرَ", "يَعْصِرُ", "siqib shirasini olmoq", bobMeanings.I],
      dictionaryBob("II","عَصَّرَ","يُعَصِّرُ","(ekin) boshoq g‘ilofini chiqarmoq"),
      dictionaryBob("III","عَاصَرَ","يُعَاصِرُ","zamondosh bo‘lmoq"),
      dictionaryBob("IV","أَعْصَرَ","يُعْصِرُ","asr vaqtiga kirmoq, balog‘atga yetmoq"),
      dictionaryBob("V","تَعَصَّرَ","يَتَعَصَّرُ","siqilmoq, yig‘lamoq"),
      dictionaryBob("VI","تَعَاصَرَ","يَتَعَاصَرُ","bir davrda yashamoq"),
      dictionaryBob("VII","اِنْعَصَرَ","يَنْعَصِرُ","siqilmoq"),
      dictionaryBob("VIII","اِعْتَصَرَ","يَعْتَصِرُ","oz-ozdan ichib o‘tkazmoq")
    ],
    'عبر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَبَرَ", "يَعْبُرُ", "kechib o‘tmoq, ta’bir qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَبِرَ", "يَعْبَرُ", "ko‘z yosh to‘kmoq", bobMeanings.I],
      dictionaryBob("II","عَبَّرَ","يُعَبِّرُ","ifodalamoq"),
      dictionaryBob("VIII","اِعْتَبَرَ","يَعْتَبِرُ","ibrat olmoq"),
      dictionaryBob("X","اِسْتَعْبَرَ","يَسْتَعْبِرُ","ko‘z yoshi oqmoq")
    ],
    'زرع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "زَرَعَ", "يَزْرَعُ", "ekin ekmoq", bobMeanings.I],
      dictionaryBob("III","زَارَعَ","يُزَارِعُ","ekin sheriklik shartnomasi tuzmoq"),
      dictionaryBob("IV","أَزْرَعَ","يُزْرِعُ","ekin o‘sib barg chiqarmoq"),
      dictionaryBob("VIII","اِزْدَرَعَ","يَزْدَرِعُ","ekin ekmoq")
    ],
    'حصد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَصَدَ", "يَحْصُدُ", "ekinni o‘rmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَصَدَ", "يَحْصِدُ", "ekinni o‘rmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَصِدَ", "يَحْصَدُ", "pishiq eshilgan bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْصَدَ","يُحْصِدُ","o‘rim vaqti yetmoq"),
      dictionaryBob("V","تَحَصَّدَ","يَتَحَصَّدُ","pishiq bo‘lmoq"),
      dictionaryBob("VIII","اِحْتَصَدَ","يَحْتَصِدُ","o‘rib olmoq"),
      dictionaryBob("X","اِسْتَحْصَدَ","يَسْتَحْصِدُ","mustahkamlanmoq, o‘rimga yetilmoq")
    ],
    'غيث':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَاثَ", "يَغِيثُ", "yomg‘ir yog‘dirmoq", bobMeanings.I],
      dictionaryBob("IV","أَغَاثَ","يُغِيثُ","duoni ijobat qilmoq, yordamga yetmoq")
    ],
    'جهز':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَهَزَ", "يَجْهَزُ", "yaradorni tez o‘ldirib tugatmoq", bobMeanings.I],
      dictionaryBob("II","جَهَّزَ","يُجَهِّزُ","ta’minlab tayyorlamoq"),
      dictionaryBob("IV","أَجْهَزَ","يُجْهِزُ","yaradorni o‘ldirib tugatmoq"),
      dictionaryBob("V","تَجَهَّزَ","يَتَجَهَّزُ","hozirlik ko‘rmoq")
    ],
    'كيل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَالَ", "يَكِيلُ", "o‘lchab bermoq", bobMeanings.I],
      dictionaryBob("II","كَيَّلَ","يُكَيِّلُ","mubolag‘a bilan o‘lchamoq, qo‘rqoqlik qilmoq"),
      dictionaryBob("III","كَايَلَ","يُكَايِلُ","bir xil javob qaytarmoq"),
      dictionaryBob("VI","تَكَايَلَ","يَتَكَايَلُ","bir-biriga o‘lchab bermoq"),
      dictionaryBob("VIII","اِكْتَالَ","يَكْتَالُ","o‘lchab olmoq")
    ],
    'مير':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "مَارَ", "يَمِيرُ", "oilaga oziq-ovqat keltirmoq", bobMeanings.I],
      dictionaryBob("IV","أَمَارَ","يُمِيرُ","oziq-ovqat keltirmoq, eritmoq"),
      dictionaryBob("VIII","اِمْتَارَ","يَمْتَارُ","oziq-ovqat g‘amlamoq")
    ],
    'فقد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَقَدَ", "يَفْقِدُ", "yo‘qotmoq", bobMeanings.I],
      dictionaryBob("IV","أَفْقَدَ","يُفْقِدُ","yo‘qottirmoq"),
      dictionaryBob("V","تَفَقَّدَ","يَتَفَقَّدُ","yo‘qlab surishtirmoq"),
      dictionaryBob("VI","تَفَاقَدَ","يَتَفَاقَدُ","bir-birini yo‘qotmoq"),
      dictionaryBob("VIII","اِفْتَقَدَ","يَفْتَقِدُ","yo‘qlamoq, izlamoq")
    ],
    'سرق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "سَرَقَ", "يَسْرِقُ", "o‘g‘irlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَرِقَ", "يَسْرَقُ", "yashirin bo‘lmoq, zaiflashmoq", bobMeanings.I],
      dictionaryBob("II","سَرَّقَ","يُسَرِّقُ","o‘g‘rilikda ayblamoq"),
      dictionaryBob("III","سَارَقَ","يُسَارِقُ","o‘g‘rincha qaramoq"),
      dictionaryBob("V","تَسَرَّقَ","يَتَسَرَّقُ","oz-ozdan o‘g‘irlamoq"),
      dictionaryBob("VII","اِنْسَرَقَ","يَنْسَرِقُ","bo‘shashib zaiflashmoq"),
      dictionaryBob("VIII","اِسْتَرَقَ","يَسْتَرِقُ","o‘g‘rincha olmoq, yashirin quloq solmoq")
    ],
    'برح':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَرَحَ", "يَبْرُحُ", "ketmoq, g‘azablanmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَرِحَ", "يَبْرَحُ", "joyidan jilmoq", bobMeanings.I],
      dictionaryBob("II","بَرَّحَ","يُبَرِّحُ","mashaqqatni aritmoq, qattiq azoblamoq"),
      dictionaryBob("III","بَارَحَ","يُبَارِحُ","tark etmoq, oshkor qilmoq"),
      dictionaryBob("IV","أَبْرَحَ","يُبْرِحُ","qattiq ozor bermoq"),
      dictionaryBob("V","تَبَرَّحَ","يَتَبَرَّحُ","ketmoq")
    ],
    'فتا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "فَتَأَ", "يَفْتَأُ", "davom etmoq (inkor bilan)", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَتِئَ", "يَفْتَأُ", "davom etmoq (inkor bilan)", bobMeanings.I],
      dictionaryBob("IV","أَفْتَأَ","يُفْتِئُ","davom etmoq (inkor bilan)")
    ],
    'شكو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَكَا", "يَشْكُو", "shikoyat qilmoq", bobMeanings.I],
      dictionaryBob("II","شَكَّى","يُشَكِّي","suv meshi olmoq, shikoyatini bartaraf etmoq"),
      dictionaryBob("III","شَاكَى","يُشَاكِي","shikoyat qilmoq"),
      dictionaryBob("IV","أَشْكَى","يُشْكِي","shikoyatchining haqini olib bermoq"),
      dictionaryBob("V","تَشَكَّى","يَتَشَكَّى","shikoyat qilmoq"),
      dictionaryBob("VI","تَشَاكَى","يَتَشَاكَى","bir-biriga shikoyat qilmoq"),
      dictionaryBob("VIII","اِشْتَكَى","يَشْتَكِي","shikoyat qilmoq, kasallanmoq")
    ],
    'اثر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَثَرَ", "يَأْثُرُ", "izidan bormoq, rivoyat qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَثِرَ", "يَأْثَرُ", "o‘zini ustun qo‘ymoq", bobMeanings.I],
      dictionaryBob("II","أَثَّرَ","يُؤَثِّرُ","ta’sir qilmoq, iz qoldirmoq"),
      dictionaryBob("IV","آثَرَ","يُؤْثِرُ","afzal ko‘rmoq"),
      dictionaryBob("V","تَأَثَّرَ","يَتَأَثَّرُ","ta’sirlanmoq"),
      dictionaryBob("VIII","اِئْتَثَرَ","يَأْتَثِرُ","izidan bormoq"),
      dictionaryBob("X","اِسْتَأْثَرَ","يَسْتَأْثِرُ","faqat o‘ziga xos qilib olmoq")
    ],
    'فند':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَنِدَ", "يَفْنَدُ", "keksalikdan aqli zaiflashmoq", bobMeanings.I],
      dictionaryBob("II","فَنَّدَ","يُفَنِّدُ","aqlsizga chiqarmoq, rad etmoq"),
      dictionaryBob("IV","أَفْنَدَ","يُفْنِدُ","fikrini xato sanamoq"),
      dictionaryBob("V","تَفَنَّدَ","يَتَفَنَّدُ","xato fikridan pushaymon bo‘lmoq"),
      dictionaryBob("VIII","اِفْتَنَدَ","يَفْتَنِدُ","keksalikdan holdan toymoq")
    ],
    'ثني':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "ثَنَى", "يَثْنِي", "buklamoq, qayirmoq", bobMeanings.I],
      dictionaryBob("II","ثَنَّى","يُثَنِّي","ikkita qilmoq, ikkinchi marta qilmoq"),
      dictionaryBob("IV","أَثْنَى","يُثْنِي","maqtamoq, kurak tishini tashlamoq"),
      dictionaryBob("V","تَثَنَّى","يَتَثَنَّى","bukilmoq, tebranib yurmoq"),
      dictionaryBob("VI","تَثَانَى","يَتَثَانَى","yaxshiliklarini so‘zlashmoq"),
      dictionaryBob("VII","اِنْثَنَى","يَنْثَنِي","bukilmoq, qaytmoq"),
      dictionaryBob("VIII","اِثَّنَى","يَثَّنِي","bukilmoq"),
      dictionaryBob("X","اِسْتَثْنَى","يَسْتَثْنِي","istisno qilmoq")
    ],
    'خبت':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَبَتَ", "يَخْبُتُ", "tinch bo‘lmoq, (nom) unutilmoq", bobMeanings.I],
      dictionaryBob("IV","أَخْبَتَ","يُخْبِتُ","kamtarlik bilan bo‘ysunmoq")
    ],
    'لزم':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَزِمَ", "يَلْزَمُ", "doim birga bo‘lmoq, lozim bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","لَازَمَ","يُلَازِمُ","ajralmay yurmoq"),
      dictionaryBob("IV","أَلْزَمَ","يُلْزِمُ","majburlab yuklamoq"),
      dictionaryBob("VIII","اِلْتَزَمَ","يَلْتَزِمُ","zimmasiga olmoq"),
      dictionaryBob("X","اِسْتَلْزَمَ","يَسْتَلْزِمُ","taqozo qilmoq")
    ],
    'زري':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "زَرَى", "يَزْرِي", "ayblamoq", bobMeanings.I],
      dictionaryBob("III","زَارَى","يُزَارِي","ayblamoq, koyimoq"),
      dictionaryBob("IV","أَزْرَى","يُزْرِي","mensimay qaramoq"),
      dictionaryBob("V","تَزَرَّى","يَتَزَرَّى","ayblamoq"),
      dictionaryBob("VIII","اِزْدَرَى","يَزْدَرِي","past sanamoq"),
      dictionaryBob("X","اِسْتَزْرَى","يَسْتَزْرِي","past sanamoq")
    ],
    'خطب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَطَبَ", "يَخْطُبُ", "xutba qilmoq, sovchilik qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَطِبَ", "يَخْطَبُ", "sarg‘ish-yashil tusli bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "خَطُبَ", "يَخْطُبُ", "notiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَطَّبَ","يُخَطِّبُ","sovchiligini qabul qilmoq"),
      dictionaryBob("III","خَاطَبَ","يُخَاطِبُ","so‘zlashmoq, murojaat qilmoq"),
      dictionaryBob("IV","أَخْطَبَ","يُخْطِبُ","sovchiligiga rozi bo‘lmoq"),
      dictionaryBob("VI","تَخَاطَبَ","يَتَخَاطَبُ","o‘zaro so‘zlashmoq"),
      dictionaryBob("VIII","اِخْتَطَبَ","يَخْتَطِبُ","(ayolga) sovchi bo‘lmoq")
    ],
    'فور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَارَ", "يَفُورُ", "qaynab chiqmoq, otilib chiqmoq", bobMeanings.I],
      dictionaryBob("II","فَوَّرَ","يُفَوِّرُ","qaynatmoq"),
      dictionaryBob("IV","أَفَارَ","يُفِيرُ","qaynatib toshirmoq")
    ],
    'ركب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَكَبَ", "يَرْكُبُ", "tizzasiga urmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَكِبَ", "يَرْكَبُ", "minmoq, tizzasi katta bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","رَكَّبَ","يُرَكِّبُ","mindirmoq, yig‘ib tuzmoq"),
      dictionaryBob("IV","أَرْكَبَ","يُرْكِبُ","mindirmoq, minishga yaramoq"),
      dictionaryBob("VI","تَرَاكَبَ","يَتَرَاكَبُ","ustma-ust to‘planmoq"),
      dictionaryBob("VIII","اِرْتَكَبَ","يَرْتَكِبُ","(gunoh) qilmoq"),
      dictionaryBob("X","اِسْتَرْكَبَ","يَسْتَرْكِبُ","mindirishni so‘ramoq")
    ],
    'بلع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "بَلَعَ", "يَبْلَعُ", "yutmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَلِعَ", "يَبْلَعُ", "yutmoq", bobMeanings.I],
      dictionaryBob("II","بَلَّعَ","يُبَلِّعُ","yuttirmoq, (oqarish) ko‘rinmoq"),
      dictionaryBob("IV","أَبْلَعَ","يُبْلِعُ","yuttirmoq"),
      dictionaryBob("V","تَبَلَّعَ","يَتَبَلَّعُ","yutmoq"),
      dictionaryBob("VIII","اِبْتَلَعَ","يَبْتَلِعُ","yutib yubormoq")
    ],
    'قلع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "قَلَعَ", "يَقْلَعُ", "sug‘urib olmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَلِعَ", "يَقْلَعُ", "egarda o‘rnashib o‘tira olmaslik", bobMeanings.I],
      dictionaryBob("II","قَلَّعَ","يُقَلِّعُ","butkul sug‘urmoq"),
      dictionaryBob("IV","أَقْلَعَ","يُقْلِعُ","tarqalmoq, to‘xtamoq"),
      dictionaryBob("V","تَقَلَّعَ","يَتَقَلَّعُ","shaxdam yurmoq"),
      dictionaryBob("VII","اِنْقَلَعَ","يَنْقَلِعُ","sug‘urilmoq"),
      dictionaryBob("VIII","اِقْتَلَعَ","يَقْتَلِعُ","sug‘urib olmoq")
    ],
    'غيض':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَاضَ", "يَغِيضُ", "yerga singib kamaymoq, kamaytirmoq", bobMeanings.I],
      dictionaryBob("II","غَيَّضَ","يُغَيِّضُ","kamaytirmoq, chakalakzorga o‘rganmoq"),
      dictionaryBob("IV","أَغَاضَ","يُغِيضُ","kamaytirmoq"),
      dictionaryBob("VII","اِنْغَاضَ","يَنْغَاضُ","kamayib ketmoq")
    ],
    'عرو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَرَا", "يَعْرُو", "yetmoq, chulg‘amoq", bobMeanings.I],
      dictionaryBob("II","عَرَّى","يُعَرِّي","tutqich qilmoq"),
      dictionaryBob("IV","أَعْرَى","يُعْرِي","tutqich o‘rnatmoq"),
      dictionaryBob("VIII","اِعْتَرَى","يَعْتَرِي","yetmoq, duchor qilmoq")
    ],
    'نكر':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَكِرَ", "يَنْكَرُ", "tanimaslik, zukko bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "نَكُرَ", "يَنْكُرُ", "og‘ir, xunuk bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","نَكَّرَ","يُنَكِّرُ","tanib bo‘lmas qilib o‘zgartirmoq"),
      dictionaryBob("III","نَاكَرَ","يُنَاكِرُ","hiyla qilmoq, urushmoq"),
      dictionaryBob("IV","أَنْكَرَ","يُنْكِرُ","inkor qilmoq"),
      dictionaryBob("V","تَنَكَّرَ","يَتَنَكَّرُ","qiyofasini o‘zgartirmoq"),
      dictionaryBob("VI","تَنَاكَرَ","يَتَنَاكَرُ","bilmaslikka olmoq"),
      dictionaryBob("X","اِسْتَنْكَرَ","يَسْتَنْكِرُ","xunuk sanamoq")
    ],
    'وجس':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَجَسَ", "يَجِسُ", "ko‘ngliga tushgan narsadan cho‘chimoq", bobMeanings.I],
      dictionaryBob("IV","أَوْجَسَ","يُوجِسُ","ichida qo‘rquv sezmoq"),
      dictionaryBob("V","تَوَجَّسَ","يَتَوَجَّسُ","sekin tovushga quloq tutmoq")
    ],
    'ولد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَلَدَ", "يَلِدُ", "tug‘moq", bobMeanings.I],
      dictionaryBob("II","وَلَّدَ","يُوَلِّدُ","tug‘dirib olmoq, vujudga keltirmoq"),
      dictionaryBob("IV","أَوْلَدَ","يُولِدُ","tug‘ish vaqti yetmoq"),
      dictionaryBob("V","تَوَلَّدَ","يَتَوَلَّدُ","kelib chiqmoq"),
      dictionaryBob("VI","تَوَالَدَ","يَتَوَالَدُ","nasl qoldirib ko‘paymoq"),
      dictionaryBob("X","اِسْتَوْلَدَ","يَسْتَوْلِدُ","farzand talab qilmoq")
    ],
    'هرع':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "هَرِعَ", "يَهْرَعُ", "tez yurmoq, oqmoq", bobMeanings.I],
      dictionaryBob("II","هَرَّعَ","يُهَرِّعُ","(nayzani) to‘g‘rilamoq"),
      dictionaryBob("IV","أَهْرَعَ","يُهْرِعُ","shoshib yugurmoq"),
      dictionaryBob("V","تَهَرَّعَ","يَتَهَرَّعُ","shoshib bormoq"),
      dictionaryBob("VIII","اِهْتَرَعَ","يَهْتَرِعُ","(cho‘pni) sindirmoq")
    ],
    'سري':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "سَرَى", "يَسْرِي", "tunda yurmoq", bobMeanings.I],
      dictionaryBob("II","سَرَّى","يُسَرِّي","lashkar bo‘linmasini jo‘natmoq"),
      dictionaryBob("III","سَارَى","يُسَارِي","tunda birga yurmoq"),
      dictionaryBob("IV","أَسْرَى","يُسْرِي","tunda olib yurmoq"),
      dictionaryBob("V","تَسَرَّى","يَتَسَرَّى","bo‘linma bilan chiqmoq"),
      dictionaryBob("VIII","اِسْتَرَى","يَسْتَرِي","tunda yurmoq, tanlab olmoq")
    ],
    'نوب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَابَ", "يَنُوبُ", "yaqinlashmoq, o‘rnini bosmoq", bobMeanings.I],
      dictionaryBob("II","نَوَّبَ","يُنَوِّبُ","navbat belgilamoq"),
      dictionaryBob("III","نَاوَبَ","يُنَاوِبُ","navbatlashmoq"),
      dictionaryBob("IV","أَنَابَ","يُنِيبُ","qayta-qayta qaytmoq, o‘rinbosar qilmoq"),
      dictionaryBob("VI","تَنَاوَبَ","يَتَنَاوَبُ","navbat bilan qilmoq"),
      dictionaryBob("VIII","اِنْتَابَ","يَنْتَابُ","boshiga tushmoq, qayta-qayta bormoq"),
      dictionaryBob("X","اِسْتَنَابَ","يَسْتَنِيبُ","o‘rniga vakil qilmoq")
    ],
    'رجم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَجَمَ", "يَرْجُمُ", "toshbo‘ron qilmoq", bobMeanings.I],
      dictionaryBob("II","رَجَّمَ","يُرَجِّمُ","taxmin bilan gapirmoq"),
      dictionaryBob("III","رَاجَمَ","يُرَاجِمُ","himoya qilib tortishmoq"),
      dictionaryBob("VIII","اِرْتَجَمَ","يَرْتَجِمُ","ustma-ust uyulmoq"),
      dictionaryBob("X","اِسْتَرْجَمَ","يَسْتَرْجِمُ","toshbo‘ron qilishni so‘ramoq")
    ],
    'ورد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَرَدَ", "يَرِدُ", "yetib kelmoq, suvga kelmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَرُدَ", "يَوْرُدُ", "qizg‘ish tusli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَرَّدَ","يُوَرِّدُ","gulgun qilmoq"),
      dictionaryBob("III","وَارَدَ","يُوَارِدُ","birga yetib kelmoq"),
      dictionaryBob("IV","أَوْرَدَ","يُورِدُ","keltirmoq, zikr qilmoq"),
      dictionaryBob("V","تَوَرَّدَ","يَتَوَرَّدُ","qizarmoq, suv izlamoq"),
      dictionaryBob("VI","تَوَارَدَ","يَتَوَارَدُ","bir ma’noda to‘g‘ri kelib qolmoq"),
      dictionaryBob("X","اِسْتَوْرَدَ","يَسْتَوْرِدُ","olib kelmoq")
    ],
    'شقو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَقَا", "يَشْقُو", "badbaxtlikka solmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَقِيَ", "يَشْقَى", "badbaxt bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","شَاقَى","يُشَاقِي","mashaqqat chekmoq"),
      dictionaryBob("IV","أَشْقَى","يُشْقِي","badbaxt qilmoq")
    ],
    'سعد':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَعَدَ", "يَسْعَدُ", "baxtli qilmoq, qutli bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَعِدَ", "يَسْعَدُ", "baxtli bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","سَاعَدَ","يُسَاعِدُ","yordam bermoq"),
      dictionaryBob("IV","أَسْعَدَ","يُسْعِدُ","baxtli qilmoq"),
      dictionaryBob("X","اِسْتَسْعَدَ","يَسْتَسْعِدُ","qutli sanamoq")
    ],
    'طغي':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "طَغَى", "يَطْغَى", "haddan oshmoq", bobMeanings.I],
      dictionaryBob("IV","أَطْغَى","يُطْغِي","haddan oshirmoq"),
      dictionaryBob("VI","تَطَاغَى","يَتَطَاغَى","toshib ko‘tarilmoq")
    ],
    'ركن':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "رَكَنَ", "يَرْكَنُ", "moyil bo‘lmoq, suyanmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَكِنَ", "يَرْكَنُ", "moyil bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "رَكُنَ", "يَرْكُنُ", "vazmin bo‘lmoq", bobMeanings.I],
      dictionaryBob("V","تَرَكَّنَ","يَتَرَكَّنُ","mustahkam va vazmin bo‘lmoq")
    ],
    'ترف':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "تَرِفَ", "يَتْرَفُ", "farovonlikda yashamoq", bobMeanings.I],
      dictionaryBob("II","تَرَّفَ","يُتَرِّفُ","erkalatib boqmoq"),
      dictionaryBob("IV","أَتْرَفَ","يُتْرِفُ","mo‘l-ko‘l ne’mat bermoq"),
      dictionaryBob("V","تَتَرَّفَ","يَتَتَرَّفُ","ne’matda yashamoq"),
      dictionaryBob("X","اِسْتَتْرَفَ","يَسْتَتْرِفُ","boylikdan kibrlanmoq")
    ],
    'رهق':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَهِقَ", "يَرْهَقُ", "nodonlik qilmoq, yomonlikka qo‘l urmoq", bobMeanings.I],
      dictionaryBob("III","رَاهَقَ","يُرَاهِقُ","balog‘atga yaqinlashmoq"),
      dictionaryBob("IV","أَرْهَقَ","يُرْهِقُ","toqatidan ortig‘ini yuklamoq, yaqinlashmoq")
    ],
    'عزب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَزَبَ", "يَعْزُبُ", "uzoqlashmoq, g‘oyib bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","عَزَّبَ","يُعَزِّبُ","uzoqlashtirmoq"),
      dictionaryBob("IV","أَعْزَبَ","يُعْزِبُ","uzoqlashmoq, uzoqlashtirmoq"),
      dictionaryBob("V","تَعَزَّبَ","يَتَعَزَّبُ","bo‘ydoq yurmoq")
    ],
    'لفت':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "لَفَتَ", "يَلْفِتُ", "burmoq, qaytarmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَفِتَ", "يَلْفَتُ", "nodon bo‘lmoq, chapaqay ishlamoq", bobMeanings.I],
      dictionaryBob("II","لَفَّتَ","يُلَفِّتُ","burab qo‘ymoq"),
      dictionaryBob("V","تَلَفَّتَ","يَتَلَفَّتُ","qayta-qayta o‘girilib qaramoq"),
      dictionaryBob("VIII","اِلْتَفَتَ","يَلْتَفِتُ","o‘girilib qaramoq")
    ],
    'شدد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَدَّ", "يَشُدُّ", "mahkam bog‘lamoq, muhrlamoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "شَدَّ", "يَشِدُّ", "kuchli, mustahkam bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","شَدَّدَ","يُشَدِّدُ","kuchaytirmoq, mustahkamlamoq"),
      dictionaryBob("III","شَادَّ","يُشَادُّ","kuch sinashmoq"),
      dictionaryBob("IV","أَشَدَّ","يُشِدُّ","voyaga yetmoq"),
      dictionaryBob("V","تَشَدَّدَ","يَتَشَدَّدُ","qattiq turmoq, baxillik qilmoq"),
      dictionaryBob("VI","تَشَادَّ","يَتَشَادُّ","o‘zaro kuch sinashmoq"),
      dictionaryBob("VIII","اِشْتَدَّ","يَشْتَدُّ","kuchaymoq")
    ],
    'سيح':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "سَاحَ", "يَسِيحُ", "oqmoq, kezib yurmoq", bobMeanings.I],
      dictionaryBob("II","سَيَّحَ","يُسَيِّحُ","ko‘p gapirmoq, bezab gapirmoq"),
      dictionaryBob("IV","أَسَاحَ","يُسِيحُ","oqizmoq"),
      dictionaryBob("VII","اِنْسَاحَ","يَنْسَاحُ","kengaymoq")
    ],
    'نقص':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَقَصَ", "يَنْقُصُ", "kamaymoq, kamaytirmoq", bobMeanings.I],
      dictionaryBob("II","نَقَّصَ","يُنَقِّصُ","juda kamaytirmoq"),
      dictionaryBob("IV","أَنْقَصَ","يُنْقِصُ","kamaytirmoq"),
      dictionaryBob("V","تَنَقَّصَ","يَتَنَقَّصُ","oz-ozdan olmoq, ayblamoq"),
      dictionaryBob("VI","تَنَاقَصَ","يَتَنَاقَصُ","asta-sekin kamaymoq"),
      dictionaryBob("VIII","اِنْتَقَصَ","يَنْتَقِصُ","kamaymoq, kamaytirmoq"),
      dictionaryBob("X","اِسْتَنْقَصَ","يَسْتَنْقِصُ","kam deb bilmoq")
    ],
    'جور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَارَ", "يَجُورُ", "zulm qilmoq, og‘moq", bobMeanings.I],
      dictionaryBob("II","جَوَّرَ","يُجَوِّرُ","zolim demoq, yiqitmoq"),
      dictionaryBob("III","جَاوَرَ","يُجَاوِرُ","qo‘shni bo‘lmoq"),
      dictionaryBob("IV","أَجَارَ","يُجِيرُ","panoh bermoq"),
      dictionaryBob("V","تَجَوَّرَ","يَتَجَوَّرُ","yonboshlamoq"),
      dictionaryBob("VI","تَجَاوَرَ","يَتَجَاوَرُ","o‘zaro qo‘shni bo‘lmoq"),
      dictionaryBob("VIII","اِجْتَوَرَ","يَجْتَوِرُ","qo‘shnilashmoq"),
      dictionaryBob("X","اِسْتَجَارَ","يَسْتَجِيرُ","panoh so‘ramoq")
    ],
    'رقب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَقَبَ", "يَرْقُبُ", "kutmoq, kuzatmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَقِبَ", "يَرْقَبُ", "bo‘yni yo‘g‘on bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","رَاقَبَ","يُرَاقِبُ","nazorat qilmoq"),
      dictionaryBob("IV","أَرْقَبَ","يُرْقِبُ","ruqbo qilib bermoq"),
      dictionaryBob("V","تَرَقَّبَ","يَتَرَقَّبُ","kutmoq"),
      dictionaryBob("VIII","اِرْتَقَبَ","يَرْتَقِبُ","kutmoq")
    ],
    'طعن':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَعَنَ", "يَطْعُنُ", "sanchmoq, ta’na qilmoq", bobMeanings.I],
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "طَعَنَ", "يَطْعَنُ", "sanchmoq, ta’na qilmoq", bobMeanings.I],
      dictionaryBob("III","طَاعَنَ","يُطَاعِنُ","nayzalashmoq"),
      dictionaryBob("VI","تَطَاعَنَ","يَتَطَاعَنُ","bir-biriga nayza urmoq"),
      dictionaryBob("VIII","اِطَّعَنَ","يَطَّعِنُ","o‘zaro sanchishmoq")
    ],
    'شفي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "شَفَى", "يَشْفِي", "shifo bermoq", bobMeanings.I],
      dictionaryBob("III","شَافَى","يُشَافِي","og‘zaki gaplashmoq"),
      dictionaryBob("IV","أَشْفَى","يُشْفِي","yoqasiga yetmoq"),
      dictionaryBob("V","تَشَفَّى","يَتَشَفَّى","alamdan chiqmoq"),
      dictionaryBob("VIII","اِشْتَفَى","يَشْتَفِي","tuzalmoq"),
      dictionaryBob("X","اِسْتَشْفَى","يَسْتَشْفِي","shifo so‘ramoq")
    ],
    'ضيق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "ضَاقَ", "يَضِيقُ", "tor bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","ضَيَّقَ","يُضَيِّقُ","toraytirmoq, qisib qo‘ymoq"),
      dictionaryBob("III","ضَايَقَ","يُضَايِقُ","bezovta qilmoq"),
      dictionaryBob("IV","أَضَاقَ","يُضِيقُ","tanglikka tushmoq"),
      dictionaryBob("VI","تَضَايَقَ","يَتَضَايَقُ","siqilmoq")
    ],
    'رحب':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَحِبَ", "يَرْحَبُ", "keng bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "رَحُبَ", "يَرْحُبُ", "keng bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","رَحَّبَ","يُرَحِّبُ","marhabo demoq, kengaytirmoq"),
      dictionaryBob("IV","أَرْحَبَ","يُرْحِبُ","kengaytirmoq"),
      dictionaryBob("VI","تَرَاحَبَ","يَتَرَاحَبُ","kengaymoq")
    ],
    'عطو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَطَا", "يَعْطُو", "qo‘l cho‘zib olmoq", bobMeanings.I],
      dictionaryBob("II","عَطَّى","يُعَطِّي","shoshirmoq"),
      dictionaryBob("III","عَاطَى","يُعَاطِي","qo‘liga tutqazmoq"),
      dictionaryBob("IV","أَعْطَى","يُعْطِي","bermoq"),
      dictionaryBob("V","تَعَطَّى","يَتَعَطَّى","hadya so‘ramoq"),
      dictionaryBob("VI","تَعَاطَى","يَتَعَاطَى","cho‘zilib olmoq, shug‘ullanmoq"),
      dictionaryBob("X","اِسْتَعْطَى","يَسْتَعْطِي","hadya so‘ramoq")
    ],
    'ضها':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ضَهِيَ", "يَضْهَى", "(ayol) hayz ko‘rmaydigan bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","ضَاهَى","يُضَاهِي","o‘xshamoq"),
      dictionaryBob("IV","أَضْهَى","يُضْهِي","shunday ayolga uylanmoq")
    ],
    'كنز':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَنَزَ", "يَكْنِزُ", "yig‘ib yashirmoq", bobMeanings.I],
      dictionaryBob("V","تَكَنَّزَ","يَتَكَنَّزُ","zich bo‘lmoq"),
      dictionaryBob("VIII","اِكْتَنَزَ","يَكْتَنِزُ","to‘planib zichlashmoq")
    ],
    'حمي':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَمَا", "يَحْمُو", "(issiq) kuchaymoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَمَى", "يَحْمِي", "himoya qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَمِيَ", "يَحْمَى", "qizimoq", bobMeanings.I],
      dictionaryBob("III","حَامَى","يُحَامِي","himoya qilib turmoq"),
      dictionaryBob("IV","أَحْمَى","يُحْمِي","qizdirmoq"),
      dictionaryBob("VI","تَحَامَى","يَتَحَامَى","o‘zini olib qochmoq"),
      dictionaryBob("VIII","اِحْتَمَى","يَحْتَمِي","himoyalanmoq, parhez qilmoq")
    ],
    'كوي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَوَى", "يَكْوِي", "dog‘ bosmoq", bobMeanings.I],
      dictionaryBob("III","كَاوَى","يُكَاوِي","so‘kishmoq"),
      dictionaryBob("V","تَكَوَّى","يَتَكَوَّى","issiqda isinmoq"),
      dictionaryBob("VIII","اِكْتَوَى","يَكْتَوِي","o‘ziga dog‘ bostirmoq"),
      dictionaryBob("X","اِسْتَكْوَى","يَسْتَكْوِي","dog‘ bosishni so‘ramoq")
    ],
    'وطا':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "وَطِئَ", "يَطَأُ", "oyoq bilan bosmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَطُؤَ", "يَوْطُؤُ", "yumshoq, qulay bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَطَّأَ","يُوَطِّئُ","qulaylashtirmoq"),
      dictionaryBob("III","وَاطَأَ","يُوَاطِئُ","kelishmoq"),
      dictionaryBob("IV","أَوْطَأَ","يُوطِئُ","bostirmoq, kelishtirmoq"),
      dictionaryBob("V","تَوَطَّأَ","يَتَوَطَّأُ","kelishmoq, bosmoq"),
      dictionaryBob("VI","تَوَاطَأَ","يَتَوَاطَأُ","o‘zaro kelishmoq"),
      dictionaryBob("X","اِسْتَوْطَأَ","يَسْتَوْطِئُ","qulay topmoq")
    ],
    'بعد':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَعِدَ", "يَبْعَدُ", "halok bo‘lmoq, uzoqlashmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَعُدَ", "يَبْعُدُ", "uzoq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","بَعَّدَ","يُبَعِّدُ","uzoqlashtirmoq"),
      dictionaryBob("III","بَاعَدَ","يُبَاعِدُ","orasini uzoqlashtirmoq"),
      dictionaryBob("IV","أَبْعَدَ","يُبْعِدُ","uzoqlashtirmoq"),
      dictionaryBob("V","تَبَعَّدَ","يَتَبَعَّدُ","uzoqlashmoq"),
      dictionaryBob("VI","تَبَاعَدَ","يَتَبَاعَدُ","bir-biridan uzoqlashmoq"),
      dictionaryBob("VIII","اِبْتَعَدَ","يَبْتَعِدُ","uzoqlashmoq"),
      dictionaryBob("X","اِسْتَبْعَدَ","يَسْتَبْعِدُ","uzoq sanamoq")
    ],
    'ثبط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ثَبَطَ", "يَثْبُطُ", "to‘xtab qolmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ثَبِطَ", "يَثْبَطُ", "zaif va og‘ir bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","ثَبَّطَ","يُثَبِّطُ","susaytirmoq"),
      dictionaryBob("IV","أَثْبَطَ","يُثْبِطُ","(kasallik) ketmay turmoq"),
      dictionaryBob("V","تَثَبَّطَ","يَتَثَبَّطُ","sustlashmoq")
    ],
    'زهق':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "زَهَقَ", "يَزْهَقُ", "yo‘q bo‘lmoq, (jon) chiqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "زَهِقَ", "يَزْهَقُ", "(jon) chiqmoq", bobMeanings.I],
      dictionaryBob("III","زَاهَقَ","يُزَاهِقُ","yo‘q qilmoq"),
      dictionaryBob("IV","أَزْهَقَ","يُزْهِقُ","yo‘qotmoq"),
      dictionaryBob("VII","اِنْزَهَقَ","يَنْزَهِقُ","o‘zib ketmoq")
    ],
    'جمح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَمَحَ", "يَجْمَحُ", "bosh bermay yugurmoq", bobMeanings.I]
    ],
    'لمز':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَمَزَ", "يَلْمُزُ", "ayblamoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "لَمَزَ", "يَلْمِزُ", "ayblamoq", bobMeanings.I],
      dictionaryBob("III","لَامَزَ","يُلَامِزُ","imo-ishora qilishmoq")
    ],
    'حدد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَدَّ", "يَحُدُّ", "chegaralamoq, charxlamoq", bobMeanings.I],
      dictionaryBob("II","حَدَّدَ","يُحَدِّدُ","chegarasini belgilamoq"),
      dictionaryBob("III","حَادَّ","يُحَادُّ","chegaradosh bo‘lmoq, qarshi chiqmoq"),
      dictionaryBob("IV","أَحَدَّ","يُحِدُّ","charxlamoq, motam tutmoq"),
      dictionaryBob("V","تَحَدَّدَ","يَتَحَدَّدُ","aniqlanmoq"),
      dictionaryBob("VI","تَحَادَّ","يَتَحَادُّ","chegaradosh bo‘lmoq"),
      dictionaryBob("VIII","اِحْتَدَّ","يَحْتَدُّ","jahli chiqmoq"),
      dictionaryBob("X","اِسْتَحَدَّ","يَسْتَحِدُّ","charxlamoq")
    ],
    'عذر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَذَرَ", "يَعْذِرُ", "uzrini qabul qilmoq", bobMeanings.I],
      dictionaryBob("II","عَذَّرَ","يُعَذِّرُ","uzr to‘qimoq"),
      dictionaryBob("IV","أَعْذَرَ","يُعْذِرُ","uzrli bo‘lmoq"),
      dictionaryBob("V","تَعَذَّرَ","يَتَعَذَّرُ","imkonsiz bo‘lib qolmoq"),
      dictionaryBob("VIII","اِعْتَذَرَ","يَعْتَذِرُ","uzr aytmoq"),
      dictionaryBob("X","اِسْتَعْذَرَ","يَسْتَعْذِرُ","uzr bildirmoq")
    ],
    'غلظ':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَلَظَ", "يَغْلِظُ", "qalin bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "غَلُظَ", "يَغْلُظُ", "qalin, qattiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","غَلَّظَ","يُغَلِّظُ","qattiqlashtirmoq"),
      dictionaryBob("III","غَالَظَ","يُغَالِظُ","adovat qilmoq"),
      dictionaryBob("IV","أَغْلَظَ","يُغْلِظُ","qattiq gapirmoq"),
      dictionaryBob("X","اِسْتَغْلَظَ","يَسْتَغْلِظُ","yo‘g‘onlashmoq")
    ],
    'عقب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَقَبَ", "يَعْقُبُ", "ketidan kelmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَقِبَ", "يَعْقَبُ", "(o‘simlik) sarg‘aymoq", bobMeanings.I],
      dictionaryBob("II","عَقَّبَ","يُعَقِّبُ","izidan tushmoq"),
      dictionaryBob("III","عَاقَبَ","يُعَاقِبُ","jazolamoq"),
      dictionaryBob("IV","أَعْقَبَ","يُعْقِبُ","oqibat qoldirmoq, farzand qoldirmoq"),
      dictionaryBob("V","تَعَقَّبَ","يَتَعَقَّبُ","izidan kuzatmoq"),
      dictionaryBob("VI","تَعَاقَبَ","يَتَعَاقَبُ","navbatma-navbat kelmoq"),
      dictionaryBob("VIII","اِعْتَقَبَ","يَعْتَقِبُ","ketidan kelmoq"),
      dictionaryBob("X","اِسْتَعْقَبَ","يَسْتَعْقِبُ","aybini izlamoq")
    ],
    'ضحك':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ضَحِكَ", "يَضْحَكُ", "kulmoq", bobMeanings.I],
      dictionaryBob("II","ضَحَّكَ","يُضَحِّكُ","kuldirmoq"),
      dictionaryBob("III","ضَاحَكَ","يُضَاحِكُ","birga kulmoq"),
      dictionaryBob("IV","أَضْحَكَ","يُضْحِكُ","kuldirmoq"),
      dictionaryBob("V","تَضَحَّكَ","يَتَضَحَّكُ","kulmoq"),
      dictionaryBob("VI","تَضَاحَكَ","يَتَضَاحَكُ","kulishmoq"),
      dictionaryBob("X","اِسْتَضْحَكَ","يَسْتَضْحِكُ","kulib yubormoq")
    ],
    'بكي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَكَى", "يَبْكِي", "yig‘lamoq", bobMeanings.I],
      dictionaryBob("II","بَكَّى","يُبَكِّي","yig‘latmoq"),
      dictionaryBob("IV","أَبْكَى","يُبْكِي","yig‘latmoq"),
      dictionaryBob("VI","تَبَاكَى","يَتَبَاكَى","yig‘lagan bo‘lib ko‘rinmoq"),
      dictionaryBob("X","اِسْتَبْكَى","يَسْتَبْكِي","yig‘isini qo‘zg‘atmoq")
    ],
    'مرد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَرَدَ", "يَمْرُدُ", "haddan oshmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَرِدَ", "يَمْرَدُ", "soqolsiz bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","مَرَّدَ","يُمَرِّدُ","silliqlamoq"),
      dictionaryBob("V","تَمَرَّدَ","يَتَمَرَّدُ","bo‘ysunmaslik qilmoq")
    ],
    'اسس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَسَّ", "يَؤُسُّ", "orani buzmoq, asos qo‘ymoq", bobMeanings.I],
      dictionaryBob("II","أَسَّسَ","يُؤَسِّسُ","asos solmoq")
    ],
    'هور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَارَ", "يَهُورُ", "qulamoq", bobMeanings.I],
      dictionaryBob("II","هَوَّرَ","يُهَوِّرُ","qulatmoq"),
      dictionaryBob("V","تَهَوَّرَ","يَتَهَوَّرُ","qulamoq, o‘ylamay ish qilmoq"),
      dictionaryBob("VII","اِنْهَارَ","يَنْهَارُ","qulab tushmoq"),
      dictionaryBob("VIII","اِهْتَوَرَ","يَهْتَوِرُ","halok bo‘lmoq")
    ],
    'بني':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَنَى", "يَبْنِي", "qurmoq", bobMeanings.I],
      dictionaryBob("IV","أَبْنَى","يُبْنِي","qurishga imkon bermoq"),
      dictionaryBob("V","تَبَنَّى","يَتَبَنَّى","o‘g‘il qilib olmoq"),
      dictionaryBob("VII","اِنْبَنَى","يَنْبَنِي","ustiga qurilmoq"),
      dictionaryBob("VIII","اِبْتَنَى","يَبْتَنِي","qurmoq")
    ],
    'غيظ':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَاظَ", "يَغِيظُ", "qattiq g‘azablantirmoq", bobMeanings.I],
      dictionaryBob("II","غَيَّظَ","يُغَيِّظُ","g‘azablantirmoq"),
      dictionaryBob("III","غَايَظَ","يُغَايِظُ","g‘ashiga tegmoq"),
      dictionaryBob("IV","أَغَاظَ","يُغِيظُ","g‘azablantirmoq"),
      dictionaryBob("V","تَغَيَّظَ","يَتَغَيَّظُ","g‘azablanmoq"),
      dictionaryBob("VIII","اِغْتَاظَ","يَغْتَاظُ","qattiq g‘azablanmoq")
    ],
    'وجل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "وَجَلَ", "يَوْجُلُ", "qo‘rqishda ustun kelmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "وَجِلَ", "يَوْجَلُ", "qo‘rqib titramoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَجُلَ", "يَوْجُلُ", "keksaymoq", bobMeanings.I],
      dictionaryBob("III","وَاجَلَ","يُوَاجِلُ","qo‘rqishda bellashmoq"),
      dictionaryBob("IV","أَوْجَلَ","يُوجِلُ","qo‘rqitmoq")
    ],
    'غوث':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَاثَ", "يَغُوثُ", "yordam bermoq", bobMeanings.I],
      dictionaryBob("II","غَوَّثَ","يُغَوِّثُ","dod solmoq"),
      dictionaryBob("IV","أَغَاثَ","يُغِيثُ","yordamga yetmoq"),
      dictionaryBob("X","اِسْتَغَاثَ","يَسْتَغِيثُ","yordam so‘ramoq")
    ],
    'حول':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَالَ", "يَحُولُ", "to‘siq bo‘lmoq, o‘zgarmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَوِلَ", "يَحْوَلُ", "g‘ilay bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","حَوَّلَ","يُحَوِّلُ","o‘zgartirmoq, ko‘chirmoq"),
      dictionaryBob("III","حَاوَلَ","يُحَاوِلُ","urinmoq"),
      dictionaryBob("IV","أَحَالَ","يُحِيلُ","bir yil o‘tmoq, o‘tkazmoq"),
      dictionaryBob("V","تَحَوَّلَ","يَتَحَوَّلُ","ko‘chmoq, o‘zgarmoq"),
      dictionaryBob("VIII","اِحْتَالَ","يَحْتَالُ","hiyla ishlatmoq"),
      dictionaryBob("IX","اِحْوَلَّ","يَحْوَلُّ","g‘ilay bo‘lmoq"),
      dictionaryBob("X","اِسْتَحَالَ","يَسْتَحِيلُ","o‘zgarmoq, imkonsiz bo‘lmoq")
    ],
    'اوي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "أَوَى", "يَأْوِي", "boshpana topmoq", bobMeanings.I],
      dictionaryBob("II","أَوَّى","يُؤَوِّي","boshpana bermoq"),
      dictionaryBob("IV","آوَى","يُؤْوِي","boshpana bermoq"),
      dictionaryBob("V","تَأَوَّى","يَتَأَوَّى","to‘planmoq"),
      dictionaryBob("VI","تَآوَى","يَتَآوَى","bir joyga yig‘ilmoq"),
      dictionaryBob("VIII","اِئْتَوَى","يَأْتَوِي","qaytib panoh olmoq"),
      dictionaryBob("X","اِسْتَأْوَى","يَسْتَأْوِي","rahm so‘ramoq")
    ],
    'ركم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَكَمَ", "يَرْكُمُ", "ustma-ust to‘plamoq", bobMeanings.I],
      dictionaryBob("III","رَاكَمَ","يُرَاكِمُ","to‘plab bormoq"),
      dictionaryBob("VI","تَرَاكَمَ","يَتَرَاكَمُ","to‘planib qolmoq"),
      dictionaryBob("VIII","اِرْتَكَمَ","يَرْتَكِمُ","uyulmoq")
    ],
    'مضي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "مَضَى", "يَمْضِي", "o‘tmoq, ketmoq", bobMeanings.I],
      dictionaryBob("II","مَضَّى","يُمَضِّي","o‘tkazmoq"),
      dictionaryBob("IV","أَمْضَى","يُمْضِي","ijro etmoq"),
      dictionaryBob("V","تَمَضَّى","يَتَمَضَّى","ilgarilamoq")
    ],
    'غنم':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَنِمَ", "يَغْنَمُ", "o‘lja olmoq", bobMeanings.I],
      dictionaryBob("II","غَنَّمَ","يُغَنِّمُ","o‘lja bermoq"),
      dictionaryBob("IV","أَغْنَمَ","يُغْنِمُ","o‘lja qilib bermoq"),
      dictionaryBob("V","تَغَنَّمَ","يَتَغَنَّمُ","g‘animat bilmoq"),
      dictionaryBob("VIII","اِغْتَنَمَ","يَغْتَنِمُ","g‘animat bilib qolmoq")
    ],
    'نكص':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَكَصَ", "يَنْكُصُ", "ortga qaytmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَكَصَ", "يَنْكِصُ", "ortga qaytmoq", bobMeanings.I]
    ],
    'شرد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَرَدَ", "يَشْرُدُ", "qochib ketmoq", bobMeanings.I],
      dictionaryBob("II","شَرَّدَ","يُشَرِّدُ","tarqatib yubormoq"),
      dictionaryBob("IV","أَشْرَدَ","يُشْرِدُ","quvib yubormoq"),
      dictionaryBob("V","تَشَرَّدَ","يَتَشَرَّدُ","darbadar bo‘lmoq")
    ],
    'جنح':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "جَنَحَ", "يَجْنِحُ", "moyil bo‘lmoq", bobMeanings.I],
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَنَحَ", "يَجْنَحُ", "moyil bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","جَنَّحَ","يُجَنِّحُ","qanot yasamoq, og‘dirmoq"),
      dictionaryBob("IV","أَجْنَحَ","يُجْنِحُ","og‘dirmoq"),
      dictionaryBob("V","تَجَنَّحَ","يَتَجَنَّحُ","(sajdada) qo‘llarini kermoq"),
      dictionaryBob("VIII","اِجْتَنَحَ","يَجْتَنِحُ","moyil bo‘lmoq"),
      dictionaryBob("X","اِسْتَجْنَحَ","يَسْتَجْنِحُ","(tun) kirib kelmoq")
    ],
    'ثخن':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "ثَخُنَ", "يَثْخُنُ", "quyuq, qattiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَثْخَنَ","يُثْخِنُ","haddan oshirmoq, qirg‘in qilmoq"),
      dictionaryBob("X","اِسْتَثْخَنَ","يَسْتَثْخِنُ","kuchayib ketmoq")
    ],
    'ثقل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ثَقَلَ", "يَثْقُلُ", "qo‘lda ko‘tarib vaznini chamalamoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "ثَقُلَ", "يَثْقُلُ", "og‘ir bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","ثَقَّلَ","يُثَقِّلُ","og‘irlashtirmoq"),
      dictionaryBob("IV","أَثْقَلَ","يُثْقِلُ","og‘irlashmoq"),
      dictionaryBob("VI","تَثَاقَلَ","يَتَثَاقَلُ","sustkashlik qilmoq"),
      dictionaryBob("X","اِسْتَثْقَلَ","يَسْتَثْقِلُ","og‘ir sanamoq")
    ],
    'غوي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَوَى", "يَغْوِي", "yo‘ldan adashmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَوِيَ", "يَغْوَى", "adashmoq", bobMeanings.I],
      dictionaryBob("II","غَوَّى","يُغَوِّي","yo‘ldan ozdirmoq"),
      dictionaryBob("IV","أَغْوَى","يُغْوِي","yo‘ldan ozdirmoq"),
      dictionaryBob("VI","تَغَاوَى","يَتَغَاوَى","yomonlikda birlashmoq"),
      dictionaryBob("X","اِسْتَغْوَى","يَسْتَغْوِي","yo‘ldan ozdirishga urinmoq")
    ],
    'ملا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "مَلَأَ", "يَمْلَأُ", "to‘ldirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَلِئَ", "يَمْلَأُ", "to‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "مَلُؤَ", "يَمْلُؤُ", "boy bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","مَلَّأَ","يُمَلِّئُ","liq to‘ldirmoq"),
      dictionaryBob("III","مَالَأَ","يُمَالِئُ","yordamlashmoq"),
      dictionaryBob("IV","أَمْلَأَ","يُمْلِئُ","yoy ipini qattiq tortmoq"),
      dictionaryBob("V","تَمَلَّأَ","يَتَمَلَّأُ","to‘lmoq"),
      dictionaryBob("VI","تَمَالَأَ","يَتَمَالَأُ","hamjihat bo‘lmoq"),
      dictionaryBob("VIII","اِمْتَلَأَ","يَمْتَلِئُ","to‘lib ketmoq")
    ],
    'طفق':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "طَفِقَ", "يَطْفَقُ", "kirishmoq, boshlamoq", bobMeanings.I],
      dictionaryBob("IV","أَطْفَقَ","يُطْفِقُ","g‘alaba bermoq")
    ],
    'خصف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَصَفَ", "يَخْصِفُ", "yamamoq, yopishtirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَصِفَ", "يَخْصَفُ", "kulrang tusda bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَصَّفَ","يُخَصِّفُ","badfe’l bo‘lmoq"),
      dictionaryBob("IV","أَخْصَفَ","يُخْصِفُ","barg bilan badanini yopmoq"),
      dictionaryBob("V","تَخَصَّفَ","يَتَخَصَّفُ","barg bilan o‘ranmoq"),
      dictionaryBob("VIII","اِخْتَصَفَ","يَخْتَصِفُ","barg yopishtirib o‘ranmoq")
    ],
    'بدا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "بَدَأَ", "يَبْدَأُ", "boshlamoq", bobMeanings.I],
      dictionaryBob("II","بَدَّأَ","يُبَدِّئُ","ustun qo‘ymoq"),
      dictionaryBob("IV","أَبْدَأَ","يُبْدِئُ","boshlab bermoq, yangilik keltirmoq"),
      dictionaryBob("V","تَبَدَّأَ","يَتَبَدَّأُ","boshlanmoq"),
      dictionaryBob("VIII","اِبْتَدَأَ","يَبْتَدِئُ","boshlamoq")
    ],
    'طلب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَلَبَ", "يَطْلُبُ", "izlamoq, talab qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "طَلِبَ", "يَطْلَبُ", "uzoqlashmoq", bobMeanings.I],
      dictionaryBob("II","طَلَّبَ","يُطَلِّبُ","sekin-asta izlamoq"),
      dictionaryBob("III","طَالَبَ","يُطَالِبُ","talab qilmoq"),
      dictionaryBob("IV","أَطْلَبَ","يُطْلِبُ","so‘raganini berib yordamlashmoq"),
      dictionaryBob("V","تَطَلَّبَ","يَتَطَلَّبُ","talab etmoq"),
      dictionaryBob("VIII","اِطَّلَبَ","يَطَّلِبُ","izlamoq")
    ],
    'برك':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَرَكَ", "يَبْرُكُ", "(tuya) cho‘kmoq", bobMeanings.I],
      dictionaryBob("II","بَرَّكَ","يُبَرِّكُ","cho‘kmoq, baraka tilamoq"),
      dictionaryBob("III","بَارَكَ","يُبَارِكُ","barakotli qilmoq"),
      dictionaryBob("IV","أَبْرَكَ","يُبْرِكُ","tuyani cho‘ktirmoq"),
      dictionaryBob("V","تَبَرَّكَ","يَتَبَرَّكُ","barakot deb bilmoq"),
      dictionaryBob("VI","تَبَارَكَ","يَتَبَارَكُ","barakotli, ulug‘ bo‘lmoq"),
      dictionaryBob("VIII","اِبْتَرَكَ","يَبْتَرِكُ","cho‘kmoq")
    ],
    'سوق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَاقَ", "يَسُوقُ", "haydamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَوِقَ", "يَسْوَقُ", "boldiri yo‘g‘on bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","سَوَّقَ","يُسَوِّقُ","haydamoq, poya chiqarmoq"),
      dictionaryBob("III","سَاوَقَ","يُسَاوِقُ","haydashda bellashmoq"),
      dictionaryBob("IV","أَسَاقَ","يُسِيقُ","haydatib qo‘ymoq"),
      dictionaryBob("V","تَسَوَّقَ","يَتَسَوَّقُ","bozor qilmoq"),
      dictionaryBob("VI","تَسَاوَقَ","يَتَسَاوَقُ","ketma-ket kelmoq"),
      dictionaryBob("VII","اِنْسَاقَ","يَنْسَاقُ","ergashib ketmoq"),
      dictionaryBob("VIII","اِسْتَاقَ","يَسْتَاقُ","haydab ketmoq")
    ],
    'خبث':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "خَبُثَ", "يَخْبُثُ", "yaroqsiz, iflos bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَخْبَثَ","يُخْبِثُ","yomon bo‘lmoq"),
      dictionaryBob("VI","تَخَابَثَ","يَتَخَابَثُ","o‘zini yomon ko‘rsatmoq"),
      dictionaryBob("X","اِسْتَخْبَثَ","يَسْتَخْبِثُ","yomon sanamoq")
    ],
    'نصح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَصَحَ", "يَنْصَحُ", "sof bo‘lmoq, nasihat qilmoq", bobMeanings.I],
      dictionaryBob("III","نَاصَحَ","يُنَاصِحُ","nasihat qilmoq"),
      dictionaryBob("IV","أَنْصَحَ","يُنْصِحُ","suvga qondirmoq"),
      dictionaryBob("V","تَنَصَّحَ","يَتَنَصَّحُ","nasihatgo‘ylik qilmoq"),
      dictionaryBob("VI","تَنَاصَحَ","يَتَنَاصَحُ","bir-biriga nasihat qilmoq"),
      dictionaryBob("VIII","اِنْتَصَحَ","يَنْتَصِحُ","nasihatni qabul qilmoq"),
      dictionaryBob("X","اِسْتَنْصَحَ","يَسْتَنْصِحُ","nasihat so‘ramoq")
    ],
    'نحت':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَحَتَ", "يَنْحِتُ", "yo‘nmoq", bobMeanings.I],
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَحَتَ", "يَنْحَتُ", "yo‘nmoq", bobMeanings.I],
      dictionaryBob("VIII","اِنْتَحَتَ","يَنْتَحِتُ","yo‘nilib tushmoq")
    ],
    'عقر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَقَرَ", "يَعْقِرُ", "bepusht bo‘lmoq, yarador qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَقِرَ", "يَعْقَرُ", "qo‘rquvdan qotib qolmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَقُرَ", "يَعْقُرُ", "bepusht bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","عَاقَرَ","يُعَاقِرُ","muttasil shug‘ullanmoq"),
      dictionaryBob("IV","أَعْقَرَ","يُعْقِرُ","mol-mulki ko‘paymoq"),
      dictionaryBob("V","تَعَقَّرَ","يَتَعَقَّرُ","yag‘ir bo‘lmoq"),
      dictionaryBob("VI","تَعَاقَرَ","يَتَعَاقَرُ","tuya so‘yishda bellashmoq"),
      dictionaryBob("VII","اِنْعَقَرَ","يَنْعَقِرُ","yaralanmoq")
    ],
    'عتو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَتَا", "يَعْتُو", "kibrlanib haddan oshmoq", bobMeanings.I],
      dictionaryBob("V","تَعَتَّى","يَتَعَتَّى","itoat qilmaslik")
    ],
    'مطر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَطَرَ", "يَمْطُرُ", "yomg‘ir yog‘moq", bobMeanings.I],
      dictionaryBob("IV","أَمْطَرَ","يُمْطِرُ","yog‘dirmoq"),
      dictionaryBob("V","تَمَطَّرَ","يَتَمَطَّرُ","yomg‘irda qolmoq"),
      dictionaryBob("VI","تَمَاطَرَ","يَتَمَاطَرُ","tinib-tinib yog‘moq"),
      dictionaryBob("X","اِسْتَمْطَرَ","يَسْتَمْطِرُ","yomg‘ir so‘ramoq")
    ],
    'سحر':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَحَرَ", "يَسْحَرُ", "sehrlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَحِرَ", "يَسْحَرُ", "erta turmoq", bobMeanings.I],
      dictionaryBob("II","سَحَّرَ","يُسَحِّرُ","qayta-qayta sehrlamoq, saharlik bermoq"),
      dictionaryBob("IV","أَسْحَرَ","يُسْحِرُ","sahar vaqtiga kirmoq"),
      dictionaryBob("V","تَسَحَّرَ","يَتَسَحَّرُ","saharlik qilmoq"),
      dictionaryBob("VIII","اِسْتَحَرَ","يَسْتَحِرُ","saharda sayramoq")
    ],
    'لقف':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَقِفَ", "يَلْقَفُ", "tez ilib olmoq", bobMeanings.I],
      dictionaryBob("II","لَقَّفَ","يُلَقِّفُ","ketma-ket yutmoq"),
      dictionaryBob("V","تَلَقَّفَ","يَتَلَقَّفُ","ilib olmoq"),
      dictionaryBob("VIII","اِلْتَقَفَ","يَلْتَقِفُ","tez olmoq")
    ],
    'نكث':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَكَثَ", "يَنْكُثُ", "buzmoq", bobMeanings.I],
      dictionaryBob("III","نَاكَثَ","يُنَاكِثُ","ahdni o‘zaro buzmoq"),
      dictionaryBob("VI","تَنَاكَثَ","يَتَنَاكَثُ","ahdlarini buzishmoq"),
      dictionaryBob("VIII","اِنْتَكَثَ","يَنْتَكِثُ","buzilib ketmoq")
    ],
    'دمر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَمَرَ", "يَدْمُرُ", "halok bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","دَمَّرَ","يُدَمِّرُ","vayron qilmoq"),
      dictionaryBob("III","دَامَرَ","يُدَامِرُ","tunni bedor o‘tkazmoq")
    ],
    'عرش':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَرَشَ", "يَعْرُشُ", "so‘ri qurmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَرَشَ", "يَعْرِشُ", "so‘ri qurmoq", bobMeanings.I],
      dictionaryBob("II","عَرَّشَ","يُعَرِّشُ","so‘ri qurmoq, qanot yozmoq"),
      dictionaryBob("V","تَعَرَّشَ","يَتَعَرَّشُ","muqim bo‘lmoq"),
      dictionaryBob("VIII","اِعْتَرَشَ","يَعْتَرِشُ","so‘riga o‘rmalamoq")
    ],
    'عكف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَكَفَ", "يَعْكُفُ", "muqim bo‘lib turmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَكَفَ", "يَعْكِفُ", "muqim bo‘lib turmoq", bobMeanings.I],
      dictionaryBob("II","عَكَّفَ","يُعَكِّفُ","egmoq, jingalak qilmoq"),
      dictionaryBob("V","تَعَكَّفَ","يَتَعَكَّفُ","e’tikof qilmoq"),
      dictionaryBob("VIII","اِعْتَكَفَ","يَعْتَكِفُ","e’tikofda o‘tirmoq")
    ],
    'جلو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَلَا", "يَجْلُو", "ravshan bo‘lmoq, chiqib ketmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "جَلَى", "يَجْلِي", "sayqallamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَلِيَ", "يَجْلَى", "musaffo bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","جَلَّى","يُجَلِّي","oshkor qilmoq"),
      dictionaryBob("III","جَالَى","يُجَالِي","ochiqchasiga bildirmoq"),
      dictionaryBob("IV","أَجْلَى","يُجْلِي","chiqib ketmoq, haydab chiqarmoq"),
      dictionaryBob("V","تَجَلَّى","يَتَجَلَّى","namoyon bo‘lmoq"),
      dictionaryBob("VI","تَجَالَى","يَتَجَالَى","bir-biriga holini ochmoq"),
      dictionaryBob("VII","اِنْجَلَى","يَنْجَلِي","ochilib ketmoq"),
      dictionaryBob("VIII","اِجْتَلَى","يَجْتَلِي","tarqalmoq, qarab ko‘rmoq"),
      dictionaryBob("XII","اِجْلَوْلَى","يَجْلَوْلِي","yurtdan yurtga chiqmoq")
    ],
    'خرر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَرَّ", "يَخُرُّ", "shildiramoq, yiqilmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَرَّ", "يَخِرُّ", "yiqilmoq", bobMeanings.I],
      dictionaryBob("IV","أَخَرَّ","يُخِرُّ","yiqitmoq"),
      dictionaryBob("VII","اِنْخَرَّ","يَنْخَرُّ","qulamoq")
    ],
    'فوق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَاقَ", "يَفُوقُ", "ustun kelmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَوِقَ", "يَفْوَقُ", "(o‘q uchi) qiyshaymoq", bobMeanings.I],
      dictionaryBob("II","فَوَّقَ","يُفَوِّقُ","oz-ozdan ichirmoq"),
      dictionaryBob("IV","أَفَاقَ","يُفِيقُ","o‘ziga kelmoq"),
      dictionaryBob("V","تَفَوَّقَ","يَتَفَوَّقُ","ustun bo‘lmoq"),
      dictionaryBob("VII","اِنْفَاقَ","يَنْفَاقُ","(o‘q uchi) sinmoq"),
      dictionaryBob("VIII","اِفْتَاقَ","يَفْتَاقُ","kambag‘allashmoq"),
      dictionaryBob("X","اِسْتَفَاقَ","يَسْتَفِيقُ","o‘ziga kelmoq")
    ],
    'جرر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَرَّ", "يَجُرُّ", "sudramoq", bobMeanings.I],
      dictionaryBob("II","جَرَّرَ","يُجَرِّرُ","sudrab tortmoq"),
      dictionaryBob("III","جَارَّ","يُجَارُّ","paysalga solmoq"),
      dictionaryBob("IV","أَجَرَّ","يُجِرُّ","(quduq) chuqurlashmoq"),
      dictionaryBob("VII","اِنْجَرَّ","يَنْجَرُّ","sudralmoq"),
      dictionaryBob("VIII","اِجْتَرَّ","يَجْتَرُّ","kavsh qaytarmoq"),
      dictionaryBob("X","اِسْتَجَرَّ","يَسْتَجِرُّ","emishdan tiyilmoq")
    ],
    'شمت':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَمِتَ", "يَشْمَتُ", "birovning kulfatidan quvonmoq", bobMeanings.I],
      dictionaryBob("II","شَمَّتَ","يُشَمِّتُ","aksirganga duo qilmoq"),
      dictionaryBob("IV","أَشْمَتَ","يُشْمِتُ","dushmanni quvontirmoq"),
      dictionaryBob("V","تَشَمَّتَ","يَتَشَمَّتُ","quruq qaytmoq")
    ],
    'سكت':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَكَتَ", "يَسْكُتُ", "jim bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","سَكَّتَ","يُسَكِّتُ","jim qildirmoq"),
      dictionaryBob("IV","أَسْكَتَ","يُسْكِتُ","jim qildirmoq")
    ],
    'خير':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَارَ", "يَخِيرُ", "xayrli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَيَّرَ","يُخَيِّرُ","ixtiyor bermoq, afzal ko‘rmoq"),
      dictionaryBob("III","خَايَرَ","يُخَايِرُ","yaxshilikda bellashmoq"),
      dictionaryBob("V","تَخَيَّرَ","يَتَخَيَّرُ","tanlamoq"),
      dictionaryBob("VI","تَخَايَرَ","يَتَخَايَرُ","yaxshilikda bahslashmoq"),
      dictionaryBob("VIII","اِخْتَارَ","يَخْتَارُ","tanlamoq"),
      dictionaryBob("X","اِسْتَخَارَ","يَسْتَخِيرُ","istixora qilmoq")
    ],
    'بجس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَجَسَ", "يَبْجُسُ", "otilib chiqmoq, yormoq", bobMeanings.I],
      dictionaryBob("II","بَجَّسَ","يُبَجِّسُ","yormoq"),
      dictionaryBob("V","تَبَجَّسَ","يَتَبَجَّسُ","otilib oqmoq"),
      dictionaryBob("VII","اِنْبَجَسَ","يَنْبَجِسُ","otilib chiqmoq")
    ],
    'سبت':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَبَتَ", "يَسْبُتُ", "uxlamoq, dam olmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "سَبَتَ", "يَسْبِتُ", "shanbani tutmoq", bobMeanings.I],
      dictionaryBob("II","سَبَّتَ","يُسَبِّتُ","kesmoq"),
      dictionaryBob("IV","أَسْبَتَ","يُسْبِتُ","shanbaga kirmoq, qimirlamay turmoq"),
      dictionaryBob("VII","اِنْسَبَتَ","يَنْسَبِتُ","yumshamoq")
    ],
    'نتق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَتَقَ", "يَنْتُقُ", "ko‘tarib silkimoq, semirmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْتَقَ","يُنْتِقُ","silkib to‘kmoq"),
      dictionaryBob("VIII","اِنْتَتَقَ","يَنْتَتِقُ","silkinmoq")
    ],
    'سلخ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَلَخَ", "يَسْلُخُ", "shilmoq", bobMeanings.I],
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَلَخَ", "يَسْلَخُ", "shilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "سَلُخَ", "يَسْلُخُ", "bemaza bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","سَلَّخَ","يُسَلِّخُ","shilmoq"),
      dictionaryBob("V","تَسَلَّخَ","يَتَسَلَّخُ","ochilib qolmoq"),
      dictionaryBob("VII","اِنْسَلَخَ","يَنْسَلِخُ","sidrilib chiqmoq, o‘tib ketmoq")
    ],
    'خلد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَلَدَ", "يَخْلُدُ", "abadiy qolmoq", bobMeanings.I],
      dictionaryBob("II","خَلَّدَ","يُخَلِّدُ","abadiy qilmoq"),
      dictionaryBob("IV","أَخْلَدَ","يُخْلِدُ","yopishib qolmoq, moyil bo‘lmoq")
    ],
    'لهث':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "لَهَثَ", "يَلْهَثُ", "tilini osiltirib harsillamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَهِثَ", "يَلْهَثُ", "harsillamoq", bobMeanings.I],
      dictionaryBob("VIII","اِلْتَهَثَ","يَلْتَهِثُ","harsillamoq")
    ],
    'لحد':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "لَحَدَ", "يَلْحَدُ", "to‘g‘ri yo‘ldan og‘moq", bobMeanings.I],
      dictionaryBob("IV","أَلْحَدَ","يُلْحِدُ","haqdan og‘moq"),
      dictionaryBob("VIII","اِلْتَحَدَ","يَلْتَحِدُ","panoh istab moyil bo‘lmoq")
    ],
    'درج':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَرَجَ", "يَدْرُجُ", "asta yurmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "دَرِجَ", "يَدْرَجُ", "to‘g‘ri yo‘lni tutmoq", bobMeanings.I],
      dictionaryBob("II","دَرَّجَ","يُدَرِّجُ","darajalarga bo‘lmoq"),
      dictionaryBob("IV","أَدْرَجَ","يُدْرِجُ","ichiga qo‘shib o‘ramoq"),
      dictionaryBob("V","تَدَرَّجَ","يَتَدَرَّجُ","asta-sekin ko‘tarilmoq"),
      dictionaryBob("VII","اِنْدَرَجَ","يَنْدَرِجُ","ichiga kirmoq"),
      dictionaryBob("X","اِسْتَدْرَجَ","يَسْتَدْرِجُ","asta-sekin tortmoq")
    ],
    'بطش':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَطَشَ", "يَبْطُشُ", "changal solmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَطَشَ", "يَبْطِشُ", "changal solmoq", bobMeanings.I],
      dictionaryBob("III","بَاطَشَ","يُبَاطِشُ","ushlashib olishmoq")
    ],
    'كيد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَادَ", "يَكِيدُ", "hiyla qilmoq", bobMeanings.I],
      dictionaryBob("III","كَايَدَ","يُكَايِدُ","hiyla qilmoq"),
      dictionaryBob("VI","تَكَايَدَ","يَتَكَايَدُ","bir-biriga makr qilmoq"),
      dictionaryBob("VIII","اِكْتَادَ","يَكْتَادُ","hiyla qilmoq")
    ],
    'نزغ':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَزَغَ", "يَنْزِغُ", "oraga fitna solmoq", bobMeanings.I],
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَزَغَ", "يَنْزَغُ", "vasvasa solmoq", bobMeanings.I]
    ],
    'قرا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "قَرَأَ", "يَقْرَأُ", "o‘qimoq", bobMeanings.I],
      dictionaryBob("III","قَارَأَ","يُقَارِئُ","birga o‘qimoq"),
      dictionaryBob("IV","أَقْرَأَ","يُقْرِئُ","o‘qitmoq"),
      dictionaryBob("V","تَقَرَّأَ","يَتَقَرَّأُ","zohidlik qilmoq, faqihlikni o‘rganmoq"),
      dictionaryBob("VIII","اِقْتَرَأَ","يَقْتَرِئُ","o‘qimoq"),
      dictionaryBob("X","اِسْتَقْرَأَ","يَسْتَقْرِئُ","o‘qishni so‘ramoq, o‘rganib chiqmoq")
    ],
    'نصت':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَصَتَ", "يَنْصِتُ", "jim tinglamoq", bobMeanings.I],
      dictionaryBob("IV","أَنْصَتَ","يُنْصِتُ","jim tinglamoq"),
      dictionaryBob("V","تَنَصَّتَ","يَتَنَصَّتُ","yashirin quloq solmoq"),
      dictionaryBob("VIII","اِنْتَصَتَ","يَنْتَصِتُ","tinglamoq"),
      dictionaryBob("X","اِسْتَنْصَتَ","يَسْتَنْصِتُ","jim turishni so‘ramoq")
    ],
    'مري':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "مَرَى", "يَمْرِي", "yelinni silab sog‘moq", bobMeanings.I],
      dictionaryBob("III","مَارَى","يُمَارِي","tortishmoq, bahslashmoq"),
      dictionaryBob("IV","أَمْرَى","يُمْرِي","(tuya) sut bermoq"),
      dictionaryBob("V","تَمَرَّى","يَتَمَرَّى","bezanmoq"),
      dictionaryBob("VI","تَمَارَى","يَتَمَارَى","bahslashmoq, shubhalanmoq"),
      dictionaryBob("VIII","اِمْتَرَى","يَمْتَرِي","shubhalanmoq")
    ],
    'مكن':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَكِنَ", "يَمْكَنُ", "(chigirtka) tuxum qo‘ymoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "مَكُنَ", "يَمْكُنُ", "martabali bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","مَكَّنَ","يُمَكِّنُ","imkon bermoq, qaror toptirmoq"),
      dictionaryBob("IV","أَمْكَنَ","يُمْكِنُ","mumkin bo‘lmoq, imkon bermoq"),
      dictionaryBob("V","تَمَكَّنَ","يَتَمَكَّنُ","qodir bo‘lmoq"),
      dictionaryBob("X","اِسْتَمْكَنَ","يَسْتَمْكِنُ","imkon topmoq"),
      ["Mulhaq 3", "فَيْعَلَ", "يُفَيْعِلُ", "مَيْكَنَ", "يُمَيْكِنُ", "mexanizatsiyalashtirmoq", bobMeanings.I]
    ],
    'نشا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَشَأَ", "يَنْشَأُ", "paydo bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","نَشَّأَ","يُنَشِّئُ","o‘stirib tarbiyalamoq"),
      dictionaryBob("IV","أَنْشَأَ","يُنْشِئُ","paydo qilmoq"),
      dictionaryBob("V","تَنَشَّأَ","يَتَنَشَّأُ","(ish uchun) qo‘zg‘almoq"),
      dictionaryBob("X","اِسْتَنْشَأَ","يَسْتَنْشِئُ","yaratib berishni so‘ramoq")
    ],
    'حيق':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَاقَ", "يَحِيقُ", "o‘rab olmoq, boshiga tushmoq", bobMeanings.I],
      dictionaryBob("III","حَايَقَ","يُحَايِقُ","hasad qilib yomon ko‘rmoq"),
      dictionaryBob("IV","أَحَاقَ","يُحِيقُ","(balo) tushirmoq"),
      dictionaryBob("VIII","اِحْتَاقَ","يَحْتَاقُ","o‘rab olmoq")
    ],
    'ناي':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَأَى", "يَنْأَى", "uzoqlashmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْأَى","يُنْئِي","uzoqlashtirmoq"),
      dictionaryBob("VI","تَنَاءَى","يَتَنَاءَى","bir-biridan uzoqlashmoq"),
      dictionaryBob("VIII","اِنْتَأَى","يَنْتَئِي","uzoqlashib ketmoq")
    ],
    'وقف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَقَفَ", "يَقِفُ", "to‘xtamoq, turmoq", bobMeanings.I],
      dictionaryBob("II","وَقَّفَ","يُوَقِّفُ","ketma-ket to‘xtamoq"),
      dictionaryBob("III","وَاقَفَ","يُوَاقِفُ","(jangda) birga turmoq"),
      dictionaryBob("IV","أَوْقَفَ","يُوقِفُ","tiyilmoq, to‘xtatmoq"),
      dictionaryBob("V","تَوَقَّفَ","يَتَوَقَّفُ","to‘xtamoq"),
      dictionaryBob("VI","تَوَاقَفَ","يَتَوَاقَفُ","ro‘para turishmoq"),
      dictionaryBob("X","اِسْتَوْقَفَ","يَسْتَوْقِفُ","to‘xtashni so‘ramoq")
    ],
    'فرط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَرَطَ", "يَفْرُطُ", "shoshilib ilgarilamoq", bobMeanings.I],
      dictionaryBob("II","فَرَّطَ","يُفَرِّطُ","kamchilikka yo‘l qo‘ymoq"),
      dictionaryBob("III","فَارَطَ","يُفَارِطُ","o‘zishga intilmoq"),
      dictionaryBob("IV","أَفْرَطَ","يُفْرِطُ","haddan oshmoq"),
      dictionaryBob("V","تَفَرَّطَ","يَتَفَرَّطُ","vaqti o‘tib ketmoq"),
      dictionaryBob("VI","تَفَارَطَ","يَتَفَارَطُ","o‘zishmoq"),
      dictionaryBob("VII","اِنْفَرَطَ","يَنْفَرِطُ","sochilib ketmoq"),
      dictionaryBob("VIII","اِفْتَرَطَ","يَفْتَرِطُ","ilgarilab ketmoq")
    ],
    'وزر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَزَرَ", "يَزِرُ", "(og‘ir yuk) ko‘tarmoq", bobMeanings.I],
      dictionaryBob("III","وَازَرَ","يُوَازِرُ","vazir bo‘lib yordam bermoq"),
      dictionaryBob("IV","أَوْزَرَ","يُوزِرُ","boshpana bermoq"),
      dictionaryBob("V","تَوَزَّرَ","يَتَوَزَّرُ","vazirlik qilmoq"),
      dictionaryBob("VIII","اِتَّزَرَ","يَتَّزِرُ","gunoh qilmoq"),
      dictionaryBob("X","اِسْتَوْزَرَ","يَسْتَوْزِرُ","vazir qilib olmoq")
    ],
    'جحد':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَحَدَ", "يَجْحَدُ", "bila turib inkor qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَحِدَ", "يَجْحَدُ", "yaxshiligi kamaymoq", bobMeanings.I],
      dictionaryBob("IV","أَجْحَدَ","يُجْحِدُ","qashshoqlashmoq")
    ],
    'طير':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "طَارَ", "يَطِيرُ", "uchmoq", bobMeanings.I],
      dictionaryBob("II","طَيَّرَ","يُطَيِّرُ","uchirmoq"),
      dictionaryBob("III","طَايَرَ","يُطَايِرُ","uchishda o‘zishmoq"),
      dictionaryBob("IV","أَطَارَ","يُطِيرُ","uchirmoq"),
      dictionaryBob("V","تَطَيَّرَ","يَتَطَيَّرُ","shum deb bilmoq"),
      dictionaryBob("VI","تَطَايَرَ","يَتَطَايَرُ","uchib sochilmoq"),
      dictionaryBob("VII","اِنْطَارَ","يَنْطَارُ","yorilmoq"),
      dictionaryBob("X","اِسْتَطَارَ","يَسْتَطِيرُ","yoyilmoq")
    ],
    'كشف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَشَفَ", "يَكْشِفُ", "ochmoq, ketkazmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "كَشِفَ", "يَكْشَفُ", "peshonasi ochilib qolmoq", bobMeanings.I],
      dictionaryBob("II","كَشَّفَ","يُكَشِّفُ","to‘la ochmoq"),
      dictionaryBob("III","كَاشَفَ","يُكَاشِفُ","oshkora aytmoq"),
      dictionaryBob("IV","أَكْشَفَ","يُكْشِفُ","milki ko‘ringudek kulmoq"),
      dictionaryBob("V","تَكَشَّفَ","يَتَكَشَّفُ","ochilib qolmoq"),
      dictionaryBob("VI","تَكَاشَفَ","يَتَكَاشَفُ","dilidagini bir-biriga ochmoq"),
      dictionaryBob("VII","اِنْكَشَفَ","يَنْكَشِفُ","ochilmoq"),
      dictionaryBob("VIII","اِكْتَشَفَ","يَكْتَشِفُ","kashf qilmoq"),
      dictionaryBob("X","اِسْتَكْشَفَ","يَسْتَكْشِفُ","ochib berishni so‘ramoq")
    ],
    'ضرع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "ضَرَعَ", "يَضْرَعُ", "(go‘dak) emmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ضَرِعَ", "يَضْرَعُ", "zaiflashmoq, xokisor bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","ضَارَعَ","يُضَارِعُ","o‘xshamoq"),
      dictionaryBob("IV","أَضْرَعَ","يُضْرِعُ","yelini kattalashmoq"),
      dictionaryBob("V","تَضَرَّعَ","يَتَضَرَّعُ","yolvormoq"),
      dictionaryBob("VI","تَضَارَعَ","يَتَضَارَعُ","bir-biriga o‘xshamoq")
    ],
    'صدف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "صَدَفَ", "يَصْدِفُ", "yuz o‘girmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَدِفَ", "يَصْدَفُ", "tizzalari ichkariga qiyshaymoq", bobMeanings.I],
      dictionaryBob("II","صَدَّفَ","يُصَدِّفُ","sadaf qadamoq"),
      dictionaryBob("III","صَادَفَ","يُصَادِفُ","tasodifan uchratmoq"),
      dictionaryBob("IV","أَصْدَفَ","يُصْدِفُ","burib yubormoq"),
      dictionaryBob("V","تَصَدَّفَ","يَتَصَدَّفُ","ro‘para chiqmoq; yuz o‘girmoq"),
      dictionaryBob("VI","تَصَادَفَ","يَتَصَادَفُ","tasodifan uchrashmoq")
    ],
    'طرد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَرَدَ", "يَطْرُدُ", "haydamoq", bobMeanings.I],
      dictionaryBob("II","طَرَّدَ","يُطَرِّدُ","qattiq haydamoq"),
      dictionaryBob("III","طَارَدَ","يُطَارِدُ","ta’qib qilmoq"),
      dictionaryBob("IV","أَطْرَدَ","يُطْرِدُ","quvg‘in qilmoq"),
      dictionaryBob("VI","تَطَارَدَ","يَتَطَارَدُ","ketma-ket kelmoq"),
      dictionaryBob("VIII","اِطَّرَدَ","يَطَّرِدُ","izchil davom etmoq"),
      dictionaryBob("X","اِسْتَطْرَدَ","يَسْتَطْرِدُ","so‘zni boshqa mavzuga burmoq")
    ],
    'سقط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَقَطَ", "يَسْقُطُ", "tushmoq, yiqilmoq", bobMeanings.I],
      dictionaryBob("III","سَاقَطَ","يُسَاقِطُ","ketma-ket tushirmoq"),
      dictionaryBob("IV","أَسْقَطَ","يُسْقِطُ","tushirmoq, adashmoq"),
      dictionaryBob("V","تَسَقَّطَ","يَتَسَقَّطُ","xatosini poylamoq"),
      dictionaryBob("VI","تَسَاقَطَ","يَتَسَاقَطُ","ketma-ket tushmoq"),
      dictionaryBob("X","اِسْتَسْقَطَ","يَسْتَسْقِطُ","xatosini qidirmoq")
    ],
    'جرح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَرَحَ", "يَجْرَحُ", "jarohatlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَرِحَ", "يَجْرَحُ", "jarohatlanmoq", bobMeanings.I],
      dictionaryBob("VIII","اِجْتَرَحَ","يَجْتَرِحُ","(gunoh) orttirmoq")
    ],
    'بسل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَسَلَ", "يَبْسُلُ", "qovog‘ini solmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَسُلَ", "يَبْسُلُ", "shijoatli bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","بَاسَلَ","يُبَاسِلُ","jangda olishmoq"),
      dictionaryBob("IV","أَبْسَلَ","يُبْسِلُ","halokatga topshirmoq, garovga qo‘ymoq"),
      dictionaryBob("V","تَبَسَّلَ","يَتَبَسَّلُ","shijoat ko‘rsatmoq"),
      dictionaryBob("VIII","اِبْتَسَلَ","يَبْتَسِلُ","o‘limga o‘zini topshirmoq")
    ],
    'جنن':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَنَّ", "يَجُنُّ", "qorong‘i tushmoq", bobMeanings.I],
      dictionaryBob("II","جَنَّنَ","يُجَنِّنُ","telba qilmoq"),
      dictionaryBob("IV","أَجَنَّ","يُجِنُّ","yashirmoq, yashirinmoq"),
      dictionaryBob("V","تَجَنَّنَ","يَتَجَنَّنُ","telbalanmoq"),
      dictionaryBob("VI","تَجَانَّ","يَتَجَانُّ","o‘zini telbalikka solmoq"),
      dictionaryBob("VIII","اِجْتَنَّ","يَجْتَنُّ","yashirinmoq"),
      dictionaryBob("X","اِسْتَجَنَّ","يَسْتَجِنُّ","pana qilib yashirinmoq")
    ],
    'افل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَفَلَ", "يَأْفُلُ", "botmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "أَفَلَ", "يَأْفِلُ", "botmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَفِلَ", "يَأْفَلُ", "botmoq", bobMeanings.I]
    ],
    'وجه':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَجَهَ", "يَجِهُ", "yuziga urmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَجُهَ", "يَوْجُهُ", "obro‘li bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَجَّهَ","يُوَجِّهُ","yo‘naltirmoq"),
      dictionaryBob("III","وَاجَهَ","يُوَاجِهُ","yuzma-yuz kelmoq"),
      dictionaryBob("IV","أَوْجَهَ","يُوجِهُ","obro‘li qilmoq"),
      dictionaryBob("V","تَوَجَّهَ","يَتَوَجَّهُ","yo‘nalmoq"),
      dictionaryBob("VIII","اِتَّجَهَ","يَتَّجِهُ","yuzlanmoq")
    ],
    'فطر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَطَرَ", "يَفْطُرُ", "yorib chiqmoq, yaratmoq", bobMeanings.I],
      dictionaryBob("II","فَطَّرَ","يُفَطِّرُ","og‘iz ochtirmoq"),
      dictionaryBob("IV","أَفْطَرَ","يُفْطِرُ","og‘iz ochmoq"),
      dictionaryBob("V","تَفَطَّرَ","يَتَفَطَّرُ","yorilmoq"),
      dictionaryBob("VII","اِنْفَطَرَ","يَنْفَطِرُ","yorilib ketmoq"),
      dictionaryBob("VIII","اِفْتَطَرَ","يَفْتَطِرُ","yaratib boshlamoq")
    ],
    'قدو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَدَا", "يَقْدُو", "yaqinlashmoq", bobMeanings.I],
      dictionaryBob("III","قَادَى","يُقَادِي","bellashmoq"),
      dictionaryBob("IV","أَقْدَى","يُقْدِي","safardan qaytmoq"),
      dictionaryBob("V","تَقَدَّى","يَتَقَدَّى","g‘oz yurmoq"),
      dictionaryBob("VIII","اِقْتَدَى","يَقْتَدِي","ergashmoq")
    ],
    'لعب':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "لَعَبَ", "يَلْعَبُ", "so‘lagi oqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَعِبَ", "يَلْعَبُ", "o‘ynamoq", bobMeanings.I],
      dictionaryBob("II","لَعَّبَ","يُلَعِّبُ","o‘ynatmoq"),
      dictionaryBob("III","لَاعَبَ","يُلَاعِبُ","birga o‘ynamoq"),
      dictionaryBob("IV","أَلْعَبَ","يُلْعِبُ","o‘ynatmoq"),
      dictionaryBob("V","تَلَعَّبَ","يَتَلَعَّبُ","qayta-qayta o‘ynamoq"),
      dictionaryBob("VI","تَلَاعَبَ","يَتَلَاعَبُ","o‘yin qilmoq, nayrang ishlatmoq")
    ],
    'خول':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَالَ", "يَخُولُ", "kibrlanmoq", bobMeanings.I],
      dictionaryBob("II","خَوَّلَ","يُخَوِّلُ","ato qilmoq"),
      dictionaryBob("IV","أَخْوَلَ","يُخْوِلُ","tog‘alari ko‘p bo‘lmoq"),
      dictionaryBob("V","تَخَوَّلَ","يَتَخَوَّلُ","g‘amxo‘rlik qilmoq"),
      dictionaryBob("X","اِسْتَخْوَلَ","يَسْتَخْوِلُ","tog‘a tutinmoq")
    ],
    'ثمر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ثَمَرَ", "يَثْمُرُ", "meva tugmoq", bobMeanings.I],
      dictionaryBob("II","ثَمَّرَ","يُثَمِّرُ","(molni) ko‘paytirmoq"),
      dictionaryBob("IV","أَثْمَرَ","يُثْمِرُ","meva bermoq"),
      dictionaryBob("X","اِسْتَثْمَرَ","يَسْتَثْمِرُ","foydaga ishlatmoq")
    ],
    'خرق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَرَقَ", "يَخْرُقُ", "muqim qolmoq; teshmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَرَقَ", "يَخْرِقُ", "teshmoq, yirtmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَرِقَ", "يَخْرَقُ", "befahm bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "خَرُقَ", "يَخْرُقُ", "uquvsiz bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَرَّقَ","يُخَرِّقُ","parcha-parcha yirtmoq"),
      dictionaryBob("IV","أَخْرَقَ","يُخْرِقُ","dahshatga solmoq"),
      dictionaryBob("V","تَخَرَّقَ","يَتَخَرَّقُ","yirtilmoq"),
      dictionaryBob("VII","اِنْخَرَقَ","يَنْخَرِقُ","yorilib ketmoq"),
      dictionaryBob("VIII","اِخْتَرَقَ","يَخْتَرِقُ","yorib o‘tmoq")
    ],
    'وصف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَصَفَ", "يَصِفُ", "vasflamoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَصُفَ", "يَوْصُفُ", "xizmatga yaraydigan bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَصَّفَ","يُوَصِّفُ","batafsil tasvirlamoq"),
      dictionaryBob("IV","أَوْصَفَ","يُوصِفُ","bo‘yi yetmoq"),
      dictionaryBob("V","تَوَصَّفَ","يَتَوَصَّفُ","xizmatkor tutmoq"),
      dictionaryBob("VIII","اِتَّصَفَ","يَتَّصِفُ","sifatlanmoq"),
      dictionaryBob("X","اِسْتَوْصَفَ","يَسْتَوْصِفُ","tavsiflab berishni so‘ramoq")
    ],
    'سبب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَبَّ", "يَسُبُّ", "so‘kmoq", bobMeanings.I],
      dictionaryBob("II","سَبَّبَ","يُسَبِّبُ","ko‘p so‘kmoq; sabab qilmoq"),
      dictionaryBob("III","سَابَّ","يُسَابُّ","so‘kishmoq"),
      dictionaryBob("V","تَسَبَّبَ","يَتَسَبَّبُ","sababchi bo‘lmoq"),
      dictionaryBob("X","اِسْتَسَبَّ","يَسْتَسِبُّ","so‘kishga sabab bo‘lmoq")
    ],
    'جهل':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَهِلَ", "يَجْهَلُ", "bilmaslik, johillik qilmoq", bobMeanings.I],
      dictionaryBob("II","جَهَّلَ","يُجَهِّلُ","johilga chiqarmoq"),
      dictionaryBob("III","جَاهَلَ","يُجَاهِلُ","bemulohazalik bilan muomala qilmoq"),
      dictionaryBob("VI","تَجَاهَلَ","يَتَجَاهَلُ","bilmaganga olmoq"),
      dictionaryBob("VIII","اِجْتَهَلَ","يَجْتَهِلُ","johillikka undamoq"),
      dictionaryBob("X","اِسْتَجْهَلَ","يَسْتَجْهِلُ","johil sanamoq")
    ],
    'صغو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَغَا", "يَصْغُو", "moyil bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَغِيَ", "يَصْغَى", "moyil bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَصْغَى","يُصْغِي","quloq solmoq")
    ],
    'قرف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَرَفَ", "يَقْرِفُ", "yolg‘on aralashtirmoq; kasb qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَرِفَ", "يَقْرَفُ", "zerikmoq, ko‘ngli aynimoq", bobMeanings.I],
      dictionaryBob("III","قَارَفَ","يُقَارِفُ","(gunoh) sodir etmoq"),
      dictionaryBob("IV","أَقْرَفَ","يُقْرِفُ","nasli aralash bo‘lmoq"),
      dictionaryBob("V","تَقَرَّفَ","يَتَقَرَّفُ","po‘st tashlamoq"),
      dictionaryBob("VIII","اِقْتَرَفَ","يَقْتَرِفُ","(gunoh) orttirmoq")
    ],
    'خرص':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "خَرَصَ", "يَخْرَصُ", "yolg‘on gapirmoq; chamalamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَرِصَ", "يَخْرَصُ", "och va sovuqqa qolmoq", bobMeanings.I],
      dictionaryBob("III","خَارَصَ","يُخَارِصُ","ayirboshlamoq"),
      dictionaryBob("V","تَخَرَّصَ","يَتَخَرَّصُ","yolg‘on to‘qimoq"),
      dictionaryBob("VIII","اِخْتَرَصَ","يَخْتَرِصُ","to‘qib chiqarmoq")
    ],
    'شرح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "شَرَحَ", "يَشْرَحُ", "keng ochmoq, izohlamoq", bobMeanings.I],
      dictionaryBob("II","شَرَّحَ","يُشَرِّحُ","tilimlamoq"),
      dictionaryBob("VII","اِنْشَرَحَ","يَنْشَرِحُ","(ko‘ngil) yozilmoq")
    ],
    'اجل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَجَلَ", "يَأْجُلُ", "to‘sib qo‘ymoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَجِلَ", "يَأْجَلُ", "kechikmoq", bobMeanings.I],
      dictionaryBob("II","أَجَّلَ","يُؤَجِّلُ","muddatga qoldirmoq"),
      dictionaryBob("IV","آجَلَ","يُؤْجِلُ","to‘sib qo‘ymoq"),
      dictionaryBob("V","تَأَجَّلَ","يَتَأَجَّلُ","to‘planmoq"),
      dictionaryBob("X","اِسْتَأْجَلَ","يَسْتَأْجِلُ","muhlat so‘ramoq")
    ],
    'ذرا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "ذَرَأَ", "يَذْرَأُ", "yaratib tarqatmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ذَرِئَ", "يَذْرَأُ", "sochiga oq oralamoq", bobMeanings.I],
      dictionaryBob("IV","أَذْرَأَ","يُذْرِئُ","qo‘rqitmoq")
    ],
    'ردي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "رَدَى", "يَرْدِي", "(ot) yer tepib chopmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَدِيَ", "يَرْدَى", "halok bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","رَدَّى","يُرَدِّي","rido kiydirmoq; yiqitmoq"),
      dictionaryBob("III","رَادَى","يُرَادِي","himoya qilmoq"),
      dictionaryBob("IV","أَرْدَى","يُرْدِي","halok qilmoq"),
      dictionaryBob("V","تَرَدَّى","يَتَرَدَّى","qulab tushmoq"),
      dictionaryBob("VI","تَرَادَى","يَتَرَادَى","tosh otishmoq"),
      dictionaryBob("VIII","اِرْتَدَى","يَرْتَدِي","rido kiymoq")
    ],
    'سرف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَرَفَ", "يَسْرُفُ", "(qurt) bargni yemoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَرِفَ", "يَسْرَفُ", "yeyilib kamaymoq", bobMeanings.I],
      dictionaryBob("IV","أَسْرَفَ","يُسْرِفُ","haddan oshmoq, isrof qilmoq")
    ],
    'شمل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَمَلَ", "يَشْمُلُ", "(shamol) shimoldan esmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَمِلَ", "يَشْمَلُ", "qamrab olmoq", bobMeanings.I],
      dictionaryBob("IV","أَشْمَلَ","يُشْمِلُ","shimol shamoliga duch kelmoq"),
      dictionaryBob("V","تَشَمَّلَ","يَتَشَمَّلُ","yopinmoq"),
      dictionaryBob("VIII","اِشْتَمَلَ","يَشْتَمِلُ","o‘z ichiga olmoq")
    ],
    'لمم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَمَّ", "يَلُمُّ", "yig‘moq; kelib tushmoq", bobMeanings.I],
      dictionaryBob("II","لَمَّمَ","يُلَمِّمُ","sochni moylamoq"),
      dictionaryBob("IV","أَلَمَّ","يُلِمُّ","yaqinlashmoq")
    ],
    'بطن':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَطَنَ", "يَبْطُنُ", "yashirin bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَطِنَ", "يَبْطَنُ", "qorni og‘rimoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَطُنَ", "يَبْطُنُ", "qorni kattalashmoq", bobMeanings.I],
      dictionaryBob("II","بَطَّنَ","يُبَطِّنُ","astar qo‘ymoq"),
      dictionaryBob("III","بَاطَنَ","يُبَاطِنُ","sirdosh qilmoq"),
      dictionaryBob("IV","أَبْطَنَ","يُبْطِنُ","astar qo‘ymoq; yaqin tutmoq"),
      dictionaryBob("V","تَبَطَّنَ","يَتَبَطَّنُ","ichiga kirib bilmoq"),
      dictionaryBob("X","اِسْتَبْطَنَ","يَسْتَبْطِنُ","ichida saqlamoq")
    ],
    'اسو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَسَا", "يَأْسُو", "oralarini tuzatmoq, davolamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَسِيَ", "يَأْسَى", "qayg‘urmoq", bobMeanings.I],
      dictionaryBob("II","أَسَّى","يُؤَسِّي","yupatmoq, tasalli bermoq"),
      dictionaryBob("III","آسَى","يُؤَاسِي","teng ko‘rmoq, yordam ulashmoq"),
      dictionaryBob("V","تَأَسَّى","يَتَأَسَّى","o‘rnak olmoq"),
      dictionaryBob("VIII","اِئْتَسَى","يَأْتَسِي","o‘rnak olib ergashmoq")
    ],
    'افك':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "أَفَكَ", "يَأْفِكُ", "yolg‘on to‘qimoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَفِكَ", "يَأْفَكُ", "yolg‘on gapirmoq", bobMeanings.I],
      dictionaryBob("II","أَفَّكَ","يُؤَفِّكُ","yolg‘on so‘zlamoq"),
      dictionaryBob("IV","آفَكَ","يُؤْفِكُ","yolg‘onga undamoq"),
      dictionaryBob("V","تَأَفَّكَ","يَتَأَفَّكُ","yolg‘on to‘qib chiqarmoq"),
      dictionaryBob("VIII","اِئْتَفَكَ","يَأْتَفِكُ","ag‘darilib ketmoq")
    ],
    'بحث':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "بَحَثَ", "يَبْحَثُ", "so‘rab-surishtirmoq, qidirmoq", bobMeanings.I],
      dictionaryBob("III","بَاحَثَ","يُبَاحِثُ","birga tadqiq qilmoq"),
      dictionaryBob("V","تَبَحَّثَ","يَتَبَحَّثُ","qidirib o‘rganmoq"),
      dictionaryBob("VIII","اِبْتَحَثَ","يَبْتَحِثُ","qidirmoq"),
      dictionaryBob("X","اِسْتَبْحَثَ","يَسْتَبْحِثُ","surishtirib qidirmoq")
    ],
    'تيه':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "تَاهَ", "يَتِيهُ", "adashmoq; kibrlanmoq", bobMeanings.I],
      dictionaryBob("II","تَيَّهَ","يُتَيِّهُ","adashtirmoq"),
      dictionaryBob("IV","أَتَاهَ","يُتِيهُ","yo‘ldan adashtirmoq")
    ],
    'جرم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "جَرَمَ", "يَجْرِمُ", "gunoh qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَرِمَ", "يَجْرَمُ", "(rangi) tiniq bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "جَرُمَ", "يَجْرُمُ", "jussasi katta bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","جَرَّمَ","يُجَرِّمُ","(yilni) tugatmoq"),
      dictionaryBob("IV","أَجْرَمَ","يُجْرِمُ","jinoyat qilmoq"),
      dictionaryBob("V","تَجَرَّمَ","يَتَجَرَّمُ","tugab o‘tmoq"),
      dictionaryBob("VIII","اِجْتَرَمَ","يَجْتَرِمُ","gunoh orttirmoq, kasb qilmoq")
    ],
    'حبس':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَبَسَ", "يَحْبِسُ", "ushlab turmoq, qamamoq", bobMeanings.I],
      dictionaryBob("II","حَبَّسَ","يُحَبِّسُ","ushlab qo‘ymoq"),
      dictionaryBob("IV","أَحْبَسَ","يُحْبِسُ","tutib qolmoq"),
      dictionaryBob("V","تَحَبَّسَ","يَتَحَبَّسُ","tutilib qolmoq"),
      dictionaryBob("VIII","اِحْتَبَسَ","يَحْتَبِسُ","to‘xtab qolmoq, tutilmoq")
    ],
    'حرب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَرَبَ", "يَحْرُبُ", "nayza sanchmoq; molini tortib olmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَرِبَ", "يَحْرَبُ", "molidan ayrilmoq; qattiq g‘azablanmoq", bobMeanings.I],
      dictionaryBob("II","حَرَّبَ","يُحَرِّبُ","charxlamoq; g‘azablantirmoq"),
      dictionaryBob("III","حَارَبَ","يُحَارِبُ","urushmoq"),
      dictionaryBob("IV","أَحْرَبَ","يُحْرِبُ","(xurmoni) changlatmoq"),
      dictionaryBob("VI","تَحَارَبَ","يَتَحَارَبُ","o‘zaro urushmoq"),
      dictionaryBob("VIII","اِحْتَرَبَ","يَحْتَرِبُ","bir-biri bilan jang qilmoq")
    ],
    'حقق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَقَّ", "يَحُقُّ", "tortishuvda g‘olib kelmoq; sobit bo‘lmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَقَّ", "يَحِقُّ", "sobit va vojib bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","حَقَّقَ","يُحَقِّقُ","tasdiqlamoq, ro‘yobga chiqarmoq"),
      dictionaryBob("III","حَاقَّ","يُحَاقُّ","haq talashmoq"),
      dictionaryBob("IV","أَحَقَّ","يُحِقُّ","haqni qaror toptirmoq"),
      dictionaryBob("V","تَحَقَّقَ","يَتَحَقَّقُ","ro‘y bermoq, aniq bilmoq"),
      dictionaryBob("VII","اِنْحَقَّ","يَنْحَقُّ","(tugun) taranglashmoq"),
      dictionaryBob("VIII","اِحْتَقَّ","يَحْتَقُّ","o‘zaro haq talashmoq"),
      dictionaryBob("X","اِسْتَحَقَّ","يَسْتَحِقُّ","haqli bo‘lmoq, sazovor bo‘lmoq")
    ],
    'ذكو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ذَكَا", "يَذْكُو", "alangalanmoq; zehnli bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ذَكِيَ", "يَذْكَى", "zukko bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "ذَكُوَ", "يَذْكُو", "zehni o‘tkir bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","ذَكَّى","يُذَكِّي","so‘ymoq; yoshga to‘lmoq"),
      dictionaryBob("IV","أَذْكَى","يُذْكِي","(o‘t) yoqmoq"),
      dictionaryBob("VI","تَذَاكَى","يَتَذَاكَى","o‘zini zukko ko‘rsatmoq")
    ],
    'سخط':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَخِطَ", "يَسْخَطُ", "norozi bo‘lmoq, g‘azablanmoq", bobMeanings.I],
      dictionaryBob("IV","أَسْخَطَ","يُسْخِطُ","g‘azablantirmoq"),
      dictionaryBob("V","تَسَخَّطَ","يَتَسَخَّطُ","norozilik bildirmoq")
    ],
    'صمم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَمَّ", "يَصُمُّ", "berkitmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَمَّ", "يَصَمُّ", "kar bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","صَمَّمَ","يُصَمِّمُ","qat’iy ahd qilmoq"),
      dictionaryBob("IV","أَصَمَّ","يُصِمُّ","kar qilmoq"),
      dictionaryBob("VI","تَصَامَّ","يَتَصَامُّ","o‘zini karlikka solmoq")
    ],
    'صنع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "صَنَعَ", "يَصْنَعُ", "yasamoq, ishlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَنِعَ", "يَصْنَعُ", "hunarda mohir bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","صَنَّعَ","يُصَنِّعُ","puxta ishlamoq, sanoatlashtirmoq"),
      dictionaryBob("III","صَانَعَ","يُصَانِعُ","murosa qilmoq"),
      dictionaryBob("IV","أَصْنَعَ","يُصْنِعُ","hunar o‘rganib puxtalamoq"),
      dictionaryBob("V","تَصَنَّعَ","يَتَصَنَّعُ","o‘zini soxta ko‘rsatmoq"),
      dictionaryBob("VIII","اِصْطَنَعَ","يَصْطَنِعُ","tanlab yetishtirmoq"),
      dictionaryBob("X","اِسْتَصْنَعَ","يَسْتَصْنِعُ","yasab berishni so‘ramoq")
    ],
    'صيد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "صَادَ", "يَصِيدُ", "ovlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَيِدَ", "يَصْيَدُ", "bo‘yni qiyshiq (mag‘rur) bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَصَادَ","يُصِيدُ","ovga qiziqtirmoq"),
      dictionaryBob("V","تَصَيَّدَ","يَتَصَيَّدُ","hiyla bilan ovlamoq"),
      dictionaryBob("VIII","اِصْطَادَ","يَصْطَادُ","qiynalib ovlamoq"),
      dictionaryBob("IX","اِصْيَدَّ","يَصْيَدُّ","bo‘yni qiyshiq bo‘lib qolmoq")
    ],
    'عثر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَثَرَ", "يَعْثُرُ", "qoqilmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَثَرَ", "يَعْثِرُ", "qoqilib yiqilmoq", bobMeanings.I],
      dictionaryBob("II","عَثَّرَ","يُعَثِّرُ","qoqiltirmoq"),
      dictionaryBob("IV","أَعْثَرَ","يُعْثِرُ","qoqiltirmoq; xabardor qilmoq"),
      dictionaryBob("V","تَعَثَّرَ","يَتَعَثَّرُ","qoqilmoq, tutilmoq")
    ],
    'عجز':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَجَزَ", "يَعْجُزُ", "qarimoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَجَزَ", "يَعْجِزُ", "ojiz qolmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَجِزَ", "يَعْجَزُ", "orqasi kattalashmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَجُزَ", "يَعْجُزُ", "qarib qolmoq", bobMeanings.I],
      dictionaryBob("II","عَجَّزَ","يُعَجِّزُ","qarimoq; ojizga chiqarmoq"),
      dictionaryBob("III","عَاجَزَ","يُعَاجِزُ","o‘zib ketmoq, yetkazmay qochmoq"),
      dictionaryBob("IV","أَعْجَزَ","يُعْجِزُ","ojiz qoldirmoq"),
      dictionaryBob("VI","تَعَاجَزَ","يَتَعَاجَزُ","o‘zini ojiz ko‘rsatmoq")
    ],
    'عزر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَزَرَ", "يَعْزِرُ", "malomat qilmoq; yordam bermoq", bobMeanings.I],
      dictionaryBob("II","عَزَّرَ","يُعَزِّرُ","ulug‘lamoq, qo‘llab-quvvatlamoq; adab bermoq")
    ],
    'عمي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَمَى", "يَعْمِي", "oqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَمِيَ", "يَعْمَى", "ko‘r bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","عَمَّى","يُعَمِّي","ko‘r qilmoq; yashirib chalkashtirmoq"),
      dictionaryBob("IV","أَعْمَى","يُعْمِي","ko‘r qilmoq"),
      dictionaryBob("V","تَعَمَّى","يَتَعَمَّى","ko‘r bo‘lib qolmoq"),
      dictionaryBob("VI","تَعَامَى","يَتَعَامَى","o‘zini ko‘rlikka solmoq")
    ],
    'غرو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَرَا", "يَغْرُو", "ajablanmoq; yelimlamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَرِيَ", "يَغْرَى", "berilib ketmoq", bobMeanings.I],
      dictionaryBob("II","غَرَّى","يُغَرِّي","yelimlamoq"),
      dictionaryBob("III","غَارَى","يُغَارِي","tortishib qaysarlik qilmoq"),
      dictionaryBob("IV","أَغْرَى","يُغْرِي","gij-gijlamoq, undamoq")
    ],
    'قسم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَسَمَ", "يَقْسِمُ", "bo‘lmoq, taqsimlamoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "قَسُمَ", "يَقْسُمُ", "chehrasi chiroyli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","قَسَّمَ","يُقَسِّمُ","qismlarga bo‘lmoq"),
      dictionaryBob("III","قَاسَمَ","يُقَاسِمُ","bo‘lishib olmoq"),
      dictionaryBob("IV","أَقْسَمَ","يُقْسِمُ","qasam ichmoq"),
      dictionaryBob("V","تَقَسَّمَ","يَتَقَسَّمُ","tarqalib ketmoq, bo‘lishmoq"),
      dictionaryBob("VI","تَقَاسَمَ","يَتَقَاسَمُ","qasamlashmoq; bo‘lishmoq"),
      dictionaryBob("VII","اِنْقَسَمَ","يَنْقَسِمُ","bo‘linmoq"),
      dictionaryBob("VIII","اِقْتَسَمَ","يَقْتَسِمُ","bo‘lishib olmoq; ikkilanib o‘ylamoq"),
      dictionaryBob("X","اِسْتَقْسَمَ","يَسْتَقْسِمُ","ulushini yoki qismatini bilishni so‘ramoq")
    ],
    'نفي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَفَى", "يَنْفِي", "surgun qilmoq, inkor etmoq", bobMeanings.I],
      dictionaryBob("III","نَافَى","يُنَافِي","zid kelmoq"),
      dictionaryBob("VIII","اِنْتَفَى","يَنْتَفِي","uzoqlashmoq, yo‘qqa chiqmoq")
    ],
    'نقم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَقَمَ", "يَنْقِمُ", "ayb sanamoq, jazolamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَقِمَ", "يَنْقَمُ", "yoqtirmaslik", bobMeanings.I],
      dictionaryBob("II","نَقَّمَ","يُنَقِّمُ","qattiq ayblamoq"),
      dictionaryBob("VIII","اِنْتَقَمَ","يَنْتَقِمُ","intiqom olmoq")
    ],
    'وثق':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَثُقَ", "يَوْثُقُ", "mustahkam bo‘lmoq", bobMeanings.I],
      ["I · 6-bob", "فَعِلَ", "يَفْعِلُ", "وَثِقَ", "يَثِقُ", "ishonmoq", bobMeanings.I],
      dictionaryBob("II","وَثَّقَ","يُوَثِّقُ","ishonchli deb bilmoq, mustahkamlamoq"),
      dictionaryBob("III","وَاثَقَ","يُوَاثِقُ","ahdlashmoq"),
      dictionaryBob("IV","أَوْثَقَ","يُوثِقُ","mahkam bog‘lamoq"),
      dictionaryBob("V","تَوَثَّقَ","يَتَوَثَّقُ","puxta ish tutmoq"),
      dictionaryBob("VI","تَوَاثَقَ","يَتَوَاثَقُ","o‘zaro ahdlashmoq"),
      dictionaryBob("X","اِسْتَوْثَقَ","يَسْتَوْثِقُ","kafolat olmoq, ishonch hosil qilmoq")
    ],
    'وري':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَرَى", "يَرِي", "(chaqmoqdan) o‘t chiqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "وَرِيَ", "يَوْرَى", "o‘t olmoq", bobMeanings.I],
      dictionaryBob("II","وَرَّى","يُوَرِّي","boshqa ma’noni ko‘rsatib yashirmoq"),
      dictionaryBob("III","وَارَى","يُوَارِي","yashirmoq, ko‘mmoq"),
      dictionaryBob("IV","أَوْرَى","يُورِي","o‘t chiqarmoq"),
      dictionaryBob("VI","تَوَارَى","يَتَوَارَى","yashirinmoq"),
      dictionaryBob("X","اِسْتَوْرَى","يَسْتَوْرِي","o‘t chiqartirmoq; fikr so‘ramoq")
    ],
    'طفا':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "طَفِئَ", "يَطْفَأُ", "(o‘t) o‘chmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=901#a94a7e"]),
      dictionaryBob("IV","أَطْفَأَ","يُطْفِئُ","o‘chirmoq").concat(["https://arabiclexicon.hawramani.com/?p=901#a94a7e"]),
      dictionaryBob("VII","اِنْطَفَأَ","يَنْطَفِئُ","o‘chib qolmoq").concat(["https://arabiclexicon.hawramani.com/?p=901#a94a7e"])
    ],
    'ياس':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "يَئِسَ", "يَيْأَسُ", "noumid bo‘lmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=8373#1fbcb7"]),
      ["I · 6-bob", "فَعِلَ", "يَفْعِلُ", "يَئِسَ", "يَيْئِسُ", "noumid bo‘lmoq (kam uchraydigan lahja)", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=8373#1fbcb7"]),
      dictionaryBob("X","اِسْتَيْأَسَ","يَسْتَيْئِسُ","butunlay umid uzmoq").concat(["https://arabiclexicon.hawramani.com/?p=8373#62d531"])
    ],
    'الم':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَلِمَ", "يَأْلَمُ", "og‘rimoq", bobMeanings.I],
      dictionaryBob("V","تَأَلَّمَ","يَتَأَلَّمُ","og‘riq chekmoq, iztirob chekmoq"),
      dictionaryBob("IV","آلَمَ","يُؤْلِمُ","og‘ritmoq")
    ],
    'انس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَنَسَ", "يَأْنُسُ", "o‘rganib, ko‘ngli taskin topmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "أَنَسَ", "يَأْنِسُ", "o‘rganib, ko‘ngli taskin topmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَنِسَ", "يَأْنَسُ", "o‘rganib, ko‘ngli taskin topmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "أَنُسَ", "يَأْنُسُ", "o‘rganib, ko‘ngli taskin topmoq", bobMeanings.I],
      dictionaryBob("IV","آنَسَ","يُؤْنِسُ","mehribonlik qilib yolg‘izligini ketkazmoq; sezmoq, ko‘rmoq"),
      dictionaryBob("II","أَنَّسَ","يُؤَنِّسُ","yolg‘izligini ketkazib ovutmoq; ko‘rmoq"),
      dictionaryBob("V","تَأَنَّسَ","يَتَأَنَّسُ","o‘rganib, ko‘nikmoq"),
      dictionaryBob("X","اِسْتَأْنَسَ","يَسْتَأْنِسُ","o‘rganmoq, ulfat bo‘lmoq; (yovvoyi hayvon) odamni sezmoq"),
      dictionaryBob("VI","تَآنَسَ","يَتَآنَسُ","bir-birini ovutmoq, ulfatlashmoq")
    ],
    'بتك':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَتَكَ", "يَبْتِكُ", "kesmoq, uzib olmoq", bobMeanings.I],
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَتَكَ", "يَبْتُكُ", "kesmoq, uzib olmoq", bobMeanings.I],
      dictionaryBob("II","بَتَّكَ","يُبَتِّكُ","bo‘laklab kesmoq"),
      dictionaryBob("VII","اِنْبَتَكَ","يَنْبَتِكُ","uzilmoq, kesilmoq"),
      dictionaryBob("V","تَبَتَّكَ","يَتَبَتَّكُ","bo‘lak-bo‘lak uzilmoq")
    ],
    'بيت':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَاتَ", "يَبِيتُ", "tunni o‘tkazmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَاتَ", "يَبَاتُ", "tunni o‘tkazmoq", bobMeanings.I],
      dictionaryBob("IV","أَبَاتَ","يُبِيتُ","tunatmoq"),
      dictionaryBob("II","بَيَّتَ","يُبَيِّتُ","tunda o‘ylab, yashirincha reja tuzmoq; uy qurmoq"),
      dictionaryBob("V","تَبَيَّتَ","يَتَبَيَّتُ","(ayol) uy-joyli, erli bo‘lmoq")
    ],
    'جدل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَدَلَ", "يَجْدُلُ", "(bola) quvvatga kirib onasiga ergashmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَدِلَ", "يَجْدَلُ", "qattiq tortishmoq, xusumatlashmoq", bobMeanings.I],
      dictionaryBob("IV","أَجْدَلَ","يُجْدِلُ","(kiyik) bolasi yonida yuradigan bo‘lmoq"),
      dictionaryBob("III","جَادَلَ","يُجَادِلُ","bahslashmoq, tortishmoq"),
      dictionaryBob("II","جَدَّلَ","يُجَدِّلُ","yerga yiqitmoq"),
      dictionaryBob("VIII","اِجْتَدَلَ","يَجْتَدِلُ","(bola) quvvatga kirib onasi bilan yurmoq"),
      dictionaryBob("VII","اِنْجَدَلَ","يَنْجَدِلُ","yerga yiqilmoq"),
      dictionaryBob("V","تَجَدَّلَ","يَتَجَدَّلُ","yerga yiqilmoq"),
      dictionaryBob("VI","تَجَادَلَ","يَتَجَادَلُ","o‘zaro bahslashmoq")
    ],
    'جنب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَنَبَ", "يَجْنُبُ", "begona holda (qavm orasiga) qo‘nmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَنِبَ", "يَجْنَبُ", "uzoqlashmoq; biqini og‘rimoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "جَنُبَ", "يَجْنُبُ", "uzoqlashmoq; junub bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَجْنَبَ","يُجْنِبُ","uzoqlashmoq; junub bo‘lmoq"),
      dictionaryBob("III","جَانَبَ","يُجَانِبُ","yonida yurmoq; uzoqlashtirmoq"),
      dictionaryBob("II","جَنَّبَ","يُجَنِّبُ","uzoqlashtirmoq; (tuyalar suti) uzilib qolmoq"),
      dictionaryBob("VIII","اِجْتَنَبَ","يَجْتَنِبُ","chetlanmoq, saqlanmoq; junub bo‘lmoq"),
      dictionaryBob("VI","تَجَانَبَ","يَتَجَانَبُ","chetlanmoq"),
      dictionaryBob("V","تَجَنَّبَ","يَتَجَنَّبُ","chetlanmoq; junub bo‘lmoq"),
      dictionaryBob("X","اِسْتَجْنَبَ","يَسْتَجْنِبُ","junub bo‘lmoq")
    ],
    'حرص':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَرَصَ", "يَحْرُصُ", "qattiq istamoq, hirs qo‘ymoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَرَصَ", "يَحْرِصُ", "qattiq istamoq, hirs qo‘ymoq", bobMeanings.I],
      dictionaryBob("II","حَرَّصَ","يُحَرِّصُ","qiziqishini kuchaytirmoq"),
      dictionaryBob("VIII","اِحْتَرَصَ","يَحْتَرِصُ","biror narsani qo‘lga kiritishga tirishmoq"),
      dictionaryBob("V","تَحَرَّصَ","يَتَحَرَّصُ","qulay vaqtini poylamoq")
    ],
    'حرض':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَرَضَ", "يَحْرُضُ", "holdan toymoq, halokatga yaqinlashmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَرِضَ", "يَحْرَضُ", "(kiyim etagi) to‘zimoq; oshqozoni buzilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَرُضَ", "يَحْرُضُ", "holdan toymoq", bobMeanings.I],
      dictionaryBob("IV","أَحْرَضَ","يُحْرِضُ","yomon farzandli bo‘lmoq; (ishq) qiynamoq"),
      dictionaryBob("III","حَارَضَ","يُحَارِضُ","ishni uzmay davom ettirmoq"),
      dictionaryBob("II","حَرَّضَ","يُحَرِّضُ","undamoq, rag‘batlantirmoq"),
      dictionaryBob("VI","تَحَارَضَ","يَتَحَارَضُ","bir-birini undamoq")
    ],
    'حسد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَسَدَ", "يَحْسُدُ", "hasad qilmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَسَدَ", "يَحْسِدُ", "hasad qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْسَدَ","يُحْسِدُ","hasadchi deb topmoq"),
      dictionaryBob("VI","تَحَاسَدَ","يَتَحَاسَدُ","bir-biriga hasad qilmoq")
    ],
    'حصن':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَصُنَ", "يَحْصُنُ", "mustahkam bo‘lmoq; (ayol) iffatli bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْصَنَ","يُحْصِنُ","uylanmoq; iffatli bo‘lmoq"),
      dictionaryBob("II","حَصَّنَ","يُحَصِّنُ","mustahkamlamoq"),
      dictionaryBob("V","تَحَصَّنَ","يَتَحَصَّنُ","qal’aga yashirinmoq, himoyalanmoq")
    ],
    'حلف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَلَفَ", "يَحْلِفُ", "qasam ichmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَلُفَ", "يَحْلُفُ", "o‘tkir, keskir bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْلَفَ","يُحْلِفُ","(yer) halfa o‘ti undirmoq"),
      dictionaryBob("III","حَالَفَ","يُحَالِفُ","ahdlashmoq, ittifoq tuzmoq"),
      dictionaryBob("II","حَلَّفَ","يُحَلِّفُ","qasam ichirmoq"),
      dictionaryBob("VI","تَحَالَفَ","يَتَحَالَفُ","o‘zaro ittifoq tuzmoq"),
      dictionaryBob("X","اِسْتَحْلَفَ","يَسْتَحْلِفُ","qasam ichishini talab qilmoq")
    ],
    'حوذ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَاذَ", "يَحُوذُ", "asramoq; g‘olib kelmoq; (chorvani) haydamoq", bobMeanings.I],
      dictionaryBob("IV","أَحْوَذَ","يُحْوِذُ","tez yurmoq; yig‘ib olmoq"),
      dictionaryBob("X","اِسْتَحْوَذَ","يَسْتَحْوِذُ","egallab olmoq, ustidan g‘olib bo‘lmoq")
    ],
    'خسر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَسَرَ", "يَخْسِرُ", "zarar ko‘rmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَسِرَ", "يَخْسَرُ", "zarar ko‘rmoq, yutqazmoq", bobMeanings.I],
      dictionaryBob("IV","أَخْسَرَ","يُخْسِرُ","zararga uchramoq; kamaytirmoq"),
      dictionaryBob("II","خَسَّرَ","يُخَسِّرُ","kamaytirmoq; ziyonga nisbat bermoq")
    ],
    'خلص':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَلَصَ", "يَخْلُصُ", "sof bo‘lmoq; qutulmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَلِصَ", "يَخْلَصُ", "(suyak) uzunasiga yorilib ketmoq", bobMeanings.I],
      dictionaryBob("IV","أَخْلَصَ","يُخْلِصُ","sof qilmoq, xolis qilmoq"),
      dictionaryBob("III","خَالَصَ","يُخَالِصُ","samimiy do‘stlik qilmoq"),
      dictionaryBob("II","خَلَّصَ","يُخَلِّصُ","tozalamoq; qutqarmoq"),
      dictionaryBob("VI","تَخَالَصَ","يَتَخَالَصُ","o‘zaro samimiy bo‘lmoq"),
      dictionaryBob("X","اِسْتَخْلَصَ","يَسْتَخْلِصُ","o‘ziga xos qilib olmoq; ajratib olmoq")
    ],
    'خوض':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَاضَ", "يَخُوضُ", "(suvga) kechib kirmoq; gapga berilmoq", bobMeanings.I],
      dictionaryBob("IV","أَخَاضَ","يُخِيضُ","otlarini suvga kechib kirgizmoq"),
      dictionaryBob("III","خَاوَضَ","يُخَاوِضُ","savdoda talashmoq; (otni) suvga tushirmoq"),
      dictionaryBob("II","خَوَّضَ","يُخَوِّضُ","suvni kechmoq"),
      dictionaryBob("VIII","اِخْتَاضَ","يَخْتَاضُ","(o‘tloq) qalin o‘sib ketmoq; suvni kechmoq"),
      dictionaryBob("VI","تَخَاوَضَ","يَتَخَاوَضُ","gapga birgalikda berilmoq"),
      dictionaryBob("V","تَخَوَّضَ","يَتَخَوَّضُ","suvga zo‘rg‘a kechib kirmoq")
    ],
    'دبر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَبَرَ", "يَدْبُرُ", "(shamol) g‘arbdan esmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "دَبِرَ", "يَدْبَرُ", "(hayvon) yag‘ir bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَدْبَرَ","يُدْبِرُ","orqa o‘girmoq, ketmoq"),
      dictionaryBob("III","دَابَرَ","يُدَابِرُ","aloqani uzmoq; vafot etmoq"),
      dictionaryBob("II","دَبَّرَ","يُدَبِّرُ","oqibatini o‘ylab boshqarmoq, tadbir qilmoq"),
      dictionaryBob("VI","تَدَابَرَ","يَتَدَابَرُ","bir-biridan yuz o‘girmoq"),
      dictionaryBob("V","تَدَبَّرَ","يَتَدَبَّرُ","oqibatini o‘ylab ko‘rmoq, tafakkur qilmoq"),
      dictionaryBob("X","اِسْتَدْبَرَ","يَسْتَدْبِرُ","orqasidan kelmoq")
    ],
    'دري':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "دَرَى", "يَدْرِي", "bilmoq", bobMeanings.I],
      dictionaryBob("IV","أَدْرَى","يُدْرِي","bildirmoq"),
      dictionaryBob("III","دَارَى","يُدَارِي","muloyim muomala qilmoq, murosa qilmoq"),
      dictionaryBob("V","تَدَرَّى","يَتَدَرَّى","(ovni) poylab aldamoq"),
      dictionaryBob("VIII","اِدَّرَى","يَدَّرِي","(ayol) sochini taramoq")
    ],
    'ذيع':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "ذَاعَ", "يَذِيعُ", "tarqalmoq, yoyilmoq", bobMeanings.I],
      dictionaryBob("IV","أَذَاعَ","يُذِيعُ","oshkor qilib tarqatmoq")
    ],
    'ركس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَكَسَ", "يَرْكُسُ", "ag‘darib qaytarmoq", bobMeanings.I],
      dictionaryBob("IV","أَرْكَسَ","يُرْكِسُ","qaytarib tashlamoq"),
      dictionaryBob("VIII","اِرْتَكَسَ","يَرْتَكِسُ","to‘ntarilmoq; chigal ishga tushib qolmoq"),
      dictionaryBob("VI","تَرَاكَسَ","يَتَرَاكَسُ","ustma-ust bo‘lmoq")
    ],
    'رمي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "رَمَى", "يَرْمِي", "otmoq; ortmoq, ko‘paymoq", bobMeanings.I],
      dictionaryBob("IV","أَرْمَى","يُرْمِي","ortiq bo‘lmoq, oshib ketmoq"),
      dictionaryBob("III","رَامَى","يُرَامِي","o‘q otishib himoya qilmoq"),
      dictionaryBob("VIII","اِرْتَمَى","يَرْتَمِي","bir-biriga otishmoq; otilib tushmoq"),
      dictionaryBob("VI","تَرَامَى","يَتَرَامَى","otishmoq; ketma-ket ko‘paymoq")
    ],
    'زعم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَعَمَ", "يَزْعُمُ", "da’vo qilmoq, gumon qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "زَعِمَ", "يَزْعَمُ", "tama qilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "زَعُمَ", "يَزْعُمُ", "rais, boshliq bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَزْعَمَ","يُزْعِمُ","itoat qilmoq; umidvor qilmoq"),
      dictionaryBob("V","تَزَعَّمَ","يَتَزَعَّمُ","yolg‘on to‘qimoq; qavmga boshliq bo‘lmoq"),
      dictionaryBob("VI","تَزَاعَمَ","يَتَزَاعَمُ","ishonchsiz gaplarni gapirishmoq")
    ],
    'سلط':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَلِطَ", "يَسْلَطُ", "tili uzun, o‘tkir bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "سَلُطَ", "يَسْلُطُ", "tili uzun bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","سَلَّطَ","يُسَلِّطُ","hukmron qilib qo‘ymoq"),
      dictionaryBob("V","تَسَلَّطَ","يَتَسَلَّطُ","hukmronlik qilmoq")
    ],
    'شجر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَجَرَ", "يَشْجُرُ", "(ish) chigallashib, nizo chiqmoq", bobMeanings.I],
      dictionaryBob("IV","أَشْجَرَ","يُشْجِرُ","(yer) daraxtzor bo‘lmoq"),
      dictionaryBob("III","شَاجَرَ","يُشَاجِرُ","nizolashmoq"),
      dictionaryBob("II","شَجَّرَ","يُشَجِّرُ","daraxt ekmoq; (o‘simlik) daraxtga aylanmoq"),
      dictionaryBob("VIII","اِشْتَجَرَ","يَشْتَجِرُ","chalkashib ketmoq; nizolashmoq"),
      dictionaryBob("VI","تَشَاجَرَ","يَتَشَاجَرُ","nizolashmoq; chalkashmoq")
    ],
    'صلب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَلَبَ", "يَصْلُبُ", "osmoq (xochga); (isitma) qattiq tutib cho‘zilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "صَلُبَ", "يَصْلُبُ", "qattiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","صَلَّبَ","يُصَلِّبُ","qattiqlashmoq; xoch shaklini yasamoq"),
      dictionaryBob("VIII","اِصْطَلَبَ","يَصْطَلِبُ","suyakni qaynatib yog‘ini olmoq"),
      dictionaryBob("V","تَصَلَّبَ","يَتَصَلَّبُ","qotmoq; qattiq turib olmoq")
    ],
    'صلي':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَلِيَ", "يَصْلَى", "olovda kuymoq; (tug‘ishi yaqin hayvonning sag‘risi) bo‘shashmoq", bobMeanings.I],
      dictionaryBob("IV","أَصْلَى","يُصْلِي","olovga kiritmoq; (urg‘ochi) tug‘ishi yaqinlashmoq"),
      dictionaryBob("II","صَلَّى","يُصَلِّي","namoz o‘qimoq; duo qilmoq")
    ],
    'طبع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "طَبَعَ", "يَطْبَعُ", "shakl bermoq; bosmoq (muhrlamoq)", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "طَبِعَ", "يَطْبَعُ", "kirlanmoq, aybli bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَطْبَعَ","يُطْبِعُ","yukini og‘irlashtirmoq"),
      dictionaryBob("II","طَبَّعَ","يُطَبِّعُ","odatlantirmoq, o‘rgatmoq"),
      dictionaryBob("V","تَطَبَّعَ","يَتَطَبَّعُ","xulqini o‘zlashtirmoq")
    ],
    'طمس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَمَسَ", "يَطْمُسُ", "izi o‘chib ketmoq; o‘chirmoq", bobMeanings.I],
      dictionaryBob("II","طَمَّسَ","يُطَمِّسُ","butunlay o‘chirib tashlamoq")
    ],
    'طيب':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "طَابَ", "يَطِيبُ", "yaxshi, pok, yoqimli bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَطَابَ","يُطِيبُ","yaxshi, halol narsa keltirmoq"),
      dictionaryBob("III","طَايَبَ","يُطَايِبُ","hazillashib ko‘nglini olmoq"),
      dictionaryBob("II","طَيَّبَ","يُطَيِّبُ","xushbo‘y yoki pok qilmoq"),
      dictionaryBob("X","اِسْتَطَابَ","يَسْتَطِيبُ","yaxshi deb topmoq; istinjo qilmoq"),
      dictionaryBob("VI","تَطَايَبَ","يَتَطَايَبُ","hazillashmoq")
    ],
    'عتد':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَتُدَ", "يَعْتُدُ", "hozir, tayyor bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَعْتَدَ","يُعْتِدُ","tayyorlab qo‘ymoq"),
      dictionaryBob("V","تَعَتَّدَ","يَتَعَتَّدُ","ishini puxta qilmoq")
    ],
    'عدل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَدَلَ", "يَعْدِلُ", "og‘moq; adolat qilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَدُلَ", "يَعْدُلُ", "adolatli bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","عَادَلَ","يُعَادِلُ","tenglashtirmoq; yuz o‘girmoq"),
      dictionaryBob("II","عَدَّلَ","يُعَدِّلُ","to‘g‘rilamoq, tuzatmoq"),
      dictionaryBob("VIII","اِعْتَدَلَ","يَعْتَدِلُ","o‘rtacha, mo‘tadil bo‘lmoq"),
      dictionaryBob("VI","تَعَادَلَ","يَتَعَادَلُ","teng bo‘lmoq")
    ],
    'عشر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَشَرَ", "يَعْشُرُ", "o‘ndan birini olmoq", bobMeanings.I],
      dictionaryBob("IV","أَعْشَرَ","يُعْشِرُ","o‘nta bo‘lmoq; (tuya) bo‘g‘ozligi o‘n oylik bo‘lmoq"),
      dictionaryBob("III","عَاشَرَ","يُعَاشِرُ","birga yashamoq, muomalada bo‘lmoq"),
      dictionaryBob("II","عَشَّرَ","يُعَشِّرُ","(eshak) ketma-ket hangramoq"),
      dictionaryBob("VIII","اِعْتَشَرَ","يَعْتَشِرُ","o‘zaro hamsuhbat bo‘lmoq"),
      dictionaryBob("VI","تَعَاشَرَ","يَتَعَاشَرُ","o‘zaro hamsuhbat bo‘lmoq")
    ],
    'عفف':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَفَّ", "يَعِفُّ", "iffatli bo‘lmoq, nojoiz ishdan tiyilmoq", bobMeanings.I],
      dictionaryBob("IV","أَعَفَّ","يُعِفُّ","iffatli qilmoq"),
      dictionaryBob("II","عَفَّفَ","يُعَفِّفُ","yelinda qolgan sutni ichirmoq"),
      dictionaryBob("VIII","اِعْتَفَّ","يَعْتَفُّ","iffatli bo‘lmoq"),
      dictionaryBob("V","تَعَفَّفَ","يَتَعَفَّفُ","iffat saqlamoq"),
      dictionaryBob("X","اِسْتَعَفَّ","يَسْتَعِفُّ","iffat saqlashga intilmoq")
    ],
    'عقد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَقَدَ", "يَعْقِدُ", "bog‘lamoq, tugmoq; quyulmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَقِدَ", "يَعْقَدُ", "tugun bo‘lib chigallashmoq; tili tutilmoq", bobMeanings.I],
      dictionaryBob("IV","أَعْقَدَ","يُعْقِدُ","quyultirmoq"),
      dictionaryBob("III","عَاقَدَ","يُعَاقِدُ","ahdlashmoq"),
      dictionaryBob("II","عَقَّدَ","يُعَقِّدُ","chigallashtirmoq, mahkam tugmoq"),
      dictionaryBob("VIII","اِعْتَقَدَ","يَعْتَقِدُ","e’tiqod qilmoq; qattiqlashmoq"),
      dictionaryBob("VI","تَعَاقَدَ","يَتَعَاقَدُ","shartnoma tuzmoq"),
      dictionaryBob("V","تَعَقَّدَ","يَتَعَقَّدُ","chigallashmoq; quyulmoq")
    ],
    'عول':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَالَ", "يَعُولُ", "og‘ib ketmoq, adolatdan chetlamoq", bobMeanings.I],
      dictionaryBob("IV","أَعَالَ","يُعِيلُ","oilasi ko‘payib qolmoq"),
      dictionaryBob("II","عَوَّلَ","يُعَوِّلُ","suyanmoq, ishonmoq; ovoz chiqarib yig‘lamoq")
    ],
    'غسل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَسَلَ", "يَغْسِلُ", "yuvmoq", bobMeanings.I],
      dictionaryBob("II","غَسَّلَ","يُغَسِّلُ","yaxshilab yuvmoq; mayitni g‘usl qildirmoq"),
      dictionaryBob("VIII","اِغْتَسَلَ","يَغْتَسِلُ","g‘usl qilmoq, cho‘milmoq"),
      dictionaryBob("VII","اِنْغَسَلَ","يَنْغَسِلُ","yuvilmoq")
    ],
    'غضب':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَضِبَ", "يَغْضَبُ", "g‘azablanmoq", bobMeanings.I],
      dictionaryBob("IV","أَغْضَبَ","يُغْضِبُ","g‘azablantirmoq"),
      dictionaryBob("III","غَاضَبَ","يُغَاضِبُ","bir-birini g‘azablantirmoq; arazlab ketmoq"),
      dictionaryBob("V","تَغَضَّبَ","يَتَغَضَّبُ","g‘azablanmoq")
    ],
    'غفل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَفَلَ", "يَغْفُلُ", "g‘ofil qolmoq, e’tiborsiz bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَغْفَلَ","يُغْفِلُ","e’tiborsiz qoldirmoq"),
      dictionaryBob("III","غَافَلَ","يُغَافِلُ","g‘aflatda qolishini poylamoq"),
      dictionaryBob("II","غَفَّلَ","يُغَفِّلُ","g‘ofil qilmoq"),
      dictionaryBob("VI","تَغَافَلَ","يَتَغَافَلُ","o‘zini bilmaganga solmoq"),
      dictionaryBob("V","تَغَفَّلَ","يَتَغَفَّلُ","g‘aflatidan foydalanmoq"),
      dictionaryBob("X","اِسْتَغْفَلَ","يَسْتَغْفِلُ","g‘aflatidan foydalanmoq; g‘ofil sanamoq")
    ],
    'غلو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَلَا", "يَغْلُو", "(narx) oshmoq; haddan oshmoq", bobMeanings.I],
      dictionaryBob("IV","أَغْلَى","يُغْلِي","(tok) barglari qalinlashib ketmoq"),
      dictionaryBob("III","غَالَى","يُغَالِي","mubolag‘a qilmoq, haddan oshirmoq"),
      dictionaryBob("II","غَلَّى","يُغَلِّي","narxini oshirmoq"),
      dictionaryBob("VIII","اِغْتَلَى","يَغْتَلِي","ko‘paymoq, ortmoq"),
      dictionaryBob("VI","تَغَالَى","يَتَغَالَى","mubolag‘a qilmoq; qimmatga sotmoq"),
      dictionaryBob("X","اِسْتَغْلَى","يَسْتَغْلِي","qimmat deb topmoq")
    ],
    'غير':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَارَ", "يَغِيرُ", "foyda yetkazmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَارَ", "يَغَارُ", "rashk qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَغَارَ","يُغِيرُ","rashkini keltirmoq"),
      dictionaryBob("III","غَايَرَ","يُغَايِرُ","ayirboshlamoq"),
      dictionaryBob("II","غَيَّرَ","يُغَيِّرُ","o‘zgartirmoq; tuya yukini tushirib tuzatmoq"),
      dictionaryBob("VIII","اِغْتَارَ","يَغْتَارُ","foydalanmoq; oziq-ovqat keltirmoq"),
      dictionaryBob("VI","تَغَايَرَ","يَتَغَايَرُ","bir-biridan farq qilmoq"),
      dictionaryBob("V","تَغَيَّرَ","يَتَغَيَّرُ","o‘zgarmoq")
    ],
    'فتن':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَتَنَ", "يَفْتِنُ", "sinamoq; fitnaga solmoq; metallni eritib sinamoq", bobMeanings.I],
      dictionaryBob("IV","أَفْتَنَ","يُفْتِنُ","fitnaga solmoq"),
      dictionaryBob("II","فَتَّنَ","يُفَتِّنُ","qattiq fitnaga solmoq"),
      dictionaryBob("VIII","اِفْتَتَنَ","يَفْتَتِنُ","maftun bo‘lmoq; fitnaga tushmoq"),
      dictionaryBob("VI","تَفَاتَنَ","يَتَفَاتَنُ","fitnaga tushib urushmoq")
    ],
    'فتي':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَتَى", "يَفْتُو", "yigitlik (mardlik)da g‘olib kelmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَتِيَ", "يَفْتَى", "yigit bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "فَتُوَ", "يَفْتُو", "yigit bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَفْتَى","يُفْتِي","fatvo bermoq"),
      dictionaryBob("III","فَاتَى","يُفَاتِي","yigitlikda bellashmoq; hakamga bormoq"),
      dictionaryBob("II","فُتِّيَ","يُفَتَّى","(qiz) bo‘yiga yetgan deb hisoblanmoq"),
      dictionaryBob("VI","تَفَاتَى","يَتَفَاتَى","yigitlik yo‘lini tutmoq; muftiyga hukm so‘rab bormoq"),
      dictionaryBob("V","تَفَتَّى","يَتَفَتَّى","yigit bo‘lmoq"),
      dictionaryBob("X","اِسْتَفْتَى","يَسْتَفْتِي","fatvo so‘ramoq")
    ],
    'فضو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَضَا", "يَفْضُو", "keng, bo‘sh bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَفْضَى","يُفْضِي","yetib bormoq; ochiq joyga chiqmoq")
    ],
    'فقه':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَقِهَ", "يَفْقَهُ", "yaxshi tushunmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "فَقُهَ", "يَفْقُهُ", "faqih bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَفْقَهَ","يُفْقِهُ","tushuntirmoq"),
      dictionaryBob("III","فَاقَهَ","يُفَاقِهُ","fiqh ilmida bellashmoq"),
      dictionaryBob("II","فَقَّهَ","يُفَقِّهُ","faqih qilmoq; o‘rgatmoq"),
      dictionaryBob("V","تَفَقَّهَ","يَتَفَقَّهُ","chuqur tushunib o‘rganmoq")
    ],
    'قسط':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَسَطَ", "يَقْسِطُ", "adolat qilmoq; (aksincha) zulm qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَسِطَ", "يَقْسَطُ", "(oriqlikdan suyaklar) qurib qotmoq", bobMeanings.I],
      dictionaryBob("IV","أَقْسَطَ","يُقْسِطُ","adolat qilmoq"),
      dictionaryBob("II","قَسَّطَ","يُقَسِّطُ","bo‘laklarga taqsimlamoq"),
      dictionaryBob("VIII","اِقْتَسَطَ","يَقْتَسِطُ","o‘zaro bo‘lishib olmoq"),
      dictionaryBob("V","تَقَسَّطَ","يَتَقَسَّطُ","teng bo‘lishib olmoq")
    ],
    'قصر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَصَرَ", "يَقْصُرُ", "kamaymoq; ojiz qolmoq; qisqartirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَصِرَ", "يَقْصَرُ", "bo‘yni og‘rib qiyshaymoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "قَصُرَ", "يَقْصُرُ", "qisqa bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَقْصَرَ","يُقْصِرُ","qodir bo‘la turib tiyilmoq; qisqartirmoq"),
      dictionaryBob("II","قَصَّرَ","يُقَصِّرُ","kamchilikka yo‘l qo‘ymoq, sustkashlik qilmoq"),
      dictionaryBob("VIII","اِقْتَصَرَ","يَقْتَصِرُ","cheklanmoq, kifoyalanmoq"),
      dictionaryBob("VI","تَقَاصَرَ","يَتَقَاصَرُ","o‘zini past tutmoq; qisqarmoq"),
      dictionaryBob("X","اِسْتَقْصَرَ","يَسْتَقْصِرُ","qisqa yoki sust deb hisoblamoq"),
      ["Mulhaq 8", "تَفَوْعَلَ", "يَتَفَوْعَلُ", "تَقَوْصَرَ", "يَتَقَوْصَرُ", "bir qismi ichiga kirib qisqarmoq", bobMeanings.I]
    ],
    'قصص':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَصَّ", "يَقُصُّ", "qirqmoq; hikoya qilib bermoq; izidan bormoq", bobMeanings.I],
      dictionaryBob("IV","أَقَصَّ","يُقِصُّ","qasos olishga imkon bermoq"),
      dictionaryBob("III","قَاصَّ","يُقَاصُّ","hisob-kitobda qarzni qarzga o‘tkazmoq"),
      dictionaryBob("II","قَصَّصَ","يُقَصِّصُ","(soch, tirnoqni) qirqmoq"),
      dictionaryBob("VIII","اِقْتَصَّ","يَقْتَصُّ","qasos olmoq; izidan bormoq"),
      dictionaryBob("VI","تَقَاصَّ","يَتَقَاصُّ","o‘zaro hisoblashib olmoq"),
      dictionaryBob("V","تَقَصَّصَ","يَتَقَصَّصُ","izini sinchiklab kuzatmoq"),
      dictionaryBob("X","اِسْتَقَصَّ","يَسْتَقِصُّ","qasos olishga imkon so‘ramoq")
    ],
    'قلل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَلَّ", "يَقِلُّ", "oz bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَقَلَّ","يُقِلُّ","kambag‘allashmoq; oz qilmoq"),
      dictionaryBob("III","قَالَّ","يُقَالُّ","kam-kam bermoq"),
      dictionaryBob("II","قَلَّلَ","يُقَلِّلُ","kamaytirmoq"),
      dictionaryBob("V","تَقَلَّلَ","يَتَقَلَّلُ","oz deb bilmoq"),
      dictionaryBob("X","اِسْتَقَلَّ","يَسْتَقِلُّ","ko‘tarilmoq; mustaqil bo‘lmoq")
    ],
    'كثر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَثَرَ", "يَكْثُرُ", "ko‘plikda g‘olib kelmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "كَثُرَ", "يَكْثُرُ", "ko‘p bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَكْثَرَ","يُكْثِرُ","ko‘paytirmoq, ko‘p qilmoq"),
      dictionaryBob("III","كَاثَرَ","يُكَاثِرُ","ko‘plikda bellashmoq"),
      dictionaryBob("II","كَثَّرَ","يُكَثِّرُ","ko‘paytirmoq"),
      dictionaryBob("VI","تَكَاثَرَ","يَتَكَاثَرُ","ko‘paymoq; ko‘plik bilan faxrlanishmoq"),
      dictionaryBob("V","تَكَثَّرَ","يَتَكَثَّرُ","o‘zganing narsasi bilan maqtanmoq"),
      dictionaryBob("X","اِسْتَكْثَرَ","يَسْتَكْثِرُ","ko‘p deb bilmoq; ko‘paytirmoq"),
      ["Mulhaq 8", "تَفَوْعَلَ", "يَتَفَوْعَلُ", "تَكَوْثَرَ", "يَتَكَوْثَرُ", "nihoyatda ko‘paymoq", bobMeanings.I]
    ],
    'كفف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَفَّ", "يَكُفُّ", "tiyilmoq, to‘xtamoq", bobMeanings.I],
      dictionaryBob("II","كَفَّفَ","يُكَفِّفُ","kiyim chetiga mag‘iz tikmoq"),
      dictionaryBob("VII","اِنْكَفَّ","يَنْكَفُّ","tiyilmoq"),
      dictionaryBob("VI","تَكَافَّ","يَتَكَافُّ","bir-biridan qo‘l tortmoq"),
      dictionaryBob("V","تَكَفَّفَ","يَتَكَفَّفُ","tilanib kaft ochmoq"),
      dictionaryBob("X","اِسْتَكَفَّ","يَسْتَكِفُّ","aylana bo‘lib to‘planmoq")
    ],
    'لمس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَمَسَ", "يَلْمُسُ", "ushlamoq, qo‘l tekizmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "لَمَسَ", "يَلْمِسُ", "ushlamoq, qo‘l tekizmoq", bobMeanings.I],
      dictionaryBob("III","لَامَسَ","يُلَامِسُ","tegmoq, qo‘l tekizmoq"),
      dictionaryBob("VIII","اِلْتَمَسَ","يَلْتَمِسُ","izlamoq, so‘ramoq"),
      dictionaryBob("V","تَلَمَّسَ","يَتَلَمَّسُ","qayta-qayta paypaslab izlamoq"),
      dictionaryBob("VI","تَلَامَسَ","يَتَلَامَسُ","bir-biriga tegmoq")
    ],
    'مسح':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "مَسَحَ", "يَمْسَحُ", "artmoq, silamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَسِحَ", "يَمْسَحُ", "tizzasining ichi shilinib yallig‘lanmoq", bobMeanings.I],
      dictionaryBob("III","مَاسَحَ","يُمَاسِحُ","yuzaki xushomad qilmoq"),
      dictionaryBob("II","مَسَّحَ","يُمَسِّحُ","yaxshilab artmoq"),
      dictionaryBob("VIII","اِمْتَسَحَ","يَمْتَسِحُ","qilichni qinidan sug‘urmoq"),
      dictionaryBob("VII","اِنْمَسَحَ","يَنْمَسِحُ","artilib ketmoq"),
      dictionaryBob("VI","تَمَاسَحَ","يَتَمَاسَحُ","qo‘l berishib kelishmoq"),
      dictionaryBob("V","تَمَسَّحَ","يَتَمَسَّحُ","tahorat qilmoq; suv bilan yuvinmoq")
    ],
    'ملك':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "مَلَكَ", "يَمْلِكُ", "egalik qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَمْلَكَ","يُمْلِكُ","hukmdor qilmoq; egalik qildirmoq"),
      dictionaryBob("II","مَلَّكَ","يُمَلِّكُ","egalik qildirmoq"),
      dictionaryBob("VIII","اِمْتَلَكَ","يَمْتَلِكُ","egallamoq, o‘ziga mulk qilmoq"),
      dictionaryBob("VI","تَمَالَكَ","يَتَمَالَكُ","o‘zini tutmoq"),
      dictionaryBob("V","تَمَلَّكَ","يَتَمَلَّكُ","egallab olmoq")
    ],
    'ميل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "مَالَ", "يَمِيلُ", "og‘moq, moyil bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَالَ", "يَمَالُ", "tug‘ma qiyshiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَمَالَ","يُمِيلُ","egmoq, og‘dirmoq; imola qilib o‘qimoq"),
      dictionaryBob("II","مَيَّلَ","يُمَيِّلُ","ikkilanmoq; egmoq"),
      dictionaryBob("VI","تَمَايَلَ","يَتَمَايَلُ","chayqalmoq, tebranib yurmoq"),
      dictionaryBob("V","تَمَيَّلَ","يَتَمَيَّلُ","tebranib yurmoq"),
      dictionaryBob("X","اِسْتَمَالَ","يَسْتَمِيلُ","moyil bo‘lmoq; ko‘nglini og‘dirmoq")
    ],
    'نبط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَبَطَ", "يَنْبُطُ", "yashirin joydan chiqmoq, ko‘rinmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَبَطَ", "يَنْبِطُ", "yashirin joydan chiqmoq, ko‘rinmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْبَطَ","يُنْبِطُ","qazib suvga yetmoq; chiqarib olmoq"),
      dictionaryBob("II","نَبَّطَ","يُنَبِّطُ","chiqarishga zo‘r bermoq"),
      dictionaryBob("VIII","اِنْتَبَطَ","يَنْتَبِطُ","so‘zni chiqarib olmoq"),
      dictionaryBob("V","تَنَبَّطَ","يَتَنَبَّطُ","nabatlarga o‘xshashga urinmoq"),
      dictionaryBob("X","اِسْتَنْبَطَ","يَسْتَنْبِطُ","ijtihod bilan chiqarib olmoq, istinbot qilmoq")
    ],
    'نضج':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَضِجَ", "يَنْضَجُ", "pishmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْضَجَ","يُنْضِجُ","pishirmoq"),
      dictionaryBob("II","نَضَّجَ","يُنَضِّجُ","pishirib yetiltirmoq"),
      dictionaryBob("X","اِسْتَنْضَجَ","يَسْتَنْضِجُ","ovqat pishirmoq")
    ],
    'نفر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَفَرَ", "يَنْفُرُ", "yurtidan chiqmoq; safarbar bo‘lmoq; hurkmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَفَرَ", "يَنْفِرُ", "yurtidan chiqmoq; safarbar bo‘lmoq; hurkmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْفَرَ","يُنْفِرُ","hurkitmoq"),
      dictionaryBob("III","نَافَرَ","يُنَافِرُ","xusumatlashmoq; faxrlashmoq"),
      dictionaryBob("II","نَفَّرَ","يُنَفِّرُ","hurkitmoq, bezdirmoq"),
      dictionaryBob("VI","تَنَافَرَ","يَتَنَافَرُ","xusumatlashmoq; (fikrlar) kelishmaslik"),
      dictionaryBob("X","اِسْتَنْفَرَ","يَسْتَنْفِرُ","(hayvon) hurkib qochmoq")
    ],
    'نكف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَكَفَ", "يَنْكُفُ", "or qilib bosh tortmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَكِفَ", "يَنْكَفُ", "quloq orti bezi kasalligiga uchramoq", bobMeanings.I],
      dictionaryBob("IV","أَنْكَفَ","يُنْكِفُ","or qilinadigan narsadan pok tutmoq"),
      dictionaryBob("III","نَاكَفَ","يُنَاكِفُ","qo‘pollik bilan gap talashmoq"),
      dictionaryBob("II","نَكَّفَ","يُنَكِّفُ","quloq oldi bezi yallig‘lanishiga uchramoq"),
      dictionaryBob("VIII","اِنْتَكَفَ","يَنْتَكِفُ","bir joydan ikkinchisiga o‘tmoq; og‘moq"),
      dictionaryBob("VI","تَنَاكَفَ","يَتَنَاكَفُ","gap talashmoq"),
      dictionaryBob("X","اِسْتَنْكَفَ","يَسْتَنْكِفُ","or qilib bosh tortmoq")
    ],
    'ورث':[
      ["I · 6-bob", "فَعِلَ", "يَفْعِلُ", "وَرِثَ", "يَرِثُ", "meros olmoq", bobMeanings.I],
      dictionaryBob("IV","أَوْرَثَ","يُورِثُ","meros qoldirmoq"),
      dictionaryBob("II","وَرَّثَ","يُوَرِّثُ","merosxo‘rlar qatoriga qo‘shmoq"),
      dictionaryBob("VI","تَوَارَثَ","يَتَوَارَثُ","bir-biridan meros qilib olmoq")
    ],
    'وفق':[
      ["I · 6-bob", "فَعِلَ", "يَفْعِلُ", "وَفِقَ", "يَفِقُ", "to‘g‘ri, muvofiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَوْفَقَ","يُوفِقُ","(tuyalar) saf tortib turmoq"),
      dictionaryBob("III","وَافَقَ","يُوَافِقُ","muvofiqlashtirmoq; mos kelmoq"),
      dictionaryBob("II","وَفَّقَ","يُوَفِّقُ","orasini murosaga keltirmoq"),
      dictionaryBob("VIII","اِتَّفَقَ","يَتَّفِقُ","kelishmoq, ittifoq qilmoq"),
      dictionaryBob("VI","تَوَافَقَ","يَتَوَافَقُ","kelishmoq"),
      dictionaryBob("V","تَوَفَّقَ","يَتَوَفَّقُ","tavfiqqa erishmoq"),
      dictionaryBob("X","اِسْتَوْفَقَ","يَسْتَوْفِقُ","Allohdan tavfiq so‘ramoq")
    ],
    'وقع':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "وَقَعَ", "يَقَعُ", "tushmoq, yiqilmoq; sodir bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "وَقِعَ", "يَوْقَعُ", "yalang oyoq yurib tovoni og‘rimoq", bobMeanings.I],
      dictionaryBob("IV","أَوْقَعَ","يُوقِعُ","kuyni ohangga solmoq; tushirmoq"),
      dictionaryBob("III","وَاقَعَ","يُوَاقِعُ","urushmoq, yaqinlashmoq"),
      dictionaryBob("II","وَقَّعَ","يُوَقِّعُ","yo‘lovchilar tun oxirida qo‘nmoq; imzo qo‘ymoq"),
      dictionaryBob("VI","تَوَاقَعَ","يَتَوَاقَعُ","bir-biriga hujum qilmoq"),
      dictionaryBob("V","تَوَقَّعَ","يَتَوَقَّعُ","kutmoq (sodir bo‘lishini)"),
      dictionaryBob("X","اِسْتَوْقَعَ","يَسْتَوْقِعُ","(qilich) charxlashga muhtoj bo‘lmoq; kutmoq"),
      ["Mulhaq 11", "تَمَفْعَلَ", "يَتَمَفْعَلُ", "تَمَوْقَعَ", "يَتَمَوْقَعُ", "o‘rin egallamoq", bobMeanings.I]
    ],
    'بطا':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَطُؤَ", "يَبْطُؤُ", "sekin bo‘lmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=1614#aa3703"]),
      dictionaryBob("II","بَطَّأَ","يُبَطِّئُ","kechiktirmoq").concat(["https://arabiclexicon.hawramani.com/?p=1614#aa3703"]),
      dictionaryBob("IV","أَبْطَأَ","يُبْطِئُ","kechikmoq").concat(["https://arabiclexicon.hawramani.com/?p=1614#aa3703"]),
      dictionaryBob("VI","تَبَاطَأَ","يَتَبَاطَأُ","imillamoq").concat(["https://arabiclexicon.hawramani.com/?p=1614#aa3703"]),
      dictionaryBob("X","اِسْتَبْطَأَ","يَسْتَبْطِئُ","kechikdi deb bilmoq").concat(["https://arabiclexicon.hawramani.com/?p=1614#679623"])
    ],
    'درك':[
      dictionaryBob("II","دَرَّكَ","يُدَرِّكُ","ketma-ket kelmoq").concat(["https://arabiclexicon.hawramani.com/?p=2388#03441e"]),
      dictionaryBob("III","دَارَكَ","يُدَارِكُ","uzluksiz davom ettirmoq").concat(["https://arabiclexicon.hawramani.com/?p=2388#7f353f"]),
      dictionaryBob("IV","أَدْرَكَ","يُدْرِكُ","yetib olmoq; idrok etmoq").concat(["https://arabiclexicon.hawramani.com/?p=2388#7f353f"]),
      dictionaryBob("VI","تَدَارَكَ","يَتَدَارَكُ","bir-biriga yetib olmoq; o‘rnini to‘ldirmoq").concat(["https://arabiclexicon.hawramani.com/?p=2388#7f353f"]),
      dictionaryBob("X","اِسْتَدْرَكَ","يَسْتَدْرِكُ","o‘tib ketganini tuzatmoq").concat(["https://arabiclexicon.hawramani.com/?p=2388#7f353f"])
    ],
    'هات':[
      dictionaryBob("II","هَيَّتَ","يُهَيِّتُ","baqirib chaqirmoq")
    ],
    'يقن':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "يَقِنَ", "يَيْقَنُ", "aniq bo‘lmoq, sobit bo‘lmoq", bobMeanings.I],
      dictionaryBob("V","تَيَقَّنَ","يَتَيَقَّنُ","aniq bilmoq, ishonch hosil qilmoq"),
      dictionaryBob("X","اِسْتَيْقَنَ","يَسْتَيْقِنُ","aniq ishonmoq")
    ],
    'ولي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَلَى", "يَلِي", "yaqinlashmoq", bobMeanings.I],
      ["I · 6-bob", "فَعِلَ", "يَفْعِلُ", "وَلِيَ", "يَلِي", "yaqin bo‘lmoq; boshqarmoq, hokim bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","وَالَى","يُوَالِي","ketma-ket qilmoq"),
      dictionaryBob("IV","أَوْلَى","يُولِي","vasiyat qilmoq; ishni topshirmoq"),
      dictionaryBob("VI","تَوَالَى","يَتَوَالَى","ketma-ket kelmoq"),
      dictionaryBob("X","اِسْتَوْلَى","يَسْتَوْلِي","egallab olmoq, ustun kelmoq")
    ],
    'وفي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَفَى", "يَفِي", "tugal bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","وَافَى","يُوَافِي","to‘satdan kelmoq; to‘liq bermoq"),
      dictionaryBob("VI","تَوَافَى","يَتَوَافَى","hammasi yig‘ilib kelmoq"),
      dictionaryBob("X","اِسْتَوْفَى","يَسْتَوْفِي","haqini to‘liq olmoq")
    ],
    'وذر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَذَرَ", "يَذِرُ", "(go‘shtni) kesmoq", bobMeanings.I],
      dictionaryBob("II","وَذَّرَ","يُوَذِّرُ","kesmoq, tilmoq")
    ],
    'هود':[
      dictionaryBob("II","هَوَّدَ","يُهَوِّدُ","sekin yurmoq"),
      dictionaryBob("III","هَاوَدَ","يُهَاوِدُ","murosa qilmoq, yon bermoq"),
      dictionaryBob("V","تَهَوَّدَ","يَتَهَوَّدُ","tavba qilib haqqa qaytmoq")
    ],
    'نجو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَجَا", "يَنْجُو", "najot topmoq; tez yurmoq", bobMeanings.I],
      dictionaryBob("III","نَاجَى","يُنَاجِي","sirlashmoq"),
      dictionaryBob("V","تَنَجَّى","يَتَنَجَّى","tepalik joy izlamoq"),
      dictionaryBob("VI","تَنَاجَى","يَتَنَاجَى","o‘zaro sirlashmoq"),
      dictionaryBob("VIII","اِنْتَجَى","يَنْتَجِي","tepalikda o‘tirmoq; sirlashmoq"),
      dictionaryBob("X","اِسْتَنْجَى","يَسْتَنْجِي","tozalanmoq (istinjo qilmoq)")
    ],
    'ليس':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَيِسَ", "يَلْيَسُ", "shijoatli bo‘lmoq; uydan chiqmaslik", bobMeanings.I],
      dictionaryBob("V","تَلَيَّسَ","يَتَلَيَّسُ","qattiqqo‘l bo‘lmoq"),
      dictionaryBob("VI","تَلَايَسَ","يَتَلَايَسُ","chidamli, xushxulq bo‘lmoq")
    ],
    'لفو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "لَفَا", "يَلْفُو", "(go‘shtni suyakdan) shilmoq", bobMeanings.I],
      dictionaryBob("VI","تَلَافَى","يَتَلَافَى","o‘nglamoq, tuzatmoq")
    ],
    'كسو':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "كَسِيَ", "يَكْسَى", "kiyinmoq", bobMeanings.I],
      dictionaryBob("V","تَكَسَّى","يَتَكَسَّى","kiyim kiymoq"),
      dictionaryBob("VIII","اِكْتَسَى","يَكْتَسِي","kiyinmoq; qoplanmoq"),
      dictionaryBob("X","اِسْتَكْسَى","يَسْتَكْسِي","kiyim so‘ramoq")
    ],
    'قفو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَفَا", "يَقْفُو", "gardanidan urmoq; ergashmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَفَى", "يَقْفِي", "ergashmoq", bobMeanings.I],
      dictionaryBob("IV","أَقْفَى","يُقْفِي","sara taom yemoq; hurmat qilmoq"),
      dictionaryBob("V","تَقَفَّى","يَتَقَفَّى","izzat qilmoq; ergashmoq"),
      dictionaryBob("VI","تَقَافَى","يَتَقَافَى","ustiga minmoq; ayblamoq"),
      dictionaryBob("VIII","اِقْتَفَى","يَقْتَفِي","ergashmoq; tanlab olmoq"),
      dictionaryBob("X","اِسْتَقْفَى","يَسْتَقْفِي","talash uchun izidan tushmoq")
    ],
    'فيا':[
      dictionaryBob("II","فَيَّأَ","يُفَيِّئُ","soya solmoq; (shamol) tebratmoq"),
      dictionaryBob("IV","أَفَاءَ","يُفِيءُ","(soya) qaytmoq; o‘lja qilib bermoq"),
      dictionaryBob("V","تَفَيَّأَ","يَتَفَيَّأُ","soyalanmoq; soyasi og‘moq"),
      dictionaryBob("X","اِسْتَفَاءَ","يَسْتَفِيءُ","qaytmoq; o‘lja qilib olmoq")
    ],
    'فدي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَدَى", "يَفْدِي", "fidya berib qutqarmoq", bobMeanings.I],
      dictionaryBob("II","فَدَّى","يُفَدِّي","«senga fido bo‘lay» demoq"),
      dictionaryBob("IV","أَفْدَى","يُفْدِي","gavdasi kattalashmoq; fidya qabul qilmoq"),
      dictionaryBob("VI","تَفَادَى","يَتَفَادَى","bir-biriga fido bo‘lmoq; chetlab o‘tmoq")
    ],
    'عصي':[
      dictionaryBob("III","عَاصَى","يُعَاصِي","itoatsizlik qilmoq"),
      dictionaryBob("V","تَعَصَّى","يَتَعَصَّى","itoat etmaslik qilmoq"),
      dictionaryBob("VIII","اِعْتَصَى","يَعْتَصِي","(danak) qotib qolmoq"),
      dictionaryBob("X","اِسْتَعْصَى","يَسْتَعْصِي","bo‘ysunmay turib olmoq")
    ],
    'عثو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَثَا", "يَعْثُو", "qattiq buzg‘unchilik qilmoq", bobMeanings.I]
    ],
    'طوع':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَاعَ", "يَطُوعُ", "bo‘ysunmoq", bobMeanings.I],
      dictionaryBob("II","طَوَّعَ","يُطَوِّعُ","yumshatmoq, bo‘ysundirmoq"),
      dictionaryBob("III","طَاوَعَ","يُطَاوِعُ","bo‘ysunmoq, itoat etmoq"),
      dictionaryBob("VI","تَطَاوَعَ","يَتَطَاوَعُ","qodir bo‘lguncha urinmoq"),
      dictionaryBob("VII","اِنْطَاعَ","يَنْطَاعُ","bo‘ysunib ko‘nmoq")
    ],
    'ضلل':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ضَلَّ", "يَضَلُّ", "adashmoq", bobMeanings.I],
      dictionaryBob("II","ضَلَّلَ","يُضَلِّلُ","adashtirmoq; adashgan deb aytmoq"),
      dictionaryBob("V","تَضَلَّلَ","يَتَضَلَّلُ","(suv tosh ostidan) oqib ketmoq"),
      dictionaryBob("VI","تَضَالَّ","يَتَضَالُّ","o‘zini adashgandek ko‘rsatmoq"),
      dictionaryBob("X","اِسْتَضَلَّ","يَسْتَضِلُّ","adashishi talab qilinmoq")
    ],
    'شري':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَرِيَ", "يَشْرَى", "(teriga) toshma toshmoq", bobMeanings.I],
      dictionaryBob("III","شَارَى","يُشَارِي","savdolashmoq; qattiq tortishmoq"),
      dictionaryBob("IV","أَشْرَى","يُشْرِي","(daraxt) barglari yerga yoyilmoq; orani buzmoq"),
      dictionaryBob("V","تَشَرَّى","يَتَشَرَّى","tarqalib ketishmoq"),
      dictionaryBob("X","اِسْتَشْرَى","يَسْتَشْرِي","zo‘raymoq, avj olmoq")
    ],
    'سوم':[
      dictionaryBob("VI","تَسَاوَمَ","يَتَسَاوَمُ","narx talashmoq, savdolashmoq"),
      dictionaryBob("II","سَوَّمَ","يُسَوِّمُ","bostirib bormoq; belgi qo‘ymoq"),
      dictionaryBob("III","سَاوَمَ","يُسَاوِمُ","narx talashib savdolashmoq"),
      dictionaryBob("V","تَسَوَّمَ","يَتَسَوَّمُ","o‘ziga belgi qo‘ymoq"),
      dictionaryBob("VIII","اِسْتَامَ","يَسْتَامُ","(chorva) o‘tlamoq; narxni oshirmoq")
    ],
    'زود':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَادَ", "يَزُودُ", "safar ozig‘i tayyorlamoq", bobMeanings.I],
      dictionaryBob("II","زَوَّدَ","يُزَوِّدُ","ta’minlamoq"),
      dictionaryBob("IV","أَزَادَ","يُزِيدُ","ozuqa bermoq")
    ],
    'رود':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَادَ", "يَرُودُ", "(chorva) o‘tlab kezib yurmoq", bobMeanings.I],
      dictionaryBob("III","رَاوَدَ","يُرَاوِدُ","aldab-sinab og‘dirishga urinmoq"),
      dictionaryBob("VIII","اِرْتَادَ","يَرْتَادُ","izlamoq; joy qidirib bormoq"),
      dictionaryBob("X","اِسْتَرَادَ","يَسْتَرِيدُ","kezib yurmoq; bo‘ysunmoq")
    ],
    'ركع':[
      dictionaryBob("II","رَكَّعَ","يُرَكِّعُ","rukuga egdirmoq; majburan bo‘ysundirmoq"),
      dictionaryBob("IV","أَرْكَعَ","يُرْكِعُ","rukuga egdirmoq"),
      dictionaryBob("V","تَرَكَّعَ","يَتَرَكَّعُ","namoz o‘qimoq")
    ],
    'رعي':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "رَعَى", "يَرْعَى", "o‘tlamoq; boqmoq", bobMeanings.I],
      dictionaryBob("II","رَعَّى","يُرَعِّي","«Alloh asrasin» demoq"),
      dictionaryBob("IV","أَرْعَى","يُرْعِي","(yerda) o‘t ko‘paymoq; rahm qilmoq"),
      dictionaryBob("X","اِسْتَرْعَى","يَسْتَرْعِي","asrab turishni so‘ramoq")
    ],
    'جيا':[
      dictionaryBob("II","جَيَّأَ","يُجَيِّئُ","(meshni) yamamoq, tikmoq"),
      dictionaryBob("III","جَايَأَ","يُجَايِئُ","ko‘p kelishda bellashmoq"),
      dictionaryBob("IV","أَجَاءَ","يُجِيءُ","olib kelmoq; majbur qilmoq")
    ],
    'جزي':[
      dictionaryBob("III","جَازَى","يُجَازِي","mukofot yoki jazo bermoq"),
      dictionaryBob("IV","أَجْزَى","يُجْزِي","o‘rniga o‘tib kifoya qilmoq"),
      dictionaryBob("VI","تَجَازَى","يَتَجَازَى","qarzni talab qilib olmoq"),
      dictionaryBob("VIII","اِجْتَزَى","يَجْتَزِي","haq talab qilmoq")
    ],
    'بثث':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَثَّ", "يَبِثُّ", "tarqatmoq, yoymoq", bobMeanings.I],
      dictionaryBob("III","بَاثَّ","يُبَاثُّ","sirini ochmoq"),
      dictionaryBob("IV","أَبَثَّ","يُبِثُّ","dilidagini aytmoq"),
      dictionaryBob("VII","اِنْبَثَّ","يَنْبَثُّ","tarqalib sochilmoq"),
      dictionaryBob("X","اِسْتَبَثَّ","يَسْتَبِثُّ","sirni aytishni so‘ramoq")
    ],
    'اتي':[
      dictionaryBob("II","أَتَّى","يُؤَتِّي","tayyorlamoq, osonlashtirmoq; suvga yo‘l ochmoq"),
      dictionaryBob("V","تَأَتَّى","يَتَأَتَّى","ishga ehtiyotkorlik bilan, yo‘lini topib yondashmoq"),
      dictionaryBob("X","اِسْتَأْتَى","يَسْتَأْتِي","kelishini so‘ramoq")
    ],
    'صلو':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَلِيَ", "يَصْلَى", "(tug‘ishi yaqin hayvonning) sag‘risi bo‘shashmoq", bobMeanings.I],
      dictionaryBob("IV","أَصْلَى","يُصْلِي","isitmoq, qizdirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D9%84%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَصَلَّى","يَتَصَلَّى","isinmoq, issiqlik izlamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D9%84%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"])
    ],
    'غشو':[
      dictionaryBob("II","غَشَّى","يُغَشِّي","qoplamoq, yopib qo‘ymoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D8%B4%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَغْشَى","يُغْشِي","ko‘ziga parda tortmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D8%B4%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَغَشَّى","يَتَغَشَّى","o‘ralib olmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D8%B4%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("X","اِسْتَغْشَى","يَسْتَغْشِي","(kiyimga) burkanmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D8%B4%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"])
    ],
    'سوا':[
      dictionaryBob("II","سَوَّأَ","يُسَوِّئُ","yomonlamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%A7%D8%A1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَسَاءَ","يُسِيءُ","yomonlik qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%A7%D8%A1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِسْتَاءَ","يَسْتَاءُ","ranjimoq, xafa bo‘lmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%A7%D8%A1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"])
    ],
    'زحزح':[
      ["Ruboiy II", "تَفَعْلَلَ", "يَتَفَعْلَلُ", "تَزَحْزَحَ", "يَتَزَحْزَحُ", "siljimoq, joyidan qo‘zg‘almoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B2%D8%AD%D8%B2%D8%AD/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"])
    ],
    'خزي':[
      dictionaryBob("X","اِسْتَخْزَى","يَسْتَخْزِي","xor bo‘lib uyalmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AE%D8%B2%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"])
    ],
    'حسس':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَسَّ", "يَحُسُّ", "qirib tashlamoq, nobud qilmoq (sovuq ekinni)", bobMeanings.I],
      dictionaryBob("IV","أَحَسَّ","يُحِسُّ","sezmoq, payqamoq"),
      dictionaryBob("V","تَحَسَّسَ","يَتَحَسَّسُ","paypaslab izlamoq, sezgan bo‘lmoq"),
      dictionaryBob("VII","اِنْحَسَّ","يَنْحَسُّ","uzilmoq, to‘kilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَسَّ", "يَحِسُّ", "rahmi kelmoq, achinmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AD%D8%B3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"])
    ],
    'الف':[
      dictionaryBob("V","تَأَلَّفَ","يَتَأَلَّفُ","iborat bo‘lmoq, tarkib topmoq").concat(["https://arabiclexicon.hawramani.com/?p=185#11373e"]),
      dictionaryBob("VI","تَآلَفَ","يَتَآلَفُ","bir-biriga o‘rganmoq, ulfatlashmoq").concat(["https://arabiclexicon.hawramani.com/?p=22621#878f9f"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَلِفَ", "يَأْلَفُ", "o‘rganmoq, ko‘nikmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A3%D9%84%D9%81/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"])
    ],
    'اذي':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَذِيَ", "يَأْذَى", "aziyat chekmoq, ozorlanmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A3%D8%B0%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","أَذَّى","يُؤَذِّي","ozor bermoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A3%D8%B0%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَأَذَّى","يَتَأَذَّى","ozor chekmoq, aziyat ko‘rmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A3%D8%B0%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"])
    ],
    'ولج':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَلَجَ", "يَلِجُ", "kirmoq, kirib bormoq", bobMeanings.I],
      dictionaryBob("II","وَلَّجَ","يُوَلِّجُ","ichkariga kiritmoq"),
      dictionaryBob("IV","أَوْلَجَ","يُولِجُ","kiritmoq"),
      dictionaryBob("V","تَوَلَّجَ","يَتَوَلَّجُ","ichkariga kirmoq")
    ],
    'وكل':[
      dictionaryBob("VIII","اِتَّكَلَ","يَتَّكِلُ","suyanmoq, tavakkal qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%88%D9%83%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَكَلَ", "يَكِلُ", "ishonmoq, topshirmoq", bobMeanings.I],
      dictionaryBob("II","وَكَّلَ","يُوَكِّلُ","vakil qilmoq, ishonch bildirmoq"),
      dictionaryBob("III","وَاكَلَ","يُوَاكِلُ","ishonib topshirmoq"),
      dictionaryBob("IV","أَوْكَلَ","يُوكِلُ","ishonib topshirmoq"),
      dictionaryBob("V","تَوَكَّلَ","يَتَوَكَّلُ","tavakkul qilmoq, vakillikni qabul qilmoq"),
      dictionaryBob("VI","تَوَاكَلَ","يَتَوَاكَلُ","bir-biriga suyanmoq, ishni tashlab qo‘ymoq")
    ],
    'همم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَمَّ", "يَهُمُّ", "tashvishga solmoq, bezovta qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَهَمَّ","يُهِمُّ","tashvishga solmoq, qayg‘uga solmoq"),
      dictionaryBob("VII","اِنْهَمَّ","يَنْهَمُّ","keksayib qolmoq; (ter) oqmoq, erimoq"),
      dictionaryBob("VIII","اِهْتَمَّ","يَهْتَمُّ","qayg‘urmoq; g‘amxo‘rlik qilmoq"),
      dictionaryBob("X","اِسْتَهَمَّ","يَسْتَهِمُّ","qavmining ishiga g‘amxo‘rlik qilmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "هَمَّ", "يَهَمُّ", "qariganda ojiz bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","هَمَّمَ","يُهَمِّمُ","tozalamoq, yalab olmoq"),
      dictionaryBob("V","تَهَمَّمَ","يَتَهَمَّمُ","payqamoq, ushlab ko‘rmoq")
    ],
    'نقذ':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَقِذَ", "يَنْقَذُ", "qutulmoq, najot topmoq", bobMeanings.I],
      dictionaryBob("II","نَقَّذَ","يُنَقِّذُ","qutqarmoq"),
      dictionaryBob("IV","أَنْقَذَ","يُنْقِذُ","qutqarmoq"),
      dictionaryBob("V","تَنَقَّذَ","يَتَنَقَّذُ","qutqarmoq"),
      dictionaryBob("X","اِسْتَنْقَذَ","يَسْتَنْقِذُ","qutqarishni talab qilmoq")
    ],
    'ندو':[
      dictionaryBob("II","نَدَّى","يُنَدِّي","ho‘llamoq, namlamoq"),
      dictionaryBob("V","تَنَدَّى","يَتَنَدَّى","namlanmoq; chanqog‘i qonmoq"),
      dictionaryBob("VIII","اِنْتَدَى","يَنْتَدِي","yig‘inga to‘planmoq; saxiyligi ko‘paymoq"),
      dictionaryBob("IV","أَنْدَى","يُنْدِي","saxiylik qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%86%D8%A7%D8%AF%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَنَادَى","يَتَنَادَى","bir-birini chaqirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%86%D8%A7%D8%AF%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَدَا", "يَنْدُو", "majlisda to‘planmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَدِيَ", "يَنْدَى", "nam bo‘lmoq, ho‘l bo‘lmoq", bobMeanings.I]
    ],
    'ميز':[
      dictionaryBob("II","مَيَّزَ","يُمَيِّزُ","ajratmoq, farqlamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%85%D8%A7%D8%B2/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَمَيَّزَ","يَتَمَيَّزُ","ajralib turmoq, o‘ziga xos bo‘lmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%85%D8%A7%D8%B2/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَمَايَزَ","يَتَمَايَزُ","bir-biridan farq qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%85%D8%A7%D8%B2/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَمَازَ","يُمِيزُ","ajratmoq"),
      dictionaryBob("VII","اِنْمَازَ","يَنْمَازُ","ajralmoq"),
      dictionaryBob("VIII","اِمْتَازَ","يَمْتَازُ","ajralib turmoq, ustun bo‘lmoq"),
      dictionaryBob("X","اِسْتَمَازَ","يَسْتَمِيزُ","ajralib chiqmoq")
    ],
    'منن':[
      dictionaryBob("VIII","اِمْتَنَّ","يَمْتَنُّ","in’om qilmoq, minnat qilmoq"),
      dictionaryBob("III","مَانَّ","يُمَانُّ","birovning hojatini chiqarishda ikkilanmoq, cho‘zmoq"),
      dictionaryBob("IV","أَمَنَّ","يُمِنُّ","holdan toydirmoq"),
      dictionaryBob("II","مَنَّنَ","يُمَنِّنُ","minnat qildirmoq")
    ],
    'لين':[
      dictionaryBob("II","لَيَّنَ","يُلَيِّنُ","yumshatmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%84%D8%A7%D9%86/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("III","لَايَنَ","يُلَايِنُ","muloyim bo‘lmoq, yumshoq muomala qilmoq"),
      dictionaryBob("IV","أَلَانَ","يُلِينُ","yumshatmoq"),
      dictionaryBob("X","اِسْتَلَانَ","يَسْتَلِينُ","yumshoq deb topmoq")
    ],
    'لوي':[
      dictionaryBob("III","لَاوَى","يُلَاوِي","«yo‘q» demoq, qarshi chiqmoq"),
      dictionaryBob("VI","تَلَاوَى","يَتَلَاوَى","ustiga to‘planishmoq"),
      dictionaryBob("X","اِسْتَلْوَى","يَسْتَلْوِي","(zamona) olib ketmoq, yo‘q qilmoq"),
      dictionaryBob("II","لَوَّى","يُلَوِّي","burmoq, buramoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%84%D9%88%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَلْوَى","يُلْوِي","egib bukmoq, (boshni) burmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%84%D9%88%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَلَوَّى","يَتَلَوَّى","buralmoq, qiyshaymoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%84%D9%88%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِلْتَوَى","يَلْتَوِي","buralib qolmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%84%D9%88%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "لَوَى", "يَلْوِي", "burmoq, kutmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَوِيَ", "يَلْوَى", "egilmoq, qiyshaymoq", bobMeanings.I]
    ],
    'كين':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَانَ", "يَكِينُ", "bo‘yin egmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%83%D8%A7%D9%86/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَكَانَ","يُكِينُ","xor qilmoq, bo‘ysundirmoq"),
      dictionaryBob("VIII","اِكْتَانَ","يَكْتَانُ","g‘amgin bo‘lmoq"),
      dictionaryBob("X","اِسْتَكَانَ","يَسْتَكِينُ","bo‘ysunmoq, itoat qilmoq")
    ],
    'كفل':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "كَفِلَ", "يَكْفَلُ", "kafil bo‘lmoq, qaramog‘iga olmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%83%D9%81%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَكَفَّلَ","يَتَكَفَّلُ","kafolat bermoq, mas’uliyatni o‘z zimmasiga olmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%83%D9%81%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَفَلَ", "يَكْفُلُ", "ketma-ket ro‘za tutmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "كَفُلَ", "يَكْفُلُ", "kafil bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","كَفَّلَ","يُكَفِّلُ","kafil qilmoq, vasiy qilmoq"),
      dictionaryBob("III","كَافَلَ","يُكَافِلُ","ahd qilmoq, qo‘shni bo‘lmoq"),
      dictionaryBob("IV","أَكْفَلَ","يُكْفِلُ","javobgar qilmoq, kafil qilmoq"),
      dictionaryBob("VI","تَكَافَلَ","يَتَكَافَلُ","bir-biriga kafil bo‘lmoq"),
      dictionaryBob("VIII","اِكْتَفَلَ","يَكْتَفِلُ","bir narsadan o‘tib ketmoq")
    ],
    'قعد':[
      dictionaryBob("VI","تَقَاعَدَ","يَتَقَاعَدُ","nafaqaga chiqmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%82%D8%B9%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَعَدَ", "يَقْعُدُ", "o‘tirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَعِدَ", "يَقْعَدُ", "(tuya) oyog‘i bo‘shashmoq", bobMeanings.I],
      dictionaryBob("II","قَعَّدَ","يُقَعِّدُ","o‘tirg‘izmoq; poydevor qo‘ymoq"),
      dictionaryBob("III","قَاعَدَ","يُقَاعِدُ","yonida o‘tirmoq"),
      dictionaryBob("IV","أَقْعَدَ","يُقْعِدُ","o‘tirg‘izmoq, mehnatdan qutqarmoq"),
      dictionaryBob("V","تَقَعَّدَ","يَتَقَعَّدُ","ishdan chetda qolmoq, ushlab qolmoq"),
      dictionaryBob("VIII","اِقْتَعَدَ","يَقْتَعِدُ","mingan hayvon qilib olmoq")
    ],
    'فوز':[
      dictionaryBob("II","فَوَّزَ","يُفَوِّزُ","cho‘lga kirmoq; halok bo‘lmoq"),
      dictionaryBob("IV","أَفَازَ","يُفِيزُ","nusratga erishtirmoq"),
      dictionaryBob("V","تَفَوَّزَ","يَتَفَوَّزُ","ketmoq")
    ],
    'فوت':[
      dictionaryBob("VI","تَفَاوَتَ","يَتَفَاوَتُ","bir-biridan farq qilmoq, turlicha bo‘lmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%81%D8%A7%D8%AA/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","فَوَّتَ","يُفَوِّتُ","o‘tkazib yubormoq"),
      dictionaryBob("IV","أَفَاتَ","يُفِيتُ","qo‘ldan chiqarmoq, o‘tkazib yubormoq"),
      dictionaryBob("V","تَفَوَّتَ","يَتَفَوَّتُ","farq qilmoq, bir-biridan ajralmoq"),
      dictionaryBob("VIII","اِفْتَاتَ","يَفْتَاتُ","so‘ramasdan ish qilmoq")
    ],
    'فضض':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَضَّ", "يَفُضُّ", "ochmoq, sindirib ochmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%81%D8%B6/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِفْتَضَّ","يَفْتَضُّ","bokiralikni buzmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%81%D8%B6/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","فَضَّضَ","يُفَضِّضُ","kumush bilan bezamoq")
    ],
    'فري':[
      dictionaryBob("IV","أَفْرَى","يُفْرِي","yormoq; qattiq malomat qilmoq"),
      dictionaryBob("V","تَفَرَّى","يَتَفَرَّى","yorilmoq"),
      dictionaryBob("VII","اِنْفَرَى","يَنْفَرِي","yorilmoq, uzilmoq"),
      dictionaryBob("II","فَرَّى","يُفَرِّي","yorib kesmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%81%D8%B1%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَرَى", "يَفْرِي", "yormoq, yirtmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَرِيَ", "يَفْرَى", "hayratga tushmoq", bobMeanings.I]
    ],
    'غلل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَلَّ", "يَغِلُّ", "o‘ch olishga chanqoq bo‘lmoq, adovat saqlamoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=2891#954e1d"]),
      dictionaryBob("VII","اِنْغَلَّ","يَنْغَلُّ","ichiga kirib ketmoq"),
      dictionaryBob("VIII","اِغْتَلَّ","يَغْتَلُّ","xushbo‘ylik surtmoq; ichidan kiymoq"),
      dictionaryBob("X","اِسْتَغَلَّ","يَسْتَغِلُّ","hosil olmoq; nohaq foydalanmoq"),
      dictionaryBob("IV","أَغَلَّ","يُغِلُّ","xiyonat qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَلَّ", "يَغَلُّ", "chanqoq qaytmoq (tuya)", bobMeanings.I],
      dictionaryBob("II","غَلَّلَ","يُغَلِّلُ","ichiga kiyim kiymoq"),
      dictionaryBob("V","تَغَلَّلَ","يَتَغَلَّلُ","yashirincha kirmoq")
    ],
    'غرر':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَرَّ", "يَغَرُّ", "oq bo‘lmoq (ot peshanasi yoki yuz haqida)", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=2748#86a5f3"]),
      dictionaryBob("II","غَرَّرَ","يُغَرِّرُ","xavf ostiga qo‘ymoq"),
      dictionaryBob("III","غَارَّ","يُغَارُّ","(bozor) kasod bo‘lmoq; (tuya suti) kamaymoq"),
      dictionaryBob("VIII","اِغْتَرَّ","يَغْتَرُّ","aldanmoq, g‘ofil qolmoq"),
      dictionaryBob("X","اِسْتَغَرَّ","يَسْتَغِرُّ","aldanmoq; g‘aflatda qo‘lga tushirmoq"),
      dictionaryBob("IV","أَغَرَّ","يُغِرُّ","aldanishga olib kelmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَغَرَّرَ","يَتَغَرَّرُ","peshonasi oq bo‘lmoq (ot)")
    ],
    'غدو':[
      dictionaryBob("III","غَادَى","يُغَادِي","ertalab oldiga bormoq"),
      dictionaryBob("VIII","اِغْتَدَى","يَغْتَدِي","ertalab oldiga bormoq"),
      dictionaryBob("II","غَدَّى","يُغَدِّي","nonushta bermoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D8%AF%D8%A7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَغَدَّى","يَتَغَدَّى","nonushta qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D8%AF%D8%A7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَدَا", "يَغْدُو", "ertalab ketmoq; yo‘lga chiqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَدِيَ", "يَغْدَى", "tushlik qilmoq", bobMeanings.I]
    ],
    'عوذ':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَاذَ", "يَعُوذُ", "panoh so‘ramoq, najot izlamoq", bobMeanings.I],
      dictionaryBob("II","عَوَّذَ","يُعَوِّذُ","himoya qilmoq (afsun bilan)"),
      dictionaryBob("IV","أَعَاذَ","يُعِيذُ","panoh bermoq, himoya qilmoq"),
      dictionaryBob("V","تَعَوَّذَ","يَتَعَوَّذُ","panoh so‘ramoq"),
      dictionaryBob("VI","تَعَاوَذَ","يَتَعَاوَذُ","jangda bir-biridan panoh olmoq"),
      dictionaryBob("X","اِسْتَعَاذَ","يَسْتَعِيذُ","panoh so‘ramoq")
    ],
    'علو':[
      dictionaryBob("IV","أَعْلَى","يُعْلِي","ko‘tarmoq, yuqori qilmoq").concat(["https://arabiclexicon.hawramani.com/?p=887#48b3f8"]),
      dictionaryBob("II","عَلَّى","يُعَلِّي","ko‘tarmoq (bino haqida)"),
      dictionaryBob("III","عَالَى","يُعَالِي","yuqori ko‘tarmoq"),
      dictionaryBob("V","تَعَلَّى","يَتَعَلَّى","ko‘tarilmoq; o‘zini yuqori tutmoq"),
      dictionaryBob("VIII","اِعْتَلَى","يَعْتَلِي","ko‘tarilmoq, ustiga chiqmoq"),
      dictionaryBob("X","اِسْتَعْلَى","يَسْتَعْلِي","ko‘tarilmoq; ustun kelmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَلَا", "يَعْلُو", "boqmoq, ta’minlamoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B9%D9%84%D8%A7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَلِيَ", "يَعْلَى", "yuksalmoq (sharafda)", bobMeanings.I]
    ],
    'عضض':[
      dictionaryBob("IV","أَعَضَّ","يُعِضُّ","tishlatmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَضَّ", "يَعُضُّ", "tishlamoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B9%D8%B6/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","عَضَّضَ","يُعَضِّضُ","qattiq tishlamoq")
    ],
    'عصم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَصَمَ", "يَعْصِمُ", "panoh topmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَصِمَ", "يَعْصَمُ", "(hayvon) oyoqlari oq bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَعْصَمَ","يُعْصِمُ","mahkam ushlamoq"),
      dictionaryBob("VIII","اِعْتَصَمَ","يَعْتَصِمُ","mahkam yopishmoq, panoh izlamoq"),
      dictionaryBob("X","اِسْتَعْصَمَ","يَسْتَعْصِمُ","himoya so‘ramoq")
    ],
    'عزز':[
      dictionaryBob("III","عَازَّ","يُعَازُّ","kim g‘olibligida kurashmoq"),
      dictionaryBob("VIII","اِعْتَزَّ","يَعْتَزُّ","bir narsa bilan faxrlanmoq"),
      dictionaryBob("X","اِسْتَعَزَّ","يَسْتَعِزُّ","(qum) qotmoq; g‘olib kelmoq, (kasallik) zo‘raymoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَزَّ", "يَعِزُّ", "kuchli bo‘lmoq, ustun kelmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B9%D8%B2/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَزَّ", "يَعُزُّ", "g‘olib kelmoq, yengmoq", bobMeanings.I],
      dictionaryBob("II","عَزَّزَ","يُعَزِّزُ","kuchaytirmoq, qo‘llab-quvvatlamoq"),
      dictionaryBob("V","تَعَزَّزَ","يَتَعَزَّزُ","aziz bo‘lmoq, kuchaymoq")
    ],
    'صرر':[
      dictionaryBob("III","صَارَّ","يُصَارُّ","bir ishga majburlamoq"),
      dictionaryBob("VIII","اِصْطَرَّ","يَصْطَرُّ","(tuyoq) qotmoq; baqirib shikoyat qilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "صَرَّ", "يَصِرُّ", "bog‘lamoq, tugmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَرَّ", "يَصُرُّ", "bog‘lamoq (tuya elini)", bobMeanings.I],
      dictionaryBob("II","صَرَّرَ","يُصَرِّرُ","tuyaning elinini qattiq bog‘lamoq")
    ],
    'صدد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "صَدَّ", "يَصِدُّ", "baland ovoz bilan kulmoq, mazax qilmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَصَدَّ","يُصِدُّ","to‘smoq, qaytarmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","صَدَّدَ","يُصَدِّدُ","(yara) yiringlamoq")
    ],
    'شور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَارَ", "يَشُورُ", "ko‘rinishi chiroyli bo‘lmoq; ko‘rsatib namoyish qilmoq", bobMeanings.I],
      dictionaryBob("VI","تَشَاوَرَ","يَتَشَاوَرُ","o‘zaro maslahatlashmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B4%D8%A7%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","شَوَّرَ","يُشَوِّرُ","ishora qilmoq"),
      dictionaryBob("III","شَاوَرَ","يُشَاوِرُ","maslahatlashmoq"),
      dictionaryBob("IV","أَشَارَ","يُشِيرُ","ishora qilmoq, maslahat bermoq"),
      dictionaryBob("VIII","اِشْتَارَ","يَشْتَارُ","asalni yig‘moq"),
      dictionaryBob("X","اِسْتَشَارَ","يَسْتَشِيرُ","maslahat so‘ramoq")
    ],
    'سير':[
      dictionaryBob("VI","تَسَايَرَ","يَتَسَايَرُ","birga yurishmoq; (g‘azab) tarqalmoq"),
      dictionaryBob("II","سَيَّرَ","يُسَيِّرُ","yurgizmoq, boshqarmoq"),
      dictionaryBob("III","سَايَرَ","يُسَايِرُ","birga yurmoq, hamroh bo‘lmoq"),
      dictionaryBob("IV","أَسَارَ","يُسِيرُ","yurdirmoq, yo‘lga solmoq"),
      dictionaryBob("V","تَسَيَّرَ","يَتَسَيَّرُ","po‘stlog‘i ko‘chmoq; yo‘lidan yurmoq"),
      dictionaryBob("VIII","اِسْتَارَ","يَسْتَارُ","yo‘lini tutmoq, ergashmoq")
    ],
    'زيغ':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "زَاغَ", "يَزِيغُ", "og‘moq, chetga burilmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B2%D8%A7%D8%BA/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","زَيَّغَ","يُزَيِّغُ","egriltirmoq, to‘g‘rilamoq"),
      dictionaryBob("IV","أَزَاغَ","يُزِيغُ","og‘dirmoq, yo‘ldan ozdirmoq"),
      dictionaryBob("V","تَزَيَّغَ","يَتَزَيَّغُ","bezanmoq (ayol)")
    ],
    'زيد':[
      dictionaryBob("VI","تَزَايَدَ","يَتَزَايَدُ","ortib bormoq; narxni oshirishib savdolashmoq"),
      dictionaryBob("X","اِسْتَزَادَ","يَسْتَزِيدُ","ko‘paytirishni so‘ramoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "زَادَ", "يَزِيدُ", "ko‘paymoq, ziyoda bo‘lmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B2%D8%A7%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","زَيَّدَ","يُزَيِّدُ","ko‘paytirmoq"),
      dictionaryBob("III","زَايَدَ","يُزَايِدُ","narx oshirib sotmoq, bellashmoq"),
      dictionaryBob("V","تَزَيَّدَ","يَتَزَيَّدُ","ko‘paymoq, oshmoq"),
      dictionaryBob("VIII","اِزْدَادَ","يَزْدَادُ","ko‘paymoq")
    ],
    'زلل':[
      dictionaryBob("X","اِسْتَزَلَّ","يَسْتَزِلُّ","toyishga undamoq"),
      dictionaryBob("IV","أَزَلَّ","يُزِلُّ","toyishtirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B2%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "زَلَّ", "يَزِلُّ", "sirpanmoq, xato qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "زَلَّ", "يَزَلُّ", "xato qilmoq, chalg‘imoq", bobMeanings.I],
      dictionaryBob("II","زَلَّلَ","يُزَلِّلُ","ne’mat yetkazmoq")
    ],
    'ذوق':[
      dictionaryBob("II","ذَوَّقَ","يُذَوِّقُ","tatib ko‘rishga undamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B0%D8%A7%D9%82/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَذَوَّقَ","يَتَذَوَّقُ","tatib ko‘rmoq, zavqlanmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B0%D8%A7%D9%82/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَذَاقَ","يُذِيقُ","tattirmoq, totdirmoq"),
      dictionaryBob("VI","تَذَاوَقَ","يَتَذَاوَقُ","bir-biriga totdirmoq, tatib ko‘rmoq"),
      dictionaryBob("X","اِسْتَذَاقَ","يَسْتَذِيقُ","bo‘ysunmoq, itoat qilmoq")
    ],
    'ذلل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "ذَلَّ", "يَذِلُّ", "xor bo‘lmoq, past bo‘lmoq", bobMeanings.I],
      dictionaryBob("X","اِسْتَذَلَّ","يَسْتَذِلُّ","xor sanamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B0%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","ذَلَّلَ","يُذَلِّلُ","bo‘ysundirmoq, yo‘lni tekislamoq"),
      dictionaryBob("V","تَذَلَّلَ","يَتَذَلَّلُ","xor bo‘lmoq, itoat qilmoq")
    ],
    'دوم':[
      dictionaryBob("X","اِسْتَدَامَ","يَسْتَدِيمُ","davom etmoq; kutmoq"),
      dictionaryBob("II","دَوَّمَ","يُدَوِّمُ","aylantirmoq, charxlamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%A7%D9%85/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("III","دَاوَمَ","يُدَاوِمُ","doimiy shug‘ullanmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%A7%D9%85/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَدَامَ","يُدِيمُ","davom ettirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%A7%D9%85/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَدَوَّمَ","يَتَدَوَّمُ","kutmoq")
    ],
    'دول':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَالَ", "يَدُولُ", "aylanib o‘zgarmoq (davron)", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%A7%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","دَوَّلَ","يُدَوِّلُ","xalqarolashtirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%A7%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَدَالَ","يُدِيلُ","g‘alaba navbatini bermoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%A7%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَدَاوَلَ","يَتَدَاوَلُ","navbatma-navbat almashmoq, aylantirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%A7%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("III","دَاوَلَ","يُدَاوِلُ","navbatlashtirmoq, aylantirib turmoq"),
      dictionaryBob("VII","اِنْدَالَ","يَنْدَالُ","bir joydan boshqasiga ko‘chmoq"),
      dictionaryBob("X","اِسْتَدَالَ","يَسْتَدِيلُ","g‘alaba va yordam so‘ramoq")
    ],
    'خصم':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَصَمَ", "يَخْصِمُ", "chegirib qolmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AE%D8%B5%D9%85/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَخَاصَمَ","يَتَخَاصَمُ","bir-biri bilan da’volashmoq, nizolashmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AE%D8%B5%D9%85/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَصِمَ", "يَخْصَمُ", "munozarada kuchli bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","خَاصَمَ","يُخَاصِمُ","bahslashmoq, nizolashmoq"),
      dictionaryBob("IV","أَخْصَمَ","يُخْصِمُ","dalilini o‘rgatmoq"),
      dictionaryBob("VIII","اِخْتَصَمَ","يَخْتَصِمُ","bir-biri bilan da’volashmoq")
    ],
    'جبي':[
      dictionaryBob("II","جَبَّى","يُجَبِّي","yuztuban sajda qilmoq; qo‘llarni tizzaga qo‘yib ruku qilmoq"),
      dictionaryBob("IV","أَجْبَى","يُجْبِي","ekinni (pishmasidan) sotmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "جَبَى", "يَجْبِي", "yig‘moq (soliq)", bobMeanings.I]
    ],
    'ثوب':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ثَابَ", "يَثُوبُ", "qaytib kelmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AB%D8%A7%D8%A8/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","ثَوَّبَ","يُثَوِّبُ","qaytmoq, azon aytib chaqirmoq"),
      dictionaryBob("III","ثَاوَبَ","يُثَاوِبُ","qayta duch kelmoq, qayta ushlamoq"),
      dictionaryBob("IV","أَثَابَ","يُثِيبُ","qaytarmoq, mukofotlamoq"),
      dictionaryBob("V","تَثَوَّبَ","يَتَثَوَّبُ","ixtiyoriy yaxshilik qilmoq"),
      dictionaryBob("X","اِسْتَثَابَ","يَسْتَثِيبُ","savob so‘ramoq")
    ],
    'بيض':[
      dictionaryBob("II","بَيَّضَ","يُبَيِّضُ","oqlamoq, oqartirmoq"),
      dictionaryBob("IV","أَبَاضَ","يُبِيضُ","oqarmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَاضَ", "يَبِيضُ", "tuxum qo‘ymoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D8%A7%D8%B6/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("III","بَايَضَ","يُبَايِضُ","oqlikda bellashmoq"),
      dictionaryBob("IX","اِبْيَضَّ","يَبْيَضُّ","oqarmoq, yuzi yorishmoq"),
      dictionaryBob("VIII","اِبْتَاضَ","يَبْتَاضُ","dubulg‘a kiymoq")
    ],
    'بوا':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَاءَ", "يَبُوءُ", "qaytmoq, ko‘tarmoq (gunohni)", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D9%88%D8%A3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","بَوَّأَ","يُبَوِّئُ","joylashtirmoq, uylanmoq"),
      dictionaryBob("III","بَاوَأَ","يُبَاوِئُ","qasosda teng bo‘lmoq"),
      dictionaryBob("IV","أَبَاءَ","يُبِيءُ","qaytarmoq, e’tirof ettirmoq"),
      dictionaryBob("V","تَبَوَّأَ","يَتَبَوَّأُ","joylashmoq, manzil qilmoq"),
      dictionaryBob("VI","تَبَاوَأَ","يَتَبَاوَأُ","qasosda bir-biriga teng bo‘lmoq"),
      dictionaryBob("X","اِسْتَبَاءَ","يَسْتَبِيءُ","manzil tutmoq, o‘rniga qaytmoq")
    ],
    'بلو':[
      dictionaryBob("IV","أَبْلَى","يُبْلِي","g‘ayrat ko‘rsatmoq; sinamoq"),
      dictionaryBob("II","بَلَّى","يُبَلِّي","eskirtirmoq; toliqtirmoq"),
      dictionaryBob("III","بَالَى","يُبَالِي","parvo qilmoq, ahamiyat bermoq"),
      dictionaryBob("VIII","اِبْتَلَى","يَبْتَلِي","sinab ko‘rmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَلَا", "يَبْلُو", "siymoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D9%84%D8%A7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَلِيَ", "يَبْلَى", "eskirmoq, yiqilmoq", bobMeanings.I]
    ],
    'بغي':[
      dictionaryBob("IV","أَبْغَى","يُبْغِي","izlashda yordam bermoq"),
      dictionaryBob("V","تَبَغَّى","يَتَبَغَّى","zo‘rlik bilan talab qilmoq"),
      dictionaryBob("VI","تَبَاغَى","يَتَبَاغَى","bir-biriga zulm qilishmoq"),
      dictionaryBob("VII","اِنْبَغَى","يَنْبَغِي","loyiq bo‘lmoq, kerak bo‘lmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D8%BA%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِبْتَغَى","يَبْتَغِي","izlamoq, istamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D8%BA%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَغَى", "يَبْغِي", "haddan oshmoq, zulm qilmoq", bobMeanings.I]
    ],
    'الو':[
      dictionaryBob("II","أَلَّى","يُؤَلِّي","bir ishga qodir bo‘lmoq"),
      dictionaryBob("IV","آلَى","يُؤْلِي","qasam ichmoq"),
      dictionaryBob("V","تَأَلَّى","يَتَأَلَّى","tirishmoq; qasam ichmoq"),
      dictionaryBob("VIII","اِئْتَلَى","يَأْتَلِي","qasam ichmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A3%D9%84%D8%A7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَلَا", "يَأْلُو", "g‘ayrat qilmoq, harakat qilmoq", bobMeanings.I]
    ],
    'وهن':[
      dictionaryBob("II","وَهَّنَ","يُوَهِّنُ","zaiflashtirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%88%D9%87%D9%86/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَهُنَ", "يَوْهُنُ", "zaif bo‘lmoq (kuchsizlanmoq)", bobMeanings.I],
      ["I · 6-bob", "فَعِلَ", "يَفْعِلُ", "وَهِنَ", "يَهِنُ", "zaiflashmoq", bobMeanings.I],
      dictionaryBob("IV","أَوْهَنَ","يُوهِنُ","zaiflashtirmoq; tunda zaiflikka kirmoq"),
      dictionaryBob("V","تَوَهَّنَ","يَتَوَهَّنُ","zaiflashmoq, yonboshlamoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَهَنَ", "يَهِنُ", "zaiflashmoq", bobMeanings.I]
    ],
    'نزع':[
      dictionaryBob("IV","أَنْزَعَ","يُنْزِعُ","tuyalari o‘z yurtini qo‘msamoq (qavm haqida)").concat(["https://arabiclexicon.hawramani.com/?p=4669#4b3ce4"]),
      dictionaryBob("VI","تَنَازَعَ","يَتَنَازَعُ","talashmoq, bahslashmoq"),
      dictionaryBob("II","نَزَّعَ","يُنَزِّعُ","sug‘urib olmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%86%D8%B2%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَزِعَ", "يَنْزَعُ", "(sochi) peshonadan ketmoq", bobMeanings.I],
      dictionaryBob("III","نَازَعَ","يُنَازِعُ","talashmoq, bahslashmoq"),
      dictionaryBob("V","تَنَزَّعَ","يَتَنَزَّعُ","intilmoq, sug‘urmoq"),
      dictionaryBob("VIII","اِنْتَزَعَ","يَنْتَزِعُ","sug‘urib olmoq; to‘xtamoq"),
      dictionaryBob("X","اِسْتَنْزَعَ","يَسْتَنْزِعُ","qaytarishni so‘ramoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَزَعَ", "يَنْزِعُ", "tortib olmoq, sug‘urmoq", bobMeanings.I]
    ],
    'نفخ':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَفِخَ", "يَنْفَخُ", "shishmoq (nafas bilan)", bobMeanings.I],
      dictionaryBob("II","نَفَّخَ","يُنَفِّخُ","qattiq puflamoq"),
      dictionaryBob("VIII","اِنْتَفَخَ","يَنْتَفِخُ","shishmoq, to‘lmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَفَخَ", "يَنْفُخُ", "puflamoq", bobMeanings.I]
    ],
    'وضع':[
      dictionaryBob("VI","تَوَاضَعَ","يَتَوَاضَعُ","kamtarlik qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%88%D8%B6%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِتَّضَعَ","يَتَّضِعُ","kamtar tutmoq, past tutmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%88%D8%B6%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "وَضِعَ", "يَوْضَعُ", "savdoda zarar ko‘rmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَضُعَ", "يَوْضُعُ", "past bo‘lmoq, pastkash bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَضَّعَ","يُوَضِّعُ","pastga tushirmoq"),
      dictionaryBob("III","وَاضَعَ","يُوَاضِعُ","(ish) topshirmoq, kelishmoq"),
      dictionaryBob("IV","أَوْضَعَ","يُوضِعُ","buzmoq; yomonlikka shoshmoq"),
      dictionaryBob("X","اِسْتَوْضَعَ","يَسْتَوْضِعُ","kamaytirishni so‘ramoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "وَضَعَ", "يَضَعُ", "qo‘ymoq, joylamoq", bobMeanings.I]
    ],
    'مكر':[
      dictionaryBob("VI","تَمَاكَرَ","يَتَمَاكَرُ","o‘zaro makr qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%85%D9%83%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَكِرَ", "يَمْكَرُ", "qizarmoq", bobMeanings.I],
      dictionaryBob("II","مَكَّرَ","يُمَكِّرُ","g‘allani uyda yig‘ib qo‘ymoq"),
      dictionaryBob("III","مَاكَرَ","يُمَاكِرُ","hiyla qilmoq, aldamoq"),
      dictionaryBob("VIII","اِمْتَكَرَ","يَمْتَكِرُ","bo‘yamoq (qizil tuproq bilan)"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَكَرَ", "يَمْكُرُ", "hiyla qilmoq, makr qilmoq", bobMeanings.I]
    ],
    'محص':[
      dictionaryBob("IV","أَمْحَصَ","يُمْحِصُ","(quyosh) tutilishdan so‘ng ochilmoq"),
      dictionaryBob("V","تَمَحَّصَ","يَتَمَحَّصُ","(zulmat) tarqalmoq; gunohlardan poklanmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "مَحَصَ", "يَمْحَصُ", "tez yugurmoq", bobMeanings.I]
    ],
    'قنت':[
      dictionaryBob("II","قَنَّتَ","يُقَنِّتُ","juda itoatkor bo‘lmoq"),
      dictionaryBob("IV","أَقْنَتَ","يُقْنِتُ","namozda uzoq turmoq"),
      dictionaryBob("VIII","اِقْتَنَتَ","يَقْتَنِتُ","bo‘ysunmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَنَتَ", "يَقْنُتُ", "itoat qilmoq, bo‘ysunmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "قَنُتَ", "يَقْنُتُ", "oz yemoq", bobMeanings.I]
    ],
    'كبت':[
      dictionaryBob("VII","اِنْكَبَتَ","يَنْكَبِتُ","ichiga yutib, ezilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%83%D8%A8%D8%AA/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِكْتَبَتَ","يَكْتَبِتُ","g‘azabdan to‘lmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَبَتَ", "يَكْبِتُ", "bostirmoq, ichida tutmoq", bobMeanings.I]
    ],
    'فرح':[
      dictionaryBob("II","فَرَّحَ","يُفَرِّحُ","xursand qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%81%D8%B1%D8%AD/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَفْرَحَ","يُفْرِحُ","xursand qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%81%D8%B1%D8%AD/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَرِحَ", "يَفْرَحُ", "xursand bo‘lmoq, shod bo‘lmoq", bobMeanings.I]
    ],
    'صعد':[
      dictionaryBob("II","صَعَّدَ","يُصَعِّدُ","ko‘tarilmoq, yuqoriga chiqmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%B9%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَصَعَّدَ","يَتَصَعَّدُ","qiyinlashmoq, mashaqqat tug‘dirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%B9%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَصْعَدَ","يُصْعِدُ","ko‘tarilmoq, yuqoriga chiqmoq"),
      dictionaryBob("VI","تَصَاعَدَ","يَتَصَاعَدُ","birgalikda ko‘tarilmoq, yuqorilamoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَعِدَ", "يَصْعَدُ", "chiqmoq, ko‘tarilmoq", bobMeanings.I]
    ],
    'صرف':[
      dictionaryBob("V","تَصَرَّفَ","يَتَصَرَّفُ","o‘zini tutmoq, harakat qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%B1%D9%81/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","صَرَّفَ","يُصَرِّفُ","boshqarmoq, o‘zgartirmoq"),
      dictionaryBob("III","صَارَفَ","يُصَارِفُ","o‘zini bir narsadan tiyishga urinmoq"),
      dictionaryBob("IV","أَصْرَفَ","يُصْرِفُ","burmoq, qaytarmoq"),
      dictionaryBob("VII","اِنْصَرَفَ","يَنْصَرِفُ","burilib ketmoq, qaytmoq"),
      dictionaryBob("VIII","اِصْطَرَفَ","يَصْطَرِفُ","rizq izlab yurmoq"),
      dictionaryBob("X","اِسْتَصْرَفَ","يَسْتَصْرِفُ","yomonlikni qaytarishni so‘ramoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "صَرَفَ", "يَصْرِفُ", "burmoq, yo‘nalishini o‘zgartirmoq", bobMeanings.I]
    ],
    'سرع':[
      dictionaryBob("II","سَرَّعَ","يُسَرِّعُ","tezlashtirmoq, shoshiltirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%B1%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَسْرَعَ","يُسْرِعُ","shoshilmoq, tez bormoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%B1%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَسَارَعَ","يَتَسَارَعُ","shoshilmoq, tezlashmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%B1%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَرِعَ", "يَسْرَعُ", "shoshmoq, tez harakat qilmoq", bobMeanings.I],
      dictionaryBob("III","سَارَعَ","يُسَارِعُ","shoshilmoq, boshqadan oldin yetishga intilmoq"),
      dictionaryBob("V","تَسَرَّعَ","يَتَسَرَّعُ","oldinroq shoshilmoq, o‘ylamay shoshilmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "سَرُعَ", "يَسْرُعُ", "tez bo‘lmoq, shoshilmoq", bobMeanings.I]
    ],
    'سود':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَادَ", "يَسُودُ", "xo‘jayin bo‘lmoq, boshliq bo‘lmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%A7%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","سَوَّدَ","يُسَوِّدُ","qoraytirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%A7%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("XI","اِسْوَادَّ","يَسْوَادُّ","juda qorayib ketmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D8%A7%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("III","سَاوَدَ","يُسَاوِدُ","sayyidlikda bellashmoq"),
      dictionaryBob("IV","أَسَادَ","يُسِيدُ","sayyid farzand tug‘moq"),
      dictionaryBob("V","تَسَوَّدَ","يَتَسَوَّدُ","sayyid bo‘lmoq, uylanmoq"),
      dictionaryBob("VIII","اِسْتَادَ","يَسْتَادُ","sayyidlariga qarshi chiqmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَوِدَ", "يَسْوَدُ", "qora bo‘lmoq", bobMeanings.I]
    ],
    'ذخر':[
      dictionaryBob("II","ذَخَّرَ","يُذَخِّرُ","g‘amlab to‘plamoq; ta’minlamoq").concat(["https://arabiclexicon.hawramani.com/?p=8244#073044"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ذَخَرَ", "يَذْخُرُ", "g‘amlab qo‘ymoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B0%D8%AE%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "ذَخَرَ", "يَذْخَرُ", "jamg‘armoq, saqlab qo‘ymoq", bobMeanings.I]
    ],
    'دفع':[
      dictionaryBob("X","اِسْتَدْفَعَ","يَسْتَدْفِعُ","(Allohdan baloni) daf etishni so‘ramoq"),
      dictionaryBob("III","دَافَعَ","يُدَافِعُ","himoya qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D9%81%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَدَافَعَ","يَتَدَافَعُ","bir-birini turtmoq, itarishmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D9%81%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VII","اِنْدَفَعَ","يَنْدَفِعُ","otilib bormoq, shoshilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D9%81%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","دَفَّعَ","يُدَفِّعُ","itarmoq, quvmoq"),
      dictionaryBob("V","تَدَفَّعَ","يَتَدَفَّعُ","(sel) oqib kelmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "دَفَعَ", "يَدْفَعُ", "to‘lamoq, itarmoq", bobMeanings.I]
    ],
    'ربط':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "رَبَطَ", "يَرْبِطُ", "mustahkam turmoq (yurak)", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B1%D8%A8%D8%B7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","رَبَّطَ","يُرَبِّطُ","mahkam bog‘lamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B1%D8%A8%D8%B7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَرَابَطَ","يَتَرَابَطُ","bir-biriga bog‘lanmoq, o‘zaro bog‘liq bo‘lmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B1%D8%A8%D8%B7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِرْتَبَطَ","يَرْتَبِطُ","ilinib qolmoq, bog‘lanmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَبَطَ", "يَرْبُطُ", "bog‘lamoq, mahkam bog‘lamoq", bobMeanings.I]
    ],
    'درس':[
      dictionaryBob("II","دَرَّسَ","يُدَرِّسُ","o‘rgatmoq, dars bermoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%B1%D8%B3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("III","دَارَسَ","يُدَارِسُ","birga o‘qimoq, mutolaa qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%B1%D8%B3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VII","اِنْدَرَسَ","يَنْدَرِسُ","o‘chib ketmoq, izi yo‘qolmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%B1%D8%B3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَدْرَسَ","يُدْرِسُ","kitobni o‘qitmoq, o‘rgatmoq"),
      dictionaryBob("V","تَدَرَّسَ","يَتَدَرَّسُ","eskirgan kiyim kiymoq"),
      dictionaryBob("VI","تَدَارَسَ","يَتَدَارَسُ","birgalikda o‘qib o‘rganmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَرَسَ", "يَدْرُسُ", "o‘chirmoq, izini yo‘qotmoq", bobMeanings.I]
    ],
    'خذل':[
      dictionaryBob("VII","اِنْخَذَلَ","يَنْخَذِلُ","yolg‘iz qolmoq, mag‘lub bo‘lib tashlab qo‘yilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AE%D8%B0%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","خَذَّلَ","يُخَذِّلُ","jangdan va jasoratdan qaytarmoq"),
      dictionaryBob("IV","أَخْذَلَ","يُخْذِلُ","(kiyik) bolasi yonida qolmoq"),
      dictionaryBob("VI","تَخَاذَلَ","يَتَخَاذَلُ","bir-birini tashlab ketmoq, yordamsiz qoldirmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَذَلَ", "يَخْذُلُ", "yordamsiz tashlab ketmoq, xor qilmoq", bobMeanings.I]
    ],
    'بخل':[
      dictionaryBob("IV","أَبْخَلَ","يُبْخِلُ","baxil deb topmoq; baxil qilmoq"),
      dictionaryBob("V","تَبَخَّلَ","يَتَبَخَّلُ","baxillik qilmoq"),
      dictionaryBob("VI","تَبَاخَلَ","يَتَبَاخَلُ","o‘zini baxil ko‘rsatmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D8%AE%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("X","اِسْتَبْخَلَ","يَسْتَبْخِلُ","ziqna deb hisoblamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D8%AE%D9%84/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَخُلَ", "يَبْخُلُ", "baxil bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","بَخَّلَ","يُبَخِّلُ","baxillikda ayblamoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَخِلَ", "يَبْخَلُ", "baxillik qilmoq", bobMeanings.I]
    ],
    'ملو':[
      dictionaryBob("II","مَلَّى","يُمَلِّي","(umrni) uzoq qilib, bahramand etmoq"),
      dictionaryBob("V","تَمَلَّى","يَتَمَلَّى","uzoq bahramand bo‘lmoq"),
      dictionaryBob("X","اِسْتَمْلَى","يَسْتَمْلِي","aytib yozdirishni so‘ramoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A3%D9%85%D9%84%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَلَا", "يَمْلُو", "yugurmoq", bobMeanings.I],
      dictionaryBob("IV","أَمْلَى","يُمْلِي","yozdirmoq, aytib yozdirmoq")
    ],
    'وحي':[
      dictionaryBob("II","وَحَّى","يُوَحِّي","tezlatmoq"),
      dictionaryBob("V","تَوَحَّى","يَتَوَحَّى","shoshmoq, tezlashmoq"),
      dictionaryBob("X","اِسْتَوْحَى","يَسْتَوْحِي","ilhom olmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%88%D8%AD%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَحَى", "يَحِي", "ishora qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَوْحَى","يُوحِي","vahiy qilmoq, ilhom bermoq")
    ],
    'وهب':[
      dictionaryBob("III","وَاهَبَ","يُوَاهِبُ","hadiyada bellashmoq"),
      dictionaryBob("VI","تَوَاهَبَ","يَتَوَاهَبُ","bir-biriga hadya qilmoq"),
      dictionaryBob("X","اِسْتَوْهَبَ","يَسْتَوْهِبُ","hadya so‘ramoq"),
      dictionaryBob("IV","أَوْهَبَ","يُوهِبُ","sovg‘a qilmoq, hadya qilmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "وَهَبَ", "يَهَبُ", "hadya qilmoq, in’om etmoq", bobMeanings.I]
    ],
    'فشل':[
      dictionaryBob("II","فَشَّلَ","يُفَشِّلُ","barbod qilmoq (so‘zlashuv)").concat(["https://arabiclexicon.hawramani.com/?p=7750#220506"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَشَلَ", "يَفْشُلُ", "soqolini to‘zg‘itmoq", bobMeanings.I],
      dictionaryBob("V","تَفَشَّلَ","يَتَفَشَّلُ","(suv) oqmoq; mos juftni izlamoq"),
      dictionaryBob("IV","أَفْشَلَ","يُفْشِلُ","barbod qilmoq, puchga chiqarmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَشِلَ", "يَفْشَلُ", "muvaffaqiyatsizlikka uchramoq", bobMeanings.I]
    ],
    'بهل':[
      dictionaryBob("V","تَبَهَّلَ","يَتَبَهَّلُ","yolvorishmoq, iltijo qilmoq"),
      dictionaryBob("X","اِسْتَبْهَلَ","يَسْتَبْهِلُ","o‘z holiga qo‘ymoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "بَهَلَ", "يَبْهَلُ", "e’tiborsiz qoldirmoq, ozod qo‘ymoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَهِلَ", "يَبْهَلُ", "(ayol) erisiz qolmoq", bobMeanings.I],
      dictionaryBob("III","بَاهَلَ","يُبَاهِلُ","laʼnatlashmoq, mubohala qilmoq"),
      dictionaryBob("VI","تَبَاهَلَ","يَتَبَاهَلُ","bir-birini laʼnatlamoq"),
      dictionaryBob("VIII","اِبْتَهَلَ","يَبْتَهِلُ","Allohga yolvormoq, iltijo qilmoq"),
      dictionaryBob("IV","أَبْهَلَ","يُبْهِلُ","e’tiborsiz qoldirmoq")
    ],
    'طلع':[
      dictionaryBob("II","طَلَّعَ","يُطَلِّعُ","(xurmo) gul chiqarmoq; (o‘lchovni) to‘ldirmoq"),
      dictionaryBob("III","طَالَعَ","يُطَالِعُ","mutolaa qilmoq, o‘qimoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B7%D9%84%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَطَلَّعَ","يَتَطَلَّعُ","tikilmoq, qarab turmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B7%D9%84%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِطَّلَعَ","يَطَّلِعُ","xabardor bo‘lmoq, razm solmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B7%D9%84%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("X","اِسْتَطْلَعَ","يَسْتَطْلِعُ","ko‘zdan kechirib o‘rganmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B7%D9%84%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَطْلَعَ","يُطْلِعُ","xabardor qilmoq, ko‘rsatmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَلَعَ", "يَطْلُعُ", "chiqmoq, ko‘tarilmoq", bobMeanings.I]
    ],
    'غني':[
      dictionaryBob("VI","تَغَانَى","يَتَغَانَى","boyimoq; bir-biridan behojat bo‘lmoq"),
      dictionaryBob("II","غَنَّى","يُغَنِّي","kuylamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D9%86%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَغَنَّى","يَتَغَنَّى","kuylamoq, madh etmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D9%86%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِغْتَنَى","يَغْتَنِي","boyib ketmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D9%86%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("X","اِسْتَغْنَى","يَسْتَغْنِي","behojat bo‘lmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%BA%D9%86%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَنِيَ", "يَغْنَى", "boy bo‘lmoq, behojat bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَغْنَى","يُغْنِي","boyitmoq, behojat qilmoq")
    ],
    'لحق':[
      dictionaryBob("III","لَاحَقَ","يُلَاحِقُ","ta’qib qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%84%D8%AD%D9%82/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَحِقَ", "يَلْحَقُ", "(ot) ozmoq, ingichkalashmoq", bobMeanings.I],
      dictionaryBob("VI","تَلَاحَقَ","يَتَلَاحَقُ","ketma-ket yetib kelmoq"),
      dictionaryBob("VIII","اِلْتَحَقَ","يَلْتَحِقُ","qo‘shilmoq, ergashmoq"),
      dictionaryBob("X","اِسْتَلْحَقَ","يَسْتَلْحِقُ","o‘ziga nasab qilmoq, da’vo qilmoq"),
      dictionaryBob("IV","أَلْحَقَ","يُلْحِقُ","yetkazmoq, qo‘shib qo‘ymoq")
    ],
    'جمع':[
      dictionaryBob("II","جَمَّعَ","يُجَمِّعُ","yig‘ib bermoq, to‘plamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AC%D9%85%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("III","جَامَعَ","يُجَامِعُ","yaqinlik qilmoq, jinsiy aloqa qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AC%D9%85%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَجَمَّعَ","يَتَجَمَّعُ","to‘planmoq, yig‘ilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AC%D9%85%D8%B9/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِجْتَمَعَ","يَجْتَمِعُ","to‘planmoq, birlashmoq"),
      dictionaryBob("X","اِسْتَجْمَعَ","يَسْتَجْمِعُ","to‘plamoq, jamlamoq"),
      dictionaryBob("IV","أَجْمَعَ","يُجْمِعُ","bir fikrga kelmoq, ijmo‘ qilmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَمَعَ", "يَجْمَعُ", "yig‘moq, to‘plamoq", bobMeanings.I]
    ],
    'سمو':[
      dictionaryBob("VI","تَسَامَى","يَتَسَامَى","bir-biri bilan faxrlashib bellashmoq"),
      dictionaryBob("III","سَامَى","يُسَامِي","ulug‘likda bellashmoq"),
      dictionaryBob("V","تَسَمَّى","يَتَسَمَّى","nomlanmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D9%85%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("X","اِسْتَسْمَى","يَسْتَسْمِي","nomini so‘ramoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B3%D9%85%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَمَا", "يَسْمُو", "baland bo‘lmoq, ko‘tarilmoq", bobMeanings.I],
      dictionaryBob("IV","أَسْمَى","يُسْمِي","nom qo‘ymoq, atamoq")
    ],
    'صبح':[
      dictionaryBob("III","صَابَحَ","يُصَابِحُ","ertalab huzuriga bormoq; ertalab hujum qilmoq").concat(["https://arabiclexicon.hawramani.com/?p=8181#0ecd4c"]),
      dictionaryBob("V","تَصَبَّحَ","يَتَصَبَّحُ","ertalab uxlamoq"),
      dictionaryBob("II","صَبَّحَ","يُصَبِّحُ","ertalabki ichimlik bermoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%A8%D8%AD/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَصَابَحَ","يَتَصَابَحُ","chiroyli ko‘rinishga urinmoq"),
      dictionaryBob("VIII","اِصْطَبَحَ","يَصْطَبِحُ","ertalab ichmoq"),
      dictionaryBob("X","اِسْتَصْبَحَ","يَسْتَصْبِحُ","chiroq yoqmoq"),
      dictionaryBob("IV","أَصْبَحَ","يُصْبِحُ","tongga kirmoq, ertalabga chiqmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "صَبَحَ", "يَصْبَحُ", "ertalabki ichimlik bermoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "صَبُحَ", "يَصْبُحُ", "chiroyli bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَبِحَ", "يَصْبَحُ", "qizil tusga kirmoq (sochi haqida)", bobMeanings.I]
    ],
    'حمد':[
      dictionaryBob("II","حَمَّدَ","يُحَمِّدُ","ko‘p maqtamoq, ulug‘lamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AD%D9%85%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَحَامَدَ","يَتَحَامَدُ","bir-birini maqtamoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AD%D9%85%D8%AF/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَحَمَّدَ","يَتَحَمَّدُ","maqtovga o‘zini tutmoq, minnat qilmoq"),
      dictionaryBob("X","اِسْتَحْمَدَ","يَسْتَحْمِدُ","maqtov so‘ramoq, maqtovga sazovor bo‘lmoq"),
      dictionaryBob("IV","أَحْمَدَ","يُحْمِدُ","maqtovga loyiq ekanini ko‘rsatmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَمِدَ", "يَحْمَدُ", "maqtamoq, ma’qullamoq", bobMeanings.I]
    ],
    'نفق':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَفِقَ", "يَنْفَقُ", "tugamoq, sarflanib bitmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=4724#31965a"]),
      dictionaryBob("II","نَفَّقَ","يُنَفِّقُ","sotmoq (savdoga chiqarmoq)"),
      dictionaryBob("IV","أَنْفَقَ","يُنْفِقُ","sarflamoq, infoq qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%86%D9%81%D9%82/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("X","اِسْتَنْفَقَ","يَسْتَنْفِقُ","sarflashni so‘ramoq, sarflamoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَفَقَ", "يَنْفُقُ", "yaxshi sotilmoq (mol haqida)", bobMeanings.I]
    ],
    'ايد':[
    ],
    'هدي':[
    ],
    'هزا':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "هَزَأَ", "يَهْزَأُ", "masxara qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَهْزَأَ","يُهْزِئُ","qattiq sovuqqa kirmoq; (ulov) tez olib yurmoq"),
      dictionaryBob("V","تَهَزَّأَ","يَتَهَزَّأُ","masxara qilmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "هَزِئَ", "يَهْزَأُ", "masxara qilmoq, kulmoq", bobMeanings.I]
    ],
    'نشز':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَشَزَ", "يَنْشِزُ", "ko‘tarilib turmoq", bobMeanings.I],
      dictionaryBob("V","تَنَشَّزَ","يَتَنَشَّزُ","hozirlanib turmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَشَزَ", "يَنْشُزُ", "ko‘tarilmoq; bo‘ysunmay qo‘ymoq", bobMeanings.I]
    ],
    'نعم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَعَمَ", "يَنْعُمُ", "farovon yashamoq, rohatlanmoq", bobMeanings.I]
    ],
    'نسي':[
    ],
    'كنن':[
      dictionaryBob("II","كَنَّنَ","يُكَنِّنُ","yaxshilab yashirmoq"),
      dictionaryBob("VIII","اِكْتَنَّ","يَكْتَنُّ","berkinmoq; yuzini yopmoq"),
      dictionaryBob("X","اِسْتَكَنَّ","يَسْتَكِنُّ","yashirinmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَنَّ", "يَكُنُّ", "yopmoq, yashirmoq", bobMeanings.I]
    ],
    'كود':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَادَ", "يَكُودُ", "saxiylik qilmoq; qaytarmoq", bobMeanings.I],
      dictionaryBob("II","كَوَّدَ","يُكَوِّدُ","to‘plab uyum qilmoq")
    ],
    'ظلل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "ظَلَّ", "يَظِلُّ", "soyasi davom etmoq", bobMeanings.I],
      dictionaryBob("IV","أَظَلَّ","يُظِلُّ","soyasi cho‘zilmoq"),
      dictionaryBob("V","تَظَلَّلَ","يَتَظَلَّلُ","soyada panalanmoq"),
      dictionaryBob("X","اِسْتَظَلَّ","يَسْتَظِلُّ","soyalanmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ظَلَّ", "يَظَلُّ", "davom etmoq, bo‘lib turmoq", bobMeanings.I]
    ],
    'طوف':[
      dictionaryBob("II","طَوَّفَ","يُطَوِّفُ","ko‘p aylanmoq, tavof qilmoq"),
      dictionaryBob("IV","أَطَافَ","يُطِيفُ","atrofida aylanmoq; o‘rab olmoq"),
      dictionaryBob("VIII","اِطَّافَ","يَطَّافُ","aylanmoq"),
      dictionaryBob("X","اِسْتَطَافَ","يَسْتَطِيفُ","aylanmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَافَ", "يَطُوفُ", "aylanib chiqmoq, tavof qilmoq", bobMeanings.I]
    ],
    'طوق':[
      dictionaryBob("IV","أَطَاقَ","يُطِيقُ","uddasidan chiqmoq, bardosh bermoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B7%D8%A7%D9%82/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَطَوَّقَ","يَتَطَوَّقُ","halqadek o‘ralmoq"),
      dictionaryBob("II","طَوَّقَ","يُطَوِّقُ","halqa taqmoq; o‘rab olmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَاقَ", "يَطُوقُ", "qodir bo‘lmoq, kuchi yetmoq", bobMeanings.I]
    ],
    'صوب':[
      dictionaryBob("II","صَوَّبَ","يُصَوِّبُ","to‘g‘rilab mo‘ljalga olmoq"),
      dictionaryBob("V","تَصَوَّبَ","يَتَصَوَّبُ","pastga enmoq"),
      dictionaryBob("VII","اِنْصَابَ","يَنْصَابُ","(suv) quyilmoq"),
      dictionaryBob("X","اِسْتَصَابَ","يَسْتَصِيبُ","to‘g‘ri deb hisoblamoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَابَ", "يَصُوبُ", "nishonga tegmoq, yetmoq", bobMeanings.I]
    ],
    'صفو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَفَا", "يَصْفُو", "tiniq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","صَفَّى","يُصَفِّي","tozalamoq, saflamoq"),
      dictionaryBob("III","صَافَى","يُصَافِي","samimiy do‘st bo‘lmoq"),
      dictionaryBob("IV","أَصْفَى","يُصْفِي","(qazishda) qattiq toshga yetib to‘xtamoq"),
      dictionaryBob("X","اِسْتَصْفَى","يَسْتَصْفِي","saralab olmoq")
    ],
    'سرر':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَرَّ", "يَسَرُّ", "kindigi og‘rimoq", bobMeanings.I],
      dictionaryBob("II","سَرَّرَ","يُسَرِّرُ","(suv) kindikkacha yetmoq"),
      dictionaryBob("V","تَسَرَّرَ","يَتَسَرَّرُ","(kiyim) yirtilmoq"),
      dictionaryBob("VI","تَسَارَّ","يَتَسَارُّ","shivirlashmoq"),
      dictionaryBob("X","اِسْتَسَرَّ","يَسْتَسِرُّ","yashirinmoq"),
      dictionaryBob("III","سَارَّ","يُسَارُّ","pichirlab sir aytmoq")
    ],
    'ريب':[
      dictionaryBob("IV","أَرَابَ","يُرِيبُ","shubhali bo‘lmoq; shubhaga solmoq"),
      dictionaryBob("V","تَرَيَّبَ","يَتَرَيَّبُ","shubhalanmoq"),
      dictionaryBob("X","اِسْتَرَابَ","يَسْتَرِيبُ","shubha qilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "رَابَ", "يَرِيبُ", "shubhaga solmoq", bobMeanings.I]
    ],
    'خطا':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَطِئَ", "يَخْطَأُ", "gunoh qilmoq, xato qilmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=3929#6cc25f"]),
      dictionaryBob("II","خَطَّأَ","يُخَطِّئُ","xatoda ayblamoq").concat(["https://arabiclexicon.hawramani.com/?p=3929#6cc25f"])
    ],
    'خون':[
      dictionaryBob("V","تَخَوَّنَ","يَتَخَوَّنُ","xoin bo‘lmoq; kamaytirmoq"),
      dictionaryBob("II","خَوَّنَ","يُخَوِّنُ","xiyonatda ayblamoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَانَ", "يَخُونُ", "xiyonat qilmoq", bobMeanings.I]
    ],
    'ثور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ثَارَ", "يَثُورُ", "qo‘zg‘almoq, to‘zon ko‘tarilmoq", bobMeanings.I],
      dictionaryBob("III","ثَاوَرَ","يُثَاوِرُ","ustiga tashlanishmoq"),
      dictionaryBob("V","تَثَوَّرَ","يَتَثَوَّرُ","qo‘zg‘almoq"),
      dictionaryBob("VI","تَثَاوَرَ","يَتَثَاوَرُ","bir-biriga tashlanmoq"),
      dictionaryBob("X","اِسْتَثَارَ","يَسْتَثِيرُ","qo‘zg‘atmoq"),
      dictionaryBob("II","ثَوَّرَ","يُثَوِّرُ","qo‘zg‘atmoq, inqilob qilmoq")
    ],
    'ودد':[
      dictionaryBob("III","وَادَّ","يُوَادُّ","do‘stlik-muhabbat almashmoq"),
      dictionaryBob("V","تَوَدَّدَ","يَتَوَدَّدُ","e’tiborini qozonmoq, yoqishga intilmoq"),
      dictionaryBob("VI","تَوَادَّ","يَتَوَادُّ","bir-biriga do‘st bo‘lmoq")
    ],
    'نيل':[
      dictionaryBob("VI","تَنَايَلَ","يَتَنَايَلُ","qo‘lga olmoq"),
      dictionaryBob("IV","أَنَالَ","يُنِيلُ","erishishga imkon bermoq"),
      dictionaryBob("X","اِسْتَنَالَ","يَسْتَنِيلُ","erishishni so‘ramoq")
    ],
    'نبا':[
      dictionaryBob("IV","أَنْبَأَ","يُنْبِئُ","xabar bermoq, ogohlantirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%86%D8%A8%D8%A3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَبَأَ", "يَنْبَأُ", "ko‘tarilmoq, ayon bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","نَبَّأَ","يُنَبِّئُ","xabar bermoq"),
      dictionaryBob("III","نَابَأَ","يُنَابِئُ","bir-biriga xabar bermoq"),
      dictionaryBob("X","اِسْتَنْبَأَ","يَسْتَنْبِئُ","xabarni surishtirmoq"),
      dictionaryBob("V","تَنَبَّأَ","يَتَنَبَّأُ","oldindan aytmoq, bashorat qilmoq")
    ],
    'موت':[
      dictionaryBob("II","مَوَّتَ","يُمَوِّتُ","(chorvada) o‘lim ko‘paymoq; o‘ldirmoq"),
      dictionaryBob("III","مَاوَتَ","يُمَاوِتُ","chidamda bellashmoq"),
      dictionaryBob("X","اِسْتَمَاتَ","يَسْتَمِيتُ","o‘limga rozi bo‘lib intilmoq, jon-jahdi bilan harakat qilmoq"),
      dictionaryBob("VI","تَمَاوَتَ","يَتَمَاوَتُ","o‘lgan kishidek ko‘rinmoq")
    ],
    'مشي':[
      dictionaryBob("III","مَاشَى","يُمَاشِي","birga yurmoq; fikrida yon bosmoq"),
      dictionaryBob("IV","أَمْشَى","يُمْشِي","chorvasi ko‘paymoq; yurgizmoq"),
      dictionaryBob("VIII","اِمْتَشَى","يَمْتَشِي","(qavmning) chorvasi ko‘p bolalamoq"),
      dictionaryBob("II","مَشَّى","يُمَشِّي","yurgizmoq; yurishga o‘rgatmoq"),
      dictionaryBob("VI","تَمَاشَى","يَتَمَاشَى","birga yurmoq; mos kelmoq"),
      dictionaryBob("V","تَمَشَّى","يَتَمَشَّى","mos kelmoq, muvofiq bo‘lmoq")
    ],
    'كون':[
      dictionaryBob("VIII","اِكْتَانَ","يَكْتَانُ","sodir bo‘lmoq; kafil bo‘lmoq"),
      dictionaryBob("X","اِسْتَكَانَ","يَسْتَكِينُ","xor bo‘lmoq, bo‘yin egmoq"),
      dictionaryBob("II","كَوَّنَ","يُكَوِّنُ","yaratmoq, vujudga keltirmoq"),
      dictionaryBob("V","تَكَوَّنَ","يَتَكَوَّنُ","vujudga kelmoq, paydo bo‘lmoq")
    ],
    'مسس':[
      dictionaryBob("IV","أَمَسَّ","يُمِسُّ","(otning) oyoqlarida oz oqlik bo‘lmoq"),
      dictionaryBob("III","مَاسَّ","يُمَاسُّ","tegmoq, tekkizmoq"),
      dictionaryBob("VI","تَمَاسَّ","يَتَمَاسُّ","bir-biriga tegmoq")
    ],
    'لقي':[
      dictionaryBob("IV","أَلْقَى","يُلْقِي","tashlamoq, otib yubormoq").concat(["https://arabiclexicon.hawramani.com/?p=17005#e1c0d1"]),
      dictionaryBob("V","تَلَقَّى","يَتَلَقَّى","qabul qilmoq, olmoq").concat(["https://arabiclexicon.hawramani.com/?p=17005#e1c0d1"]),
      dictionaryBob("II","لَقَّى","يُلَقِّي","ro‘baro‘ qilmoq, yetkazmoq"),
      dictionaryBob("III","لَاقَى","يُلَاقِي","uchrashmoq, duch kelmoq"),
      dictionaryBob("X","اِسْتَلْقَى","يَسْتَلْقِي","chalqancha yotmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَقِيَ", "يَلْقَى", "uchratmoq, duch kelmoq", bobMeanings.I],
      dictionaryBob("VI","تَلَاقَى","يَتَلَاقَى","bir-biri bilan uchrashmoq")
    ],
    'تمم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "تَمَّ", "يَتُمُّ", "tumor osib (ko‘zdan) asramoq; tugal bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","تَمَّمَ","يُتَمِّمُ","yarador ishini tamomlamoq; sanab chiqmoq"),
      dictionaryBob("VI","تَتَامَّ","يَتَتَامُّ","hammalari to‘planib kelmoq"),
      dictionaryBob("X","اِسْتَتَمَّ","يَسْتَتِمُّ","tugatmoq; tugallashni so‘ramoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "تَمَّ", "يَتِمُّ", "to‘lmoq, tamom bo‘lmoq; sodir bo‘lmoq", bobMeanings.I]
    ],
    'قرر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَرَّ", "يَقُرُّ", "takror ovoz chiqarmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَرَّ", "يَقِرُّ", "sovuq bo‘lmoq; o‘rnashmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَرَّ", "يَقَرُّ", "sovuq bo‘lmoq; (ko‘zi) quvonmoq", bobMeanings.I],
      dictionaryBob("II","قَرَّرَ","يُقَرِّرُ","aniqlab bayon qilmoq; qaror qilmoq"),
      dictionaryBob("III","قَارَّ","يُقَارُّ","birga o‘rnashib turmoq"),
      dictionaryBob("VI","تَقَارَّ","يَتَقَارُّ","tinch o‘rnashmoq"),
      dictionaryBob("VIII","اِقْتَرَّ","يَقْتَرُّ","o‘rnashmoq; to‘ymoq"),
      dictionaryBob("X","اِسْتَقَرَّ","يَسْتَقِرُّ","barqaror bo‘lmoq"),
      dictionaryBob("V","تَقَرَّرَ","يَتَقَرَّرُ","qaror topmoq, barqarorlashmoq")
    ],
    'كفي':[
      dictionaryBob("V","تَكَفَّى","يَتَكَفَّى","(o‘simlik) uzaymoq"),
      dictionaryBob("VIII","اِكْتَفَى","يَكْتَفِي","kifoyalanmoq, qanoat qilmoq"),
      dictionaryBob("X","اِسْتَكْفَى","يَسْتَكْفِي","yetarli deb bilmoq; kifoya qilishni so‘ramoq")
    ],
    'فيض':[
      dictionaryBob("X","اِسْتَفَاضَ","يَسْتَفِيضُ","tarqalib yoyilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَاضَ", "يَفِيضُ", "toshmoq, to‘lib oshmoq", bobMeanings.I]
    ],
    'عون':[
    ],
    'عدد':[
      dictionaryBob("III","عَادَّ","يُعَادُّ","sonda faxrlashib bellashmoq"),
      dictionaryBob("VI","تَعَادَّ","يَتَعَادُّ","bir-birini sanamoq"),
      dictionaryBob("VIII","اِعْتَدَّ","يَعْتَدُّ","hisobga o‘tmoq; (ayol) idda tutmoq"),
      dictionaryBob("X","اِسْتَعَدَّ","يَسْتَعِدُّ","tayyorlanmoq"),
      dictionaryBob("II","عَدَّدَ","يُعَدِّدُ","sanab chiqmoq; yig‘lab sanamoq"),
      dictionaryBob("V","تَعَدَّدَ","يَتَعَدَّدُ","ko‘payib ketmoq, soni ortmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَدَّ", "يَعُدُّ", "sanamoq; hisoblamoq", bobMeanings.I]
    ],
    'شيا':[
      dictionaryBob("II","شَيَّأَ","يُشَيِّئُ","bir ishga undamoq"),
      dictionaryBob("V","تَشَيَّأَ","يَتَشَيَّأُ","narsalashtirmoq")
    ],
    'ضوا':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ضَاءَ", "يَضُوءُ", "yorishmoq, porlamoq", bobMeanings.I],
      dictionaryBob("II","ضَوَّأَ","يُضَوِّئُ","yoritmoq; chetga og‘moq"),
      dictionaryBob("X","اِسْتَضَاءَ","يَسْتَضِيءُ","yorug‘lik olmoq, nurlanmoq"),
      dictionaryBob("V","تَضَوَّأَ","يَتَضَوَّأُ","yorishmoq, nur sochmoq")
    ],
    'صور':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَارَ", "يَصُورُ", "egmoq, moyil qilmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%A7%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَوِرَ", "يَصْوَرُ", "qiyshaymoq, og‘moq", bobMeanings.I],
      dictionaryBob("IV","أَصَارَ","يُصِيرُ","og‘dirmoq"),
      dictionaryBob("V","تَصَوَّرَ","يَتَصَوَّرُ","shakllanmoq, tasavvur qilinmoq")
    ],
    'زكو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "زَكَا", "يَزْكُو", "o‘smoq, ko‘paymoq; solih bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "زَكِيَ", "يَزْكَى", "o‘sib ko‘paymoq", bobMeanings.I],
      dictionaryBob("IV","أَزْكَى","يُزْكِي","o‘stirmoq, ko‘paytirmoq"),
      dictionaryBob("V","تَزَكَّى","يَتَزَكَّى","poklanishga intilmoq")
    ],
    'سوي':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَوِيَ", "يَسْوَى", "ishi to‘g‘ri, joyida bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","سَاوَى","يُسَاوِي","teng bo‘lmoq, baravarlashmoq"),
      dictionaryBob("IV","أَسْوَى","يُسْوِي","to‘g‘rilanmoq; sog‘aymoq"),
      dictionaryBob("VI","تَسَاوَى","يَتَسَاوَى","teng bo‘lmoq")
    ],
    'زين':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "زَانَ", "يَزِينُ", "bezamoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=7424#005bb9"]),
      dictionaryBob("V","تَزَيَّنَ","يَتَزَيَّنُ","bezanmoq, ziynatlanmoq").concat(["https://arabiclexicon.hawramani.com/?p=7424#4343c5"])
    ],
    'راي':[
      dictionaryBob("III","رَاءَى","يُرَائِي","riyo qilmoq"),
      dictionaryBob("VIII","اِرْتَأَى","يَرْتَئِي","ko‘rmoq; fikr yuritib ko‘rmoq"),
      dictionaryBob("X","اِسْتَرْأَى","يَسْتَرْئِي","oynaga qaramoq; ko‘rishni so‘ramoq"),
      dictionaryBob("II","رَأَّى","يُرَئِّي","riyokorlik qilmoq, boshqacha ko‘rsatmoq"),
      dictionaryBob("VI","تَرَاءَى","يَتَرَاءَى","bir-biriga ro‘baro‘ bo‘lmoq; ko‘rinmoq"),
      dictionaryBob("V","تَرَأَّى","يَتَرَأَّى","ko‘rinmoq, o‘zini ko‘rsatmoq")
    ],
    'دلو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَلَا", "يَدْلُو", "(chelakni) quduqqa tushirmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "دَلِيَ", "يَدْلَى", "hayron bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","دَلَّى","يُدَلِّي","osiltirib tushirmoq"),
      dictionaryBob("III","دَالَى","يُدَالِي","muloyim muomala qilmoq"),
      dictionaryBob("V","تَدَلَّى","يَتَدَلَّى","osilib turmoq, pastga tushmoq")
    ],
    'دور':[
      dictionaryBob("III","دَاوَرَ","يُدَاوِرُ","birga aylanmoq; ishning yo‘lini izlamoq"),
      dictionaryBob("X","اِسْتَدَارَ","يَسْتَدِيرُ","aylanmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَارَ", "يَدُورُ", "aylanmoq; tarqalmoq", bobMeanings.I],
      dictionaryBob("V","تَدَوَّرَ","يَتَدَوَّرُ","dumaloq bo‘lmoq; aylanmoq"),
      dictionaryBob("II","دَوَّرَ","يُدَوِّرُ","aylantirmoq, burmoq")
    ],
    'خصص':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَصَّ", "يَخَصُّ", "kambag‘al bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَصَّصَ","يُخَصِّصُ","xos qilmoq, ajratmoq"),
      dictionaryBob("IV","أَخَصَّ","يُخِصُّ","birovga xos bo‘lmoq; xoslamoq"),
      dictionaryBob("X","اِسْتَخَصَّ","يَسْتَخِصُّ","xos deb tanlab olmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَصَّ", "يَخُصُّ", "ajratib ko‘rsatmoq, xoslamoq", bobMeanings.I],
      dictionaryBob("V","تَخَصَّصَ","يَتَخَصَّصُ","mutaxassis bo‘lmoq")
    ],
    'خفي':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَفَا", "يَخْفُو", "(chaqmoq) xira yaltiramoq", bobMeanings.I],
      dictionaryBob("VIII","اِخْتَفَى","يَخْتَفِي","yashirinmoq"),
      dictionaryBob("X","اِسْتَخْفَى","يَسْتَخْفِي","yashirinmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَفَى", "يَخْفِي", "oshkor qilmoq, yuzaga chiqarmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AE%D9%81%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("IV","أَخْفَى","يُخْفِي","yashirmoq, berkitmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AE%D9%81%D9%8A/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("V","تَخَفَّى","يَتَخَفَّى","yashirinmoq").concat(["https://arabiclexicon.hawramani.com/?p=46320#d72998"])
    ],
    'حيي':[
      dictionaryBob("V","تَحَيَّا","يَتَحَيَّا","tortinib chetga chekinmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَيِيَ", "يَحْيَا", "tirik bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","حَايَا","يُحَايِي","salomlashmoq; (bolani) boqmoq"),
      dictionaryBob("VI","تَحَايَا","يَتَحَايَا","salom almashmoq"),
      dictionaryBob("II","حَيَّا","يُحَيِّي","salom bermoq; tirik saqlamoq")
    ],
    'حوط':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَاطَ", "يَحُوطُ", "o‘rab olmoq, qo‘riqlamoq", bobMeanings.I],
      dictionaryBob("III","حَاوَطَ","يُحَاوِطُ","ko‘ndirish uchun aylantirib-aldamoq"),
      dictionaryBob("VIII","اِحْتَاطَ","يَحْتَاطُ","ehtiyot choralarini ko‘rmoq"),
      dictionaryBob("X","اِسْتَحَاطَ","يَسْتَحِيطُ","ehtiyotda juda qattiq turmoq"),
      dictionaryBob("II","حَوَّطَ","يُحَوِّطُ","devor bilan o‘ramoq; qurshab olmoq"),
      dictionaryBob("V","تَحَوَّطَ","يَتَحَوَّطُ","saqlanmoq, ehtiyot choralarini ko‘rmoq")
    ],
    'جوب':[
      dictionaryBob("II","جَوَّبَ","يُجَوِّبُ","(oy) yoritib ochmoq"),
      dictionaryBob("III","جَاوَبَ","يُجَاوِبُ","javoblashib suhbatlashmoq"),
      dictionaryBob("VII","اِنْجَابَ","يَنْجَابُ","yorilmoq; tarqalib ochilmoq"),
      dictionaryBob("VIII","اِجْتَابَ","يَجْتَابُ","yorib o‘tmoq, kezib chiqmoq"),
      dictionaryBob("VI","تَجَاوَبَ","يَتَجَاوَبُ","javob qaytarmoq, hamnafas bo‘lmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَابَ", "يَجُوبُ", "kezib o‘tmoq", bobMeanings.I]
    ],
    'حبب':[
      dictionaryBob("II","حَبَّبَ","يُحَبِّبُ","sevdirmoq, muhabbat uyg‘otmoq").concat(["https://arabiclexicon.hawramani.com/?p=1165#78c381"]),
      dictionaryBob("VI","تَحَابَّ","يَتَحَابُّ","bir-birini sevmoq").concat(["https://arabiclexicon.hawramani.com/?p=1165#78c381"]),
      dictionaryBob("V","تَحَبَّبَ","يَتَحَبَّبُ","sevgi izhor qilmoq, yoqimli bo‘lishga intilmoq").concat(["https://arabiclexicon.hawramani.com/?p=1165#78c381"]),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَبَّ", "يَحُبُّ", "sevilmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=1165#78c381"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَبَّ", "يَحَبُّ", "suyukli bo‘lmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=1165#4ea45f"])
    ],
    'برا':[
      dictionaryBob("VI","تَبَارَأَ","يَتَبَارَأُ","sheriklar bir-biridan ajralishmoq"),
      dictionaryBob("V","تَبَرَّأَ","يَتَبَرَّأُ","o‘zini begunoh deb e’lon qilmoq, uzoqlashmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D8%B1%D8%A3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "بَرَأَ", "يَبْرَأُ", "(bemor) tuzalmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَرُؤَ", "يَبْرُؤُ", "tuzalmoq, ayb-nuqsondan xalos bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","بَرَّأَ","يُبَرِّئُ","oqlamoq, begunoh deb topmoq"),
      dictionaryBob("III","بَارَأَ","يُبَارِئُ","sheriklikdan ajralmoq, kelishib ajrashmoq"),
      dictionaryBob("IV","أَبْرَأَ","يُبْرِئُ","qutqarmoq, ozod qilmoq"),
      dictionaryBob("X","اِسْتَبْرَأَ","يَسْتَبْرِئُ","poklanishni talab qilmoq, tozalanmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَرِئَ", "يَبْرَأُ", "begunoh bo‘lmoq, xalos bo‘lmoq", bobMeanings.I]
    ],
    'باس':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَؤُسَ", "يَبْؤُسُ", "botir bo‘lmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=1778#91bbe7"])
    ],
    'بدو':[
      dictionaryBob("II","بَدَّى","يُبَدِّي","oshkor qilmoq"),
      dictionaryBob("IV","أَبْدَى","يُبْدِي","oshkor qilmoq, namoyon etmoq"),
      dictionaryBob("VI","تَبَادَى","يَتَبَادَى","badaviylarga o‘xshamoq; adovatni ochiq bildirishmoq"),
      dictionaryBob("VIII","اِبْتَدَى","يَبْتَدِي","cho‘lga (badaviylar yurtiga) bormoq"),
      dictionaryBob("III","بَادَى","يُبَادِي","ochiq namoyon qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D8%AF%D8%A7/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَدَا", "يَبْدُو", "ayon bo‘lmoq, namoyon bo‘lmoq", bobMeanings.I],
      dictionaryBob("V","تَبَدَّى","يَتَبَدَّى","ko‘rinmoq, namoyon bo‘lmoq")
    ],
    'بين':[
      dictionaryBob("III","بَايَنَ","يُبَايِنُ","ajralib ketmoq; zid kelmoq"),
      dictionaryBob("IV","أَبَانَ","يُبِينُ","ayon bo‘lmoq; ochiq bayon qilmoq"),
      dictionaryBob("X","اِسْتَبَانَ","يَسْتَبِينُ","ayon bo‘lmoq; aniqlab olmoq"),
      dictionaryBob("VI","تَبَايَنَ","يَتَبَايَنُ","bir-biridan farq qilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَانَ", "يَبِينُ", "ajralmoq; ravshan bo‘lmoq, ochiq ko‘rinmoq", bobMeanings.I]
    ],
    'شقق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "شَقَّ", "يَشُقُّ", "qiyin bo‘lmoq; (tong) yorishmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَقَّ", "يَشَقُّ", "(ot) yugurganda bir tomonga og‘moq", bobMeanings.I],
      dictionaryBob("X","اِسْتَشَقَّ","يَسْتَشِقُّ","yukni bir yonboshiga olib o‘tmoq"),
      dictionaryBob("II","شَقَّقَ","يُشَقِّقُ","yormoq, yirtmoq"),
      dictionaryBob("VIII","اِشْتَقَّ","يَشْتَقُّ","hosil qilmoq, tarmoq chiqarmoq"),
      dictionaryBob("VII","اِنْشَقَّ","يَنْشَقُّ","bo‘linmoq, ajralmoq"),
      dictionaryBob("III","شَاقَّ","يُشَاقُّ","qarshi chiqmoq, qarama-qarshi bo‘lmoq")
    ],
    'خفف':[
      dictionaryBob("IV","أَخَفَّ","يُخِفُّ","yuki yengil bo‘lmoq"),
      dictionaryBob("V","تَخَفَّفَ","يَتَخَفَّفُ","yengillashmoq"),
      dictionaryBob("VI","تَخَافَّ","يَتَخَافُّ","chaqqonlashmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَفَّ", "يَخِفُّ", "yengil bo‘lmoq", bobMeanings.I],
      dictionaryBob("X","اِسْتَخَفَّ","يَسْتَخِفُّ","yengil olmoq, mensimaslik qilmoq")
    ],
    'حلل':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَلَّ", "يَحَلُّ", "(tuyaning) oyog‘i og‘rib qolmoq", bobMeanings.I],
      dictionaryBob("II","حَلَّلَ","يُحَلِّلُ","yechmoq; tahlil qilmoq"),
      dictionaryBob("III","حَالَّ","يُحَالُّ","birga tushib turmoq"),
      dictionaryBob("VII","اِنْحَلَّ","يَنْحَلُّ","yechilmoq"),
      dictionaryBob("VIII","اِحْتَلَّ","يَحْتَلُّ","egallab olmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَلَّ", "يَحُلُّ", "yechmoq, bo‘shatmoq; hal qilmoq", bobMeanings.I],
      dictionaryBob("X","اِسْتَحَلَّ","يَسْتَحِلُّ","halol deb bilmoq"),
      dictionaryBob("V","تَحَلَّلَ","يَتَحَلَّلُ","chirimoq, parchalanmoq, erimoq")
    ],
    'حجج':[
      dictionaryBob("IV","أَحَجَّ","يُحِجُّ","hajga yubormoq"),
      dictionaryBob("VI","تَحَاجَّ","يَتَحَاجُّ","bahslashmoq, munozara qilmoq"),
      dictionaryBob("VIII","اِحْتَجَّ","يَحْتَجُّ","dalil keltirmoq, e’tiroz bildirmoq")
    ],
    'وقد':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَقَدَ", "يَقِدُ", "(o‘t) yonmoq", bobMeanings.I],
      dictionaryBob("II","وَقَّدَ","يُوَقِّدُ","(o‘t) yoqmoq"),
      dictionaryBob("V","تَوَقَّدَ","يَتَوَقَّدُ","yonmoq; yarqiramoq"),
      dictionaryBob("IV","أَوْقَدَ","يُوقِدُ","yoqmoq, o‘t yoqmoq")
    ],
    'هوي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "هَوَى", "يَهْوِي", "yuqoridan pastga tushmoq", bobMeanings.I],
      dictionaryBob("II","هَوَّى","يُهَوِّي","(joyni) shamollatmoq"),
      dictionaryBob("III","هَاوَى","يُهَاوِي","tez yurmoq; tortishishda davom etmoq"),
      dictionaryBob("VI","تَهَاوَى","يَتَهَاوَى","tez yurmoq; ketma-ket yiqilmoq"),
      dictionaryBob("VII","اِنْهَوَى","يَنْهَوِي","pastga tushmoq"),
      dictionaryBob("VIII","اِهْتَوَى","يَهْتَوِي","qo‘l bilan urmoq; uzatmoq"),
      dictionaryBob("X","اِسْتَهْوَى","يَسْتَهْوِي","maftun qilmoq, og‘dirmoq"),
      dictionaryBob("IV","أَهْوَى","يُهْوِي","tushirmoq; moyil bo‘lmoq")
    ],
    'ادي':[
    ],
    'وصي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "وَصَى", "يَصِي", "yuksaklikdan keyin pastlamoq", bobMeanings.I],
      dictionaryBob("VI","تَوَاصَى","يَتَوَاصَى","bir-biriga vasiyat qilmoq"),
      dictionaryBob("X","اِسْتَوْصَى","يَسْتَوْصِي","vasiyatni qabul qilmoq"),
      dictionaryBob("IV","أَوْصَى","يُوصِي","vasiyat qilmoq, buyurmoq")
    ],
    'يسر':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "يَسَرَ", "يَيْسِرُ", "oson bo‘lmoq", bobMeanings.I],
      dictionaryBob("VIII","اِئْتَسَرَ","يَأْتَسِرُ","qimorda tuya go‘shtini taqsimlashmoq"),
      dictionaryBob("III","يَاسَرَ","يُيَاسِرُ","chap tomonga bormoq"),
      dictionaryBob("IV","أَيْسَرَ","يُوسِرُ","oson bo‘lmoq; osonlashtirmoq"),
      dictionaryBob("V","تَيَسَّرَ","يَتَيَسَّرُ","osonlashmoq, yengil bo‘lmoq"),
      dictionaryBob("VI","تَيَاسَرَ","يَتَيَاسَرُ","chap tomonga bormoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "يَسُرَ", "يَيْسُرُ", "yengil bo‘lmoq, oson bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "يَسِرَ", "يَيْسَرُ", "oson bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","يَسَّرَ","يُيَسِّرُ","osonlashtirmoq")
    ],
    'هلل':[
      dictionaryBob("II","هَلَّلَ","يُهَلِّلُ","«La ilaha illalloh» demoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَلَّ", "يَهُلُّ", "(hilol) ko‘rinmoq; quvonmoq", bobMeanings.I],
      dictionaryBob("III","هَالَّ","يُهَالُّ","oyma-oy ijaraga olmoq"),
      dictionaryBob("VII","اِنْهَلَّ","يَنْهَلُّ","yog‘ib quyilmoq"),
      dictionaryBob("VIII","اِهْتَلَّ","يَهْتَلُّ","(bulut, yuz) porlamoq"),
      dictionaryBob("X","اِسْتَهَلَّ","يَسْتَهِلُّ","(chaqaloq) yig‘lab ovoz chiqarmoq; (oy) ko‘rinmoq"),
      dictionaryBob("V","تَهَلَّلَ","يَتَهَلَّلُ","xursand bo‘lmoq, quvonmoq")
    ],
    'نهي':[
      dictionaryBob("II","نَهَّى","يُنَهِّي","oxiriga yetmoq; qaytarmoq"),
      dictionaryBob("X","اِسْتَنْهَى","يَسْتَنْهِي","«bas qil» demoq, to‘xtatishni so‘ramoq"),
      dictionaryBob("VI","تَنَاهَى","يَتَنَاهَى","bir-birini qaytarmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%86%D9%87%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِنْتَهَى","يَنْتَهِي","tugamoq, yakunlanmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D9%86%D9%87%D9%89/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "نَهَى", "يَنْهَى", "yetmoq, yetib bormoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَهِيَ", "يَنْهَى", "qanoat qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَنْهَى","يُنْهِي","tugatmoq, yakunlamoq")
    ],
    'مني':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "مَنَى", "يَمْنِي", "taqdir qilmoq", bobMeanings.I],
      dictionaryBob("III","مَانَى","يُمَانِي","mukofotlamoq; cho‘zmoq; navbatlashmoq"),
      dictionaryBob("VIII","اِمْتَنَى","يَمْتَنِي","Minoga tushmoq"),
      dictionaryBob("II","مَنَّى","يُمَنِّي","ishtiyoq uyg‘otmoq"),
      dictionaryBob("IV","أَمْنَى","يُمْنِي","maniy chiqarmoq")
    ],
    'يمم':[
      dictionaryBob("II","يَمَّمَ","يُيَمِّمُ","bir narsani qasd qilmoq, mo‘ljallamoq")
    ],
    'ملل':[
      dictionaryBob("II","مَلَّلَ","يُمَلِّلُ","ag‘darib aylantirmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَلَّ", "يَمُلُّ", "isitmalamoq; bezovtalanib to‘lg‘anmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَلَّ", "يَمَلُّ", "zerikmoq", bobMeanings.I],
      dictionaryBob("V","تَمَلَّلَ","يَتَمَلَّلُ","to‘lg‘anmoq"),
      dictionaryBob("VIII","اِمْتَلَّ","يَمْتَلُّ","dinga (millatga) kirmoq"),
      dictionaryBob("X","اِسْتَمَلَّ","يَسْتَمِلُّ","zerikmoq")
    ],
    'قسو':[
      dictionaryBob("II","قَسَّى","يُقَسِّي","(qalbni) qattiqlashtirmoq"),
      dictionaryBob("III","قَاسَى","يُقَاسِي","qiyinchilik tortmoq"),
      dictionaryBob("IV","أَقْسَى","يُقْسِي","qattiqlashtirmoq")
    ],
    'عدو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَدَا", "يَعْدُو", "yugurmoq; tajovuz qilmoq", bobMeanings.I],
      dictionaryBob("II","عَدَّى","يُعَدِّي","tashlab o‘tib ketmoq"),
      dictionaryBob("III","عَادَى","يُعَادِي","ketma-ket qilmoq"),
      dictionaryBob("X","اِسْتَعْدَى","يَسْتَعْدِي","yordam so‘ramoq"),
      dictionaryBob("VI","تَعَادَى","يَتَعَادَى","bir-biriga dushman bo‘lmoq"),
      dictionaryBob("IV","أَعْدَى","يُعْدِي","yuqtirmoq")
    ],
    'ضرر':[
      dictionaryBob("X","اِسْتَضَرَّ","يَسْتَضِرُّ","zarar ko‘rmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "ضَرَّ", "يَضُرُّ", "ko‘r bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَضَرَّ","يُضِرُّ","zarar yetkazmoq"),
      dictionaryBob("V","تَضَرَّرَ","يَتَضَرَّرُ","zarar ko‘rmoq")
    ],
    'عود':[
      dictionaryBob("II","عَوَّدَ","يُعَوِّدُ","o‘rgatmoq, odatlantirmoq"),
      dictionaryBob("III","عَاوَدَ","يُعَاوِدُ","qayta-qayta qaytib kelmoq"),
      dictionaryBob("V","تَعَوَّدَ","يَتَعَوَّدُ","odat qilmoq"),
      dictionaryBob("VIII","اِعْتَادَ","يَعْتَادُ","odatlanib qayta qilmoq"),
      dictionaryBob("X","اِسْتَعَادَ","يَسْتَعِيدُ","qaytishini so‘ramoq; qaytarib olmoq"),
      dictionaryBob("IV","أَعَادَ","يُعِيدُ","takrorlamoq, qaytarmoq")
    ],
    'زيل':[
      dictionaryBob("II","زَيَّلَ","يُزَيِّلُ","ajratmoq"),
      dictionaryBob("III","زَايَلَ","يُزَايِلُ","ajralmoq"),
      dictionaryBob("V","تَزَيَّلَ","يَتَزَيَّلُ","ajralishmoq"),
      dictionaryBob("VI","تَزَايَلَ","يَتَزَايَلُ","bir-biridan uzoqlashmoq"),
      dictionaryBob("VII","اِنْزَالَ","يَنْزَالُ","ajralib ketmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "زَالَ", "يَزِيلُ", "uzoqlashtirmoq, ajratmoq", bobMeanings.I],
      dictionaryBob("IV","أَزَالَ","يُزِيلُ","yo‘q qilmoq, bartaraf etmoq")
    ],
    'درا':[
      dictionaryBob("III","دَارَأَ","يُدَارِئُ","muloyimlik bilan daf qilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%B1%D8%A3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VI","تَدَارَأَ","يَتَدَارَأُ","tortishmoq, janjallashmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%B1%D8%A3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VII","اِنْدَرَأَ","يَنْدَرِئُ","daf bo‘lmoq, qaytarilmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AF%D8%B1%D8%A3/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("VIII","اِدَّرَأَ","يَدَّرِئُ","ov uchun pana tayyorlab poylamoq").concat(["https://arabiclexicon.hawramani.com/?p=2085#af0620"])
    ],
    'رضو':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَضَا", "يَرْضُو", "rozilikda ustun kelmoq", bobMeanings.I],
      dictionaryBob("II","رَضَّى","يُرَضِّي","rozi qilmoq"),
      dictionaryBob("III","رَاضَى","يُرَاضِي","kelishmoq, rozi qilishga urinmoq"),
      dictionaryBob("VIII","اِرْتَضَى","يَرْتَضِي","ma’qul ko‘rib tanlamoq"),
      dictionaryBob("X","اِسْتَرْضَى","يَسْتَرْضِي","roziligini so‘ramoq"),
      dictionaryBob("V","تَرَضَّى","يَتَرَضَّى","rozi qilishga urinmoq"),
      dictionaryBob("IV","أَرْضَى","يُرْضِي","rozi qilmoq, mamnun qilmoq")
    ],
    'دين':[
      dictionaryBob("III","دَايَنَ","يُدَايِنُ","qarz savdosi qilmoq"),
      dictionaryBob("VIII","اِدَّانَ","يَدَّانُ","qarz olmoq"),
      dictionaryBob("X","اِسْتَدَانَ","يَسْتَدِينُ","qarz olmoq; qarz so‘ramoq"),
      dictionaryBob("II","دَيَّنَ","يُدَيِّنُ","diniylashtirmoq"),
      dictionaryBob("IV","أَدَانَ","يُدِينُ","qarzga bermoq; aybdor deb topmoq"),
      dictionaryBob("V","تَدَيَّنَ","يَتَدَيَّنُ","dindor bo‘lmoq; qarz olmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "دَانَ", "يَدِينُ", "qarzdor bo‘lmoq; qarz olmoq", bobMeanings.I]
    ],
    'ذهب':[
      dictionaryBob("II","ذَهَّبَ","يُذَهِّبُ","oltin suvi yugurtirmoq"),
      dictionaryBob("IV","أَذْهَبَ","يُذْهِبُ","ketkazmoq, yo‘q qilmoq")
    ],
    'سام':[
      dictionaryBob("IV","أَسْأَمَ","يُسْئِمُ","zeriktirmoq").concat(["https://arabiclexicon.hawramani.com/?p=5960#09537e"])
    ],
    'اخر':[
      dictionaryBob("X","اِسْتَأْخَرَ","يَسْتَأْخِرُ","kechikmoq"),
      dictionaryBob("II","أَخَّرَ","يُؤَخِّرُ","kechiktirmoq, orqaga surmoq")
    ],
    'جوز':[
      dictionaryBob("V","تَجَوَّزَ","يَتَجَوَّزُ","yengillik qilib ko‘z yummoq"),
      dictionaryBob("VIII","اِجْتَازَ","يَجْتَازُ","bosib o‘tmoq"),
      dictionaryBob("X","اِسْتَجَازَ","يَسْتَجِيزُ","ijozat so‘ramoq"),
      dictionaryBob("II","جَوَّزَ","يُجَوِّزُ","ruxsat bermoq; o‘tkazmoq"),
      dictionaryBob("IV","أَجَازَ","يُجِيزُ","kesib o‘tmoq; ruxsat bermoq"),
      dictionaryBob("VI","تَجَاوَزَ","يَتَجَاوَزُ","yonidan o‘tmoq; chegaradan oshmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "جَازَ", "يَجُوزُ", "o‘tib ketmoq, yonidan o‘tmoq", bobMeanings.I]
    ],
    'اذن':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "أَذَنَ", "يَأْذُنُ", "(don) kurtak chiqarmoq", bobMeanings.I],
      dictionaryBob("V","تَأَذَّنَ","يَتَأَذَّنُ","e’lon qilmoq; qasam ichmoq"),
      dictionaryBob("X","اِسْتَأْذَنَ","يَسْتَأْذِنُ","ruxsat so‘ramoq"),
      dictionaryBob("II","أَذَّنَ","يُؤَذِّنُ","azon aytmoq; chaqirmoq"),
      dictionaryBob("IV","آذَنَ","يُؤْذِنُ","e’lon qilmoq, ogohlantirmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "أَذَنَ", "يَأْذَنُ", "qulog‘iga zarar yetkazmoq", bobMeanings.I]
    ],
    'ابي':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَبِيَ", "يَأْبَى", "ovqatdan ko‘ngli qaytmoq", bobMeanings.I],
      dictionaryBob("IV","آبَى","يُؤْبِي","rad qildirmoq"),
      dictionaryBob("V","تَأَبَّى","يَتَأَبَّى","rad etmoq, bosh tortmoq"),
      dictionaryBob("II","أَبَّى","يُؤَبِّي","kishini «ota» deb chaqirmoq")
    ],
    'هزم':[
      dictionaryBob("II","هَزَّمَ","يُهَزِّمُ","sindirib parchalamoq; mag‘lub qilmoq"),
      dictionaryBob("V","تَهَزَّمَ","يَتَهَزَّمُ","gulduros bilan yorilmoq"),
      dictionaryBob("VIII","اِهْتَزَمَ","يَهْتَزِمُ","(yugurayotgan otning) ovozi eshitilmoq; (bulut) gulduros bilan yog‘moq"),
      dictionaryBob("X","اِسْتَهْزَمَ","يَسْتَهْزِمُ","dushmanni yengmoq"),
      dictionaryBob("VII","اِنْهَزَمَ","يَنْهَزِمُ","mag‘lub bo‘lmoq")
    ],
    'نكح':[
      dictionaryBob("X","اِسْتَنْكَحَ","يَسْتَنْكِحُ","uylanishni so‘ramoq"),
      dictionaryBob("VI","تَنَاكَحَ","يَتَنَاكَحُ","bir-biriga uylanmoq")
    ],
    'نقض':[
      dictionaryBob("V","تَنَقَّضَ","يَتَنَقَّضُ","buzilmoq; (yer) yorilmoq"),
      dictionaryBob("VI","تَنَاقَضَ","يَتَنَاقَضُ","o‘zaro zid bo‘lmoq"),
      dictionaryBob("IV","أَنْقَضَ","يُنْقِضُ","kesmoq, bo‘lmoq"),
      dictionaryBob("II","نَقَّضَ","يُنَقِّضُ","archilmoq; kesmoq, yormoq"),
      dictionaryBob("III","نَاقَضَ","يُنَاقِضُ","so‘zida o‘ziga zid gapirmoq"),
      dictionaryBob("VIII","اِنْتَقَضَ","يَنْتَقِضُ","mustahkamlikdan keyin buzilmoq")
    ],
    'نفع':[
      dictionaryBob("II","نَفَّعَ","يُنَفِّعُ","ko‘p foyda yetkazmoq"),
      dictionaryBob("IV","أَنْفَعَ","يُنْفِعُ","nayza yog‘ochi (nab’) savdosini qilmoq"),
      dictionaryBob("X","اِسْتَنْفَعَ","يَسْتَنْفِعُ","foyda so‘ramoq"),
      dictionaryBob("VIII","اِنْتَفَعَ","يَنْتَفِعُ","foyda ko‘rmoq")
    ],
    'نبذ':[
      dictionaryBob("II","نَبَّذَ","يُنَبِّذُ","(xurmodan) nabiz tayyorlamoq"),
      dictionaryBob("VI","تَنَابَذَ","يَتَنَابَذُ","adovat tufayli ajralishmoq"),
      dictionaryBob("IV","أَنْبَذَ","يُنْبِذُ","nabiz tayyorlamoq").concat(["https://arabiclexicon.hawramani.com/?p=4531#df3423"]),
      dictionaryBob("III","نَابَذَ","يُنَابِذُ","adovat tufayli ajralmoq"),
      dictionaryBob("VIII","اِنْتَبَذَ","يَنْتَبِذُ","chetga chiqib uzlat qilmoq")
    ],
    'نبت':[
      dictionaryBob("II","نَبَّتَ","يُنَبِّتُ","(ekin) unib chiqa boshlamoq; ko‘chat ekmoq"),
      dictionaryBob("V","تَنَبَّتَ","يَتَنَبَّتُ","o‘smoq, unmoq"),
      dictionaryBob("X","اِسْتَنْبَتَ","يَسْتَنْبِتُ","ekib o‘stirmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "نَبَتَ", "يَنْبُتُ", "(ekin) yerdan unib chiqmoq", bobMeanings.I]
    ],
    'مسك':[
      dictionaryBob("VI","تَمَاسَكَ","يَتَمَاسَكُ","mustahkam bo‘lmoq"),
      dictionaryBob("V","تَمَسَّكَ","يَتَمَسَّكُ","mahkam tutmoq, yopishmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَسَكَ", "يَمْسُكُ", "ushlamoq, mahkam tutmoq", bobMeanings.I],
      dictionaryBob("II","مَسَّكَ","يُمَسِّكُ","ushlatmoq"),
      dictionaryBob("VIII","اِمْتَسَكَ","يَمْتَسِكُ","bir narsaga mahkam yopishmoq")
    ],
    'محق':[
      dictionaryBob("II","مَحَّقَ","يُمَحِّقُ","yo‘qqa chiqarmoq"),
      dictionaryBob("V","تَمَحَّقَ","يَتَمَحَّقُ","yo‘qola boshlamoq"),
      dictionaryBob("VII","اِنْمَحَقَ","يَنْمَحِقُ","kamayib yo‘qolmoq"),
      dictionaryBob("VIII","اِمْتَحَقَ","يَمْتَحِقُ","kamaymoq, barakasi ketmoq")
    ],
    'متع':[
      dictionaryBob("IV","أَمْتَعَ","يُمْتِعُ","uzoq bahramand bo‘lmoq"),
      dictionaryBob("X","اِسْتَمْتَعَ","يَسْتَمْتِعُ","bahramand bo‘lmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "مَتَعَ", "يَمْتَعُ", "o‘z turida a’lo bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "مَتُعَ", "يَمْتُعُ", "yaxshi bo‘lmoq", bobMeanings.I]
    ],
    'لعن':[
      dictionaryBob("II","لَعَّنَ","يُلَعِّنُ","ko‘p la’natlamoq"),
      dictionaryBob("V","تَلَعَّنَ","يَتَلَعَّنُ","bir-birini la’natlamoq"),
      dictionaryBob("VI","تَلَاعَنَ","يَتَلَاعَنُ","o‘zaro li’on qilmoq"),
      dictionaryBob("III","لَاعَنَ","يُلَاعِنُ","er-xotin li’on qilmoq"),
      dictionaryBob("VIII","اِلْتَعَنَ","يَلْتَعِنُ","bir-biriga la’nat aytmoq")
    ],
    'كمل':[
      dictionaryBob("V","تَكَمَّلَ","يَتَكَمَّلُ","kamolga yetmoq"),
      dictionaryBob("X","اِسْتَكْمَلَ","يَسْتَكْمِلُ","to‘ldirmoq, yakunlamoq"),
      dictionaryBob("II","كَمَّلَ","يُكَمِّلُ","tugatmoq, mukammal qilmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَمَلَ", "يَكْمُلُ", "to‘lmoq, mukammal bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "كَمُلَ", "يَكْمُلُ", "komil bo‘lmoq", bobMeanings.I],
      dictionaryBob("VIII","اِكْتَمَلَ","يَكْتَمِلُ","to‘lmoq, kamolga yetmoq"),
      dictionaryBob("VI","تَكَامَلَ","يَتَكَامَلُ","asta-sekin to‘lib bormoq")
    ],
    'كلم':[
      dictionaryBob("VI","تَكَالَمَ","يَتَكَالَمُ","ikki kishi suhbatlashmoq"),
      dictionaryBob("V","تَكَلَّمَ","يَتَكَلَّمُ","so‘zlashmoq, suhbatlashmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَلَمَ", "يَكْلِمُ", "yaralamoq", bobMeanings.I],
      dictionaryBob("III","كَالَمَ","يُكَالِمُ","murojaat qilmoq, suhbatlashmoq")
    ],
    'كلف':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "كَلِفَ", "يَكْلَفُ", "yuziga dog‘ tushmoq", bobMeanings.I],
      dictionaryBob("IV","أَكْلَفَ","يُكْلِفُ","zahmat chekishga undamoq"),
      dictionaryBob("V","تَكَلَّفَ","يَتَكَلَّفُ","zimmasiga olmoq; o‘zini ko‘rsatmoq, yasama qilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "كَلَفَ", "يَكْلِفُ", "mollarga yem bermoq", bobMeanings.I]
    ],
    'كبر':[
      dictionaryBob("VI","تَكَابَرَ","يَتَكَابَرُ","o‘zini katta tutmoq"),
      dictionaryBob("IV","أَكْبَرَ","يُكْبِرُ","ulug‘ deb bilmoq, ulug‘lamoq"),
      dictionaryBob("V","تَكَبَّرَ","يَتَكَبَّرُ","takabburlik qilmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "كَبَرَ", "يَكْبُرُ", "yoshda katta bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "كَبِرَ", "يَكْبَرُ", "qarimoq, keksaymoq", bobMeanings.I],
      dictionaryBob("III","كَابَرَ","يُكَابِرُ","o‘jarlik qilmoq")
    ],
    'قرض':[
      dictionaryBob("X","اِسْتَقْرَضَ","يَسْتَقْرِضُ","qarz so‘ramoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَرَضَ", "يَقْرِضُ", "qaychi bilan kesmoq, kemirmoq", bobMeanings.I],
      dictionaryBob("III","قَارَضَ","يُقَارِضُ","qarz bermoq"),
      dictionaryBob("VIII","اِقْتَرَضَ","يَقْتَرِضُ","qarz olmoq"),
      dictionaryBob("VII","اِنْقَرَضَ","يَنْقَرِضُ","qirilib ketmoq"),
      dictionaryBob("VI","تَقَارَضَ","يَتَقَارَضُ","bir-biriga qarz bermoq")
    ],
    'قرب':[
      dictionaryBob("V","تَقَرَّبَ","يَتَقَرَّبُ","yaqinlashishga intilmoq"),
      dictionaryBob("X","اِسْتَقْرَبَ","يَسْتَقْرِبُ","yaqin deb bilmoq"),
      dictionaryBob("IV","أَقْرَبَ","يُقْرِبُ","yaqinlashtirmoq"),
      dictionaryBob("VI","تَقَارَبَ","يَتَقَارَبُ","bir-biriga yaqinlashmoq"),
      dictionaryBob("II","قَرَّبَ","يُقَرِّبُ","yaqinlashtirmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَرَبَ", "يَقْرُبُ", "qilich uchun g‘ilof qilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "قَرُبَ", "يَقْرُبُ", "yaqin bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","قَارَبَ","يُقَارِبُ","yaqinlashmoq"),
      dictionaryBob("VIII","اِقْتَرَبَ","يَقْتَرِبُ","yaqinlashmoq")
    ],
    'قدم':[
      dictionaryBob("X","اِسْتَقْدَمَ","يَسْتَقْدِمُ","kelishini so‘ramoq"),
      dictionaryBob("IV","أَقْدَمَ","يُقْدِمُ","jur’at qilmoq, tavakkal qilmoq"),
      dictionaryBob("V","تَقَدَّمَ","يَتَقَدَّمُ","oldin bormoq, oldinga o‘tmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَدَمَ", "يَقْدُمُ", "jasur bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَدِمَ", "يَقْدَمُ", "yuz tutmoq, kelmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "قَدُمَ", "يَقْدُمُ", "eski, qadimiy bo‘lmoq", bobMeanings.I],
      dictionaryBob("VI","تَقَادَمَ","يَتَقَادَمُ","eskirmoq")
    ],
    'قدس':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "قَدُسَ", "يَقْدُسُ", "pok bo‘lmoq", bobMeanings.I],
      dictionaryBob("V","تَقَدَّسَ","يَتَقَدَّسُ","muqaddas bo‘lmoq, pok bo‘lmoq")
    ],
    'قدر':[
      dictionaryBob("X","اِسْتَقْدَرَ","يَسْتَقْدِرُ","Allohdan xayrli taqdir so‘ramoq"),
      dictionaryBob("IV","أَقْدَرَ","يُقْدِرُ","qodir qilmoq, imkon bermoq"),
      dictionaryBob("V","تَقَدَّرَ","يَتَقَدَّرُ","o‘lchanmoq, taqdir qilinmoq"),
      dictionaryBob("II","قَدَّرَ","يُقَدِّرُ","belgilamoq, miqdorini aniqlamoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَدِرَ", "يَقْدَرُ", "(bo‘yin) kalta bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","قَادَرَ","يُقَادِرُ","qudratda tenglashmoqchi bo‘lmoq"),
      dictionaryBob("VIII","اِقْتَدَرَ","يَقْتَدِرُ","qodir bo‘lmoq, kuchi yetmoq"),
      dictionaryBob("VII","اِنْقَدَرَ","يَنْقَدِرُ","o‘lchamiga mos kelmoq"),
      dictionaryBob("VI","تَقَادَرَ","يَتَقَادَرُ","bir-biriga qudratda tenglashmoqchi bo‘lmoq")
    ],
    'قبل':[
      dictionaryBob("X","اِسْتَقْبَلَ","يَسْتَقْبِلُ","peshvoz chiqmoq, kutib olmoq"),
      dictionaryBob("IV","أَقْبَلَ","يُقْبِلُ","yuz tutmoq, yaqinlashmoq"),
      dictionaryBob("VI","تَقَابَلَ","يَتَقَابَلُ","ro‘parama-ro‘para bo‘lmoq, yuzma-yuz kelmoq"),
      dictionaryBob("II","قَبَّلَ","يُقَبِّلُ","o‘pmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "قَبَلَ", "يَقْبُلُ", "(vaqt) kelmoq, yaqinlashmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "قَبُلَ", "يَقْبُلُ", "kafil bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","قَابَلَ","يُقَابِلُ","yuzma-yuz uchrashmoq, solishtirmoq"),
      dictionaryBob("VIII","اِقْتَبَلَ","يَقْتَبِلُ","ishni yangidan boshlamoq")
    ],
    'فلح':[
      dictionaryBob("II","فَلَّحَ","يُفَلِّحُ","hiyla qilib masxaralamoq"),
      dictionaryBob("V","تَفَلَّحَ","يَتَفَلَّحُ","yorilmoq"),
      dictionaryBob("X","اِسْتَفْلَحَ","يَسْتَفْلِحُ","bir ishda yutuq qozonmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "فَلَحَ", "يَفْلَحُ", "maqsadiga erishmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَلِحَ", "يَفْلَحُ", "labi yorilmoq", bobMeanings.I],
      dictionaryBob("VII","اِنْفَلَحَ","يَنْفَلِحُ","(lab yoki qo‘l) yorilmoq")
    ],
    'فكر':[
      dictionaryBob("IV","أَفْكَرَ","يُفْكِرُ","o‘ylamoq"),
      dictionaryBob("VIII","اِفْتَكَرَ","يَفْتَكِرُ","eslamoq, fikr yuritmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَكَرَ", "يَفْكُرُ", "o‘ylamoq, fikr yuritmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=7603#30361b"]),
      dictionaryBob("II","فَكَّرَ","يُفَكِّرُ","mushohada qilmoq, o‘ylamoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَكَرَ", "يَفْكِرُ", "bir ish haqida fikr yuritmoq", bobMeanings.I]
    ],
    'فضل':[
      dictionaryBob("X","اِسْتَفْضَلَ","يَسْتَفْضِلُ","ortig‘ini olmoq"),
      dictionaryBob("IV","أَفْضَلَ","يُفْضِلُ","ehson qilmoq, fazl ko‘rsatmoq"),
      dictionaryBob("V","تَفَضَّلَ","يَتَفَضَّلُ","marhamat qilmoq, inoyat ko‘rsatmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَضَلَ", "يَفْضُلُ", "ortib qolmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "فَضُلَ", "يَفْضُلُ", "fazilatli bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","فَاضَلَ","يُفَاضِلُ","ikki narsani solishtirib birini ustun qo‘ymoq"),
      dictionaryBob("VI","تَفَاضَلَ","يَتَفَاضَلُ","fazilatda o‘zaro musobaqalashmoq")
    ],
    'فرغ':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "فَرَغَ", "يَفْرَغُ", "bo‘shamoq", bobMeanings.I],
      dictionaryBob("X","اِسْتَفْرَغَ","يَسْتَفْرِغُ","butun kuchini sarflamoq"),
      dictionaryBob("V","تَفَرَّغَ","يَتَفَرَّغُ","bo‘sh bo‘lmoq; o‘zini bag‘ishlamoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَرَغَ", "يَفْرُغُ", "bo‘sh bo‘lmoq, farog‘at topmoq", bobMeanings.I],
      dictionaryBob("II","فَرَّغَ","يُفَرِّغُ","bo‘shatmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَرِغَ", "يَفْرَغُ", "(suv) to‘kilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "فَرُغَ", "يَفْرُغُ", "(ot) yurishda keng va tez bo‘lmoq", bobMeanings.I],
      dictionaryBob("VIII","اِفْتَرَغَ","يَفْتَرِغُ","suvni o‘z ustiga quymoq")
    ],
    'فرض':[
      dictionaryBob("IV","أَفْرَضَ","يُفْرِضُ","(molga) zakot vojib bo‘lmoq"),
      dictionaryBob("VIII","اِفْتَرَضَ","يَفْتَرِضُ","faraz qilmoq"),
      dictionaryBob("II","فَرَّضَ","يُفَرِّضُ","tilmoq, o‘yiq qilmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَرَضَ", "يَفْرُضُ", "kengaymoq, yoyilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "فَرُضَ", "يَفْرُضُ", "(hayvon) qarimoq, keksaymoq", bobMeanings.I]
    ],
    'غمض':[
      dictionaryBob("II","غَمَّضَ","يُغَمِّضُ","bila turib gunoh qilmoq"),
      dictionaryBob("VII","اِنْغَمَضَ","يَنْغَمِضُ","(ko‘z) yumilmoq"),
      dictionaryBob("VI","تَغَامَضَ","يَتَغَامَضُ","ko‘z qovoqlari yumilmoq, uxlamoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "غَمَضَ", "يَغْمُضُ", "yashirin, tushunarsiz bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "غَمُضَ", "يَغْمُضُ", "tushunarsiz, murakkab bo‘lmoq", bobMeanings.I],
      dictionaryBob("VIII","اِغْتَمَضَ","يَغْتَمِضُ","ko‘zi ilinmoq, uxlamoq")
    ],
    'غرف':[
      dictionaryBob("IV","أَغْرَفَ","يُغْرِفُ","(sher) o‘z changalzoriga kirmoq"),
      dictionaryBob("V","تَغَرَّفَ","يَتَغَرَّفُ","birovdagi hamma narsani olmoq"),
      dictionaryBob("VII","اِنْغَرَفَ","يَنْغَرِفُ","uzilmoq, kesilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "غَرَفَ", "يَغْرِفُ", "kesmoq", bobMeanings.I]
    ],
    'عهد':[
      dictionaryBob("VI","تَعَاهَدَ","يَتَعَاهَدُ","ahdlashmoq"),
      dictionaryBob("IV","أَعْهَدَ","يُعْهِدُ","ahd bermoq"),
      dictionaryBob("X","اِسْتَعْهَدَ","يَسْتَعْهِدُ","ahd olmoq, shart qo‘ymoq"),
      dictionaryBob("V","تَعَهَّدَ","يَتَعَهَّدُ","e’tibor bermoq, parvarish qilmoq"),
      dictionaryBob("VIII","اِعْتَهَدَ","يَعْتَهِدُ","tez-tez borib xabar olmoq")
    ],
    'عنت':[
      dictionaryBob("II","عَنَّتَ","يُعَنِّتُ","qiyin ahvolga solmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B9%D9%86%D8%AA/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَنِتَ", "يَعْنَتُ", "buzilmoq; mashaqqatga tushmoq", bobMeanings.I],
      dictionaryBob("IV","أَعْنَتَ","يُعْنِتُ","mashaqqatga solmoq"),
      dictionaryBob("V","تَعَنَّتَ","يَتَعَنَّتُ","o‘jar bo‘lmoq, qaysarlik qilmoq")
    ],
    'عمه':[
      dictionaryBob("II","عَمَّهَ","يُعَمِّهُ","aniq aybsiz zulm qilmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "عَمَهَ", "يَعْمَهُ", "sarosimaga tushib yo‘lda tentiramoq", bobMeanings.I]
    ],
    'عمر':[
      dictionaryBob("X","اِسْتَعْمَرَ","يَسْتَعْمِرُ","obod qilmoq, mustamlaka qilmoq"),
      dictionaryBob("IV","أَعْمَرَ","يُعْمِرُ","obod qilmoq, odam bilan to‘ldirmoq"),
      dictionaryBob("V","تَعَمَّرَ","يَتَعَمَّرُ","obod bo‘lmoq, aholi bilan to‘lmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَمَرَ", "يَعْمُرُ", "uzoq umr ko‘rmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَمِرَ", "يَعْمَرُ", "uzoq umr ko‘rmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَمُرَ", "يَعْمُرُ", "obod bo‘lmoq", bobMeanings.I]
    ],
    'علن':[
      dictionaryBob("II","عَلَّنَ","يُعَلِّنُ","e’lon qilmoq"),
      dictionaryBob("X","اِسْتَعْلَنَ","يَسْتَعْلِنُ","oshkor bo‘lmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَلَنَ", "يَعْلُنُ", "oshkor qilmoq, e’lon qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَلِنَ", "يَعْلَنُ", "oshkor bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","عَالَنَ","يُعَالِنُ","ochiqchasiga qarshi chiqmoq"),
      dictionaryBob("VIII","اِعْتَلَنَ","يَعْتَلِنُ","oshkor bo‘lmoq")
    ],
    'عضل':[
      dictionaryBob("II","عَضَّلَ","يُعَضِّلُ","tug‘ishda qiynalmoq"),
      dictionaryBob("IV","أَعْضَلَ","يُعْضِلُ","tug‘ish qiyinlashmoq; (ish) og‘irlashmoq"),
      dictionaryBob("V","تَعَضَّلَ","يَتَعَضَّلُ","(kasallik) tabiblarni ojiz qoldirmoq"),
      dictionaryBob("X","اِسْتَعْضَلَ","يَسْتَعْضِلُ","qattiq va qotib qolmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَضِلَ", "يَعْضَلُ", "mushaklari katta bo‘lmoq", bobMeanings.I]
    ],
    'عزم':[
      dictionaryBob("II","عَزَّمَ","يُعَزِّمُ","(dam soluvchi) azmo o‘qimoq"),
      dictionaryBob("VIII","اِعْتَزَمَ","يَعْتَزِمُ","qat’iy niyat qilmoq, bel bog‘lamoq"),
      dictionaryBob("V","تَعَزَّمَ","يَتَعَزَّمُ","qat’iy qaror qilmoq")
    ],
    'عزل':[
      dictionaryBob("II","عَزَّلَ","يُعَزِّلُ","uy ko‘chirmoq"),
      dictionaryBob("VI","تَعَازَلَ","يَتَعَازَلُ","bir-biridan uzoqlashmoq"),
      dictionaryBob("V","تَعَزَّلَ","يَتَعَزَّلُ","chetlanmoq, yakkalanmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَزَلَ", "يَعْزِلُ", "chetlatmoq, ishdan bo‘shatmoq", bobMeanings.I],
      dictionaryBob("VII","اِنْعَزَلَ","يَنْعَزِلُ","chetga chiqmoq, uzoqlashmoq")
    ],
    'عرض':[
      dictionaryBob("VI","تَعَارَضَ","يَتَعَارَضُ","bir-biriga zid kelmoq"),
      dictionaryBob("IV","أَعْرَضَ","يُعْرِضُ","yuz o‘girmoq; ko‘rinib qolmoq"),
      dictionaryBob("X","اِسْتَعْرَضَ","يَسْتَعْرِضُ","(qo‘shinni) ko‘rikdan o‘tkazmoq"),
      dictionaryBob("V","تَعَرَّضَ","يَتَعَرَّضُ","duch kelmoq, uchramoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَرُضَ", "يَعْرُضُ", "keng bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","عَارَضَ","يُعَارِضُ","yo‘lning chetidan yurmoq"),
      dictionaryBob("VIII","اِعْتَرَضَ","يَعْتَرِضُ","e’tiroz bildirmoq, to‘sqinlik qilmoq")
    ],
    'عجل':[
      dictionaryBob("IV","أَعْجَلَ","يُعْجِلُ","buzoqli bo‘lmoq"),
      dictionaryBob("X","اِسْتَعْجَلَ","يَسْتَعْجِلُ","shoshilmoq, shoshiltirmoq"),
      dictionaryBob("II","عَجَّلَ","يُعَجِّلُ","tezlashtirmoq, shoshiltirmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَجِلَ", "يَعْجَلُ", "shoshilmoq", bobMeanings.I],
      dictionaryBob("III","عَاجَلَ","يُعَاجِلُ","shoshilib ulgurmoq, tezlik bilan ustun kelmoq")
    ],
    'عجب':[
      dictionaryBob("X","اِسْتَعْجَبَ","يَسْتَعْجِبُ","qattiq taajjublanmoq"),
      dictionaryBob("V","تَعَجَّبَ","يَتَعَجَّبُ","hayratlanmoq, taajjub qilmoq"),
      dictionaryBob("II","عَجَّبَ","يُعَجِّبُ","hayratga solmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَجِبَ", "يَعْجَبُ", "hayratlanmoq, taajjublanmoq", bobMeanings.I]
    ],
    'ظهر':[
      dictionaryBob("X","اِسْتَظْهَرَ","يَسْتَظْهِرُ","yoddan aytmoq, yodlamoq"),
      dictionaryBob("IV","أَظْهَرَ","يُظْهِرُ","ko‘rsatmoq, oshkor qilmoq"),
      dictionaryBob("II","ظَهَّرَ","يُظَهِّرُ","orqasiga yozib bermoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "ظَهَرَ", "يَظْهَرُ", "zohir bo‘lmoq, ravshan bo‘lmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ظَهِرَ", "يَظْهَرُ", "beli og‘rimoq", bobMeanings.I],
      dictionaryBob("III","ظَاهَرَ","يُظَاهِرُ","yordam bermoq, ko‘maklashmoq")
    ],
    'طهر':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "طَهُرَ", "يَطْهُرُ", "nopoklikdan pok bo‘lmoq", bobMeanings.I]
    ],
    'طمع':[
      dictionaryBob("II","طَمَّعَ","يُطَمِّعُ","umidvor qilmoq"),
      dictionaryBob("IV","أَطْمَعَ","يُطْمِعُ","umidvor qilmoq, tama uyg‘otmoq"),
      dictionaryBob("V","تَطَمَّعَ","يَتَطَمَّعُ","tama qilmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "طَمُعَ", "يَطْمُعُ", "juda ochko‘z bo‘lmoq", bobMeanings.I]
    ],
    'ضعف':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "ضَعَفَ", "يَضْعَفُ", "ikki hissa qilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "ضَعُفَ", "يَضْعُفُ", "zaiflashmoq, kasal bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","ضَاعَفَ","يُضَاعِفُ","ikki hissa qilmoq"),
      dictionaryBob("VI","تَضَاعَفَ","يَتَضَاعَفُ","ikki hissa bo‘lmoq, ko‘paymoq"),
      dictionaryBob("X","اِسْتَضْعَفَ","يَسْتَضْعِفُ","zaif deb hisoblamoq"),
      dictionaryBob("IV","أَضْعَفَ","يُضْعِفُ","zaiflashtirmoq"),
      dictionaryBob("II","ضَعَّفَ","يُضَعِّفُ","zaiflashtirmoq; ikki hissa qilmoq")
    ],
    'صلح':[
      dictionaryBob("VIII","اِصْطَلَحَ","يَصْطَلِحُ","kelishib olmoq"),
      dictionaryBob("X","اِسْتَصْلَحَ","يَسْتَصْلِحُ","tuzatishni talab qilmoq, yaroqli deb bilmoq"),
      dictionaryBob("II","صَلَّحَ","يُصَلِّحُ","tuzatmoq, yaxshilamoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "صَلَحَ", "يَصْلُحُ", "buzuqlik ketmoq, tuzalmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "صَلُحَ", "يَصْلُحُ", "yaxshi, solih bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","صَالَحَ","يُصَالِحُ","yarashmoq, sulh tuzmoq"),
      dictionaryBob("VI","تَصَالَحَ","يَتَصَالَحُ","o‘zaro yarashmoq")
    ],
    'صفح':[
      dictionaryBob("IV","أَصْفَحَ","يُصْفِحُ","ag‘darmoq; hojatidan qaytarmoq"),
      dictionaryBob("X","اِسْتَصْفَحَ","يَسْتَصْفِحُ","kechirishni so‘ramoq"),
      dictionaryBob("V","تَصَفَّحَ","يَتَصَفَّحُ","varaqlab ko‘rmoq, ko‘zdan kechirmoq"),
      dictionaryBob("VI","تَصَافَحَ","يَتَصَافَحُ","qo‘l berib ko‘rishmoq"),
      dictionaryBob("II","صَفَّحَ","يُصَفِّحُ","yassilamoq, yoymoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "صَفِحَ", "يَصْفَحُ", "(peshona) haddan tashqari kengayib ketmoq", bobMeanings.I],
      dictionaryBob("III","صَافَحَ","يُصَافِحُ","qo‘l berib ko‘rishmoq")
    ],
    'شرك':[
      dictionaryBob("II","شَرَّكَ","يُشَرِّكُ","sherik qilmoq"),
      dictionaryBob("VIII","اِشْتَرَكَ","يَشْتَرِكُ","ishtirok etmoq"),
      dictionaryBob("VI","تَشَارَكَ","يَتَشَارَكُ","sherik bo‘lmoq, birgalikda qatnashmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَرِكَ", "يَشْرَكُ", "(kavush) bandi uzilmoq", bobMeanings.I],
      dictionaryBob("III","شَارَكَ","يُشَارِكُ","sherik bo‘lmoq")
    ],
    'شبه':[
      dictionaryBob("IV","أَشْبَهَ","يُشْبِهُ","o‘xshamoq"),
      dictionaryBob("V","تَشَبَّهَ","يَتَشَبَّهُ","o‘xshashga intilmoq, taqlid qilmoq"),
      dictionaryBob("VIII","اِشْتَبَهَ","يَشْتَبِهُ","ish shubhali bo‘lib aralashib ketmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَبِهَ", "يَشْبَهُ", "o‘xshamoq", bobMeanings.I],
      dictionaryBob("II","شَبَّهَ","يُشَبِّهُ","o‘xshatmoq, qiyoslamoq"),
      dictionaryBob("III","شَابَهَ","يُشَابِهُ","o‘xshamoq")
    ],
    'سنه':[
      dictionaryBob("III","سَانَهَ","يُسَانِهُ","(xurmo) yillab hosil bermoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَنِهَ", "يَسْنَهُ", "(ovqat yoki ichimlik) o‘zgarib buzilmoq", bobMeanings.I]
    ],
    'سلف':[
      dictionaryBob("II","سَلَّفَ","يُسَلِّفُ","nonushtalik yemoq; mehmonga oldindan taom tortmoq"),
      dictionaryBob("III","سَالَفَ","يُسَالِفُ","oldinga o‘tmoq; birga yurmoq"),
      dictionaryBob("IV","أَسْلَفَ","يُسْلِفُ","o‘rta yoshdan o‘tmoq; oldindan bermoq"),
      dictionaryBob("X","اِسْتَسْلَفَ","يَسْتَسْلِفُ","qarz so‘ramoq"),
      dictionaryBob("V","تَسَلَّفَ","يَتَسَلَّفُ","qarz olmoq; salafiy bo‘lmoq"),
      dictionaryBob("VIII","اِسْتَلَفَ","يَسْتَلِفُ","qarz olmoq"),
      dictionaryBob("VI","تَسَالَفَ","يَتَسَالَفُ","ikki kishi ikki opa-singilga uylanmoq")
    ],
    'سفه':[
      dictionaryBob("II","سَفَّهَ","يُسَفِّهُ","nodonga chiqarmoq"),
      dictionaryBob("V","تَسَفَّهَ","يَتَسَفَّهُ","(shamol) to‘lg‘anmoq; o‘zini nodondek tutmoq"),
      dictionaryBob("VI","تَسَافَهَ","يَتَسَافَهُ","ahmoqlik qilmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "سَفَهَ", "يَسْفُهُ", "so‘kishuvda ustun kelmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "سَفُهَ", "يَسْفُهُ", "nodon va ahmoq bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","سَافَهَ","يُسَافِهُ","so‘kmoq, haqorat qilmoq")
    ],
    'سفك':[
      dictionaryBob("IV","أَسْفَكَ","يُسْفِكُ","to‘kmoq (qon)"),
      dictionaryBob("VII","اِنْسَفَكَ","يَنْسَفِكُ","to‘kilmoq, oqmoq"),
      dictionaryBob("II","سَفَّكَ","يُسَفِّكُ","ko‘p to‘kmoq")
    ],
    'سرح':[
      dictionaryBob("V","تَسَرَّحَ","يَتَسَرَّحُ","chiqib ketmoq"),
      dictionaryBob("VII","اِنْسَرَحَ","يَنْسَرِحُ","kiyimini yechmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَرَحَ", "يَسْرَحُ", "ertalab yo‘lga chiqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَرِحَ", "يَسْرَحُ", "ishlarida bemalol yurmoq", bobMeanings.I]
    ],
    'سخر':[
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَخَرَ", "يَسْخَرُ", "(kema) shamol bilan yurmoq", bobMeanings.I],
      dictionaryBob("V","تَسَخَّرَ","يَتَسَخَّرُ","haqsiz ishlatmoq"),
      dictionaryBob("X","اِسْتَسْخَرَ","يَسْتَسْخِرُ","mazax qilmoq"),
      dictionaryBob("II","سَخَّرَ","يُسَخِّرُ","bo‘ysundirmoq, xizmatga solmoq")
    ],
    'سبح':[
      dictionaryBob("IV","أَسْبَحَ","يُسْبِحُ","suzdirmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "سَبَحَ", "يَسْبَحُ", "suzmoq", bobMeanings.I]
    ],
    'رهب':[
      dictionaryBob("V","تَرَهَّبَ","يَتَرَهَّبُ","ibodatga berilmoq"),
      dictionaryBob("X","اِسْتَرْهَبَ","يَسْتَرْهِبُ","qo‘rqitmoq"),
      dictionaryBob("IV","أَرْهَبَ","يُرْهِبُ","qo‘rqitmoq, dahshatga solmoq"),
      dictionaryBob("II","رَهَّبَ","يُرَهِّبُ","qo‘rqitmoq")
    ],
    'رضع':[
      dictionaryBob("VI","تَرَاضَعَ","يَتَرَاضَعُ","birga emmoq"),
      dictionaryBob("VIII","اِرْتَضَعَ","يَرْتَضِعُ","emchakni so‘rmoq"),
      dictionaryBob("II","رَضَّعَ","يُرَضِّعُ","emizmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "رَضَعَ", "يَرْضِعُ", "(go‘dak) onasining emchagini so‘rmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَضِعَ", "يَرْضَعُ", "(go‘dak) onasini emmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "رَضُعَ", "يَرْضُعُ", "past va xasis bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","رَاضَعَ","يُرَاضِعُ","birga emmoq")
    ],
    'رشد':[
      dictionaryBob("II","رَشَّدَ","يُرَشِّدُ","to‘g‘ri yo‘lga boshlamoq; tejamli qilmoq"),
      dictionaryBob("X","اِسْتَرْشَدَ","يَسْتَرْشِدُ","birovdan yo‘l ko‘rsatishni so‘ramoq"),
      dictionaryBob("IV","أَرْشَدَ","يُرْشِدُ","to‘g‘ri yo‘lga boshlamoq, yo‘l ko‘rsatmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَشِدَ", "يَرْشَدُ", "to‘g‘ri yo‘l topmoq", bobMeanings.I]
    ],
    'رسل':[
      dictionaryBob("II","رَسَّلَ","يُرَسِّلُ","shoshmasdan, tartil bilan o‘qimoq"),
      dictionaryBob("V","تَرَسَّلَ","يَتَرَسَّلُ","shoshmay, muloyimlik bilan ish tutmoq"),
      dictionaryBob("X","اِسْتَرْسَلَ","يَسْتَرْسِلُ","(soch) to‘g‘ri va silliq bo‘lmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَسِلَ", "يَرْسَلُ", "(tuya) yurishi yengil bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","رَاسَلَ","يُرَاسِلُ","xat yozishmoq, xabar yuborishmoq"),
      dictionaryBob("VI","تَرَاسَلَ","يَتَرَاسَلُ","bir-biriga elchi yoki xat yubormoq")
    ],
    'ربص':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَبَصَ", "يَرْبُصُ", "kimdandir yaxshilik yoki yomonlik kelishini kutmoq", bobMeanings.I]
    ],
    'خلط':[
      dictionaryBob("VI","تَخَالَطَ","يَتَخَالَطُ","ikki narsa bir-biriga aralashmoq"),
      dictionaryBob("II","خَلَّطَ","يُخَلِّطُ","aralashtirmoq; chalkashtirmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَلَطَ", "يَخْلِطُ", "bir narsani boshqasiga qo‘shib aralashtirmoq", bobMeanings.I],
      dictionaryBob("VIII","اِخْتَلَطَ","يَخْتَلِطُ","aralashib ketmoq")
    ],
    'خدع':[
      dictionaryBob("II","خَدَّعَ","يُخَدِّعُ","aldamoq"),
      dictionaryBob("V","تَخَدَّعَ","يَتَخَدَّعُ","o‘zini aldovga urmoq"),
      dictionaryBob("VI","تَخَادَعَ","يَتَخَادَعُ","bir-birini aldamoq"),
      dictionaryBob("VIII","اِخْتَدَعَ","يَخْتَدِعُ","aldamoq"),
      dictionaryBob("VII","اِنْخَدَعَ","يَنْخَدِعُ","aldovga uchramoq, aldanmoq")
    ],
    'خبط':[
      dictionaryBob("VIII","اِخْتَبَطَ","يَخْتَبِطُ","fitnaga to‘lmoq; (daraxt bargini) qoqmoq"),
      dictionaryBob("X","اِسْتَخْبَطَ","يَسْتَخْبِطُ","nohaq urib olmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَبَطَ", "يَخْبِطُ", "o‘zini uxlash uchun yerga tashlamoq", bobMeanings.I]
    ],
    'حلق':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَلَقَ", "يَحْلُقُ", "(yelin) tortilib qisqarmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْلَقَ","يُحْلِقُ","(idishni) to‘ldirmoq"),
      dictionaryBob("V","تَحَلَّقَ","يَتَحَلَّقُ","davra qurib o‘tirmoq"),
      dictionaryBob("VIII","اِحْتَلَقَ","يَحْتَلِقُ","sochini qirmoq"),
      dictionaryBob("II","حَلَّقَ","يُحَلِّقُ","silliq qirmoq; havoda aylanib uchmoq")
    ],
    'حصر':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَصَرَ", "يَحْصُرُ", "(tuya) emchak teshigi tor bo‘lmoq", bobMeanings.I],
      dictionaryBob("VIII","اِحْتَصَرَ","يَحْتَصِرُ","(tuyani) bog‘lab qo‘ymoq"),
      dictionaryBob("III","حَاصَرَ","يُحَاصِرُ","qamal qilmoq, o‘rab olmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَصِرَ", "يَحْصَرُ", "ko‘ngli siqilmoq", bobMeanings.I]
    ],
    'حسن':[
      dictionaryBob("X","اِسْتَحْسَنَ","يَسْتَحْسِنُ","yaxshi deb bilmoq, ma’qul ko‘rmoq"),
      dictionaryBob("V","تَحَسَّنَ","يَتَحَسَّنُ","yaxshilanmoq, tuzalmoq"),
      dictionaryBob("II","حَسَّنَ","يُحَسِّنُ","yaxshilamoq, bezamoq; mukammal qilmoq"),
      dictionaryBob("III","حَاسَنَ","يُحَاسِنُ","yaxshi muomala qilmoq")
    ],
    'حرق':[
      dictionaryBob("V","تَحَرَّقَ","يَتَحَرَّقُ","(o‘t) alanga olmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَرِقَ", "يَحْرَقُ", "(narsaning) chetlari yorilmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْرَقَ","يُحْرِقُ","yoqmoq, kuydirmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَرَقَ", "يَحْرُقُ", "yoqmoq, kuydirmoq", bobMeanings.I],
      dictionaryBob("II","حَرَّقَ","يُحَرِّقُ","yoqib yubormoq, kuydirmoq")
    ],
    'حرف':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَرَفَ", "يَحْرُفُ", "chetga og‘moq; oilasi uchun kasb qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْرَفَ","يُحْرِفُ","kambag‘allikdan keyin boyimoq"),
      dictionaryBob("VII","اِنْحَرَفَ","يَنْحَرِفُ","to‘g‘ri yo‘ldan og‘ib ketmoq"),
      dictionaryBob("V","تَحَرَّفَ","يَتَحَرَّفُ","chetga burilmoq, og‘ishmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَرَفَ", "يَحْرِفُ", "teskari tomonga burmoq; savdo qilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَرُفَ", "يَحْرُفُ", "(narsa) o‘tkir, achchiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","حَارَفَ","يُحَارِفُ","kasbda sherik bo‘lmoq"),
      dictionaryBob("VIII","اِحْتَرَفَ","يَحْتَرِفُ","kasb qilib olmoq, hunar tutmoq")
    ],
    'حذر':[
      dictionaryBob("V","تَحَذَّرَ","يَتَحَذَّرُ","ehtiyot bo‘lmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AD%D8%B0%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَذِرَ", "يَحْذَرُ", "ehtiyot bo‘lmoq, hushyor bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","حَذَّرَ","يُحَذِّرُ","ogohlantirmoq, ehtiyot qilishga chaqirmoq"),
      dictionaryBob("III","حَاذَرَ","يُحَاذِرُ","bir-biridan ehtiyot bo‘lmoq")
    ],
    'حدث':[
      dictionaryBob("X","اِسْتَحْدَثَ","يَسْتَحْدِثُ","yangilik kiritmoq, yangi qilmoq"),
      dictionaryBob("IV","أَحْدَثَ","يُحْدِثُ","paydo qilmoq, yuzaga keltirmoq"),
      dictionaryBob("V","تَحَدَّثَ","يَتَحَدَّثُ","gapirmoq, so‘zlashmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَدُثَ", "يَحْدُثُ", "yangi bo‘lmoq, yosh bo‘lmoq", bobMeanings.I],
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَدَثَ", "يَحْدُثُ", "paydo bo‘lmoq, yangi bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","حَادَثَ","يُحَادِثُ","suhbatlashmoq, gaplashmoq"),
      dictionaryBob("VI","تَحَادَثَ","يَتَحَادَثُ","o‘zaro suhbatlashmoq")
    ],
    'حبط':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَبَطَ", "يَحْبِطُ", "(amal) puchga chiqmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْبَطَ","يُحْبِطُ","puchga chiqarmoq, behuda qilmoq")
    ],
    'جهد':[
      dictionaryBob("VI","تَجَاهَدَ","يَتَجَاهَدُ","g‘ayrat qilmoq"),
      dictionaryBob("IV","أَجْهَدَ","يُجْهِدُ","toliqtirmoq, charchatmoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "جَهَدَ", "يَجْهَدُ", "g‘ayrat qilmoq, jiddiy harakat qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَهِدَ", "يَجْهَدُ", "turmush qiyinlashmoq, torlashmoq", bobMeanings.I],
      dictionaryBob("VIII","اِجْتَهَدَ","يَجْتَهِدُ","qo‘lidan kelganini sarflamoq")
    ],
    'ثقف':[
      dictionaryBob("VI","تَثَاقَفَ","يَتَثَاقَفُ","bir-biri bilan bahslashmoq"),
      dictionaryBob("V","تَثَقَّفَ","يَتَثَقَّفُ","madaniyatli, bilimli bo‘lmoq"),
      dictionaryBob("II","ثَقَّفَ","يُثَقِّفُ","tuzatmoq, to‘g‘rilamoq; tarbiyalamoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "ثَقُفَ", "يَثْقُفُ", "mohir va zehnli bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","ثَاقَفَ","يُثَاقِفُ","bahslashmoq, qurol bilan olishmoq")
    ],
    'بهت':[
      dictionaryBob("VI","تَبَاهَتَ","يَتَبَاهَتُ","bir-biriga yolg‘on tuhmat qilmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَهِتَ", "يَبْهَتُ", "dalil bilan to‘xtatilib rangi o‘chmoq, garangsimoq", bobMeanings.I],
      dictionaryBob("III","بَاهَتَ","يُبَاهِتُ","tuhmat bilan qarshi olmoq")
    ],
    'بلغ':[
      dictionaryBob("V","تَبَلَّغَ","يَتَبَلَّغُ","oz narsa bilan kifoyalanmoq"),
      dictionaryBob("VI","تَبَالَغَ","يَتَبَالَغُ","(kasallik yoki g‘am) avjiga chiqmoq"),
      dictionaryBob("IV","أَبْلَغَ","يُبْلِغُ","yetkazmoq; xabar bermoq"),
      dictionaryBob("II","بَلَّغَ","يُبَلِّغُ","yetkazmoq, xabar bermoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَلُغَ", "يَبْلُغُ", "so‘zda fasih va ravon bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","بَالَغَ","يُبَالِغُ","ishda zo‘r berib haddan oshirmoq")
    ],
    'بطل':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَطُلَ", "يَبْطُلُ", "jasur bo‘lmoq, qahramonlik qilmoq", bobMeanings.I],
      dictionaryBob("II","بَطَّلَ","يُبَطِّلُ","bekor qilmoq, o‘z kuchini yo‘qotdirmoq"),
      dictionaryBob("V","تَبَطَّلَ","يَتَبَطَّلُ","bir-biriga yolg‘on aytmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَطَلَ", "يَبْطُلُ", "zoye ketmoq, yo‘qqa chiqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَطِلَ", "يَبْطَلُ", "suhbatda hazil qilmoq", bobMeanings.I]
    ],
    'بشر':[
      dictionaryBob("V","تَبَشَّرَ","يَتَبَشَّرُ","xursand bo‘lmoq"),
      dictionaryBob("II","بَشَّرَ","يُبَشِّرُ","xushxabar bermoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%A8%D8%B4%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَشَرَ", "يَبْشُرُ", "quvonmoq; terini tozalamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَشِرَ", "يَبْشَرُ", "xabardan xursand bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَشُرَ", "يَبْشُرُ", "go‘zal bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","بَاشَرَ","يُبَاشِرُ","yaqinlik qilmoq, bevosita shug‘ullanmoq"),
      dictionaryBob("IV","أَبْشَرَ","يُبْشِرُ","(yer) birinchi o‘simligini chiqarmoq; xursand bo‘lmoq"),
      dictionaryBob("VIII","اِبْتَشَرَ","يَبْتَشِرُ","ko‘chirib olmoq"),
      dictionaryBob("X","اِسْتَبْشَرَ","يَسْتَبْشِرُ","xushxabardan quvonmoq"),
      dictionaryBob("VI","تَبَاشَرَ","يَتَبَاشَرُ","bir-biriga xushxabar bermoq")
    ],
    'برز':[
      dictionaryBob("VI","تَبَارَزَ","يَتَبَارَزُ","yakkama-yakka olishmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَرِزَ", "يَبْرَزُ", "ochiq maydonga chiqmoq", bobMeanings.I],
      dictionaryBob("X","اِسْتَبْرَزَ","يَسْتَبْرِزُ","biror narsani chiqarmoq yoki chiqarishni talab qilmoq"),
      dictionaryBob("IV","أَبْرَزَ","يُبْرِزُ","chiqarmoq, ochiq ko‘rsatmoq"),
      dictionaryBob("II","بَرَّزَ","يُبَرِّزُ","ta’kidlamoq, ajratib ko‘rsatmoq"),
      dictionaryBob("V","تَبَرَّزَ","يَتَبَرَّزُ","hojatga chiqmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَرُزَ", "يَبْرُزُ", "aqli va fikri komil bo‘lmoq", bobMeanings.I],
      dictionaryBob("III","بَارَزَ","يُبَارِزُ","jang uchun qarshisiga chiqmoq, bellashmoq")
    ],
    'بدل':[
      dictionaryBob("III","بَادَلَ","يُبَادِلُ","berganiga teng narsa olib ayirboshlamoq"),
      dictionaryBob("IV","أَبْدَلَ","يُبْدِلُ","almashtirmoq, o‘rniga qo‘ymoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَدَلَ", "يَبْدُلُ", "o‘zgartirmoq, almashtirmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=1953#58a4ce"]),
      dictionaryBob("VI","تَبَادَلَ","يَتَبَادَلُ","almashmoq, navbatma-navbat qilmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَدِلَ", "يَبْدَلُ", "bo‘g‘inlari yoki qo‘l-oyoqlari og‘rimoq", bobMeanings.I]
    ],
    'بخس':[
      dictionaryBob("II","بَخَّسَ","يُبَخِّسُ","(ilik) ozg‘inlikdan kamaymoq"),
      dictionaryBob("VI","تَبَاخَسَ","يَتَبَاخَسُ","bir-birining haqini kamsitmoq")
    ],
    'رجو':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَجِيَ", "يَرْجَى", "gapdan to‘xtab qolmoq; dovdiramoq", bobMeanings.I],
      dictionaryBob("VIII","اِرْتَجَى","يَرْتَجِي","umid qilmoq"),
      dictionaryBob("II","رَجَّى","يُرَجِّي","umid bermoq, umidvor qilmoq"),
      dictionaryBob("IV","أَرْجَى","يُرْجِي","ishni kechiktirmoq"),
      dictionaryBob("V","تَرَجَّى","يَتَرَجَّى","umid qilmoq, kutmoq")
    ],
    'هلك':[
      dictionaryBob("X","اِسْتَهْلَكَ","يَسْتَهْلِكُ","sarflab tugatmoq, iste’mol qilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "هَلَكَ", "يَهْلِكُ", "halok bo‘lmoq, o‘lmoq", bobMeanings.I],
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "هَلَكَ", "يَهْلَكُ", "halok bo‘lmoq, o‘lmoq", bobMeanings.I],
      dictionaryBob("II","هَلَّكَ","يُهَلِّكُ","halok qilmoq, yo‘q qilmoq"),
      dictionaryBob("V","تَهَلَّكَ","يَتَهَلَّكُ","hayron bo‘lib aylanmoq, nima qilishni bilmay qolmoq"),
      dictionaryBob("VI","تَهَالَكَ","يَتَهَالَكُ","biror narsaga juda berilmoq, jon-jahdi bilan urinmoq"),
      dictionaryBob("VIII","اِهْتَلَكَ","يَهْتَلِكُ","o‘zini halokatga tashlamoq")
    ],
    'رغب':[
      dictionaryBob("VIII","اِرْتَغَبَ","يَرْتَغِبُ","istamoq, qiziqmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "رَغُبَ", "يَرْغُبُ", "keng bo‘lmoq, ishtahasi kuchli bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","رَغَّبَ","يُرَغِّبُ","qiziqtirmoq, rag‘batlantirmoq"),
      dictionaryBob("IV","أَرْغَبَ","يُرْغِبُ","qiziqtirmoq, biror ishni xohlashiga sabab bo‘lmoq"),
      dictionaryBob("VI","تَرَاغَبَ","يَتَرَاغَبُ","xayrli ishga ishtiyoq bildirmoq")
    ],
    'فجر':[
      dictionaryBob("VIII","اِفْتَجَرَ","يَفْتَجِرُ","gap to‘qimoq, o‘zidan chiqarib aytmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَجَرَ", "يَفْجُرُ", "ariqni yorib suvga yo‘l ochmoq, oshkora gunoh qilmoq", bobMeanings.I],
      dictionaryBob("II","فَجَّرَ","يُفَجِّرُ","suvni otilib chiqarmoq, kuchli oqizmoq"),
      dictionaryBob("III","فَاجَرَ","يُفَاجِرُ","gunoh ishda sherik bo‘lmoq"),
      dictionaryBob("IV","أَفْجَرَ","يُفْجِرُ","tong vaqtiga kirmoq, suvni yorib chiqarmoq")
    ],
    'حزن':[
      dictionaryBob("VI","تَحَازَنَ","يَتَحَازَنُ","g‘amgin bo‘lmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَزَنَ", "يَحْزُنُ", "g‘amga solmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَزُنَ", "يَحْزُنُ", "g‘adir-budur bo‘lmoq (joy haqida)", bobMeanings.I],
      dictionaryBob("II","حَزَّنَ","يُحَزِّنُ","g‘amga solmoq, qiroatda ovozini mayin qilmoq"),
      dictionaryBob("IV","أَحْزَنَ","يُحْزِنُ","xafa qilmoq, g‘amga solmoq"),
      dictionaryBob("V","تَحَزَّنَ","يَتَحَزَّنُ","birov uchun qayg‘urmoq")
    ],
    'غرق':[
      dictionaryBob("XII","اِغْرَوْرَقَ","يَغْرَوْرِقُ","yoshga to‘lmoq (ko‘z haqida)"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَرِقَ", "يَغْرَقُ", "suvga cho‘kmoq", bobMeanings.I],
      dictionaryBob("II","غَرَّقَ","يُغَرِّقُ","suvga cho‘ktirmoq"),
      dictionaryBob("III","غَارَقَ","يُغَارِقُ","yaqinlashmoq, yaqin kelmoq"),
      dictionaryBob("VIII","اِغْتَرَقَ","يَغْتَرِقُ","nafasini to‘la chiqarib yubormoq, poygada boshqalardan o‘zib ketmoq"),
      dictionaryBob("X","اِسْتَغْرَقَ","يَسْتَغْرِقُ","biror ishga butunlay berilmoq, vaqtni to‘liq olmoq")
    ],
    'ضيع':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "ضَاعَ", "يَضِيعُ", "yo‘qolmoq, zoye bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","ضَيَّعَ","يُضَيِّعُ","beparvolik qilib yo‘qotmoq, zoye qilmoq")
    ],
    'جري':[
      dictionaryBob("X","اِسْتَجْرَى","يَسْتَجْرِي","vakil qilib olmoq; yugurishni talab qilmoq"),
      dictionaryBob("VI","تَجَارَى","يَتَجَارَى","o‘zaro fikr almashmoq, munozara qilmoq"),
      dictionaryBob("II","جَرَّى","يُجَرِّي","vakil qilib olmoq"),
      dictionaryBob("III","جَارَى","يُجَارِي","hamqadam bo‘lmoq, suhbatda gapiga qo‘shilmoq"),
      dictionaryBob("IV","أَجْرَى","يُجْرِي","oqizmoq, harakatga keltirmoq, amalga oshirmoq")
    ],
    'برر':[
      dictionaryBob("VIII","اِبْتَرَّ","يَبْتَرُّ","sheriklaridan ajralib, yolg‘iz qolmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَرَّ", "يَبُرُّ", "ota-onasiga yaxshilik qilmoq, va’dasiga vafo qilmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَرَّ", "يَبِرُّ", "qabul bo‘lmoq (haj haqida)", bobMeanings.I],
      dictionaryBob("II","بَرَّرَ","يُبَرِّرُ","o‘z ishini oqlamoq, asos keltirmoq"),
      dictionaryBob("IV","أَبَرَّ","يُبِرُّ","qasamini rost chiqarmoq, ishi bilan yaxshilik izlamoq"),
      dictionaryBob("VI","تَبَارَّ","يَتَبَارُّ","bir-biriga yaxshilik qilmoq")
    ],
    'قلب':[
      dictionaryBob("V","تَقَلَّبَ","يَتَقَلَّبُ","u yoq-bu yoqqa o‘girilmoq, bir holatdan boshqasiga o‘tmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "قَلَبَ", "يَقْلِبُ", "ag‘darmoq, teskari qilmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَلِبَ", "يَقْلَبُ", "labi bo‘shashib, ichki qismi ko‘rinib qolmoq", bobMeanings.I],
      dictionaryBob("II","قَلَّبَ","يُقَلِّبُ","u-bu tomonga aylantirmoq, har tomonlama o‘rganmoq"),
      dictionaryBob("IV","أَقْلَبَ","يُقْلِبُ","nonning ichki tomoni pishishi uchun uni ag‘darmoq")
    ],
    'سبق':[
      dictionaryBob("VI","تَسَابَقَ","يَتَسَابَقُ","o‘zaro bellashmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "سَبَقَ", "يَسْبِقُ", "o‘zib ketmoq, oldin kelmoq", bobMeanings.I],
      dictionaryBob("II","سَبَّقَ","يُسَبِّقُ","otlarni poygaga qo‘ymoq"),
      dictionaryBob("III","سَابَقَ","يُسَابِقُ","musobaqalashmoq, o‘zishga urinmoq"),
      dictionaryBob("IV","أَسْبَقَ","يُسْبِقُ","ishga ertaroq kirishmoq")
    ],
    'فرق':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "فَرِقَ", "يَفْرَقُ", "ajratmoq (toifa)", bobMeanings.I],
      dictionaryBob("II","فَرَّقَ","يُفَرِّقُ","ajratmoq, farq qilmoq"),
      dictionaryBob("III","فَارَقَ","يُفَارِقُ","ajralmoq, ayrilmoq"),
      dictionaryBob("IV","أَفْرَقَ","يُفْرِقُ","tuzalmoq, ayrilmoq"),
      dictionaryBob("VII","اِنْفَرَقَ","يَنْفَرِقُ","ikkiga bo‘linmoq, yorilmoq"),
      dictionaryBob("VIII","اِفْتَرَقَ","يَفْتَرِقُ","ajralmoq, bo‘linmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَرَقَ", "يَفْرُقُ", "ajratmoq, bo‘lmoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَرَقَ", "يَفْرِقُ", "ajratmoq, farqlamoq", bobMeanings.I],
      dictionaryBob("VI","تَفَارَقَ","يَتَفَارَقُ","bir-biridan ajralmoq")
    ],
    'تلو':[
      dictionaryBob("X","اِسْتَتْلَى","يَسْتَتْلِي","o‘qib berishini yoki ergashishini so‘ramoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "تَلَى", "يَتْلِي", "izidan bormoq, ergashmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "تَلِيَ", "يَتْلَى", "ortda qolmoq, qolib ketmoq", bobMeanings.I],
      dictionaryBob("II","تَلَّى","يُتَلِّي","ketidan qo‘shmoq, ergashtirmoq"),
      dictionaryBob("III","تَالَى","يُتَالِي","birovga qo‘shilib ish qilmoq yoki kuylamoq"),
      dictionaryBob("IV","أَتْلَى","يُتْلِي","ergashtirmoq, ketidan jo‘natmoq"),
      dictionaryBob("V","تَتَلَّى","يَتَتَلَّى","izidan quvmoq, izma-iz kuzatmoq"),
      dictionaryBob("VI","تَتَالَى","يَتَتَالَى","ketma-ket kelmoq")
    ],
    'دعو':[
      dictionaryBob("X","اِسْتَدْعَى","يَسْتَدْعِي","chaqirtirmoq, kelishini talab qilmoq"),
      dictionaryBob("II","دَعَّى","يُدَعِّي","yelinda ozgina sut qoldirmoq"),
      dictionaryBob("III","دَاعَى","يُدَاعِي","topishmoq aytishmoq"),
      dictionaryBob("V","تَدَعَّى","يَتَدَعَّى","aza nolalarini ohang bilan aytmoq"),
      dictionaryBob("VI","تَدَاعَى","يَتَدَاعَى","bir-birini chaqirmoq, qulash arafasida qolmoq"),
      dictionaryBob("VII","اِنْدَعَى","يَنْدَعِي","chaqiriqqa javob bermoq"),
      dictionaryBob("VIII","اِدَّعَى","يَدَّعِي","da’vo qilmoq")
    ],
    'حسب':[
      dictionaryBob("VIII","اِحْتَسَبَ","يَحْتَسِبُ","savobini Allohdan kutmoq, taxmin qilmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "حَسَبَ", "يَحْسُبُ", "sanamoq, hisoblamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "حَسِبَ", "يَحْسَبُ", "deb o‘ylamoq, taxmin qilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَسُبَ", "يَحْسُبُ", "nasli sharafli, xulqi yaxshi bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","حَسَّبَ","يُحَسِّبُ","birovning nasabi va fazilatlarini oshkor qilib sanamoq"),
      dictionaryBob("IV","أَحْسَبَ","يُحْسِبُ","kifoya qilmoq, yetarlicha bermoq"),
      dictionaryBob("V","تَحَسَّبَ","يَتَحَسَّبُ","mohiyatini bilishga urinmoq"),
      dictionaryBob("VI","تَحَاسَبَ","يَتَحَاسَبُ","o‘zaro hisob-kitob qilmoq")
    ],
    'بقي':[
      dictionaryBob("X","اِسْتَبْقَى","يَسْتَبْقِي","saqlanib qolishini istamoq, olib qolmoq"),
      dictionaryBob("II","بَقَّى","يُبَقِّي","qoldirmoq, o‘z holiga qo‘ymoq"),
      dictionaryBob("IV","أَبْقَى","يُبْقِي","saqlab qolmoq, o‘z holida qoldirmoq"),
      dictionaryBob("V","تَبَقَّى","يَتَبَقَّى","ortib qolmoq")
    ],
    'طلق':[
      dictionaryBob("X","اِسْتَطْلَقَ","يَسْتَطْلِقُ","bo‘shatishni yoki ozod qilishni so‘ramoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "طَلَقَ", "يَطْلُقُ", "bog‘dan bo‘shamoq, nikohdan chiqmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "طَلِقَ", "يَطْلَقُ", "uzoqlashmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "طَلُقَ", "يَطْلُقُ", "ravon gapira olmoq, yuzi ochilmoq", bobMeanings.I],
      dictionaryBob("IV","أَطْلَقَ","يُطْلِقُ","bo‘shatmoq, ozod qilmoq"),
      dictionaryBob("V","تَطَلَّقَ","يَتَطَلَّقُ","to‘xtamay tez o‘tib ketmoq"),
      dictionaryBob("VII","اِنْطَلَقَ","يَنْطَلِقُ","yo‘lga chiqmoq, bir ishni boshlab yubormoq"),
      dictionaryBob("VIII","اِطَّلَقَ","يَطَّلِقُ","ko‘ngli ochilmoq")
    ],
    'حفظ':[
      dictionaryBob("X","اِسْتَحْفَظَ","يَسْتَحْفِظُ","saqlab berishni so‘ramoq, saqlashni ishonib topshirmoq"),
      dictionaryBob("IV","أَحْفَظَ","يُحْفِظُ","g‘azablantirmoq; yod oldirmoq"),
      dictionaryBob("II","حَفَّظَ","يُحَفِّظُ","yodlatmoq"),
      dictionaryBob("V","تَحَفَّظَ","يَتَحَفَّظُ","ehtiyot bo‘lmoq, astoydil yodlamoq"),
      dictionaryBob("VIII","اِحْتَفَظَ","يَحْتَفِظُ","asramoq, o‘zida saqlab qolmoq")
    ],
    'عذب':[
      dictionaryBob("XII","اِعْذَوْذَبَ","يَعْذَوْذِبُ","chuchuklashmoq, ichishga yoqimli bo‘lmoq"),
      dictionaryBob("V","تَعَذَّبَ","يَتَعَذَّبُ","azob chekmoq, jazolanmoq").concat(["https://arabiclexicon.hawramani.com/?p=309#eb1ec9"]),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَذَبَ", "يَعْذِبُ", "tiyilmoq, tashlamoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَذُبَ", "يَعْذُبُ", "chuchuk yoki yoqimli bo‘lmoq (suv yoki taom)", bobMeanings.I],
      dictionaryBob("IV","أَعْذَبَ","يُعْذِبُ","suvni ichishga yaroqli va chuchuk qilmoq"),
      dictionaryBob("VIII","اِعْتَذَبَ","يَعْتَذِبُ","sallasining ikki uchini orqaga osiltirmoq"),
      dictionaryBob("X","اِسْتَعْذَبَ","يَسْتَعْذِبُ","chuchuk suv izlamoq, mazasi yoqimli deb topmoq")
    ],
    'عفو':[
      dictionaryBob("III","عَافَى","يُعَافِي","sog‘aytirmoq, darddan xalos etmoq")
    ],
    'وجد':[
      dictionaryBob("VI","تَوَاجَدَ","يَتَوَاجَدُ","bir joyda to‘planmoq, ichki tuyg‘usini namoyon qilmoq"),
      dictionaryBob("IV","أَوْجَدَ","يُوجِدُ","vujudga keltirmoq, topishga muyassar qilmoq"),
      dictionaryBob("V","تَوَجَّدَ","يَتَوَجَّدُ","qayg‘urmoq, sevmoq")
    ],
    'بصر':[
      dictionaryBob("X","اِسْتَبْصَرَ","يَسْتَبْصِرُ","atroflicha anglamoq, ravshan bo‘lmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "بَصَرَ", "يَبْصُرُ", "bir narsaga tikilib qaramoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "بَصِرَ", "يَبْصَرُ", "ko‘rmoq, payqamoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَصُرَ", "يَبْصُرُ", "ko‘ra olmoq, bir narsadan xabardor bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","بَصَّرَ","يُبَصِّرُ","anglatmoq, tushuntirmoq"),
      dictionaryBob("III","بَاصَرَ","يُبَاصِرُ","uzoqdan nazar solmoq"),
      dictionaryBob("V","تَبَصَّرَ","يَتَبَصَّرُ","diqqat bilan qarab anglab yetmoq"),
      dictionaryBob("VI","تَبَاصَرَ","يَتَبَاصَرُ","bir-birini ko‘rmoq")
    ],
    'قول':[
      dictionaryBob("VI","تَقَاوَلَ","يَتَقَاوَلُ","biror ish ustida o‘zaro muzokara qilmoq"),
      dictionaryBob("II","قَوَّلَ","يُقَوِّلُ","aytmagan gapini birovga nisbat bermoq"),
      dictionaryBob("III","قَاوَلَ","يُقَاوِلُ","muzokara qilmoq, haq evaziga ish topshirmoq"),
      dictionaryBob("IV","أَقْوَلَ","يُقْوِلُ","birov aytmagan gapni uning nomidan aytmoq, gapni aytishni o‘rgatmoq"),
      dictionaryBob("V","تَقَوَّلَ","يَتَقَوَّلُ","birovning nomidan yolg‘on gap to‘qimoq")
    ],
    'قوم':[
      dictionaryBob("X","اِسْتَقَامَ","يَسْتَقِيمُ","to‘g‘ri bo‘lmoq, to‘g‘ri yo‘l tutmoq"),
      dictionaryBob("II","قَوَّمَ","يُقَوِّمُ","to‘g‘rilamoq, qiymatini belgilamoq"),
      dictionaryBob("III","قَاوَمَ","يُقَاوِمُ","qarshilik ko‘rsatmoq"),
      dictionaryBob("V","تَقَوَّمَ","يَتَقَوَّمُ","to‘g‘rilanmoq, rostlanmoq"),
      dictionaryBob("VI","تَقَاوَمَ","يَتَقَاوَمُ","bir-biriga qarshilik qilmoq")
    ],
    'امر':[
      dictionaryBob("X","اِسْتَأْمَرَ","يَسْتَأْمِرُ","fikrini yoki buyruq berishini so‘ramoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَمِرَ", "يَأْمَرُ", "amir bo‘lmoq, ko‘paymoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "أَمُرَ", "يَأْمُرُ", "amir bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","أَمَّرَ","يُؤَمِّرُ","amir qilib tayinlamoq, chegara belgisi qo‘ymoq"),
      dictionaryBob("III","آمَرَ","يُؤَامِرُ","birov bilan maslahatlashmoq"),
      dictionaryBob("IV","آمَرَ","يُؤْمِرُ","naslini yoki chorvasini ko‘paytirmoq"),
      dictionaryBob("V","تَأَمَّرَ","يَتَأَمَّرُ","amir bo‘lmoq, boshqaruvni o‘z zimmasiga olmoq"),
      dictionaryBob("VI","تَآمَرَ","يَتَآمَرُ","o‘zaro maslahatlashmoq, til biriktirmoq"),
      dictionaryBob("VIII","اِئْتَمَرَ","يَأْتَمِرُ","bir-biri bilan maslahatlashmoq, buyruqqa amal qilmoq")
    ],
    'ظلم':[
      dictionaryBob("VIII","اِظَّلَمَ","يَظَّلِمُ","zulmga chidamoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ظَلِمَ", "يَظْلَمُ", "qorong‘ilashmoq (tun)", bobMeanings.I],
      dictionaryBob("II","ظَلَّمَ","يُظَلِّمُ","birovni zulmda ayblamoq"),
      dictionaryBob("III","ظَالَمَ","يُظَالِمُ","birovga zulm qilmoq"),
      dictionaryBob("V","تَظَلَّمَ","يَتَظَلَّمُ","zulmdan shikoyat qilmoq"),
      dictionaryBob("VI","تَظَالَمَ","يَتَظَالَمُ","bir-biriga zulm qilmoq"),
      dictionaryBob("VII","اِنْظَلَمَ","يَنْظَلِمُ","zulmga duch kelmoq, zulmga chidamoq")
    ],
    'طعم':[
      dictionaryBob("X","اِسْتَطْعَمَ","يَسْتَطْعِمُ","ovqat so‘ramoq, ta’mini tatib ko‘rmoq"),
      dictionaryBob("II","طَعَّمَ","يُطَعِّمُ","emlamoq, novdani payvand qilmoq"),
      dictionaryBob("III","طَاعَمَ","يُطَاعِمُ","birov bilan birga ovqatlanmoq"),
      dictionaryBob("IV","أَطْعَمَ","يُطْعِمُ","ovqat bermoq, yedirmoq"),
      dictionaryBob("V","تَطَعَّمَ","يَتَطَعَّمُ","yemoq, tatib ko‘rmoq"),
      dictionaryBob("VI","تَطَاعَمَ","يَتَطَاعَمُ","birga ovqatlanmoq"),
      dictionaryBob("VIII","اِطَّعَمَ","يَطَّعِمُ","shirin ta’mga kirmoq (meva)")
    ],
    'رجع':[
      dictionaryBob("X","اِسْتَرْجَعَ","يَسْتَرْجِعُ","bir narsani qaytarib olmoq, musibatda istirjo aytmoq"),
      dictionaryBob("II","رَجَّعَ","يُرَجِّعُ","ovozini takrorlamoq, ohangini qaytarmoq"),
      dictionaryBob("III","رَاجَعَ","يُرَاجِعُ","qayta ko‘rib chiqmoq, tekshirmoq"),
      dictionaryBob("IV","أَرْجَعَ","يُرْجِعُ","musibatda «Biz Allohnikimiz va Unga qaytamiz» demoq"),
      dictionaryBob("V","تَرَجَّعَ","يَتَرَجَّعُ","ovozini qaytarmoq, musibatda istirjo aytmoq"),
      dictionaryBob("VIII","اِرْتَجَعَ","يَرْتَجِعُ","taloqdan keyin xotinini nikohiga qaytarmoq")
    ],
    'خوف':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَافَ", "يَخَافُ", "qo‘rqmoq", bobMeanings.I].concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%AE%D8%A7%D9%81/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("II","خَوَّفَ","يُخَوِّفُ","qo‘rqitmoq"),
      dictionaryBob("IV","أَخَافَ","يُخِيفُ","qo‘rqitmoq"),
      dictionaryBob("V","تَخَوَّفَ","يَتَخَوَّفُ","xavotir olmoq, qo‘rqmoq"),
      dictionaryBob("III","خَاوَفَ","يُخَاوِفُ","bir-birini qo‘rqitmoq")
    ],
    'نذر':[
      dictionaryBob("VI","تَنَاذَرَ","يَتَنَاذَرُ","bir-birini xavfdan ogohlantirmoq"),
      dictionaryBob("II","نَذَّرَ","يُنَذِّرُ","nazr qilmoq, e’tiqod bildirmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَذَرَ", "يَنْذِرُ", "nazr qilmoq, o‘z zimmasiga olmoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "نَذِرَ", "يَنْذَرُ", "xabardor bo‘lib ehtiyotlanmoq", bobMeanings.I]
    ],
    'فسق':[
      dictionaryBob("VII","اِنْفَسَقَ","يَنْفَسِقُ","po‘stidan chiqmoq (pishgan xurmo)"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "فَسَقَ", "يَفْسِقُ", "itoatdan chiqmoq, fisq qilmoq", bobMeanings.I],
      dictionaryBob("II","فَسَّقَ","يُفَسِّقُ","birovni fosiq deb hisoblamoq")
    ],
    'غفر':[
      dictionaryBob("IV","أَغْفَرَ","يُغْفِرُ","oq sochni bo‘yoq bilan berkitmoq"),
      dictionaryBob("II","غَفَّرَ","يُغَفِّرُ","yopmoq, berkitmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَفِرَ", "يَغْفَرُ", "jarohat qayta ochilmoq", bobMeanings.I]
    ],
    'كره':[
      dictionaryBob("X","اِسْتَكْرَهَ","يَسْتَكْرِهُ","xush ko‘rmaslik, biror ishga majburlamoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "كَرُهَ", "يَكْرُهُ", "yoqimsiz bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","كَرَّهَ","يُكَرِّهُ","birovga biror narsani yoqimsiz qilib ko‘rsatmoq"),
      dictionaryBob("IV","أَكْرَهَ","يُكْرِهُ","majburlamoq"),
      dictionaryBob("V","تَكَرَّهَ","يَتَكَرَّهُ","yoqtirmaslik, istamaslik"),
      dictionaryBob("VI","تَكَارَهَ","يَتَكَارَهُ","xush ko‘rmaslik, istamay bajarmoq")
    ],
    'عرف':[
      dictionaryBob("X","اِسْتَعْرَفَ","يَسْتَعْرِفُ","o‘zini tanishtirmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَرِفَ", "يَعْرَفُ", "atir ishlatishni tark etmoq", bobMeanings.I],
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَرَفَ", "يَعْرُفُ", "jamoani boshqarmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "عَرُفَ", "يَعْرُفُ", "jamoa boshlig‘i bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","عَرَّفَ","يُعَرِّفُ","tanishtirmoq, ta’riflamoq"),
      dictionaryBob("IV","أَعْرَفَ","يُعْرِفُ","xushbo‘y bo‘lmoq (taom)"),
      dictionaryBob("V","تَعَرَّفَ","يَتَعَرَّفُ","tanishmoq, surishtirib bilmoq"),
      dictionaryBob("VI","تَعَارَفَ","يَتَعَارَفُ","bir-biri bilan tanishmoq"),
      dictionaryBob("VIII","اِعْتَرَفَ","يَعْتَرِفُ","tan olmoq, iqror bo‘lmoq")
    ],
    'هبط':[
      dictionaryBob("VII","اِنْهَبَطَ","يَنْهَبِطُ","pasaymoq, kamaymoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَبَطَ", "يَهْبُطُ", "tushmoq, pastga tushmoq", bobMeanings.I].concat(["https://arabiclexicon.hawramani.com/?p=3091#49ef25"]),
      dictionaryBob("II","هَبَّطَ","يُهَبِّطُ","tushirmoq, pasaytirmoq"),
      dictionaryBob("IV","أَهْبَطَ","يُهْبِطُ","pastga tushirmoq"),
      dictionaryBob("V","تَهَبَّطَ","يَتَهَبَّطُ","asta-sekin pastga tushmoq")
    ],
    'وصل':[
      dictionaryBob("X","اِسْتَوْصَلَ","يَسْتَوْصِلُ","sochiga boshqa soch ulashni so‘ramoq"),
      dictionaryBob("II","وَصَّلَ","يُوَصِّلُ","ulab chiqmoq, yetkazib bermoq"),
      dictionaryBob("III","وَاصَلَ","يُوَاصِلُ","aloqani davom ettirmoq, uzluksiz davom ettirmoq"),
      dictionaryBob("IV","أَوْصَلَ","يُوصِلُ","yetkazmoq, eltmoq"),
      dictionaryBob("V","تَوَصَّلَ","يَتَوَصَّلُ","yo‘lini topib yetib bormoq, erishmoq"),
      dictionaryBob("VI","تَوَاصَلَ","يَتَوَاصَلُ","o‘zaro aloqa qilmoq, ketma-ket davom etmoq"),
      dictionaryBob("VIII","اِتَّصَلَ","يَتَّصِلُ","tutashmoq, bog‘lanmoq")
    ],
    'قطع':[
      dictionaryBob("X","اِسْتَقْطَعَ","يَسْتَقْطِعُ","yer ajratib berishni so‘ramoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "قَطِعَ", "يَقْطَعُ", "qo‘li tanasidan uzilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "قَطُعَ", "يَقْطُعُ", "gapira olmay qolmoq", bobMeanings.I],
      dictionaryBob("II","قَطَّعَ","يُقَطِّعُ","bo‘laklarga kesmoq, parchalamoq"),
      dictionaryBob("III","قَاطَعَ","يُقَاطِعُ","aloqani uzmoq, gapini bo‘lmoq"),
      dictionaryBob("IV","أَقْطَعَ","يُقْطِعُ","birovga yer ajratib bermoq"),
      dictionaryBob("VI","تَقَاطَعَ","يَتَقَاطَعُ","o‘zaro aloqani uzmoq, kesishmoq"),
      dictionaryBob("VII","اِنْقَطَعَ","يَنْقَطِعُ","uzilmoq, to‘xtamoq"),
      dictionaryBob("VIII","اِقْتَطَعَ","يَقْتَطِعُ","bir qismini ajratib olmoq")
    ],
    'ظنن':[
      dictionaryBob("V","تَظَنَّنَ","يَتَظَنَّنُ","gumon qilmoq"),
      dictionaryBob("IV","أَظَنَّ","يُظِنُّ","birovda gumon uyg‘otmoq")
    ],
    'خشي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَشَى", "يَخْشِي", "qo‘rqishda ustun kelmoq", bobMeanings.I],
      dictionaryBob("II","خَشَّى","يُخَشِّي","qo‘rqitmoq"),
      dictionaryBob("III","خَاشَى","يُخَاشِي","tark etishmoq; qo‘rqishda bellashmoq"),
      dictionaryBob("VIII","اِخْتَشَى","يَخْتَشِي","qo‘rqmoq, hayiqmoq"),
      dictionaryBob("V","تَخَشَّى","يَتَخَشَّى","qo‘rqmoq, cho‘chimoq")
    ],
    'ذبح':[
      dictionaryBob("VIII","اِذَّبَحَ","يَذَّبِحُ","so‘yish uchun jonliq olmoq"),
      dictionaryBob("VI","تَذَابَحَ","يَتَذَابَحُ","bir-birini so‘ymoq")
    ],
    'وعد':[
      dictionaryBob("VIII","اِتَّعَدَ","يَتَّعِدُ","va’dani qabul qilmoq, va’daga ishonmoq"),
      dictionaryBob("V","تَوَعَّدَ","يَتَوَعَّدُ","tahdid qilmoq")
    ],
    'تبع':[
      dictionaryBob("VI","تَتَابَعَ","يَتَتَابَعُ","ketma-ket kelmoq, birin-ketin yuz bermoq"),
      dictionaryBob("X","اِسْتَتْبَعَ","يَسْتَتْبِعُ","izidan ergashishni so‘ramoq"),
      dictionaryBob("III","تَابَعَ","يُتَابِعُ","kuzatib bormoq, ketma-ket bajarmoq"),
      dictionaryBob("V","تَتَبَّعَ","يَتَتَبَّعُ","izidan kuzatmoq, sinchiklab o‘rganmoq")
    ],
    'سلم':[
      dictionaryBob("VIII","اِسْتَلَمَ","يَسْتَلِمُ","qabul qilib olmoq, Hajarul asvadga qo‘l tekkizmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَلِمَ", "يَسْلَمُ", "ofatlardan omon qolmoq", bobMeanings.I],
      dictionaryBob("X","اِسْتَسْلَمَ","يَسْتَسْلِمُ","bo‘ysunmoq, taslim bo‘lmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "سَلَمَ", "يَسْلِمُ", "terini salam daraxti bilan oshlamoq", bobMeanings.I],
      dictionaryBob("III","سَالَمَ","يُسَالِمُ","sulh qilmoq, tinchlikka kelishmoq"),
      dictionaryBob("V","تَسَلَّمَ","يَتَسَلَّمُ","qabul qilib olmoq, o‘ziga topshirilgan narsani olmoq"),
      dictionaryBob("VI","تَسَالَمَ","يَتَسَالَمُ","bir-biri bilan yarashmoq")
    ],
    'هجر':[
      dictionaryBob("VI","تَهَاجَرَ","يَتَهَاجَرُ","bir-biri bilan aloqani uzmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "هَجَرَ", "يَهْجُرُ", "tark etmoq, yuz o‘girmoq", bobMeanings.I],
      dictionaryBob("II","هَجَّرَ","يُهَجِّرُ","aholini boshqa joyga ko‘chirmoq"),
      dictionaryBob("IV","أَهْجَرَ","يُهْجِرُ","bema’ni gapirmoq, jazirama paytida yo‘l yurmoq"),
      dictionaryBob("V","تَهَجَّرَ","يَتَهَجَّرُ","jaziramada yo‘l yurmoq, muhojirlarga o‘xshamoq")
    ],
    'ثبت':[
      dictionaryBob("V","تَثَبَّتَ","يَتَثَبَّتُ","shoshmay tekshirib, ishonch hosil qilmoq"),
      dictionaryBob("X","اِسْتَثْبَتَ","يَسْتَثْبِتُ","ishda shoshmay, tekshirib ish ko‘rmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "ثَبَتَ", "يَثْبُتُ", "barqaror turmoq, sobit bo‘lmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "ثَبُتَ", "يَثْبُتُ", "vazmin va qat’iyatli bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَثْبَتَ","يُثْبِتُ","isbotlamoq, qayd etmoq, mahkamlab qo‘ymoq")
    ],
    'فسد':[
      dictionaryBob("III","فَاسَدَ","يُفَاسِدُ","o‘z qavmiga yomonlik qilib, ularni o‘ziga qarshi buzmoq"),
      dictionaryBob("X","اِسْتَفْسَدَ","يَسْتَفْسِدُ","buzishga urinmoq, buzilgan deb bilmoq"),
      dictionaryBob("II","فَسَّدَ","يُفَسِّدُ","buzmoq"),
      dictionaryBob("VI","تَفَاسَدَ","يَتَفَاسَدُ","aloqani uzmoq, bir-biridan yuz o‘girmoq")
    ],
    'حرم':[
      dictionaryBob("X","اِسْتَحْرَمَ","يَسْتَحْرِمُ","harom deb bilmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "حَرَمَ", "يَحْرِمُ", "mahrum qilmoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَرُمَ", "يَحْرُمُ", "harom yoki taqiqlangan bo‘lmoq", bobMeanings.I],
      dictionaryBob("IV","أَحْرَمَ","يُحْرِمُ","haj yoki umra uchun ehromga kirmoq"),
      dictionaryBob("V","تَحَرَّمَ","يَتَحَرَّمُ","panohda o‘zini himoya qilmoq"),
      dictionaryBob("VIII","اِحْتَرَمَ","يَحْتَرِمُ","hurmat qilmoq, e’zozlamoq")
    ],
    'قضي':[
      dictionaryBob("X","اِسْتَقْضَى","يَسْتَقْضِي","qozi tayinlamoq, hukm chiqarishni so‘ramoq"),
      dictionaryBob("II","قَضَّى","يُقَضِّي","ishni bitirmoq, qozi qilib tayinlamoq"),
      dictionaryBob("III","قَاضَى","يُقَاضِي","sudlashmoq, kelishuv tuzmoq"),
      dictionaryBob("V","تَقَضَّى","يَتَقَضَّى","tugamoq, o‘tib ketmoq"),
      dictionaryBob("VI","تَقَاضَى","يَتَقَاضَى","haqini talab qilmoq yoki olmoq"),
      dictionaryBob("VII","اِنْقَضَى","يَنْقَضِي","tugamoq, muddati o‘tmoq"),
      dictionaryBob("VIII","اِقْتَضَى","يَقْتَضِي","talab qilmoq, taqozo qilmoq")
    ],
    'وسع':[
      dictionaryBob("X","اِسْتَوْسَعَ","يَسْتَوْسِعُ","kengaymoq, kengroq bo‘lishini so‘ramoq"),
      ["I · 3-bob", "فَعَلَ", "يَفْعَلُ", "وَسَعَ", "يَوْسَعُ", "rizqini keng qilmoq, mo‘l rizq bermoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "وَسُعَ", "يَوْسُعُ", "keng bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","وَسَّعَ","يُوَسِّعُ","kengaytirmoq, keng qilmoq"),
      dictionaryBob("IV","أَوْسَعَ","يُوسِعُ","keng qilmoq, rizqini mo‘l qilmoq"),
      dictionaryBob("V","تَوَسَّعَ","يَتَوَسَّعُ","kengaymoq, ko‘lamini oshirmoq"),
      dictionaryBob("VIII","اِتَّسَعَ","يَتَّسِعُ","kengaymoq, ko‘proq narsani sig‘dirmoq")
    ],
    'خلف':[
      dictionaryBob("X","اِسْتَخْلَفَ","يَسْتَخْلِفُ","o‘rinbosar qilib tayinlamoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "خَلَفَ", "يَخْلُفُ", "birovning o‘rnini egallamoq", bobMeanings.I],
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَلِفَ", "يَخْلَفُ", "bir yonga og‘moq, homilador bo‘lmoq (tuya)", bobMeanings.I],
      dictionaryBob("II","خَلَّفَ","يُخَلِّفُ","ortda qoldirmoq, o‘z o‘rniga qo‘ymoq"),
      dictionaryBob("III","خَالَفَ","يُخَالِفُ","qarshi chiqmoq, boshqacha ish tutmoq"),
      dictionaryBob("V","تَخَلَّفَ","يَتَخَلَّفُ","ortda qolmoq, kechikmoq"),
      dictionaryBob("VI","تَخَالَفَ","يَتَخَالَفُ","bir-biriga zid kelmoq")
    ],
    'نسخ':[
      dictionaryBob("X","اِسْتَنْسَخَ","يَسْتَنْسِخُ","nusxa ko‘chirishni so‘ramoq, nusxasini yaratmoq"),
      dictionaryBob("III","نَاسَخَ","يُنَاسِخُ","nusxa ko‘chirishda birov bilan bellashmoq"),
      dictionaryBob("VI","تَنَاسَخَ","يَتَنَاسَخُ","biri ikkinchisining o‘rnini egallamoq, navbat bilan almashmoq"),
      dictionaryBob("VIII","اِنْتَسَخَ","يَنْتَسِخُ","nusxa ko‘chirmoq")
    ],
    'فصل':[
      dictionaryBob("VII","اِنْفَصَلَ","يَنْفَصِلُ","ajralmoq, ajrab chiqmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "فَصَلَ", "يَفْصُلُ", "ajralib chiqmoq", bobMeanings.I],
      dictionaryBob("III","فَاصَلَ","يُفَاصِلُ","sherikdan ajralib shirkatni bekor qilmoq"),
      dictionaryBob("VIII","اِفْتَصَلَ","يَفْتَصِلُ","(ayol) bolasini sutdan ajratmoq"),
      dictionaryBob("II","فَصَّلَ","يُفَصِّلُ","ajratib chiqmoq, batafsil bayon qilmoq")
    ],
    'قبض':[
      dictionaryBob("VIII","اِقْتَبَضَ","يَقْتَبِضُ","olmoq, qabul qilib olmoq"),
      dictionaryBob("IV","أَقْبَضَ","يُقْبِضُ","egalik qilishga imkon bermoq"),
      dictionaryBob("II","قَبَّضَ","يُقَبِّضُ","burishtirmoq, qisqartirmoq (masalan, olov terini)"),
      dictionaryBob("III","قَابَضَ","يُقَابِضُ","bir-biridan o‘z haqini olmoq"),
      dictionaryBob("V","تَقَبَّضَ","يَتَقَبَّضُ","tirishmoq, burishmoq"),
      dictionaryBob("VI","تَقَابَضَ","يَتَقَابَضُ","oldi-sotdida har biri o‘z haqini olmoq"),
      dictionaryBob("VII","اِنْقَبَضَ","يَنْقَبِضُ","qisilmoq, tortilmoq")
    ],
    'مرر':[
      dictionaryBob("III","مَارَّ","يُمَارُّ","qarshilik qilmoq"),
      dictionaryBob("IV","أَمَرَّ","يُمِرُّ","achchiq bo‘lmoq"),
      dictionaryBob("X","اِسْتَمَرَّ","يَسْتَمِرُّ","davom etmoq, uzluksiz kechmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "مَرَّ", "يَمَرُّ", "achchiq bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","مَرَّرَ","يُمَرِّرُ","o‘tkazmoq, uzatmoq (to‘p)"),
      dictionaryBob("VIII","اِمْتَرَّ","يَمْتَرُّ","yonidan o‘tmoq")
    ],
    'لبث':[
      dictionaryBob("X","اِسْتَلْبَثَ","يَسْتَلْبِثُ","kechikmoq yoki birovdan kutishini so‘ramoq"),
      dictionaryBob("II","لَبَّثَ","يُلَبِّثُ","kutmoq, birovni kuttirmoq"),
      dictionaryBob("IV","أَلْبَثَ","يُلْبِثُ","birovni ushlab turmoq, kutishga majbur qilmoq"),
      dictionaryBob("V","تَلَبَّثَ","يَتَلَبَّثُ","bir joyda qolmoq, ushlanib turmoq")
    ],
    'ترك':[
      dictionaryBob("VIII","اِتَّرَكَ","يَتَّرِكُ","tark etmoq, qoldirmoq"),
      dictionaryBob("II","تَرَّكَ","يُتَرِّكُ","turkchalashtirmoq"),
      dictionaryBob("VI","تَتَارَكَ","يَتَتَارَكُ","ishni o‘zaro tark etmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "تَرِكَ", "يَتْرَكُ", "turmushga chiqmagan yoshi katta ayolga uylanmoq", bobMeanings.I],
      dictionaryBob("III","تَارَكَ","يُتَارِكُ","birovni tinch qo‘ymoq yoki u bilan sulh tuzmoq")
    ],
    'خطف':[
      dictionaryBob("VIII","اِخْتَطَفَ","يَخْتَطِفُ","birdan changallab olmoq, olib qochmoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "خَطَفَ", "يَخْطِفُ", "tortib olmoq, yulib olmoq", bobMeanings.I],
      dictionaryBob("IV","أَخْطَفَ","يُخْطِفُ","nishonga tegmay qolmoq, xato qilmoq"),
      dictionaryBob("V","تَخَطَّفَ","يَتَخَطَّفُ","yulib olmoq, olib qochmoq"),
      dictionaryBob("VI","تَخَاطَفَ","يَتَخَاطَفُ","narsani bir-biridan tez tortib olmoq")
    ],
    'حضر':[
      dictionaryBob("X","اِسْتَحْضَرَ","يَسْتَحْضِرُ","yodga keltirmoq, hozirlab qo‘ymoq"),
      dictionaryBob("IV","أَحْضَرَ","يُحْضِرُ","keltirmoq, hozir qilmoq"),
      dictionaryBob("III","حَاضَرَ","يُحَاضِرُ","suhbat yoki ma’ruza qilmoq"),
      dictionaryBob("II","حَضَّرَ","يُحَضِّرُ","tayyorlamoq, hozirlamoq"),
      dictionaryBob("V","تَحَضَّرَ","يَتَحَضَّرُ","shahar ahlining turmush tarziga o‘tmoq"),
      dictionaryBob("VIII","اِحْتَضَرَ","يَحْتَضِرُ","yig‘inga kelmoq, hozir bo‘lmoq")
    ],
    'خلو':[
      dictionaryBob("X","اِسْتَخْلَى","يَسْتَخْلِي","xoli bo‘lmoq; ibodat uchun xilvatga chekinmoq"),
      dictionaryBob("VIII","اِخْتَلَى","يَخْتَلِي","birov bilan tanho qolmoq"),
      dictionaryBob("II","خَلَّى","يُخَلِّي","qo‘yib yubormoq, tark etmoq"),
      dictionaryBob("III","خَالَى","يُخَالِي","tark etmoq, ajralmoq"),
      dictionaryBob("IV","أَخْلَى","يُخْلِي","bo‘shatmoq, xoli qilmoq"),
      dictionaryBob("V","تَخَلَّى","يَتَخَلَّى","voz kechmoq, o‘zini boshqa ishlardan bo‘shatmoq"),
      dictionaryBob("VI","تَخَالَى","يَتَخَالَى","ittifoqdan chiqib, bir-biridan ajralmoq")
    ],
    'شعر':[
      dictionaryBob("II","شَعَّرَ","يُشَعِّرُ","tuk bostirmoq"),
      dictionaryBob("X","اِسْتَشْعَرَ","يَسْتَشْعِرُ","his qilmoq, sezmoq"),
      dictionaryBob("III","شَاعَرَ","يُشَاعِرُ","she’riyatda bellashmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَعِرَ", "يَشْعَرُ", "sochi quyuqlashmoq va uzaymoq", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "شَعُرَ", "يَشْعُرُ", "she’r yozish mahoratini egallamoq, his qilmoq", bobMeanings.I],
      dictionaryBob("IV","أَشْعَرَ","يُشْعِرُ","xabar bermoq, bildirmoq"),
      dictionaryBob("VI","تَشَاعَرَ","يَتَشَاعَرُ","o‘zini shoir deb ko‘rsatmoq")
    ],
    'بعث':[
      dictionaryBob("VIII","اِبْتَعَثَ","يَبْتَعِثُ","jo‘natmoq, yubormoq"),
      dictionaryBob("V","تَبَعَّثَ","يَتَبَعَّثُ","oldinga otilmoq, harakatga kelmoq"),
      dictionaryBob("VI","تَبَاعَثَ","يَتَبَاعَثُ","bir-birini ishga undamoq"),
      dictionaryBob("VII","اِنْبَعَثَ","يَنْبَعِثُ","qo‘zg‘almoq, ishga otlanmoq")
    ],
    'شكر':[
      dictionaryBob("VIII","اِشْتَكَرَ","يَشْتَكِرُ","kuchaymoq (yomg‘ir, issiq yoki sovuq)"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "شَكِرَ", "يَشْكَرُ", "sutga to‘lmoq (yelin)", bobMeanings.I],
      dictionaryBob("IV","أَشْكَرَ","يُشْكِرُ","sutga to‘lmoq (yelin)"),
      dictionaryBob("V","تَشَكَّرَ","يَتَشَكَّرُ","minnatdorlik bildirmoq, tashakkur aytmoq")
    ],
    'غلب':[
      dictionaryBob("X","اِسْتَغْلَبَ","يَسْتَغْلِبُ","(kulgi) zo‘raymoq"),
      dictionaryBob("VI","تَغَالَبَ","يَتَغَالَبُ","bir-birini yengishga urinmoq"),
      dictionaryBob("V","تَغَلَّبَ","يَتَغَلَّبُ","g‘alaba qozonmoq, yengmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "غَلِبَ", "يَغْلَبُ", "bo‘yni yo‘g‘on bo‘lmoq, daraxtlari qalin o‘smoq (bog‘)", bobMeanings.I],
      dictionaryBob("II","غَلَّبَ","يُغَلِّبُ","g‘olib qilmoq, ustun qo‘ymoq"),
      dictionaryBob("III","غَالَبَ","يُغَالِبُ","birovni yengishga urinmoq, bellashmoq")
    ],
    'شفع':[
      dictionaryBob("V","تَشَفَّعَ","يَتَشَفَّعُ","shafoat qilmoq, vositachi orqali iltimos qilmoq"),
      dictionaryBob("X","اِسْتَشْفَعَ","يَسْتَشْفِعُ","shafoatchi talab qilmoq"),
      dictionaryBob("II","شَفَّعَ","يُشَفِّعُ","birovning shafoatini qabul qilmoq")
    ],
    'بسط':[
      dictionaryBob("VII","اِنْبَسَطَ","يَنْبَسِطُ","yoyilmoq, ochilmoq, xursand bo‘lmoq"),
      dictionaryBob("III","بَاسَطَ","يُبَاسِطُ","yumshoq muomala qilmoq, erkalamoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "بَسُطَ", "يَبْسُطُ", "sodda va ravshan bo‘lmoq (uslub)", bobMeanings.I],
      dictionaryBob("II","بَسَّطَ","يُبَسِّطُ","yoymoq, soddalashtirmoq"),
      dictionaryBob("V","تَبَسَّطَ","يَتَبَسَّطُ","yoyilmoq, gapni batafsil tushuntirmoq")
    ],
    'ختم':[
      dictionaryBob("VIII","اِخْتَتَمَ","يَخْتَتِمُ","yakunlamoq, oxiriga yetkazmoq"),
      dictionaryBob("II","خَتَّمَ","يُخَتِّمُ","muhr bosmoq, uzuk taqib qo‘ymoq"),
      dictionaryBob("V","تَخَتَّمَ","يَتَخَتَّمُ","uzuk taqmoq")
    ],
    'مدد':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "مَدَّ", "يَمُدُّ", "cho‘zilmoq, davom etmoq", bobMeanings.I],
      dictionaryBob("II","مَدَّدَ","يُمَدِّدُ","cho‘zmoq, uzaytirmoq"),
      dictionaryBob("V","تَمَدَّدَ","يَتَمَدَّدُ","cho‘zilmoq, yoyilmoq"),
      dictionaryBob("X","اِسْتَمَدَّ","يَسْتَمِدُّ","yordam yoki kuch olmoq, ko‘mak so‘ramoq"),
      dictionaryBob("III","مَادَّ","يُمَادُّ","birov bilan tortishmoq, matoni tortqilashmoq"),
      dictionaryBob("IV","أَمَدَّ","يُمِدُّ","yordamga kuch yoki mablag‘ yubormoq, ta’minlamoq"),
      dictionaryBob("VI","تَمَادَّ","يَتَمَادُّ","bir narsani ikki tomonga tortmoq"),
      dictionaryBob("VIII","اِمْتَدَّ","يَمْتَدُّ","cho‘zilmoq, uzaymoq")
    ],
    'ردد':[
      dictionaryBob("X","اِسْتَرَدَّ","يَسْتَرِدُّ","qaytarib olmoq, qaytarishni so‘ramoq"),
      dictionaryBob("II","رَدَّدَ","يُرَدِّدُ","takrorlamoq, qayta-qayta aytmoq"),
      dictionaryBob("III","رَادَّ","يُرَادُّ","e’tiroz bildirmoq, gapga javob qaytarmoq"),
      dictionaryBob("IV","أَرَدَّ","يُرِدُّ","jo‘sh urmoq, to‘lqinlanmoq (dengiz)"),
      dictionaryBob("V","تَرَدَّدَ","يَتَرَدَّدُ","qayta-qayta borib kelmoq, ikkilanmoq"),
      dictionaryBob("VI","تَرَادَّ","يَتَرَادُّ","oldi-sotdini bekor qilib, olganini bir-biriga qaytarmoq")
    ],
    'لبس':[
      dictionaryBob("VIII","اِلْتَبَسَ","يَلْتَبِسُ","chalkashmoq, noaniq bo‘lib qolmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "لَبِسَ", "يَلْبَسُ", "kiymoq, ustiga yopmoq", bobMeanings.I],
      dictionaryBob("II","لَبَّسَ","يُلَبِّسُ","chalkashtirmoq, kiydirmoq"),
      dictionaryBob("III","لَابَسَ","يُلَابِسُ","aloqada bo‘lmoq, aralashmoq"),
      dictionaryBob("IV","أَلْبَسَ","يُلْبِسُ","kiydirmoq, ustini qoplamoq"),
      dictionaryBob("V","تَلَبَّسَ","يَتَلَبَّسُ","ishga aralashmoq, unga qo‘l urmoq")
    ],
    'اكل':[
      dictionaryBob("X","اِسْتَأْكَلَ","يَسْتَأْكِلُ","taom qilib berishni so‘ramoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "أَكِلَ", "يَأْكَلُ", "asta-sekin yemirilmoq, kamaymoq", bobMeanings.I],
      dictionaryBob("II","أَكَّلَ","يُؤَكِّلُ","ovqat yedirmoq"),
      dictionaryBob("III","آكَلَ","يُؤَاكِلُ","birov bilan birga ovqatlanmoq"),
      dictionaryBob("IV","آكَلَ","يُؤْكِلُ","ovqat bermoq, hosil bermoq (daraxt)"),
      dictionaryBob("V","تَأَكَّلَ","يَتَأَكَّلُ","yemirilmoq, buzilmoq"),
      dictionaryBob("VI","تَآكَلَ","يَتَآكَلُ","birga ovqatlanmoq, yemirilib bormoq"),
      dictionaryBob("VIII","اِئْتَكَلَ","يَأْتَكِلُ","yemirilmoq, alanga olmoq (olov)")
    ],
    'بيع':[
      dictionaryBob("X","اِسْتَبَاعَ","يَسْتَبِيعُ","sotishni so‘ramoq"),
      dictionaryBob("VIII","اِبْتَاعَ","يَبْتَاعُ","sotib olmoq"),
      dictionaryBob("IV","أَبَاعَ","يُبِيعُ","sotuvga qo‘ymoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "بَاعَ", "يَبِيعُ", "sotmoq", bobMeanings.I],
      dictionaryBob("III","بَايَعَ","يُبَايِعُ","oldi-sotdi qilmoq, bay’atlashmoq"),
      dictionaryBob("VII","اِنْبَاعَ","يَنْبَاعُ","sotilmoq, bozori yurishmoq")
    ],
    'حكم':[
      dictionaryBob("X","اِسْتَحْكَمَ","يَسْتَحْكِمُ","mustahkamlanmoq, puxta bo‘lmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "حَكُمَ", "يَحْكُمُ", "dono bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","حَكَّمَ","يُحَكِّمُ","hakam qilib tayinlamoq"),
      dictionaryBob("III","حَاكَمَ","يُحَاكِمُ","sudga bermoq, sud qilmoq"),
      dictionaryBob("IV","أَحْكَمَ","يُحْكِمُ","mustahkamlamoq, puxta qilmoq"),
      dictionaryBob("V","تَحَكَّمَ","يَتَحَكَّمُ","o‘z xohishiga ko‘ra boshqarmoq, hukmini o‘tkazmoq"),
      dictionaryBob("VI","تَحَاكَمَ","يَتَحَاكَمُ","nizoni hakam yoki sudga olib bormoq"),
      dictionaryBob("VIII","اِحْتَكَمَ","يَحْتَكِمُ","nizoni hal qilish uchun hakamga murojaat qilmoq")
    ],
    'عقل':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَقَلَ", "يَعْقُلُ", "aqlda ustun kelmoq", bobMeanings.I],
      dictionaryBob("VIII","اِعْتَقَلَ","يَعْتَقِلُ","tutib turmoq, hibsga olmoq"),
      dictionaryBob("III","عَاقَلَ","يُعَاقِلُ","aqlda bellashmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "عَقِلَ", "يَعْقَلُ", "orqa oyoqlari bir-biriga urilmoq (tuya)", bobMeanings.I],
      dictionaryBob("II","عَقَّلَ","يُعَقِّلُ","aql bilan ish tutishga o‘rgatmoq"),
      dictionaryBob("V","تَعَقَّلَ","يَتَعَقَّلُ","ishning asl mohiyatini anglamoq, aql bilan o‘ylamoq"),
      dictionaryBob("VI","تَعَاقَلَ","يَتَعَاقَلُ","o‘zini aqlli tutishga urinmoq")
    ],
    'صدق':[
      dictionaryBob("VI","تَصَادَقَ","يَتَصَادَقُ","do‘stlashmoq, bir-biriga rost gapirmoq"),
      dictionaryBob("II","صَدَّقَ","يُصَدِّقُ","gapning rostligini tan olmoq, tasdiqlamoq"),
      dictionaryBob("III","صَادَقَ","يُصَادِقُ","do‘st tutmoq, do‘stlashmoq"),
      dictionaryBob("IV","أَصْدَقَ","يُصْدِقُ","rostgo‘y deb bilmoq, mahr bermoq")
    ],
    'خلق':[
      dictionaryBob("XII","اِخْلَوْلَقَ","يَخْلَوْلِقُ","eskirib ketmoq, yomg‘ir yog‘ishga yaqinlashmoq (bulut)"),
      dictionaryBob("III","خَالَقَ","يُخَالِقُ","xulqiga mos ravishda muomala qilmoq"),
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "خَلِقَ", "يَخْلَقُ", "eskirmoq, yeyilmoq (mato yoki teri)", bobMeanings.I],
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "خَلُقَ", "يَخْلُقُ", "eskirmoq, munosib bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","خَلَّقَ","يُخَلِّقُ","shakllanishini tugallamoq, sintez qilmoq"),
      dictionaryBob("IV","أَخْلَقَ","يُخْلِقُ","eskirmoq yoki eskirtirmoq"),
      dictionaryBob("V","تَخَلَّقَ","يَتَخَلَّقُ","bir xulqqa odatlanmoq, xulqni o‘ziga singdirmoq"),
      dictionaryBob("VIII","اِخْتَلَقَ","يَخْتَلِقُ","to‘qib chiqarmoq, uydirmoq")
    ],
    'رفع':[
      dictionaryBob("X","اِسْتَرْفَعَ","يَسْتَرْفِعُ","ko‘tarishni so‘ramoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "رَفُعَ", "يَرْفُعُ", "yuksak bo‘lmoq, martabasi yuqori bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","رَفَّعَ","يُرَفِّعُ","oldinga surmoq, taslim bo‘lib qo‘lini ko‘tarishga majbur qilmoq"),
      dictionaryBob("III","رَافَعَ","يُرَافِعُ","ishni qozi yoki sudga olib chiqmoq"),
      dictionaryBob("V","تَرَفَّعَ","يَتَرَفَّعُ","yuksalmoq, mayda ishlardan o‘zini tiymoq"),
      dictionaryBob("VI","تَرَافَعَ","يَتَرَافَعُ","sudga murojaat qilmoq, sudda himoya qilmoq"),
      dictionaryBob("VIII","اِرْتَفَعَ","يَرْتَفِعُ","ko‘tarilmoq, yuksalmoq")
    ],
    'ربو':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "رَبِيَ", "يَرْبَى", "(bir qabilada) o‘sib ulg‘aymoq", bobMeanings.I],
      dictionaryBob("V","تَرَبَّى","يَتَرَبَّى","ulg‘aymoq, tarbiya olmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "رَبَا", "يَرْبُو", "o‘smoq, ortmoq", bobMeanings.I],
      dictionaryBob("II","رَبَّى","يُرَبِّي","o‘stirmoq, tarbiyalamoq"),
      dictionaryBob("III","رَابَى","يُرَابِي","sudxo‘rlik asosida muomala qilmoq")
    ],
    'منع':[
      dictionaryBob("VIII","اِمْتَنَعَ","يَمْتَنِعُ","tiyilmoq, bosh tortmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "مَنُعَ", "يَمْنُعُ", "mustahkam, himoyalangan bo‘lmoq", bobMeanings.I],
      dictionaryBob("II","مَنَّعَ","يُمَنِّعُ","birovga yo‘l qo‘ymaslik, man etmoq"),
      dictionaryBob("III","مَانَعَ","يُمَانِعُ","qarshilik qilmoq, biror narsa yuzasidan tortishmoq"),
      dictionaryBob("V","تَمَنَّعَ","يَتَمَنَّعُ","bosh tortmoq, o‘zini tiyganini ko‘rsatmoq"),
      dictionaryBob("VI","تَمَانَعَ","يَتَمَانَعُ","bir-biriga to‘sqinlik qilmoq")
    ],
    'سكن':[
      dictionaryBob("VI","تَسَاكَنَ","يَتَسَاكَنُ","bir joyda birga yashamoq"),
      dictionaryBob("VIII","اِسْتَكَنَ","يَسْتَكِنُ","bo‘ysunmoq va xor bo‘lmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "سَكُنَ", "يَسْكُنُ", "kambag‘al bo‘lib qolmoq", bobMeanings.I],
      dictionaryBob("II","سَكَّنَ","يُسَكِّنُ","tinchlantirmoq, og‘riqni bosmoq, joylashtirmoq"),
      dictionaryBob("III","سَاكَنَ","يُسَاكِنُ","birov bilan bir uyda yashamoq"),
      dictionaryBob("IV","أَسْكَنَ","يُسْكِنُ","yashash uchun joy bermoq, joylashtirmoq"),
      dictionaryBob("V","تَسَكَّنَ","يَتَسَكَّنُ","tinchlanmoq, kambag‘allashmoq")
    ],
    'ربح':[
      dictionaryBob("V","تَرَبَّحَ","يَتَرَبَّحُ","foyda izlamoq, daromad topmoq"),
      dictionaryBob("II","رَبَّحَ","يُرَبِّحُ","birovning foyda ko‘rishiga sabab bo‘lmoq"),
      dictionaryBob("III","رَابَحَ","يُرَابِحُ","birovga moli evaziga foyda bermoq"),
      dictionaryBob("IV","أَرْبَحَ","يُرْبِحُ","foyda bermoq, savdoda foyda keltirmoq")
    ],
    'شرب':[
      dictionaryBob("X","اِسْتَشْرَبَ","يَسْتَشْرِبُ","to‘qlashmoq, kuchaymoq (rang)"),
      dictionaryBob("II","شَرَّبَ","يُشَرِّبُ","birovga ichirmoq"),
      dictionaryBob("III","شَارَبَ","يُشَارِبُ","birov bilan birga ichmoq"),
      dictionaryBob("V","تَشَرَّبَ","يَتَشَرَّبُ","asta-sekin shimib olmoq")
    ],
    'سقي':[
      dictionaryBob("VIII","اِسْتَقَى","يَسْتَقِي","quduq yoki daryodan suv olmoq, suv so‘ramoq"),
      dictionaryBob("II","سَقَّى","يُسَقِّي","ko‘p suv bermoq, yaxshilab sug‘ormoq"),
      dictionaryBob("III","سَاقَى","يُسَاقِي","birovga ichimlik bermoq, ekinni hosildan ulush evaziga parvarishga topshirmoq"),
      dictionaryBob("IV","أَسْقَى","يُسْقِي","suv bermoq, suv bilan ta’minlamoq"),
      dictionaryBob("V","تَسَقَّى","يَتَسَقَّى","suvni shimmoq, suvga to‘yinmoq"),
      dictionaryBob("VI","تَسَاقَى","يَتَسَاقَى","bir-biriga ichimlik bermoq")
    ],
    'ضرب':[
      dictionaryBob("X","اِسْتَضْرَبَ","يَسْتَضْرِبُ","(asal) quyuqlashib oqarmoq"),
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "ضَرُبَ", "يَضْرُبُ", "zarbasi yaxshi chiqmoq, yaxshi ura olmoq (qo‘l)", bobMeanings.I],
      dictionaryBob("III","ضَارَبَ","يُضَارِبُ","urishmoq, molni foydadan ulush olish sharti bilan savdoga qo‘ymoq"),
      ['I · 4-bob','فَعِلَ','يَفْعَلُ','ضَرِبَ','يَضْرَبُ','sovuqdan zararlanmoq (ekin)','Unli o‘zgarganda o‘zakning ekinga zarar yetishiga oid ma’nosi chiqadi.'],
      dictionaryBob('II','ضَرَّبَ','يُضَرِّبُ','qattiq yoki qayta-qayta urmoq','I bobdagi harakat kuchayadi yoki takrorlanadi.'),
      dictionaryBob('IV','أَضْرَبَ','يُضْرِبُ','yuz o‘girmoq, ishni to‘xtatib norozilik bildirmoq','Fe’l ish yoki harakatdan tiyilish ma’nosida ham ishlatiladi.'),
      dictionaryBob('V','تَضَرَّبَ','يَتَضَرَّبُ','tebranmoq, to‘lqinlanmoq','Harakatning o‘zi davom etishi yoki takrorlanishi ifodalanadi.'),
      dictionaryBob('VI','تَضَارَبَ','يَتَضَارَبُ','bir-biri bilan urishmoq, zid kelmoq','I bobdagi harakat ikki tomon o‘rtasida kechadi. Fikrlar haqida «zid kelmoq» ma’nosida ham keladi.'),
      dictionaryBob('VIII','اِضْطَرَبَ','يَضْطَرِبُ','bezovtalanmoq, tebranmoq','Takroriy harakat tartibini yo‘qotadi. ض ta’sirida bobning tā harfi ṭāga aylangan.')
    ],
    'فتح':[
      dictionaryBob("VI","تَفَاتَحَ","يَتَفَاتَحُ","o‘zaro sirli gaplashmoq"),
      dictionaryBob('II','فَتَّحَ','يُفَتِّحُ','keng ochmoq, ochib chiqmoq','I bobdagi ochish kuchayadi yoki bir nechta narsada bajariladi.'),
      dictionaryBob('III','فَاتَحَ','يُفَاتِحُ','birov bilan gap ochmoq','I bobdagi ochish ma’nosi suhbat boshlashga ko‘chadi.'),
      dictionaryBob('V','تَفَتَّحَ','يَتَفَتَّحُ','ochilmoq, gul ochmoq','Ochish natijasi o‘simlik yoki narsaning o‘zida yuzaga chiqadi.'),
      dictionaryBob('VII','اِنْفَتَحَ','يَنْفَتِحُ','ochilmoq','I bobdagi ochish ta’siri narsaning ochilishi sifatida ifodalanadi.'),
      dictionaryBob('VIII','اِفْتَتَحَ','يَفْتَتِحُ','ochmoq, boshlab bermoq','Ochish ma’nosi ishni yoki tadbirni boshlashga ham qo‘llanadi.')
    ],
    'حمل':[
      dictionaryBob('IV','أَحْمَلَ','يُحْمِلُ','yuk ko‘tarishga yordamlashmoq','I bobdagi yuk ko‘tarishni boshqa kishi uchun osonlashtirish tusini oladi.'),
      dictionaryBob('V','تَحَمَّلَ','يَتَحَمَّلُ','og‘irlikni bo‘yniga olmoq, chidamoq','Yuk yoki mas’uliyatni fe’l egasining o‘zi ko‘taradi.'),
      dictionaryBob('VI','تَحَامَلَ','يَتَحَامَلُ','birga ko‘tarmoq, o‘zini zo‘riqtirmoq','Yuk ko‘tarishga hamkorlik yoki kuchanish tusi qo‘shiladi.'),
      dictionaryBob('VIII','اِحْتَمَلَ','يَحْتَمِلُ','chidamoq, bardosh bermoq','I bobdagi yukni ko‘tarish qiyinchilikka bardosh berish ma’nosiga o‘tadi.'),
      dictionaryBob('X','اِسْتَحْمَلَ','يَسْتَحْمِلُ','ko‘tarishni so‘ramoq','I bobdagi ishni boshqa kishidan so‘rash ma’nosi hosil bo‘ladi.')
    ],
    'سجد':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "سَجِدَ", "يَسْجَدُ", "shishmoq (oyoq)", bobMeanings.I],
      dictionaryBob('IV','أَسْجَدَ','يُسْجِدُ','boshini egmoq','Bu shakl I bobdagi egilish ma’nosini saqlaydi.')
    ],
    'رزق':[
      dictionaryBob('VIII','اِرْتَزَقَ','يَرْتَزِقُ','rizqini olmoq, rizq so‘ramoq','I bobda rizq beriladi. Bu shaklda fe’l egasining rizq olishi yoki so‘rashi ifodalanadi.'),
      dictionaryBob('X','اِسْتَرْزَقَ','يَسْتَرْزِقُ','rizq so‘ramoq','I bobdagi rizq berish harakati boshqa zotdan so‘raladi.')
    ],
    'رحم':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "رَحُمَ", "يَرْحُمُ", "rahmi (bachadoni) og‘riydigan bo‘lmoq", bobMeanings.I],
      dictionaryBob('II','رَحَّمَ','يُرَحِّمُ','rahmat tilab duo qilmoq','I bobdagi rahm qilish ma’nosi boshqaga rahmat tilashga aylanadi.'),
      dictionaryBob('V','تَرَحَّمَ','يَتَرَحَّمُ','rahm qilmoq, rahmat tilamoq','I bobdagi mehr-shafqat bildirish ma’nosi saqlanadi, duo ma’nosida ham keladi.'),
      dictionaryBob('VI','تَرَاحَمَ','يَتَرَاحَمُ','bir-biriga rahm qilmoq','Mehr-shafqat o‘zaro ifodalanadi.'),
      dictionaryBob('X','اِسْتَرْحَمَ','يَسْتَرْحِمُ','rahm so‘ramoq','X bob I bobdagi harakatni boshqa kishidan so‘rashni bildiradi.')
    ],
    'كتم':[
      dictionaryBob("V","تَكَتَّمَ","يَتَكَتَّمُ","xabarni sir tutmoq"),
      dictionaryBob("X","اِسْتَكْتَمَ","يَسْتَكْتِمُ","birovdan sir saqlashni so‘ramoq"),
      dictionaryBob('II','كَتَّمَ','يُكَتِّمُ','mahkam yashirmoq','I bobdagi yashirish kuchayadi.'),
      dictionaryBob('III','كَاتَمَ','يُكَاتِمُ','birovdan yashirmoq','I bobdagi yashirish muayyan kishiga nisbatan ifodalanadi.'),
      dictionaryBob('VI','تَكَاتَمَ','يَتَكَاتَمُ','bir-biridan yashirmoq','Sir saqlash harakati tomonlar o‘rtasida o‘zaro yuz beradi.'),
      dictionaryBob('VIII','اِكْتَتَمَ','يَكْتَتِمُ','mahkam sir tutmoq','Bu fe’l yashirishga ko‘proq kuch berilishini bildiradi.')
    ],
    'توب':[
      dictionaryBob('X','اِسْتَتَابَ','يَسْتَتِيبُ','tavba qilishini so‘ramoq','I bobdagi tavba qilish harakati boshqa kishidan so‘raladi.')
    ],
    'صبر':[
      dictionaryBob("VI","تَصَابَرَ","يَتَصَابَرُ","bir-birini sabrga chaqirmoq").concat(["https://www.almaany.com/ar/dict/ar-ar/%D8%B5%D8%A8%D8%B1/?c=%D8%A7%D9%84%D9%84%D8%BA%D8%A9+%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9+%D8%A7%D9%84%D9%85%D8%B9%D8%A7%D8%B5%D8%B1"]),
      dictionaryBob("III","صَابَرَ","يُصَابِرُ","sabrda bellashmoq, chidamoq"),
      dictionaryBob("VIII","اِصْطَبَرَ","يَصْطَبِرُ","sabr qilmoq"),
      dictionaryBob("X","اِسْتَصْبَرَ","يَسْتَصْبِرُ","to‘planmoq, uyilmoq"),
      dictionaryBob("IV","أَصْبَرَ","يُصْبِرُ","sabr qilishga undamoq"),
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "صَبَرَ", "يَصْبِرُ", "sabr qilmoq, chidamoq", bobMeanings.I],
      dictionaryBob('II','صَبَّرَ','يُصَبِّرُ','sabrga undamoq','I bobdagi sabr qilishga boshqa kishi rag‘batlantiriladi.'),
      dictionaryBob('V','تَصَبَّرَ','يَتَصَبَّرُ','o‘zini sabrga majbur qilmoq','Sabr qilish uchun fe’l egasining o‘zi kuch sarflaydi.')
    ],
    'سعي':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "سَعَى", "يَسْعِي", "harakatda o‘zib ketmoq", bobMeanings.I],
      dictionaryBob("X","اِسْتَسْعَى","يَسْتَسْعِي","zakot yig‘ishga mas’ul qilmoq"),
      dictionaryBob('III','سَاعَى','يُسَاعِي','birga intilmoq, sa’yda bellashmoq','I bobdagi sa’y-harakatga hamroh yoki raqib qo‘shiladi.'),
      dictionaryBob('IV','أَسْعَى','يُسْعِي','intiltirmoq, sa’y qildirmoq','I bobdagi ishni bajarishga boshqa kishi sabab bo‘ladi.'),
      dictionaryBob('VI','تَسَاعَى','يَتَسَاعَى','bir-biri bilan bellashmoq','Sa’y-harakat bir necha kishining bellashuvi sifatida ifodalanadi.')
    ],
    'عمل':[
      dictionaryBob("V","تَعَمَّلَ","يَتَعَمَّلُ","bir ishni qilishga tirishmoq, jon kuydirmoq"),
      dictionaryBob('II','عَمَّلَ','يُعَمِّلُ','ish haqini bermoq, lavozimga tayinlamoq','I bobdagi ish bilan bog‘liq ravishda haq to‘lash yoki vazifa topshirishni bildiradi.'),
      dictionaryBob('III','عَامَلَ','يُعَامِلُ','muomala qilmoq','I bobdagi ish boshqa tomon bilan muomalaga aylanadi.'),
      dictionaryBob('IV','أَعْمَلَ','يُعْمِلُ','ishlatmoq, ishga solmoq','I bobdagi ishni boshqasiga qildirish yoki vositani ishga solish ma’nosini beradi.'),
      dictionaryBob('VI','تَعَامَلَ','يَتَعَامَلُ','bir-biri bilan muomala qilmoq','Muomalada har ikki tomon ishtirok etadi.'),
      dictionaryBob('VIII','اِعْتَمَلَ','يَعْتَمِلُ','o‘zi uchun ishlamoq','I bobdagi ishning foydasi fe’l egasiga qaytadi.'),
      dictionaryBob('X','اِسْتَعْمَلَ','يَسْتَعْمِلُ','foydalanmoq, ishlatmoq','Biror vositani o‘z vazifasi uchun ishlatish ma’nosi yuzaga chiqadi.')
    ],
    'سال':[
      dictionaryBob('III','سَاءَلَ','يُسَائِلُ','savol bermoq, so‘roqqa tutmoq','So‘rash harakati boshqa kishiga qaratilib, savolga tutish tusini oladi.'),
      dictionaryBob('IV','أَسْأَلَ','يُسْئِلُ','so‘ralgan narsani bermoq','Bu fe’l I bobdagi so‘rovga javoban ehtiyojni qondirishni bildiradi.'),
      dictionaryBob('VI','تَسَاءَلَ','يَتَسَاءَلُ','bir-biridan so‘ramoq, surishtirmoq','I bobdagi so‘rov o‘zaro bo‘lishi mumkin.')
    ],
    'جعل':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "جَعِلَ", "يَجْعَلُ", "(suvda) qo‘ng‘iz ko‘payib qolmoq", bobMeanings.I],
      dictionaryBob('III','جَاعَلَ','يُجَاعِلُ','ish uchun haq ajratmoq','I bobdagi belgilash bu shaklda boshqa kishiga haq ajratishga xoslanadi.'),
      dictionaryBob('IV','أَجْعَلَ','يُجْعِلُ','ish uchun mukofot belgilamoq','Bu ma’noda IV bob I bobdagi haq belgilash ma’nosini saqlaydi.'),
      dictionaryBob('VI','تَجَاعَلَ','يَتَجَاعَلُ','biror narsani o‘zaro o‘rtaga qo‘ymoq','I bobdagi qo‘yish harakati bir necha kishi ishtirokida yuz beradi.'),
      dictionaryBob('VIII','اِجْتَعَلَ','يَجْتَعِلُ','yasamoq, bunyod qilmoq','I bobdagi yasash ma’nosi saqlanadi.')
    ],
    'فعل':[
      dictionaryBob('II','فَعَّلَ','يُفَعِّلُ','faollashtirmoq, faoliyatini kuchaytirmoq','I bobdagi ishni boshlatish yoki faolroq qilish ma’nosini beradi.'),
      dictionaryBob('VI','تَفَاعَلَ','يَتَفَاعَلُ','o‘zaro ta’sirlashmoq','Harakat bir tomonlama bajarilishdan ikki tomonning o‘zaro ta’siriga o‘tadi.'),
      dictionaryBob('VII','اِنْفَعَلَ','يَنْفَعِلُ','ta’sirlanmoq','I bobdagi ishning ta’siri fe’l egasida namoyon bo‘ladi.'),
      dictionaryBob('VIII','اِفْتَعَلَ','يَفْتَعِلُ','o‘ylab topmoq, to‘qimoq','I bobdagi bajarish ma’nosi sun’iy ravishda yasash yoki to‘qishga xoslanadi.')
    ],
    'اخذ':[
      ["I · 5-bob", "فَعُلَ", "يَفْعُلُ", "أَخُذَ", "يَأْخُذُ", "(sut) achimoq", bobMeanings.I],
      dictionaryBob("IV","آخَذَ","يُؤْخِذُ","sehr bilan bog‘lamoq"),
      dictionaryBob('II','أَخَّذَ','يُؤَخِّذُ','bog‘lamoq (tuyani)','I bobdagi ushlash harakati boylab qo‘yish tusini oladi.'),
      dictionaryBob('X','اِسْتَأْخَذَ','يَسْتَأْخِذُ','bo‘yin egmoq, bo‘ysunmoq','Fe’lning bu ma’nosi lug‘atda bo‘ysunish holatiga xoslangan.')
    ],
    'دخل':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "دَخِلَ", "يَدْخَلُ", "ichidan buzilmoq", bobMeanings.I],
      dictionaryBob("IV","أَدْخَلَ","يُدْخِلُ","kirgizmoq"),
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "دَخَلَ", "يَدْخُلُ", "kirmoq", bobMeanings.I],
      dictionaryBob("VIII","اِدَّخَلَ","يَدَّخِلُ","kirmoq, kirishga tirishmoq"),
      dictionaryBob('II','دَخَّلَ','يُدَخِّلُ','ichkariga kiritmoq','I bobdagi kirish harakati boshqasiga qildiriladi.'),
      dictionaryBob('III','دَاخَلَ','يُدَاخِلُ','sherik bo‘lib kirishmoq, aralashmoq','I bobdagi kirishga boshqa tomon bilan ishtirok ma’nosi qo‘shiladi.'),
      dictionaryBob('V','تَدَخَّلَ','يَتَدَخَّلُ','aralashmoq, ishga kirishmoq','I bobdagi makonga kirish ish yoki masalaga aralashish ma’nosiga ko‘chadi.'),
      dictionaryBob('VI','تَدَاخَلَ','يَتَدَاخَلُ','bir-biriga kirishmoq, qorishmoq','I bobdagi kirish ikki yoki undan ko‘p narsa o‘rtasida yuz beradi.')
    ],
    'ذكر':[
      ["I · 4-bob", "فَعِلَ", "يَفْعَلُ", "ذَكِرَ", "يَذْكَرُ", "xotirasi kuchli bo‘lmoq, yodi yaxshi bo‘lmoq", bobMeanings.I],
      dictionaryBob("VIII","اِذَّكَرَ","يَذَّكِرُ","esiga olmoq, yodga tushirmoq"),
      dictionaryBob('III','ذَاكَرَ','يُذَاكِرُ','yodlash uchun o‘qimoq','I bobdagi eslab qolish ma’nosi o‘qib o‘rganish harakatiga aylanadi.'),
      dictionaryBob('IV','أَذْكَرَ','يُذْكِرُ','esiga solmoq','I bobdagi eslash harakati boshqasiga qildiriladi.'),
      dictionaryBob('VI','تَذَاكَرَ','يَتَذَاكَرُ','birgalikda esga olmoq, muhokama qilmoq','I bobdagi eslash yoki tilga olish harakati birga bajariladi.'),
      dictionaryBob('X','اِسْتَذْكَرَ','يَسْتَذْكِرُ','eslamoq, yodlash uchun takrorlamoq','I bobdagi eslashga xotirada saqlash uchun takrorlash ma’nosi qo‘shilishi mumkin.')
    ],
    'كسب':[
      dictionaryBob("II","كَسَّبَ","يُكَسِّبُ","foydadan ulush bermoq"),
      dictionaryBob('IV','أَكْسَبَ','يُكْسِبُ','boshqasiga topishga yordam bermoq, orttirmoq','I bobdagi foyda yoki bilim topish harakatiga boshqasi sabab bo‘ladi.'),
      dictionaryBob('V','تَكَسَّبَ','يَتَكَسَّبُ','tirikchilik qilmoq, daromad topmoq','I bobdagi topish ma’nosi muntazam daromadga qaratiladi.')
    ],
    'نظر':[
      dictionaryBob("II","نَظَّرَ","يُنَظِّرُ","bir narsani boshqasiga tenglashtirmoq"),
      dictionaryBob('III','نَاظَرَ','يُنَاظِرُ','bahslashmoq, munozara qilmoq','I bobdagi fikr yuritish raqib bilan fikr almashishga aylanadi.'),
      dictionaryBob('V','تَنَظَّرَ','يَتَنَظَّرُ','sinchiklab qaramoq, kutmoq','I bobdagi qarash davomli kuzatish yoki kutish tusini oladi.'),
      dictionaryBob('VI','تَنَاظَرَ','يَتَنَاظَرُ','bir-biriga qaramoq, o‘zaro munozara qilmoq','Qarash yoki muhokama ikki tomon o‘rtasida yuz beradi.'),
      dictionaryBob('VIII','اِنْتَظَرَ','يَنْتَظِرُ','kutmoq, intizor bo‘lmoq','I bobdagi qarash ma’nosi kutilayotgan narsaga qaratiladi.'),
      dictionaryBob('X','اِسْتَنْظَرَ','يَسْتَنْظِرُ','muhlat so‘ramoq','X bob boshqa kishidan kutishini yoki muhlat berishini so‘rashni bildiradi.')
    ],
    'امن':[
      ['I · 5-bob','فَعُلَ','يَفْعُلُ','أَمُنَ','يَأْمُنُ','ishonchli bo‘lmoq','Sulosiy mujarrad. Bu vaznda doimiy xususiyat ifodalanadi.'],
      dictionaryBob('II','أَمَّنَ','يُؤَمِّنُ','xavfsizlik bermoq','I bobdagi xavfsizlik holatini boshqa odamga ta’minlash ma’nosini beradi.'),
      dictionaryBob('X','اِسْتَأْمَنَ','يَسْتَأْمِنُ','omonlik, himoya so‘ramoq','X bob xavfsizlik yoki himoyani so‘rashni bildiradi.')
    ],
    'علم':[
      ["I · 1-bob", "فَعَلَ", "يَفْعُلُ", "عَلَمَ", "يَعْلُمُ", "belgi qo‘ymoq, nishonlamoq", bobMeanings.I],
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "عَلَمَ", "يَعْلِمُ", "labni yormoq", bobMeanings.I],
      dictionaryBob('III','عَالَمَ','يُعَالِمُ','bilimda bellashmoq','I bobdagi bilish harakati boshqa odam bilan bellashishga aylanadi.'),
      dictionaryBob('IV','أَعْلَمَ','يُعْلِمُ','xabar bermoq, ma’lum qilmoq','I bobdagi bilish holatiga boshqa kishini olib kelish ma’nosini beradi.'),
      dictionaryBob('VI','تَعَالَمَ','يَتَعَالَمُ','o‘zini bilimdon qilib ko‘rsatmoq','Bilimga egalikni boshqalarga namoyish qilish tusini oladi.'),
      dictionaryBob('VIII','اِعْتَلَمَ','يَعْتَلِمُ','bilmoq, bilib olmoq','VIII bobdagi bu fe’l bilish ma’nosini saqlaydi.'),
      dictionaryBob('X','اِسْتَعْلَمَ','يَسْتَعْلِمُ','ma’lumot so‘ramoq, surishtirmoq','X bob bilish uchun kimdandir xabar so‘rashni bildiradi.')
    ],
    'كفر':[
      dictionaryBob('IV','أَكْفَرَ','يُكْفِرُ','kufrda ayblamoq','I bobdagi kufr ma’nosi bu bobda boshqa kishiga nisbat beriladi.'),
      dictionaryBob('V','تَكَفَّرَ','يَتَكَفَّرُ','o‘ranmoq, biror narsa bilan yopilmoq','I bobdagi yopish ma’nosida ish egasining o‘zi qoplanadi.')
    ],
    'قتل':[
      dictionaryBob("II","قَتَّلَ","يُقَتِّلُ","ko‘plab odamni o‘ldirmoq, qirg‘in qilmoq"),
      dictionaryBob('IV','أَقْتَلَ','يُقْتِلُ','o‘ldirilish xavfiga qo‘ymoq','IV bob harakatga sabab bo‘lish yoki unga yo‘l ochish tusini qo‘shadi.'),
      dictionaryBob('V','تَقَتَّلَ','يَتَقَتَّلُ','bir-biri bilan olishmoq','Harakat guruh ichida o‘zaro bo‘ladi. Lug‘atda boshqa ma’nolari ham bor.'),
      dictionaryBob('VI','تَقَاتَلَ','يَتَقَاتَلُ','bir-biri bilan jang qilmoq','VI bob jangning ikki tomonlama ekanini bildiradi.'),
      dictionaryBob('X','اِسْتَقْتَلَ','يَسْتَقْتِلُ','o‘limga taslim bo‘lmoq','Fe’l egasi o‘ziga nisbatan shu harakat yuz berishiga qarshilik qilmaydi.')
    ],
    'نزل':[
      ["I · 2-bob", "فَعَلَ", "يَفْعِلُ", "نَزَلَ", "يَنْزِلُ", "pastga tushmoq, bir joyga qo‘nmoq", bobMeanings.I],
      dictionaryBob("V","تَنَزَّلَ","يَتَنَزَّلُ","asta-sekin tushmoq"),
      ['I · 4-bob','فَعِلَ','يَفْعَلُ','نَزِلَ','يَنْزَلُ','o‘sib-unmoq (ekin)','Unlilar almashganda bu o‘zakning boshqa lug‘aviy ma’nosi yuzaga chiqadi.'],
      dictionaryBob('III','نَازَلَ','يُنَازِلُ','yuzma-yuz kelmoq, olishmoq','Harakatga qarshi tomon qo‘shilib, yuzma-yuz kelish ma’nosi hosil bo‘ladi.'),
      dictionaryBob('VI','تَنَازَلَ','يَتَنَازَلُ','o‘z haqidan voz kechmoq','I bobdagi bir narsadan tushish ma’nosi bu yerda haqidan kechishga ko‘chgan.'),
      dictionaryBob('X','اِسْتَنْزَلَ','يَسْتَنْزِلُ','tushishini so‘ramoq','X bob I bobdagi tushish harakatini birovdan so‘rashni bildiradi.')
    ],
    'صوم':[
      dictionaryBob('II','صَوَّمَ','يُصَوِّمُ','ro‘za tutdirmoq','I bobdagi ro‘za tutish harakatini boshqa kishiga qildirish ma’nosiga o‘tadi.'),
      dictionaryBob('VIII','اِصْطَامَ','يَصْطَامُ','ro‘za tutishda zo‘r bermoq','VIII bob bu yerda ro‘za tutishga kuchliroq tus beradi. Tovush moslashuvi sababli tā ṭāga aylangan.')
    ],
    'خرج':[
      dictionaryBob("VI","تَخَارَجَ","يَتَخَارَجُ","bir-biriga teng ulushda xarajat qilmoq"),
      dictionaryBob("II","خَرَّجَ","يُخَرِّجُ","tayyorlab yetishtirmoq, matnning manbasini ko‘rsatmoq"),
      dictionaryBob("III","خَارَجَ","يُخَارِجُ","qul bilan oyma-oy to‘lov evaziga mustaqil ishlashga kelishmoq"),
      dictionaryBob("VIII","اِخْتَرَجَ","يَخْتَرِجُ","chiqarib olmoq, xulosa chiqarmoq"),
      ['I · 4-bob','فَعِلَ','يَفْعَلُ','خَرِجَ','يَخْرَجُ','ikki rangli bo‘lmoq','Unlilar almashgan bu I bob qolipida o‘zakning rangga oid boshqa ma’nosi chiqadi.'],
      dictionaryBob('V','تَخَرَّجَ','يَتَخَرَّجُ','o‘qishni bitirmoq, sohaga yetishmoq','II bobdagi tayyorlash harakati V bobda kishining o‘zida natija beradi.'),
      dictionaryBob('IX','اِخْرَجَّ','يَخْرَجُّ','oqiga qora aralashmoq (tuyaqush)','IX bob bu o‘zakning rangga oid ma’nosini ifodalaydi.'),
      dictionaryBob('XI','اِخْرَاجَّ','يَخْرَاجُّ','oqiga qora aralashmoq (tuyaqush)','XI bob ham o‘zakning rangga oid ma’nosida ishlatiladi.'),
      dictionaryBob('X','اِسْتَخْرَجَ','يَسْتَخْرِجُ','chiqarib olmoq, chiqishini so‘ramoq','X bobda ish egasi biror narsani chiqarishga erishadi yoki birovdan chiqishni so‘raydi.')
    ],
    'سمع':[
      dictionaryBob("IV","أَسْمَعَ","يُسْمِعُ","eshittirmoq, gapni birovga yetkazmoq"),
      dictionaryBob('II','سَمَّعَ','يُسَمِّعُ','eshittirmoq, yoddan aytib bermoq','I bobdagi eshitish harakati boshqa kishiga qildiriladi.'),
      dictionaryBob('V','تَسَمَّعَ','يَتَسَمَّعُ','yashirincha quloq solmoq','Bu bobda eshituvchining so‘zni eshitish uchun qilgan harakati ifodalanadi.'),
      dictionaryBob('VI','تَسَامَعَ','يَتَسَامَعُ','bir-biridan eshitib xabar tarqatmoq','I bobdagi eshitish harakati bir guruh ichida o‘zaro bajariladi.'),
      dictionaryBob('VIII','اِسْتَمَعَ','يَسْتَمِعُ','quloq solmoq, diqqat bilan tinglamoq','I bobdagi eshitishga ixtiyoriy tinglash ma’nosi qo‘shiladi.')
    ],
    'وقي':[
      dictionaryBob('II','وَقَّى','يُوَقِّي','asramoq, himoya qilmoq','Bu fe’lda II bob I bobdagi himoya qilish ma’nosini saqlaydi.'),
      dictionaryBob('V','تَوَقَّى','يَتَوَقَّى','saqlanmoq, ehtiyot bo‘lmoq','I bobdagi asrash ma’nosi fe’l egasining o‘ziga qaratiladi.')
    ],
    'شهد':[
      dictionaryBob('III','شَاهَدَ','يُشَاهِدُ','o‘z ko‘zi bilan ko‘rmoq, kuzatmoq','I bobdagi hozir bo‘lish va guvohlik ma’nosidan ko‘rib kuzatish ma’nosi chiqadi.'),
      dictionaryBob('V','تَشَهَّدَ','يَتَشَهَّدُ','shahodat aytmoq, tashahhud o‘qimoq','I bobdagi guvohlik bildirish ma’nosi bu bobda muayyan iboralarni aytishga xoslangan.')
    ]
  };
  function completeBobRows(study,index,quadriliteral){
    var rows=[], included={}, catalog=[], i;
    function add(label,pattern,note){
      catalog.push([label,pattern[0],pattern[1],'','',text('bobNoMeaning'),note]);
    }
    if(quadriliteral){
      var numbers=['I','II','III','IV'];
      for(i=0;i<numbers.length;i++)
        add('Ruboiy '+numbers[i],quadriliteralBobPatterns[i],i?text('bobQuadDerived'):text('bobQuadBasic'));
    }else{
      for(i=0;i<simpleBobPatterns.length;i++)add('I · '+(i+1)+'-bob',simpleBobPatterns[i],bobMeanings.I);
      var derived=['II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII'];
      for(i=0;i<derived.length;i++)add(derived[i],bobPatterns[derived[i]],bobMeanings[derived[i]]);
      for(i=0;i<mulhaqBobPatterns.length;i++)
        add(text('bobMulhaq')+' '+(i+1),mulhaqBobPatterns[i],text('bobMulhaqNote'));
    }
    var selected=study.rows[index];
    for(i=0;i<catalog.length;i++){
      var expected=catalog[i], found=false;
      for(var j=0;j<study.rows.length;j++){
        var form=study.rows[j];
        var samePattern=form[1]===expected[1]&&form[2]===expected[2];
        var sameSlot=form[0]===expected[0]||
          (form[0].indexOf(' · '+text('bobLimited'))>=0&&
            form[0].split(' ')[0]===expected[0]&&expected[0]!=='I');
        if(get(included,j)||!(sameSlot||(quadriliteral&&samePattern)))continue;
        included[j]=true;
        rows.push(form);
        found=true;
      }
      if(!found)rows.push(expected);
      if(!quadriliteral&&i===simpleBobPatterns.length-1){
        for(j=0;j<study.rows.length;j++){
          form=study.rows[j];
          if(get(included,j)||form[0].split(' ')[0]!=='I')continue;
          var numbered=/^I · [1-6]-bob$/.test(form[0]);
          if(numbered)continue;
          included[j]=true;
          rows.push(form);
        }
      }
    }
    for(i=0;i<study.rows.length;i++)if(!get(included,i))rows.push(study.rows[i]);
    return {study:{rows:rows,sources:study.sources,dictionaryRoot:study.dictionaryRoot},index:arrayIndex(rows,selected)};
  }
  function appendLexicalBobRows(rows,attestedBobs,lexicalRows,dictionaryRoot){
    var dictionaryUrl='https://www.arabicacademy.gov.eg/ar/search_engine/roots/'+encodeURIComponent(dictionaryRoot);
    for(var i=0;i<lexicalRows.length;i++){
      var lexical=lexicalRows[i];
      if(!get(attestedBobs,lexical[0]))rows.push(lexical.concat([dictionaryUrl]));
    }
  }
  function dictionarySpelling(root){
    var spellings={'امن':'أمن','اخذ':'أخذ','سال':'سأل','اكل':'أكل','امر':'أمر','الم':'ألم','انس':'أنس','اذي':'أذي','سوا':'سوء','صلو':'صلي','خفي':'خفو','اجر':'أجر','نوا':'نوء','عبا':'عبأ','خسا':'خسأ','كلا':'كلأ','وكا':'وكأ','ظما':'ظمأ','ازز':'أزز','هيا':'هيأ','جار':'جأر','اثر':'أثر','فتا':'فتأ','برا':'برأ','وطا':'وطئ','اسس':'أسس','اوي':'أوي','ملا':'ملأ','بدا':'بدأ','قرا':'قرأ','ناي':'نأي','نشا':'نشأ','ذرا':'ذرأ','افل':'أفل','اجل':'أجل','اسو':'أسو','افك':'أفك','باس':'بئس','اتي':'أتي','اذن':'أذن','اسف':'أسف','راي':'رأي','جيا':'جيأ','نبا':'نبأ','ياس':'يأس','خطا':'خطأ','بوا':'بوأ','اسر':'أسر','اوب':'أوب','ابق':'أبق','ازر':'أزر','الت':'ألت','ازف':'أزف','اني':'أني'};
    return get(spellings,root)||root;
  }
  function findBobSelection(verb,entry){
    var study=get(bobStudies,verb[6]), bobIndex=study&&get(study.selections,verb[5]);
    if(study===bobStudies['نعم']&&verb[4]==='نِعْمَ')bobIndex=2;
    var quadriliteral=verb[6].length===4||
      !!(entry&&verb[5]==='XII'&&entry.bobPast===quadriliteralBobPatterns[3][0]);
    var root=verb[6], lexicalRows=get(lexiconBobRows,root)||[];
    var dictionaryRoot=dictionarySpelling(root);
    if(bobIndex!==null){
      if(!lexicalRows.length)return completeBobRows(study,bobIndex,quadriliteral);
      var curatedRows=study.rows.slice(), curatedBobs={};
      for(var j=0;j<curatedRows.length;j++)curatedBobs[curatedRows[j][0]]=true;
      appendLexicalBobRows(curatedRows,curatedBobs,lexicalRows,dictionaryRoot);
      return completeBobRows({rows:curatedRows,sources:study.sources,dictionaryRoot:dictionaryRoot},bobIndex,quadriliteral);
    }
    if(!entry)return null;
    var related=get(families,root)||[], selected=corpusBobRow(entry,verb[5]);
    var rows=[selected], seen={}, attestedBobs={};
    seen[selected.slice(0,6).join('|')]=true;
    attestedBobs[selected[0]]=true;
    for(var i=0;i<related.length;i++){
      var form=related[i], other=form[1]==='V'&&get(tables,root+'|'+form[0]);
      if(!other||other===entry)continue;
      var row=corpusBobRow(other,form[2]), signature=row.slice(0,6).join('|');
      if(!get(seen,signature)){
        seen[signature]=true;
        attestedBobs[row[0]]=true;
        rows.push(row);
      }
    }
    appendLexicalBobRows(rows,attestedBobs,lexicalRows,dictionaryRoot);
    var order=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
    rows.sort(function(a,b){
      return arrayIndex(order,a[0].split(' ')[0])-arrayIndex(order,b[0].split(' ')[0]) ||
        (a[0]<b[0]?-1:a[0]>b[0]?1:0);
    });
    return completeBobRows({rows:rows,sources:'corpusBobSources',dictionaryRoot:lexicalRows.length?dictionaryRoot:null},
      arrayIndex(rows,selected),quadriliteral);
  }
  function bobTable(box,selection,style){
    var study=selection.study, selectedRow=study.rows[selection.index];
    var heading=node('h3');
    var noun=selection.noun;
    if(noun){
      heading.appendChild(arabic(noun.word,style));
      if(noun.meaning)heading.appendChild(document.createTextNode(' · '+noun.meaning));
    }else{
      heading.appendChild(arabic(selectedRow[3]||selectedRow[4],style));
      heading.appendChild(document.createTextNode(' · '+literal(selectedRow[5])));
    }
    box.appendChild(heading);
    var table=node('table',null,'sarf-bob-table');
    table.dir='ltr';
    var header=table.appendChild(node('thead')).insertRow(-1);
    var columns=['bobNumber','bobPattern','bobVerb','bobUzbek','bobExplanation'];
    for(var i=0;i<columns.length;i++){
      var column=columns[i], headerCell=headingCell(header,text(column),'col');
      if(column==='bobExplanation')headerCell.className='sarf-bob-explanation';
    }
    var body=table.appendChild(node('tbody')), recorded=false;
    for(i=0;i<study.rows.length;i++)if(study.rows[i][3]||study.rows[i][4])recorded=true;
    function highlight(cell,content){
      var part=node('div',null,'sarf-current-form');
      part.style.backgroundColor='#ffd869';
      part.appendChild(content);
      cell.appendChild(part);
    }
    for(i=0;i<study.rows.length;i++){
      var form=study.rows[i], row=body.insertRow(-1), current=noun&&i===selection.index;
      // For a noun, say "no form" only where the root has recorded verbs and the word is not shown instead.
      var blank=noun&&!form[3]&&!form[4]&&(!recorded||current);
      if(i===selection.index)row.className='sarf-bob-selected';
      headingCell(row,literal(form[0]),'row');
      for(var j=1;j<5;j+=2){
        var cell=row.appendChild(node('td'));
        if(form[j])cell.appendChild(arabic(form[j],style));
        if(form[j]&&form[j+1])cell.appendChild(document.createTextNode(' · '));
        if(form[j+1])cell.appendChild(arabic(form[j+1],style));
        if(!blank&&!form[j]&&!form[j+1])
          showFormStatus(cell,form[5]===text('bobNoMeaning')?'bobNoForm':'bobNoPair');
        if(current&&j===3)highlight(cell,arabic(noun.word,style));
      }
      var meaningCell=row.appendChild(node('td',blank?null:literal(form[5])));
      if(current&&noun.meaning)highlight(meaningCell,document.createTextNode(noun.meaning));
      var explanation=row.appendChild(node('td',literal(form[6]),'sarf-bob-explanation'));
      if(form[7]){
        explanation.appendChild(document.createTextNode(' · '));
        var evidence=node('a',text('bobLexicalEvidence'));
        evidence.href=form[7];
        explanation.appendChild(evidence);
      }
    }
    var tableWrap=node('div',null,'sarf-bob-table-wrap');
    tableWrap.appendChild(node('p',text(noun&&selection.index<0?'nounBandUnknown':'bobTableNote')));
    tableWrap.appendChild(table);
    box.appendChild(tableWrap);
    box.appendChild(node('p',text(study.sources)));
    if(study.dictionaryRoot){
      var source=node('a',text('additionalBobSource'));
      source.href='https://www.arabicacademy.gov.eg/ar/search_engine/roots/'+encodeURIComponent(study.dictionaryRoot);
      box.appendChild(source);
    }
  }
  function showTasrifControls(parent,entries,bobSelection,selection,style){
    var controls=node('div',null,'sarf-tasrif-controls');
    var schema=node('button',text('schemeTable'),'sarf-action-schema');
    schema.disabled=!entries.length&&!selection.noun;
    var output=node('div',null,'sarf-tasrif-result'), active=null;
    output.id='sarf-tasrif-result';
    controls.appendChild(schema);
    var bob=node('button',text('byBob'),'sarf-action-bob');
    bob.disabled=!bobSelection;
    controls.appendChild(bob);
    parent.appendChild(controls);parent.appendChild(output);
    function bind(button,mode){
      button.setAttribute('aria-expanded','false');
      button.setAttribute('aria-controls',output.id);
      on(button,'click',function(){
        output.innerHTML='';
        if(active)active.setAttribute('aria-expanded','false');
        if(active===button){active=null;return;}
        active=button;
        button.setAttribute('aria-expanded','true');
        if(mode==='bob')bobTable(output,bobSelection,style);
        else tasrif(output,entries,selection,style);
      });
    }
    bind(schema,'scheme');
    bind(bob,'bob');
  }
  function familyRows(box,root,style,sura,aya){
    var rows=get(families,root)||[];
    for(var i=0;i<rows.length;i++){
      var r=rows[i], line=node('p',null,'sarf-related');
      var verb=r[1]==='V'&&get(tables,root+'|'+r[0]);
      var meaning=gloss(root,r[0],r[1],r[2]);
      var word=verb?verb.title:r[0].replace(/[0-9]+$/,'');
      var label=arabic(word,style);
      if(window.javaFunction&&r[6]){
        var link=node('a',null,'sarf-family-link');
        link.href='https://sarf.invalid/quran-search/'+r[6]+'/'+encodeURIComponent(word);
        link.title=text('findInQuran');
        link.appendChild(label);
        on(link,'click',(function(lexeme,query){return function(event){
          event=event||window.event;
          if(event.preventDefault)event.preventDefault();
          event.returnValue=false;
          window.javaFunction('SARF::QURAN_SEARCH',lexeme,query,sura,aya);
        };})(r[6],word));
        line.appendChild(link);
      }else line.appendChild(label);
      line.appendChild(document.createTextNode(' · '+(meaning||text('missing'))+
         ' · '+tag(r[1])+(r[2]?' · '+r[2]+' '+text('bob'):'')+' · '+r[3]+' '+text('occurrences')));
      if(!meaning&&r[4])line.appendChild(document.createTextNode(' · '+text('reference')+' '+
        Math.floor(r[4]/1000000)+':'+Math.floor(r[4]/1000)%1000));
      box.appendChild(line);
    }
  }
  function familyLabel(root){return text('family')+' · '+root;}
  function styledPage(){
    var page=node('div');
    page.style.fontFamily=panel.style.fontFamily;
    page.style.fontSize=panel.style.fontSize;
    page.style.lineHeight=panel.style.lineHeight;
    return page;
  }
  function nativeAnalysis(caption,body,sources,roots,entries,hasVerb,bobSelection,selection,style,sura,aya,pos){
    if(!window.javaFunction)return false;
    var page=styledPage(), schema=styledPage();
    page.appendChild(body.cloneNode(true));
    if(!entries.length&&!selection.noun&&!selection.jomid)
      page.appendChild(node('p',text(hasVerb?'unavailable':'verbOnly')));
    for(var root in roots)if(roots.hasOwnProperty(root)){
      label(page,familyLabel(root));
      familyRows(page,root,style,sura,aya);
    }
    page.appendChild(sources.cloneNode(true));
    if(entries.length||selection.noun){
      tasrif(schema,entries,selection,style);
    }
    var bob=styledPage();
    if(bobSelection)bobTable(bob,bobSelection,style);
    try {
      return window.javaFunction('SARF::ANALYSIS_A2',caption,text('close'),panel.dir,page.outerHTML,
        text('schemeTable'),entries.length||selection.noun?schema.outerHTML:'',
        text('byBob'),bobSelection?bob.outerHTML:'',sura,aya,pos,
        get(lang&&lang.ui,'listen')||'\u25b6 Tinglash',
        get(lang&&lang.ui,'listenError')||'So\u2018z audiosini ochib bo\u2018lmadi. Internet aloqasini tekshiring.');
    } catch(e){return false;}
  }
  function placePanel(){
    if(!panel||panel.style.display==='none')return;
    var body=document.body, doc=document.documentElement;
    var top=window.pageYOffset||doc.scrollTop||body.scrollTop||0;
    panel.style.top=(top+40)+'px';
    panel.style.height=Math.max(110,(window.innerHeight||doc.clientHeight||body.clientHeight)-70)+'px';
  }
  function featureLabel(code,features){
    if(code==='STEM')return null;
    if(code==='PCPL')return text(/(^|\|)PASS(\||$)/.test(features.join('|'))?'passiveParticiple':'activeParticiple');
    var value=get(lang&&lang.ui,code);
    if(value)return value;
    var grammar=/^(?:PRON:)?([123])?([MF])?([SDP])$/.exec(code);
    if(!grammar)return null;
    var parts=[];
    if(grammar[1])parts.push(text('person'+grammar[1]));
    if(grammar[2])parts.push(text(grammar[2]==='M'?'masculine':'feminine'));
    parts.push(text({S:'singular',D:'dual',P:'plural'}[grammar[3]]));
    return parts.join(', ');
  }
  function comparableVerb(form){
    // The corpus omits certain sukun marks and carries recitation signs.
    return form.replace(/[\u0640\u0652\u0670\u06d6-\u06ed]/g,'').replace(/ٱ/g,'ا');
  }
  function finiteInfo(segment,governor){
    var features='|'+segment[2]+'|', person=/\|([123][MF]?[SDP])\|/.exec(features);
    var passive=features.indexOf('|PASS|')>=0, number=0;
    if(features.indexOf('|PERF|')>=0)number=1;
    else if(features.indexOf('|IMPV|')>=0)number=13;
    else if(features.indexOf('|IMPF|')>=0){
      number=/\|(?:MOOD:)?(?:JUS|SUBJ)\|/.test(features)?0:2;
      if(governor){
        var lemma=governor[4], type=governor[1], jussive=/\|(?:MOOD:)?JUS\|/.test(features);
        if(type==='IMPV')number=11;
        if(type==='PRO'||(type==='NEG'&&lemma==='لَا'&&jussive))number=person&&person[1].charAt(0)==='2'?14:12;
        else if(type==='NEG'){
          var negation={ 'لَم':6,'لَّمَّا':7,'لَمَّا':7,'مَا':8,'لَا':9,'لَن':10 };
          number=get(negation,lemma)||number;
        }
      }
    }
    return {person:person&&person[1],number:number,passive:passive};
  }
  function finiteTranslation(segment,selection,splitSubject){
    if(segment[1]!=='V')return null;
    var entry=get(tables,segment[6]+'|'+segment[4]);
    if(!entry||!entry.columnIds)return null;
    selection=selection||finiteInfo(segment,null);
    var row=arrayIndex(personCodes,selection.person);
    if(row<0||!selection.number)return null;
    var form=schemeForm(entry,selection.number,row,selection.passive);
    if(!form||!form[1])return null;
    var word=comparableVerb(form[0].split(' ').pop()), stem=comparableVerb(segment[0]);
    if(word!==stem&&(!splitSubject||word.indexOf(stem)!==0))return null;
    var translated=get(lang&&lang.strings,form[1]);
    return translated||(lang&&lang.language==='uz'?form[1]:null);
  }
  function particleRule(segment,next,denialLam){
    var type=segment[1], lemma=segment[4], features=segment[2];
    if(type==='P'){
      if(lemma==='حَتَّىٰ')return 'حَتَّىٰ chegarani bildiradi. Ismni majrur qiladi. Chegarani bildiruvchi muzore’ undan keyin mansub keladi va «-guncha» yoki «-maguncha» bilan tarjima qilinadi.';
      if(lemma==='مَع2')return 'مَعَ birgalikni bildiradi. Keyingi ism majrur keladi. O‘zbekchada «bilan» deb tarjima qilinadi.';
      if(features==='PREFIX|bi+')return 'بِ harfi jarr bo‘lib, keyingi ismni majrur qiladi. «Bilan», «orqali» yoki «-ga» ma’nosini beradi. Inkor gapda ta’kid uchun ham keladi.';
      if(features==='PREFIX|l:P+')return 'لِ harfi jarr bo‘lib, keyingi ismni majrur qiladi. O‘ringa qarab «-ga», «uchun» yoki egalik ma’nosini bildiradi.';
      if(lemma==='مِن')return 'مِن harfi jarr bo‘lib, keyingi ismni majrur qiladi. Boshlanish joyi yoki butunning bir qismini bildirishi, inkor doirasida noaniq ism bilan inkorni kuchaytirishi mumkin.';
      if(lemma==='فِى')return 'فِي harfi jarr bo‘lib, keyingi ismni majrur qiladi. O‘rin yoki vaqtni bildiradi va ko‘pincha «-da» deb tarjima qilinadi.';
      if(lemma==='إِلَىٰ'||lemma==='إِلَى')return 'إِلَى harfi jarr bo‘lib, keyingi ismni majrur qiladi. Yo‘nalish yoki chegarani bildiradi va «-ga» yoki «-gacha» deb tarjima qilinadi.';
      return 'Harfi jarr o‘ziga bog‘langan ismni majrur qiladi. Birikma o‘rin, yo‘nalish yoki boshqa munosabatni bildiradi.';
    }
    if(type==='DET')return 'ال ismni ma’rifa (aniq) qiladi. O‘zbekchada odatda alohida tarjima qilinmaydi.';
    if(type==='PRO'||(type==='NEG'&&lemma==='لَا'&&next&&next[1]==='V'&&
      /\|IMPF(?:\||$)/.test(next[2])&&/\|(?:MOOD:)?JUS(?:\||$)/.test(next[2])))
      return 'Taqiq لَا si muzore’ni majzum qiladi. Tarjimada «-ma», «-mang» shakli ishlatiladi. Allohga murojaatda bu shakl duo va iltijoni bildiradi.';
    if(type==='NEG'){
      if(lemma==='لَم')return 'لَمْ muzore’ni majzum qiladi va o‘tgan ishni inkor etadi.';
      if(lemma==='لَّمَّا'||lemma==='لَمَّا')return 'Inkor yuklamasi لَمَّا muzore’ni majzum qiladi. Ish hozirgacha yuz bermaganini bildiradi va «hali … yo‘q» deb tarjima qilinadi.';
      if(lemma==='لَن')return 'لَنْ muzore’ni mansub qiladi va kelajakdagi ishni inkor etadi.';
      if(lemma==='لَا'&&/\|SP:<in~(?:\||$)/.test(features))return 'Jinsni inkor qiluvchi لَا o‘z ismiga nasb beradi. Butun turga nisbatan «hech qanday … yo‘q» ma’nosini bildiradi.';
      if(lemma==='لَا'&&/\|SP:kaAn(?:\||$)/.test(features))
        return 'لَيْسَ vazifasidagi لَا o‘z ismini marfu’ qiladi. O‘zbekchada «yo‘q» yoki «emas» deb beriladi.';
      return 'Inkor harfi gap yoki amalni inkor qiladi. Tarjimasi gap qurilishiga qarab «yo‘q», «emas» yoki «-ma» bo‘ladi.';
    }
    if(type==='SUB'&&lemma==='أَن'){
      if(segment[0]==='أَ'&&next&&next[1]==='NEG'&&next[0]==='لَّا')
        return 'أَلَّا birikmasi أَنْ va inkor لَا sidan tuzilgan. أَنْ muzore’ni mansub qiladi, لَا inkor ma’nosini qo‘shadi. Birikma ko‘pincha «-maslik» bilan tarjima qilinadi.';
      if(next&&next[1]==='V'&&/\|PERF(?:\||$)/.test(next[2]))
        return 'أَنْ moziy fe’li bilan kelganda gapni masdar ma’nosida bog‘laydi. Tarjimada «-gani» shakli ishlatilishi mumkin.';
      return 'أَنْ muzore’ni mansub qiladi. Birikma ko‘pincha «-ish» orqali tarjima qilinadi.';
    }
    if(type==='INT'&&lemma==='أَن')return 'Izohlovchi أَنْ oldingi gapdagi topshiriq yoki aytilgan fikrning mazmunini ochadi. Undan keyingi amr buyruq shaklida keladi.';
    if(type==='INTG'&&lemma==='هَل')return 'هَلْ so‘roq harfi. Gapni «-mi» so‘rog‘iga aylantiradi va keyingi so‘zning kelishigi yoki maylini o‘zgartirmaydi.';
    if(type==='CONJ')return 'Bog‘lovchi so‘z yoki gaplarni bog‘laydi. وَ ko‘pincha «va», أَوْ «yoki» deb tarjima qilinadi.';
    if(type==='CIRC')return 'Hol vovi oldingi ish qanday holatda yuz berishini bildiruvchi gapni bog‘laydi. O‘zbekchada «-ganida» yoki «-gan holda» deb beriladi.';
    if(type==='VOC')return 'Nido harfi murojaatni bildiradi. O‘zbekchada ko‘pincha «ey» deb beriladi.';
    if(type==='FUT')return 'Kelasi zamon harfi muzore’ni kelasi zamon ma’nosida keltiradi.';
    if(type==='IMPV')return 'Amr lomi muzore’ni majzum qiladi va buyruq ma’nosini beradi.';
    if(type==='PRP'){
      if(denialLam)return 'Lomi juhud مَا كَانَ dan keyin inkorni kuchaytiradi. Undan keyingi muzore’ mansub keladi.';
      return 'Maqsad lomi sabab yoki maqsadni bildiradi. Undan keyingi muzore’ mansub keladi.';
    }
    if(type==='CAUS')return 'Sabab فَ si natijani oldingi fikrga bog‘laydi. Undan keyingi muzore’ tegishli o‘rinda mansub keladi.';
    if(type==='RSLT')return 'Natija فَ si shartning javobini shart gapga bog‘laydi. Tarjimada «unda», «shunda» yoki «bas» ma’nosini beradi.';
    if(type==='COND'){
      if(lemma==='لَوْلَآ')return 'لَوْلَا dan keyingi ism yoki masdar javobdagi hodisa yuz bermasligiga sabab bo‘lgan holatni bildiradi. Tarjimada «agar … bo‘lmaganida» shakli keladi.';
      return 'Shart vositasi natija qanday shartga bog‘langanini bildiradi.';
    }
    if(type==='T'&&lemma==='لَمَّا')
      return 'Vaqtni bildiruvchi لَمَّا ikki hodisani vaqt jihatidan bog‘laydi. Oldingi hodisa sodir bo‘lgan payt «-ganida» deb tarjima qilinadi.';
    if(type==='ANS'&&lemma==='بَلَىٰ')
      return 'بَلَىٰ inkor gap yoki inkor shaklidagi so‘roqqa javoban amal sodir bo‘lganini tasdiqlaydi. Ma’no aniq bo‘lishi uchun «ha» bilan birga fe’l tasdiq shaklida takrorlanishi mumkin.';
    if(type==='AMD'&&lemma==='لَٰكِن')return 'لَكِنْ oldingi fikrdan keyin qarama-qarshi fikrni keltiradi. O‘zbekchada «lekin» deb beriladi.';
    if(type==='CERT'&&lemma==='قَد'&&next&&next[1]==='V'&&/\|PERF(?:\||$)/.test(next[2]))
      return 'قَدْ moziy fe’li bilan ish sodir bo‘lganini ta’kidlaydi. Kontekstga qarab «allaqachon» yoki «haqiqatan» deb beriladi.';
    if(type==='PREV')return 'Bu harf oldidagi yuklamaning grammatik ta’sirini to‘sadi. إِنَّمَا birikmasi «faqat» ma’nosini beradi.';
    if(type==='ACC'&&/^(إِنّ|أَنّ|كَأَنّ|لَعَلّ|لَٰكِنّ|لَيْت)$/.test(lemma))
      return 'إِنَّ va uning o‘xshashlari o‘z ismini mansub, xabarini marfu’ qiladi. Keyin مَا الكافّة kelsa, bu grammatik ta’sir to‘xtaydi.';
    if(type==='RES')return 'Cheklash vositasi hukmni undan keyingi qismga xos qiladi. Inkor bilan kelgan إِلَّا ko‘pincha «faqat» deb beriladi.';
    if(type==='EXP')return 'Istisno vositasi «-dan boshqa», «mustasno» ma’nosini beradi. Undan keyingi ismning kelishigi gap qurilishiga bog‘liq.';
    if(type==='EMPH'){
      if(features==='SUFFIX|+n:EMPH')return 'Ta’kid nuni fe’l oxiriga qo‘shilib, buyruq yoki taqiqni kuchaytiradi.';
      return 'Ta’kid harfi fikrni kuchaytiradi.';
    }
    return null;
  }
  function governsNext(particle,target){
    var type=particle[1], lemma=particle[4], tags='|'+target[2]+'|';
    if(type==='P')return /\|GEN\|/.test(tags)||target[1]==='PRON'||
      (lemma==='حَتَّىٰ'&&target[1]==='V'&&/\|IMPF\|/.test(tags)&&/\|(?:MOOD:)?SUBJ\|/.test(tags));
    if(type==='NEG'&&lemma==='لَا'&&/\|SP:<in~(?:\||$)/.test(particle[2]))
      return target[1]==='N'&&/\|ACC\|/.test(tags);
    if(type==='NEG'&&lemma==='لَا'&&/\|SP:kaAn(?:\||$)/.test(particle[2]))
      return /^(N|PN|ADJ)$/.test(target[1])&&/\|NOM\|/.test(tags);
    if(type==='ACC')return /^(N|PN|ADJ)$/.test(target[1])&&/\|ACC\|/.test(tags);
    if(type==='EXP'||type==='RES')return /^(N|PN|ADJ|PRON)$/.test(target[1]);
    if(target[1]!=='V')return false;
    if(type==='CERT'&&lemma==='قَد')return true;
    if(type==='INT'&&lemma==='أَن')return /\|IMPV\|/.test(tags);
    if(type==='SUB'&&lemma==='أَن'&&/\|PERF\|/.test(tags))return true;
    if(type==='NEG'&&lemma==='مَا'&&!/\|SP:/.test(particle[2]))return true;
    if(!/\|IMPF\|/.test(tags))return false;
    if(type==='FUT')return true;
    if(type==='PRO'||type==='IMPV'||type==='COND'||(type==='NEG'&&/^(لَم|لَّمَّا|لَمَّا)$/.test(lemma)))
      return /\|(?:MOOD:)?JUS\|/.test(tags);
    if((type==='NEG'&&lemma==='لَن')||type==='SUB'||type==='PRP')return /\|(?:MOOD:)?SUBJ\|/.test(tags);
    return type==='NEG'&&lemma==='لَا'&&!/\|SP:/.test(particle[2]);
  }
  function leadingStem(segments){
    for(var i=0;i<segments.length;i++)if(segments[i][2].indexOf('PREFIX|')!==0)return segments[i];
    return null;
  }
  function precedingGovernor(words,index){
    var left=words[index-1], right=words[index];
    if(!left||!right)return null;
    var stem=leadingStem(right[1]), particle=left[1][left[1].length-1];
    if(!stem)return null;
    // A preposition or conjunction attached to the selected word already sets its scope.
    for(var i=0;right[1][i]!==stem;i++)
      if(right[1][i][1]!=='DET')return null;
    if(!governsNext(particle,stem))return null;
    return {word:left[0],segments:left[1],particle:particle};
  }
  function attachedMeaning(segments,stemIndex,value){
    if(!value||!lang||lang.language!=='uz')return value;
    for(var i=stemIndex-1;i>=0;i--){
      var part=segments[i], type=part[1];
      if(type==='CONJ'||type==='REM')value=(/^ف/.test(part[0])?'bas ':'va ')+value;
      else if(type==='RSLT')value='shunda '+value;
      else if(type==='FUT')value='kelgusida '+value;
      else if(type==='EMPH')value='albatta '+value;
      else if(type==='INTG')value+='mi';
      else if(type==='P'){
        if(part[2]==='PREFIX|l:P+')value+=' uchun';
        else if(part[2]==='PREFIX|bi+')value+=' bilan';
        else if(/^كَ/.test(part[0]))value+=' kabi';
        else return null;
      }else if(type!=='DET')return null;
    }
    return value;
  }
  function wordMeaningLine(word,meaning,style){
    var line=node('p');
    line.appendChild(arabic(word,style));
    line.appendChild(document.createTextNode(' · '));
    line.appendChild(node(meaning?'strong':'span',meaning||text('missing')));
    return line;
  }
  function bareWordGloss(segments){
    var stem=leadingStem(segments), index=arrayIndex(segments,stem);
    if(segments.length!==index+1||!stem||!/^(N|ADJ|PN)$/.test(stem[1]))return null;
    return attachedMeaning(segments,index,gloss(stem[6],stem[4],stem[1],stem[5]));
  }
  function afterNegatedKana(segments,index){
    if(index<3)return false;
    var negation=segments[index-3], verb=segments[index-2], subject=segments[index-1];
    return negation[1]==='NEG'&&negation[4]==='مَا'&&
      verb[1]==='V'&&verb[4]==='كَانَ'&&/^(N|PN)$/.test(subject[1]);
  }
  function hasVerbSegment(segments){
    for(var i=0;i<segments.length;i++)if(segments[i][1]==='V')return true;
    return false;
  }
  function render(anchor,s,a,pos,selectedWord){
    var words=all[s][a][0], info=words[pos-1], artStyle=styleOf(anchor);
    var surfaces=info[1], roots={}, found={}, entries=[], hasVerb=false, bobSelection=null, i;
    if(!panel){
      panel=node('div',null,'sarf-panel');panel.id='sarf-analysis';panel.style.display='none';
      title=node('h2');closer=node('button',text('close'),'sarf-close');
      content=node('div',null,'sarf-content');
      on(closer,'click',function(){panel.style.display='none';if(selected){selected.className='sarf-word';selected.focus();selected=null;}});
      panel.appendChild(closer);panel.appendChild(title);panel.appendChild(content);document.body.insertBefore(panel,document.body.firstChild);on(window,'scroll',placePanel);on(window,'resize',placePanel);
    }
    var trans=null, blocks=document.getElementsByTagName('div');
    for(i=0;i<blocks.length;i++)if(/(^|\s)trans(\s|$)/.test(blocks[i].className)){trans=blocks[i];break;}
    if(trans){var t=styleOf(trans);if(t)panel.style.fontFamily=t.fontFamily;panel.style.fontSize=t.fontSize;
      panel.style.fontWeight=t.fontWeight;panel.style.fontStyle=t.fontStyle;panel.style.color=t.color;
      panel.style.lineHeight=t.lineHeight;}
    panel.dir=lang&&lang.direction==='rtl'?'rtl':'ltr';
    panel.style.display='block';placePanel(); panel.scrollTop=0; title.innerHTML=''; content.innerHTML='';
    title.appendChild(document.createTextNode(text('panel')+' · '+s+':'+a+' · '));
    title.appendChild(arabic(selectedWord,artStyle)); closer.setAttribute('title',text('close'));
    var verseLoc=s+':'+a+':', translations=lang&&lang.words;
    var reviewedPair=get(lang&&lang.strings,'governed:'+verseLoc+pos);
    var reviewedRule=get(lang&&lang.strings,'governor-rule:'+verseLoc+pos);
    var wordNote=get(lang&&lang.strings,'note:'+verseLoc+pos);
    var contextual=get(translations,verseLoc+pos);
    var before=precedingGovernor(words,pos-1), stem=leadingStem(surfaces), stemIndex=arrayIndex(surfaces,stem);
    var governor=before?before.particle:stemIndex>0?surfaces[stemIndex-1]:null;
    var selection=stem&&stem[1]==='V'?finiteInfo(stem,governor):{};
    var generated=null;
    if(stem&&stem[1]==='V'){
      var suffix=surfaces[stemIndex+1];
      var splitSubject=!!(suffix&&suffix[1]==='PRON'&&suffix[2]==='SUFFIX|PRON:'+selection.person);
      if(surfaces.length===stemIndex+1+(splitSubject?1:0))
        generated=attachedMeaning(surfaces,stemIndex,finiteTranslation(stem,selection,splitSubject));
    }
    var selectedTranslation=contextual||generated;
    var dictionaryMeaning=selectedTranslation?null:bareWordGloss(surfaces);
    var noun=selectNoun(stem,selectedWord,selectedTranslation||dictionaryMeaning||
      (stem&&gloss(stem[6],stem[4],stem[1],stem[5])));
    if(noun){selection.noun=noun;bobSelection=selectNounBob(noun);}
    var nounClass=nounType(stem);
    if(nounClass&&nounClass.jomid&&!hasVerbSegment(surfaces))selection.jomid=true;
    label(content,text('segments'));
    if(reviewedPair&&pos>1){
      content.appendChild(wordMeaningLine(words[pos-2][0]+' '+selectedWord,reviewedPair,artStyle));
      content.appendChild(wordMeaningLine(words[pos-2][0],get(translations,verseLoc+(pos-1)),artStyle));
      if(reviewedRule)leaf(content,text('rule'),reviewedRule);
    }
    var pair=!reviewedPair&&before&&(get(lang&&lang.strings,'phrase:'+verseLoc+(pos-1))||generated);
    var overview=wordMeaningLine(pair?before.word+' '+selectedWord:selectedWord,pair||selectedTranslation||dictionaryMeaning,artStyle);
    if(selectedTranslation||dictionaryMeaning)overview.title=text(contextual?'context':dictionaryMeaning?'meaning':'selectedFormMeaning');
    if(dictionaryMeaning&&!pair)overview.appendChild(document.createTextNode(' · '+text('meaning')));
    overview.firstChild.style.backgroundColor='#ffd869';content.appendChild(overview);
    if(before&&!reviewedPair){
      var modifierMeaning=get(translations,verseLoc+(pos-1))||
        gloss(before.particle[6],before.particle[4],before.particle[1],before.particle[5]);
      content.appendChild(wordMeaningLine(before.word,modifierMeaning,artStyle));
      if(pair)content.appendChild(wordMeaningLine(selectedWord,selectedTranslation||dictionaryMeaning,artStyle));
      var modifierRule=particleRule(before.particle,stem,false);
      if(modifierRule)leaf(content,text('rule'),literal(modifierRule));
    }
    for(i=0;i<info[1].length;i++){
      var selectedSegment=info[1][i];
      if(selectedSegment[3])roots[selectedSegment[6]]=true;
      var verb=selectedSegment;
      if(verb[1]!=='V')continue;
      hasVerb=true;
      var key=verb[6]+'|'+verb[4], entry=get(tables,key);
      if(!bobSelection)bobSelection=findBobSelection(verb,entry);
      if(entry&&!get(found,key)){found[key]=true;entries.push(entry);}
    }
    for(i=0;i<surfaces.length;i++){
      var seg=surfaces[i], block=node('div',null,'sarf-segment'), line=node('div'), fs=seg[2].split('|'), tags=[];
      // Some corpus entries annotate the exceptive particle as a certainty particle.
      var particle=seg[1]==='CERT'&&seg[4]==='إِلَّا'?[seg[0],'EXP',seg[2],seg[3],seg[4]]:seg;
      line.appendChild(arabic(seg[0],artStyle));line.appendChild(document.createTextNode(' · '+tag(particle[1])));
      block.appendChild(line);
      for(var j=0;j<fs.length;j++){
        var description=featureLabel(fs[j],fs);
        if(description)tags.push(description);
      }
      if(tags.length)block.appendChild(node('div',tags.join(' · ')));
      var next=surfaces[i+1]||(words[pos]&&leadingStem(words[pos][1]));
      var prior=seg[1]==='PRP'&&pos>3?[leadingStem(words[pos-4][1]),leadingStem(words[pos-3][1]),leadingStem(words[pos-2][1]),seg]:[];
      var rule=particleRule(particle,next,prior.length&&prior[0]&&prior[1]&&prior[2]&&afterNegatedKana(prior,3));
      if(rule)leaf(block,text('rule'),literal(rule));
      if(seg[3])leaf(block,text('root'),arabic(seg[3],artStyle));
      var verbTable=seg[1]==='V'&&get(tables,seg[6]+'|'+seg[4]);
      if(seg[4]){
        leaf(block,text('lemma'),arabic(verbTable?verbTable.title:seg[4].replace(/[0-9]+$/,''),artStyle));
        leaf(block,text('meaning'),gloss(seg[6],seg[4],particle[1],seg[5]));
      }
      if(verbTable)showBob(block,verbTable,artStyle);
      else if(seg[5])leaf(block,text('bob'),seg[5]);
      if(seg===stem&&nounClass)block.appendChild(node('div',nounClass.jomid?
        'Ismi jomid. Boshqa ismlar yasalmaydi':'Masdar. Undan ishtiqoq qilinadi (boshqa so‘zlar yasaladi)',
        'sarf-noun-class'));
      content.appendChild(block);
    }
    if(wordNote&&wordNote!==reviewedRule)leaf(content,text('rule'),wordNote);
    var sources=node('p'), a1=node('a','Tanzil'), a2=node('a','Quranic Arabic Corpus');
    a1.href='https://tanzil.net/';
    a2.href='https://corpus.quran.com/download/';
    sources.appendChild(a1);sources.appendChild(document.createTextNode(' · '));sources.appendChild(a2);
    var caption=text('panel')+' · '+s+':'+a+' · '+selectedWord;
    if(nativeAnalysis(caption,content,sources,roots,entries,hasVerb,bobSelection,selection,artStyle,s,a,pos)){
      panel.style.display='none';
      return;
    }
    showTasrifControls(content,entries,bobSelection,selection,artStyle);
    for(var root in roots)if(roots.hasOwnProperty(root))(function(rootKey){
      group(content,familyLabel(rootKey),function(box){familyRows(box,rootKey,artStyle,s,a);});
    })(root);
    a1.target='_blank';a2.target='_blank';
    content.appendChild(sources);
  }
  // Tajweed colours. res/ui/sarf/tajweed/<sura>.js gives, for each word of a verse, pairs of letter number and rule
  // (tajweed_assets.py counts letters the same way: harakat belong to the letter before them).
  window.sarfTajweedData=function(data){
    tajweed[data[0]]=data[1];
    var callbacks=tajweedPending[data[0]]||[];
    delete tajweedPending[data[0]];
    for(var i=0;i<callbacks.length;i++)callbacks[i]();
  };
  function loadTajweed(s,fn){
    if(tajweed[s]){fn();return;}
    if(tajweedPending[s]){tajweedPending[s].push(fn);return;}
    tajweedPending[s]=[fn];
    script('tajweed/'+s+'.js',function(){delete tajweedPending[s];});
  }
  // The rule shown when the pointer rests on a coloured letter; the keys are the codes of tajweed_assets.py.
  var tajweedRules={
    a:'Hamzatul vasl — gap boshida o‘qiladi, ulab o‘qilganda tushib qoladi',
    b:'Lomi shamsiya — lom o‘qilmaydi, keyingi harf tashdid bilan o‘qiladi',
    c:'O‘qilmaydigan harf',
    d:'G‘unna — tashdidli nun yoki mim dimog‘da cho‘zib o‘qiladi (2 harakat)',
    e:'Ixfo — sokin nun yoki tanvin yashirib, g‘unna bilan o‘qiladi',
    f:'Ixfo shafaviy — sokin mim «ب» oldida yashirib, g‘unna bilan o‘qiladi',
    g:'Idg‘om (g‘unnali) — sokin nun yoki tanvin keyingi harfga qo‘shib, g‘unna bilan o‘qiladi',
    h:'Idg‘om (g‘unnasiz) — sokin nun yoki tanvin «ل» yoki «ر» ga qo‘shib, g‘unnasiz o‘qiladi',
    i:'Idg‘om shafaviy — sokin mim keyingi mimga qo‘shib, g‘unna bilan o‘qiladi',
    j:'Idg‘om mutajonisayn — maxraji bir harflarning birinchisi ikkinchisiga qo‘shiladi',
    k:'Idg‘om mutaqoribayn — maxraji yaqin harflarning birinchisi ikkinchisiga qo‘shiladi',
    l:'Iqlob — sokin nun yoki tanvin «ب» oldida mimga aylanib, g‘unna bilan o‘qiladi',
    m:'Qalqala — sokin «ق ط ب ج د» harfi tebratib o‘qiladi',
    n:'Tabiiy mad — 2 harakat cho‘ziladi',
    o:'Joiz mad — 2–6 harakat cho‘zish mumkin',
    p:'Vojib mad — 4–5 harakat cho‘ziladi',
    q:'Lozim mad — 6 harakat cho‘ziladi'
  };
  function colourWord(e,rules){
    var value=e.getAttribute('data-tj-text'), colours={}, re=/(\d+)([a-q])/g, m;
    while(rules&&(m=re.exec(rules))!==null)colours[m[1]]=m[2];
    while(e.firstChild)e.removeChild(e.firstChild);
    var letter=-1, current=null, run='';
    function flush(){
      if(run){
        var piece=current?node('span',run,'tj-'+current):document.createTextNode(run);
        if(current)piece.title=tajweedRules[current];
        e.appendChild(piece);
      }
      run='';
    }
    for(var i=0;i<value.length;i++){
      var c=value.charAt(i);
      if(/[\u0621-\u063A\u0641-\u064A\u0671\u0673-\u06D3]/.test(c)){
        letter++;
        var next=get(colours,String(letter));
        if(next!==current){flush();current=next;}
      }
      run+=c;
    }
    flush();
  }
  function paint(entry){
    var anchor=entry[0], verse=tajweedOn&&tajweed[entry[1]]?get(tajweed[entry[1]],String(entry[2])):null;
    var spans=anchor.getElementsByTagName('span'), words=[], i;
    for(i=0;i<spans.length;i++)if(spans[i].getAttribute('data-tj-text'))words.push(spans[i]);
    for(i=0;i<words.length;i++)colourWord(words[i],get(verse,words[i].getAttribute('data-tj')));
  }
  function tajweedVerse(anchor,s,a){
    var entry=[anchor,s,a];
    painted.push(entry);
    if(tajweedOn)loadTajweed(s,function(){paint(entry);});
  }
  window.sarfTajweedRules=tajweedRules;
  window.sarfTajweed=function(on){
    tajweedOn=!!on;
    for(var i=0;i<painted.length;i++)(function(entry){
      if(tajweedOn)loadTajweed(entry[1],function(){paint(entry);});
      else paint(entry);
    })(painted[i]);
  };
  // A pause mark after a no-break space is drawn on a dotted circle: set it over the word, in the word's font.
  function seatPauseMarks(anchor){
    var spans=anchor.getElementsByTagName('span'), style=styleOf(anchor);
    for(var i=0;i<spans.length;i++){
      var mark=spans[i], c=mark.firstChild;
      if(mark.className!=='waqfSign'||!c||c.nodeType!==3||c.nodeValue.charCodeAt(0)!==160)continue;
      c.nodeValue=c.nodeValue.substring(1);
      if(style)mark.style.fontFamily=style.fontFamily;
    }
  }
  // A button beside every verse number that plays just that verse.
  function addPlayButtons(){
    if(!window.javaFunction)return;
    if(ayaRows===null){try{ayaRows=typeof window.javaFunction('SARF::AYA_PB',1,1)==='string';}catch(e){ayaRows=false;}}
    var links=document.getElementsByTagName('a'), signs=[], i;
    for(i=0;i<links.length;i++)if(/^sign_\d+_\d+$/.test(links[i].id))signs.push(links[i]);
    for(i=0;i<signs.length;i++)(function(sign){
      if(sign.getAttribute('data-sarf-play'))return;
      sign.setAttribute('data-sarf-play','1');
      var verse=sign.id.split('_'), button=node('span',null,'sarf-play'), icon=node('img');
      icon.src=base+'headphones.png';icon.width=28;icon.height=28;icon.border=0;icon.alt='Tinglash';button.appendChild(icon);
      button.title='Oyatni tinglash (qayta bosilsa to\u2018xtaydi)';button.tabIndex=0;button.setAttribute('role','button');
      function play(event){
        event=event||window.event;
        if(event){event.cancelBubble=true;if(event.stopPropagation)event.stopPropagation();}
        window.javaFunction('SARF::PLAY_AYA',Number(verse[1]),Number(verse[2]));
      }
      on(button,'click',play);
      on(button,'keydown',function(event){event=event||window.event;if(event.keyCode===13||event.keyCode===32){
        if(event.preventDefault)event.preventDefault();event.returnValue=false;play(event);
      }});
      var box=ayaRows?document.getElementById(verse[1]+'_'+verse[2]):null;
      if(box)ayaRow(box,button,Number(verse[1]),Number(verse[2]));
      else sign.parentNode.insertBefore(button,sign.nextSibling);
    })(signs[i]);
  }
  // Where the reader keeps each verse's speed and repetition, every verse ends with a row: listen, speed, repetition.
  var ayaRows=null, rows={};
  function pbValue(s,a,speed,repeat){
    var v=speed===undefined?window.javaFunction('SARF::AYA_PB',s,a):window.javaFunction('SARF::AYA_PB',s,a,speed,repeat);
    var p=String(v||'1,1').split(',');
    return [Number(p[0])||1,Number(p[1])||1];
  }
  function ayaRow(box,button,s,a){
    var row=node('div',null,'sarf-aya-tools'), seg=node('span',null,'sarf-pb-seg'), count=node('span',null,'sarf-pb-count');
    var speeds=[0.5,0.75,1], buttons=[], state={value:pbValue(s,a),playing:'idle',round:0,blink:null};
    // the row stays right-to-left (old IE pushes a left-to-right row out of an RTL page); its groups read left to right
    seg.setAttribute('dir','ltr');
    function stop(event){event=event||window.event;if(event){event.cancelBubble=true;if(event.stopPropagation)event.stopPropagation();}}
    function draw(){
      var v=state.value;
      for(var i=0;i<buttons.length;i++)buttons[i].className='sarf-pb-speed'+(speeds[i]===v[0]?' sarf-pb-on':'');
      count.innerHTML='';
      count.appendChild(document.createTextNode('\u21bb '+(state.playing==='playing'&&v[1]>1?state.round+'/'+v[1]:v[1])));
      row.className='sarf-aya-tools'+(v[0]!==1||v[1]!==1?' sarf-pb-custom':'')+(state.playing!=='idle'?' sarf-pb-'+state.playing:'');
      button.title=state.playing==='loading'?'Yuklanmoqda\u2026':'Oyatni tinglash (qayta bosilsa to\u2018xtaydi)';
    }
    function set(speed,repeat){state.value=pbValue(s,a,speed,Math.max(1,Math.min(10,repeat)));draw();}
    for(var i=0;i<speeds.length;i++)(function(sp){
      var b=node('span',sp===1?'x1.0':'x'+sp,'sarf-pb-speed');b.setAttribute('role','button');b.tabIndex=0;
      on(b,'click',function(event){stop(event);set(sp,state.value[1]);});
      buttons.push(b);seg.appendChild(b);
    })(speeds[i]);
    var less=node('span','\u2212','sarf-pb-step'), more=node('span','+','sarf-pb-step');
    less.setAttribute('role','button');more.setAttribute('role','button');less.title='Kamroq qaytarish';more.title='Ko\u2018proq qaytarish';
    on(less,'click',function(event){stop(event);set(state.value[0],state.value[1]-1);});
    on(more,'click',function(event){stop(event);set(state.value[0],state.value[1]+1);});
    var rep=node('span',null,'sarf-pb-rep');rep.setAttribute('dir','ltr');rep.appendChild(less);rep.appendChild(count);rep.appendChild(more);
    row.appendChild(button);row.appendChild(seg);row.appendChild(rep);
    row.title='Oyat tezligi va qaytarish soni';
    on(row,'click',stop);
    // the row goes above the verse number and its line, so the controls clearly belong to this verse
    var sign=document.getElementById('sign_'+s+'_'+a), before=sign;
    while(before&&before.parentNode!==box)before=before.parentNode;
    if(before)box.insertBefore(row,before);else box.appendChild(row);
    rows[s+'_'+a]={state:state,draw:draw,button:button,box:box,lit:false};
    draw();
  }
  // Called by the reader while a verse loads, plays (round of repeat) and stops; "reset" after the last repetition.
  window.sarfAyaState=function(s,a,what,round,repeat,speed){
    var r=rows[s+'_'+a];
    if(!r)return;
    var st=r.state;
    if(st.blink){window.clearInterval(st.blink);st.blink=null;r.button.className='sarf-play';}
    if(what==='reset'){st.value=[1,1];st.playing='idle';}
    else{st.playing=what==='playing'||what==='loading'?what:'idle';st.round=round;}
    if(st.playing!=='idle'){
      var lit=false;
      st.blink=window.setInterval(function(){lit=!lit;r.button.className='sarf-play'+(lit?' sarf-play-lit':'');},st.playing==='loading'?250:500);
    }
    // the verse being listened to gets the theme's highlighted background
    var on=st.playing!=='idle', cls=String(r.box.className);
    if(on&&!r.lit&&!/(^| )selectedAya( |$)/.test(cls)){r.box.className=cls+' selectedAya';r.lit=true;}
    else if(!on&&r.lit){r.box.className=cls.replace(/ ?selectedAya/g,'');r.lit=false;}
    r.draw();
  };
  // Beside a sarf window the page navigation bar is hidden.
  window.sarfSplit=function(on){
    var bar=document.getElementById('headerBar');
    if(bar)bar.style.display=on?'none':'';
  };
  function scan(){
    if(!document.body)return;
    try{if(window.javaFunction&&window.javaFunction('SARF::SPLIT')===true)window.sarfSplit(true);}catch(e){}
    addPlayButtons();
    try{tajweedOn=!!window.javaFunction&&window.javaFunction('SARF::TAJWEED')===true;}catch(e){tajweedOn=false;}
    var spans=document.getElementsByTagName('span');
    for(var i=0;i<spans.length;i++){
      var anchor=spans[i], s=Number(anchor.getAttribute('data-sarf-sura')), a=Number(anchor.getAttribute('data-sarf-aya'));
      if(!s||!a||anchor.getAttribute('data-sarf-queued'))continue;
      anchor.setAttribute('data-sarf-queued','1');
      (function(el,sura,aya){load(sura,function(chapter){if(chapter[aya]){bind(el,chapter[aya],sura,aya);seatPauseMarks(el);tajweedVerse(el,sura,aya);}});})(anchor,s,a);
    }
  }
  on(window,'load',scan);
})();

