  if(a==='ufdel'){const f=S.U.files.get(id);if(!f||!confirm(f.attach?'Togliere il file e tornare ai dati originali?':'Eliminare quest’uscita caricata da file?'))return;
    try{await S.db.doc('ufile/'+id).delete();await fetch('/api/blob?k='+encodeURIComponent('u:'+id),{method:'DELETE',credentials:'same-origin'});S.D.cache.delete(f.attach||id);
      if(!f.attach&&actIdFromHash()===id)location.hash='#attivita';else render();}catch(x){flash('Non sono riuscito a eliminare.');}return;}
  if(a==='hweight'){e.preventDefault();openModal({kind:'weight'});return;}
  if(a==='hmview'){S.CP.hm=null;S.HM.view=t.dataset.v;render();return;}
  if(a==='hmyear'){const y=t.dataset.v,ys=S.HM.years||[];S.HM.years=ys.includes(y)?ys.filter(x=>x!==y):[...ys,y];render();return;}
  if(a==='hmprev'||a==='hmnext'){if(S.CP.hm){S.CP.hm=cpShift(S.CP.hm,a==='hmprev'?-1:1);render();return;}S.HM.anchor=hmShift(S.HM.view,S.HM.anchor||today(),a==='hmprev'?-1:1);if(S.HM.anchor>today())S.HM.anchor=today();render();return;}
  if(a==='hmtoday'){S.CP.hm=null;S.HM.anchor=today();render();return;}
  if(a==='asport'){e.preventDefault();openModal({kind:'asport',id:t.dataset.id});return;}
  if(a==='apm'){e.preventDefault();openModal({kind:'apm',id:t.dataset.id});return;}
  if(a==='akind'){e.preventDefault();openModal({kind:'akind',id:t.dataset.id});return;}
  if(a==='wkskip'){e.preventDefault();openModal({kind:'wkskip'});return;}
  if(a==='hgoals'){e.preventDefault();openModal({kind:'goals'});return;}
  if(a==='hsetup'){S.H.showSetup=!S.H.showSetup;if(!S.H.info)hFetch('/api/rawin').then(r=>r.json()).then(j=>{S.H.info=j;render();}).catch(()=>{});render();return;}
  if(a==='cust'){cpOpen(t.dataset.k);return;}
  if(a==='pwprev'||a==='pwnext'){const k=t.dataset.k,r=periods()[k.toLowerCase()],p=cpShift({lo:r.from,hi:addDays(r.to,1)},a==='pwprev'?-1:1);Object.assign(S.P[k],{preset:'custom',from:p.lo,to:addDays(p.hi,-1)});render();ensureCurves();return;}
  if(a==='hprev'||a==='hnext'){if(S.CP.h){S.CP.h=cpShift(S.CP.h,a==='hprev'?-1:1);render();return;}S.H.day=addDays(S.H.day||today(),a==='hprev'?-1:1);if(S.H.day>today())S.H.day=today();render();return;}
  if(a==='htoday'){S.CP.h=null;S.H.day=today();render();return;}
  if(a==='hrange'){S.H.range=+t.dataset.v;render();return;}
  if(a==='hcopy'){navigator.clipboard?.writeText(t.dataset.v).then(()=>flash('Copiato.'),()=>flash('Copia a mano: tieni premuto sul testo.'));return;}
  if(a==='gpxShare'||a==='gpxDl'){gpxAction(id,a==='gpxShare');return;}
  if(a==='stab'){S.statTab=t.dataset.v;try{localStorage.setItem('ck_stab',S.statTab)}catch(x){}render();return;}
  if(a==='pmaopen'){S.D.tab='pma';render();setTimeout(()=>document.querySelector('.pma-root')?.scrollIntoView({behavior:'smooth',block:'start'}),50);return;}
  if(a==='pmcedit'){await pmcLoad();S.PMC.edit=String(id);S.D.html='';render();return;}
  if(a==='pmcx'){if(S.PMC)S.PMC.edit=null;S.D.html='';render();return;}
  if(a==='pmcok'){const v=t.dataset.v!=null?0:parseFloat(String(document.getElementById('pmcval')?.value||'0').replace(',','.'));if(!isFinite(v)){flash('Numero non valido.');return;}try{await pmcSave(id,v);flash(v?'Potenza corretta.':'Correzione tolta.');}catch(x){flash(x?.message||'Non salvato.');}return;}
  if(a==='goBike'){S.sel=id;try{localStorage.setItem('ck_sel',id)}catch(x){}location.hash='#bici';return;}
  if(a==='expComp'){exportCsv('comp');return;}
  if(a==='expBackup'){exportBackup();return;}
  if(a==='dla'){fetch('/api/dlall',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({on:t.dataset.v==='1'})}).then(r=>r.json()).then(j=>{S.DLA.st=j;render();flash(j.on?'Download avviato: continua da solo ogni 5 minuti, anche a telefono spento.':'Download fermato.');}).catch(()=>flash('Non riesco a contattare il server.'));return;}
  if(a==='expActs'){exportCsv('acts');return;}
  if(a==='unretire'){try{await S.db.doc('components/'+id).update({retiredAt:null});const c=S.comps.find(x=>x.id===id);if(c)syncBike(c.bikeId);}catch(x){S.dbErr='Modifica non riuscita. Riprova.';render();}return;}
});
$main.addEventListener('change',e=>{
  const c=e.target.dataset.chg,k=e.target.dataset.k;
  if(c==='homering'){ringsSave(+k,e.target.value);return;}
  if(c==='pwpreset'){const cur=periods()[k.toLowerCase()];S.P[k].preset=e.target.value;if(e.target.value==='custom'){S.P[k].from=cur.from;S.P[k].to=cur.to;}render();ensureCurves();return;}
  if(c==='pwfrom'||c==='pwto'){const v=e.target.value;if(v){S.P[k][c==='pwfrom'?'from':'to']=v;const P=S.P[k];if(P.from&&P.to&&P.from>P.to){const t=P.from;P.from=P.to;P.to=t;}render();ensureCurves();}return;}
  if(c==='cfbike'){S.cfBike=e.target.value;render();return;}
  if(c==='cftype'){S.cfType=e.target.value;render();return;}
  if(c==='cfsort'){S.cfSort=e.target.value;render();return;}
  if(c==='cfused'){S.cfUsed=e.target.checked;render();return;}
  if(c==='cplo'||c==='cphi'){if(e.target.value){if(c==='cplo')S.cpl=e.target.value;else S.cph=e.target.value;if(S.cpl&&S.cph&&S.cpl>S.cph){const x=S.cpl;S.cpl=S.cph;S.cph=x;}}render();return;}
  if(c==='anbikeB'||c==='ankgB'||c==='anftpB'||c==='anwattB'){if(S.AN.cmpB){const v=e.target.value,k={anbikeB:'bike',ankgB:'kgO',anftpB:'ftpO',anwattB:'wattO'}[c];S.AN.cmpB={...S.AN.cmpB,[k]:c==='anbikeB'?v:(v&&+String(v).replace(',','.')>0?String(v).replace(',','.'):'')};if(c==='anbikeB')S.AN.cmpB.kgO='';anTouchedCfg();render();}return;}
  if(c==='anbike'){S.AN.bike=e.target.value;S.AN.kgO='';try{localStorage.setItem('ck_anbike',S.AN.bike);}catch(x){}anRefresh();return;}
  if(c==='ankg'||c==='anftp'||c==='anwatt'){const v=e.target.value;S.AN[c==='ankg'?'kgO':c==='anftp'?'ftpO':'wattO']=v&&+v>0?v:'';anRefresh();return;}
  if(c==='antgt'||c==='rptgt') return; /* aggiornati mentre scrivi */
  if(c==='rpnr'){S.AN.rpN=+e.target.value;anRefresh();return;}
  if(c==='arcat'){S.AR.cat=e.target.value;render();return;}
  if(c==='arsrc'){S.AR.src=e.target.value;render();return;}
  if(c==='arsort'){S.AR.sort=e.target.value;render();return;}
  if(c==='dupall'){S.DUP.all=e.target.checked;render();return;}
  if(c==='dupsel'){const id=e.target.dataset.id;if(e.target.checked)S.DUP.sel.add(id);else S.DUP.sel.delete(id);render();return;}
  if(c==='dupselall'){const list=dupPairs().filter(([w])=>S.DUP.all||!w.dup);if(e.target.checked)list.forEach(([w])=>S.DUP.sel.add(w.id));else S.DUP.sel.clear();render();return;}
  if(c==='hacceptold'){S.db.doc('health/opts').set({...(S.H.opts||{}),acceptOldBike:e.target.checked}).catch(()=>flash('Non sono riuscito a salvare.'));return;}
  if(c==='anrain'){S.AN.rainLayer=e.target.checked;S.D.html='';render();return;}
  if(c==='andisl'){const s=e.target.value.trim().replace(',','.'),v=+s;if(s&&!(v>=0&&v<20000)){flash('Scrivi i metri come numero, per esempio 109.');return;}anGndSet('h',s?v:'auto');return;}
  if(c==='anwindf'){S.AN.noWind=e.target.checked?undefined:true;anTouchedCfg();S.D.html='';render();return;}
  if(c==='anspeed'){const v=+e.target.value;if(v>=5&&v<=60){S.AN.speed=v;anRefresh();}return;}
  if(c==='anstart'){S.AN.start=e.target.value;S.AN.wx=null;anTouchedCfg();anWeather();return;}
  if(c==='anpick'){const v=e.target.value;if(v){S.AN.tab='analizza';arOpen(v);}return;}
  if(c==='saf'){S.SA.f=e.target.value;render();return;}
  if(c==='sasort'){S.SA.sort=e.target.value;render();return;}
  if(c==='anwxexp'){S.AN.wxExp=e.target.value;anRefresh();return;}
  if(c==='rpdesc'){S.AN.rpDesc=e.target.checked;anRefresh();return;}
  if(c==='anusewx'){S.AN.useWx=e.target.checked;if(S.AN.useWx&&!S.AN.wx){if(wMan())anRefresh();anWeather();}else anRefresh();return;}
  if(c==='anwxsrc'){S.AN.wxSrc=e.target.value;anRefresh();if(!S.AN.wx)anWeather();return;}
  if(c==='anwdir'){S.AN.wDir=e.target.value;anRefresh();return;}
  if(c==='anwstr'){S.AN.wStr=e.target.value;anRefresh();return;}
  if(c==='axspw'){S.D.axsPw=e.target.checked;S.D.html='';render();return;}
  if(c==='sgbike'){S.SG.effBike=e.target.value;S.D.html='';render();return;}
  if(c==='mcol'){S.D.mhl=null;S.D.mcolPrev=undefined;S.D.mcol=e.target.value;try{localStorage.setItem('ck_mcol',S.D.mcol)}catch(x){}const D=S.D.cache.get(actIdFromHash());if(D){const el=document.querySelector('.dmap');if(el){el.outerHTML=routeMap(D);S.D.html='';}}return;}
  if(c==='pwvirt'){S.P.virt=e.target.checked;render();ensureCurves();return;}
  if(e.target.dataset.chg==='filter'){S.cal.filter=e.target.value;S.A.fkey=null;saveCal();render();}
});
$main.addEventListener('input',e=>{
  if(e.target.dataset.inp==='rng'){const k=e.target.dataset.k;(S.cal.rng=S.cal.rng||{})[k]=e.target.value;S.listMax=100;clearTimeout(S.aqT);S.aqT=setTimeout(()=>{const a=document.activeElement,fk=a?.dataset?.inp==='rng'?a.dataset.k:null,pos=fk?a.selectionStart:0;render();const el=fk&&document.querySelector(`[data-inp="rng"][data-k="${fk}"]`);if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(x){}}},700);return;}
  if(e.target.dataset.inp==='asearch'){S.cal.q=e.target.value;S.listMax=100;clearTimeout(S.aqT);S.aqT=setTimeout(()=>{const pos=e.target.selectionStart;render();const el=document.getElementById('asearch');if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(x){}}},250);return;}
  {const c=e.target.dataset.chg;if(c==='ankg'||c==='anftp'||c==='anwatt'||c==='antgt'||c==='rptgt'||c==='rpcarb'||c==='rpkm'){const k={ankg:'kgO',anftp:'ftpO',anwatt:'wattO',antgt:'tgt',rptgt:'rpTgt',rpcarb:'rpCarb'}[c],v=e.target.dataset.p?hmsRead(c):e.target.value;if(c==='rpkm'){(S.AN.rpKm=S.AN.rpKm||[])[+e.target.dataset.i]=v;}else S.AN[k]=(c==='antgt'||c==='rptgt')?v:(v&&+v>0?v:'');clearTimeout(S.AN.tT);S.AN.tT=setTimeout(()=>{const pos=e.target.selectionStart;anRefresh();const el=document.querySelector(c==='rpkm'?`[data-chg="rpkm"][data-i="${e.target.dataset.i}"]`:e.target.dataset.p?`[data-chg="${c}"][data-p="${e.target.dataset.p}"]`:`[data-chg="${c}"]`);if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(x){}}},700);return;}}
  if(e.target.dataset.inp==='anfq'){S.AN.fq=e.target.value;clearTimeout(S.AN.ft);S.AN.ft=setTimeout(()=>{const pos=e.target.selectionStart;S.D.html='';render();const el=document.getElementById('anfq');if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(x){}}},250);return;}
  if(e.target.dataset.inp==='saq'){S.SA.q=e.target.value;clearTimeout(S.SA.t);S.SA.t=setTimeout(()=>{const pos=e.target.selectionStart;render();const el=document.getElementById('saq');if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(x){}}},250);return;}
  if(e.target.dataset.inp==='arq'){S.AR.q=e.target.value;clearTimeout(S.AR.t);S.AR.t=setTimeout(()=>{const pos=e.target.selectionStart;render();const el=document.getElementById('arq');if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(x){}}},250);return;}
  if(e.target.dataset.inp==='cmpq'){S.CMPK.q=e.target.value;clearTimeout(S.cmpT);S.cmpT=setTimeout(()=>{const r=document.getElementById('cmpres');if(r)r.innerHTML=cmpRes();},150);}
  if(e.target.dataset.inp==='csearch'){S.cq=e.target.value;clearTimeout(S.cqT);S.cqT=setTimeout(()=>{const r=document.getElementById('compres');if(r)r.innerHTML=compResults();},150);}
});
window.addEventListener('hashchange',()=>{$tip.style.display='none';onRoute();});

/* ---------- boot ---------- */
(async()=>{
  const use=n=>window.claude&&typeof window.claude.use==='function'?window.claude.use(n).catch(()=>null):Promise.resolve(null);
  const [mcp,db,dl]=await Promise.all([use('mcp'),use('db'),use('downloads')]);
  S.mcp=mcp;S.db=db;S.dl=dl;S.ready=true;
  if(db){
    const timer=setTimeout(()=>{if(!S.compsLoaded){S.dbErr='Non riesco ancora a leggere i componenti salvati. Controlla la connessione.';render();}},10000);
    db.collection('components').onSnapshot(snap=>{
      S.comps=snap.docs.map(d=>({id:d.id,...d.data()}));
      if(!snap.metadata.fromCache){clearTimeout(timer);if(S.dbErr&&S.dbErr.startsWith('Non riesco ancora'))S.dbErr=null;}
      const first=!S.compsLoaded;S.compsLoaded=true;render();if(first)autoSync();
    },err=>{clearTimeout(timer);S.dbErr='Non riesco a leggere i componenti salvati ('+(err?.code||'errore')+').';render();});
    db.doc('rideset/all').onSnapshot(sn=>{const it=sn.exists?sn.data().items||{}:{};S.RS=new Map(Object.entries(it));render();},()=>{});
    db.doc('punct/all').onSnapshot(sn=>{const it=sn.exists?sn.data().items||{}:{};S.PU=new Map(Object.entries(it));render();},()=>{});
    db.doc('gearover/all').onSnapshot(sn=>{const it=sn.exists?sn.data().items||{}:{};S.GO=new Map(Object.entries(it));S.A.fkey=null;
      if(S.GO.size&&!S.A.map) loadActs().then(render).catch(()=>{});render();},()=>{});
    db.doc('settings/layout').onSnapshot(sn=>{if(sn.exists){S.LY={pages:{},tabs:[],start:'',...sn.data()};if(!S.LYgo){S.LYgo=1;if(!location.hash&&S.LY.start)location.hash=S.LY.start;}try{localStorage.setItem('ck_layout',JSON.stringify(S.LY));}catch(e){}render();}},()=>{});
    db.doc('settings/actkind').onSnapshot(sn=>{const d=sn.exists?sn.data():{};S.AK={man:d?.man||{},auto:d?.auto||{}};render();},()=>{});
    db.doc('settings/wkscan').onSnapshot(sn=>{const dd=sn.exists?sn.data():null;S.WKS=dd?.items||{};
      /* regola nuova (29/11/2026): piano solo se i lap lo confermano → le uscite segnate «piano seguito» vengono riesaminate una volta */
      if(dd&&dd.v!==2){const it={};for(const [k,v] of Object.entries(S.WKS))if(v!=='p')it[k]=v;S.WKS=it;db.doc('settings/wkscan').set({items:it,v:2}).catch(()=>{});}
      S.A.fkey=null;render();},()=>{});
    db.doc('settings/wkans').onSnapshot(sn=>{S.WA=(sn.exists&&sn.data()?.items)||{};if(S.D)S.D.html='';render();},()=>{});
    db.doc('settings/wkskip').onSnapshot(sn=>{const d=sn.exists?sn.data():null;S.WS={from:d?.from||'2026-09-10',to:d?.to||''};S.WKL={};S.WK={};if(S.D)S.D.html='';render();},()=>{});
    db.doc('settings/home').onSnapshot(sn=>{S.home=sn.exists?sn.data():null;render();},()=>{});
    db.collection('bikes').onSnapshot(snap=>{const o={};snap.docs.forEach(d=>o[d.id]={...d.data()});S.bikeCfg=o;render();},()=>{});
    if(window.__ck){
      db.collection('health').onSnapshot(snap=>{const o={};snap.docs.forEach(d=>{const v=d.data();if(d.id==='wdel'){S.H.wdel=v?.ids||{};return;}if(d.id==='goals')S.H.goals=v||{};else if(d.id==='opts')S.H.opts=v||{};else if(d.id==='meta')S.H.meta=v;else if(d.id==='manual')S.H.manual={weight:{},...v};else o[d.id]=v;});S.H.docs=o;S.H.ver++;S.A.fkey=null;render();},()=>{});
      setTimeout(()=>hHrRepair(),4000);/* una volta: battito dei giorni già salvati ricalcolato col dettaglio (notte compresa) */
      db.collection('ufile').onSnapshot(snap=>{const m=new Map();snap.docs.forEach(d=>m.set(d.id,d.data()));S.U.files=m;S.U.ver++;S.A.fkey=null;render();setTimeout(dupAuto,0);},()=>{});
      db.doc('karoo/index').onSnapshot(sn=>{S.K.doc=sn.exists?sn.data():null;S.K.ver++;S.A.fkey=null;render();
        /* l'elenco del Karoo può arrivare dopo la potenza: ricontrolla le uscite da leggere (record dal file del Karoo) */
        if(S.P.map&&!S.P.job)ensureCurves();},()=>{});
      db.doc('descents/all').onSnapshot(sn=>{DS.map=new Map(Object.entries(sn.exists?sn.data().items||{}:{}));DS.ver++;DS.ready=true;S.D.html='';render();},()=>{});
      db.doc('climbs/all').onSnapshot(sn=>{SL.map=new Map(Object.entries(sn.exists?sn.data().items||{}:{}));SL.ver++;SL.ready=true;S.D.html='';render();},()=>{});
      db.doc('mysegs/all').onSnapshot(sn=>{MS.map=new Map(Object.entries(sn.exists?sn.data().items||{}:{}));MS.ver++;MS.ready=true;S.D.html='';render();},()=>{});
      db.doc('segkom/all').onSnapshot(sn=>{KOM.items=(sn.exists&&sn.data()?.items)||{};S.D.html='';render();},()=>{});
      db.doc('settings/ctpause').onSnapshot(sn=>{CT.paused=!!(sn.exists&&sn.data()?.on);render();},()=>{});
      db.doc('counts/all').onSnapshot(sn=>{ctLoad(sn.exists?sn.data():null);},()=>{});
      db.doc('settings/places').onSnapshot(sn=>plLoad(sn.exists?sn.data():null),()=>{});
      db.doc('segarch/all').onSnapshot(sn=>{const it=sn.exists?sn.data().items||{}:{};S.SA.map=new Map(Object.entries(it));render();},()=>{});
      db.doc('settings/actname').onSnapshot(sn=>{S.RN.items=(sn.exists&&sn.data()?.items)||{};rnApply();render();},()=>{});
      db.doc('settings/actsport').onSnapshot(sn=>{S.SP.items=(sn.exists&&sn.data()?.items)||{};spApply();render();},()=>{});
      db.doc('settings/actexcl').onSnapshot(sn=>{S.XC.items=(sn.exists&&sn.data()?.items)||{};S.XC.ver++;S.P.cache=null;render();},()=>{});
      db.doc('settings/actdel').onSnapshot(sn=>{S.XD.items=(sn.exists&&sn.data()?.items)||{};S.XD.ver++;S.A.fkey=null;render();},()=>{});
      db.collection('routes').onSnapshot(snap=>{const m=new Map();snap.docs.forEach(d=>m.set(d.id,d.data()));S.AR.map=m;S.AR.ver++;render();},()=>{});
      db.collection('hwork').onSnapshot(snap=>{const m=new Map();snap.docs.forEach(d=>m.set(d.id,d.data()));S.H.works=m;S.H.ver++;S.A.fkey=null;render();setTimeout(dupAuto,0);},()=>{});
    }
    db.doc('settings/ftp').onSnapshot(sn=>{S.PR.ftp=sn.exists?[...(sn.data().items||[])].sort((a,b)=>a.d<b.d?-1:1):null;render();},()=>{});
    db.doc('settings/hrz').onSnapshot(sn=>{S.PR.hrz=sn.exists?[...(sn.data().items||[])].sort((a,b)=>a.d<b.d?-1:1):null;render();},()=>{});
    db.doc('cardio/all').onSnapshot(sn=>{S.AE.items={...((sn.exists&&sn.data()?.items)||{}),...S.AE.items};S.AE.loaded=true;render();},()=>{S.AE.loaded=true;});
    db.doc('settings/actpm').onSnapshot(sn=>{S.PM.items=(sn.exists&&sn.data()?.items)||{};render();},()=>{});
    setTimeout(seedProfile,1500);
    db.doc('settings/athlete').onSnapshot(sn=>{S.D.ath=sn.exists?sn.data():null;render();},()=>{});
    db.doc('settings/base').onSnapshot(s=>{const it=s.exists?s.data().items:null;S.base=Array.isArray(it)?it.map(x=>({type:x.type,name:x.name})):null;render();},()=>{});
  } else {S.compsLoaded=true;}
  onRoute();
  if(mcp) loadBikes(); else {S.bikesLoading=false;S.bikesErr={code:'no_mcp'};render();}
})();
render();
