const ANT_ALL=Object.keys(ANT_T);
const ANCFG_KEYS=['cmpB','cmpM','cmpLink','grp','bike','int','tgt','kgO','ftpO','wattO','ass','useWx','wxExp','rpOn','rpType','rpGoal','rpTgt','rpMargin','rpDesc','rpCarb','noWind','mud'];
const ANCFG_ROUTE=['rpN','rpKm','start','wxSrc','wDir','wStr'];
const mkLay=(order,col=[],hid=[])=>({order:[...order,...ANT_ALL.filter(k=>!order.includes(k))],col:Object.fromEntries(col.map(k=>[k,true])),hid:Object.fromEntries([...hid,...ANT_ALL.filter(k=>!order.includes(k))].map(k=>[k,true]))});
const AN_PRESETS0=[
  {id:'completa',name:'Analisi completa',lay:mkLay(['ftp','percorso','riepilogo','mappa','profilo','salite','fondo','meteo','segmenti','stima','gara'],['ftp']),cfg:{int:'mid',rpOn:false}},
  {id:'gara',name:'Gara',lay:mkLay(['percorso','riepilogo','mappa','meteo','gara','stima','salite','segmenti','profilo'],['stima','salite','segmenti','profilo']),cfg:{int:'max',useWx:true,rpOn:true,rpType:'gruppo',rpGoal:'max'}},
  {id:'tranquilla',name:'Uscita tranquilla',lay:mkLay(['percorso','riepilogo','mappa','stima','meteo','fondo','salite'],['salite']),cfg:{int:'easy',rpOn:false}},
  {id:'segmenti',name:'Segmenti',lay:mkLay(['percorso','riepilogo','segmenti','mappa','stima','profilo','gara'],['gara']),cfg:{int:'max',rpOn:false}},
];
S.ANP={list:null,cur:null,manage:false,dirty:false};
function anPresets(){return S.ANP.list||AN_PRESETS0;}
function anLay(){if(!S.AN.lay){const p=anPresets().find(x=>x.id===S.ANP.cur)||anPresets()[0];S.AN.lay=JSON.parse(JSON.stringify(p.lay));}const L=S.AN.lay;L.order=[...L.order.filter(k=>ANT_T[k]),...ANT_ALL.filter(k=>!L.order.includes(k))];L.col=L.col||{};L.hid=L.hid||{};return L;}
function anCfgNow(){const o={};for(const k of ANCFG_KEYS)if(S.AN[k]!==undefined&&S.AN[k]!==null&&S.AN[k]!=='')o[k]=S.AN[k];return o;}
function anApplyPreset(id){const p=anPresets().find(x=>x.id===id);if(!p)return;S.ANP.cur=id;S.AN.lay=JSON.parse(JSON.stringify(p.lay));for(const k of ANCFG_KEYS)if(k!=='bike')delete S.AN[k];Object.assign(S.AN,p.cfg||{});S.ANP.layDirty=false;S.ANP.dirty=false;S.D.html='';anRefresh();}
function anTouched(){S.ANP.layDirty=true;S.ANP.dirty=true;anSaveLast();}
function anTouchedCfg(){if(!S.ANP.loaded)return;const p=anPresets().find(x=>x.id===S.ANP.cur);
  if(p){const c=anCfgNow(),pc=p.cfg||{};const diff=ANCFG_KEYS.some(k=>k!=='bike'&&String(c[k]??'')!==String(pc[k]??'')&&(k in pc||c[k]!=null&&c[k]!==false&&c[k]!==''));S.ANP.dirty=!!S.ANP.layDirty||diff;}
  anSaveLast();}
function anSaveLast(){clearTimeout(S.ANP.t);S.ANP.t=setTimeout(()=>{const last={cfg:anCfgNow(),route:Object.fromEntries(ANCFG_ROUTE.map(k=>[k,S.AN[k]]).filter(([,v])=>v!=null)),lay:S.AN.lay,lay2:S.AN.lay2,cur:S.ANP.cur,at:Date.now()};try{localStorage.setItem('ck_anlast',JSON.stringify(last));}catch(e){}S.db?.doc('settings/anlast').set(last).catch(()=>{});},800);}
function anLoadLast(){if(S.ANP.loaded||!S.db)return;S.ANP.loaded=true;
  const ap=x=>{if(!x)return;Object.assign(S.AN,x.cfg||{},x.route||{});if(x.lay)S.AN.lay=x.lay;if(x.lay2)S.AN.lay2=x.lay2;if(x.cur)S.ANP.cur=x.cur;};
  let loc=null;try{loc=JSON.parse(localStorage.getItem('ck_anlast')||'null');}catch(e){}ap(loc);
  S.db?.doc('settings/anlast').get().then(sn=>{const d=sn.data();if(d&&(!loc||d.at>loc.at)){ap(d);anRefresh();}}).catch(()=>{});
  S.db?.doc('settings/anground').get().then(sn=>{const d=sn.data();if(d?.items){S.AN.gnd={...d.items,...S.AN.gnd};anRefresh();}}).catch(()=>{});
  S.db?.doc('settings/anpresets').get().then(sn=>{const d=sn.data();if(d?.list?.length){S.ANP.list=d.list;render();}}).catch(()=>{});
}
function anSavePresets(){return S.db.doc('settings/anpresets').set({list:anPresets()});}
function anPresetBar(){
  const P=anPresets(),cur=S.ANP.cur,M=S.ANP.manage;
  let h=`<div class="anpre"><div class="anprel">${P.map(p=>`<button class="chip ${p.id===cur?'on':''}" data-act="anpre" data-v="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div><span style="flex:1"></span>
    ${cur&&S.ANP.dirty?`<button class="btn" data-act="anpresave">💾 Salva in “${esc(P.find(p=>p.id===cur)?.name||'')}”</button>`:''}
    <button class="btn ghost" data-act="anlayedit">${S.AN.layEdit?'✓ Fatto':'✎ Riquadri'}</button><button class="btn ghost" data-act="anpreman">⚙ Preset</button></div>`;
  if(M) h+=`<div class="panel anpreman"><b>Preset</b>${P.map(p=>`<div class="anprow"><input class="sel" data-anpn="${esc(p.id)}" value="${esc(p.name)}"><button class="btn ghost" data-act="anpredup" data-v="${esc(p.id)}">Duplica</button>${P.length>1?`<button class="btn ghost danger" data-act="anpredel" data-v="${esc(p.id)}">Elimina</button>`:''}</div>`).join('')}
    <div class="anprow"><input class="sel" id="anpnew" placeholder="Nome del nuovo preset (com’è la pagina adesso)"><label class="toggle" style="margin:0"><input type="checkbox" id="anpnewr"> includi ristori e partenza</label><button class="btn primary" data-act="anprenew">+ Crea</button></div>
    <div class="anprow"><button class="btn" data-act="anprenames">Salva i nomi</button><button class="linkbtn" data-act="anprereset">Ripristina i preset di partenza</button></div></div>`;
  return h;
}
function anTileMove(a,b){const L=anLay(),o=L.order.filter(k=>k!==a),i=o.indexOf(b);o.splice(i<0?o.length:i,0,a);L.order=o;anTouched();render();}
/* ricerca nell'archivio (percorsi e segmenti); vuota: preferiti e recenti */
function anRecent(){try{return JSON.parse(localStorage.getItem('ck_anrec')||'[]');}catch(e){return [];}}
function anRecAdd(key){try{const l=anRecent().filter(x=>x!==key);l.unshift(key);localStorage.setItem('ck_anrec',JSON.stringify(l.slice(0,12)));}catch(e){}}
function anFindItems(q){
  const R=[...S.AR.map.values()].map(r=>({key:'r:'+r.id,name:r.name||'Percorso',fav:!!r.fav,km:r.km??r.dist,kind:'Percorso'}));
  const G=saAll().map(x=>({key:'s:'+x.id,name:x.name||'Segmento',fav:!!x.star,km:x.dist!=null?x.dist/1000:null,kind:'Segmento'}));
  const all=[...R,...G];
  if(!q){const rec=anRecent(),by=new Map(all.map(x=>[x.key,x]));const out=[];all.filter(x=>x.fav).forEach(x=>out.push(x));rec.forEach(k=>{const x=by.get(k);if(x&&!out.includes(x))out.push(x);});return out.slice(0,10);}
  const n=t=>String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');const w=n(q).split(/\s+/).filter(Boolean);
  return all.filter(x=>w.every(t=>n(x.name).includes(t))).sort((a,b)=>(b.fav-a.fav)||a.name.localeCompare(b.name,'it')).slice(0,12);
}
function anFindBox(){
  if(!S.AR.map.size&&!S.SA.map.size&&!MS.map.size) return '';
  const q=S.AN.fq||'',it=anFindItems(q.trim());
  const row=x=>`<button class="tchip" data-act="anfind" data-v="${esc(x.key)}">${x.fav?'⭐ ':''}${x.kind==='Segmento'?'〰︎ ':'🗺︎ '}${esc(x.name)}${x.km!=null&&isFinite(x.km)?` <small class="muted">${nf1.format(x.km)} km</small>`:''}</button>`;
  return `<div style="margin-top:8px"><input class="search" type="search" id="anfq" data-inp="anfq" value="${esc(q)}" placeholder="🔎 Cerca nei tuoi percorsi e segmenti…" style="width:100%">
    <div class="tchips" style="margin-top:6px">${it.length?(q.trim()?'':'<small class="muted" style="align-self:center">Preferiti e recenti:</small> ')+it.map(row).join(''):`<small class="muted">${q.trim()?'Nessun percorso o segmento con questo nome.':'Segna dei preferiti ⭐ o apri qualche percorso: compariranno qui.'}</small>`}</div></div>`;
}
function anPickRoute(){
  const favs=[...S.AR.map.values()].filter(r=>r.fav),all=[...S.AR.map.values()].sort((a,b)=>a.name.localeCompare(b.name,'it'));
  if(!all.length) return '';
  return `<select class="sel" data-chg="anpick" style="max-width:240px"><option value="">${favs.length?'⭐ Preferiti / archivio…':'Dall’archivio…'}</option>${favs.length?`<optgroup label="⭐ Preferiti">${favs.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</optgroup>`:''}<optgroup label="Archivio">${all.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</optgroup></select>`;
}
/* preferiti: percorsi e segmenti con la stella, in un posto solo */
function viewFavs(){
  const R=[...S.AR.map.values()].filter(r=>r.fav).sort((a,b)=>a.name.localeCompare(b.name,'it')),G=saAll().filter(x=>x.star).sort((a,b)=>a.name.localeCompare(b.name,'it'));
  if(!R.length&&!G.length) return '<div class="empty"><h3>Nessun preferito</h3><p>Tocca ☆ su un percorso (🗂 Archivio percorsi) o su un segmento (🟧 Segmenti, o nella scheda Segmenti di un’uscita): lo ritrovi qui.</p></div>';
  const lines=[...R.filter(r=>r.poly).map(r=>({id:'r:'+r.id,name:r.name,pts:polyDec(r.poly),color:'#2563eb',title:r.name})),...G.filter(x=>x.pts?.length).map(x=>({id:'s:'+x.id,name:x.name,pts:x.pts,color:'#eab308',title:x.name}))];
  let h=lines.length?mmMap('fav',lines,'favopen','Tocca una traccia per aprirla · in blu i percorsi, in giallo i segmenti'):'';
  h+=`<div class="panel"><h3 style="margin:0 0 8px">🗺 Percorsi preferiti (${R.length})</h3>${R.length?R.map(r=>`<div class="favrow"><div style="flex:1;min-width:0"><b>${esc(r.name)}</b>${r.cat?` <span class="arcat">${esc(r.cat)}</span>`:''}<div class="small">${fmtKm(r.km)} km · ${nf0.format(r.gain||0)} m D+</div></div><button class="btn ghost" data-act="arfav" data-id="${esc(r.id)}" title="Togli dai preferiti">⭐</button><button class="btn primary" data-act="aropen" data-id="${esc(r.id)}">Apri ›</button></div>`).join(''):'<p class="small">Nessuno: tocca ☆ in 🗂 Archivio percorsi.</p>'}</div>`;
  h+=`<div class="panel"><h3 style="margin:0 0 8px">〰︎ Segmenti preferiti (${G.length})</h3>${G.length?G.map(x=>`<div class="favrow"><div style="flex:1;min-width:0"><b>${esc(x.name)}</b> <button class="btn ghost" data-act="pl-seg" data-id="${esc(x.id)}" title="Cambia nome" aria-label="Cambia nome">✎</button>${sgCat(x.cat)}<div class="small">${x.dist?nf2.format(x.dist/1000)+' km':'—'}${x.grade!=null?' · '+nf1.format(x.grade)+'%':''}${x.elev!=null?' · '+nf0.format(x.elev)+' m':''}</div></div><button class="btn ghost" data-act="sgfav" data-id="${esc(x.id)}" title="Togli dai preferiti">⭐</button><button class="btn primary" data-act="saopen" data-id="${esc(x.id)}">Apri e analizza ›</button></div>`).join(''):'<p class="small">Nessuno: tocca ☆ in 🟧 Segmenti o nella scheda Segmenti di un’uscita.</p>'}</div>`;
  return h;
}
function viewAnalisi(){
  if(!S.AN.loaded) setTimeout(anRestore,0);
  anLoadLast();
  const A=S.AN,D=S.D.cache.get('analisi');
  let h=`<div class="seg antabs"><button class="${!['archivio','salite','discese','segmenti','preferiti'].includes(A.tab)?'on':''}" data-act="antab" data-v="analizza">🔍 Analizza</button><button class="${A.tab==='archivio'?'on':''}" data-act="antab" data-v="archivio">🗂 Archivio percorsi${S.AR.map.size?` <span class="count">${S.AR.map.size}</span>`:''}</button><button class="${A.tab==='salite'?'on':''}" data-act="antab" data-v="salite">Salite${SL.map.size?` <span class="count">${SL.map.size}</span>`:''}</button><button class="${A.tab==='discese'?'on':''}" data-act="antab" data-v="discese">Discese${DS.map.size?` <span class="count">${DS.map.size}</span>`:''}</button><button class="${A.tab==='segmenti'?'on':''}" data-act="antab" data-v="segmenti">🟧 Segmenti${S.SA.map.size+MS.map.size?` <span class="count">${S.SA.map.size+MS.map.size}</span>`:''}</button><button class="${A.tab==='preferiti'?'on':''}" data-act="antab" data-v="preferiti">⭐ Preferiti</button></div>`;
  if(['archivio','salite','discese','segmenti'].includes(A.tab))ctAuto();
  if(A.tab==='salite') return h+viewDsArchive(SL);
  if(A.tab==='discese') return h+viewDsArchive();
  if(A.tab==='segmenti') return h+ctBar()+viewSegArchive();
  if(A.tab==='preferiti') return h+viewFavs();
  if(A.tab==='archivio'){let ts=0;try{ts=+localStorage.getItem('ck_rtsync')||0;}catch(e){}if(Date.now()-ts>864e5&&!S.AR.imp&&!S.AR.impTried){S.AR.impTried=true;setTimeout(()=>arStravaImport(true),0);}return h+ctBar()+viewRouteArchive();}
  const T={};
  T.ftp=eftpBox();
  T.percorso=(()=>{let h='';  h+=`<div class="panel anin"><h3 style="margin:0 0 8px">Analizza un percorso</h3>
    <div class="anrow">${anPickRoute()}<input id="anlink" class="sel" placeholder="Incolla un link: Komoot, Strava, RideWithGPS, Bikemap… o un link a un GPX" value=""><button class="btn primary" data-act="anlink">Analizza</button><button class="btn" data-act="anfile">⤒ Carica file GPX / FIT / TCX</button>${A.route?'<button class="btn ghost" data-act="anclear" title="Togli il percorso caricato e riparti da zero">↺ Reset</button>':''}</div>
    ${anFindBox()}
    <p class="small" style="margin:6px 0 0">Funziona con Komoot, Strava, RideWithGPS e con le pagine che hanno un GPX scaricabile senza login. Garmin Connect e i siti con login: esporta il GPX e caricalo come file.</p>
    ${A.busy?`<p class="small">${esc(A.busy)}</p>`:''}${A.err?`<p class="ferr">${esc(A.err)}</p>`:''}</div>`;
return h;})();
  if(D){
    const s=D._s,n=s.time.length;
  T.riepilogo=(()=>{let h='';  h+=`<div class="panel dhead"><div class="small">${esc({komoot:'Da Komoot',strava:'Da Strava',rwgps:'Da RideWithGPS',file:'Da file',attivita:'Da una tua uscita',link:'Da un link'}[A.route.src]||'')}</div><h2>${A.renaming?`<input id="anrename" class="sel" value="${esc(D.anName||'')}" style="font-size:18px;width:min(420px,70vw)"> <button class="btn primary" data-act="anrenok">Salva</button><button class="btn ghost" data-act="anren">Annulla</button>`:`${esc(D.anName||'Percorso')} <button class="linkbtn" data-act="anren" title="Cambia nome">✎</button>`}</h2>
    <div class="dkpi"><div><b>${fmtKm(D.dist/1000)}</b><span>km</span></div><div><b>${nf0.format(D.gain||0)}</b><span>m D+</span></div><div><b>${nf0.format(D.loss||0)}</b><span>m D−</span></div>
    <div><b>${D.alt?nf0.format(D.alt.max):'—'}</b><span>m quota max</span></div><div><b>${D.climbs.length}</b><span>salite</span></div><div><b>${fmtClock(D.elapsed)}</b><span>tempo stimato</span></div></div>
    <div class="anrow"><button class="btn ghost" data-act="gpxShare" data-id="analisi">⇪ Condividi GPX</button><button class="btn ghost" data-act="gpxDl" data-id="analisi">⤓ Scarica GPX</button><span style="flex:1"></span>${arSaveBtns()}</div>
    </div>`;
return h;})();
  T.segmenti=anSegPanel(D);
  T.stima=anEstPanel(D);
  T.gara=anPlanPanel(D);
  T.mappa=routeMap(D)+(D.windPts?`<label class="toggle" style="margin:6px 0 0"><input type="checkbox" data-chg="anwindf" ${S.AN.noWind?'':'checked'}> 🚩 Mostra le bandierine del vento sulla mappa</label>`:'');
  T.meteo=(()=>{let h='';  /* meteo */
  const W=A.wx;
  h+=`<div class="panel"><div class="bar" style="margin:0 0 8px"><h3 style="margin:0">Meteo e vento</h3><span style="flex:1"></span>
    <span class="small">Partenza ${esc((A.start||anStartDefault()).replace('T',' alle '))} · <button class="linkbtn" data-act="anset" data-v="1">cambia</button></span><button class="btn ${W?'ghost':'primary'}" data-act="anwx">${W?'↻ Aggiorna':'Vedi meteo'}</button></div>
    ${A.wxBusy?'<p class="small">Chiedo le previsioni…</p>':''}${A.wxErr?`<p class="ferr">${esc(A.wxErr)}</p>`:''}`;
  if(W&&D.windSum){const ws=D.windSum,R=W.rows;const tmin=Math.min(...R.map(r=>r.temp)),tmax=Math.max(...R.map(r=>r.temp)),pmax=Math.max(...R.map(r=>r.pp??0)),wmax=Math.max(...R.map(r=>r.wg??r.ws));
    h+=`<div class="hstats" style="margin-bottom:10px"><div><span>Temperatura</span><b>${nf0.format(tmin)}–${nf0.format(tmax)} °C</b></div><div><span>Pioggia (prob. max)</span><b>${nf0.format(pmax)}%</b></div><div><span>Raffiche max</span><b>${nf0.format(wmax)} km/h</b></div>
      <div><span>Vento contro</span><b class="down">${Math.round(ws.hd*100)}%</b><small>del percorso</small></div><div><span>Vento a favore</span><b class="up">${Math.round(ws.tl*100)}%</b><small>del percorso</small></div><div><span>Laterale / debole</span><b>${Math.round(ws.cr*100)}%</b></div></div>
      <div class="sbar">${[[ws.hd,'#e5484d'],[ws.cr,'#9aa0a6'],[ws.tl,'#3fb950']].map(([v,c])=>v>0?`<i style="flex:${v};background:${c}"></i>`:'').join('')}</div>
      <div class="slegend"><span><i style="background:#e5484d"></i>vento contro (oltre 5 km/h in faccia) <b>${Math.round(ws.hd*100)}%</b></span><span><i style="background:#9aa0a6"></i>laterale o debole <b>${Math.round(ws.cr*100)}%</b></span><span><i style="background:#3fb950"></i>a favore <b>${Math.round(ws.tl*100)}%</b></span></div>
      <div class="anrow"><label class="toggle" style="margin:0"><input type="checkbox" data-chg="anrain" ${S.AN.rainLayer?'checked':''}> ☔ Mostra sulla mappa le zone dove può piovere</label><button class="linkbtn" data-act="anmcol" data-v="rain">Colora il percorso per pioggia</button><button class="linkbtn" data-act="anmcol" data-v="wind">Colora per vento</button></div>
      <div class="tscroll" style="margin-top:10px"><table class="t wtab"><tr><th>Km</th><th>Ora</th><th></th><th>Temp.</th><th>Percepita</th><th>Pioggia</th><th>Vento</th><th>Raffiche</th></tr>
      ${R.map(r=>`<tr><td>${nf0.format(r.km)}</td><td>${new Date(r.at).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}</td><td>${WCODE(r.code)}</td><td>${nf0.format(r.temp)}°</td><td>${r.feels!=null?nf0.format(r.feels)+'°':'—'}</td><td>${r.pp!=null?r.pp+'%':'—'}${r.pr?' · '+nf1.format(r.pr)+' mm':''}</td><td>${windArrow(r.wd)} ${nf0.format(r.ws)} km/h</td><td>${r.wg!=null?nf0.format(r.wg):'—'}</td></tr>`).join('')}</table></div>
      <p class="small">Le frecce (in tabella e sulla mappa) indicano verso dove soffia il vento, con la velocità in km/h. Le zone blu sulla mappa sono i punti dove al tuo passaggio la probabilità di pioggia è almeno del 30%: più il blu è scuro, più è probabile.</p>`;}
  h+='</div>';
return h;})();
  T.fondo=(()=>{let h='';  /* fondo e strade */
  h+=`<div class="panel"><h3 style="margin:0 0 8px">Fondo e tipo di strada</h3>${A.osmBusy&&A.osmFor===A.route?`<p class="small">${D.catSurf?'Cerco i dettagli su OpenStreetMap…':'Leggo fondo e strade da OpenStreetMap…'}</p>`:''}${A.osmErr?`<p class="ferr">${esc(A.osmErr)} <button class="btn ghost" data-act="anosm">Riprova</button></p>`:''}
    ${D.catSurf?`<h4 class="ansub">Fondo</h4>${catBars(D.catSurf,SURF,D,'surf')}<h4 class="ansub">Tipo di strada</h4>${catBars(D.catWay,WAYT,D,'way')}<p class="small">${A.route.ksurf?'Dati di Komoot.':'Dati di OpenStreetMap: qualche tratto può risultare sconosciuto.'} Sulla mappa scegli “Colore: Fondo” o “Colore: Strada”.</p>`:(!(A.osmBusy&&A.osmFor===A.route)&&!A.osmErr?'<button class="btn" data-act="anosm">Leggi fondo e strade</button>':'')}</div>`;
return h;})();
  T.profilo=(()=>{let h='';  /* grafici e salite */
  D.x='d';const V=dView(D);
  h+=`<div class="panel"><div class="bar" style="margin:0 0 6px"><h3 style="margin:0">Profilo</h3><span style="flex:1"></span><button class="btn ghost ${S.D.selMode?'on':''}" data-act="dselm">🔍 ${S.D.selMode?'Trascina sul profilo…':'Seleziona tratto'}</button></div>${dZoomBar(D,V)}<div class="${S.D.selMode?'dselm':''}">`;
  for(const [k,l,u,c] of DCH) if(k==='alt'||k==='grd') h+=dchart(V,k,l,u,c);
  h+=xAxis(V)+'</div>'+(V!==D?dZoomStats(D,V):'')+'</div>';
return h;})();
  T.salite=(()=>{let h='';  h+=`<div class="panel"><h3 style="margin:0 0 10px">Salite (${D.climbs.length})</h3>${dClimbs(D)}</div>`;
return h;})();
  }
  /* ---- nessun percorso: solo la scelta del percorso ---- */
  if(!D) return h+T.percorso+(A.route||A.busy?'':'<div class="empty"><h3>Nessun percorso</h3><p>Incolla un link, cerca nei tuoi percorsi o carica un file: ti mostro salite, fondo, tipi di strada, meteo e tempo stimato.</p></div>');
  /* ---- percorso caricato: intestazione, impostazioni, mappa, profilo, schede ---- */
  if(A.autoFor!==A.route){A.autoFor=A.route;A.pickOpen=false;if(S.D.zoom?.id==='analisi')S.D.zoom=null;setTimeout(anAuto,0);}
  const lay=anLay2(),MWK=['salite','segmenti','fondo'],tabs=lay.order.filter(k=>ANSUB[k]&&!lay.hid[k]&&!(!lay.hid.mappa&&MWK.includes(k)));
  if(!tabs.includes(A.sub))A.sub=tabs[0]||null;
  h+=T.riepilogo.replace('<div class="anrow">',`<div class="anrow"><button class="btn ghost" data-act="anpick2">${A.pickOpen?'✕ Chiudi':'⇄ Cambia percorso'}</button>`);
  if(A.pickOpen) h+=T.percorso;
  h+=anSetSummary(D)+(A.setOpen?anSetPanel(D):'');
  if(A.layEdit) h+=anLayEditor(lay);
  if(!lay.hid.mappa){const tb=[],on=k=>!lay.hid[k];
    if(on('salite'))tb.push(['salite',ANSUB.salite(D),()=>dClimbs(D)]);
    if(on('segmenti'))tb.push(['segmenti','🟧 Segmenti',()=>T.segmenti]);
    if(on('fondo')){if(D.catSurf){tb.push(['fondo','🛣 Fondo',()=>catBars(D.catSurf,SURF,D,'surf')]);tb.push(['strade','🚦 Strade',()=>catBars(D.catWay,WAYT,D,'way')+`<p class="small">${A.route.ksurf?'Dati di Komoot.':'Dati di OpenStreetMap: qualche tratto può risultare sconosciuto.'}</p>`]);}
      else tb.push(['fondo',ANSUB.fondo(D),()=>T.fondo]);}
    tb.push(['grafici','📈 Grafici',()=>mwCharts(D)]);
    h+=mapWork(D,T.mappa,tb);}
  if(!lay.hid.profilo) h+=T.profilo;
  h+=`<div class="panel antabsp"><div class="dtabs">${tabs.map(k=>`<button class="${A.sub===k?'on':''}" data-act="ansub" data-v="${k}">${ANSUB[k](D)}</button>`).join('')}<span style="flex:1"></span><button class="btn ghost anpers ${A.layEdit?'on':''}" data-act="anlayedit" title="Sposta, nascondi o rimetti le schede">✎ ${A.layEdit?'Fatto':'Personalizza'}</button></div>
    <div class="antabb">${A.sub&&T[A.sub]!=null?T[A.sub]:'<p class="small">Hai nascosto tutte le schede: tocca ✎ Personalizza per rimetterle.</p>'}</div></div>`;
  return h;
}
/* schede sotto mappa e profilo: si possono spostare e nascondere (✎ Personalizza) */
const ANSUB={salite:D=>`⛰ Salite${D.climbs?.length?' ('+D.climbs.length+')':''}`,meteo:()=>`🌦 Meteo${S.AN.wxBusy?' …':''}`,stima:()=>'⏱ Tempo',fondo:()=>`🛣 Fondo${S.AN.osmBusy?' …':''}`,segmenti:()=>'🟧 Segmenti',gara:()=>'🏁 Gara'};
const ANTOP={mappa:'🗺 Mappa',profilo:'📈 Profilo'};
const ANSUB0=['salite','meteo','stima','fondo','segmenti','gara'];
function anLay2(){
  const L=S.AN.lay2||(S.AN.lay2={order:[...ANSUB0],hid:{}});
  L.order=[...L.order.filter(k=>ANSUB[k]),...ANSUB0.filter(k=>!L.order.includes(k))];L.hid=L.hid||{};return L;
}
function anLayEditor(L){
  const row=(k,l,i,mv)=>`<div class="anlrow ${L.hid[k]?'off':''}"><span>${l}</span><span style="flex:1"></span>${mv?`<button class="btn ghost" data-act="ansmv" data-v="${k}" data-d="-1" ${i?'':'disabled'} aria-label="Sposta a sinistra">↑</button><button class="btn ghost" data-act="ansmv" data-v="${k}" data-d="1" ${i<L.order.length-1?'':'disabled'} aria-label="Sposta a destra">↓</button>`:''}<button class="btn ghost ${L.hid[k]?'':'danger'}" data-act="anshide" data-v="${k}">${L.hid[k]?'+ Mostra':'🚫 Nascondi'}</button></div>`;
  const D=S.D.cache.get('analisi');
  return `<div class="panel anlay"><b>Personalizza la pagina</b><p class="small" style="margin:2px 0 8px">In alto</p>${Object.entries(ANTOP).map(([k,l])=>row(k,l,0,false)).join('')}
    <p class="small" style="margin:10px 0 6px">Schede (↑ ↓ cambia l’ordine)</p>${L.order.map((k,i)=>row(k,ANSUB[k](D||{}),i,true)).join('')}
    <div class="anrow"><button class="btn primary" data-act="anlayedit">✓ Fatto</button><button class="linkbtn" data-act="anslayreset">Rimetti com’era all’inizio</button></div></div>`;
}
/* appena si apre un percorso: fondo e meteo da soli (meteo solo se la partenza è entro le previsioni) */
function anAuto(){
  const A=S.AN,R=A.route;if(!R||!S.D.cache.get('analisi'))return;
  if(!R.ocond||!(R.ksurf||R.oguess))anOSM().catch(()=>{});
  const st=A.start?new Date(A.start).getTime():0;if(!st||st<Date.now()-3600000){A.start=anStartDefault();}
  if(!A.wx&&!A.wxBusy&&new Date(A.start).getTime()<=Date.now()+15.5*86400000)anWeather();
}

