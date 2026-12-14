function maybeGear(){const r=route();if((r==='statistiche'||r==='potenza'||r==='uscita'||r==='analisi')&&!S.G.started&&S.bikes.length&&S.db&&S.mcp){S.G.started=true;syncGear();}}
const rideBike=it=>S.GO?.has(it[0])?(S.GO.get(it[0])||null):S.G.map?.get(it[0]);
function detailLine(it,inD){
  if(String(it[0]).startsWith('w_')) return watchLine(it);
  if(String(it[0]).startsWith('k_')) return karooLine(it);
  if(String(it[0]).startsWith('u_')) return fileLine(it);
  const kar=window.__ck&&S.K?.doc&&typeof isKarooAct==='function'&&isKarooAct(it[0])?'<span class="kartag" title="Registrata anche dal Karoo: nel dettaglio uso i suoi dati">Karoo</span>':'';
  if(it[1]<REC_FROM) return kar?`<div class="dline">${kar}</div>`:'';
  const parts=kar?[kar]:[];
  const man=S.GO?.has(it[0]),bk=man?rideBike(it):rideBikeAny(it);
  if(CYC.has(it[2])){
    const sb=rideBikeAny(it),d=it[1].slice(0,10);
    if(sb&&S.comps.some(c=>c.bikeId===sb&&activeOn(c,d))){
      const ov=S.RS?.get(it[0]);
      const alts=ov?S.comps.filter(c=>c.bikeId===sb&&activeOn(c,d)&&!isStd(c)&&mountedOn(c,it[0])).map(c=>c.name):[];
      parts.push(`<button class="linkbtn bkbtn" data-act="rideSetup" data-id="${esc(it[0])}" title="Scegli cosa montava la bici in questa uscita">${ov?`<b>${esc(alts.slice(0,2).join(', ')||'Setup modificato')}${alts.length>2?' +'+(alts.length-2):''}</b>`:'Setup standard'} ✎</button>`);
    }
    if(inD){if(bk) parts.push(`<span><b>${esc(bikeName(bk))}</b></span>`);}
    else if(bk) parts.push(`<button class="linkbtn bkbtn" data-act="setBike" data-id="${esc(it[0])}" title="Cambia la bici di questa uscita"><b>${esc(bikeName(bk))}</b>${man?' <span class="muted">(modificata)</span>':''} ✎</button>`);
    else if(S.G.job&&!man) parts.push('<span class="muted">bici in arrivo…</span>');
    else parts.push(`<button class="linkbtn bkbtn" data-act="setBike" data-id="${esc(it[0])}">Assegna bici${man?' <span class="muted">(tolta a mano)</span>':''}</button>`);
  }
  if(CYC.has(it[2])&&it[2]!=='VirtualRide'&&(bk||rideBikeAny(it))){
    const pu=S.PU?.get(it[0])||[];
    if(inD){if(pu.length) parts.push(`<span><b>Forata ${pu.map(x=>x==='ant'?'anteriore':'posteriore').join(' e ')}</b></span>`);}
    else parts.push(pu.length?`<button class="linkbtn bkbtn" data-act="punct" data-id="${esc(it[0])}" title="Modifica le forature"><b>Forata ${pu.map(x=>x==='ant'?'anteriore':'posteriore').join(' e ')}</b> ✎</button>`
      :`<button class="linkbtn pubtn" data-act="punct" data-id="${esc(it[0])}" title="Segna una foratura">+ foratura</button>`);
  }
  if(it[7]!=null&&it[7]>0) parts.push(`<span title="Velocità media (Strava)">${nf1.format(it[7]*3.6)} km/h</span>`);
  if(CYC.has(it[2])){
    const pf=S.P.perf?.get(it[0]);
    if(pf===undefined&&S.P.perf) parts.push('<span class="muted">battiti e potenza in arrivo…</span>');
    else if(pf){
      if(pf[0]) parts.push(`<span title="Media battiti (Strava)">${pf[0]} bpm</span>`);
      if(pf[1]) parts.push(`<span title="Potenza media (Strava)${pf[2]?'':' – stimata'}">${pf[1]} W medi${pf[2]?'':' (stima)'}</span>`);
    }
  }
  if(it[8]&&!inD) parts.push(`<span title="Luogo di partenza">${esc(it[8])}</span>`);
  return parts.length?`<div class="dline">${parts.join('')}</div>`:'';
}
function powerLine(it){
  if(!CYC.has(it[2])||it[1]<REC_FROM||!S.P.map) return '';
  const cv=S.P.map.get(it[0]);
  if(cv===undefined) return `<div class="pwl muted">Potenza: in calcolo…</div>`;
  if(!cv) return `<div class="pwl muted">Senza dati di potenza</div>`;
  const rec=new Set(recordsOf(it)),y=it[1].slice(0,4);
  const chips=KEY_IDX.filter(i=>cv[i]!=null).map(i=>`<span class="pwc ${rec.has(i)?'rec':''}" title="${rec.has(i)?'Record '+y+' su '+esc(durLbl(DUR[i])):''}">${DUR[i]===1?'Picco':durLbl(DUR[i])} <b>${nf0.format(cv[i])} W</b>${rec.has(i)?' <span class="star">★</span>':''}</span>`).join('');
  const other=[...rec].filter(i=>!KEY_IDX.includes(i));
  return `<div class="pwl">${chips}</div>${rec.size?`<div class="pwrec">★ Record ${y}: ${[...rec].map(i=>esc(durLbl(DUR[i]).replace('Picco (1 s)','picco'))).join(', ')}</div>`:''}`;
}
function periodLabel(per){const f=d=>`${+d.slice(8,10)} ${MESI3[+d.slice(5,7)-1]} ${d.slice(0,4)}`;return per.from<='2000-01-01'?'tutto lo storico':`${f(per.from)} – ${f(per.to)}`;}
function periodBox(key,per){
  const sel=S.P[key],opts=[['30','Ultimi 30 giorni'],['90','Ultimi 90 giorni'],['180','Ultimi 6 mesi'],['365','Ultimi 12 mesi'],['anno','Quest’anno'],['annoprec','Anno scorso'],['tutto','Tutto lo storico']];
  if(key==='B') opts.unshift(['prev','Periodo precedente (stessa durata)'],['prevyear','Stesso periodo, anno prima']);
  opts.push(['custom','Date a scelta…']);
  return `<div class="pw-p ${key==='B'?'b':''}"><h4>Periodo ${key} <span>${sel.preset==='custom'?`<button class="btn arrow" data-act="pwprev" data-k="${key}" aria-label="Indietro">‹</button> `:''}${cpTitle('pw'+key,periodLabel(per))}${sel.preset==='custom'?` <button class="btn arrow" data-act="pwnext" data-k="${key}" aria-label="Avanti">›</button>`:''}</span></h4><div class="row">
    <select class="sel" data-chg="pwpreset" data-k="${key}">${opts.map(([v,l])=>`<option value="${v}" ${sel.preset===v?'selected':''}>${l}</option>`).join('')}</select>
    ${sel.preset==='custom'?`<input type="date" data-chg="pwfrom" data-k="${key}" value="${esc(per.from)}" max="${today()}" aria-label="Dal"><input type="date" data-chg="pwto" data-k="${key}" value="${esc(per.to)}" max="${today()}" aria-label="Al">`:''}
  </div></div>`;
}
function viewPower(){
  let h=topNotices(); if(!S.ready) return h; if(!S.db) return h;
  const P=S.P,{a,b}=periods();
  h+='<div class="bar">';
  if(S.A.sync) h+=`Leggo l’elenco delle attività da Strava… ${nf0.format(S.A.sync.n)}`;
  else if(P.job&&P.job.kind==='sb') h+=`Leggo da Strava velocità e distanze di ogni uscita (per i record di velocità): ${P.job.done}/${P.job.total}, dalla più recente.`;
  else if(P.job&&P.job.kind==='perf') h+=`Leggo da Strava battiti e potenza media delle uscite dal 2025… ${P.job.done}/${P.job.total}`;
  else if(P.job) h+=`Leggo la potenza delle uscite mai lette prima: ${P.job.done}/${P.job.total} (dalla più recente alla più vecchia). Le uscite già lette sono salvate e non vengono riscaricate.`;
  else if(P.err&&isRate(P.err)) h+=`<span style="color:var(--warn)">⏸ ${errMsg(P.err)}</span>`;
  else if(P.err) h+=`<span style="color:var(--bad)">${P.err.code==='db'?'Non riesco a leggere i dati salvati.':errMsg(P.err)}</span> <button class="btn" data-act="pwRetry">${needsOk(P.err)?'Consenti e riprova':'Riprova'}</button>`;
  h+=`<span style="flex:1"></span><label class="toggle" style="margin:0"><input type="checkbox" data-chg="pwvirt" ${P.virt?'checked':''}> Includi uscite virtuali / rullo</label>`;
  if(P.weight) h+=`<div class="seg" style="margin-left:8px"><button class="${P.unit==='W'?'on':''}" data-act="pwunit" data-v="W">W</button><button class="${P.unit==='wkg'?'on':''}" data-act="pwunit" data-v="wkg">W/kg</button></div>`;
  h+='</div>';
  h+=`<div class="pw-periods">${periodBox('A',a)}${periodBox('B',b)}</div>`;
  if(!S.A.map||!P.map) return h+'<div class="skel">Carico i dati…</div>';
  const A=aggregate(a),B=aggregate(b);
  const wk=P.unit==='wkg'&&P.weight;
  const fv=v=>v==null?'—':wk?nf1.format(v/P.weight).replace(/^(\d+)$/,'$1,0')+' W/kg':nf0.format(v)+' W';
  const note=(x)=>`${x.withP} uscite con potenza${x.miss?` · ${x.miss} ancora da calcolare`:''}${x.n-x.withP-x.miss>0?` · ${x.n-x.withP-x.miss} senza potenza`:''}`;
  if(!A.withP&&!B.withP&&!A.miss&&!B.miss) return h+'<div class="empty"><h3>Nessuna uscita con potenza</h3><p>In questi periodi non ho trovato uscite con un misuratore di potenza. Prova un periodo diverso.</p></div>';
  h+=`<div class="panel"><div class="leg"><span><i></i>A · ${esc(periodLabel(a))} <span class="small">(${note(A)})</span></span><span><i class="b"></i>B · ${esc(periodLabel(b))} <span class="small">(${note(B)})</span></span></div>${pcChart(A,B,wk)}</div>`;
  h+=`<div class="panel" style="margin-top:12px"><h3>Migliori valori per durata</h3><table class="t"><tr><th>Durata</th><th>Periodo A</th><th>Periodo B</th><th>Differenza</th></tr>`;
  DUR.forEach((d,i)=>{
    const va=A.vals[i],vb=B.vals[i]; if(va==null&&vb==null) return;
    let diff='—';
    if(va!=null&&vb!=null&&vb>0){const dw=va-vb,pc=dw/vb*100;diff=`<span class="${dw>=0?'dpos':'dneg'}">${dw>=0?'▲ +':'▼ −'}${wk?nf1.format(Math.abs(dw)/P.weight)+' W/kg':nf0.format(Math.abs(dw))+' W'} <span class="sub">${dw>=0?'+':'−'}${nf1.format(Math.abs(pc))}%</span></span>`;}
    const cell=(v,it)=>v==null?'—':`<a href="https://www.strava.com/activities/${esc(it[0])}" target="_blank" rel="noopener">${fv(v)}</a><span class="sub">${itDate(it[1].slice(0,10))} · ${esc((it[6]||'').slice(0,28))}</span>`;
    h+=`<tr><td>${durLbl(d)}</td><td>${cell(va,A.ids[i])}</td><td>${cell(vb,B.ids[i])}</td><td>${diff}</td></tr>`;
  });
  h+=`</table><p class="small" style="margin-top:8px">Calcolato dai dati di potenza secondo per secondo di Strava: per ogni durata c’è la miglior media del periodo. Clicca un valore per aprire l’uscita su Strava.${P.weight?` W/kg con il peso del profilo Strava (${nf1.format(P.weight)} kg).`:''}</p></div>`;
  return h;
}
function pcChart(A,B,wk){
  const W=Math.max(320,Math.min(2400,Math.round(($main.clientWidth||900)-50))),H=330,ml=52,mr=16,mt=14,mb=34,iw=W-ml-mr,ih=H-mt-mb;
  const idx=DUR.map((d,i)=>i).filter(i=>A.vals[i]!=null||B.vals[i]!=null);
  if(!idx.length) return '<p class="small">Sto calcolando…</p>';
  const dmax=DUR[idx[idx.length-1]];
  const x=d=>ml+Math.log(d)/Math.log(Math.max(dmax,2))*iw;
  const sc=v=>wk?v/S.P.weight:v;
  const vmax=Math.max(...idx.flatMap(i=>[A.vals[i],B.vals[i]]).filter(v=>v!=null).map(sc));
  const step=niceStep(vmax||1),top=Math.ceil(vmax/step)*step||1;
  const y=v=>mt+ih-(sc(v)/top)*ih;
  let g='<g class="grid">';
  for(let v=0;v<=top+1e-9;v+=step){const yy=mt+ih-(v/top)*ih;g+=`<line x1="${ml}" x2="${W-mr}" y1="${yy}" y2="${yy}"/><text x="${ml-8}" y="${yy+4}" text-anchor="end">${wk?nf1.format(v):nf0.format(v)}</text>`;}
  g+='</g>';
  const ticks=[1,5,15,30,60,300,600,1200,3600,7200].filter(d=>d<=dmax);
  g+=ticks.map(d=>`<text x="${x(d)}" y="${H-12}" text-anchor="middle">${durShort(d)}</text>`).join('');
  const path=(vals,cls)=>{const pts=idx.filter(i=>vals[i]!=null).map(i=>`${x(DUR[i]).toFixed(1)},${y(vals[i]).toFixed(1)}`);return pts.length?`<polyline class="${cls}" points="${pts.join(' ')}"/>`:'';};
  S.P.geo={idx,xs:idx.map(i=>x(DUR[i])),A:A.vals,B:B.vals,y,wk,W,mt,ih};
  return `<div class="pc-wrap"><svg id="pcsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Curva di potenza: periodo A linea continua, periodo B linea tratteggiata">${g}
    <text x="${ml}" y="${mt-2}" style="font-family:Inter;font-size:11px">${wk?'W/kg':'Watt'}</text>
    ${path(B.vals,'lb')}${path(A.vals,'la')}
    <line class="hl" id="pchl" x1="0" x2="0" y1="${mt}" y2="${mt+ih}"/>
    <circle class="dot" id="pcda" r="5" fill="var(--ca)"/><circle class="dot" id="pcdb" r="5" fill="var(--cb)"/>
    <rect x="${ml}" y="${mt}" width="${iw}" height="${ih}" fill="transparent" id="pchit"/></svg></div>`;
}
function pcHover(e){
  const G=S.P.geo,svg=document.getElementById('pcsvg'); if(!G||!svg) return;
  const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)*G.W/r.width;
  let k=0,best=1e9;G.xs.forEach((xx,j)=>{const d=Math.abs(xx-px);if(d<best){best=d;k=j;}});
  const i=G.idx[k],xx=G.xs[k],va=G.A[i],vb=G.B[i];
  const hl=document.getElementById('pchl');hl.setAttribute('x1',xx);hl.setAttribute('x2',xx);hl.style.opacity=.35;
  const da=document.getElementById('pcda'),db=document.getElementById('pcdb');
  if(va!=null){da.setAttribute('cx',xx);da.setAttribute('cy',G.y(va));da.style.opacity=1;}else da.style.opacity=0;
  if(vb!=null){db.setAttribute('cx',xx);db.setAttribute('cy',G.y(vb));db.style.opacity=1;}else db.style.opacity=0;
  const f=v=>v==null?'—':G.wk?nf1.format(v/S.P.weight)+' W/kg':nf0.format(v)+' W';
  let txt=`${durLbl(DUR[i])}\nA: ${f(va)}\nB: ${f(vb)}`;
  if(va!=null&&vb!=null&&vb>0) txt+=`\nDifferenza: ${va>=vb?'+':'−'}${nf1.format(Math.abs((va-vb)/vb*100))}%`;
  $tip.innerHTML=esc(txt).replace(/\n/g,'<br>');$tip.style.display='block';
  const w=$tip.offsetWidth,hh=$tip.offsetHeight;let tx=e.clientX+14,ty=e.clientY+14;if(tx+w>innerWidth-8)tx=e.clientX-w-14;if(ty+hh>innerHeight-8)ty=e.clientY-hh-14;
  $tip.style.left=tx+'px';$tip.style.top=ty+'px';
}
function pcLeave(){['pchl','pcda','pcdb'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.opacity=0;});}

/* ---------- forature ---------- */
const sideOf=c=>{const t=(c.pos||'')+' '+(c.name||'');return /\bpost/i.test(t)?'post':/\bant/i.test(t)?'ant':'';};
const tyreCat=c=>(c.category||'').trim()||(S.bikeCfg[c.bikeId]?.category||'').trim();
const isTyre=c=>c.type==='pneumatico'||(c.type==='altro'&&/pneu|gomm|copert|tubeless/i.test(c.name||''));
function punctOf(c){
  if(!isTyre(c)||!S.PU?.size) return 0;
  const side=sideOf(c);let n=0;
  for(const [rid,sides] of S.PU){
    if(!sides?.length||(side&&!sides.includes(side))) continue;
    const it=S.A.map?.get(rid);if(!it) continue;
    const d=it[1].slice(0,10);
    if(S.cper&&(d<S.cper.lo||d>=S.cper.hi)) continue;
    if(rideBikeAny(it)!==c.bikeId||!activeOn(c,d)||!mountedOn(c,rid)) continue;
    n+=side?1:sides.length;
  }
  return n;
}

/* km senza forare: la tratta finisce con l'uscita in cui si fora (i suoi km contano fino alla foratura) */
function tyreStreak(c){
  if(!isTyre(c)) return null;
  const lo=c.installedAt+'T00:00:00',hi=c.retiredAt?c.retiredAt+'T00:00:00':null,side=sideOf(c);
  const rides=(ridesOf(c.bikeId)||[]).filter(it=>it[1]>=lo&&(!hi||it[1]<hi)&&mountedOn(c,it[0])).sort((a,b)=>a[1]<b[1]?-1:1);
  let seg=Number(c.baseKm)||0,max=0,n=0;
  for(const it of rides){
    seg+=it[2]/1000;
    const pu=S.PU?.get(it[0]);
    if(pu?.length&&(side?pu.includes(side):true)){n++;if(seg>max)max=seg;seg=0;}
  }
  return {max:Math.max(max,seg),cur:seg,n,ready:!!S.rides[c.bikeId]};
}
function streakLine(c){
  const t=tyreStreak(c);if(!t||!t.ready) return '';
  return `<div class="bm">🏁 Record senza forare: <b>${fmtKm(t.max)} km</b>${t.n?` · dall’ultima foratura: ${fmtKm(t.cur)} km`:' · mai forata'}</div>`;
}

/* ---------- statistiche per componente, con ricerca ---------- */
function compHay(c){return [isTyre(c)?tyreCat(c):'',c.name,c.brand,c.model,c.width?c.width+'mm':'',c.width?c.width+' mm':'',TYPE_LABEL[c.type],c.pos,c.notes,bikeName(c.bikeId),isStd(c)?'standard':'alternativo',c.retiredAt?'archivio pensione':'in uso'].filter(Boolean).join(' ').toLowerCase();}
function compResults(){
  const q=(S.cq||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const st=S.cstate||'tutti';
  let list=S.comps.filter(c=>(st==='tutti'||(st==='uso'?!c.retiredAt:!!c.retiredAt))&&q.every(t=>compHay(c).includes(t))&&(!S.cfBike||c.bikeId===S.cfBike)&&(!S.cfType||c.type===S.cfType));
  if(S.cper) list=list.filter(c=>c.installedAt<S.cper.hi&&(!c.retiredAt||c.retiredAt>S.cper.lo));
  if(!list.length) return `<div class="empty"><h3>Nessun componente trovato</h3><p>${S.comps.length?'Prova con un’altra parola: nome, marca, modello, misura, tipo o bici.':'Non hai ancora registrato componenti.'}</p></div>`;
  let rows=list.map(c=>({c,st:statsP(c),pu:punctOf(c)}));
  if(S.cper&&S.cfUsed!==false) rows=rows.filter(r=>!r.st.ready||r.st.n>0);
  if(!rows.length) return '<div class="empty"><h3>Nessun componente usato in questo periodo</h3><p>Cambia periodo o togli “solo quelli usati nel periodo”.</p></div>';
  const bikeTot=bid=>{const rides=S.rides[bid];if(!rides||!S.sync[bid])return null;let m=0,sx=0,up=0,n=0;const lo=S.cper?S.cper.lo+'T00:00:00':'',hi=S.cper?S.cper.hi+'T00:00:00':'9999';for(const it of ridesOf(bid)){if(it[1]>=lo&&it[1]<hi){m+=it[2];sx+=it[3];up+=it[4]||0;n++;}}return {km:m/1000,s:sx,up,n};};
  const bids=[...new Set(rows.map(r=>r.c.bikeId))],BT={};bids.forEach(b=>BT[b]=bikeTot(b));
  /* km e ore: quelli delle bici (una uscita conta una volta sola, non una volta per componente) */
  const tot=rows.reduce((a,r)=>{a.pu+=r.pu;a.cost+=Number(r.c.cost)||0;return a;},{km:0,s:0,up:0,pu:0,cost:0});
  bids.forEach(b=>{const t=BT[b];if(t){tot.km+=t.km;tot.s+=t.s;tot.up+=t.up;}});
  const anyTyre=rows.some(r=>isTyre(r.c));
  let h=`<div class="tiles">
    <div class="tile"><div class="lbl">Componenti${q.length?' trovati':''}</div><div class="val">${rows.length}</div><span class="dl">${rows.filter(r=>!r.c.retiredAt).length} in uso · ${rows.filter(r=>r.c.retiredAt).length} in archivio</span></div>
    <div class="tile"><div class="lbl">Km ${S.cper?'nel periodo':'totali'} ${bids.length>1?'(bici)':'della bici'}</div><div class="val">${fmtKm(tot.km)}<small>km</small></div><span class="dl">${fmtH(tot.s)} in movimento</span></div>
    <div class="tile"><div class="lbl">${anyTyre?'Forature':'Dislivello'}</div><div class="val">${anyTyre?tot.pu:nf0.format(tot.up)}${anyTyre?'':'<small>m D+</small>'}</div><span class="dl">${anyTyre?(tot.pu&&tot.km?'una ogni '+fmtKm(tot.km/tot.pu)+' km':'nessuna segnalata')+(S.cper?' nel periodo':''):(S.cper?'nel periodo':'delle bici')}</span></div>
    <div class="tile"><div class="lbl">Spesa</div><div class="val" style="font-size:20px">${tot.cost?eur(tot.cost):'—'}</div><span class="dl">${tot.cost&&tot.s?eurH(tot.cost/(tot.s/3600))+' in media':'aggiungi i costi per l’€/h'}</span></div></div>`;
  const byBike={};rows.forEach(r=>(byBike[r.c.bikeId]=byBike[r.c.bikeId]||[]).push(r));
  const tord=t=>{const i=TYPES.findIndex(x=>x.type===t);return i<0?99:i;};
  const bso=S.cfSort==='km'?(a,b)=>(BT[b]?.km||0)-(BT[a]?.km||0):S.cfSort==='h'?(a,b)=>(BT[b]?.s||0)-(BT[a]?.s||0):S.cfSort==='up'?(a,b)=>(BT[b]?.up||0)-(BT[a]?.up||0):(a,b)=>bikeName(a).localeCompare(bikeName(b));
  for(const bid of Object.keys(byBike).sort(bso)){
    const so=S.cfSort==='km'?(a,b)=>b.st.km-a.st.km:S.cfSort==='h'?(a,b)=>b.st.s-a.st.s:S.cfSort==='up'?(a,b)=>b.st.up-a.st.up:null;
    const rs=byBike[bid].sort(so||((a,b)=>(!!a.c.retiredAt-!!b.c.retiredAt)||tord(a.c.type)-tord(b.c.type)||String(a.c.pos||'').localeCompare(String(b.c.pos||''))||(isStd(b.c)-isStd(a.c))||String(a.c.name).localeCompare(b.c.name)));
    const col=S.cbCol?.has(bid);
    const bk=BT[bid];
    let worst='';rs.forEach(r=>{if(r.c.retiredAt)return;const l=level(r.c,stats(r.c)).cls;if(l==='over'||(l==='warn'&&worst!=='over'))worst=l;});
    h+=`<div class="panel cbike ${col?'col':''}" style="margin-bottom:12px"><button class="cbhead" data-act="cbtog" data-id="${esc(bid)}"><span class="cbarrow">${col?'▸':'▾'}</span><b>${esc(bikeName(bid))}</b>${worst?`<span class="dot ${worst}"></span>`:''}<span class="small">${rs.length} componenti${bk?` · ${S.cper?'nel periodo: ':'bici: '}${fmtKm(bk.km)} km · ${fmtH(bk.s)} · ${nf0.format(bk.up)} m D+ · ${bk.n} ${bk.n===1?'uscita':'uscite'}`:''}</span></button>`;
    if(col){h+='</div>';continue;}
    h+=`<div class="ctab">
      <div class="crow ch"><div>Componente</div><div>Km</div><div>Ore</div><div>D+ / D−</div><div>Uscite</div><div>${rs.some(r=>isTyre(r.c))?'Forature · max senza':''}</div><div>€/h</div></div>`;
    for(const {c,st,pu} of rs){
      const cph=costPerH(c,S.cper?stats(c):st),open=S.copen===c.id;
      const det=[isTyre(c)?tyreCat(c):'',c.brand,c.model,c.width?c.width+' mm':''].filter(Boolean).join(' · ');
      h+=`<div class="crow ${c.retiredAt?'ret':''} ${open?'open':''}" data-act="copen" data-id="${esc(c.id)}"><div><div class="type">${esc(TYPE_LABEL[c.type]||'Altro')}${c.pos&&c.pos!==TYPE_LABEL[c.type]?' · '+esc(c.pos):''}${isStd(c)?'':' · <span class="altb">alt</span>'}${c.retiredAt?' · <span class="altb">archivio</span>':''}</div><b>${esc(c.name)}</b>${det?`<div class="small">${esc(det)}</div>`:''}<div class="small">${itDate(c.installedAt)} → ${c.retiredAt?itDate(c.retiredAt):'oggi'}</div></div>
        <div class="mono">${st.ready?fmtKm(st.km):'…'}</div><div class="mono">${st.ready?fmtH(st.s):'…'}</div><div class="mono">${st.ready?nf0.format(st.up)+' / '+nf0.format(st.down)+(st.miss?'*':''):'…'}</div><div class="mono">${st.ready?st.n:'…'}</div><div class="mono">${isTyre(c)?(()=>{const t=tyreStreak(c);return `${pu}${t&&t.ready?`<span class="pumax" title="Km massimi senza forare"> · ${fmtKm(t.max)} km</span>`:''}`;})():''}</div><div class="mono">${cph!=null?nf1.format(cph).replace(/^(\d+)$/,'$1,0')+' €':'—'}</div></div>`;
      if(open) h+=compRides(c);
    }
    h+='</div></div>';
  }
  return h;
}
