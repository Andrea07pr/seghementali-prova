function cardMini(c){
  const st=stats(c),lv=level(c,st);
  const life=c.thrKm||c.thrH?`<div class="prog"><i style="width:${Math.min(100,lv.p*100).toFixed(1)}%"></i></div>`:'<div class="small">nessuna soglia</div>';
  return `<div class="cmrow ${lv.cls}" data-act="cmtog" data-id="${esc(c.id)}"><div class="cmname"><span class="type">${esc(TYPE_LABEL[c.type]||'Altro')}</span><b>${esc(c.name)}</b></div>
    <div class="cmlife">${life}</div><div class="cmval mono">${st.ready?fmtKm(st.km)+' km':'…'}</div><div class="cmpct">${c.thrKm||c.thrH?nf0.format(lv.p*100)+'%':''}${lv.cls==='over'?' <span class="badge over">Da sostituire</span>':lv.cls==='warn'?' <span class="badge warn">Quasi</span>':''}</div><span class="hgo">›</span></div>`;
}
function card(c){
  const st=stats(c), lv=level(c,st);
  const wait=!st.ready&&(S.syncing[c.bikeId]||S.cacheLoading[c.bikeId]||!S.syncErr[c.bikeId]);
  let prog='';
  if(c.thrKm||c.thrH){
    const parts=[];if(c.thrKm)parts.push(nf0.format(c.thrKm)+' km');if(c.thrH)parts.push(nf0.format(c.thrH)+' h');
    prog=`<div><div class="prog"><i style="width:${Math.min(100,lv.p*100).toFixed(1)}%"></i></div><div class="progtxt">${nf0.format(lv.p*100)}% della soglia (${parts.join(' o ')})</div></div>`;
  }
  const lk=(c.links||[]).map(id=>S.comps.find(x=>x.id===id)).filter(x=>x&&!x.retiredAt);
  return `<article class="comp ${lv.cls} ${isStd(c)?'':'altc'}">
    <div class="comp-head"><div><div class="type">${esc(TYPE_LABEL[c.type]||'Altro')}${c.pos&&c.pos!==TYPE_LABEL[c.type]?' · '+esc(c.pos):''}${isStd(c)?'':' · <span class="altb">Alternativo</span>'}</div><h3>${esc(c.name)}</h3>${c.brand||c.model||c.width||(isTyre(c)&&tyreCat(c))?`<div class="bm">${esc([isTyre(c)?tyreCat(c):'',c.brand,c.model,c.width?c.width+' mm':''].filter(Boolean).join(' · '))}</div>`:''}${isTyre(c)&&punctOf(c)?`<div class="bm">🩹 ${punctOf(c)} ${punctOf(c)===1?'foratura':'forature'}</div>`:''}${streakLine(c)}${lk.length?`<div class="small">🔗 ${lk.map(x=>esc(x.name)).join(', ')}</div>`:''}</div>
      <div class="hd-r">${lv.cls==='over'?'<span class="badge over">Da sostituire</span>':lv.cls==='warn'?'<span class="badge warn">Quasi da cambiare</span>':''}
      <button class="xbtn" data-act="del" data-id="${esc(c.id)}" aria-label="Elimina ${esc(c.name)}" title="Elimina">×</button></div></div>
    <div class="nums"><div><b>${wait?'…':fmtKm(st.km)}</b><span>km</span></div><div><b>${wait?'…':fmtH(st.s)}</b><span>in movimento</span></div>
      <div><b>${wait?'…':nf0.format(st.up)}</b><span>m D+ (salita)</span></div>
      <div><b>${wait||(st.miss&&S.syncing[c.bikeId])?'…':nf0.format(st.down)+(st.miss?'*':'')}</b><span>m D− (discesa)</span></div></div>
    ${prog}
    ${Number(c.cost)>0?`<p class="costline"><b>${eur(Number(c.cost))}</b>${costPerH(c,st)!=null?` · <b>${eurH(costPerH(c,st))}</b>`:''}</p>`:`<p class="costline muted"><button class="linkbtn" data-act="edit" data-id="${esc(c.id)}">+ Aggiungi il costo</button></p>`}
    <p class="small">${isStd(c)?'Montato il':'In garage dal'} ${itDate(c.installedAt)}${st.ready?` · ${st.n} ${st.n===1?'uscita':'uscite'}${isStd(c)?'':(st.n===1?' scelta':' scelte')}`:''}${(c.baseKm||c.baseHours||c.baseUp||c.baseDown)?' · include i valori iniziali':''}${st.ready&&st.miss&&!S.syncing[c.bikeId]?` · *D− mancante per ${st.miss} uscite`:''}</p>
    ${c.notes?`<p class="small">${esc(c.notes)}</p>`:''}
    ${S.delAsk===c.id
      ?`<div class="actions delbar"><span>Eliminare per sempre? Non finirà in archivio.</span><button class="btn danger" data-act="delYes" data-id="${esc(c.id)}">Elimina</button><button class="btn ghost" data-act="delNo">Annulla</button></div>`
      :`<div class="actions"><button class="btn ghost" data-act="edit" data-id="${esc(c.id)}">Modifica</button><button class="btn ghost" data-act="replace" data-id="${esc(c.id)}">Sostituisci</button><button class="btn ghost" data-act="retire" data-id="${esc(c.id)}">In pensione</button></div>`}
  </article>`;
}
function viewBikePage(nArch){
  const sb=bsub();
  const h=`<div class="ctl"><div class="seg"><a class="${sb==='bici'?'on':''}" href="#bici">Bici</a><a class="${sb==='comp'||sb==='costi'?'on':''}" href="#componenti">Componenti, usura e costi</a><a class="${sb==='archivio'?'on':''}" href="#archivio">Archivio${nArch?` <span class="count">${nArch}</span>`:''}</a></div></div>`;
  if(sb==='comp') return h+(S.ready&&S.db?viewComps():topNotices());
  if(sb==='costi'){S.costOpen=true;return h+(S.ready&&S.db?viewComps():topNotices());}
  if(sb==='archivio') return h+viewArchive();
  return h+viewBikes();
}
/* Scarica tutte le uscite: il Worker le prende da Strava in background (90 ogni 15 min, max 900 al giorno); il telefono le copia dal database */
S.DLA={st:null,phone:null,busy:false,t:0};
async function dlaPoll(){
  clearTimeout(S.DLA.t);
  try{const r=await fetch('/api/dlall',{credentials:'same-origin'});if(r.ok){S.DLA.st=await r.json();if(location.hash==='#dati'||S.DLA.st.warn)render();dlaPhone();}}catch(e){}
  S.DLA.t=location.hash==='#dati'?setTimeout(dlaPoll,30000):0;
}
async function dlaPhone(){
  const st=S.DLA.st;if(S.DLA.busy||!st||!window.caches||!navigator.serviceWorker?.controller)return;
  S.DLA.busy=true;let n=0,k=0,pn=0;
  /* chiede al browser di non cancellare mai la copia sul telefono (altrimenti la riscarica tutta da R2) */
  try{if(navigator.storage?.persist&&!(await navigator.storage.persisted()))await navigator.storage.persist();}catch(e){}
  /* prima i dati secondo per secondo, poi lap e segmenti: ognuno letto da R2 una volta sola per dispositivo */
  const L=[...st.ids.map(id=>[0,st.path.replace('ID',id)]),...(st.pids||[]).map(id=>[1,st.ppath.replace('ID',id)])];
  try{for(const [p,path] of L){const u='/api/strava?path='+encodeURIComponent(path);
    if(!(await caches.match(u))){try{const r=await fetch(u,{credentials:'same-origin'});if(!r.ok)continue;await r.arrayBuffer();}catch(e){break;}}
    if(p)pn++;else n++;if(++k%20===0){S.DLA.phone=n;S.DLA.pphone=pn;if(location.hash==='#dati')render();}}
  }finally{S.DLA.phone=n;S.DLA.pphone=pn;S.DLA.busy=false;if(location.hash==='#dati')render();}
}
setTimeout(dlaPoll,10000);
/* ---------- pagina «Dati e backup» (⋯ nella prima pagina): stato di Strava, archivio R2 e dispositivo, consumi, backup ---------- */
async function dsDev(){try{const e=await navigator.storage?.estimate?.(),p=await navigator.storage?.persisted?.();S.DLA.dev={use:e?.usage||0,quota:e?.quota||0,keep:!!p};}catch(e){S.DLA.dev={use:0,quota:0,keep:false};}if(location.hash==='#dati')render();}
function viewData(){
  if(!S.DLA.t)S.DLA.t=setTimeout(dlaPoll,0);if(!S.DLA.dev){S.DLA.dev={};dsDev();}
  const s=S.DLA.st,A=S.A,dev=S.DLA.dev||{};
  const gb=b=>b>=1e9?nf1.format(b/1e9)+' GB':nf0.format(b/1e6)+' MB';
  const dt=v=>v?new Date(v).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(',',''):'—';
  const dot=c=>`<span class="tdot" style="background:${c==='ok'?'#16a34a':c==='run'?'var(--accent)':c==='warn'?'var(--warn)':'var(--bad)'}"></span>`;
  /* barra di consumo: verde, gialla oltre il 50%, rossa oltre l'80% (dove l'app si ferma) */
  const row=(lbl,v,max,txt)=>{const p=max?Math.min(100,v/max*100):0;return `<div class="dsrow ${p>=80?'over':p>=50?'warn':''}"><div class="dsl"><span>${lbl}</span><b>${txt}</b></div><div class="prog"><i style="width:${v?Math.max(p,1):0}%"></i></div></div>`;};
  let h=`<div class="bar hmbar"><button class="btn ghost" data-act="dback">← Indietro</button><h2>Dati e backup</h2></div>`;
  if(!s) return h+'<div class="skel">Carico lo stato…</div>';
  /* stato */
  const stBusy=!!A.sync,stWhen=A.meta?.syncedAt;
  const r2Left=(s.left||0)+(s.pleft||0),r2c=s.err?'bad':s.on&&r2Left?'run':r2Left?'warn':'ok';
  const tot=s.done||0,ph=S.DLA.phone,devc=S.DLA.busy?'run':ph!=null&&ph>=tot&&(S.DLA.pphone||0)>=(s.pdone||0)?'ok':'warn';
  h+=`<div class="tiles dstiles">
    <div class="tile"><div class="lbl">${dot(A.err?'bad':stBusy?'run':'ok')}Strava</div><div class="val">${stBusy?'…':esc(dt(stWhen))}</div><span class="dl">${stBusy?'Controllo le nuove uscite…':A.err?'Errore: '+esc(errMsg(A.err)):'ultimo controllo delle uscite'}</span></div>
    <div class="tile"><div class="lbl">${dot(r2c)}Archivio Cloudflare</div><div class="val">${nf0.format(tot)}<small>di ${nf0.format(s.total)}</small></div><span class="dl">${s.err?'⚠️ '+esc(s.err):r2Left?(s.on?'Salvo: mancano ':'In pausa: mancano ')+[s.left?nf0.format(s.left)+' uscite':'',s.pleft?nf0.format(s.pleft)+' lap e segmenti':''].filter(Boolean).join(' e '):'Tutte le uscite salvate, con lap e segmenti'}</span></div>
    <div class="tile"><div class="lbl">${dot(devc)}Questo dispositivo</div><div class="val">${ph==null?'—':nf0.format(ph)}<small>di ${nf0.format(tot)}</small></div><span class="dl">${S.DLA.busy?'Copio per l’uso offline…':ph==null?'Controllo la copia offline…':devc==='ok'?'Tutto disponibile offline':'Copia offline incompleta'}</span></div>
  </div>
  ${s.on?'<div class="bar dsbar"><button class="btn ghost" data-act="dla" data-v="0">Metti in pausa l’archivio</button></div>':r2Left?'<div class="bar dsbar"><button class="btn ghost" data-act="dla" data-v="1">Riprendi l’archivio</button></div>':''}`;
  /* lavori in corso: una barra per ciascuno, in cima alla pagina */
  {const J=[],pc=(d,t)=>t?Math.min(100,d/t*100):0,f=nf0.format;
    /* fine stimata: ora se è oggi, altrimenti giorni */
    const fin=ms=>{if(!(ms>0))return '';const e=new Date(Date.now()+ms);if(ms>20*36e5)return ' · fine tra ~'+Math.ceil(ms/864e5)+' g';return ' · fine verso le '+e.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});};
    /* velocità osservata (per i lavori sul dispositivo) */
    const obs=(k,d,t)=>{const R=S.DLA.rate=S.DLA.rate||{},r=R[k];if(!r||d<r.d){R[k]={at:Date.now(),d};return '';}const el=Date.now()-r.at;return d>r.d&&el>10000?fin((t-d)*el/(d-r.d)):' · calcolo il tempo…';};
    if(A.sync) J.push(['Controllo le uscite su Strava',null,f(A.sync.n||0)+' lette']);
    const sl=(s.left||0)+(s.pleft||0);
    if(sl){const d=(s.done||0)+(s.pdone||0),t=d+sl;
      /* il server ne fa 10 (secondo per secondo) o 20 (lap) ogni 5 minuti, max 900 al giorno */
      let eta='';if(s.on){const runs=Math.ceil((s.left||0)/10)+Math.ceil((s.pleft||0)/20),room=Math.max(0,900-(s.today||0)),q=3e5,next=q-Date.now()%q;eta=sl>room?fin(864e5*Math.ceil((sl-room)/900)+next):fin(next+(runs-1)*q);}
      J.push([s.on?'Salvo le uscite su Cloudflare (da Strava)':'Salvataggio su Cloudflare in pausa',pc(d,t),f(d)+' / '+f(t)+eta]);}
    const dt2=(s.ids?.length||0)+(s.pids?.length||0),dd=(S.DLA.phone||0)+(S.DLA.pphone||0);
    if(S.DLA.busy||(S.DLA.phone!=null&&dd<dt2)) J.push(['Copio su questo dispositivo (offline)',pc(dd,dt2),f(dd)+' / '+f(dt2)+(S.DLA.busy?obs('dev',dd,dt2):' · riprende tra poco')]);
    if(S.WSC?.run){const n=wkScanTodo().length,ok=[...(S.A.map?.values()||[])].filter(it=>CYC.has(it[2])&&it[1]>=WK_FROM&&S.WKS[String(it[0])]!=null).length;J.push(['Esamino gli allenamenti dai lap',pc(ok,ok+n),f(ok)+' / '+f(ok+n)+obs('wk',ok,ok+n)]);}
    h+=`<div class="panel dspanel dsjobs"><h3>${J.length?'Lavori in corso':'✓ Tutti i processi completati'}</h3>${J.map(([l,p,t])=>`<div class="dsrow"><div class="dsl"><span>${l}</span><b>${p!=null?Math.floor(p)+'% · ':''}${t}</b></div><div class="prog ${p==null?'dsind':''}"><i style="width:${p==null?100:Math.max(p,1)}%"></i></div></div>`).join('')}</div>`;}
  /* consumi */
  const u=s.stuse,q=15*60000,now=Date.now(),sameQ=u&&Math.floor(u.at/q)===Math.floor(now/q),sameD=u&&new Date(u.at).toISOString().slice(0,10)===new Date(now).toISOString().slice(0,10);
  const L=u?.l||[100,1000],u15=sameQ?u.u[0]:0,uD=sameD?u.u[1]:0;
  const o=s.r2?.own||{},ac=s.r2?.acct||{},m=k=>Math.max(o[k]||0,ac[k]||0);
  h+=`<div class="panel dspanel"><h3>Richieste a Strava</h3>
    ${row('Ultimi 15 minuti',u15,L[0],nf0.format(u15)+' / '+nf0.format(L[0]))}
    ${row('Oggi',uD,L[1],nf0.format(uD)+' / '+nf0.format(L[1]))}
    <p class="small">Limiti di Strava per l’app. L’archivio ne usa al massimo 900 al giorno (oggi ${nf0.format(s.today||0)}).${u?' Ultimo dato: '+esc(dt(u.at))+'.':''}</p></div>
  <div class="panel dspanel"><h3>Cloudflare R2 (gratis, tutto l’account)</h3>
    ${row('Spazio',m('bytes'),10e9,gb(m('bytes'))+' / 10 GB')}
    ${row('Scritture del mese',m('a'),1e6,nf0.format(m('a'))+' / 1.000.000')}
    ${row('Letture del mese',m('b'),10e6,nf0.format(m('b'))+' / 10.000.000')}
    <p class="small">L’app si ferma da sola all’80% di ogni limite, così non si paga mai.${ac.at?' Statistiche Cloudflare del '+esc(dt(ac.at))+'.':''}</p></div>
  <div class="panel dspanel"><h3>Spazio su questo dispositivo</h3>
    ${dev.quota?row('Usato dall’app',dev.use,dev.quota,gb(dev.use)+' / '+gb(dev.quota)):'<p class="small">Il browser non dice quanto spazio usa.</p>'}
    <p class="small">${dev.keep?'✓ Il browser non cancellerà la copia offline.':'Il browser potrebbe cancellare la copia offline se serve spazio (poi la riscarico da R2).'}</p></div>`;
  /* allenamenti dai lap */
  if(window.__ck) h+=`<div class="panel dspanel"><h3>Allenamenti riconosciuti dai lap</h3>${wkScanBox()}</div>`;
  /* backup */
  h+=ctPanel();
  if(S.dl) h+=`<div class="panel dspanel"><h3>Backup</h3><p class="small">Tutti i dati dell’app (componenti, uscite, potenza, salute, impostazioni) in un unico file JSON. Il ripristino rimette i dati di un backup.</p>
    <div class="dsbtns"><button class="btn" data-act="expBackup">Scarica backup completo</button><a class="btn ghost" href="/import">Ripristina da un backup</a></div></div>`;
  return h;
}
/* contatore di «Esamina le uscite» (allenamenti riconosciuti dai lap) */
function wkScanBox(){
  acts();
  const td=wkScanTodo(),n=td.length,ns=td.filter(it=>!wkKidOf(it[0])).length,ok=[...(S.A.map?.values()||[])].filter(it=>CYC.has(it[2])&&it[1]>=WK_FROM&&S.WKS[String(it[0])]!=null).length,J=S.WSC;
  const stato=J?.run?'⏳ In corso':n===0&&ok?'✅ Tutte esaminate':'⏸ Fermo';
  return `<div class="bar" style="flex-wrap:wrap;gap:6px"><span class="small"><b>${stato}</b> · allenamenti dai lap: esaminate <b>${nf0.format(ok)}</b> di ${nf0.format(ok+n)} · mancano <b>${nf0.format(n)}</b> (da Strava <b>${nf0.format(ns)}</b>, dal Karoo ${nf0.format(n-ns)}) · dal 1/3/2025${J?.u?` · Strava ${J.u[0]}/100 (15 min), ${J.u[1]}/1000 oggi`:''}</span><span style="flex:1"></span>${wkScanBtn()}</div>`;
}
function viewArchive(){
  let h=topNotices(); if(!S.ready) return h;
  const ret=S.comps.filter(c=>c.retiredAt);
  if(!ret.length) return h+'<div class="empty"><h3>Archivio vuoto</h3><p>I componenti che mandi in pensione restano qui, con i km e le ore che hanno fatto.</p></div>';
  if(S.dl) h+=`<div class="bar"><span style="flex:1"></span><button class="btn ghost" data-act="expComp">⤓ Esporta tutti i componenti (CSV)</button></div>`;
  const byBike={};ret.forEach(c=>(byBike[c.bikeId]=byBike[c.bikeId]||[]).push(c));
  Object.keys(byBike).forEach(id=>{if(!S.rides[id]&&!S.cacheLoading[id]&&S.db) loadCache(id).then(render).catch(()=>{});});
  for(const id of Object.keys(byBike).sort((a,b)=>bikeName(a).localeCompare(bikeName(b)))){
    const rows=byBike[id].sort((a,b)=>a.retiredAt<b.retiredAt?1:-1);
    h+=`<section class="arch-bike"><h2>${esc(bikeName(id))}</h2><div class="arch">
      <div class="arow h"><div>Componente</div><div>In uso</div><div>Km</div><div>Ore</div><div>D+</div><div>D−</div><div></div></div>`;
    for(const c of rows){
      const st=stats(c);
      const act=S.delAsk===c.id
        ?`<span class="confirm">Eliminare per sempre? <button class="btn danger" data-act="delYes" data-id="${esc(c.id)}">Elimina</button><button class="btn ghost" data-act="delNo">No</button></span>`
        :`<button class="btn ghost" data-act="edit" data-id="${esc(c.id)}">Modifica</button><button class="btn ghost" data-act="unretire" data-id="${esc(c.id)}">Rimetti in uso</button><button class="btn ghost danger" data-act="del" data-id="${esc(c.id)}">Elimina</button>`;
      const cph=costPerH(c,st);
      h+=`<div class="arow"><div><div class="type">${esc(TYPE_LABEL[c.type]||'Altro')}</div>${esc(c.name)}${c.brand||c.model?`<div class="small">${esc([c.brand,c.model].filter(Boolean).join(' · '))}</div>`:''}${Number(c.cost)>0?`<div class="small">${eur(Number(c.cost))}${cph!=null?' · '+eurH(cph):''}</div>`:''}</div>
        <div>${itDate(c.installedAt)} → ${itDate(c.retiredAt)}</div>
        <div class="mono">${st.ready?fmtKm(st.km)+' km':'…'}</div><div class="mono">${st.ready?fmtH(st.s):'…'}</div><div class="mono">${st.ready?nf0.format(st.up)+' m':'…'}</div><div class="mono">${st.ready?nf0.format(st.down)+' m'+(st.miss?'*':''):'…'}</div>
        <div class="a-act">${act}</div>${c.notes?`<div class="note">${esc(c.notes)}</div>`:''}</div>`;
    }
    h+='</div></section>';
  }
  return h;
}

/* ---------- potenza ---------- */
async function loadPC(){
  if(S.P.map) return;
  await pmcLoad();
  const snap=await S.db.collection('pc').get();
  const map=new Map();
  snap.docs.forEach(d=>{const it=d.data().items||{};S.P.docs[d.id]=JSON.stringify(it);for(const k of Object.keys(it))map.set(k,it[k]);});
  await kfLoad();
  S.P.map=map;
}
/* regola (13/12/2026): un'uscita su Strava che ha anche il file del Karoo prende i record SEMPRE dal file del Karoo.
   settings/reckaroo = id Strava già letti dal file del Karoo (p potenza, s velocità); le altre si rileggono una volta */
async function kfLoad(){
  if(S.P.kf) return;let v=null;
  try{const d=await S.db.doc('settings/reckaroo').get();v=d.exists?d.data():null;}catch(e){}
  const o={p:v?.p||[],s:v?.s||[]};S.P.kf={p:new Set(o.p),s:new Set(o.s),js:JSON.stringify(o)};
}
async function kfSave(){
  const K=S.P.kf;if(!K) return;const o={p:[...K.p],s:[...K.s]},js=JSON.stringify(o);
  if(js!==K.js){await S.db.doc('settings/reckaroo').set(o);K.js=js;}
}
const kfLinked=id=>!!(window.__ck&&S.K?.doc&&typeof karooIdx==='function'&&karooIdx().byStrava.has(String(id)));
/* collegate al Karoo ma lette da Strava: le tolgo, così i lavori le rileggono dal file del Karoo */
function kfReset(){
  const K=S.P.kf;if(!K||!window.__ck||!S.K?.doc||typeof karooIdx!=='function') return;
  for(const id of karooIdx().byStrava.keys()){
    if(!K.p.has(id)&&S.P.map?.get(id)!==undefined) S.P.map.delete(id);
    if(!K.s.has(id)&&S.P.sb?.get(id)!==undefined) S.P.sb.delete(id);
  }
}
async function loadPerf(){
  if(S.P.perf) return;
  const snap=await S.db.collection('perf').get();const map=new Map();
  snap.docs.forEach(d=>{const it=d.data().items||{};S.P.pdocs[d.id]=JSON.stringify(it);for(const k of Object.keys(it))map.set(k,it[k]);});
  S.P.perf=map;
}
/* velocità: velocità massima e tempo migliore su distanze fisse (dagli stream di ogni uscita), salvati per anno in sb/y_YYYY */
const SBD=[[10000,'10 km'],[20000,'20 km'],[30000,'30 km'],[40000,'40 km'],[50000,'50 km'],[96560.64,'60 miglia'],[100000,'100 km'],[160934.4,'100 miglia'],[200000,'200 km']];
async function loadSB(){
  if(S.P.sb) return;
  const snap=await S.db.collection('sb').get();const map=new Map();S.P.sdocs={};
  snap.docs.forEach(d=>{const it=d.data().items||{};S.P.sdocs[d.id]=JSON.stringify(it);for(const k of Object.keys(it))map.set(k,it[k]);});
  S.P.sb=map;
}
async function saveSB(){
  const by={};
  for(const [id,v] of S.P.sb){const a=S.A.map?.get(id);const y=a?a[1].slice(0,4):'0000';(by[y]=by[y]||{})[id]=v;}
  for(const y of Object.keys(by)){const key='y_'+y,js=JSON.stringify(by[y]);if(S.P.sdocs[key]!==js){await S.db.doc('sb/'+key).set({year:y,items:by[y]});S.P.sdocs[key]=js;}}
}
/* [velocità max in km/h ×10, poi secondi del tratto più veloce per ogni distanza di SBD (null se l'uscita è più corta)]; 0 = nessun dato */
function sbFrom(t,d,v){
  if(!Array.isArray(t)||!Array.isArray(d)||t.length!==d.length||t.length<2) return 0;
  let vm=0;if(Array.isArray(v))for(const x of v){const y=+x;if(y>vm&&y<40)vm=y;}  /* oltre 144 km/h: errore GPS */
  const out=[vm>0?Math.round(vm*36):null],n=t.length;
  for(const [D] of SBD){
    if(!(+d[n-1]-+d[0]>=D)){out.push(null);continue;}
    let best=Infinity,i=0;
    for(let j=1;j<n;j++){while(i+1<j&&+d[j]-+d[i+1]>=D)i++;if(+d[j]-+d[i]>=D){const dt=+t[j]-+t[i];if(dt>0&&dt<best)best=dt;}}
    out.push(best<Infinity?Math.round(best):null);
  }
  return out;
}
async function runSB(){
  if(!S.P.sb||S.P.job||!S.mcp) return;
  if(S.pauseUntil&&Date.now()<S.pauseUntil) return;
  /* tutte le uscite (Strava, Karoo, Watch, file), mai le eliminate */
  const todo=allRides().filter(it=>CYC.has(it[2])&&it[3]>0&&!S.XD.items[it[0]]&&S.P.sb.get(it[0])===undefined).sort((x,y)=>x[1]<y[1]?1:-1);
  if(!todo.length) return;
  const job=S.P.job={done:0,total:todo.length,kind:'sb'};S.P.err=null;render();
  let i=0,stop=null,since=0,chain=Promise.resolve();
  async function worker(){
    while(!stop&&i<todo.length){
      const it=todo[i++];let v;
      /* uscite senza Strava: dal loro file, come la pagina dell'uscita */
      if(/^[wku]_/.test(String(it[0]))){try{const s=await recStreams(String(it[0]));v=sbFrom(s?.time,s?.distance,s?.velocity_smooth);}catch(e){v=0;}}
      else if(kfLinked(it[0])){/* su Strava ma con il file del Karoo: dal file del Karoo */
        try{const s=await recStreams(String(it[0]));v=sbFrom(s?.time,s?.distance,s?.velocity_smooth);}catch(e){if(isRate(e)||needsOk(e)||e?.code==='offline'){stop=e;break;}v=0;}
        S.P.kf?.s.add(String(it[0]));}
      else try{const r=await strava('get_activity_streams',{activity_id:it[0],streams:['time','distance','velocity_smooth']});v=sbFrom(r?.time,r?.distance,r?.velocity_smooth);}
      catch(e){if(e?.code==='tool_error'&&!isRate(e))v=0;else{stop=e;break;}}
      S.P.sb.set(it[0],v);job.done++;since++;render();
      if(since>=20){since=0;chain=chain.then(saveSB).then(kfSave).catch(()=>{});}
    }
  }
  await Promise.all([worker(),worker()]);
  await chain;try{await saveSB();await kfSave();}catch(e){}
  S.P.job=null;if(stop)S.P.err=stop;render();
}
async function savePerf(){
  const by={};
  for(const [id,v] of S.P.perf){const a=S.A.map?.get(id);const y=a?a[1].slice(0,4):'0000';(by[y]=by[y]||{})[id]=v;}
  for(const y of Object.keys(by)){const key='y_'+y,js=JSON.stringify(by[y]);if(S.P.pdocs[key]!==js){await S.db.doc('perf/'+key).set({year:y,items:by[y]});S.P.pdocs[key]=js;}}
}
/* media battiti e potenza media: i valori di Strava, non ricalcolati */
async function runPerf(todo){
  const job=S.P.job={done:0,total:todo.length,kind:'perf'};S.P.err=null;render();
  let i=0,stop=null,since=0,chain=Promise.resolve();
  async function worker(){
    while(!stop&&i<todo.length){
      const it=todo[i++];let v;
      try{const r=await strava('get_activity_performance',{activity_id:it[0]});
        const hr=Number(r?.average_heartrate),w=Number(r?.average_watts);
        v=[r?.has_heartrate===false||!(hr>0)?null:Math.round(hr),!(w>0)?null:Math.round(w),r?.has_device_watts===false?0:1];}
      catch(e){if(e?.code==='tool_error'&&!isRate(e))v=[null,null,0];else{stop=e;break;}}
      S.P.perf.set(it[0],v);job.done++;since++;render();
      if(since>=25){since=0;chain=chain.then(savePerf).catch(()=>{});}
    }
  }
  await Promise.all([worker(),worker()]);
  await chain;try{await savePerf();}catch(e){}
  S.P.job=null;if(stop)S.P.err=stop;render();
  return !stop;
}
async function savePC(){
  const by={};
  for(const [id,cv] of S.P.map){const a=S.A.map?.get(id)||(typeof actItem==='function'?actItem(id):null)||(String(id).startsWith('u_')?S.U?.files?.get(String(id)):null);const y=a?String(a[1]||a.start||'').slice(0,4)||'0000':'0000';(by[y]=by[y]||{})[id]=cv;}
  for(const y of Object.keys(by)){const key='y_'+y,js=JSON.stringify(by[y]);if(S.P.docs[key]!==js){await S.db.doc('pc/'+key).set({year:y,items:by[y]});S.P.docs[key]=js;}}
}
/* curva di potenza: migliore media per ogni durata, a 1 Hz; buchi brevi (≤5 s) tengono il valore, pause più lunghe contano 0 */
function curveFrom(w,t){
  if(!Array.isArray(w)||!w.length) return 0;
  const timed=Array.isArray(t)&&t.length===w.length;
  const n=timed?Math.round(t[t.length-1])+1:w.length;
  if(!(n>0)||n>200000) return 0;
  const p=new Float64Array(n);
  for(let i=0;i<w.length;i++){
    const v=Number(w[i])||0, ti=timed?Math.round(t[i]):i;
    if(ti<0||ti>=n) continue;
    p[ti]=v;
    if(timed&&i+1<w.length){const gap=Math.round(t[i+1])-ti;if(gap>1&&gap<=5)for(let k=1;k<gap&&ti+k<n;k++)p[ti+k]=v;}
  }
  const pre=new Float64Array(n+1);for(let i=0;i<n;i++)pre[i+1]=pre[i]+p[i];
  if(pre[n]<=0) return 0;
  return DUR.map(d=>{if(d>n)return null;let best=0;for(let i=d;i<=n;i++){const v=pre[i]-pre[i-d];if(v>best)best=v;}return Math.round(best/d);});
}
function resolvePeriod(sel,other){
  const t=today(),y=+t.slice(0,4);
  const back=n=>({from:addDays(t,-(n-1)),to:t});
  switch(sel.preset){
    case '30':return back(30);case '90':return back(90);case '180':return back(180);case '365':return back(365);
    case 'anno':return {from:y+'-01-01',to:t};
    case 'annoprec':return {from:(y-1)+'-01-01',to:(y-1)+'-12-31'};
    case 'tutto':return {from:'2000-01-01',to:t};
    case 'prev':{const len=dayDiff(other.from,other.to);const to=addDays(other.from,-1);return {from:addDays(to,-len),to};}
    case 'prevyear':{const sh=d=>(+d.slice(0,4)-1)+d.slice(4);return {from:sh(other.from),to:sh(other.to).replace('-02-29','-02-28')};}
    default:return {from:sel.from||addDays(t,-89),to:sel.to||t};
  }
}
function periods(){const a=resolvePeriod(S.P.A);const b=resolvePeriod(S.P.B,a);return {a,b};}
/* uscite caricate da file non ancora collegate a Strava (una volta collegate conta solo l'uscita Strava) */
const ufActs=()=>window.__ck&&S.U?.files?[...S.U.files.keys()].map(fileItem).filter(Boolean):[];
/* tutte le uscite dell'app, ognuna una volta sola: Strava, file caricati, intervals.icu senza Strava, orologio. Un'uscita è un'uscita */
function allRides(){
  if(!S.A.map) return [];
  const wx=window.__ck&&S.H?.works?.size&&typeof watchExtra==='function'?watchExtra():{out:[],hide:new Set()};
  const ko=window.__ck&&S.K?.doc&&typeof karooIdx==='function'?karooIdx().only.map(k=>karooItem(k[0])).filter(Boolean):[];
  return [...S.A.map.values()].filter(it=>!wx.hide.has(it[0])).concat(wx.out,ko,ufActs());
}
function rideMap(){const m=new Map();for(const it of allRides())m.set(it[0],it);return m;}
function pwActs(per){
  if(!S.A.map) return [];
  const lo=per.from,hi=addDays(per.to,1);
  return allRides().filter(it=>CYC.has(it[2])&&(S.P.virt||it[2]!=='VirtualRide')&&it[1]>=lo&&it[1]<hi);
}
function aggregate(per){
  const list=pwActs(per),vals=DUR.map(()=>null),ids=DUR.map(()=>null);let withP=0,miss=0;
  for(const it of list){
    const cv=S.P.map?.get(it[0]);
    if(cv===undefined){miss++;continue;}
    if(!cv||xcl(it[0],'p','r')) continue;
    withP++;
    cv.forEach((v,i)=>{if(v!=null&&(vals[i]==null||v>vals[i])){vals[i]=v;ids[i]=it;}});
  }
  return {vals,ids,n:list.length,withP,miss};
}
async function ensureCurves(){
  if(!S.P.map||!S.A.map||S.P.job||!S.mcp) return;
  if(S.pauseUntil&&Date.now()<S.pauseUntil) return;
  if(S.P.perf){
    const ptodo=[...S.A.map.values()].filter(it=>CYC.has(it[2])&&it[1]>=REC_FROM&&!S.P.perf.has(it[0])).sort((x,y)=>x[1]<y[1]?1:-1);
    if(ptodo.length){const ok=await runPerf(ptodo);if(!ok)return;}
  }
  kfReset();
  const seen=new Set(),todo=[];
  /* mai le uscite eliminate: actPurge le toglie da S.P.map a ogni render e il lavoro ripartirebbe all'infinito */
  const add=list=>{const t=list.filter(it=>!seen.has(it[0])&&!S.XD.items[it[0]]&&S.P.map.get(it[0])===undefined).sort((x,y)=>x[1]<y[1]?1:-1);t.forEach(it=>{seen.add(it[0]);todo.push(it);});};
  if(route()==='potenza'){const {a,b}=periods();add([...pwActs(a),...pwActs(b)]);}
  add(allRides().filter(it=>!S.A.map.has(it[0])&&CYC.has(it[2])&&!S.P.skip?.has(it[0])));
  add([...S.A.map.values()].filter(it=>CYC.has(it[2])&&it[1]>=REC_FROM));
  add([...S.A.map.values()].filter(it=>CYC.has(it[2])));  /* poi tutto lo storico, dal più recente: così ogni periodo è già pronto */
  if(!todo.length){await runSB();return;}
  const job=S.P.job={done:0,total:todo.length};S.P.err=null;render();
  let i=0,stop=null,since=0,chain=Promise.resolve();
  async function worker(){
    while(!stop&&i<todo.length){
      const it=todo[i++];let cv;
      if(String(it[0]).startsWith('u_')){try{const s=await blobGet('u:'+it[0]);cv=curveFrom(s?.watts,s?.time);}catch(e){cv=0;}}
      else if(/^[wk]_/.test(String(it[0]))){/* stessa fonte della pagina dell'uscita (file FIT di intervals.icu, orologio) */
        try{const s=await recStreams(String(it[0]));cv=curveFrom(s?.watts,s?.time);}catch(e){(S.P.skip=S.P.skip||new Set()).add(it[0]);job.done++;continue;}}
      else if(kfLinked(it[0])){/* su Strava ma con il file del Karoo: record dal file del Karoo */
        try{const s=await recStreams(String(it[0]));cv=curveFrom(s?.watts,s?.time);
          if(S.P.sb&&S.P.sb.get(it[0])===undefined&&it[3]>0){S.P.sb.set(it[0],sbFrom(s?.time,s?.distance,s?.velocity_smooth));S.P.kf.s.add(String(it[0]));}}
        catch(e){if(isRate(e)||needsOk(e)||e?.code==='offline'){stop=e;break;}cv=0;}
        S.P.kf.p.add(String(it[0]));}
      else try{const sbw=S.P.sb&&S.P.sb.get(it[0])===undefined&&it[3]>0,r=await strava('get_activity_streams',{activity_id:it[0],streams:sbw?['watts','time','distance','velocity_smooth']:['watts','time']});cv=curveFrom(r?.watts,r?.time);if(sbw)S.P.sb.set(it[0],sbFrom(r?.time,r?.distance,r?.velocity_smooth));}
      catch(e){if(e?.code==='tool_error'&&!isRate(e))cv=0;else{stop=e;break;}}
      {const pq=pmcGet(it[0]);if(cv&&pq)cv=cv.map(v=>v==null?v:Math.round(v*(1+pq/100)));}S.P.map.set(it[0],cv);job.done++;since++;render();
      if(since>=20){since=0;chain=chain.then(savePC).then(()=>S.P.sb&&saveSB()).then(kfSave).catch(()=>{});}
    }
  }
  await Promise.all([worker(),worker()]);
  await chain;try{await savePC();if(S.P.sb)await saveSB();await kfSave();}catch(e){}
  S.P.job=null;if(stop)S.P.err=stop;render();
  if(!stop) ensureCurves();
}
function yearBests(){
  const key=S.P.map?.size+'|'+(S.A.map?.size||0)+'|'+(S.P.job?.done||0)+'|'+S.XC.ver;
  if(S.P.ybKey===key) return S.P.yb;
  const yb={},rm=rideMap();
  if(S.P.map) for(const [id,cv] of S.P.map){
    if(!cv||xcl(id,'p','r')) continue;const a=rm.get(id);if(!a||a[1]<REC_FROM) continue;
    const arr=yb[a[1].slice(0,4)]=yb[a[1].slice(0,4)]||DUR.map(()=>0);
    cv.forEach((v,i)=>{if(v!=null&&v>arr[i])arr[i]=v;});
  }
  S.P.yb=yb;S.P.ybKey=key;return yb;
}
function recordsOf(it){
  const cv=S.P.map?.get(it[0]);if(!cv||xcl(it[0],'p','r')) return [];
  const yb=yearBests()[it[1].slice(0,4)];if(!yb) return [];
  return DUR.map((d,i)=>i).filter(i=>cv[i]!=null&&cv[i]>0&&cv[i]===yb[i]);
}
/* quale bici: Strava lo dice solo cercando le uscite bici per bici */
async function syncGear(){
  if(S.G.job||!S.db||!S.mcp||!S.bikes.length) return;
  S.G.job={n:0};S.G.err=null;render();
  try{
    if(!S.G.map){const d=await S.db.doc('gearmap/all').get();const v=d.exists?d.data():null;S.G.map=new Map(Object.entries(v?.items||{}));S.G.meta=v?{complete:v.complete,syncedAt:v.syncedAt,all:v.all}:null;render();}
    /* la prima volta tutto lo storico (i passaggi di segmenti e discese vanno indietro di anni), poi solo gli ultimi giorni */
    const from=(S.G.meta?.all&&S.G.meta.syncedAt?addDays(S.G.meta.syncedAt.slice(0,10),-30):'2000-01-01')+'T00:00:00';
    for(const b of S.bikes){
      let offset=0;
      while(true){
        const r=await strava('search_activities',{bike_id:b.id,start_date_min:from,first:100,offset,sort_field:'START_DATE',sort_descending:false});
        const acts=r?.activities||[];
        for(const a of acts) S.G.map.set(String(a.id),b.id);
        S.G.job.n+=acts.length;render();
        if(!r?.has_next_page||!acts.length) break;
        offset=r.next_offset??offset+acts.length;
      }
    }
    const meta={complete:true,all:true,syncedAt:new Date().toISOString()};
    await S.db.doc('gearmap/all').set({...meta,items:Object.fromEntries(S.G.map)});
    S.G.meta=meta;
  }catch(e){S.G.err=e;}
  S.G.job=null;render();
}
