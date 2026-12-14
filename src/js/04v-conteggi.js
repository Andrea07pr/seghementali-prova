/* ================= QUANTE USCITE: per ogni salita, discesa, segmento e percorso salvato, e per città.
   Le uscite si leggono una volta sola in sottofondo (stessi dati della pagina dell'uscita); in D1 restano solo gli id (counts/all). ================= */
const CT={doc:{n:0,k:{},done:{},hits:{}},ready:false,job:false,err:null,paused:null,skip:new Set(),towns:new Map()};
S.REC.per.ct={v:'sempre',a:null}; /* solo in memoria: a ogni apertura riparte da «Totale» */
function ctLoad(d){if(!CT.job)CT.doc={n:d?.n||0,k:d?.k||{},done:d?.done||{},hits:d?.hits||{}};CT.ready=true;S.D.html='';render();}
const ctMtb=sp=>sp==='MountainBikeRide'||sp==='EMountainBikeRide';
/* che sport contano: discese solo MTB, salite tutti, segmenti e percorsi le uscite in bici */
const ctSport=(kind,sp)=>kind==='d'?ctMtb(sp):kind==='g'||kind==='m'?true:CYC.has(sp);
function ctItems(){
  const out=[],add=(kind,id,pts,len)=>{if(pts?.length>1&&len>0)out.push({key:kind+':'+id,kind,id,pts,len});};
  for(const [id,x] of DS.map)add('d',id,x.pts,x.len);
  for(const [id,x] of SL.map)add('g',id,x.pts,x.len);
  for(const [id,x] of MS.map)add('m',id,x.pts,x.len);
  for(const [id,x] of S.SA.map)add('s',id,x.pts,x.dist);
  for(const [id,x] of S.AR.map)if(x.poly)add('r',id,polyDec(x.poly),x.km*1000);
  return out;
}
const ctCoverN=(a,b,n,max)=>{const m=Math.min(n,a.length);let ok=0;for(let k=0;k<m;k++)if(dsToLine(a[Math.round(k*(a.length-1)/Math.max(1,m-1))],b)<=max)ok++;return m?ok/m:0;};
async function ctRead(it){
  const id=String(it[0]),s=await recStreams(id),t=s?.time,d=s?.distance,L=s?.location,n=t?.length||0;
  if(n<2||d?.length!==n||L?.length!==n)return null;
  const same=a=>a?.length===n?a:null,f=1+pmcGet(id)/100,w=same(s.watts);
  return {id,date:it[1].slice(0,10),n,_a:{t,dist:d,cad:same(s.cadence),mov:same(s.moving),alt:same(s.altitude),vel:same(s.velocity_smooth),hr:same(s.heart_rate),w:w&&f!==1?w.map(v=>v==null?v:v*f):w},_s:{location:L}};
}
const ctCell=(p,i=0,j=0)=>(Math.round(p[0]*200)+i)+','+(Math.round(p[1]*200)+j);
/* confronta un'uscita con gli elementi: restituisce quelli fatti (con i passaggi) */
function ctMatch(D,items){
  const cells=new Set();for(const p of D._s.location)if(dsOk(p))cells.add(ctCell(p));
  const near=p=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(cells.has(ctCell(p,i,j)))return true;return false;};
  const found=[],tot=D._a.dist[D.n-1]-D._a.dist[0];let line=null;
  for(const x of items){
    if(!near(x.pts[0])||!near(x.pts[x.pts.length-1]))continue;
    if(x.kind==='r'){if(tot<x.len*.85||tot>x.len*1.25)continue;line=line||dsPts(D,0,D.n-1);
      if(ctCoverN(x.pts,line,60,80)>=.85&&ctCoverN(line,x.pts,60,80)>=.75)found.push({x});}
    else{const P=dsFind(D,{pts:x.pts,len:x.len});if(P.length)found.push({x,P});}
  }
  return found;
}
async function ctSave(runs){
  for(const K of [DS,SL,MS]){const L=runs.filter(r=>r.x.kind===K.kind);if(!L.length)continue;
    /* i passaggi già salvati (o tolti a mano) non si toccano */
    await dsMod(cur=>{for(const r of L){const it=cur[r.x.id];if(!it)continue;it.runs=it.runs||{};if(!it.runs[r.D.id])it.runs[r.D.id]={d:r.D.date,p:r.P.map(p=>dsRun(r.D,p.i0,p.i1)),...(K.up?{sport:r.sport}:{})};}},K);}
  await S.db.doc('counts/all').set(CT.doc);
}
/* passaggi salvati prima che ci fosse la potenza normalizzata: l'uscita si rilegge una volta */
const ctOld=rid=>[DS,SL,MS].some(K=>[...K.map.values()].some(it=>it.runs?.[rid]?.p.some(p=>p.np===undefined)));
async function ctFill(D){
  const old=p=>p.np===undefined||p.mv===undefined;
  for(const K of [DS,SL,MS]){if(![...K.map.values()].some(it=>it.runs?.[D.id]?.p.some(old)))continue;
    await dsMod(cur=>{for(const it of Object.values(cur))for(const p of it.runs?.[D.id]?.p||[])if(old(p)){const i0=D.n?dsIdx(D,p.a):0,i1=D.n?dsIdx(D,p.b):0;
      if(D.n&&i1>i0){const r=dsRun(D,i0,i1);Object.assign(p,{np:r.np,w:r.w,wm:r.wm,mv:r.mv,cs:r.cs});}else Object.assign(p,{np:p.np??null,mv:null});}},K);}
}
function ctAuto(){
  if(!window.__ck||!S.db)return;
  if(!S.A.map){loadActs().then(render).catch(()=>{});return;}
  if(CT.paused!==false||!CT.ready||!DS.ready||!SL.ready||!MS.ready||!S.K.ver||!S.U.ver||!S.H.ver||CT.job||CT.err||S.LYedit||(S.pauseUntil&&Date.now()<S.pauseUntil))return;
  const items=ctItems(),C=CT.doc;if(!items.length)return;
  const old=new Set();for(const K of [DS,SL,MS])for(const it of K.map.values())for(const [a,r] of Object.entries(it.runs||{}))if(r.p.some(p=>p.np===undefined))old.add(a);
  let fresh=false;for(const x of items)if(!C.k[x.key]){C.k[x.key]=++C.n;fresh=true;}
  const max=C.n,todo=recActs().filter(it=>it[2]!=='VirtualRide'&&it[3]>300&&((C.done[it[0]]||0)<max||old.has(String(it[0])))&&!CT.skip.has(it[0])).sort((a,b)=>a[1]<b[1]?1:-1);
  if(!todo.length){if(fresh)S.db.doc('counts/all').set(C).catch(()=>{});return;}
  CT.job=true;setTimeout(()=>ctRun(todo,items,max).catch(()=>{CT.err={code:'db'};}).finally(()=>{CT.job=false;plRedraw();}),0);
}
async function ctRun(todo,items,max){
  await pmcLoad();
  const C=CT.doc;let i=0,done=0,reads=0,runs=[],chain=Promise.resolve();
  const save=()=>{const r=runs;runs=[];chain=chain.then(()=>ctSave(r));return chain;};
  const say=()=>{CT.msg=`Cerco in quali uscite li hai fatti: ${done}/${todo.length}`;const el=document.querySelector('.ctmsg');if(el)el.textContent=CT.msg;};
  async function worker(){
    while(!CT.err&&!CT.paused&&i<todo.length&&route()==='analisi'){
      const it=todo[i++],rid=String(it[0]),from=C.done[rid]||0,ll=window.__ck.startLL(rid);
      const need=items.filter(x=>C.k[x.key]>from&&ctSport(x.kind,it[2])&&(!ll||dsM(ll,x.pts[0])<=it[3]+1000));
      const fill=ctOld(rid);
      if(need.length||fill){
        try{const D=await ctRead(it);reads++;
          if(fill){await (chain=chain.then(()=>ctFill(D||{id:rid,n:0})));}
          for(const m of D?ctMatch(D,need):[]){const h=C.hits[m.x.key]||(C.hits[m.x.key]=[]);if(!h.includes(rid))h.push(rid);if('dgm'.includes(m.x.kind))runs.push({...m,D,sport:it[2]});}}
        catch(e){if(isRate(e)||needsOk(e)||e?.code==='no_mcp'||e?.code==='offline'){CT.err=e;break;}CT.skip.add(it[0]);done++;continue;}
      }
      C.done[rid]=max;done++;say();
      if(reads>=40){reads=0;await save();}
    }
  }
  say();await Promise.all([worker(),worker()]);await save();CT.msg=null;
}
/* in «Dati e backup»: ferma la lettura finché non la riattivi (utile per aggiungere tante salite, discese o segmenti tutti insieme) */
function ctPanel(){
  if(!window.__ck||CT.paused==null)return '';
  return `<div class="panel dspanel"><h3>Lettura dei passaggi</h3><p class="small"><b>${CT.paused?'Fermata':'Attiva'}</b> · ${CT.paused?'puoi aggiungere salite, discese e segmenti senza letture: quando la riattivi vengono contati tutti insieme, in un solo giro.':'quando apri Analisi l’app cerca in quali uscite hai fatto gli elementi nuovi.'}</p>
    <div class="bar"><button class="btn ${CT.paused?'primary':'ghost'}" data-ct="pause">${CT.paused?'Riattiva la lettura':'Ferma la lettura'}</button></div></div>`;
}
/* ---------- periodo e numeri ---------- */
function ctBar(){
  const p=CT.paused?'<p class="bar small">Lettura dei passaggi fermata: la riattivi in <a href="#dati">Dati e backup</a>.</p>':CT.job?`<p class="bar small ctmsg">${esc(CT.msg||'Cerco in quali uscite li hai fatti…')}</p>`:CT.err?`<p class="bar small">Conteggio delle uscite in pausa: ${esc(errMsg(CT.err))} <button class="linkbtn" data-ct="retry">Riprova</button></p>`:'';
  CT.towns.clear();return recPbar('ct')+p;
}
function ctInPeriod(ids){
  const p=recPer('ct'),m=new Map(recActs().map(it=>[String(it[0]),it]));
  return [...ids].map(id=>m.get(String(id))).filter(it=>it&&it[1]>=p.lo&&it[1]<p.hi).sort((a,b)=>a[1]<b[1]?1:-1);
}
function ctIds(key){
  const s=new Set(CT.doc.hits[key]||[]),kind=key[0],id=key.slice(2),it=kind==='d'?DS.map.get(id):kind==='g'?SL.map.get(id):kind==='m'?MS.map.get(id):null;
  for(const [a,r] of Object.entries(it?.runs||{})){if(r.p.length)s.add(a);else s.delete(a);}
  return s;
}
const ctN=n=>`${nf0.format(n)} ${n===1?'uscita':'uscite'}`;
const ctBtn=key=>`<button class="linkbtn ctn" data-ct="item" data-v="${esc(key)}">${ctN(ctInPeriod(ctIds(key)).length)}</button>`;
/* città: le uscite partite da lì più quelle che sono passate su uno degli elementi del gruppo.
   Regola: nel conteggio per città più uscite nello stesso giorno valgono una (nei conteggi per segmento, salita, discesa e percorso no). */
const ctDays=L=>new Set(L.map(it=>it[1].slice(0,10))).size;
function ctTownBtn(kind,g){
  if(!kind)return '';
  const ids=new Set();for(const it of recActs())if(it[2]!=='VirtualRide'&&ctSport(kind,it[2])&&g.towns.includes(String(it[8]||'').split(',')[0].trim()))ids.add(String(it[0]));
  for(const x of g.ids)for(const a of ctIds((x.mine?'m':kind)+':'+x.id))ids.add(a);
  const k=String(CT.towns.size),name=g.towns.join(' · ')||'Senza città';CT.towns.set(k,{name,ids});
  return `<button class="linkbtn ctn" data-ct="town" data-v="${k}">${ctN(ctDays(ctInPeriod(ids)))} in zona</button>`;
}
function ctModal(m){
  return `<h3>${esc(m.title)}</h3><p class="lead">${m.town?`${ctN(ctDays(m.list))} (più attività nello stesso giorno contano una) · ${nf0.format(m.list.length)} attività`:ctN(m.list.length)} · ${esc(m.per)}</p>
    <div style="max-height:60vh;overflow:auto">${m.list.map(it=>`<p style="margin:0 0 10px"><a href="#uscita/${esc(it[0])}">${esc(it[6])}</a><br><span class="small">${itDate(it[1].slice(0,10))} · ${esc(SPORT_IT[it[2]]||it[2])} · ${fmtKm(it[3]/1000)} km</span></p>`).join('')||'<p class="small">Nessuna uscita in questo periodo.</p>'}</div>
    <div class="mfoot"><button type="button" class="btn ghost" data-mact="close">Chiudi</button></div>`;
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-ct]');if(!t)return;e.preventDefault();const a=t.dataset.ct,v=t.dataset.v;
  if(a==='pause'){const on=!CT.paused;CT.paused=on;render();S.db.doc('settings/ctpause').set({on}).catch(()=>{CT.paused=!on;flash('Non sono riuscito a salvare.');render();});return;}
  if(a==='retry'){CT.err=null;CT.skip.clear();S.D.html='';render();return;}
  const g=a==='town'?CT.towns.get(v):null,x=a==='item'?{d:DS.map,g:SL.map,m:MS.map,s:S.SA.map,r:S.AR.map}[v[0]].get(v.slice(2)):null,ids=g?g.ids:ctIds(v);
  const p=S.CP.ct,per=S.REC.per.ct;
  openModal({kind:'ctlist',town:!!g,title:g?g.name:x?.name||'Uscite',list:ctInPeriod(ids),per:p?cpLabel(p.lo,p.hi):per.v==='sempre'?'Sempre':plabel(per.v,per.a||today())});
});
window.addEventListener('hashchange',()=>{if(S.modal?.kind==='ctlist')closeModal();});
/* ---------- KOM / QOM: letti in sottofondo dal server; qui si aggiornano quando apri un segmento ---------- */
const KOM={items:{},seen:new Set()};
async function komPut(id,j){
  if(!j?.xoms||!S.db)return;const v={kom:j.xoms.kom||null,qom:j.xoms.qom||null,at:Date.now()},o=KOM.items[id];
  if(o&&o.kom===v.kom&&o.qom===v.qom)return;
  try{const cur=(await S.db.doc('segkom/all').get()).data()?.items||{};cur[id]=v;KOM.items=cur;await S.db.doc('segkom/all').set({items:cur});S.D.html='';render();}catch(e){}
}
function komRefresh(id){if(!id||!window.__ck||KOM.seen.has(String(id)))return;KOM.seen.add(String(id));sgApi('/segments/'+id).catch(()=>{});}
function komTxt(id){const k=KOM.items[String(id)];return k&&(k.kom||k.qom)?[k.kom&&'KOM '+k.kom,k.qom&&'QOM '+k.qom].filter(Boolean).join(' · '):'';}
/* il segmento Strava di una salita o discesa salvata: quello da cui è nata, o uno dell'archivio con stessa partenza, arrivo e lunghezza */
function komSeg(it){
  if(it.seg)return String(it.seg);const a=it.pts?.[0],b=it.pts?.[it.pts.length-1];if(!a)return null;
  for(const [id,x] of S.SA.map)if(x.pts?.length>1&&Math.abs(x.dist-it.len)<=it.len*.1&&dsM(x.pts[0],a)<50&&dsM(x.pts[x.pts.length-1],b)<50)return id;
  return null;
}
