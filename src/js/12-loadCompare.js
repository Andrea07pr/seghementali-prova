async function loadCompare(id){
  const w=S.H.works.get(id);if(!w?.match||S.D.cmpBusy) return;S.D.cmpBusy=true;render();
  try{const ST=['time','location','altitude','heart_rate','watts','cadence','velocity_smooth','distance','temp'];
    const s=await strava('get_activity_streams',{activity_id:w.match,streams:ST});let perf=null;try{perf=await strava('get_activity_performance',{activity_id:w.match});}catch(e){}
    S.D.cmp={id,s:s||{},perf};}catch(e){S.D.cmp={id,err:errMsg(e)};}
  S.D.cmpBusy=false;render();
}
/* ---------- doppioni Apple Watch / Strava: avviso ed elenco ---------- */
/* watch = tieni Apple (Strava nascosta nell'app) · both = tieni tutte e due · strava = elimina la copia del Watch (e non reimportarla) */
async function dupApply(id,v){
  const w=S.H.works.get(id);if(!w)return;
  if(v==='strava'){(S.H.wlast=S.H.wlast||{})[id]=w;S.H.works.delete(id);S.H.ver++;S.A.fkey=null;render();
    const cur=(await S.db.doc('health/wdel').get()).data()||{};await S.db.doc('health/wdel').set({ids:{...(cur.ids||{}),[id]:new Date().toISOString().slice(0,10)}});
    await S.db.doc('hwork/'+id).delete();return;}
  S.H.works.set(id,{...w,dup:v});S.A.fkey=null;render();await S.db.doc('hwork/'+id).set({...w,dup:v});
}
S.DUP={open:false,all:false,sel:new Set()};
function dupPairs(){const out=[];if(!S.H?.works||!S.A.map)return out;for(const w of S.H.works.values()){if(!w.match)continue;const m=S.A.map.get(w.match);if(!m)continue;if(w.dup==="strava"&&isKarooAct(w.match)&&!S.DUP.all)continue;out.push([w,m]);}return out.sort((a,b)=>a[0].start<b[0].start?1:-1);}
function dupPanel(){
  const P=dupPairs(),todo=P.filter(([w])=>!w.dup);const D=S.DUP;
  if(!P.length) return '';
  if(!D.open) return todo.length?`<button class="dupalert" data-act="dupopen">⚠️ ${todo.length} ${todo.length===1?'doppione da sistemare':'doppioni da sistemare'} <span>Apri ›</span></button>`:'';
  const list=D.all?P:todo;for(const id of [...D.sel])if(!list.some(([w])=>w.id===id))D.sel.delete(id);
  const lbl={watch:'⌚ Tieni Apple',strava:'Tieni Strava (elimina Apple)',both:'Tutte e due'};
  const side=(src,name,km,dur,elev)=>`<div class="dps"><span class="dpsrc">${src}</span><b>${esc(name)}</b><small>${nf2.format((km||0)/1000)} km · ${fmtClock(dur||0)} · ${nf0.format(elev||0)} m D+</small></div>`;
  let h=`<div class="panel duppanel"><div class="bar" style="margin:0 0 8px"><h3 style="margin:0">Doppioni Apple Watch / Strava</h3><span style="flex:1"></span>
    <label class="toggle" style="margin:0"><input type="checkbox" data-chg="dupall" ${D.all?'checked':''}> mostra anche quelle già decise</label><button class="btn ghost" data-act="dupclose">Chiudi ✕</button></div>`;
  if(!list.length) return h+'<p class="small">Nessun doppione da sistemare. 👍</p></div>';
  const allSel=list.every(([w])=>D.sel.has(w.id));
  h+=`<div class="dupbulk"><label><input type="checkbox" data-chg="dupselall" ${allSel?'checked':''}> Seleziona tutte (${list.length})</label>
    <span class="dupb">${D.sel.size?`<span class="small">${D.sel.size} selezionate:</span>`+['watch','strava','both'].map(v=>`<button class="btn" data-act="dupbulk" data-v="${v}">${lbl[v]}</button>`).join(''):'<span class="small">Seleziona le coppie per dare a tutte la stessa risposta.</span>'}</span></div>`;
  h+=list.map(([w,m])=>`<div class="duprow ${D.sel.has(w.id)?'sel':''}"><input type="checkbox" data-chg="dupsel" data-id="${esc(w.id)}" ${D.sel.has(w.id)?'checked':''} aria-label="Seleziona">
    <div class="dpmain"><div class="dpdate"><a class="alink" href="#uscita/${esc(w.id)}">${itDate(w.start.slice(0,10))} · ${esc(w.start.slice(11,16))}</a>${w.dup?` <span class="dpdone">scelto: ${lbl[w.dup]}</span>`:''}</div>
      <div class="dpsides">${side('⌚ Apple Watch',w.name,w.dist,w.dur,w.elev)}${side('Strava',m[6]||'Attività Strava',m[3],m[4],m[5])}</div></div>
    <span class="dupb">${['watch','strava','both'].map(v=>`<button class="btn ghost ${w.dup===v?'on':''}" data-act="wdup" data-id="${esc(w.id)}" data-v="${v}">${lbl[v]}</button>`).join('')}</span></div>`).join('');
  return h+'</div>';
}
function watchCompare(id){
  const w=S.H.works.get(id),C=S.D.cmp?.id===id?S.D.cmp:null,m=S.A.map?.get(w.match);
  let h=`<div class="panel"><div class="bar" style="margin:0 0 8px"><h3 style="margin:0">Confronto Apple Watch / Strava</h3><span style="flex:1"></span>${C?'':`<button class="btn" data-act="wcmp" data-id="${esc(id)}">${S.D.cmpBusy?'Scarico da Strava…':'🔍 Confronta'}</button>`}</div>`;
  if(!C) return h+'<p class="small">Confronta quali dati e quanti punti ha registrato Apple rispetto all’attività Strava doppia.</p></div>';
  if(C.err) return h+`<p class="ferr">${esc(C.err)}</p></div>`;
  const s=C.s,n=k=>Array.isArray(s[k])?s[k].filter(v=>v!=null).length:0,t=Array.isArray(s.time)?s.time:[];
  const iv=t.length>1?Math.round((t[t.length-1]-t[0])/(t.length-1)*10)/10:null;
  const row=(l,a,b)=>`<tr><td>${l}</td><td>${a}</td><td>${b}</td></tr>`,yes=(c,x)=>c?`✓ ${x||''}`:'✗ manca';
  h+=`<div class="tscroll"><table class="t"><tr><th>Dato</th><th>⌚ Apple</th><th>Strava</th></tr>
    ${row('Durata',fmtClock(w.dur)+' attiva'+(w.elapsed?` · ${fmtClock(w.elapsed)} totale`:''),m?fmtClock(m[4])+' in movimento':'—')}
    ${row('Distanza',w.dist!=null?nf2.format(w.dist/1000)+' km':'—',m?nf2.format(m[3]/1000)+' km':'—')}
    ${row('Dislivello',w.elev!=null?nf0.format(w.elev)+' m':'—',m?nf0.format(m[5])+' m':'—')}
    ${row('Battiti medi / max',w.hrAvg?`${nf0.format(w.hrAvg)} / ${nf0.format(w.hrMax||0)}`:'—',C.perf?.average_heartrate?`${nf0.format(C.perf.average_heartrate)} / ${nf0.format(C.perf.max_heartrate||0)}`:'—')}
    ${row('Punti GPS',yes(w.raw?.route,w.raw?.route?`${nf0.format(w.raw.route)} punti, ogni ${nf1.format(w.raw.routeSec)} s`:''),yes(n('location'),n('location')?`${nf0.format(n('location'))} punti, ogni ${nf1.format(iv)} s`:''))}
    ${row('Quota',yes(w.s?.altitude?.some?.(v=>v!=null)),yes(n('altitude')))}
    ${row('Battito cardiaco',yes(w.raw?.hr,w.raw?.hr?`${nf0.format(w.raw.hr)} valori, ogni ${nf0.format(w.raw.hrSec)} s`:''),yes(n('heart_rate'),n('heart_rate')?`${nf0.format(n('heart_rate'))} valori`:''))}
    ${row('Velocità',yes(w.s?.velocity_smooth?.some?.(v=>v!=null)),yes(n('velocity_smooth')))}
    ${row('Potenza',w.s?.watts?'✓':'✗ manca',yes(n('watts')))}
    ${row('Cadenza',w.s?.cadence?'✓':'✗ manca',yes(n('cadence')))}
    ${row('Temperatura',w.s?.temp?'✓':'✗ manca',yes(n('temp')))}
    ${row('Calorie',w.kcal?nf0.format(w.kcal)+' kcal':'—',C.perf?.calories?nf0.format(C.perf.calories)+' kcal':'—')}</table></div>
    <p class="small">I battiti di Apple arrivano già raggruppati (un valore ogni intervallo indicato), mentre Strava li ha punto per punto.</p></div>`;
  return h;
}
function findDup(w){
  if(!S.A.map) return null;const t=Date.parse(w.start),e=t+(w.dur||0)*1000;let best=null,bd=Infinity;
  for(const it of S.A.map.values()){const a=Date.parse(it[1]),b=a+(it[4]||0)*1000;const ov=Math.min(e,b)-Math.max(t,a);const dd=Math.abs(a-t);if((ov>0&&ov>0.3*Math.min(e-t,b-a||1))||dd<10*60000){if(dd<bd){bd=dd;best=it;}}}
  return best;
}
function isKarooAct(id){return !!S.K?.byStrava?.has?.(String(id));}
function watchItem(id){const w=S.H.works.get(id);if(!w)return null;return [w.id,w.start,spName(w.id)||w.sport,w.dist||0,w.dur||0,w.elev||0,'⌚ '+(rnName(w.id)||w.name),w.dist&&w.dur?w.dist/w.dur:null,''];}
function watchExtra(){const out=[],hide=new Set();for(const w of S.H.works.values()){if(w.dup==='strava')continue;if(w.dup!=='both'&&w.dup!=='watch'&&typeof karooOverlap==='function'&&karooOverlap(w.start,w.dur))continue;if(w.dup==='watch'&&w.match)hide.add(w.match);out.push(watchItem(w.id));}return {out,hide};}
function watchLine(it){
  const w=S.H.works.get(it[0]);if(!w) return '';
  const m=w.match&&S.A.map?.get(w.match);
  let h=`<div class="dl2"><span>⌚ Apple Watch${w.test?' · prova di confronto':''}</span>${w.hrAvg?`<span>♥ ${nf0.format(w.hrAvg)} bpm</span>`:''}${w.kcal?`<span>🔥 ${nf0.format(w.kcal)} kcal</span>`:''}</div>`;
  if(m&&w.dup){}
  else if(m) h+=`<div class="dupbox">⚠ Doppione di <b>${esc(m[6]||'attività Strava')}</b> (${esc(m[1].slice(11,16))}). Cosa vuoi fare?
    <span class="dupb"><button class="btn ghost" data-act="wdup" data-id="${esc(w.id)}" data-v="watch">Tieni Apple, nascondi Strava</button><button class="btn ghost" data-act="wdup" data-id="${esc(w.id)}" data-v="strava">Tieni Strava, elimina Apple</button><button class="btn ghost" data-act="wdup" data-id="${esc(w.id)}" data-v="both">Tienile tutte e due</button></span></div>`;
  return h;
}
/* ---------- lettura ---------- */
function hAll(){
  const key=S.H.ver;if(S.H.allKey===key) return S.H.all;
  const all={};for(const d of Object.values(S.H.docs))Object.assign(all,d.items||{});
  for(const [day,v] of Object.entries(S.H.manual.weight||{}))(all[day]=all[day]||{}).weight_manual=v;
  S.H.all=all;S.H.allKey=key;return all;
}
const hGet=(day,k)=>{const d=hAll()[day];if(!d)return null;if(k==='weight_body_mass'&&d.weight_manual!=null)return d.weight_manual;if(k==='heart_rate_min'){const m=d.heart_rate?.min;return typeof m==='number'&&isFinite(m)&&m>0?m:null;}/* FC minima del giorno: dal minimo del battito */return d[k]??null;};
function hSeries(k,to,n){const out=[];for(let i=n-1;i>=0;i--){const d=addDays(to,-i);let v=hGet(d,k);if(k==='sleep_analysis')v=v?.total??null;if(k==='heart_rate')v=v?.avg??null;out.push([d,v]);}return out;}
function hLatest(k,to,max=60){for(let i=0;i<max;i++){const d=addDays(to,-i);const v=hGet(d,k);if(v!=null)return [d,v];}return [null,null];}
function hAvg(k,to,n){const v=hSeries(k,addDays(to,-1),n).map(x=>x[1]).filter(x=>x!=null&&typeof x==='number');return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;}
const hasHealth=()=>Object.keys(S.H.docs).length>0||S.H.works.size>0;
const fmtSleep=h=>{if(h==null)return '—';const m=Math.round(h*60);return `${Math.floor(m/60)} h ${pad(m%60)}`;};
function hFmt(k,v){if(v==null)return '—';if(k==='sleep_bank')return sbFmt(v);if(k==='sleep_analysis')return fmtSleep(v.total);if(k==='heart_rate')return typeof v==='number'?nf0.format(v):v.avg!=null?nf0.format(v.avg):'—';
  if(['step_count','active_energy','basal_energy_burned','apple_exercise_time','apple_stand_hour','apple_stand_time','resting_heart_rate','heart_rate_variability','flights_climbed','time_in_daylight','body_battery','stress','recovery_time'].includes(k))return nf0.format(v);
  if(k==='apple_sleeping_wrist_temperature')return v.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
  return nf1.format(v);}
/* ---------- riquadro nella prima pagina ---------- */
/* ---------- prima pagina: schede spostabili, da togliere e aggiungere ---------- */
const HOMEC={salute:['Anelli salute (4 a scelta)',true],check:['Componenti da controllare'],recupero:['Recupero: HRV e FC a riposo'],peso:['Peso'],potenza:['Migliori potenze 30 giorni'],ultima:['Ultima attività'],eftp:['FTP stimato']};
const HOME_DEF=['salute'];
function homeLayout(){const L=S.home?.order;return Array.isArray(L)?L.filter(k=>HOMEC[k]||/^h:/.test(k)):HOME_DEF;}
const homeLbl=k=>HOMEC[k]?.[0]||('Salute · '+(HLBL[k.slice(2)]||k.slice(2)));
function homeCard(k){
  const td=today();
  if(k.startsWith('h:')){if(!window.__ck||!hasHealth())return '';const m=k.slice(2);return hcard(m,HLBL[m]||m,HCOL[m]||HC.blue,{lowGood:/resting|heart_rate$|body_fat|weight/.test(m)});}
  if(k==='salute') return healthStrip()||'<div class="hcard"><p class="small">Nessun dato di Apple Salute.</p></div>';
  if(k==='check'){const list=S.comps.filter(c=>!c.retiredAt).map(c=>[c,level(c,stats(c))]).filter(([,l])=>l.cls).sort((a,b)=>b[1].p-a[1].p);
    return `<div class="hcard"><div class="hct">🔧 Componenti da controllare</div>${list.length?list.slice(0,6).map(([c,l])=>`<div class="hcl"><span class="dot ${l.cls}"></span><span>${esc(c.name)} <small>${esc(bikeName(c.bikeId))}</small></span><b>${nf0.format(l.p*100)}%</b></div>`).join(''):'<p class="small">Tutto a posto 👍</p>'}<a class="small alink" href="#componenti" style="font-weight:500">Vai ai componenti ›</a></div>`;}
  if(k==='recupero'){if(!window.__ck||!hasHealth())return '';const [,hv]=hLatest('heart_rate_variability',td,3),[,rh]=hLatest('resting_heart_rate',td,3);
    return `<a class="hcard hlink" href="#salute/heart_rate_variability"><div class="hct">💚 Recupero</div><div class="hcl2"><div><b>${hv!=null?nf0.format(hv):'—'}</b><small>HRV ms · ${esc(vsAvg('heart_rate_variability',td,hv)||'')}</small></div><div><b>${rh!=null?nf0.format(rh):'—'}</b><small>FC riposo · ${esc(vsAvg('resting_heart_rate',td,rh)||'')}</small></div></div></a>`;}
  if(k==='peso'){const w=weightAt(td);let tr='';if(window.__ck&&hasHealth()){const [,old]=hLatest('weight_body_mass',addDays(td,-30),30);if(w&&old)tr=`${w-old>=0?'▲ +':'▼ '}${nf1.format(Math.abs(w-old))} kg in 30 giorni`;}
    return `<a class="hcard hlink" href="#salute/weight_body_mass"><div class="hct">⚖️ Peso</div><div class="hcv">${w?nf1.format(w):'—'}<small> kg</small></div><div class="hcs">${tr}</div></a>`;}
  if(k==='potenza'){if(!S.P.map){if(S.db&&!S.P.pcLoading){S.P.pcLoading=true;loadPC().then(render).catch(()=>{});}return '<div class="hcard"><div class="hct">⚡ Migliori potenze 30 giorni</div><p class="small">Carico…</p></div>';}
    const from=addDays(td,-30),mm=DUR.map(()=>0);for(const [id,cv] of S.P.map){if(!cv||xcl(id,'p','r'))continue;const a=S.A.map?.get(id);if(!a||a[1].slice(0,10)<from)continue;cv.forEach((v,i)=>{if(v>mm[i])mm[i]=v;});}
    const show=[[5,'5 s'],[60,'1 min'],[300,'5 min'],[1200,'20 min']];
    return `<a class="hcard hlink" href="#potenza"><div class="hct">⚡ Migliori potenze 30 giorni</div><div class="hcl2">${show.map(([d,l])=>{const v=mm[DUR.indexOf(d)];return `<div><b>${v?nf0.format(v):'—'}</b><small>W · ${l}</small></div>`;}).join('')}</div></a>`;}
  if(k==='ultima'){const l=typeof acts==='function'?acts():[];const it=l.length?l.reduce((a,b)=>a[1]>b[1]?a:b):null;if(!it)return '';
    return `<a class="hcard hlink" href="#uscita/${esc(it[0])}"><div class="hct">🏁 Ultima attività</div><div style="font-weight:700">${esc(it[6]||'Attività')}${typeof recCup==='function'?recCup(it):''}</div><div class="hcl2"><div><b>${fmtKm(it[3]/1000)}</b><small>km</small></div><div><b>${fmtClock(it[4])}</b><small>tempo</small></div><div><b>${nf0.format(it[5]||0)}</b><small>m D+</small></div></div><div class="hcs">${itDate(it[1].slice(0,10))} · ${esc(it[1].slice(11,16))}</div></a>`;}
  if(k==='eftp'){if(!S.P.map){if(S.db&&!S.P.pcLoading){S.P.pcLoading=true;loadPC().then(render).catch(()=>{});}return '';}let e=eFTP(42);if(!e?.ok)e=eFTP(90);
    return `<a class="hcard hlink" href="#analisi"><div class="hct">📈 FTP stimato</div><div class="hcv">${e?.ok?e.ftp:'—'}<small> W</small></div><div class="hcs">${e?.ok?'ultimi '+e.days+' giorni':'servono sforzi da 3–20 min'} · Profilo ${ftpAt(today())||'—'} W</div></a>`;}
  return '';
}
function homeCards(){
  const L=homeLayout(),ed=S.homeEdit;
  let h='';
  const wide=k=>k==='salute';
  h+='<div class="homegrid">'+L.map((k,i)=>{const c=homeCard(k);if(!c&&!ed)return '';
    return `<div class="homeitem ${wide(k)?'wide':''} ${ed?'editing':''}">${ed?`<div class="hetool"><span>${esc(homeLbl(k))}</span><button class="btn ghost" data-act="homemv" data-v="${i}" data-d="-1" ${i?'':'disabled'} aria-label="Su">↑</button><button class="btn ghost" data-act="homemv" data-v="${i}" data-d="1" ${i<L.length-1?'':'disabled'} aria-label="Giù">↓</button><button class="btn ghost danger" data-act="homerm" data-v="${esc(k)}" aria-label="Togli">✕</button></div>`:''}${c||'<p class="small">Nessun dato</p>'}</div>`;}).join('')+'</div>';
  if(ed){const miss=[...Object.keys(HOMEC),...(window.__ck&&hasHealth()?Object.keys(HLBL).filter(m=>hLatest(m,today(),3650)[0]!=null).map(m=>'h:'+m):[])].filter(k=>!L.includes(k));h+=`<div class="panel homeadd"><b>+ Aggiungi scheda</b> ${miss.length?miss.map(k=>`<button class="btn" data-act="homeadd" data-v="${k}">${esc(homeLbl(k))}</button>`).join(''):'<span class="small">Ci sono già tutte.</span>'}</div>`;}
  return h;
}
/* doppioni Apple Watch ↔ Strava: quando la stessa uscita c'è anche su Strava, la copia del Watch si elimina davvero
   (via dall'archivio e segnata in health/wdel così l'import non la rimette). Restano solo quelle dove hai scelto
   "Tieni Apple" o "Tienile tutte e due", e le prove di confronto. */
const isRideT=t=>/ride|bike|cycl/i.test(String(t||''));
function dupAutoList(){
  const out=[];if(!S.H?.works?.size||!S.A.map)return out;
  for(const w of S.H.works.values()){
    if(w.dup==='watch'||w.dup==='both'||w.test)continue;
    let m=w.upl!=null&&S.A.map.get(String(w.upl))?String(w.upl):null;
    if(!m){const it=findDup(w);if(it&&!(w.sport&&w.sport!=='Workout'&&isRideT(w.sport)!==isRideT(it[2])))m=String(it[0]);}
    if(m&&S.A.map.get(m))out.push(w.id);
  }
  return out;
}
let dupAutoBusy=false;
/* file caricato da qui su Strava: appena l'uscita compare nell'elenco Strava, il file passa a «dati dell'uscita» (resta il file originale, non la versione Strava) e la copia separata sparisce */
let fileAutoBusy=false;
async function fileAuto(){
  if(fileAutoBusy||!S.db||!S.A.map||!S.U?.files?.size)return;
  /* anche file caricati a mano su strava.com: stessa uscita su Strava = partenza entro 2 min, durata e distanza simili */
  const tS=x=>Date.parse(String(x||'').slice(0,19)+'Z'),used=new Set([...S.U.files.values()].map(f=>f.attach).filter(Boolean));
  const near=(a,b,tol)=>!(a>0&&b>0)||Math.abs(a-b)<=Math.max(tol,0.1*Math.max(a,b));
  for(const f of S.U.files.values()){if(f.attach||(f.upl!=null&&S.A.map.get(String(f.upl))))continue;/* upl senza uscita: quella caricata dall'app è stata cancellata su Strava */const t0=tS(f.start);if(!isFinite(t0))continue;
    const c=[...S.A.map.values()].filter(it=>!used.has(String(it[0]))&&Math.abs(tS(it[1])-t0)<=120000&&near(it[4],f.moving||f.dur,120)&&near(it[3],f.dist,500));
    if(c.length===1){f.upl=String(c[0][0]);used.add(f.upl);}}
  const todo=[...S.U.files.values()].filter(f=>!f.attach&&f.upl!=null&&S.A.map.get(String(f.upl)));if(!todo.length)return;
  fileAutoBusy=true;
  try{
    for(const f of todo){
      const sid=String(f.upl);
      await S.db.doc('ufile/'+f.id).set({...f,attach:sid});S.U.files.set(f.id,{...f,attach:sid});S.D.cache.delete(sid);
      const r=S.RN.items[f.id];if(r?.name&&!S.RN.items[sid]){const it=S.A.map.get(sid);const items={...S.RN.items};items[sid]={name:r.name,orig:it?it[6]:null,at:new Date().toISOString()};delete items[f.id];await S.db.doc('settings/actname').set({items});S.RN.items=items;rnApply();}
    }
    S.U.ver++;S.A.fkey=null;render();
    flash(todo.length===1?'Il file caricato su Strava ora è l’uscita su Strava (dati dal file originale).':`${todo.length} file caricati su Strava ora sono le uscite su Strava (dati dai file originali).`);
  }catch(e){console.error(e);}finally{fileAutoBusy=false;}
}
async function dupAuto(){
  fileAuto();
  if(dupAutoBusy||!S.db)return;const del=dupAutoList();if(!del.length)return;dupAutoBusy=true;
  try{
    const cur=(await S.db.doc('health/wdel').get()).data()||{},ids={...(cur.ids||{})},d=today();for(const id of del)ids[id]=d;
    await S.db.doc('health/wdel').set({...cur,ids});
    for(const id of del){S.H.works.delete(id);await S.db.doc('hwork/'+id).delete();}
    S.H.ver=(S.H.ver||0)+1;S.A.fkey=null;render();
    flash(del.length===1?'Eliminata 1 copia Apple Watch già presente su Strava.':`Eliminate ${del.length} copie Apple Watch già presenti su Strava.`);
  }catch(e){console.error(e);}finally{dupAutoBusy=false;}
}
