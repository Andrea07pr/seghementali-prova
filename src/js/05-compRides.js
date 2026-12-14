function compRides(c){
  const lo=c.installedAt+'T00:00:00',hi=c.retiredAt?c.retiredAt+'T00:00:00':null;
  const rides=(ridesOf(c.bikeId)||[]).filter(it=>it[1]>=lo&&(!hi||it[1]<hi)&&mountedOn(c,it[0])).sort((a,b)=>a[1]<b[1]?1:-1);
  const st=stats(c),cph=costPerH(c,st);
  const facts=[['Bici',bikeName(c.bikeId)],['Tipo',TYPE_LABEL[c.type]||'Altro'],['Posizione',c.pos],['Montaggio',isStd(c)?'Standard':'Alternativo'],
    ['Categoria',isTyre(c)?tyreCat(c):''],['Marca',c.brand],['Modello',c.model],['Larghezza',c.width?c.width+(c.width<10?'"':' mm'):''],
    ['In uso',`${itDate(c.installedAt)} → ${c.retiredAt?itDate(c.retiredAt):'oggi'}`],['Costo',Number(c.cost)>0?eur(Number(c.cost))+(cph!=null?' · '+eurH(cph):''):''],
    ['Soglia',[c.thrKm?nf0.format(c.thrKm)+' km':'',c.thrH?nf0.format(c.thrH)+' h':''].filter(Boolean).join(' o ')],
    ['Collegato a',(c.links||[]).map(id=>S.comps.find(x=>x.id===id)?.name).filter(Boolean).join(', ')]].filter(([,v])=>v);
  const head=`<div class="cinfo"><div class="cfacts">${facts.map(([k,v])=>`<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
    ${c.notes?`<div class="cnotes"><span>Info generali</span>${esc(c.notes).replace(/\n/g,'<br>')}</div>`:''}
    <div class="cbtns"><button class="btn primary" data-act="edit" data-id="${esc(c.id)}">✎ Modifica dati</button>${c.retiredAt?'':`<button class="btn" data-act="replace" data-id="${esc(c.id)}">Sostituisci</button><button class="btn" data-act="retire" data-id="${esc(c.id)}">In pensione</button>`}</div></div>`;
  if(!rides.length) return `<div class="cdet">${head}<p class="small">Nessuna uscita conteggiata.</p></div>`;
  const max=60;
  return `<div class="cdet">${head}${isTyre(c)?streakLine(c).replace('class="bm"','class="bm" style="margin-bottom:8px;font-size:13.5px"'):''}<div class="small" style="margin-bottom:6px">Uscite in cui era montato${rides.length>max?` (ultime ${max} di ${rides.length})`:''}</div>${rides.slice(0,max).map(r=>{const a=S.A.map?.get(r[0]);const pu=S.PU?.get(r[0]);
    return `<div class="cdr"><span class="mono">${itDate(r[1].slice(0,10))}</span><a class="alink" href="https://www.strava.com/activities/${esc(r[0])}" target="_blank" rel="noopener">${esc(a?.[6]||'Uscita')}</a><span class="mono">${fmtKm(r[2]/1000)} km</span><span class="mono">${fmtH(r[3])}</span>${pu?.length&&isTyre(c)&&(!sideOf(c)||pu.includes(sideOf(c)))?'<span>🩹 foratura</span>':'<span></span>'}</div>`;}).join('')}</div>`;
}
function viewComps(){
  [...new Set(S.comps.map(c=>c.bikeId))].forEach(id=>{if(!S.rides[id]&&!S.cacheLoading[id]&&S.db) loadCache(id).then(()=>{const r=document.getElementById('compres');if(r)r.innerHTML=compResults();}).catch(()=>{});});
  const st=S.cstate||'tutti';
  const top=costLine()+compPeriodBar();
  return top+`<div class="ctl"><input class="search" type="search" id="csearch" data-inp="csearch" value="${esc(S.cq||'')}" placeholder="Cerca: nome, marca, modello, misura, tipo, bici… (es. Pirelli 28)" aria-label="Cerca componenti">
    <div class="seg">${[['tutti','Tutti'],['uso','In uso'],['arch','Archivio']].map(([k,l])=>`<button class="${st===k?'on':''}" data-act="cstate" data-v="${k}">${l}</button>`).join('')}</div></div>
    <div class="ctl cfilt">${(()=>{const bikes=[...new Set(S.comps.map(c=>c.bikeId))].sort((a,b)=>bikeName(a).localeCompare(bikeName(b)));const types=[...new Set(S.comps.map(c=>c.type))];
      return `<select class="sel" data-chg="cfbike"><option value="">Tutte le bici</option>${bikes.map(b=>`<option value="${esc(b)}" ${S.cfBike===b?'selected':''}>${esc(bikeName(b))}</option>`).join('')}</select>
      <select class="sel" data-chg="cftype"><option value="">Tutti i tipi</option>${types.map(t=>`<option value="${esc(t)}" ${S.cfType===t?'selected':''}>${esc(TYPE_LABEL[t]||'Altro')}</option>`).join('')}</select>
      <select class="sel" data-chg="cfsort">${[['','Ordine normale'],['km','Più km'],['h','Più ore'],['up','Più dislivello']].map(([k,l])=>`<option value="${k}" ${(S.cfSort||'')===k?'selected':''}>${l}</option>`).join('')}</select>
      ${S.cper?`<label class="toggle" style="margin:0"><input type="checkbox" data-chg="cfused" ${S.cfUsed!==false?'checked':''}> solo quelli usati nel periodo</label>`:''}
      <span style="flex:1"></span><button class="btn ghost" data-act="cball" data-v="1">Riduci tutte</button><button class="btn ghost" data-act="cball" data-v="0">Espandi tutte</button>`;})()}</div>
    <div id="compres">${compResults()}</div>`;
}

/* ---------- costi in una riga (si apre per il dettaglio) ---------- */
function costLine(){
  const ids=[...new Set(S.comps.map(c=>c.bikeId))],withCost=S.comps.filter(c=>Number(c.cost)>0);
  if(!withCost.length) return '<div class="costline2 small">💶 Nessun costo inserito: apri un componente, “Modifica”, e scrivi quanto l’hai pagato.</div>';
  const rows=ids.map(id=>({id,name:bikeName(id),...bikeCost(id)})).filter(r=>r.tot>0).sort((a,b)=>b.tot-a.tot);
  const tot=rows.reduce((a,r)=>a+r.tot,0),hrs=rows.reduce((a,r)=>a+(r.h||0),0),ready=rows.every(r=>r.h!=null);
  let h=`<div class="panel costpanel"><button class="costhead" data-act="costtog"><b>💶 Spesa componenti ${eur(tot)}</b><span>${ready&&hrs?eurH(tot/hrs)+' in media':'…'}</span>${rows.slice(0,4).map(r=>`<span class="cbk">${esc(r.name)} <b>${eur(r.tot)}</b></span>`).join('')}<span class="hgo">${S.costOpen?'▴':'▾'}</span></button>`;
  if(S.costOpen) h+=`<div style="margin-top:12px">${viewCosts()}</div>`;
  return h+'</div>';
}
/* ---------- periodo dell'usura ---------- */
function compPeriodBar(){
  const v=S.cpv||'sempre';
  if(v!=='sempre'&&v!=='libero'){if(!S.cpa)S.cpa=today();S.cper=period(v,S.cpa);}
  else if(v==='sempre') S.cper=null;
  else {const lo=S.cpl||addDays(today(),-30),hi=S.cph||today();S.cper={lo,hi:addDays(hi,1)};}
  const views=[['settimana','Settimana'],['mese','Mese'],['anno','Anno'],['sempre','Sempre'],['libero','Dal… al…']];
  return `<div class="ctl cper"><div class="seg">${views.map(([k,l])=>`<button class="${v===k?'on':''}" data-act="cpview" data-v="${k}">${l}</button>`).join('')}</div>
    ${v==='libero'?`<div class="nav"><button class="btn arrow" data-act="cpprev" aria-label="Indietro">‹</button><strong>${cpTitle('cp',cpLabel(S.cper.lo,S.cper.hi))}</strong><button class="btn arrow" data-act="cpnext" aria-label="Avanti" ${S.cper.hi>today()?'disabled':''}>›</button></div><div class="nav"><input type="date" class="sel" data-chg="cplo" value="${S.cper.lo}"> → <input type="date" class="sel" data-chg="cphi" value="${addDays(S.cper.hi,-1)}"></div>`
      :v==='sempre'?`<div class="nav"><strong>${cpTitle('cp','Da quando sono montati')}</strong></div>`
      :`<div class="nav"><button class="btn arrow" data-act="cpprev" aria-label="Indietro">‹</button><strong>${cpTitle('cp',plabel(v,S.cpa))}</strong><button class="btn arrow" data-act="cpnext" aria-label="Avanti" ${S.cper.hi>today()?'disabled':''}>›</button><button class="btn" data-act="cptoday">Oggi</button></div>`}</div>
    ${S.cper?`<p class="small" style="margin:-6px 0 10px">Km, ore e dislivello contano solo le uscite di questo periodo in cui il componente era montato.</p>`:''}`;
}
/* ---------- costi ---------- */
function viewCosts(){
  const ids=[...new Set(S.comps.map(c=>c.bikeId))];
  ids.forEach(id=>{if(!S.rides[id]&&!S.cacheLoading[id]&&S.db) loadCache(id).then(render).catch(()=>{});});
  const withCost=S.comps.filter(c=>Number(c.cost)>0);
  if(!withCost.length) return `<div class="empty"><h3>Nessun costo inserito</h3><p>Apri un componente con “Modifica” e scrivi quanto l’hai pagato: qui vedrai la spesa e il costo all’ora di ogni bici.</p></div>`;
  const rows=ids.map(id=>({id,name:bikeName(id),...bikeCost(id)})).filter(r=>r.tot>0).sort((a,b)=>b.tot-a.tot);
  const tot=rows.reduce((a,r)=>a+r.tot,0), hrs=rows.reduce((a,r)=>a+(r.h||0),0), allReady=rows.every(r=>r.h!=null);
  const maxTot=Math.max(...rows.map(r=>r.tot));
  let h=`<div class="tiles">
    <div class="tile"><div class="lbl">Spesa totale componenti</div><div class="val">${eur(tot)}</div><span class="dl">${withCost.length} componenti con prezzo</span></div>
    <div class="tile"><div class="lbl">In uso / in archivio</div><div class="val" style="font-size:19px">${eur(rows.reduce((a,r)=>a+r.act,0))} <small>/</small> ${eur(rows.reduce((a,r)=>a+r.arch,0))}</div><span class="dl">quanto è montato e quanto è già consumato</span></div>
    <div class="tile"><div class="lbl">Ore pedalate</div><div class="val">${allReady?nf0.format(hrs):'…'}<small>h</small></div><span class="dl">sulle bici, dal primo componente registrato</span></div>
    <div class="tile"><div class="lbl">Costo medio</div><div class="val" style="font-size:20px">${allReady&&hrs?eurH(tot/hrs):'…'}</div><span class="dl">tutte le bici insieme</span></div></div>`;
  h+=`<div class="panel"><h3>Per bici</h3><table class="t"><tr><th>Bici</th><th style="width:34%"></th><th>Spesa</th><th>Ore</th><th>€/h</th></tr>${rows.map(r=>`<tr class="click" data-act="goBike" data-id="${esc(r.id)}"><td>${esc(r.name)}</td><td><div class="hbar"><i style="width:${(r.tot/maxTot*100).toFixed(1)}%"></i></div></td><td>${eur(r.tot)}</td><td>${r.h!=null?nf0.format(r.h)+' h':'…'}</td><td>${r.perH?eurH(r.perH):'—'}</td></tr>`).join('')}
    <tr class="totrow"><td>Totale</td><td></td><td>${eur(tot)}</td><td>${allReady?nf0.format(hrs)+' h':'…'}</td><td>${allReady&&hrs?eurH(tot/hrs):'…'}</td></tr></table>
    <p class="small" style="margin-top:8px">€/h della bici = tutto quello che hai speso in componenti (anche quelli in archivio) diviso le ore pedalate su quella bici da quando hai registrato il primo componente.</p></div>`;
  const types={};
  for(const c of withCost){const st=stats(c);const k=TYPE_LABEL[c.type]||'Altro';const t=types[k]=types[k]||{cost:0,h:0,n:0,ready:true};t.cost+=Number(c.cost);t.h+=st.s/3600;t.n++;if(!st.ready)t.ready=false;}
  h+=`<div class="panel" style="margin-top:12px"><h3>Per tipo di componente</h3><table class="t"><tr><th>Tipo</th><th>Pezzi</th><th>Spesa</th><th>Ore di uso</th><th>€/h</th></tr>${Object.entries(types).sort((a,b)=>b[1].cost-a[1].cost).map(([k,t])=>`<tr><td>${esc(k)}</td><td>${t.n}</td><td>${eur(t.cost)}</td><td>${t.ready?nf0.format(t.h)+' h':'…'}</td><td>${t.ready&&t.h>0?eurH(t.cost/t.h):'—'}</td></tr>`).join('')}</table>
    <p class="small" style="margin-top:8px">Qui ogni pezzo conta solo per le ore in cui è stato montato.</p></div>`;
  return h;
}

/* ---------- statistiche: cache di tutte le attività ---------- */
async function loadActs(){
  if(S.A.map||!S.db) return;
  if(S.A.loading) return S.A.loading;
  S.A.loading=(async()=>{
    const [snap,meta]=await Promise.all([S.db.collection('acts').get(),S.db.doc('sync/_all').get()]);
    const map=new Map();
    snap.docs.forEach(d=>{const items=d.data().items||[];S.A.docs[d.id]=JSON.stringify(items);items.forEach(it=>map.set(String(it[0]),it));});
    S.A.map=map;rnApply();spApply();S.A.meta=meta.exists?meta.data():null;S.A.fkey=null;
  })();
  try{await S.A.loading;}finally{S.A.loading=null;}
  setTimeout(dupAuto,0);
}
async function saveActs(map){
  const by={};
  for(const it of map.values()){const y=(it[1]||'0000').slice(0,4);(by[y]=by[y]||[]).push(it);}
  for(const y of Object.keys(by)){
    const items=by[y].sort((a,b)=>a[1]<b[1]?-1:1),key='y_'+y,js=JSON.stringify(items);
    if(S.A.docs[key]!==js){await S.db.doc('acts/'+key).set({year:y,items});S.A.docs[key]=js;}
  }
  setTimeout(dupAuto,0);
}
/* forature lette dalla descrizione Strava: solo uscite dal 19/11/2026 in poi */
const AUTO_PUNCT_FROM='2026-11-19T00:00:00';
function punctFromText(txt){
  const t=' '+String(txt||'').toLowerCase().replace(/[’']/g,' ')+' ';
  if(!/(forat|bucat|foratur|bucatur|pizzicat|squarciat|stracciat)/.test(t)) return null;
  if(/(non\s+(ho\s+)?(forat|bucat)|nessuna\s+foratur|zero\s+foratur|senza\s+forar|senza\s+bucar)/.test(t)) return null;
  const sides=[];
  if(/(anterior|davanti|\bant\b)/.test(t)) sides.push('ant');
  if(/(posterior|dietro|\bpost\b)/.test(t)) sides.push('post');
  return sides.length?sides:null;
}
async function savePunctAuto(found){
  const ids=Object.keys(found); if(!ids.length) return;
  const sn=await S.db.doc('punctauto/all').get();const seen={...(sn.exists?sn.data().seen||{}:{})};
  const items=Object.fromEntries(S.PU||[]);let changed=false;
  for(const id of ids){ if(seen[id]) continue; seen[id]=found[id]; if(!items[id]){items[id]=found[id];changed=true;} }
  if(changed) await S.db.doc('punct/all').set({items});
  await S.db.doc('punctauto/all').set({seen});
  if(changed) flash('Foratura letta dalla descrizione Strava e segnata.');
}
async function syncActs(){
  if(S.A.sync||!S.db||!S.mcp) return;
  S.A.sync={n:0};S.A.err=null;render();
  try{
    await loadActs();
    const meta=S.A.meta,map=S.A.map;
    let start=null,last=meta?.last||'';
    if(meta?.last&&meta.v===2) start=(meta.complete?addDays(meta.last.slice(0,10),-7):meta.last.slice(0,10))+'T00:00:00';
    if(meta&&meta.v!==2) last='';
    let cursor=null,pages=0;
    while(true){
      const input={first:100,ordering:'StartDateLocalAsc'};
      if(start) input.range_start=start; if(cursor) input.after=cursor;
      const r=await strava('list_activities',input);
      const acts=r?.activities||[];
      for(const a of acts){
        const s=a.summary||{};const st=a.start_local||'';
        if(st>=AUTO_PUNCT_FROM&&CYC.has(a.sport_type)&&a.sport_type!=='VirtualRide'){const pu=punctFromText(a.description);if(pu)(S.A.autoPu=S.A.autoPu||{})[String(a.id)]=pu;}
        map.set(String(a.id),[String(a.id),st,spName(a.id)||a.sport_type||'',Number(s.distance)||0,Number(s.moving_time)||0,Number(s.elevation_gain)||0,rnName(a.id)||String(a.name||'').slice(0,60),s.avg_speed!=null?Math.round(Number(s.avg_speed)*1000)/1000:null,String(a.location_summary||'').slice(0,60),Number(a.pr_count)||0]);
        if(st>last) last=st;
      }
      S.A.sync.n+=acts.length;pages++;S.A.fkey=null;render();
      if(!r?.has_next_page||!acts.length||!r.end_cursor) break;
      cursor=r.end_cursor;
      if(pages%5===0){await saveActs(map);const m={v:2,last,complete:false,syncedAt:new Date().toISOString()};await S.db.doc('sync/_all').set(m);S.A.meta=m;}
    }
    await saveActs(map);
    const m={v:2,last:last||today()+'T00:00:00',complete:true,syncedAt:new Date().toISOString()};
    await S.db.doc('sync/_all').set(m);S.A.meta=m;
    if(S.A.autoPu){const f=S.A.autoPu;S.A.autoPu=null;try{await savePunctAuto(f);}catch(e){}}
  }catch(e){S.A.err=e;}
  S.A.sync=null;S.A.fkey=null;render();
}
function startHealth(){if(!window.__ck||S.H.started||!S.ready||!S.db)return;S.H.started=true;loadActs().catch(()=>{}).then(()=>{processHealth();syncKaroo();});}
function onRoute(){
  render();startHealth();
  if(!S.A.started&&S.ready&&S.db&&S.mcp){S.A.started=true;loadActs().then(()=>{render();if(route()==='statistiche'||route()==='potenza'||route()==='uscita')ensureCurves();return syncActs();}).then(()=>{if(route()==='statistiche'||route()==='potenza'||route()==='uscita')ensureCurves();}).catch(()=>{S.A.err={code:'db'};render();});}
  maybeGear();
  const r=route();
  if((r==='statistiche'||r==='potenza'||r==='uscita')&&!S.A.started&&S.ready&&S.db){
    S.A.started=true;
    loadActs().then(()=>{render();ensureCurves();return syncActs();}).then(()=>{ensureCurves();}).catch(()=>{S.A.err={code:'db'};render();});
  }
  if((r==='statistiche'||r==='potenza'||r==='uscita')&&S.ready&&S.db&&!S.P.started){S.P.started=true;Promise.all([loadPC(),loadPerf(),loadSB().catch(()=>{})]).then(()=>{render();ensureCurves();}).catch(()=>{S.P.err={code:'db'};render();});}
  if(r==='potenza'&&S.ready&&S.db){
    if(!S.P.started){S.P.started=true;loadPC().then(()=>{render();ensureCurves();}).catch(()=>{S.P.err={code:'db'};render();});}
    if(S.P.weight===undefined&&S.mcp){S.P.weight=null;strava('get_athlete_profile',{}).then(p=>{const w=Number(p?.weight);S.P.weight=w>20?w:null;render();}).catch(()=>{});}
    if(S.A.map) ensureCurves();
  }
}

