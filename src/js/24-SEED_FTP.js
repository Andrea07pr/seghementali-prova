/* ================= PROFILO: storico di FTP, zone cardio e peso ================= */
/* valori letti da Strava il 19/11/2026 (date dei cambi approssimate, ±2 settimane) + stima dopo il 13/09/2026 */
const SEED_FTP=[{d:'2024-06-01',v:171,src:'stima Strava'},{d:'2025-03-15',v:218,src:'Strava'},{d:'2025-07-15',v:234,src:'Strava'},{d:'2025-08-15',v:239,src:'Strava'},
  {d:'2025-12-15',v:242,src:'Strava'},{d:'2026-01-26',v:253,src:'Strava'},{d:'2026-03-15',v:266,src:'Strava'},{d:'2026-06-15',v:208,src:'Strava'},{d:'2026-07-15',v:223,src:'Strava'},
  {d:'2026-08-15',v:249,src:'Strava'},{d:'2026-09-13',v:90,src:'stima (Z2 alta 65–70 W)'}];
const SEED_HRZ=[{d:'2024-06-01',z:[0,126,157,172,187],src:'Strava'},{d:'2026-06-15',z:[0,128,160,175,191],src:'Strava'}];
S.PR={ftp:null,hrz:null,seeded:false,add:null};
const histAt=(list,d)=>{if(!list?.length)return null;let r=null;for(const x of list){if(x.d<=d)r=x;else break;}return r||list[0];};
function ftpAt(d){const h=histAt(S.PR.ftp,d||today());return h?h.v:null;}
function hrzAt(d){const h=histAt(S.PR.hrz,d||today());return h?h.z:null;}
function weightAt(d){d=d||today();if(window.__ck&&typeof hLatest==='function'&&hasHealth()){const [,v]=hLatest('weight_body_mass',d,400);if(v)return v;}return S.P.weight||null;}
/* peso di quel periodo, solo se misurato (mai quello di oggi su un tempo vecchio) */
function kgTxt(d){if(!window.__ck||!hasHealth())return '';const [,v]=hLatest('weight_body_mass',String(d).slice(0,10),400);return v?nf1.format(v)+' kg':'';}
async function seedProfile(){
  if(S.PR.seeded||!S.db) return;S.PR.seeded=true;
  try{
    const f=(await S.db.doc('settings/ftp').get()),h=(await S.db.doc('settings/hrz').get());
    if(!f.exists) await S.db.doc('settings/ftp').set({items:SEED_FTP});
    if(!h.exists){const a=S.D.ath;const items=[...SEED_HRZ];if(Array.isArray(a?.hrz)&&a.hrz.length===5)items.push({d:today(),z:a.hrz.map(Number),src:'app'});await S.db.doc('settings/hrz').set({items});}
  }catch(e){S.PR.seeded=false;}
}
const zFromMax=m=>[0,Math.round(m*.674),Math.round(m*.84),Math.round(m*.92),Math.round(m)];
function stepChart(list,val,fmt,color){
  if(!list?.length) return '';
  const pts=list.map(x=>[x.d,val(x)]).filter(p=>p[1]!=null);if(!pts.length) return '';
  const t0=Date.parse(pts[0][0]),t1=Math.max(Date.now(),Date.parse(pts[pts.length-1][0])+86400000),vs=pts.map(p=>p[1]);
  const mn=Math.min(...vs),mx=Math.max(...vs),lo=mn-(mx-mn||10)*.2,hi=mx+(mx-mn||10)*.2,W=1000,H=150;
  const X=d=>((Date.parse(d)-t0)/(t1-t0)*W).toFixed(1),Y=v=>(H-(v-lo)/(hi-lo)*H).toFixed(1);
  let d='';pts.forEach(([dd,v],i)=>{d+=(i?`L${X(dd)},${Y(pts[i-1][1])}L`:'M')+`${X(dd)},${Y(v)}`;});d+=`L${W},${Y(pts[pts.length-1][1])}`;
  return `<div class="hbig" style="height:150px"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
    ${pts.map(([dd,v])=>`<circle cx="${X(dd)}" cy="${Y(v)}" r="4" fill="${color}" data-tip="${esc(itDate(dd)+': '+fmt(v))}"/>`).join('')}</svg>
    <span class="yl" style="top:${(Y(mx)/H*100).toFixed(1)}%">${fmt(mx)}</span><span class="yl" style="top:${(Y(mn)/H*100).toFixed(1)}%">${fmt(mn)}</span></div>
    <div class="hbx"><span style="text-align:left">${itDate(pts[0][0])}</span><span style="text-align:right">oggi</span></div>`;
}
function histList(kind,list,show){
  return `<div class="tscroll"><table class="t">${[...list].map((x,i)=>[x,i]).reverse().map(([x,i])=>`<tr><td>dal ${itDate(x.d)}</td><td><b>${show(x)}</b></td><td class="small">${esc(x.src||'')}</td><td style="text-align:right"><button class="linkbtn" data-act="prdel" data-k="${kind}" data-v="${i}">elimina</button></td></tr>`).join('')}</table></div>`;
}
function prAdd(k){const P=S.PR,td=today();return P.add===k?`<div class="anrow">${k==='ftp'?'<input type="date" class="sel" id="pr_d" value="'+td+'" max="'+td+'"><input class="sel" id="pr_v" inputmode="numeric" placeholder="FTP in W" style="width:110px">'
      :'<input type="date" class="sel" id="pr_d" value="'+td+'" max="'+td+'"><input class="sel" id="pr_v" inputmode="decimal" placeholder="kg" style="width:90px">'}<button class="btn primary" data-act="prsave" data-k="${k}">Salva</button><button class="btn ghost" data-act="pradd" data-k="">Annulla</button></div>`
    :`<button class="btn ghost" data-act="pradd" data-k="${k}">+ aggiungi</button>`;}
function prFtpCard(){setTimeout(seedProfile,0);const P=S.PR,td=today(),fNow=ftpAt(td),wNow=weightAt(td);
  return `<div class="hcard hbigcard"><div class="hct"><span class="hdot" style="background:#7b4fd6"></span>FTP<span class="hsub">attuale <b>${fNow?nf0.format(fNow)+' W':'—'}</b>${fNow&&wNow?` · ${nf2.format(fNow/wNow)} W/kg`:''}</span></div>
    ${stepChart(P.ftp,x=>x.v,v=>nf0.format(v)+' W','#7b4fd6')}${prAdd('ftp')}${P.ftp?histList('ftp',P.ftp,x=>nf0.format(x.v)+' W'):''}</div>`;}
function prWeightCard(){const td=today(),wNow=weightAt(td);
  let wl=[];if(window.__ck&&typeof hAll==='function'){const all=hAll();wl=Object.keys(all).sort().map(d=>[d,all[d].weight_manual??all[d].weight_body_mass,all[d].weight_manual!=null]).filter(x=>x[1]!=null);}
  const wthin=wl.filter((x,i)=>i===0||i===wl.length-1||x[0].slice(0,7)!==wl[i-1][0].slice(0,7)||wl.length<120);
  return `<div class="hcard hbigcard"><div class="hct"><span class="hdot" style="background:#3b9eff"></span>Peso<span class="hsub">attuale <b>${wNow?nf1.format(wNow)+' kg':'—'}</b></span></div>
    ${wl.length?stepChart(wthin.map(([d,v])=>({d,v})),x=>x.v,v=>nf1.format(v)+' kg','#3b9eff'):'<p class="small">Il peso arriva da Apple Salute (Health Auto Export) e da quelli che inserisci a mano.</p>'}
    ${window.__ck?'<button class="btn ghost" data-act="hweight">+ aggiungi peso</button>':''}
    ${wl.length?`<div class="tscroll" style="max-height:260px;overflow:auto;margin-top:8px"><table class="t">${wl.slice(-60).reverse().map(([d,v,man])=>`<tr><td>${itDate(d)}</td><td><b>${nf1.format(v)} kg</b></td><td class="small">${man?'inserito da te':'Apple Salute'}</td></tr>`).join('')}</table></div><p class="small">${wl.length} pesate registrate, dal ${itDate(wl[0][0])}${wl.length>60?' (qui le ultime 60)':''}.</p>`:''}</div>`;}
function viewProfile(){
  setTimeout(seedProfile,0);
  const P=S.PR,td=today();
  let h=`<div class="bar hmbar"><button class="btn ghost" data-act="dback">← Indietro</button><h2>Il mio profilo</h2></div>
    <p class="small">Ogni uscita usa i valori in vigore quel giorno: FTP per IF, TSS e zone di potenza, zone cardio per il tempo in zona, peso per i W/kg.</p>`;
  const add=(k)=>P.add===k?`<div class="anrow">${k==='ftp'?'<input type="date" class="sel" id="pr_d" value="'+td+'" max="'+td+'"><input class="sel" id="pr_v" inputmode="numeric" placeholder="FTP in W" style="width:110px">'
      :k==='hrz'?'<input type="date" class="sel" id="pr_d" value="'+td+'" max="'+td+'"><input class="sel" id="pr_v" inputmode="numeric" placeholder="FC max" style="width:90px"><span class="small">oppure le 5 soglie:</span><input class="sel" id="pr_z" placeholder="es. 118,137,149,161,177" style="width:190px">'
      :'<input type="date" class="sel" id="pr_d" value="'+td+'" max="'+td+'"><input class="sel" id="pr_v" inputmode="decimal" placeholder="kg" style="width:90px">'}<button class="btn primary" data-act="prsave" data-k="${k}">Salva</button><button class="btn ghost" data-act="pradd" data-k="">Annulla</button></div>`
    :`<button class="btn ghost" data-act="pradd" data-k="${k}">+ aggiungi cambio</button>`;
  const fNow=ftpAt(td),zNow=hrzAt(td),wNow=weightAt(td);
  h+=prFtpCard();
  h+=eftpCard();
  h+=`<div class="hcard hbigcard"><div class="hct"><span class="hdot" style="background:${HC?.heart||'#ef5a6f'}"></span>Zone cardio (grafico: inizio Z5)<span class="hsub">attuali <b>${zNow?zNow.slice(1).join(' · '):'—'}</b></span></div>
    ${stepChart(P.hrz,x=>x.z[4],v=>nf0.format(v)+' bpm',HC?.heart||'#ef5a6f')}${add('hrz')}${P.hrz?histList('hrz',P.hrz,x=>`Z2 ${x.z[1]} · Z3 ${x.z[2]} · Z4 ${x.z[3]} · Z5 ${x.z[4]}`):''}</div>`;
  h+=prWeightCard();
  return h;
}
/* ---------- eFTP stimato dalle uscite (come intervals.icu): modello potenza critica 2 parametri su 3–20 min ---------- */
function eftpAt(day,win){
  win=win||42;if(!S.P.map||!S.A.map) return null;
  const lo=addDays(day,-win+1),best=DUR.map(()=>0);let n=0;
  for(const it of S.A.map.values()){const d=it[1].slice(0,10);if(d<lo||d>day||!CYC.has(it[2]))continue;const cv=S.P.map.get(it[0]);if(!cv||xcl(it[0],'p','s'))continue;n++;cv.forEach((v,i)=>{if(v>best[i])best[i]=v;});}
  if(!n) return null;
  const pts=DUR.map((t,i)=>[t,best[i]]).filter(([t,p])=>t>=180&&t<=1200&&p>0);if(pts.length<3) return {n,v:null};
  const X=pts.map(p=>p[0]),Y=pts.map(p=>p[0]*p[1]),mx=X.reduce((a,b)=>a+b)/X.length,my=Y.reduce((a,b)=>a+b)/Y.length;
  let sxy=0,sxx=0;X.forEach((x,i)=>{sxy+=(x-mx)*(Y[i]-my);sxx+=(x-mx)**2;});
  const cp=sxy/sxx,wp=my-cp*mx,p20=best[DUR.indexOf(1200)]||null;
  let v=cp;if(!(v>0)||wp<0)v=p20?p20*.95:null;if(v&&p20)v=Math.min(v,p20);
  return {n,v:v?Math.round(v):null,wp:wp>0?Math.round(wp):null,p20,from:lo};
}
function eftpCard(){
  if(!S.P.map){if(!S.PR.pcLoading){S.PR.pcLoading=true;loadPC().then(render).catch(()=>{});}return '<div class="hcard"><div class="hct">FTP stimato dalle uscite</div><p class="small">Carico le curve di potenza…</p></div>';}
  const td=today(),e=eftpAt(td),cur=ftpAt(td);
  const months=[];for(let k=0;k<12;k++){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-k+1);d.setDate(0);const day=k===0?td:d.toISOString().slice(0,10);const x=eftpAt(day);months.push([day,x]);}
  let h=`<div class="hcard hbigcard"><div class="hct"><span class="hdot" style="background:#7b4fd6"></span>FTP stimato dalle uscite (eFTP)<span class="hsub">ultime 6 settimane</span></div>`;
  if(!e||!e.v) h+=`<p class="small">Nelle ultime 6 settimane non ci sono abbastanza uscite con potenza (servono sforzi tra 3 e 20 minuti)${e?.n?` · uscite con potenza: ${e.n}`:''}.</p>`;
  else h+=`<div class="estbig"><div><b>${nf0.format(e.v)} W</b><span>eFTP oggi</span></div>${e.wp?`<div><b>${nf1.format(e.wp/1000)} kJ</b><span>W′ (riserva sopra soglia)</span></div>`:''}${e.p20?`<div><b>${nf0.format(e.p20)} W</b><span>miglior 20 min</span></div>`:''}<div><b>${e.n}</b><span>uscite con potenza</span></div></div>
    <div class="anrow">${cur&&Math.abs(cur-e.v)<2?'<span class="small">✓ È già il tuo FTP attuale.</span>':`<button class="btn primary" data-act="preftp" data-v="${e.v}">Usa ${nf0.format(e.v)} W come FTP da oggi</button><span class="small">FTP attuale ${cur?nf0.format(cur)+' W':'—'}</span>`}</div>`;
  h+=`<div class="tscroll" style="margin-top:8px"><table class="t"><tr><th>Fine mese</th><th>eFTP</th><th>Uscite con potenza (6 sett.)</th><th>FTP impostato</th></tr>${months.map(([d,x])=>`<tr><td>${itDate(d)}</td><td class="mono"><b>${x?.v?nf0.format(x.v)+' W':'—'}</b></td><td class="mono">${x?.n||0}</td><td class="mono">${ftpAt(d)?nf0.format(ftpAt(d))+' W':'—'}</td></tr>`).join('')}</table></div>
    <p class="small">Come intervals.icu: prende le tue migliori potenze tra 3 e 20 minuti delle ultime 6 settimane e calcola la potenza critica. Se in quel periodo non hai fatto sforzi a tutta (per esempio adesso in fisioterapia), la stima esce più bassa del tuo vero FTP.</p></div>`;
  return h;
}
async function profSave(k){
  const d=document.getElementById('pr_d')?.value,v=num(document.getElementById('pr_v')?.value),zs=document.getElementById('pr_z')?.value;
  if(!d) return flash('Scegli la data.');
  const key=k==='ftp'?'settings/ftp':'settings/hrz',list=[...(k==='ftp'?S.PR.ftp:S.PR.hrz)||[]];
  if(k==='ftp'){if(!v||v<30||v>600)return flash('Scrivi l’FTP in watt.');list.push({d,v:Math.round(v),src:'a mano'});}
  else{let z=null;if(zs&&zs.trim()){const a=zs.split(/[,; ]+/).map(Number).filter(x=>x>0);if(a.length===4)z=[0,...a];else if(a.length===5)z=a;}else if(v&&v>100&&v<230)z=zFromMax(v);
    if(!z||z.some((x,i)=>i&&x<=z[i-1]))return flash('Scrivi la FC massima, oppure 4 o 5 soglie crescenti.');list.push({d,z,src:'a mano'});}
  list.sort((a,b)=>a.d<b.d?-1:1);
  try{await S.db.doc(key).set({items:list});S.PR.add=null;S.D.cache.clear();render();}catch(e){flash('Non sono riuscito a salvare.');}
}

/* ---------- tooltip ---------- */
const $tip=document.getElementById('tip');
$main.addEventListener('mousemove',e=>{
  if(hHover(e)){$tip.style.display='none';return;}hLeave();
  if(dHover(e)){$tip.style.display='none';return;}dLeave();
  if(e.target.closest('#pcsvg')){pcHover(e);return;}
  pcLeave();
  const t=e.target.closest('[data-tip]');
  if(!t){$tip.style.display='none';return;}
  $tip.innerHTML=esc(t.dataset.tip).replace(/\n/g,'<br>');$tip.style.display='block';
  const w=$tip.offsetWidth,hh=$tip.offsetHeight;
  let x=e.clientX+14,y=e.clientY+14;if(x+w>innerWidth-8)x=e.clientX-w-14;if(y+hh>innerHeight-8)y=e.clientY-hh-14;
  $tip.style.left=x+'px';$tip.style.top=y+'px';
});
$main.addEventListener('mouseleave',()=>{$tip.style.display='none';});

/* collegamenti simmetrici: se A è collegato a B, anche B è collegato ad A */
async function syncLinks(myId,bikeId,links){
  const want=new Set(links);
  for(const o of S.comps.filter(x=>x.bikeId===bikeId&&x.id!==myId)){
    const has=(o.links||[]).includes(myId),should=want.has(o.id);
    if(has!==should) await S.db.doc('components/'+o.id).update({links:should?[...(o.links||[]),myId]:(o.links||[]).filter(x=>x!==myId)});
  }
}

/* ---------- modals ---------- */
/* suggerimenti: valori già inseriti in passato (menu a tendina del browser, nessun calcolo pesante) */
function datalists(){
  const uniq=f=>[...new Set(S.comps.map(f).filter(v=>v!=null&&String(v).trim()!=='').map(v=>String(v).trim()))].sort((a,b)=>a.localeCompare(b,'it',{numeric:true}));
  const dl=(id,vals)=>`<datalist id="${id}">${vals.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`;
  const cats=[...new Set([...S.comps.map(c=>c.category),...Object.values(S.bikeCfg).map(b=>b.category),'Corsa','Gravel','XC','Trail','Enduro','Downhill'].filter(Boolean).map(v=>String(v).trim()))];
  return dl('dl-cat',cats)+dl('dl-brand',uniq(c=>c.brand))+dl('dl-model',uniq(c=>c.model))+dl('dl-width',uniq(c=>c.width).concat(['23','25','28','30','32','35','38','40','45','50','2.2','2.4','2.5','2.6']).filter((v,i,a)=>a.indexOf(v)===i));
}
function openModal(m){S.modal=m;S.mErr=null;S.saving=false;renderModal();setTimeout(()=>$modal.querySelector('input,select')?.focus(),30);}
function closeModal(){S.modal=null;renderModal();}
function renderModal(){
  const m=S.modal; if(!m){$modal.innerHTML='';return;}
  const c=m.id?S.comps.find(x=>x.id===m.id):null;
  const err=S.mErr?`<p class="ferr">${esc(S.mErr)}</p>`:'';
  const foot=(label)=>`<div class="mfoot"><button type="button" class="btn ghost" data-mact="close">Annulla</button><button type="submit" class="btn primary" ${S.saving?'disabled':''}>${S.saving?'Salvo…':label}</button></div>`;
  let body='';
  if(m.kind==='cust'){
    body=`<h3>Periodo personalizzato</h3><p class="lead">Le frecce sposteranno il periodo della stessa durata.</p>
    <div class="row2"><div class="f"><label>Dal</label><input type="date" name="from" required value="${m.from}"></div>
    <div class="f"><label>Al</label><input type="date" name="to" required value="${m.to}"></div></div>${foot('Applica')}`;
  } else if(m.kind==='form'){
    const v=c||{type:'catena',name:'Catena',installedAt:today()};
    body=`<h3>${c?'Modifica componente':'Nuovo componente'}</h3><p class="lead">${esc(bikeName(c?c.bikeId:S.sel))}</p>
    <div class="row2"><div class="f"><label>Tipo</label><select name="type">${TYPES.map(s=>`<option value="${s.type}" ${v.type===s.type?'selected':''}>${s.label}</option>`).join('')}</select></div>
    <div class="f"><label>Nome</label><input name="name" required value="${esc(v.name)}" placeholder="es. Shimano Ultegra 11v"></div></div>
    <div class="row2"><div class="f"><label>Montato il</label><input type="date" name="installedAt" required value="${esc(v.installedAt)}" max="${today()}"></div>
    ${c&&c.retiredAt?`<div class="f"><label>Tolto il</label><input type="date" name="retiredAt" required value="${esc(c.retiredAt)}"></div>`:'<div></div>'}</div>
    ${firstDayBtn(c?c.bikeId:S.sel,'installedAt')}
    <fieldset><legend>Già fatti prima di questa data (facoltativo)</legend><div class="row2">
      <div class="f"><label>km</label><input name="baseKm" inputmode="decimal" value="${v.baseKm??''}" placeholder="0"></div>
      <div class="f"><label>ore</label><input name="baseHours" inputmode="decimal" value="${v.baseHours??''}" placeholder="0"></div>
      <div class="f"><label>m D+ (salita)</label><input name="baseUp" inputmode="decimal" value="${v.baseUp??''}" placeholder="0"></div>
      <div class="f"><label>m D− (discesa)</label><input name="baseDown" inputmode="decimal" value="${v.baseDown??''}" placeholder="0"></div></div></fieldset>
    <fieldset><legend>Avvisami quando arriva a (facoltativo)</legend><div class="row2">
      <div class="f"><label>km</label><input name="thrKm" inputmode="decimal" value="${v.thrKm??''}" placeholder="es. 3000"></div>
      <div class="f"><label>ore</label><input name="thrH" inputmode="decimal" value="${v.thrH??''}" placeholder="es. 100"></div></div></fieldset>
    ${(()=>{const bid=c?c.bikeId:S.sel;const others=S.comps.filter(x=>x.bikeId===bid&&!x.retiredAt&&(!c||x.id!==c.id)).sort((a,b2)=>String(a.name).localeCompare(b2.name));
      const poss=[...new Set(S.comps.filter(x=>x.bikeId===bid&&x.pos).map(x=>x.pos))];const lks=new Set(v.links||[]);
      return `<div class="row2"><div class="f"><label>Uso</label><select name="std"><option value="1" ${v.standard!==false?'selected':''}>Standard (montato di serie)</option><option value="0" ${v.standard===false?'selected':''}>Alternativo (solo nelle uscite che scegli)</option></select></div>
      <div class="f"><label>Posizione</label><input name="pos" list="poslist" value="${esc(v.pos||'')}" placeholder="es. Ruota posteriore"><datalist id="poslist">${poss.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div></div>
      <p class="small" style="margin:-6px 0 12px">Componenti con la stessa posizione sono alternative: in un’uscita ne conta uno solo.</p>
      ${others.length?`<fieldset><legend>Collegato a (in un’uscita si selezionano insieme)</legend><div class="checks lkchecks">${others.map(x=>`<label><input type="checkbox" name="lk_${esc(x.id)}" ${lks.has(x.id)?'checked':''}> ${esc(x.name)}${x.pos?` <span class="small">· ${esc(x.pos)}</span>`:''}${isStd(x)?'':' <span class="small">· alternativo</span>'}</label>`).join('')}</div></fieldset>`:''}`;})()}
    <div class="f"><label>Costo (€)</label><input name="cost" inputmode="decimal" value="${v.cost??''}" placeholder="es. 34,90"><span class="hint">Con il costo l’app calcola da sola quanto ti costa ogni ora di pedalata (€/h).</span></div>
    <div class="row2"><div class="f"><label>Marca</label><input name="brand" list="dl-brand" autocomplete="off" value="${esc(v.brand||'')}" placeholder="es. Shimano"></div>
    <div class="f"><label>Modello</label><input name="model" list="dl-model" autocomplete="off" value="${esc(v.model||'')}" placeholder="es. Ultegra CN-M8100"></div></div>
    <div class="row2 tyreonly" ${isTyre(v)?'':'hidden'}><div class="f"><label>Larghezza (mm)</label><input name="width" list="dl-width" inputmode="decimal" autocomplete="off" value="${esc(v.width??'')}" placeholder="es. 28"></div>
    <div class="f"><label>Categoria</label><input name="category" list="dl-cat" autocomplete="off" value="${esc(v.category||'')}" placeholder="${esc(S.bikeCfg[c?c.bikeId:S.sel]?.category||'es. Gravel, Enduro, Corsa')}"></div></div>
    <div class="f"><label>Info generali</label><textarea name="notes" rows="3" placeholder="misure, pressioni, dove l’hai preso, garanzia…">${esc(v.notes||'')}</textarea></div>
    ${err}${foot(c?'Salva':'Aggiungi')}`;
