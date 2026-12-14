  if(a==='today'){S.CP.cal=null;S.cal.anchor=today();render();return;}
  if(a==='wcAct'){$tip.style.display='none';S.D.from=true;location.hash='#uscita/'+t.dataset.id;window.scrollTo(0,0);return;}
  if(a==='goDay'){const d0=t.dataset.d,l1=acts().filter(it=>it[1]>=d0&&it[1]<addDays(d0,1));if(l1.length===1){$tip.style.display='none';S.D.from=true;location.hash='#uscita/'+l1[0][0];window.scrollTo(0,0);return;}S.CP.cal=null;S.cal.view='giorno';S.cal.anchor=t.dataset.d;saveCal();$tip.style.display='none';render();return;}
  if(a==='goWeek'){S.CP.cal=null;S.cal.view='settimana';S.cal.anchor=t.dataset.d;saveCal();$tip.style.display='none';render();return;}
  if(a==='goMonth'){S.CP.cal=null;S.cal.view='mese';S.cal.anchor=t.dataset.d;saveCal();$tip.style.display='none';render();return;}
  if(a==='goYear'){S.CP.cal=null;S.cal.view='anno';S.cal.anchor=t.dataset.d;saveCal();render();return;}
  if(a==='syncActs'){syncActs();return;}
  if(a==='dsSync'){window.__ck?.syncNow?.();syncActs();return;}
  if(a==='tbig'){S.cal.tbig=S.cal.tbig===t.dataset.v?null:t.dataset.v;render();return;}
  if(a==='cmode'){S.cal.mode=t.dataset.v;S.listMax=100;saveCal();render();return;}
  if(a==='listMore'){S.listMax=(S.listMax||100)+200;render();return;}
  if(a==='punct'){openModal({kind:'punct',ride:id});return;}
  if(a==='bikeInfo'){openModal({kind:'bikeInfo',bike:id});return;}
  if(a==='cstate'){S.cstate=t.dataset.v;render();return;}
  if(a==='copen'){if(e.target.closest('a'))return;S.copen=S.copen===id?null:id;const r=document.getElementById('compres');if(r)r.innerHTML=compResults();else render();return;}
  if(a==='hideBike'){const cur=S.bikeCfg[id]||{};try{await S.db.doc('bikes/'+id).set({...cur,hidden:!cur.hidden});if(!cur.hidden){S.showRetired=false;S.sel=null;}}catch(x){flash('Non sono riuscito a salvare. Riprova.');}render();return;}
  if(a==='rideSetup'){const it=S.A.map?.get(id);const b=it&&rideBikeAny(it);if(b)openModal({kind:'rideSetup',ride:id,bike:b});return;}
  if(a==='setBike'){openModal({kind:'setBike',ride:id});return;}
  if(a==='bikeFilter'){S.cal.bike=(id&&S.cal.bike!==id)?id:null;S.A.fkey=null;render();return;}
  if(a==='pwunit'){S.P.unit=t.dataset.v;render();return;}
  if(a==='pwRetry'){S.P.err=null;ensureCurves();return;}
  if(a==='anfind'){const v=t.dataset.v||'';S.AN.fq='';if(v.startsWith('r:')){S.AN.tab='analizza';arOpen(v.slice(2));}else if(v.startsWith('s:'))saOpen(v.slice(2));return;}
  if(a==='actdel'){actDelete(id);return;}
  if(a==='excl'){openModal({kind:'excl',id:String(id)});return;}
  if(a==='actren'){S.RN.edit=id;render();setTimeout(()=>{const x=document.getElementById('actrename');if(x){x.focus();x.select();}},30);return;}
  if(a==='actrenx'){S.RN.edit=null;render();return;}
  if(a==='actrenok'||a==='actrenorig'){const nm=a==='actrenok'?(document.getElementById('actrename')?.value||'').trim():'';S.RN.edit=null;render();rnSave(id,nm).then(()=>{render();flash(nm?'Nome salvato.':'Rimesso il nome originale.');}).catch(()=>flash('Non sono riuscito a salvare il nome.'));return;}
  if(a==='stup'){stUpload(id);return;}
  if(a==='stupGo'){location.hash='uscita/'+id;setTimeout(()=>stUpload(id),300);return;}
  if(a==='origDl'){origDl(id);return;}
  if(a==='xdopen'){S.XD.open=!S.XD.open;render();return;}
  if(a==='xdrest'){actRestore(t.dataset.v);return;}
  if(a==='xdkill'){actForget(t.dataset.v);return;}
  if(a==='cmpGpx'){const aid=S.CMPK?.a||String(id);pickFile(f=>cmpGpx(aid,f));return;}
  if(a==='cmptrk'){S.D.cmpTrk=t.dataset.v;S.D.html='';render();return;}
  if(a==='cmpClear'){delete S.CMP[id];S.D.html='';render();return;}
  if(a==='simMap'){const L=simOvl(id),v=String(t.dataset.v),k=L.indexOf(v);if(k<0)L.push(v);else L.splice(k,1);S.D.html='';render();return;}
  if(a==='simMapClr'){if(S.D.ovl)delete S.D.ovl[String(id)];S.D.html='';render();return;}
  if(a==='cmpWith'){cmpDone(String(id),t.dataset.v);return;}
  if(a==='cmpPick'){cmpPick(String(id));return;}
  if(a==='cmpPlan'){cmpDone(S.CMPK?.a||String(id),'analisi');return;}
  if(a==='cmpOff'){S.CMPK=null;render();return;}
  if(a==='openAct'&&S.CMPK&&String(id)!==S.CMPK.a){e.preventDefault();cmpDone(S.CMPK.a,String(id));return;}
  if(a==='openAct'){e.preventDefault();S.D.from=true;location.hash='#uscita/'+id;window.scrollTo(0,0);return;}
  if(a==='actnav'){if(id){document.body.classList.remove('tbopen');NAV.rep=true;location.replace('#uscita/'+id);window.scrollTo(0,0);}return;}
  if(a==='dback'){if(NAV.cur?.tab){NAV.ride=null;NAV.go=NAV.list?.hash?.startsWith('#attivita')?NAV.list:null;location.hash=NAV.go?NAV.go.hash:'#attivita';return;}navBack('#attivita');return;}
  if(a==='dx'){S.D.x=t.dataset.v;render();return;}
  if(a==='mzoom'){mapZoom(+t.dataset.v);return;}
  if(a==='mfull'){mapFull(!S.D.full);return;}
  if(a==='dmap'){S.D.map=t.dataset.v;try{localStorage.setItem('ck_map',S.D.map)}catch(x){}render();return;}
  if(a==='deftp'){S.D.tab='curva';render();setTimeout(()=>document.querySelector('.eftp1')?.scrollIntoView({behavior:'smooth',block:'center'}),50);return;}
  if(a==='deftpsave'){const v=+t.dataset.v,d=t.dataset.d,list=[...(S.PR.ftp||[])].filter(x=>x.d!==d);list.push({d,v,src:'stimato da un’uscita'});list.sort((a,b)=>a.d<b.d?-1:1);S.db.doc('settings/ftp').set({items:list}).then(()=>{S.D.cache.clear();render();flash('FTP salvato nel Profilo dal '+itDate(d)+'.');}).catch(()=>flash('Non sono riuscito a salvare.'));return;}
  if(a==='dselm'){S.D.selMode=!S.D.selMode;render();return;}
  if(a==='dzout'){S.D.zoom=null;S.D.cur=null;render();return;}
  if(a==='dzoomc'){const D=S.D.cache.get(actIdFromHash()),c=D?.climbs?.[+t.dataset.v];if(c){S.D.zoom={id:D.id,i0:c.i0,i1:Math.min(c.i1,D.n-1)};S.D.cur=null;if(D.route)S.D.mwTab='grafici';S.D.html='';render();mwZoomShow();}return;}
  if(a==='dtab'){S.D.tab=t.dataset.v;render();return;}
  if(a==='csel'){const i=+t.dataset.v;S.D.csel=S.D.csel===i?null:i;S.D.hlr=null;const D=S.D.cache.get(actIdFromHash());
    if(D?.route){if(S.D.csel==null)S.D.mv=mapFit(D);else{const c=D.climbs[i];mwFocus(D,c.i0,c.i1);}}
    S.D.html='';render();mwShowMap();return;}
  /* pannello accanto alla mappa */
  if(a==='wkhl'){const D=S.D.cache.get(actIdFromHash()),s=D?.wk?.sc?.steps?.[+t.dataset.v];if(!s||!s.found)return;const tt=D._a.t,i0=wkSec2i(tt,s.a),i1=wkSec2i(tt,s.b);
    const same=S.D.hlr?.key===D.id&&S.D.hlr.wk===+t.dataset.v;S.D.hlr=same?null:{key:D.id,i0,i1,c:s.below?'#e5484d':'#16a34a',wk:+t.dataset.v};S.D.csel=null;
    if(same)S.D.mv=mapFit(D);else mwFocus(D,i0,i1);S.D.zoom=same?null:{id:D.id,i0,i1:Math.min(i1,D.n-1)};S.D.html='';render();if(!same){const m=document.querySelector('.dmap');if(m){const r=m.getBoundingClientRect();if(r.bottom<80||r.top>innerHeight-80)m.scrollIntoView({behavior:'smooth',block:'start'});}}return;}
  if(a==='laphl'){const D=S.D.cache.get(actIdFromHash()),i=+t.dataset.v,l=D?.laps?.[i];if(!l||!(l.end_index>l.start_index))return;const i0=l.start_index,i1=Math.min(l.end_index,D.n-1);
    const same=S.D.hlr?.key===D.id&&S.D.hlr.lap===i;S.D.hlr=same?null:{key:D.id,i0,i1,c:'#f97316',lap:i};S.D.csel=null;
    if(same)S.D.mv=D.route?mapFit(D):null;else mwFocus(D,i0,i1);S.D.zoom=same?null:{id:D.id,i0,i1};S.D.html='';render();return;}
  if(a==='wkans'){const id=actIdFromHash(),v=+t.dataset.v,items={...S.WA,[id]:v};S.WA=items;{const D0=S.D.cache.get(id);if(D0)D0._akDone=0;}if(!v&&S.D.tab==='wk'&&!wkDetect(S.D.cache.get(id)||{}))S.D.tab='stat';S.D.html='';render();
    S.db.doc('settings/wkans').set({items}).catch(()=>flash('Non sono riuscito a salvare.'));return;}
  if(a==='axsm'){S.D.axsM=t.dataset.v;S.D.html='';render();return;}
  if(a==='sgcmpx'){S.SG.cmp=null;S.D.html='';render();return;}
  if(a==='sgsort'){S.SG.effSort=t.dataset.v;S.D.html='';render();return;}
  if(a==='sgall'){S.SG.effAll=!S.SG.effAll;S.D.html='';render();return;}
  if(a==='sgcm'){const v=t.dataset.v,s=S.SG.cmpM;S.SG.cmpM=s.includes(v)?s.filter(k=>k!==v):[...s,v];S.D.html='';render();return;}
  if(a==='dpinx'){S.D.pin=null;pinRedraw();return;}
  if(a==='mwopen'){mwFs(true);S.D.html='';render();return;}
  if(a==='mwfsx'){mwFs(false);S.D.html='';render();return;}
  if(a==='mapreset'){const D=S.D.cache.get(actIdFromHash());if(!D)return;if(S.D.mhl){if(S.D.mcolPrev!==undefined)S.D.mcol=S.D.mcolPrev;S.D.mcolPrev=undefined;S.D.mhl=null;}S.D.hlr=null;S.D.csel=null;if(D.route)S.D.mv=mapFit(D);S.D.html='';render();return;}
  if(a==='mwtab'){if(!mwWide())mwFs(true);S.D.mwTab=t.dataset.v;try{localStorage.setItem('ck_mwtab',S.D.mwTab)}catch(x){}S.D.html='';render();return;}
  if(a==='mwpin'){S.D.mwPin=!S.D.mwPin;try{localStorage.setItem('ck_mwpin',S.D.mwPin?'1':'0')}catch(x){}S.D.html='';render();return;}
  if(a==='mwov'){S.D.mwov=t.dataset.v==='1';try{localStorage.setItem('ck_mwov',S.D.mwov?'1':'0')}catch(x){}S.D.html='';render();return;}
  if(a==='mwch'){const D=S.D.cache.get(actIdFromHash());if(!D)return;const av=mwChAv(D)[1],v=t.dataset.v;let s=mwChSel(av);
    s=v==='all'?av.map(x=>x[0]):v==='none'?[]:s.includes(v)?s.filter(k=>k!==v):av.map(x=>x[0]).filter(k=>k===v||s.includes(k));
    S.D.mwch=s;try{localStorage.setItem('ck_mwch',JSON.stringify(s))}catch(x){}S.D.html='';render();return;}
  if(a==='sghl'||a==='dzoomr'||a==='sgan'||a==='sgsave'||a==='sgstar'||a==='sgeff'||a==='sgcmp'){const D=S.D.cache.get(actIdFromHash());if(!D)return;
    const L=D.id==='analisi'?S.SG.list:D.segs,g=L?.[+t.dataset.v];if(!g)return;
    if(a==='sghl'){const h=S.D.hlr,same=h&&h.key===mwKey(D)&&h.i0===g.i0&&h.i1===g.i1;
      if(S.D.mhl){if(S.D.mcolPrev!==undefined)S.D.mcol=S.D.mcolPrev;S.D.mcolPrev=undefined;S.D.mhl=null;}
      if(same){S.D.hlr=null;S.D.mv=mapFit(D);}else{S.D.hlr={key:mwKey(D),i0:g.i0,i1:g.i1,c:MW_SEG};S.D.csel=null;mwFocus(D,g.i0,g.i1);if(D.id!=='analisi'&&!g.prT&&g.pr!==1)sgDet(g.id);}
      S.D.html='';render();mwShowMap();return;}
    if(a==='dzoomr'){S.D.zoom={id:D.id,i0:g.i0,i1:Math.min(g.i1,D.n-1)};S.D.cur=null;S.D.mwTab='grafici';S.D.html='';render();mwZoomShow();return;}
    if(a==='sgan'){actSegOpen(D,g);return;}
    if(a==='sgeff'){sgEffLoad(g.id);return;}
    if(a==='sgcmp'){const v=t.dataset.e;let e;
      if(v==='pr'){const d=S.SG.det[g.id]||{},act=g.prAct||d.prAct;if(!act){flash('Strava non mi dice in che uscita hai fatto il record.');return;}e={eid:'pr',act:String(act),el:g.prT||d.pr,date:String(g.prD||d.prDate||'')};}
      else e=S.SG.eff[g.id]?.list?.find(x=>x.eid===v);
      if(!e)return;if(S.SG.cmp?.key===g.id+'|'+e.eid&&!S.SG.cmp.err){S.SG.cmp=null;S.D.html='';render();return;}
      sgCmpLoad(D,g,e).then(()=>document.querySelector('.cmpbox')?.scrollIntoView({behavior:'smooth',block:'nearest'}));return;}
    if(a==='sgsave'){actSegSave(D,g,null).then(()=>flash('Segmento salvato nell’archivio (Analisi → 🟧 Segmenti).')).catch(()=>flash('Non sono riuscito a salvarlo.'));return;}
    if(a==='sgstar'){const on=!S.SA.map.get(String(g.id))?.star;actSegSave(D,g,on).then(()=>flash(on?'⭐ Aggiunto ai segmenti preferiti.':'Tolto dai preferiti.')).catch(()=>flash('Non sono riuscito a salvarlo.'));return;}}
  if(a==='sgfav'){const x=saGet(t.dataset.id);if(!x){flash('Questo segmento non è ancora nell’archivio.');return;}saStar(String(t.dataset.id),!x.star).catch(()=>flash('Non sono riuscito a salvare.'));return;}
  if(a==='dcmp'){S.D.cmp=t.dataset.v;render();return;}
  if(a==='dretry'){S.D.err=null;render();return;}
  if(a==='dzones'){S.D.from=true;location.hash='#profilo';return;}
  if(a==='pradd'){S.PR.add=t.dataset.k||null;render();return;}
  if(a==='prsave'){profSave(t.dataset.k);return;}
  if(a==='preftp'){const v=+t.dataset.v,list=[...(S.PR.ftp||[])].filter(x=>x.d!==today());list.push({d:today(),v,src:'eFTP dalle uscite'});list.sort((a,b)=>a.d<b.d?-1:1);S.db.doc('settings/ftp').set({items:list}).then(()=>{S.D.cache.clear();render();flash('FTP aggiornato.');}).catch(()=>flash('Non sono riuscito a salvare.'));return;}
  if(a==='prdel'){const k=t.dataset.k,i=+t.dataset.v,list=[...(k==='ftp'?S.PR.ftp:S.PR.hrz)||[]];if(!confirm('Eliminare questo valore dallo storico?'))return;list.splice(i,1);S.db.doc(k==='ftp'?'settings/ftp':'settings/hrz').set({items:list}).then(()=>{S.D.cache.clear();render();}).catch(()=>flash('Non sono riuscito a salvare.'));return;}
  if(a==='wcmp'){loadCompare(id);return;}
  if(a==='dupedit'){(S.DUP.edit=S.DUP.edit||new Set()).add(id);render();return;}
  if(a==='dupopen'){S.DUP.open=true;render();return;}
  if(a==='dupclose'){S.DUP.open=false;render();return;}
  if(a==='dupbulk'){const v=t.dataset.v,ids=[...S.DUP.sel];S.DUP.sel.clear();Promise.all(ids.map(i=>dupApply(i,v))).then(()=>flash(`Fatto: ${ids.length} doppioni sistemati.`)).catch(()=>flash('Non sono riuscito a salvare tutto.'));return;}
  if(a==='wdup'){const v=t.dataset.v;dupApply(id,v).then(()=>{if(v==='strava'){const w0=S.H.wlast?.[id];flash('Copia del Watch eliminata.');if(location.hash==='#uscita/'+id)location.hash=w0?.match?'#uscita/'+w0.match:'#attivita';}}).catch(()=>flash('Non sono riuscito a salvare.'));return;}
  if(a==='hproc'){processHealth();return;}
  if(a==='ksync'){syncKaroo(true);return;}
  if(a==='tsel'){const v=t.dataset.v,c=S.cal;let sel=[...(c.sel||[])];
    if(!v) sel=[];else if(sel.includes(v)) sel=sel.filter(x=>x!==v);else{sel.push(v);if(v==='bici')sel=sel.filter(x=>!x.startsWith('b:'));if(v.startsWith('b:'))sel=sel.filter(x=>x!=='bici');}
    c.sel=sel;c.filter=sel.length&&sel.every(x=>x==='bici'||x.startsWith('b:'))?'bici':'tutte';S.A.fkey=null;saveCal();render();return;}
  if(a==='wkscan'){if(t.dataset.v==='stop'){if(S.WSC)S.WSC.stop=1;}else runWkScan();render();return;}
  if(a==='wksel'){S.cal.wk=t.dataset.v||'';S.A.fkey=null;render();return;}
  if(a==='filtOpen'){S.cal.fOpen=!S.cal.fOpen;render();return;}
  if(a==='rngx'){S.cal.rng=null;S.A.fkey=null;render();return;}
  if(a==='filtClose'){S.cal.fOpen=false;render();return;}
  if(a==='tsubopen'){S.cal.bsubOpen=!S.cal.bsubOpen;render();return;}
  if(a==='anlink'){const v=document.getElementById('anlink')?.value;if(v)anLoad(anFromLink(v).then(r=>{r.link=v.trim();return r;}));return;}
  if(a==='aneftp'){S.AN.ftpO=t.dataset.v;anRefresh();return;}
  if(a==='mmzoom'){mmZoom(id,+t.dataset.v);return;}
  if(a==='mmfit'){delete S.MM[id];render();return;}
  if(a==='mmfull'){const M=S.MM[id];if(M){M.full=!M.full;document.body.style.overflow=M.full?'hidden':'';}render();return;}
  if(a==='toanalisi'){const D=S.D.cache.get(id),s=D?._s,it=actItem(id),LL=s?.location||s?.latlng;if(!LL?.length){flash('Questa attività non ha la traccia GPS.');return;}
    const P=LL.map((p,i)=>p?[p[0],p[1],s.altitude?.[i]??null]:null).filter(Boolean);const sid=/^\d+$/.test(String(id))?String(id):(S.H?.works?.get(id)?.match||null);
    const R=anPoints(P,(it?.[6]||'Uscita')+' · '+itDate(String(it?.[1]||'').slice(0,10)),'attivita',{actId:sid||null});
    S.AN.tab='analizza';location.hash='#analisi';anLoad(Promise.resolve(R));return;}
  if(a==='anhist'){S.AN.hist=S.AN.hist===t.dataset.v?null:t.dataset.v;S.D.html='';render();return;}
  if(a==='hftp'){S.HFTP=!S.HFTP;render();return;}
  if(a==='antcol'){const L=anLay(),k=t.dataset.v;if(L.col[k])delete L.col[k];else L.col[k]=true;anTouched();render();return;}
  if(a==='antmv'){const L=anLay(),k=t.dataset.v,i=L.order.indexOf(k),j=i+ +t.dataset.d;if(j>=0&&j<L.order.length){[L.order[i],L.order[j]]=[L.order[j],L.order[i]];anTouched();render();}return;}
  if(a==='anthide'){const L=anLay(),k=t.dataset.v;if(L.hid[k])delete L.hid[k];else L.hid[k]=true;anTouched();render();return;}
  if(a==='ancmp'){const A=S.AN;if(A.cmpB)A.cmpB=null;else{A.cmpB={...anSetNow(),kgO:''};if(A.int==='target'){A.cmpM='tempo';A.cmpB.int='mid';}}anTouchedCfg();render();return;}
  if(a==='ancmpm'){const A=S.AN;A.cmpM=t.dataset.v;if(A.cmpM==='tempo'){if(!parseHM(A.tgt)){const T=a0T(S.D.cache.get('analisi')||{});A.tgt=Math.floor(T/3600)+':'+Math.floor(T%3600/60)+':0';}}else{if(A.int==='target')A.int='mid';if(A.cmpB?.int==='target')A.cmpB.int='mid';}anRefresh();return;}
  if(a==='ancmpuse'){const B=anCmpB();if(B){const cur=anSetNow();for(const k of ANSETK)S.AN[k]=B[k];S.AN.cmpB=cur;anRefresh();}return;}
  if(a==='anintB'||a==='anassB'){if(S.AN.cmpB){S.AN.cmpB={...S.AN.cmpB,[a==='anintB'?'int':'ass']:t.dataset.v};anTouchedCfg();render();}return;}
  if(a==='anset'){S.AN.setOpen=t.dataset.v?true:!S.AN.setOpen;render();if(t.dataset.v)document.querySelector('.ansetp')?.scrollIntoView({behavior:'smooth',block:'center'});return;}
  if(a==='anpick2'){S.AN.pickOpen=!S.AN.pickOpen;render();if(S.AN.pickOpen)setTimeout(()=>document.getElementById('anlink')?.focus(),30);return;}
  if(a==='ansub'){S.AN.sub=t.dataset.v;anSaveLast();render();return;}
  if(a==='ansmv'){const L=anLay2(),k=t.dataset.v,i=L.order.indexOf(k),j=i+ +t.dataset.d;if(j>=0&&j<L.order.length){[L.order[i],L.order[j]]=[L.order[j],L.order[i]];anSaveLast();render();}return;}
  if(a==='anshide'){const L=anLay2(),k=t.dataset.v;if(L.hid[k])delete L.hid[k];else L.hid[k]=true;anSaveLast();render();return;}
  if(a==='anslayreset'){S.AN.lay2=null;anSaveLast();render();return;}
  if(a==='anlayedit'){S.AN.layEdit=!S.AN.layEdit;render();return;}
  if(a==='anpre'){anApplyPreset(t.dataset.v);return;}
  if(a==='anpreman'){S.ANP.manage=!S.ANP.manage;render();return;}
  if(a==='anpresave'){const p=anPresets().find(x=>x.id===S.ANP.cur);if(p){S.ANP.list=anPresets().map(x=>x.id===p.id?{...x,lay:JSON.parse(JSON.stringify(anLay())),cfg:{...anCfgNow(),...(x.withRoute?Object.fromEntries(ANCFG_ROUTE.map(k=>[k,S.AN[k]])):{})}}:x);S.ANP.dirty=false;S.ANP.layDirty=false;anSavePresets().then(()=>flash('Preset salvato.')).catch(()=>flash('Non sono riuscito a salvare.'));render();}return;}
  if(a==='anprenew'){const nm=document.getElementById('anpnew')?.value.trim();if(!nm){flash('Scrivi un nome.');return;}const wr=document.getElementById('anpnewr')?.checked;const id='p'+Date.now().toString(36);S.ANP.list=[...anPresets(),{id,name:nm,withRoute:!!wr,lay:JSON.parse(JSON.stringify(anLay())),cfg:{...anCfgNow(),...(wr?Object.fromEntries(ANCFG_ROUTE.map(k=>[k,S.AN[k]])):{})}}];S.ANP.cur=id;S.ANP.dirty=false;S.ANP.layDirty=false;anSavePresets().then(()=>flash('Preset creato.')).catch(()=>{});render();return;}
  if(a==='anpredup'){const p=anPresets().find(x=>x.id===t.dataset.v);if(p){S.ANP.list=[...anPresets(),{...JSON.parse(JSON.stringify(p)),id:'p'+Date.now().toString(36),name:p.name+' (copia)'}];anSavePresets().catch(()=>{});render();}return;}
  if(a==='anpredel'){S.ANP.list=anPresets().filter(x=>x.id!==t.dataset.v);if(S.ANP.cur===t.dataset.v)S.ANP.cur=null;anSavePresets().catch(()=>{});render();return;}
  if(a==='anprenames'){S.ANP.list=anPresets().map(x=>({...x,name:document.querySelector(`[data-anpn="${x.id}"]`)?.value.trim()||x.name}));anSavePresets().then(()=>flash('Nomi salvati.')).catch(()=>{});render();return;}
  if(a==='anprereset'){S.ANP.list=JSON.parse(JSON.stringify(AN_PRESETS0));anSavePresets().catch(()=>{});render();return;}
  if(a==='anren'){S.AN.renaming=!S.AN.renaming;S.D.html='';render();setTimeout(()=>document.getElementById('anrename')?.focus(),30);return;}
  if(a==='anclear'){if(!confirm('Togliere il percorso caricato e ripartire da zero?'))return;Object.assign(S.AN,{route:null,parent:null,wx:null,err:null,busy:null,renaming:false,autoFor:null});S.SG.list=null;S.D.csel=null;if(S.D.zoom?.id==='analisi')S.D.zoom=null;S.D.cache.delete('analisi');blobPut('analisi:last',{}).catch(()=>{});S.D.html='';render();return;}
  if(a==='anrenok'){const nm=document.getElementById('anrename')?.value.trim();S.AN.renaming=false;if(nm){const R=S.AN.route;R.name=nm;const f=arFind(R);if(f)S.db.doc('routes/'+f.id).set({...f,name:nm}).catch(()=>{});
    if(R.seg){R.seg.name=nm;(async()=>{const cur=(await S.db.doc('segarch/all').get()).data()?.items||{};if(cur[R.seg.id]){cur[R.seg.id].name=nm;cur[R.seg.id].own=true;await S.db.doc('segarch/all').set({items:cur});}})().catch(()=>{});}
    if(!R.seg)blobPut('analisi:last',R).catch(()=>{});anRefresh();}else{S.D.html='';render();}return;}
  if(a==='arfav'){const r=S.AR.map.get(id);if(r)S.db.doc('routes/'+id).set({...r,fav:!r.fav}).catch(()=>flash('Non sono riuscito a salvare.'));return;}
  if(a==='sastar'){saStarred();return;}
  if(a==='sareord'){S.SA.reord=!S.SA.reord;render();return;}
  if(a==='arreord'){S.AR.reord=!S.AR.reord;render();return;}
  if(a==='samv'){saReorder(id,+t.dataset.v).catch(()=>flash('Non sono riuscito a salvare l’ordine.'));return;}
  if(a==='armv'){arReorder(id,+t.dataset.v).catch(()=>flash('Non sono riuscito a salvare l’ordine.'));return;}
  if(a==='saedit'){S.SA.edit=S.SA.edit===id?null:id;render();return;}
  if(a==='sastore'){const g=k=>document.querySelector(`[data-saf="${k}"][data-id="${id}"]`)?.value??'';const nm=g('name').trim(),nt=g('note').trim();S.SA.edit=null;
    if(MS.map.has(id)){dsMod(c=>{if(c[id]){if(nm)c[id].name=nm;c[id].note=nt;}},MS).then(()=>{S.D.html='';render();}).catch(()=>flash('Non sono riuscito a salvare.'));return;}
    (async()=>{const cur=(await S.db.doc('segarch/all').get()).data()?.items||{};if(cur[id]){if(nm&&nm!==cur[id].name){cur[id].name=nm;cur[id].own=true;}cur[id].note=nt;await S.db.doc('segarch/all').set({items:cur});}if(S.AN.route?.seg&&String(S.AN.route.seg.id)===String(id)&&nm){S.AN.route.name=nm;S.AN.route.seg.name=nm;anRefresh();}})().then(()=>flash('Salvato.')).catch(()=>flash('Non sono riuscito a salvare.'));render();return;}
  if(a==='saopen'){saOpen(id);return;}
  if(a==='sadel'){S.SA.del=id;render();return;}
  if(a==='sadelno'){S.SA.del=null;render();return;}
  if(a==='sadelok'){S.SA.del=null;if(MS.map.has(id)){dsMod(c=>{delete c[id];},MS).then(()=>{S.D.html='';render();}).catch(()=>flash('Non sono riuscito a eliminarlo.'));return;}(async()=>{const cur=(await S.db.doc('segarch/all').get()).data()?.items||{};delete cur[id];await S.db.doc('segarch/all').set({items:cur});})().catch(()=>flash('Non sono riuscito a eliminarlo.'));return;}
  if(a==='arstrava'){arStravaImport(false);return;}
  if(a==='arrwgps'){arRwImport();return;}
  if(a==='sgfind'){anSegFind();return;}
  if(a==='sgopen'){anSegOpen(id);return;}
  if(a==='sgback'){anSegBack();return;}
  if(a==='rpon'){S.AN.rpOn=!S.AN.rpOn;anRefresh();return;}
  if(a==='rptype'){S.AN.rpType=t.dataset.v;anRefresh();return;}
  if(a==='rpmargin'){S.AN.rpMargin=t.dataset.v;anRefresh();return;}
  if(a==='rpgoal'){S.AN.rpGoal=t.dataset.v;anRefresh();return;}
  if(a==='rpprint'){planPrint(t.dataset.v==='small');return;}
  if(a==='rpshare'){planShare();return;}
  if(a==='anint'){S.AN.int=t.dataset.v;anRefresh();return;}
  if(a==='angrp'){S.AN.grp=t.dataset.v==='1';anRefresh();return;}
  if(a==='angrpB'){if(S.AN.cmpB){S.AN.cmpB={...S.AN.cmpB,grp:t.dataset.v==='1'};anTouchedCfg();render();}return;}
  if(a==='anmud'){S.AN.mud=t.dataset.v==='1';anRefresh();return;}
  if(a==='angndg'){anGndSet('g',t.dataset.v);return;}
  if(a==='angndc'){anGndSet('c',t.dataset.v);return;}
  if(a==='angnda'){anGndSet('a',t.dataset.v);return;}
  if(a==='anpzsel'){S.AN.pzSel=!S.AN.pzSel;render();return;}
  if(a==='anpzout'){S.AN.pz=null;S.AN.pzSel=false;render();return;}
  if(a==='ancmplink'){S.AN.cmpLink=!S.AN.cmpLink;anTouchedCfg();render();return;}
  if(a==='anass'){S.AN.ass=t.dataset.v;anRefresh();return;}
  if(a==='anreset'){S.AN.kgO=S.AN.ftpO=S.AN.wattO='';anRefresh();return;}
  if(a==='homeedit'){S.homeEdit=!S.homeEdit;S.LYedit=S.homeEdit;render();return;}
  if(a==='homemv'){const L=[...homeLayout()],i=+t.dataset.v,j=i+ +t.dataset.d;if(j>=0&&j<L.length){[L[i],L[j]]=[L[j],L[i]];homeSave(L);}return;}
  if(a==='homerm'){homeSave(homeLayout().filter(k=>k!==t.dataset.v));return;}
  if(a==='homeadd'){homeSave([...homeLayout(),t.dataset.v]);return;}
  if(a==='cmini'){S.cmini=t.dataset.v==='1';try{localStorage.setItem('ck_cmini',S.cmini?'1':'');}catch(x){}render();return;}
  if(a==='cmtog'){S.cmOpen=S.cmOpen||new Set();if(S.cmOpen.has(id))S.cmOpen.delete(id);else S.cmOpen.add(id);render();return;}
  if(a==='costtog'){S.costOpen=!S.costOpen;render();return;}
  if(a==='cpview'){S.cpv=t.dataset.v;S.cpa=today();render();return;}
  if((a==='cpprev'||a==='cpnext')&&S.cpv==='libero'){const p=cpShift(S.cper,a==='cpprev'?-1:1);S.cpl=p.lo;S.cph=addDays(p.hi,-1);render();return;}
  if(a==='cpprev'||a==='cpnext'){S.cpa=shift(S.cpv,S.cpa||today(),a==='cpprev'?-1:1);if(S.cpa>today())S.cpa=today();render();return;}
  if(a==='cptoday'){S.cpa=today();render();return;}
  if(a==='cbtog'){S.cbCol=S.cbCol||new Set();if(S.cbCol.has(id))S.cbCol.delete(id);else S.cbCol.add(id);try{localStorage.setItem('ck_cbcol',JSON.stringify([...S.cbCol]));}catch(x){}render();return;}
  if(a==='cball'){S.cbCol=t.dataset.v==='1'?new Set(S.comps.map(c=>c.bikeId)):new Set();try{localStorage.setItem('ck_cbcol',JSON.stringify([...S.cbCol]));}catch(x){}render();return;}
  if(a==='antab'){PL.open.clear();S.AN.tab=t.dataset.v;render();return;}
  if(a==='arsave'){arSave(t.dataset.v==='copy');return;}
  if(a==='aropen'){arOpen(id);return;}
  if(a==='favopen'){const v=String(id||'');if(v.startsWith('r:'))arOpen(v.slice(2));else if(v.startsWith('s:'))saOpen(v.slice(2));return;}
  if(a==='aredit'){S.AR.edit=S.AR.edit===id?null:id;render();return;}
  if(a==='arstore'){const r=S.AR.map.get(id);if(r){const g=k=>document.querySelector(`[data-arf="${k}"][data-id="${id}"]`)?.value??'';S.db.doc('routes/'+id).set({...r,name:g('name').trim()||r.name,note:g('note').trim(),cat:g('cat').trim()}).then(()=>{S.AR.edit=null;render();flash('Salvato.');}).catch(()=>flash('Non sono riuscito a salvare.'));}return;}
  if(a==='ardel'){S.AR.del=id;render();return;}
  if(a==='ardelno'){S.AR.del=null;render();return;}
  if(a==='ardelok'){S.AR.del=null;const r=S.AR.map.get(id);S.db.doc('routes/'+id).delete().then(()=>{if(r?.copy)fetch('/api/blob?k='+encodeURIComponent('route:'+id),{method:'DELETE',credentials:'same-origin'}).catch(()=>{});flash('Percorso tolto dall’archivio.');}).catch(()=>flash('Non sono riuscito a eliminarlo.'));return;}
  if(a==='arcopy'){arAddCopy(id);return;}
  if(a==='anfile'){pickFile(f=>anLoad(anFromFile(f)));return;}
  if(a==='anwx'){anWeather();return;}
  if(a==='anosm'){S.AN.osmFor=null;anOSM();return;}
  if(a==='anhl'){/* fondo / tipo di strada sulla mappa: tutto il tipo, una voce che risalta, o torna come prima */
    const k=t.dataset.k,v=t.dataset.v;
    if(v==='off'){if(S.D.mcolPrev!==undefined)S.D.mcol=S.D.mcolPrev;S.D.mcolPrev=undefined;S.D.mhl=null;}
    else{S.D.hlr=null;if(!S.D.mhl)S.D.mcolPrev=S.D.mcol;S.D.mcol=k;const c=v==='all'?null:+v;S.D.mhl=S.D.mhl&&S.D.mhl.k===k&&S.D.mhl.c===c&&c!=null?{k,c:null}:{k,c};}
    S.D.html='';render();const m=document.querySelector('.dmap');if(m&&v!=='off'){const r=m.getBoundingClientRect();if(r.bottom<60||r.top>innerHeight-60)m.scrollIntoView({behavior:'smooth',block:'center'});}return;}
  if(a==='anmcol'){S.D.mcol=t.dataset.v;S.D.html='';render();document.querySelector('.dmap')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
  if(a==='ufnew'){pickFile(f=>uploadFile(f,null));return;}
  if(a==='ufup'){pickFile(f=>uploadFile(f,id));return;}
