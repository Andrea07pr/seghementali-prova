/* ================= PASSAGGI (segmenti, salite, discese): pause, tempo senza pedalare, apertura di un passaggio, archivio segmenti unico ================= */
S.segPause=true;try{S.segPause=localStorage.getItem('ck_segpause')!=='0';}catch(e){}
/* tempo in movimento, ruota libera (dalla cadenza, mai dai watt) e watt medi: w = come in gara (pause comprese), wm = solo in movimento */
function segTimes(A,i0,i1){
  const t=A.t,cad=A.cad&&A.cad.some(v=>v>0)?A.cad:null;let mv=0,cs=0,s=0,sm=0;
  for(let i=i0+1;i<=i1;i++){const d=t[i]-t[i-1];if(!(d>0))continue;const v=A.dist?(A.dist[i]-A.dist[i-1])/d:null;
    if(!((A.mov?A.mov[i]:v==null||v>.5)&&(d<=5||v>1)))continue;
    mv+=d;if(cad&&!(cad[i]>0))cs+=d;if(A.w){const w=Number(A.w[i])||0;s+=w*d;if(w>0)sm+=d;}}
  const el=Math.max(1,Math.round(t[i1]-t[i0])),has=A.w&&sm>0;
  mv=Math.min(el,Math.round(mv));
  return {el,mv,cs:cad?Math.min(mv,Math.round(cs)):null,w:has?Math.round(s/el):null,wm:has&&mv?Math.round(s/mv):null};
}
const segT=p=>S.segPause||!p.mv?p.el:p.mv;
const segSp=p=>S.segPause||!p.mv?p.sp:(p.b-p.a)/p.mv*3.6;
const segW=p=>S.segPause?p.w:p.wm??p.w;
const segPct=(v,el)=>`${fmtClock(v)} (${nf0.format(v/Math.max(1,el)*100)}%)`;
const segNoPed=p=>p.mv==null?'':p.cs==null?`fermo ${segPct(p.el-p.mv,p.el)}`:`non pedalando ${segPct(p.el-p.mv+p.cs,p.el)}: fermo ${fmtClock(p.el-p.mv)}, coasting ${fmtClock(p.cs)}`;
const segStopCells=p=>p.mv==null?'':`<div><b>${segPct(p.el-p.mv,p.el)}</b><span>fermo</span></div>${p.cs!=null?`<div><b>${segPct(p.cs,p.el)}</b><span>coasting</span></div>`:''}`;
const segPBtn=()=>`<button class="btn ghost" data-sp="1" title="Tocca per cambiare">${S.segPause?'Considera pause':'Senza pause'}</button>`;
/* passaggi salvati senza questi dati: le loro uscite si rileggono solo quando guardi quell'elenco */
const ATT={busy:false,tried:new Set()};
function attNeed(K,it){
  if(ATT.busy||!S.db||CT.job)return;
  const L=Object.entries(it.runs||{}).filter(([a,r])=>!ATT.tried.has(a)&&r.p.some(p=>p.mv===undefined)).map(e=>e[0]);
  if(!L.length||!S.A.map)return;
  ATT.busy=true;setTimeout(async()=>{
    try{await pmcLoad();for(const a of L){ATT.tried.add(a);const x=actItem(a);if(!x)continue;const D=await ctRead(x);await ctFill(D||{id:a,n:0});S.D.html='';render();}}catch(e){}
    ATT.busy=false;},0);
}
/* ruota libera dei passaggi Strava già aperti (solo su questo dispositivo) */
const attCs=()=>{try{return JSON.parse(localStorage.getItem('ck_attcs')||'{}');}catch(e){return {};}};
/* apre un passaggio: la sua uscita, con grafici e statistiche di quel tratto */
function attOpen(j){
  const cur=route()==='uscita'?String(actIdFromHash()):null;
  const from=S.att?.from||{hash:location.hash,id:cur,zoom:S.D.zoom,hlr:S.D.hlr,tab:S.D.mwTab,fs:!!S.D.mwFs,av:S.av};
  S.att={...j,from,done:false};S.attBack=null;
  if(cur===j.act){S.D.html='';render();mwZoomShow();}else location.hash='#uscita/'+j.act;
}
function attRange(D,j){
  const d=D._a?.dist,t=D._a?.t;if(!t)return null;
  if(j.kind==='p')return d?[dsIdx(D,j.a),dsIdx(D,j.b)]:null;
  if(D.route)gpsSegs(D);
  const c=(D.segs||[]).filter(g=>String(g.id)===j.seg).sort((x,y)=>Math.abs(x.el-j.el)-Math.abs(y.el-j.el))[0];
  if(c&&Math.abs(c.el-j.el)<=2)return [c.i0,c.i1];
  const o=(Date.parse(j.start)-Date.parse(D.perf?.start))/1000;
  if(isFinite(o)){const ti=q=>{let lo=0,hi=t.length-1;while(lo<hi){const m=(lo+hi)>>1;if(t[m]<q)lo=m+1;else hi=m;}return lo;};return [ti(t[0]+o),ti(t[0]+o+j.el)];}
  return c?[c.i0,c.i1]:null;
}
function attGo(D){
  const b=S.attBack;if(b&&String(D.id)===b.id){S.attBack=null;if(b.av)S.av=b.av;S.D.zoom=b.zoom;S.D.hlr=b.hlr;S.D.mwTab=b.tab;if(b.hlr&&D.route)mwFocus(D,b.hlr.i0,b.hlr.i1);else S.D.mv=null;if(D.route&&!mwWide())mwFs(b.fs);return;}
  const j=S.att;if(!j||j.done||String(D.id)!==j.act)return;j.done=true;
  const r=attRange(D,j),i1=r?Math.min(r[1],D.n-1):0;
  if(!r||!(i1>r[0])){j.fail=true;flash('Non trovo quel passaggio nei dati dell’uscita.');return;}
  S.D.zoom={id:D.id,i0:r[0],i1};S.D.cur=null;S.D.pin=null;S.D.hlr={key:D.id,i0:r[0],i1,c:MW_SEG};S.D.csel=null;S.D.mwTab='grafici';
  if(D.route){mwFocus(D,r[0],i1);if(!mwWide())mwFs(true);}
  if(j.eid){const s=segTimes(D._a,r[0],i1),m=attCs();m[j.eid]=s.cs;try{localStorage.setItem('ck_attcs',JSON.stringify(m));}catch(e){}}
}
const attBar=D=>S.att?.done&&String(D.id)===S.att.act?`<div class="attbar"><span>Passaggio del <b>${itDate(S.att.date)}</b> · ${esc(S.att.name)}</span><span style="flex:1"></span><button class="btn primary" data-attback="1">← ${S.att.from.id?'Torna all’uscita corrente':'Torna indietro'}</button></div>`:'';
function attReturn(){
  const j=S.att;if(!j)return;const f=j.from;S.att=null;S.D.zoom=null;S.D.hlr=null;S.D.pin=null;
  if(f.id){S.attBack=f;if(f.id===j.act){S.D.html='';render();}else location.hash=f.hash;}else location.hash=f.hash;
}
window.addEventListener('hashchange',()=>{if(S.att&&location.hash!=='#uscita/'+S.att.act){S.att=null;S.D.zoom=null;}});
document.addEventListener('click',e=>{
  if(e.target.closest('[data-sp]')){S.segPause=!S.segPause;try{localStorage.setItem('ck_segpause',S.segPause?'1':'0');}catch(x){}S.D.html='';render();return;}
  if(e.target.closest('[data-attback]')){attReturn();return;}
  if(e.target.closest('[data-avx]')){S.av=null;S.D.html='';render();return;}
  if(e.target.closest('[data-avg]')){if(S.av&&!S.av.wait&&!S.av.err)attOpen(S.av.j);return;}
  if(e.target.closest('[data-ava]')){attAnalisi();return;}
  const t=e.target.closest('[data-att]');if(!t)return;const x=t.dataset,card=route()==='uscita'?t.closest('[data-card]')?.dataset.card:null;
  (card?j=>attShow(card,j):attOpen)({kind:x.att,act:x.id,a:+x.a,b:+x.b,seg:x.seg,el:+x.el,start:x.start,eid:x.eid,date:x.date,name:x.name});
});
/* apri in Analisi una salita, discesa o segmento tuo: la traccia con la quota viene da un tuo passaggio */
async function dsAn(K,id){
  const it=K.map.get(id);if(!it)return;flash('Leggo la traccia da un tuo passaggio…');
  for(const p of dsPasses(it).slice(0,3)){
    try{const s=await recStreams(p.act),d=s?.distance;if(!d||!s.location||!s.altitude)continue;
      const ix=m=>{let lo=0,hi=d.length-1;while(lo<hi){const k=(lo+hi)>>1;if(d[k]<m)lo=k+1;else hi=k;}return lo;};
      actSegOpen({_s:s},{id:it.id,name:it.name,dist:it.len,grade:(K.up?1:-1)*it.drop/Math.max(1,it.len)*100,elev:it.drop,cat:0,i0:ix(p.a),i1:ix(p.b)});return;}catch(e){}
  }
  flash('Non riesco a leggere la traccia: apri un’uscita in cui l’hai fatto e usa “Apri in Analisi”.');
}
/* archivio segmenti unico: quelli di Strava e i tuoi */
const msAsSeg=x=>({id:x.id,mine:true,name:x.name,dist:x.len,grade:x.len?x.drop/x.len*100:null,elev:x.drop,cat:0,pts:x.pts,start:x.pts?.[0],star:x.star,note:x.note,ord:x.ord,at:x.at});
const saAll=()=>[...S.SA.map.values(),...[...MS.map.values()].map(msAsSeg)];
const saGet=id=>S.SA.map.get(String(id))||(MS.map.has(String(id))?msAsSeg(MS.map.get(String(id))):null);
/* ricerca: tutte le parole, in qualsiasi ordine, senza accenti */
const qNorm=t=>String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const qMatch=(text,q)=>{const n=qNorm(text);return qNorm(q).split(/\s+/).filter(Boolean).every(w=>n.includes(w));};
/* passaggio scelto dall'elenco: i suoi dati prendono il posto di quelli della scheda */
const dayLbl=d=>d===today()?'Oggi':itDate(d);
S.av=null;
async function attShow(card,j){
  const [id,i0]=card.split('|'),D0=S.D.cache.get(actIdFromHash());
  const v=S.av={card,j,wait:1};S.D.html='';render();
  try{
    if(j.act!==id)await loadDetail(j.act);
    const D=j.act===id?D0:S.D.cache.get(j.act),r=D&&attRange(D,j);
    if(!r)throw 0;const i1=Math.min(r[1],D.n-1);if(!(i1>r[0]))throw 0;
    if(j.act===id&&Math.abs(r[0]-i0)<5){if(S.av===v)S.av=null;}
    else{const A=D._a,st=segTimes(A,r[0],i1),avg=a=>{if(!a)return null;let s=0,c=0;for(let i=r[0];i<=i1;i++)if(a[i]>0){s+=+a[i];c++;}return c?s/c:null;};
      const el=j.kind==='s'?j.el:st.el;
      Object.assign(v,{wait:0,i0:r[0],i1,date:D.date,st:{...st,el,mv:Math.min(st.mv,el)},hr:avg(A.hr),cad:avg(A.cad),len:A.dist?A.dist[i1]-A.dist[r[0]]:null});
      if(j.eid){const m=attCs();m[j.eid]=st.cs;try{localStorage.setItem('ck_attcs',JSON.stringify(m));}catch(e){}}}
  }catch(e){v.wait=0;v.err=true;}
  S.D.html='';render();
}
async function attAnalisi(){
  const v=S.av;if(!v||v.wait||v.err)return;
  if(!S.D.cache.get(v.j.act))await loadDetail(v.j.act);
  const D=S.D.cache.get(v.j.act);if(!D){flash('Non riesco a leggere quel passaggio.');return;}
  actSegOpen(D,{...v.meta,i0:v.i0,i1:v.i1});
}
/* riga del tempo in cima alla scheda: quella del passaggio scelto */
function attHead(card,best,html){
  const v=S.av;if(!v||v.card!==card||v.wait||v.err)return html;
  const t=S.segPause||!v.st.mv?v.st.el:v.st.mv;
  return `<span class="sgtm"><b class="mono">${fmtClock(t)}</b> ${!best?'':t<=best?'<span class="up">il tuo record</span>':`<span class="down">+${fmtClock(t-best)}</span> <span class="muted">dal record ${fmtClock(best)}</span>`}</span>`;
}
/* null = la scheda mostra l'uscita corrente; rec = {el,date} del record */
function attPanel(card,rec,elev,dist,html,meta){
  const v=S.av;if(!v||v.card!==card)return null;
  v.meta=meta;
  /* i pulsanti della scheda restano tutti: grafici e Analisi lavorano sul passaggio scelto */
  const btns=(html.match(/<div class="anrow sgbtns">[\s\S]*?<\/div>/)?.[0]||'').replace(/data-act="(dzoomr|dc-zoom)"/,'data-avg="1"').replace(/data-act="(sgan|dc-an)"/,'data-ava="1"');
  const back='<button class="btn primary" data-avx="1">← Torna all’uscita corrente</button>';
  if(v.wait||v.err)return `<p class="${v.err?'ferr':'small'}">${v.err?'Non riesco a leggere quel passaggio.':'Leggo quel passaggio…'}</p><div class="anrow sgbtns">${back}</div>`;
  const s=v.st,t=S.segPause||!s.mv?s.el:s.mv,L=dist||v.len,w=S.segPause?s.w:s.wm,wkg=S.P.weight,mx=Math.max(t,rec?.el||0),c=(b,l)=>`<div><b>${b}</b><span>${l}</span></div>`;
  return `<div class="atttop"><span class="small">Passaggio del <b>${itDate(v.date)}</b></span>${back}</div><div class="cgrid">${c(fmtClock(t),'tempo')}${L?c(nf1.format(L/t*3.6)+' km/h','velocità media'):''}${segStopCells(s)}${w?c(nf0.format(w)+' W'+(wkg?` · ${nf2.format(w/wkg)} W/kg`:''),'potenza media'):''}${v.hr?c(nf0.format(v.hr)+' bpm','FC media'):''}${v.cad?c(nf0.format(v.cad)+' rpm','cadenza'):''}${elev>20?c(nf0.format(elev/t*3600)+' m/h','VAM'):''}</div>
    ${rec?.el?`<div class="sgcmp"><div><span>${dayLbl(v.date)}</span><i class="${t<=rec.el?'rec':'cur'}" style="width:${(t/mx*100).toFixed(1)}%"></i><b>${fmtClock(t)}</b></div><div><span>Record</span><i style="width:${(rec.el/mx*100).toFixed(1)}%"></i><b>${fmtClock(rec.el)}${rec.date?' · '+itDate(String(rec.date).slice(0,10)):''}</b></div></div>`:''}
    ${btns}`;
}
window.addEventListener('hashchange',()=>{S.av=null;S.D.mwFor=null;});
