async function syncAll(){
  for(const id of [...new Set(S.comps.map(c=>c.bikeId))]) await syncBike(id);
}

/* ---------- stats ---------- */
/* uscite di una bici: quelle di Strava, corrette con le assegnazioni fatte a mano nell'app */
function ridesOf(bikeId){
  const base=S.rides[bikeId]; if(!base) return null;
  const ov=S.GO; if(!ov||!ov.size) return [...base.values()];
  const out=[];
  for(const it of base.values()){const o=ov.get(it[0]);if(o===undefined||o===bikeId) out.push(it);}
  for(const [id,b] of ov) if(b===bikeId&&!base.has(id)){const a=S.A.map?.get(id);if(a) out.push([id,a[1],a[3],a[4],a[5],a[5]]);}
  return out;
}
/* setup per uscita: senza scelta conta il setup standard; con una scelta contano solo i componenti selezionati */
const isStd=c=>c.standard!==false;
function mountedOn(c,rideId){
  const ov=S.RS?.get(rideId); if(!ov) return isStd(c);
  if(Array.isArray(ov)) return ov.includes(c.id);
  if(ov.on?.includes(c.id)) return true;
  if(ov.off?.includes(c.id)) return false;
  return isStd(c);
}
const activeOn=(c,d)=>c.installedAt<=d&&(!c.retiredAt||d<c.retiredAt);
function linkClosure(ids){
  const seen=new Set(ids),q=[...ids];
  while(q.length){const id=q.pop(),c=S.comps.find(x=>x.id===id);for(const l of (c?.links||[]))if(!seen.has(l)){seen.add(l);q.push(l);}}
  return seen;
}
function rideBikeAny(it){const b=rideBike(it);if(b)return b;for(const k of Object.keys(S.rides))if(S.rides[k]?.has(it[0]))return k;return null;}
/* usura in un periodo (S.cper = {lo,hi} in 'YYYY-MM-DD', hi escluso): solo le uscite in cui il componente era montato */
function statsP(c){
  const P=S.cper;if(!P) return stats(c);
  const rides=S.rides[c.bikeId];if(!rides||!S.sync[c.bikeId]) return {ready:false,km:0,s:0,up:0,down:0,n:0,miss:0};
  const lo=(c.installedAt>P.lo?c.installedAt:P.lo)+'T00:00:00',hi0=c.retiredAt&&c.retiredAt<P.hi?c.retiredAt:P.hi,hi=hi0+'T00:00:00';
  let m=0,sx=0,n=0,up=0,dn=0,miss=0;
  for(const it of ridesOf(c.bikeId)){const st=it[1];if(st>=lo&&st<hi&&mountedOn(c,it[0])){m+=it[2];sx+=it[3];up+=it[4]||0;if(it[5]==null)miss++;else dn+=it[5];n++;}}
  return {ready:true,km:m/1000,s:sx,up,down:dn,n,miss};
}
function stats(c){
  const rides=S.rides[c.bikeId];
  const baseKm=Number(c.baseKm)||0, baseS=(Number(c.baseHours)||0)*3600, bu=Number(c.baseUp)||0, bd=Number(c.baseDown)||0;
  if(!rides||!S.sync[c.bikeId]) return {ready:false,km:baseKm,s:baseS,up:bu,down:bd,n:0,miss:0};
  const lo=c.installedAt+'T00:00:00', hi=c.retiredAt?c.retiredAt+'T00:00:00':null;
  let m=0,s=0,n=0,up=0,dn=0,miss=0;
  for(const it of ridesOf(c.bikeId)){const st=it[1];if(st>=lo&&(!hi||st<hi)&&mountedOn(c,it[0])){m+=it[2];s+=it[3];up+=it[4]||0;if(it[5]==null)miss++;else dn+=it[5];n++;}}
  return {ready:true,km:baseKm+m/1000,s:baseS+s,up:bu+up,down:bd+dn,n,miss};
}
const DEF_LIFE=150;
const eur=v=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',minimumFractionDigits:v%1?2:0,maximumFractionDigits:2}).format(v);
const eurH=v=>new Intl.NumberFormat('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v)+' €/h';
function costPerH(c,st){const cost=Number(c.cost)||0,h=st.s/3600;return cost>0&&st.ready&&h>0?cost/h:null;}
function bikeCost(bikeId){
  const cs=S.comps.filter(c=>c.bikeId===bikeId);
  let tot=0,act=0,arch=0,n=0;
  for(const c of cs){const v=Number(c.cost)||0;if(v>0){n++;tot+=v;if(c.retiredAt)arch+=v;else act+=v;}}
  let h=null;const rides=S.rides[bikeId];
  if(rides&&S.sync[bikeId]){h=0;for(const it of ridesOf(bikeId))h+=it[3];h/=3600;}
  return {tot,act,arch,n,h,perH:h&&tot?tot/h:null,count:cs.length};
}
function firstDayBtn(bikeId,field){
  const known=S.first[bikeId];
  return `<p style="margin:-4px 0 12px"><button type="button" class="linkbtn" data-mact="firstday" data-bike="${esc(bikeId)}" data-field="${field}">📅 Dal primo giorno della bici${known?' ('+itDate(known)+')':''}</button><br><span class="small">Puoi scegliere qualsiasi data passata: l’app recupera da Strava tutte le uscite da quel giorno.</span></p>`;
}
async function firstRide(bikeId){
  if(S.first[bikeId]) return S.first[bikeId];
  const r=await strava('search_activities',{bike_id:bikeId,first:1,sort_field:'START_DATE',sort_descending:false});
  const d=r?.activities?.[0]?.start_local?.slice(0,10)||null;
  if(d) S.first[bikeId]=d;
  return d;
}
const WSLOTS=[
  {k:'cp',side:'post',type:'cerchio',pos:'Cerchio posteriore',label:'Cerchio'},
  {k:'gp',side:'post',type:'pneumatico',pos:'Pneumatico posteriore',label:'Pneumatico'},
  {k:'dp',side:'post',type:'dischi',pos:'Disco posteriore',label:'Disco'},
  {k:'pp',side:'post',type:'pacco',pos:'Pacco pignoni',label:'Pacco pignoni'},
  {k:'ca',side:'ant',type:'cerchio',pos:'Cerchio anteriore',label:'Cerchio'},
  {k:'ga',side:'ant',type:'pneumatico',pos:'Pneumatico anteriore',label:'Pneumatico'},
  {k:'da',side:'ant',type:'dischi',pos:'Disco anteriore',label:'Disco'}];
/* indovina quale componente standard già esistente occupa la stessa posizione */
function guessStdFor(sl,cs){
  const side=sl.side==='post'?/\bpost/i:/\bant/i;
  const typeOk=c=>c.type===sl.type||(sl.type==='pneumatico'&&/pneu|gomm|copert|tubeless/i.test(c.name||''))||(sl.type==='cerchio'&&/cerch|ruot/i.test(c.name||''));
  return cs.find(c=>isStd(c)&&c.pos===sl.pos)||cs.find(c=>isStd(c)&&!c.pos&&typeOk(c)&&(sl.type==='pacco'||side.test(c.name||'')))||null;
}
function lifeStats(ch){
  if(!ch.lifeFrom){const st=stats(ch);return {ready:st.ready,h:st.s/3600,from:ch.installedAt};}
  const rides=S.rides[ch.bikeId];
  if(!rides||!S.sync[ch.bikeId]) return {ready:false,h:0,from:ch.lifeFrom.slice(0,10)};
  let s=0;for(const it of ridesOf(ch.bikeId)) if(it[1]>=ch.lifeFrom&&(!ch.retiredAt||it[1]<ch.retiredAt)&&mountedOn(ch,it[0])) s+=it[3];
  return {ready:true,h:s/3600,from:ch.lifeFrom.slice(0,10)};
}
const mainChain=cs=>cs.find(c=>c.type==='catena'&&isStd(c))||cs.find(c=>c.type==='catena');
function waxInfo(cs){
  const ch=mainChain(cs); if(!ch) return null;
  const ls=lifeStats(ch); if(!ls.ready) return null;
  const max=Number(ch.lifeMaxH)||DEF_LIFE,left=max-ls.h,pct=Math.max(0,Math.min(1,left/max));
  return {left,pct,col:pct<=.2?'var(--warn)':'var(--accent)'};
}
const DEF_SEAL=4;
function addMonths(ds,n){const d=new Date(ds+'T12:00:00');const day=d.getDate();d.setMonth(d.getMonth()+n);if(d.getDate()<day)d.setDate(0);return fmtDateObj(d);}
const dayDiff=(a,b)=>Math.round((Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10))-Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10)))/864e5);
function sealInfo(bikeId){return sealCalc(S.bikeCfg[bikeId]);}
function sealCalc(cfg){
  if(!cfg?.sealFrom) return null;
  const months=Number(cfg.sealMonths)||DEF_SEAL, end=addMonths(cfg.sealFrom,months);
  const total=Math.max(1,dayDiff(cfg.sealFrom,end)), left=dayDiff(today(),end), pct=Math.max(0,Math.min(1,left/total));
  return {from:cfg.sealFrom,months,end,total,left,pct};
}
/* lattice: un contatore per bici, o per ogni set di ruote se la bici ne ha più di uno; ognuno si può dividere in anteriore e posteriore */
function sealHold(bikeId,set){
  const cfg=S.bikeCfg[bikeId]||{};
  if(!set) return cfg;
  if(cfg.seals?.[set]) return cfg.seals[set];
  /* dati vecchi: il lattice stava sui cerchi del set */
  const list=wheelSets(S.comps.filter(c=>c.bikeId===bikeId&&!c.retiredAt)).get(set)||[];
  const pick=pos=>{const c=list.find(x=>x.pos===pos&&x.sealFrom);return c?{sealFrom:c.sealFrom,sealMonths:c.sealMonths||DEF_SEAL}:null;};
  const a=pick('Cerchio anteriore'),p=pick('Cerchio posteriore');
  if(a&&p&&(a.sealFrom!==p.sealFrom||a.sealMonths!==p.sealMonths)) return {sealSplit:true,sealAnt:a,sealPost:p};
  return a||p||{};
}
const sealCfg=(h,side)=>side?(h[side==='ant'?'sealAnt':'sealPost']||{}):h;
function sealSave(bikeId,set,patch){
  const cfg=S.bikeCfg[bikeId]||{};
  if(!set) return S.db.doc('bikes/'+bikeId).set({...cfg,...patch});
  return S.db.doc('bikes/'+bikeId).set({...cfg,seals:{...(cfg.seals||{}),[set]:{...sealHold(bikeId,set),...patch}}});
}
function sealSaveCnt(bikeId,set,side,f){
  if(!side) return sealSave(bikeId,set,f);
  const k=side==='ant'?'sealAnt':'sealPost';
  return sealSave(bikeId,set,{[k]:{...(sealHold(bikeId,set)[k]||{}),...f}});
}
const sealLbl=m=>[m.set,m.side==='ant'?'anteriore':m.side==='post'?'posteriore':''].filter(Boolean).map(x=>esc(x)+' · ').join('');
function sealCnt(bid,set,side){
  const si=sealCalc(sealCfg(sealHold(bid,set),side));
  const da=`data-id="${esc(bid)}" data-set="${esc(set||'')}" data-side="${side||''}"`;
  const lab=side?`<strong>${side==='ant'?'Anteriore':'Posteriore'}</strong> `:'';
  if(!si) return `<div class="sl-cnt"><div class="life-top"><div>${lab}<span class="small">Contatore non avviato.</span></div><button class="btn ghost" data-act="sealReset" ${da}>Avvia contatore</button></div></div>`;
  const cls=si.left<=0?'over':si.pct<=.2?'warn':'';
  const gg=n=>n===1?'1 giorno':nf0.format(n)+' giorni';
  return `<div class="sl-cnt ${cls}">
    <div class="life-top"><div>${lab}<span class="small">messo il <button class="linkbtn" data-act="sealEdit" ${da} title="Cambia la data di inizio">${itDate(si.from)} ✎</button> · durata ${si.months} ${si.months===1?'mese':'mesi'}</span></div>
      <div class="life-act"><button class="btn ghost" data-act="sealMonths" ${da}>Cambia durata</button><button class="btn ghost" data-act="sealReset" ${da}>Lattice rinnovato</button></div></div>
    <div class="life-bar" role="meter" aria-valuemin="0" aria-valuemax="${si.total}" aria-valuenow="${Math.max(0,si.left)}" aria-label="Giorni rimasti al lattice"><i style="width:${(si.pct*100).toFixed(1)}%"></i></div>
    <div class="life-num">${si.left>0
      ?`<b>${gg(si.left)} rimasti</b><span>scade il ${itDate(si.end)} · ${nf0.format(si.pct*100)}% residuo</span>`
      :`<b>Da rinnovare: scaduto da ${gg(-si.left)}</b><span>era da rinnovare il ${itDate(si.end)}</span>`}</div>
  </div>`;
}
function sealTog(bid,set){
  const da=`data-id="${esc(bid)}" data-set="${esc(set||'')}"`;
  return sealHold(bid,set).sealSplit?`<button class="btn ghost" data-act="sealJoin" ${da}>Unisci in un contatore</button>`:`<button class="btn ghost" data-act="sealSplit" ${da}>Dividi anteriore / posteriore</button>`;
}
const sealCnts=(bid,set)=>sealHold(bid,set).sealSplit?sealCnt(bid,set,'ant')+sealCnt(bid,set,'post'):sealCnt(bid,set,'');
function sealBar(b,cs){
  const m=cs?wheelSets(cs):new Map();
  if(m.size<2) return `<div class="life"><div class="life-top"><div><strong>Lattice</strong></div>${sealTog(b.id,null)}</div>${sealCnts(b.id,null)}</div>`;
  const sets=[...m].sort((x,y)=>y[1].every(isStd)-x[1].every(isStd));
  let h=`<div class="life"><div class="life-top"><div><strong>Lattice</strong> <span class="small">un contatore per ogni set di ruote</span></div></div>`;
  for(const [k,list] of sets) h+=`<div class="sl-set"><div class="sl-head"><b>${esc(k)}</b>${list.every(isStd)?' <span class="altb">standard</span>':''}<span style="flex:1"></span>${sealTog(b.id,k)}</div>${sealCnts(b.id,k)}</div>`;
  return h+'</div>';
}
const isWheel=c=>c.type==='cerchio'||(c.type==='altro'&&/cerch|ruot/i.test(c.name||''));
/* set di ruote della bici (nome “… · Set X” sui pezzi in posizione ruota) + bottone per renderne uno lo standard */
const WPOS=new Set(WSLOTS.map(x=>x.pos));
function wheelSets(cs){const m=new Map();for(const c of cs){if(!WPOS.has(c.pos))continue;const i=String(c.name||'').lastIndexOf(' · ');if(i<0)continue;const k=c.name.slice(i+3).trim();if(!k)continue;(m.get(k)||m.set(k,[]).get(k)).push(c);}return m;}
function wheelSetsBox(cs){
  const m=wheelSets(cs);if(m.size<2)return '';
  let h=`<div class="life"><div class="life-top"><div><strong>Set di ruote</strong> <span class="small">lo standard conta in tutte le uscite, gli altri solo dove li scegli con 🔧</span></div></div>`;
  for(const [k,list] of m){const std=list.every(isStd),part=!std&&list.some(isStd);
    h+=`<div class="wrow"><div class="wname">${esc(k)} <span class="small">· ${list.length} pezzi</span></div><div class="small" style="flex:1">${std?'<b>⭐ Standard</b>':part?'in parte standard':'alternativo'}</div><button class="btn ghost" data-act="wsetRen" data-v="${esc(k)}">Rinomina</button>${std?'':`<button class="btn ghost" data-act="wsetStd" data-v="${esc(k)}">⭐ Rendi questo set standard</button>`}</div>`;}
  return h+'</div>';
}
function chainBar(cs){
  const ch=mainChain(cs);
  if(!ch) return `<div class="life"><div class="life-top"><div><strong>Cera catena</strong> <span class="small">Nessuna catena in uso su questa bici.</span></div><button class="btn ghost" data-act="add">+ Aggiungi catena</button></div></div>`;
  const max=Number(ch.lifeMaxH)||DEF_LIFE, ls=lifeStats(ch);
  const left=max-ls.h, pct=Math.max(0,Math.min(1,left/max));
  const cls=!ls.ready?'':left<=0?'over':pct<=.2?'warn':'';
  return `<div class="life ${cls}">
    <div class="life-top"><div><strong>Cera catena</strong> <span class="small">${esc(ch.name)} · contatore dal <button class="linkbtn" data-act="lifeEdit" data-id="${esc(ch.id)}" title="Cambia la data di inizio">${itDate(ls.from)} ✎</button></span></div>
      <div class="life-act"><button class="btn ghost" data-act="lifeMax" data-id="${esc(ch.id)}">Cambia massimo</button><button class="btn ghost" data-act="lifeReset" data-id="${esc(ch.id)}">Azzera contatore</button></div></div>
    <div class="life-bar" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.max(0,left).toFixed(1)}" aria-label="Ore rimaste alla cera della catena"><i style="width:${ls.ready?(pct*100).toFixed(1):0}%"></i></div>
    <div class="life-num">${ls.ready
      ?`<b>${left>0?fmtH(left*3600)+' rimaste':'Da ricerare: superata di '+fmtH(-left*3600)}</b><span>${fmtH(ls.h*3600)} usate su ${nf0.format(max)} h · ${nf0.format(pct*100)}% di cera residua</span>`
      :'<b>…</b><span>sto leggendo le uscite</span>'}</div>
  </div>`;
}
function level(c,st){
  let p=0;
  if(c.thrKm) p=Math.max(p,st.km/c.thrKm);
  if(c.thrH) p=Math.max(p,st.s/3600/c.thrH);
  return {p,cls:p>=1?'over':p>=.8?'warn':''};
}

/* ---------- render ---------- */
function render(){
  actPurge();
  const r=route();
  const nArch=S.comps.filter(c=>c.retiredAt).length;
  $tabs.innerHTML=`<a href="#attivita" class="${r==='statistiche'||r==='uscita'?'on':''}">Attività</a><a href="#bici" class="${r==='bici'?'on':''}">Bici</a><a href="#potenza" class="${r==='potenza'?'on':''}">Record</a>${window.__ck?`<a href="#analisi" class="${r==='analisi'?'on':''}">Analisi</a>`:''}${window.__ck?`<a href="#salute" class="${r==='salute'?'on':''}">Salute</a>`:''}`;
  lyTabs();hdTools(r);
  document.body.classList.toggle('mwpage',r==='uscita'||r==='analisi');document.body.classList.toggle('actpage',r==='statistiche');
  if(r==='pma'){S.D.html='';pmaShow();return;}
  if(r==='uscita'||r==='analisi'){const html=r==='analisi'?viewAnalisi():viewActivity();if(html===S.D.html&&$main.firstChild)return;S.D.html=html;const ae=document.activeElement,fk=ae&&$main.contains(ae)?(ae.dataset.chg||ae.dataset.inp||ae.id):null,fp=ae?.dataset?.p,fi=ae?.dataset?.i,fv=fk?ae.value:null;const mwsv=mwScroll();$main.innerHTML=html;mwAfter(mwsv);if(r==='uscita')pmaTabAfter();if(fk){const el=fp?$main.querySelector(`[data-chg="${fk}"][data-p="${fp}"]`):fi!=null?$main.querySelector(`[data-chg="${fk}"][data-i="${fi}"]`):$main.querySelector(`[data-chg="${fk}"],[data-inp="${fk}"],#${CSS.escape(fk)}`);if(el){if(fv!=null&&'value' in el)el.value=fv;el.focus();try{el.setSelectionRange(fv.length,fv.length);}catch(x){}}}
    if(S.D.cur!=null){const D0=S.D.cache.get(actIdFromHash()),D=D0&&(r==='uscita'||r==='analisi')?dView(D0):D0;if(D?.bi&&S.D.cur<D.bi.length)dShow(D,S.D.cur,S.D.curF);}return;}
  S.D.html='';
  $main.innerHTML=(S.DLA?.st?.warn?`<div class="bar" style="background:#e5484d;color:#fff;font-weight:600">⚠️ ${esc(S.DLA.st.warn)}</div>`:'')+(r==='profilo'?viewProfile():r==='dati'?viewData():r==='bici'?viewBikePage(nArch):r==='potenza'?viewRecord():r==='salute'&&typeof viewHealth==='function'?viewHealth():viewStats());
  try{lyApply();}catch(e){console.warn('layout',e);}
}
function topNotices(){
  let h='';
  if(!S.ready) return '<div class="skel">Caricamento…</div>';
  if(!S.db) h+=`<div class="notice bad"><p>Non riesco a salvare i componenti: apri la pagina su claude.ai con il tuo account.</p></div>`;
  else if(S.dbErr) h+=`<div class="notice bad"><p>${esc(S.dbErr)}</p></div>`;
  if(S.bikesErr) h+=`<div class="notice ${needsOk(S.bikesErr)?'':'bad'}"><p>${errMsg(S.bikesErr)}</p>${S.bikesErr.code!=='no_mcp'?`<p><button class="btn primary" data-act="grant">${needsOk(S.bikesErr)?'Consenti accesso a Strava':'Riprova'}</button></p>`:''}</div>`;
  return h;
}
function bikeName(id){return (S.bikeCfg[id]?.alias||'').trim()||S.bikes.find(b=>b.id===id)?.name||'Bici non più su Strava';}
function viewBikes(){
  let h=topNotices(); if(!S.ready) return h;
  if(S.bikesLoading&&!S.bikes.length) return h+'<div class="skel">Leggo le bici da Strava…</div>';
  if(!S.bikes.length&&!S.bikesErr) return h+'<div class="empty"><h3>Nessuna bici su Strava</h3><p>Aggiungi le bici nel tuo equipaggiamento Strava, poi ricarica.</p></div>';
  if(!S.bikes.length) return h;
  const active=c=>!c.retiredAt;
  const hid=b=>!!S.bikeCfg[b.id]?.hidden;
  const list=S.bikes.filter(b=>S.showRetired||(!hid(b)&&(!b.retired||S.comps.some(c=>c.bikeId===b.id&&active(c))))||(b.id===S.sel&&!hid(b)));
  h+='<div class="chips">'+list.map(b=>{
    const cs=S.comps.filter(c=>c.bikeId===b.id&&active(c));
    let worst='';cs.forEach(c=>{const l=level(c,stats(c)).cls;if(l==='over'||(l==='warn'&&worst!=='over'))worst=l;});
    const wx=waxInfo(cs);
    const fill=wx?`style="background:${wx.left<=0?`color-mix(in srgb,var(--bad) 30%,var(--card))`:`linear-gradient(90deg,color-mix(in srgb,${wx.col} 32%,var(--card)) ${(wx.pct*100).toFixed(1)}%,var(--card) ${(wx.pct*100).toFixed(1)}%)`}" title="Cera catena: ${wx.left>0?esc(fmtH(wx.left*3600))+' rimaste ('+nf0.format(wx.pct*100)+'%)':'da ricerare'}"`:'';
    return `<button class="chip ${b.id===S.sel?'on':''} ${b.retired||hid(b)?'retired':''}" data-act="sel" data-id="${esc(b.id)}" ${fill}>${worst?`<span class="dot ${worst}"></span>`:''}${esc(bikeName(b.id))}${wx?` <small>${wx.left>0?nf0.format(wx.pct*100)+'%':'cera!'}</small>`:cs.length?` <small>${cs.length}</small>`:''}</button>`;
  }).join('')+'</div>';
  const nRet=S.bikes.filter(b=>b.retired&&!hid(b)).length,nHid=S.bikes.filter(hid).length;
  if(nRet||nHid) h+=`<label class="toggle"><input type="checkbox" data-act="toggleRet" ${S.showRetired?'checked':''}> Mostra anche ${[nRet?`le bici ritirate su Strava (${nRet})`:'',nHid?`le bici nascoste (${nHid})`:''].filter(Boolean).join(' e ')}</label>`;
  if(!list.some(x=>x.id===S.sel)) S.sel=list[0]?.id||null;
  const b=S.bikes.find(x=>x.id===S.sel); if(!b) return h;
  const cs=S.comps.filter(c=>c.bikeId===b.id&&active(c)).sort((x,y)=>(isStd(y)-isStd(x))||(x.order??99)-(y.order??99)||String(x.name).localeCompare(y.name));
  const sy=S.syncing[b.id], se=S.syncErr[b.id], meta=S.sync[b.id];
  const bc=S.bikeCfg[b.id]||{};
  h+=`<div class="bike-head"><div><h2>${esc(bikeName(b.id))} <button class="linkbtn" data-act="bikeInfo" data-id="${esc(b.id)}" title="Nome, taglia e anno">✎</button></h2><div class="meta">${[bc.category?esc(bc.category):'',bc.year?'Anno '+esc(bc.year):'',bc.size?'Taglia '+esc(bc.size):'',bc.alias&&bc.alias.trim()!==b.name?'Su Strava: '+esc(b.name):''].filter(Boolean).map(x=>x+' · ').join('')}${b.frame&&!bc.category?esc(b.frame)+' · ':''}${(()=>{const r=ridesOf(b.id);if(!r)return fmtKm(b.total)+' km totali su Strava';let m=0,t=0,u=0,d=0;for(const it of r){m+=it[2]||0;t+=it[3]||0;u+=it[4]||0;d+=it[5]||0;}return `Totale: <b>${fmtKm(m/1000)} km</b> · <b>${esc(fmtH(t))}</b> · D+ <b>${nf0.format(u)} m</b> · D− <b>${nf0.format(d)} m</b>`;})()}${b.retired?' · ritirata su Strava':''}${hid(b)?' · nascosta':''} · <button class="linkbtn" data-act="hideBike" data-id="${esc(b.id)}">${hid(b)?'Mostra di nuovo tra le bici':'Nascondi questa bici'}</button></div>${(()=>{const bc=bikeCost(b.id);return bc.tot?`<div class="meta">Spesa componenti <b>${eur(bc.tot)}</b>${bc.arch?` (${eur(bc.act)} in uso, ${eur(bc.arch)} in archivio)`:''}${bc.perH?` · <b>${eurH(bc.perH)}</b> di pedalata`:''}</div>`:'';})()}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${cs.length?`<button class="btn" data-act="sync" data-id="${esc(b.id)}" ${sy?'disabled':''}>↻ Aggiorna</button><button class="btn" data-act="starter">+ Componenti base</button><button class="btn" data-act="wheelset">+ Set ruote</button>`:''}<button class="btn primary" data-act="add">+ Aggiungi componente</button></div></div>`;
  h+='<div class="bar">';
  if(sy) h+=sy.phase==='disl'?`Calcolo il dislivello negativo dai profili altimetrici… ${sy.done}/${sy.total} uscite`:`Leggo le uscite da Strava… ${sy.n} trovate`;
  else if(se&&isRate(se)) h+=`<span style="color:var(--warn)">⏸ ${se.phase==='disl'?'Dislivello negativo in pausa. ':''}${errMsg(se)}</span>`;
  else if(se&&se.phase==='disl') h+=`<span style="color:var(--warn)">Dislivello negativo calcolato solo in parte: ${needsOk(se)?'serve il tuo permesso per leggere i profili altimetrici.':'Strava non ha risposto. Riprova più tardi, riparte da dove si è fermato.'}</span> <button class="btn" data-act="sync" data-id="${esc(b.id)}">${needsOk(se)?'Consenti e riprova':'Riprova'}</button>`;
  else if(se) h+=`<span style="color:var(--bad)">${errMsg(se)}</span>${needsOk(se)?` <button class="btn" data-act="sync" data-id="${esc(b.id)}">Consenti e riprova</button>`:''}`;
  else if(meta?.syncedAt) h+=`Aggiornato il ${new Date(meta.syncedAt).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})} · <button class="btn ghost" data-act="full" data-id="${esc(b.id)}">Ricalcola da zero</button>`;
  if(S.dl&&S.comps.length) h+=`<span style="flex:1"></span><button class="btn ghost" data-act="expComp">⤓ Esporta componenti (CSV)</button>`;
  h+='</div>';
  if(!cs.length){
    h+=sealBar(b);
    h+=`<div class="empty"><h3>Nessun componente in uso su questa bici</h3><p>Parti dai componenti base o aggiungine uno a mano.</p>
      <button class="btn primary" data-act="starter">Aggiungi i componenti base</button>
      <p class="small" style="margin-top:10px">${esc(baseList().map(x=>x.name).join(' · '))}</p></div>`;
    return h;
  }
  h+=chainBar(cs)+sealBar(b,cs)+wheelSetsBox(cs);
  h+=`<div class="bar" style="margin:4px 0 0"><span style="flex:1"></span><div class="seg mini"><button class="${S.cmini?'':'on'}" data-act="cmini" data-v="0">▦ Schede</button><button class="${S.cmini?'on':''}" data-act="cmini" data-v="1">☰ Compatte</button></div></div>`;
  h+=S.cmini?'<div class="cmlist">'+cs.map(c=>S.cmOpen?.has(c.id)?`<div class="cmopen">${card(c)}<button class="linkbtn" data-act="cmtog" data-id="${esc(c.id)}">▴ Riduci</button></div>`:cardMini(c)).join('')+'</div>':'<div class="grid">'+cs.map(card).join('')+'</div>';
  return h;
}

/* testata: "+" per aggiungere un'uscita da file e, nella pagina Attività, stato/aggiorna/esporta/personalizza come bottoni rotondi */
function hdTools(r){
  const ht=document.getElementById('hdtools'),hp=document.getElementById('hdplus');if(!ht||!hp)return;
  const p=window.__ck&&S.db?'<button class="hplus" data-act="ufnew" title="Aggiungi un’uscita da file (GPX, FIT, TCX)" aria-label="Aggiungi uscita da file"><span>+</span></button>':'';
  if(hp.innerHTML!==p)hp.innerHTML=p;
  let t='';const A=S.A;
  if(r==='statistiche'&&S.db&&A.map?.size){
    const busy=!!(A.sync||S.G?.job||S.P?.job),when=A.meta?.syncedAt?new Date(A.meta.syncedAt).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
    t+=`<button class="hdpill hdtx ${busy?'busy':''}" data-act="dsSync" ${busy?'disabled':''} title="${when?'Ultimo controllo '+esc(when.replace(',',''))+' · ':''}Controlla subito se ci sono nuove uscite su Strava">${busy?'Controllo…':'Controlla nuove uscite su Strava'}</button>`;
    if(S.dl)t+='<button class="hdic" data-act="expActs" title="Esporta le uscite (CSV)" aria-label="Esporta uscite CSV">⤓</button>';
    t+='<a class="hdpill hdtx" href="#dati">Dati e backup</a>';
    if(window.PMA)t+='<a class="hdpill hdtx" href="#pma" title="Confronta due misuratori di potenza (due file)">Analisi misuratore</a>';
    if(window.__ck&&!S.K?.off)t+=`<button class="hdpill hdtx" data-act="wkskip" title="Da quale giorno leggere gli allenamenti del calendario intervals.icu">📅 Piano intervals${S.WS.to?'':' (in pausa)'}</button>`;
    if(typeof homeCards==='function')t+=`<button class="hdic ${S.homeEdit?'on':''}" data-act="homeedit" title="${S.homeEdit?'Fatto':'Personalizza la pagina'}" aria-label="Personalizza">${S.homeEdit?'✓':'✎'}</button>`;
  }
  if(r==='salute'&&window.__ck&&S.H){const H=S.H,busy=!!H.proc,when=H.meta?.last?new Date(H.meta.last).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(',',''):'';
    t+=`<button class="hdpill ${busy?'busy':''}" data-act="hproc" title="Ultimi dati arrivati dall’iPhone · tocca per controllare"><i></i><span class="hdw">${busy?'Elaboro…':when?esc(when):'Nessun dato ancora'}</span><b>↻</b></button>`;
    t+='<a class="hdpill hdtx" href="#profilo">👤 Profilo</a><button class="hdpill hdtx" data-act="hgoals">◎ Obiettivi</button><button class="hdpill hdtx" data-act="hweight">+ Peso</button><button class="hdpill hdtx" data-act="hsetup">Come collegare l’iPhone</button>';}
  if(ht.innerHTML!==t)ht.innerHTML=t;
}
/* i bottoni della testata usano gli stessi comandi della pagina */
document.querySelector('.top')?.addEventListener('click',e=>{const b=e.target.closest('#hdtools [data-act],#hdplus [data-act]');if(!b)return;e.preventDefault();
  const x=document.createElement('button');x.type='button';x.hidden=true;Object.assign(x.dataset,b.dataset);$main.appendChild(x);x.click();x.remove();});
/* mobile: il tema va nel menu a tendina; ⋯ apre/chiude i comandi */
(()=>{const mq=matchMedia('all'),th=document.getElementById('thm'),dr=document.getElementById('hddrop');
  const fit=()=>{if(!th||!dr)return;const to=mq.matches?dr:document.body;if(th.parentNode!==to)to.appendChild(th);};
  fit();mq.addEventListener?.('change',fit);})();
/* tocco in qualsiasi punto della riga di un'uscita = apre il dettaglio */
document.addEventListener('click',e=>{const r=e.target.closest('.arow2,.acard');if(!r||e.defaultPrevented||e.target.closest('a,button,input,select,textarea,label,[data-act]'))return;
  if(getSelection&&String(getSelection()).length)return;const l=r.querySelector('a.alink[data-act="openAct"]');if(l)l.click();});
document.addEventListener('click',e=>{const B=document.body.classList;
  if(e.target.closest('#hdmore')){B.toggle('hdopen');return;}
  if(e.target.closest('.tbtog')){B.toggle('tbopen');return;}
  if(e.target.closest('#hddrop [data-act]')||!e.target.closest('.top'))B.remove('hdopen');
  if(e.target.closest('.tbmore [data-act]')||!e.target.closest('.tbmore'))B.remove('tbopen');});
addEventListener('hashchange',()=>document.body.classList.remove('hdopen','tbopen'));
