/* ---------- statistiche: calcoli ---------- */
/* tipi di attività per il filtro */
const BSUBT=[['strada','Strada',['Ride','Velomobile','Handcycle']],['gravel','Gravel',['GravelRide']],['mtb','MTB',['MountainBikeRide']],['ebike','E-bike',['EBikeRide','EMountainBikeRide']],['virtuale','Virtuale / rulli',['VirtualRide']]];
const AGRP=[['corsa','Corsa',['Run','TrailRun','VirtualRun']],['camminata','Camminata',['Walk']],['escursione','Escursione',['Hike','Snowshoe']],['palestra','Palestra',['WeightTraining','Workout','Crossfit','Yoga','Pilates','HighIntensityIntervalTraining','Elliptical','StairStepper','RockClimbing']],['nuoto','Nuoto',['Swim']]];
function actGroup(sp){if(CYC.has(sp)){const b=BSUBT.find(x=>x[2].includes(sp));return ['bici','b:'+(b?b[0]:'strada')];}const g=AGRP.find(x=>x[2].includes(sp));return [g?g[0]:'altro',null];}
function inFilter(it){
  const sel=S.cal.sel||[];if(!sel.length) return true;
  const [g,b]=actGroup(it[2]);
  return sel.includes(g)||(b&&sel.includes(b));
}
function actSearchHit(it,q){
  const src=String(it[0]).startsWith('w_')?'apple watch':String(it[0]).startsWith('k_')?'karoo':String(it[0]).startsWith('u_')?'file '+(S.U?.files.get(it[0])?.file||''):'strava'+(window.__ck&&typeof karooIdx==='function'&&S.K?.doc&&karooIdx().byStrava.has(String(it[0]))?' karoo':'');
  const bk=CYC.has(it[2])?bikeName(bikeKey(it)||''):'';
  const wn=CYC.has(it[2])&&S.WKN?S.WKN.get(it[1].slice(0,10))||'':'';/* nome dell'allenamento del calendario intervals.icu */
  const txt=[it[6],it[8],SPORT_IT[it[2]]||it[2],bk,src,itDate(it[1].slice(0,10)),wn].join(' ').toLowerCase();
  return q.split(/\s+/).filter(Boolean).every(w=>txt.includes(w));
}
/* filtro min / max: distanza (km), dislivello (m), ore in movimento; solo in memoria */
const RNG=[['km','Distanza (km)',it=>it[3]/1000],['d','Dislivello (m)',it=>it[5]],['h','Ore',it=>it[4]/3600]];
function rngNum(v){const t=String(v||'').trim().replace(',','.');if(!t)return null;const m=t.match(/^(\d+):([0-5]?\d)$/);const n=m?+m[1]+m[2]/60:Number(t);return Number.isFinite(n)?n:null;}
function rngCount(){const r=S.cal.rng||{};return RNG.filter(([k])=>rngNum(r[k+'0'])!=null||rngNum(r[k+'1'])!=null).length;}
function rngPass(it){const r=S.cal.rng||{};return RNG.every(([k,,f])=>{const lo=rngNum(r[k+'0']),hi=rngNum(r[k+'1']),v=Number(f(it))||0;return (lo==null||v>=lo)&&(hi==null||v<=hi);});}
/* ordine delle attività in elenco (solo in memoria): senza scelta resta quello per data */
const ORD=[['data','Data'],['km','Distanza'],['sal','Dislivello'],['t','Durata']];
const ordOn=()=>{const o=S.cal.ord;return !!o&&(o.k!=='data'||o.asc);};
function actOrder(list,dflt){
  if(!ordOn())return dflt?list:list.reverse();
  const {k,asc}=S.cal.ord,f={data:null,km:it=>it[3],sal:it=>it[5],t:it=>it[4]}[k];
  return list.sort((a,b)=>(f?(Number(f(a))||0)-(Number(f(b))||0):a[1]<b[1]?-1:a[1]>b[1]?1:0)*(asc?1:-1));
}
function ordBox(){const o=S.cal.ord||{k:'data',asc:false},opt=(v,l,c)=>`<option value="${v}" ${v===c?'selected':''}>${l}</option>`;
  return `<div class="pfrow" style="flex-wrap:wrap;gap:8px"><span class="small">Ordina per</span><select class="sel" data-actord="k" aria-label="Ordina per">${ORD.map(([v,l])=>opt(v,l,o.k)).join('')}</select><select class="sel" data-actord="asc" aria-label="Verso">${opt('0',o.k==='data'?'Dal più recente':'Dal più grande',o.asc?'1':'0')}${opt('1',o.k==='data'?'Dal più vecchio':'Dal più piccolo',o.asc?'1':'0')}</select></div>`;}
document.addEventListener('change',e=>{const k=e.target?.dataset?.actord;if(!k)return;const o=S.cal.ord||{k:'data',asc:false};if(k==='k')o.k=e.target.value;else o.asc=e.target.value==='1';S.cal.ord=o;S.listMax=100;if(ordOn()&&S.cal.view!=='giorno')S.cal.mode='lista';render();});
function rngBox(){const r=S.cal.rng||{};const inp=(k,l)=>`<input class="sel" type="text" inputmode="${k[0]==='h'?'text':'decimal'}" data-inp="rng" data-k="${k}" value="${esc(r[k]||'')}" placeholder="${l}" aria-label="${l}">`;
  return `<div class="rngbox">${RNG.map(([k,l])=>`<span class="small">${l}</span>${inp(k+'0','Min')}${inp(k+'1','Max')}`).join('')}</div>${rngCount()?'<div class="pfrow"><button class="btn ghost" data-act="rngx">Azzera min / max</button></div>':''}`;}
/* filtro allenamento: con / senza / per tipo (piano intervals.icu o tipo riconosciuto) */
function wkAllEv(){return wkList('2015-01-01',addDays(today(),2));}
const AK_TRAIN=/^(Steady|Over|VO2|Anaer)/;
function isTrain(it,ev){return CYC.has(it[2])&&(!!wkOf(it,ev)||AK_TRAIN.test(akOf(it)));}
function wkPass(it,ev){const w=S.cal.wk||'';if(w==='si')return isTrain(it,ev);if(w==='no')return CYC.has(it[2])&&!isTrain(it,ev);if(w.startsWith('k:'))return akOf(it)===w.slice(2);return true;}
function wkChips(){
  const v=S.cal.wk||'',ev=wkAllEv();acts();const cnt=new Map();let yes=0,no=0;
  for(const it of S.A.base||[]){if(!CYC.has(it[2]))continue;const k=akOf(it);if(k)cnt.set(k,(cnt.get(k)||0)+1);if(isTrain(it,ev))yes++;else no++;}
  const ch=(k,l,n)=>`<button class="tchip ${v===k?'on':''}" data-act="wksel" data-v="${k}">${esc(l)}${n!=null?` <small>${n}</small>`:''}</button>`;
  return `<div class="tchips"><span class="small" style="align-self:center">Allenamento</span>${ch('','Tutte')}${ch('si','Con',yes)}${ch('no','Senza',no)}${AK_OPTS.filter(o=>o!=='Nessuno'&&cnt.has(o)).map(o=>ch('k:'+o,o,cnt.get(o))).join('')}${wkScanBtn()}</div>`;
}
/* «Esamina le uscite»: riconosce gli allenamenti dai lap di tutte le uscite in bici */
function wkScanBtn(){const J=S.WSC;if(J?.run)return `<span class="small" style="align-self:center">Esamino le uscite: ${J.done}/${J.total}${J.msg?' · '+esc(J.msg):''}</span><button class="tchip" data-act="wkscan" data-v="stop">Ferma</button>`;
  const n=wkScanTodo().length,er=J?.err?`<span class="small down" style="align-self:center">${J.err.code==='day'?'Fermo: oggi ho usato già 600 richieste Strava su 1000. Riprendi domani.':isRate(J.err)?'Strava: limite raggiunto, riprova tra 15 minuti.':esc(J.err.message||'Errore')}</span>`:'';
  return n?`<button class="tchip" data-act="wkscan" title="Riconosce gli allenamenti dai lap delle uscite non ancora esaminate">Esamina le uscite <small>${n}</small></button>${er}`:er;
}
function typeChips(){
  const c=S.cal,sel=c.sel||[],all=S.A.map?[...S.A.map.values()]:[];const have=new Set();all.forEach(it=>{const [g,b]=actGroup(it[2]);have.add(g);if(b)have.add(b);});
  if(window.__ck&&S.H?.works?.size)for(const w of S.H.works.values()){const [g,b]=actGroup(w.sport);have.add(g);if(b)have.add(b);}
  const chip=(k,l)=>`<button class="tchip ${sel.includes(k)?'on':''}" data-act="tsel" data-v="${k}">${l}</button>`;
  let h=`<div class="tchips"><button class="tchip ${!sel.length?'on':''}" data-act="tsel" data-v="">Tutte</button>`;
  h+=`<span class="tgrp">${chip('bici','🚲 Bici')}<button class="tchip tsub ${c.bsubOpen?'on':''}" data-act="tsubopen" title="Scegli il tipo di bici">▾</button></span>`;
  AGRP.forEach(([k,l])=>{if(have.has(k))h+=chip(k,l);});if(have.has('altro'))h+=chip('altro','Altro');
  h+='</div>';
  if(c.bsubOpen) h+=`<div class="tchips sub">${BSUBT.filter(([k])=>have.has('b:'+k)).map(([k,l])=>chip('b:'+k,l)).join('')}</div>`;
  return h;
}
const SPORT_GROUP={Walk:'Trekking',Hike:'Trekking',Snowshoe:'Trekking',Run:'Corsa',TrailRun:'Corsa',VirtualRun:'Corsa',
  Swim:'Nuoto',AlpineSki:'Sci',BackcountrySki:'Sci alpinismo',NordicSki:'Sci di fondo',Snowboard:'Snowboard',
  WeightTraining:'Palestra',Workout:'Palestra',Crossfit:'Palestra',HighIntensityIntervalTraining:'Palestra',Pilates:'Palestra',Yoga:'Yoga',
  Rowing:'Canottaggio',VirtualRow:'Canottaggio',Kayaking:'Kayak',Canoeing:'Canoa',StandUpPaddling:'SUP',Surfing:'Surf',
  RockClimbing:'Arrampicata',IceSkate:'Pattinaggio',InlineSkate:'Pattinaggio',Skateboard:'Skateboard',Golf:'Golf',Soccer:'Calcio',
  Tennis:'Tennis',Padel:'Padel',Badminton:'Badminton',Pickleball:'Pickleball',TableTennis:'Ping pong',Squash:'Squash',Racquetball:'Racquetball',
  Elliptical:'Ellittica',StairStepper:'Step',Sail:'Vela',Windsurf:'Windsurf',Kitesurf:'Kitesurf',Wheelchair:'Carrozzina'};
const bikeKey=it=>rideBike(it)||(it[2]==='VirtualRide'?'_virt':CYC.has(it[2])?'_none':'_s:'+(SPORT_GROUP[it[2]]||SPORT_IT[it[2]]||it[2]||'Altro'));
const bikeKeyName=k=>k==='_virt'?'Virtuale / rullo (senza bici)':k==='_none'?'Bici non assegnata':k.startsWith('_s:')?k.slice(3):bikeName(k);
function vBikes(lo,hi){
  const list=acts().filter(it=>it[1]>=lo&&it[1]<hi);
  const old=lo<REC_FROM;
  if(!list.length&&!S.cal.bike) return '';
  const g={};
  const tyreHits={};let puTot=0;
  for(const it of list){if(it[1]<REC_FROM)continue;const k=bikeKey(it);const t=g[k]=g[k]||{km:0,s:0,e:0,n:0,h:0,pu:0};t.km+=it[3]/1000;t.s+=it[4];t.h=t.s/3600;t.e+=elevS(it);t.n++;
    const pu=S.PU?.get(it[0]);if(pu?.length){t.pu+=pu.length;puTot+=pu.length;const b=rideBikeAny(it),d=it[1].slice(0,10);
      for(const side of pu){const ty=S.comps.find(c=>c.bikeId===b&&isTyre(c)&&sideOf(c)===side&&activeOn(c,d)&&mountedOn(c,it[0]));const key=ty?ty.id:'?'+side+'|'+b;(tyreHits[key]=tyreHits[key]||{c:ty,side,b,n:0}).n++;}}}
  const rows=Object.entries(g).sort((a,b)=>mval(b[1])-mval(a[1]));
  const max=Math.max(...rows.map(([,t])=>mval(t)),0)||1;
  let h=`<div class="panel nobg" style="margin-bottom:12px"><h3 style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span>${S.cal.filter==='tutte'?'Per bici e sport':'Per bici'} · ${S.cal.metric==='km'?'km':S.cal.metric==='ore'?'ore':'dislivello'}</span>${S.cal.bike?`<button class="btn ghost" data-act="bikeFilter" data-id="">Solo ${esc(bikeKeyName(S.cal.bike))} ✕ mostra tutte</button>`:''}</h3>`;
  if(S.G.job&&!S.G.map?.size) return h+'<p class="small">Sto leggendo da Strava con che bici hai fatto le uscite…</p></div>';
  if(!rows.length) return h+`<p class="small">${old?'La bici è disponibile solo per le uscite dal 2025.':'Nessuna uscita in questo periodo.'}</p></div>`;
  h+='<div class="tscroll"><table class="t tbikes"><tr><th>'+(S.cal.filter==='tutte'?'Bici / sport':'Bici')+'</th><th style="width:30%"></th><th>Km</th><th>Ore</th><th>Dislivello</th><th>Uscite</th><th>Forature</th></tr>';
  for(const [k,t] of rows){
    h+=`<tr class="click ${S.cal.bike===k?'cur':''}" data-act="bikeFilter" data-id="${esc(k)}"><td>${esc(bikeKeyName(k))}</td><td><div class="hbar"><i style="width:${(mval(t)/max*100).toFixed(1)}%"></i></div></td><td>${fmtKm(t.km)}</td><td>${fmtH(t.s)}</td><td>${nf0.format(t.e)} m</td><td>${t.n}</td><td>${t.pu?'🩹 '+t.pu:'—'}</td></tr>`;
  }
  h+='</table></div>';
  if(puTot){
    const th=Object.values(tyreHits).sort((a,b)=>b.n-a.n);
    h+=`<div class="puList"><b>🩹 ${puTot} ${puTot===1?'foratura':'forature'} in questo periodo</b>${th.map(x=>`<div>${x.c?`${esc(x.c.name)}${x.c.brand||x.c.model?` <span class="small">${esc([x.c.brand,x.c.model].filter(Boolean).join(' · '))}</span>`:''}`:`Gomma ${x.side==='ant'?'anteriore':'posteriore'} non registrata`} <span class="small">· ${esc(bikeName(x.b))}</span> <b>×${x.n}</b></div>`).join('')}</div>`;
  }
  if(old) h+='<p class="small" style="margin-top:8px">Conta solo le uscite dal 1° gennaio 2025: per quelle prima la bici non è stata letta.</p>';
  return h+'</div>';
}
function acts(){
  if(!S.A.map) return [];
  const k=(S.cal.sel||[]).join(',')+'|'+S.A.map.size+'|'+(S.cal.bike||'')+'|'+(S.G.map?.size||0)+'|'+(S.H?.ver||0)+'|'+(S.K?.ver||0)+'|'+(S.U?.ver||0)+'|'+(S.cal.wk||'')+'|'+JSON.stringify(S.cal.rng||{})+'|'+(S.cal.wk?wkAllEv().length:0);
  if(S.A.fkey!==k||S.A.akm!==S.AK.man||S.A.aka!==S.AK.auto){const wx=window.__ck&&S.H?.works.size?watchExtra():{out:[],hide:new Set()};
    const ko=window.__ck&&S.K?.doc?karooIdx().only.map(k=>karooItem(k[0])).filter(Boolean):[];
    S.A.akm=S.AK.man;S.A.aka=S.AK.auto;S.A.f=[...S.A.map.values()].filter(it=>!wx.hide.has(it[0])).concat(S.cal.bike?[]:wx.out,S.cal.bike?[]:ko,S.cal.bike||!window.__ck?[]:[...S.U.files.keys()].map(fileItem).filter(Boolean)).filter(it=>!S.XD.items[it[0]]&&inFilter(it)&&(!S.cal.bike||bikeKey(it)===S.cal.bike)).sort((a,b)=>a[1]<b[1]?-1:1);S.A.base=S.A.f;if(S.cal.wk){const ev=wkAllEv();S.A.f=S.A.f.filter(it=>wkPass(it,ev));}if(rngCount())S.A.f=S.A.f.filter(rngPass);S.A.fkey=k;}
  return S.A.f;
}
function sum(lo,hi,list){
  let m=0,s=0,e=0,n=0;
  for(const it of list||acts()){if(it[1]>=lo&&it[1]<hi){m+=it[3];s+=it[4];e+=elevS(it);n++;}}
  return {km:m/1000,h:s/3600,s,e,n};
}
const mval=(t,k=S.cal.metric)=>k==='km'?t.km:k==='ore'?t.h:t.e;
const mfmt=(v,k=S.cal.metric)=>k==='km'?fmtKm(v)+' km':k==='ore'?fmtH(v*3600):nf0.format(v)+' m';
const mshort=(v,k=S.cal.metric)=>k==='km'?fmtKm(v):k==='ore'?(v<10?nf1.format(v):nf0.format(v))+'h':nf0.format(v);
function mondayOf(ds){const d=new Date(ds+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);return fmtDateObj(d);}
function nextMonth(y,mo){return mo===12?`${y+1}-01-01`:`${y}-${pad(mo+1)}-01`;}
function firstActDate(){const l=acts();return l.length?l[0][1].slice(0,10):today();}
function period(v,a){
  if(v==='sempre') return {lo:firstActDate(),hi:addDays(today(),1)};
  if(v==='giorno') return {lo:a,hi:addDays(a,1)};
  if(v==='settimana'){const m=mondayOf(a);return {lo:m,hi:addDays(m,7)};}
  const y=+a.slice(0,4),mo=+a.slice(5,7);
  if(v==='mese') return {lo:`${y}-${pad(mo)}-01`,hi:nextMonth(y,mo)};
  return {lo:`${y}-01-01`,hi:`${y+1}-01-01`};
}
function shift(v,a,dir){
  if(v==='sempre') return a;
  if(v==='giorno') return addDays(a,dir);
  if(v==='settimana') return addDays(a,7*dir);
  let y=+a.slice(0,4),mo=+a.slice(5,7);
  if(v==='mese'){mo+=dir;if(mo<1){mo=12;y--;}if(mo>12){mo=1;y++;}return `${y}-${pad(mo)}-01`;}
  return `${y+dir}-01-01`;
}
function plabel(v,a){
  const {lo,hi}=period(v,a),d=new Date(lo+'T12:00:00');
  if(v==='sempre') return 'Sempre · dal '+itDate(lo);
  if(v==='giorno') return `${GGL[(d.getDay()+6)%7]} ${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`;
  if(v==='settimana'){const e=new Date(addDays(hi,-1)+'T12:00:00');return `${d.getDate()}${d.getMonth()!==e.getMonth()?' '+MESI3[d.getMonth()]:''} – ${e.getDate()} ${MESI3[e.getMonth()]} ${e.getFullYear()}`;}
  if(v==='mese') return `${MESI[d.getMonth()]} ${d.getFullYear()}`;
  return String(d.getFullYear());
}
function prevWord(v,a){
  const p=shift(v,a,-1);
  if(v==='giorno') return 'al giorno prima';
  if(v==='settimana') return 'alla settimana prima';
  if(v==='mese') return 'a '+MESI[+p.slice(5,7)-1];
  return 'al '+p.slice(0,4);
}
function niceStep(max){
  const raw=max/4,p=Math.pow(10,Math.floor(Math.log10(raw||1))),r=raw/p;
  return (r<=1?1:r<=2?2:r<=2.5?2.5:r<=5?5:10)*p;
}
function tipOf(lbl,t){return `${lbl}\n${fmtKm(t.km)} km · ${fmtH(t.s)}\n${nf0.format(t.e)} m dislivello · ${t.n} ${t.n===1?'uscita':'uscite'}`;}

/* ---------- periodo personalizzato (regola: ogni selettore di periodo lo usa) ----------
   S.CP[chiave]={lo,hi} (hi escluso), solo in memoria: finisce scegliendo un altro periodo o chiudendo l’app.
   cpTitle = titolo cliccabile; cpShift = le frecce spostano della stessa durata. */
S.CP={};
function cpShift(p,dir){const n=dayDiff(p.lo,p.hi)*dir;return {lo:addDays(p.lo,n),hi:addDays(p.hi,n)};}
function cpLabel(lo,hi){const l=addDays(hi,-1),f=(d,y)=>`${+d.slice(8,10)} ${MESI3[+d.slice(5,7)-1]}${y?' '+d.slice(0,4):''}`;
  if(l===lo)return f(lo,1);if(lo.slice(0,7)===l.slice(0,7))return `${+lo.slice(8,10)} – ${f(l,1)}`;return `${f(lo,lo.slice(0,4)!==l.slice(0,4))} – ${f(l,1)}`;}
function cpTitle(k,text){return `<button type="button" class="cpt" data-act="cust" data-k="${k}" title="Scegli un periodo personalizzato">${esc(text).split(' – ').map(p=>/^\d+ \S+( \d{4})?$/.test(p)?p.replace(/ /g,'&nbsp;'):p).join(' – ')}</button>`;}
function cpOpen(k){
  let p=S.CP[k];
  if(k==='cal') p=p||period(S.cal.view,S.cal.anchor);
  else if(k==='h'){const dd=S.H.day||today(),n=S.H.range||7;p=p||{lo:addDays(dd,1-n),hi:addDays(dd,1)};}/* Salute: stessa durata del periodo dei riquadri (7/30/90 gg, 1 anno) */
  else if(k==='hm'){const m=location.hash.match(/^#salute\/(\w+)/);p=p||hmPeriod(S.HM.view,S.HM.anchor||today(),m&&m[1]);}
  else if(k==='rb'||k==='rs'||k==='ct') p=recPer(k);
  else if(k==='cp') p=S.cper||{lo:addDays(today(),-29),hi:addDays(today(),1)};
  else {const r=periods()[k.slice(2).toLowerCase()];p={lo:r.from,hi:addDays(r.to,1)};}
  /* proposta: stessa durata del periodo mostrato, andando indietro da oggi se oggi è dentro, altrimenti dal suo ultimo giorno */
  const len=dayDiff(p.lo,p.hi),to=p.lo<=today()&&today()<p.hi?today():addDays(p.hi,-1);
  openModal({kind:'cust',k,from:addDays(to,1-len),to});
}
function cpApply(k,from,to){
  if(from>to){const x=from;from=to;to=x;}
  if(k==='cp'){S.cpv='libero';S.cpl=from;S.cph=to;}
  else if(k==='pwA'||k==='pwB')Object.assign(S.P[k.slice(2)],{preset:'custom',from,to});
  else{S.CP[k]={lo:from,hi:addDays(to,1)};if(k==='cal')S.listMax=100;}
  closeModal();render();if(k.startsWith('pw'))ensureCurves();
}

/* ---------- statistiche: vista ---------- */
function viewStats(){
  let h=topNotices(); if(!S.ready) return h;
  if(!S.db) return h;
  const A=S.A,c=S.cal;
  h+=cmpBanner();
  const h0=h;h+='<div class="bar tbar">';
  if(A.sync) h+=`Leggo le attività da Strava… ${nf0.format(A.sync.n)} lette${A.meta?.complete?'':' (la prima volta scarico tutta la storia, può volerci qualche minuto)'}`;
  else if(S.G.job) h+=`Leggo da Strava con che bici hai fatto ogni uscita dal 2025… ${S.G.job.n}`;
  else if(S.P.job) h+=S.P.job.kind==='sb'?`Leggo velocità e distanze delle uscite (record di velocità): ${S.P.job.done}/${S.P.job.total}`:S.P.job.kind==='perf'?`Leggo da Strava battiti e potenza media delle uscite dal 2025… ${S.P.job.done}/${S.P.job.total}`:`Leggo la potenza delle uscite mai lette prima: ${S.P.job.done}/${S.P.job.total} (già lette: salvate)`;
  else if(S.P.err&&isRate(S.P.err)) h+=`<span style="color:var(--warn)">⏸ Potenza: ${errMsg(S.P.err)}</span>`;
  else if(A.err&&isRate(A.err)) h+=`<span style="color:var(--warn)">⏸ ${errMsg(A.err)}</span>`;
  else if(A.err) h+=`<span style="color:var(--bad)">${A.err.code==='db'?'Non riesco a leggere i dati salvati.':errMsg(A.err)}</span> <button class="btn" data-act="syncActs">${needsOk(A.err)?'Consenti e riprova':'Riprova'}</button>`;
  /* stato normale "aggiornato": ora sta in alto nella testata (hdTools) */
  if(window.__ck&&!S.K.off){
    if(S.K.sync) h+=' · <span class="muted">Leggo le uscite del Karoo da intervals.icu…</span>';
    else if(S.K.err) h+=` · <span style="color:var(--bad)">Karoo: ${esc(S.K.err.message||S.K.err.code||'errore')}</span> <button class="btn ghost" data-act="ksync">Riprova</button>`;
    else if(S.K.doc){const n=Object.keys(S.K.doc.items||{}).length;
      if(!n&&S.K.doc.seen) h+=`<div class="notice" style="flex-basis:100%"><p>Su intervals.icu non ho trovato uscite del Karoo. Fonti trovate: ${esc(Object.entries(S.K.doc.seen).map(([k,v])=>k+' ('+v+')').join(', ')||'nessuna')}.</p></div>`;}
  }
  h+='</div>';
  if(h.endsWith('<div class="bar tbar"></div>'))h=h0; /* niente da dire: niente riga vuota */
  if(!A.map) return h+'<div class="skel">Carico le tue attività…</div>';
  if(!A.map.size) return h+(A.sync?'<div class="skel">Sto scaricando le attività…</div>':'<div class="empty"><h3>Nessuna attività</h3><p>Non ho trovato attività su Strava.</p></div>');
  h+=typeof homeCards==='function'?homeCards():healthStrip();
  if(typeof dupPanel==='function') h+=dupPanel();
  const views=[['giorno','G','Giorno'],['settimana','S','Settimana'],['mese','M','Mese'],['anno','A','Anno'],['sempre','∞','Sempre']];
  const mets=[['km','Km'],['ore','Ore'],['disl','D+']];
  const nf=(c.sel||[]).length+((c.q||'').trim()?1:0)+(c.wk?1:0)+rngCount();
  const cp=S.CP.cal,len=cp?dayDiff(cp.lo,cp.hi):0,view=cp?(len===1?'giorno':'libero'):c.view;
  const ptxt=cp?cpLabel(cp.lo,cp.hi):plabel(c.view,c.anchor);
  h+=`<div class="ctlcard pbar"><div class="pbrow"><div class="seg vseg pseg">${views.map(([k,l,t])=>`<button class="${view===k?'on':''}" data-act="view" data-v="${k}" title="${t}" aria-label="${t}"><span class="psh">${l}</span><span class="plg">${t}</span></button>`).join('')}</div>
    <div class="pnav">${view==='sempre'?`<strong>${cpTitle('cal',ptxt)}</strong>`:`<button class="btn arrow" data-act="prev" aria-label="Periodo precedente">‹</button><strong>${cpTitle('cal',ptxt)}</strong><button class="btn arrow" data-act="next" aria-label="Periodo successivo">›</button>`}</div>
    <div class="pact">${view!=='giorno'?`<button class="btn arrow" data-act="cmode" data-v="${c.mode==='lista'?'cal':'lista'}" title="${c.mode==='lista'?'Vista calendario':'Vista lista'}" aria-label="${c.mode==='lista'?'Vista calendario':'Vista lista'}">${c.mode==='lista'?'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>':'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>'}</button>`:''}${c.view!=='sempre'?`<button class="btn arrow" data-act="today" title="Torna al periodo attuale" aria-label="Torna al periodo attuale">⟲</button>`:''}<button class="btn arrow pfbtn ${c.fOpen||nf?'on':''}" data-act="filtOpen" title="Filtri" aria-label="Filtri"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>${nf?`<b class="pfn">${nf}</b>`:''}</button></div></div>
    ${c.fOpen?`<div class="pfback" data-act="filtClose"></div><div class="pfpop" role="dialog" aria-label="Filtri"><div class="pfhd"><b>Filtri</b><button class="btn arrow" data-act="filtClose" aria-label="Chiudi">✕</button></div>
      ${typeChips()}${wkChips()}${rngBox()}${ordBox()}
      <input class="search" type="search" id="asearch" data-inp="asearch" value="${esc(c.q||'')}" placeholder="Cerca: nome, luogo, bici, sport, allenamento, Karoo…" aria-label="Cerca attività">
      ${view!=='giorno'?`<div class="pfrow"><div class="seg mini" aria-label="Misura del grafico">${mets.map(([k,l])=>`<button class="${c.metric===k?'on':''}" data-act="metric" data-v="${k}">${l}</button>`).join('')}</div></div>`:''}</div>`:''}</div>`;
  if((c.q||'').trim()){
    const evAll=wkList('2015-01-01',addDays(today(),2));if(S.WKNsrc!==evAll){S.WKNsrc=evAll;S.WKN=new Map();for(const e of evAll){const d=String(e.start_date_local||'').slice(0,10);if(e.name)S.WKN.set(d,((S.WKN.get(d)||'')+' '+e.name).trim());}}
    const q=c.q.trim().toLowerCase(),res=actOrder(acts().filter(it=>actSearchHit(it,q))),t=sum('0000','9999',res);
    h+=`<div class="tiles"><div class="tile"><div class="lbl">Trovate</div><div class="val">${res.length}</div><span class="dl">attività per “${esc(c.q.trim())}”</span></div><div class="tile"><div class="lbl">Distanza</div><div class="val">${fmtKm(t.km)}<small>km</small></div></div><div class="tile"><div class="lbl">Tempo</div><div class="val">${nf0.format(Math.floor(t.h))}<small>h</small></div></div><div class="tile"><div class="lbl">Dislivello</div><div class="val">${nf0.format(t.e)}<small>m</small></div></div></div>`;
    if(!res.length) return h+'<div class="panel"><p class="small">Nessuna attività trovata. Prova con meno parole o togli i filtri di tipo.</p></div>';
    const max=S.listMax||100;
    h+='<div class="panel"><div class="alist">'+res.slice(0,max).map(it=>actCard(it,0,evAll,'y')).join('')+'</div>'+(res.length>max?`<p style="text-align:center;margin:10px 0 0"><button class="btn" data-act="listMore">Mostra altre (${res.length-max})</button></p>`:'')+'</div>';
    return h;
  }
  const {lo,hi}=cp||period(c.view,c.anchor),cur=sum(lo,hi);
  const pp=cp?cpShift(cp,-1):period(c.view,shift(c.view,c.anchor,-1));
  const td=today(),inProg=view!=='giorno'&&lo<=td&&td<hi;
  let pw=cp?'al periodo prima':prevWord(c.view,c.anchor);const pwShort=cp?'vs periodo prec.':{giorno:'vs ieri',settimana:'vs sett. prec.',mese:'vs mese prec.',anno:'vs anno prec.'}[view]||'';
  if(inProg){
    /* periodo in corso: confronto con il periodo prima fermo allo stesso punto (stessa data o stesso giorno del mese/settimana) */
    let cut;
    if(view==='anno') cut=addDays((+td.slice(0,4)-1)+td.slice(4).replace('-02-29','-02-28'),1);
    else cut=addDays(pp.lo,dayDiff(lo,td)+1);
    if(cut<pp.hi) pp.hi=cut;
    const last=addDays(pp.hi,-1);
    pw+=` allo stesso giorno (${+last.slice(8,10)} ${MESI3[+last.slice(5,7)-1]}${view==='anno'?' '+last.slice(0,4):''})`;
  }
  const prev=view==='sempre'?{km:0,s:0,e:0,n:0,h:0}:sum(pp.lo,pp.hi);
  const nyears=Math.max(1,new Set(acts().map(it=>it[1].slice(0,4))).size);
  const dlt=(a,b,f)=>{if(view==='sempre')return `<span class="dl">media ${f(a/nyears)} all’anno (${nyears} ${nyears===1?'anno':'anni'})</span>`;if(!b)return `<span class="dl">—</span>`;const p=(a-b)/b*100;return `<span class="dl" title="${esc((p>=0?'+':'')+nf0.format(p)+'% rispetto '+pw)}">${p>=0?'▲ +':'▼ '}${nf0.format(Math.abs(p))}% ${esc(pwShort)}</span>`;};
  const tsp=(()=>{if(view==='giorno'||view==='sempre'||typeof spark!=='function')return null;const pts=[];
    if(view==='anno'){for(let m=0;m<12;m++){const a=lo.slice(0,4)+'-'+pad(m+1)+'-01';pts.push([a,sum(a,m===11?(+lo.slice(0,4)+1)+'-01-01':lo.slice(0,4)+'-'+pad(m+2)+'-01')]);}}
    else{const st=Math.max(1,Math.ceil(dayDiff(lo,hi)/62));for(let d=lo;d<hi;d=addDays(d,st))pts.push([d,sum(d,addDays(d,st)<hi?addDays(d,st):hi)]);}
    return k=>spark(pts.map(([d,t])=>[d,d>today()?null:t[k]]),k==='km'?'#3b9eff':k==='s'?'#f59e0b':k==='e'?'#2fbf71':'#8b7cf6','bar');})();
  const tdot=c=>`<span class="tdot" style="background:${c}"></span>`;
  const tb=k=>`class="tile tclick${c.tbig===k?' big':''}" data-act="tbig" data-v="${k}"`;
  h+=`<div class="tiles${c.tbig?' hasbig':''}">
    <div ${tb('km')}><div class="lbl">${tdot('#3b9eff')}Distanza</div><div class="val">${fmtKm(cur.km)}<small>km</small></div>${dlt(cur.km,prev.km,v=>fmtKm(v)+' km')}${tsp?tsp('km'):''}</div>
    <div ${tb('s')}><div class="lbl">${tdot('#f59e0b')}Tempo in movimento</div><div class="val">${nf0.format(Math.floor(Math.round(cur.s/60)/60))}<small>h</small> ${Math.round(cur.s/60)%60}<small>min</small></div>${dlt(cur.s,prev.s,v=>fmtH(v))}${tsp?tsp('s'):''}</div>
    <div ${tb('e')}><div class="lbl">${tdot('#2fbf71')}Dislivello</div><div class="val">${nf0.format(cur.e)}<small>m</small></div>${dlt(cur.e,prev.e,v=>nf0.format(v)+' m')}${tsp?tsp('e'):''}</div>
    <div ${tb('n')}><div class="lbl">${tdot('#8b7cf6')}Uscite</div><div class="val">${cur.n}</div>${dlt(cur.n,prev.n,v=>nf0.format(v))}${tsp?tsp('n'):''}</div></div>`;
  if(c.mode==='lista'&&view==='settimana'&&!ordOn()) return h+vWeekList(lo)+vBikes(lo,hi);
  if(c.mode==='lista'&&view!=='giorno') return h+vList(lo,hi)+vBikes(lo,hi);
  h+=view==='sempre'?vAll():view==='giorno'?vDay(lo,hi):view==='settimana'?vWeek(lo):view==='mese'?vMonth(lo,hi):view==='libero'?(len<=92?vMonth(lo,hi,true):vList(lo,hi)):vYear(lo);
  return h+vBikes(lo,hi)+xdPanel();
}
