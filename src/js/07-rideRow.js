function rideRow(it,withDate){
  return `<div class="arow2"><span class="mono">${withDate?`<span class="ldate">${+it[1].slice(8,10)} ${MESI3[+it[1].slice(5,7)-1]}${withDate==='y'?' '+it[1].slice(2,4):''}</span>`:''}${it[1].slice(11,16)}</span><div><a class="alink" href="#uscita/${esc(it[0])}" data-act="openAct" data-id="${esc(it[0])}" title="Apri i dettagli">${esc(it[6]||'Attività')}</a> ${/^[wku]_/.test(String(it[0]))?'':`<a class="stlink" href="https://www.strava.com/activities/${esc(it[0])}" target="_blank" rel="noopener" title="Apri su Strava">Strava ↗</a>`}<div class="sp">${esc(SPORT_IT[it[2]]||it[2])}</div>${detailLine(it)}${powerLine(it)}${recLine(it)}</div>
    <span class="mono">${fmtKm(it[3]/1000)} km</span><span class="mono">${fmtH(it[4])}</span><span class="mono">${nf0.format(it[5])} m</span></div>`;
}
function vList(lo,hi){
  const list=actOrder(acts().filter(it=>it[1]>=lo&&it[1]<hi));
  if(!list.length) return '<div class="panel"><p class="small">Nessuna uscita in questo periodo.</p></div>';
  const max=S.listMax||100,yrs=lo.slice(0,4)!==addDays(hi,-1).slice(0,4)?'y':'d';
  let h='<div class="panel"><div class="alist">'+list.slice(0,max).map(it=>actCard(it,0,wkList(lo,hi),yrs)).join('')+'</div>';
  if(list.length>max) h+=`<p style="text-align:center;margin:10px 0 0"><button class="btn" data-act="listMore">Mostra altre (${list.length-max})</button></p>`;
  return h+'</div>';
}
function actRows(lo,hi){
  const list=acts().filter(it=>it[1]>=lo&&it[1]<hi);
  if(!list.length) return '<p class="small">Nessuna uscita.</p>';
  return '<div class="alist">'+list.map(it=>`<div class="arow2"><span class="mono">${it[1].slice(11,16)}</span><div><a class="alink" href="#uscita/${esc(it[0])}" data-act="openAct" data-id="${esc(it[0])}" title="Apri i dettagli">${esc(it[6]||'Attività')}</a> ${/^[wku]_/.test(String(it[0]))?'':`<a class="stlink" href="https://www.strava.com/activities/${esc(it[0])}" target="_blank" rel="noopener" title="Apri su Strava">Strava ↗</a>`}<div class="sp">${esc(SPORT_IT[it[2]]||it[2])}</div>${detailLine(it)}${powerLine(it)}${recLine(it)}</div>
    <span class="mono">${fmtKm(it[3]/1000)} km</span><span class="mono">${fmtH(it[4])}</span><span class="mono">${nf0.format(it[5])} m</span></div>`).join('')+'</div>';
}
function dayRec(d){if(d<REC_FROM||!S.P.map) return false;const hi=addDays(d,1);return acts().some(it=>it[1]>=d&&it[1]<hi&&recordsOf(it).length);}
/* uscita a riquadri (giorno e settimana): nome + numeri grandi in una riga */
function hm(sec){sec=Math.round(sec/60);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
/* allenamenti del calendario intervals.icu per il periodo mostrato (una sola chiamata) */
S.WKL={};
/* allenamenti del calendario da NON leggere (infortunio): dal giorno 'from' fino al giorno prima di 'to' (to vuoto = fino a oggi) */
S.WS={from:'2026-09-10',to:''};
const wkOn=d=>!(d>=S.WS.from&&(!S.WS.to||d<S.WS.to));
function wkList(lo,hi){
  const key=lo+'_'+hi;if(S.WKL[key]||!window.__ck||!S.K?.doc||S.K?.off)return S.WKL[key]?.ev||[];S.WKL[key]={ev:[]};
  iv(`/athlete/ATH/events?oldest=${lo}&newest=${addDays(hi,-1)}&category=WORKOUT`).then(L=>{S.WKL[key].ev=(Array.isArray(L)?L:[]).filter(e=>e.category==='WORKOUT'&&wkOn(String(e.start_date_local||'').slice(0,10)));S.WKL[key].ok=1;render();}).catch(()=>{S.WKL[key].ok=1;});
  return [];
}
/* tipo di uscita: scelto a mano (⋯ → Tipo di uscita) > dal titolo (granfondo, gara, gruppo) > riconosciuto dall'allenamento quando apri l'uscita */
S.AK={man:{},auto:{}};
const AK_OPTS=['Granfondo','Gara','Uscita di gruppo','Steady Endurance','Steady Tempo','Steady Sweetspot','Steady Threshold','Over-under','VO2max','Anaerobico','Endurance','Nessuno'];
function akTitle(n){n=String(n||'').toLowerCase();
  if(/gran\s*fondo|granfondo|medio\s*fondo|mediofondo|\bgf\b/.test(n))return 'Granfondo';
  if(/\bgara\b|\brace\b|criterium|\bcrono\b|cronometro|\btt\b/.test(n))return 'Gara';
  if(/group ride|gruppo|gruppetto|con amici|social ride|\bgiro con\b/.test(n))return 'Uscita di gruppo';return '';}
/* vecchie etichette salvate come "Steady · Sweet Spot" → "Steady Sweetspot" */
const akNorm=l=>String(l||'').replace('Steady · ','Steady ').replace('Sweet Spot','Sweetspot');
function akOf(it){if(!CYC.has(it[2]))return '';const id=String(it[0]),m=akNorm(S.AK.man[id]);if(m)return m==='Nessuno'?'':m;return akTitle(it[6])||akNorm(S.AK.auto[id]);}
const akCls=l=>/Over/.test(l)?'wk-ou':/VO2|Anaer/.test(l)?'wk-vo2':/Steady/.test(l)?'wk-steady':'wk-ev';
let akT=null;function akSave(){clearTimeout(akT);akT=setTimeout(()=>S.db?.doc('settings/actkind').set({man:S.AK.man,auto:S.AK.auto}).catch(()=>{}),1500);}
/* calcolato quando apri l'uscita: piano seguito → sue ripetute, altrimenti main set dai lap */
function akAuto(D){
  if(!window.__ck||!S.db||D._akDone||!D._a)return;const W=S.WK[D.id];if(D.hasW&&(!W||W.wait))return;D._akDone=1;
  const K=wkClass(D,W);wkScanSet(D.id,K.c);
  if((S.AK.auto[D.id]||'')!==K.l){const a={...S.AK.auto};if(K.l)a[D.id]=K.l;else delete a[D.id];S.AK.auto=a;akSave();}
}
/* risultato per uscita (settings/wkscan): p piano seguito · s Solo ride · d riconosciuto dai lap · e endurance · x niente. Con d/e/x il nome del piano non si mostra */
S.WKS={};let wksT=null;
function wkScanSet(id,c){id=String(id);if(S.WKS[id]===c)return;S.WKS={...S.WKS,[id]:c};clearTimeout(wksT);wksT=setTimeout(()=>S.db?.doc('settings/wkscan').set({items:S.WKS,v:2}).catch(()=>{}),1500);}
/* «Esamina le uscite»: i lap di ogni uscita in bici con potenza. Karoo = file originale da intervals.icu (niente Strava);
   le altre = 1 richiesta a Strava, con il contatore di Strava (che conta anche il resto dell'app): pausa a 60 nei 15 minuti (limite 100), stop a 600 al giorno (limite 1000) */
S.WSC=null;
const wkWait=ms=>new Promise(r=>setTimeout(r,ms));
/* solo dal 1/3/2025 (il proprietario non vuole le uscite più vecchie) */
const WK_FROM='2025-03-01';
const wkKidOf=id=>String(id).startsWith('k_')?String(id).slice(2):(S.K?.doc&&!S.K.off?karooIdx().byStrava.get(String(id)):null);
function wkScanTodo(){return [...(S.A.map?.values()||[])].filter(it=>{const id=String(it[0]);return CYC.has(it[2])&&it[1]>=WK_FROM&&!/^[wu]_/.test(id)&&S.WKS[id]==null&&S.P.perf?.get(it[0])?.[1]!==null;}).sort((x,y)=>x[1]<y[1]?1:-1);}
function wkNP(pw){if(!pw||pw.length<30)return 0;let acc=0,s4=0,c=0;for(let i=0;i<pw.length;i++){acc+=+pw[i]||0;if(i>=30)acc-=+pw[i-30]||0;if(i>=29){const r=acc/30;s4+=r*r*r*r;c++;}}return c?Math.pow(s4/c,.25):0;}
async function wkLapsOf(it,J){
  const id=String(it[0]),kid=wkKidOf(id);
  if(kid){try{const x=parseAxs(await ivFile(kid));if(x.laps?.length)return {laps:x.laps.map(l=>({elapsed_time:l.el,avg_watts:l.w})),np:wkNP(x.pw),mv:x.mov||0,src:'k'};}catch(e){}}
  if(!/^\d+$/.test(id))return {laps:[],np:0,mv:0,src:'k'};
  /* niente lap nel file del Karoo: tutta l'uscita da Strava (lap, NP e tempo), mai mescolati */
  if(J.u&&J.u[1]>=600)throw {code:'day'};
  if(J.u&&J.u[0]>=60){const q=15*60000,ms=q-Date.now()%q+30000;J.msg='pausa per il limite di Strava fino alle '+new Date(Date.now()+ms).toTimeString().slice(0,5);render();await wkWait(ms);J.msg='';J.u=null;if(J.stop)throw {code:'stop'};}
  const r=await fetch('/api/strava?path='+encodeURIComponent('/activities/'+id),{credentials:'same-origin'});
  const u=(r.headers.get('x-ratelimit-usage')||'').split(',').map(Number);if(u.length===2&&u.every(n=>n>=0))J.u=u;
  if(r.status===429)throw {code:'rate',message:'Rate limit exceeded'};
  if(r.status===404)return {laps:[],np:0,mv:0,src:'s'};
  if(!r.ok)throw {code:'http',message:r.status===409||r.status===401?'Strava non collegato':'Strava ha risposto '+r.status};
  const d=await r.json();return {laps:(d.laps||[]).map(l=>({elapsed_time:l.elapsed_time,avg_watts:l.average_watts})),np:+d.weighted_average_watts||0,mv:+d.moving_time||0,src:'s'};
}
/* uscita «finta» dai soli lap: un secondo per campione, watt = media del lap, così valgono le stesse regole dell'uscita aperta */
function wkScanOne(it,P,ev){
  let c=0;const laps=P.laps.map(l=>{const a=c;c+=Math.max(0,Math.round(+l.elapsed_time||0));return {...l,start_index:a,end_index:Math.max(a,c-1)};});
  const T=Math.max(1,c),t=Array.from({length:T},(_,i)=>i),w=new Array(T).fill(0);laps.forEach(l=>{const v=+l.avg_watts||0;for(let x=l.start_index;x<=l.end_index;x++)w[x]=v;});
  const D={id:String(it[0]),date:it[1].slice(0,10),laps,_a:{t,w},moving:P.mv||0,np:P.np};/* tempo in movimento dalla stessa fonte dei lap */
  const e=wkEvOf(it,ev);return wkClass(D,e?{ev:e,steps:wkParse(e.description||'')}:null);
}
async function runWkScan(){
  if(S.WSC?.run||!S.db||!S.A.map)return;
  const J=S.WSC={run:1,done:0,total:0,msg:'leggo il calendario…',err:null,u:null};render();
  try{await loadPerf();}catch(e){}
  const key='2015-01-01_'+addDays(today(),2);wkAllEv();for(let k=0;k<60&&S.K?.doc&&!S.K.off&&!S.WKL[key]?.ok;k++)await wkWait(500);
  const ev=wkAllEv(),todo=wkScanTodo();J.total=todo.length;J.msg='';render();
  for(const it of todo){if(J.stop)break;
    let P;try{P=await wkLapsOf(it,J);}catch(e){if(e?.code==='stop')break;J.err=e;break;}
    const K=wkScanOne(it,P,ev),id=String(it[0]);wkScanSet(id,K.c);
    if((S.AK.auto[id]||'')!==K.l){const a={...S.AK.auto};if(K.l)a[id]=K.l;else delete a[id];S.AK.auto=a;akSave();}
    J.done++;S.A.fkey=null;render();await wkWait(P.src==='s'?9000:1500);}
  J.run=0;J.msg='';J.t=Date.now();J.day=new Date().toISOString().slice(0,10);render();
}
/* da solo, senza premere: all'apertura e ogni 2 minuti se ci sono uscite nuove (stessi limiti Strava).
   Dopo un errore riprova tra 30 min, dopo lo stop dei 600 al giorno il giorno dopo; «Ferma» vale fino a quando ricarichi l'app */
setInterval(()=>{if(!window.__ck||!S.db||!S.A.map||S.WSC?.run||S.WSC?.stop||document.hidden)return;
  if(!S.K?.doc&&!S.K?.off&&performance.now()<180000)return;/* aspetto l'elenco Karoo, così quelle non chiedono a Strava */
  const J=S.WSC;if(J?.err&&(J.err.code==='day'?new Date().toISOString().slice(0,10)===J.day:Date.now()-J.t<30*60000))return;
  if(wkScanTodo().length)runWkScan();},120000);
function wkEvOf(it,ev){
  const kid=String(it[0]).startsWith('k_')?String(it[0]).slice(2):(S.K?.doc&&typeof karooIdx==='function'?karooIdx().byStrava.get(String(it[0])):null);
  const d=it[1].slice(0,10),same=ev.filter(e=>String(e.start_date_local||'').slice(0,10)===d);
  return ev.find(e=>kid&&String(e.paired_activity_id)===String(kid))||(same.length===1&&!same[0].paired_activity_id?same[0]:null);
}
function wkOf(it,ev){
  if(!CYC.has(it[2])||S.WA[it[0]]===0)return '';
  const kid=String(it[0]).startsWith('k_')?String(it[0]).slice(2):(S.K?.doc&&typeof karooIdx==='function'?karooIdx().byStrava.get(String(it[0])):null);
  const e=wkEvOf(it,ev),c=S.WKS[String(it[0])];
  if(e?.name)return S.WA[it[0]]===1||c==null||c==='p'||c==='s'?e.name:'';/* i lap non somigliano al piano: nome nascosto */
  return kid&&S.K.doc?.items?.[kid]?.[8]?'Ripetute':'';
}
function actCard(it,full,ev,dm){
  const pf=S.P.perf?.get(it[0]),cv=S.P.map?.get(it[0]),wd=GG[(new Date(it[1].slice(0,10)+'T12:00:00').getDay()+6)%7];
  const t=(l,v,u,c,x)=>`<div class="${x?'dx':''}" style="--tc:var(--c${c})"><span class="lb">${l}</span><b>${v}</b><small>${u}</small></div>`;
  const spd=it[7]!=null?it[7]*3.6:(it[4]>0?it[3]/it[4]*3.6:null);
  let k=t('Distanza',fmtKm(it[3]/1000),'k<span class="lb">m</span>',1)+t('Tempo',hm(it[4]),'h',2)+t('Potenza media',pf?.[1]?nf0.format(pf[1]):'—','W',3)+t('Velocità media',spd?nf1.format(spd):'—','kh',4)+t('Dislivello',nf0.format(it[5]),'m',5);
  if(pf?.[0]) k+=t('FC media',nf0.format(pf[0]),'bpm',6,1);
  if(!full&&cv?.[0]) k+=t('Potenza max',nf0.format(cv[0]),'W',1,1);
  const bk=CYC.has(it[2])&&typeof rideBikeAny==='function'?rideBikeAny(it):null,wk=wkOf(it,ev||[]),sid=String(it[0]),onSt=!/^[wku]_/.test(sid);
  const kid=window.__ck&&S.K?.doc&&typeof karooIdx==='function'?(sid.startsWith('k_')?sid.slice(2):karooIdx().byStrava.get(sid)):null;
  const lnk=onSt?`<a class="stlink" href="https://www.strava.com/activities/${esc(sid)}" target="_blank" rel="noopener" title="Apri su Strava">Strava ↗</a>`:kid?`<a class="stlink" href="https://intervals.icu/activities/${esc(kid)}" target="_blank" rel="noopener" title="Apri su intervals.icu">intervals ↗</a>`:'';
  const up=/^[wuk]_/.test(sid)&&window.__ck?`<button class="aic" data-act="stupGo" data-id="${esc(sid)}" title="Carica su Strava" aria-label="Carica su Strava">⇪</button>`:'';
  const dn=onSt||kid||sid.startsWith('u_')?`<button class="aic" data-act="origDl" data-id="${esc(sid)}" title="Scarica il file originale" aria-label="Scarica il file originale">↓</button>`:'';
  const ak=akOf(it);const ft=[it[8]?'📍 '+esc(it[8]):'',ak?`<span class="wktag akt ${akCls(ak)}">${esc(ak)}</span>`:'',wk?esc(wk):''].filter(Boolean).join(' <span class="muted">·</span> ');
  return `<div class="acard"><div class="ahd"><span class="atm">${dm?(+it[1].slice(8,10))+' '+MESI3[+it[1].slice(5,7)-1]+(dm==='y'?' '+it[1].slice(2,4):'')+' · ':full?'':wd+' '+(+it[1].slice(8,10))+' · '}${it[1].slice(11,16)}</span><a class="alink" href="#uscita/${esc(sid)}" data-act="openAct" data-id="${esc(sid)}" title="Apri i dettagli">${esc(it[6]||'Attività')}</a>${recCup(it)}<span class="sp">${esc(SPORT_IT[it[2]]||it[2])}</span>${bk?`<span class="abk">🚲 ${esc(bikeName(bk))}</span>`:''}<span class="ard"><button class="linkbtn ${S.CMPK?.a===String(sid)?'on':''}" data-act="cmpPick" data-id="${esc(sid)}" title="Confronta con un’altra attività" aria-label="Confronta">⚖</button>${lnk}${up}${dn}</span></div>
    <div class="lk">${k}</div>${ft?`<div class="aft">${ft}</div>`:''}${full?powerLine(it)+recLine(it):''}</div>`;
}
async function origDl(id){
  const sid=String(id),kid=window.__ck&&S.K?.doc?(sid.startsWith('k_')?sid.slice(2):karooIdx().byStrava.get(sid)):null;
  if(kid){try{flash('Scarico il file originale…');const buf=await ivFile(kid),nm=(String(actItem(sid)?.[6]||'uscita').replace(/[^\w\- ]+/g,'').trim()||'uscita')+'.fit';
      if(S.dl){await S.dl.save({filename:nm,data:new Uint8Array(buf)});return;}
      const u=URL.createObjectURL(new Blob([buf],{type:'application/octet-stream'})),a=document.createElement('a');a.href=u;a.download=nm;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);return;}
    catch(e){if(e?.code==='declined')return;if(sid.startsWith('k_')){flash(e.message||'Download non riuscito.');return;}}}
  if(!/^[wku]_/.test(sid)){window.open(`https://www.strava.com/activities/${sid}/export_original`,'_blank','noopener');return;}
  gpxAction(sid,false);
}
function vDay(lo,hi){const l=actOrder(acts().filter(it=>it[1]>=lo&&it[1]<hi),true);return `<div class="panel">${l.length?'<div class="alist">'+l.map(it=>actCard(it,1,wkList(lo,hi))).join('')+'</div>':'<p class="small">Nessuna uscita.</p>'}</div>`;}
function vWeekList(mon){
  const td=today(),ev=wkList(mon,addDays(mon,7));
  return '<div class="panel">'+[...Array(7)].map((_,i)=>{
    const d=addDays(mon,i),list=acts().filter(it=>it[1]>=d&&it[1]<addDays(d,1)),g=GGL[i];
    if(!list.length)return '';return `<div class="wlday${d===td?' today':''}"><h3 class="wlh">${g[0].toUpperCase()+g.slice(1)} ${+d.slice(8,10)} ${MESI[+d.slice(5,7)-1]}</h3>${list.length?'<div class="alist">'+list.map(it=>actCard(it,0,ev)).join('')+'</div>':''}</div>`;
  }).join('')+'</div>';
}
function wcType(sp){const g=BSUBT.find(x=>x[2].includes(sp));return g?g[0]:'altro';}
/* colore nel calendario: le uscite al chiuso che Strava salva come «Ride»/«GravelRide» (senza luogo e senza dislivello) sono virtuali */
function wcTypeIt(it){return !spName(it[0])&&(it[2]==='Ride'||it[2]==='GravelRide')&&((!it[8]&&!(it[5]>0))||/whoosh|zwift|rouvy|indoor|rulli|virtual|trainer/i.test(it[6]||''))?'virtuale':wcType(it[2]);}
/* mese: la casella prende il colore del tipo di attività; due o più tipi diversi = casella divisa */
const TPN={strada:'Strada',gravel:'Gravel',mtb:'MTB',ebike:'E-bike',virtuale:'Virtuale'};
function tpName(it){const k=wcTypeIt(it);return TPN[k]||SPORT_IT[it[2]]||it[2]||'Altro';}
const WCC={strada:'#e4572e',gravel:'#c08a2b',mtb:'#3a9a4a',ebike:'#8e5bd6',virtuale:'#2f7fd8',altro:'#8a8f98'};
function mtBg(d){const t=[...new Set(acts().filter(it=>it[1]>=d&&it[1]<addDays(d,1)).map(wcTypeIt))];if(!t.length)return '';
  /* come le schede in alto: sfumatura diagonale del colore del tipo; più tipi = una fetta sfumata ciascuno */
  const g=k=>{const c=WCC[k]||WCC.altro;return `linear-gradient(160deg,color-mix(in srgb,${c} 26%,var(--card)) 0%,color-mix(in srgb,${c} 9%,var(--card)) 100%)`;},n=t.length;
  const bg=n===1?`background:${g(t[0])}`:`background:${t.map(g).join(',')};background-size:${(100/n).toFixed(2)}% 100%;background-repeat:no-repeat;background-position:${t.map((_,i)=>`${(i*100/(n-1)).toFixed(2)}% 0`).join(',')}`;
  return ` style="--tc:${WCC[t[0]]||WCC.altro};${bg}"`;}
function vWeek(mon){
  const td=today();
  return '<div class="panel"><div class="wcal">'+[...Array(7)].map((_,i)=>{
    const d=addDays(mon,i),list=acts().filter(it=>it[1]>=d&&it[1]<addDays(d,1));
    return `<div class="wcd${d===td?' today':''}${list.length?' has':' empty'}"${list.length?mtBg(d):''} data-act="goDay" data-d="${d}"><div class="wch"><span>${GGL[i]}</span><b>${+d.slice(8,10)} ${MESI3[+d.slice(5,7)-1]}</b></div>${list.map(it=>{
      const pf=S.P.perf?.get(it[0]),cv=S.P.map?.get(it[0]),bits=[];
      const U=(v,u)=>`<span><b>${v}</b>${u?`<small>${u}</small>`:''}</span>`;
      bits.push(U(hm(it[4]),'h'));if(it[3]>0)bits.push(U(fmtKm(it[3]/1000),'km'));if(it[5]>0)bits.push(U(nf0.format(it[5]),'m'));
      const pw=[pf?.[1]?U(nf0.format(pf[1]),'W med'):'',cv?.[0]?U(nf0.format(cv[0]),'W max'):''].join('');
      return `<div class="wci t-${wcTypeIt(it)}" data-act="wcAct" data-id="${esc(it[0])}" title="${esc(it[6]||'Attività')}"><span class="wcs"><em class="tp">${esc(tpName(it))}</em><small>${it[1].slice(11,16)}</small></span><span class="wcn">${esc(it[6]||'Attività')}</span><span class="wst">${bits.join('')}</span>${pw?`<span class="wst wpw">${pw}</span>`:''}</div>`;}).join('')}</div>`;
  }).join('')+'</div></div>';
}
function vMonth(lo,hi,clip){
  const start=mondayOf(lo),td=today();
  const cells=[];for(let d=start;d<hi||((new Date(d+'T12:00:00').getDay()+6)%7)!==0;d=addDays(d,1)) cells.push(d);
  const vals=cells.map(d=>({d,t:sum(d,addDays(d,1))}));
  const max=Math.max(...vals.filter(x=>x.d>=lo&&x.d<hi).map(x=>mval(x.t)),0);
  const lvl=v=>!v||!max?'':'l'+Math.max(1,Math.ceil(v/max*4));
  const MT=[['km','Km'],['ore','Ore'],['disl','Dislivello']];
  let h='<div class="panel"><div class="mtop"><div class="seg mini mtog" aria-label="Valore nelle caselle">'+MT.map(([k,l])=>`<button class="${S.cal.metric===k?'on':''}" data-act="metric" data-v="${k}">${l}</button>`).join('')+'</div></div><div class="mgrid">'+GG.map(g=>`<div class="wd">${g}</div>`).join('')+'<div class="wd">Sett.</div>';
  for(let i=0;i<vals.length;i+=7){
    for(const x of vals.slice(i,i+7)){
      const v=mval(x.t),out=x.d<lo||x.d>=hi,l=out?[]:acts().filter(it=>it[1]>=x.d&&it[1]<addDays(x.d,1));
      h+=`<div class="cell ${out?'out':lvl(v)}${l.length?' has':''}${l.length===1?' one':''} ${x.d===td?'today':''}"${out?'':mtBg(x.d)} data-act="goDay" data-d="${x.d}" data-tip="${esc(tipOf(itDate(x.d),x.t))}"><span class="dn"><b>${+x.d.slice(8,10)}</b>${!out&&dayRec(x.d)?' <span class="star" title="Record di potenza">★</span>':''}</span>${l.length?'<span class="mnl">'+l.map(it=>{const pw=S.P.perf?.get(it[0])?.[1],b=[`<span><b>${hm(it[4])}</b></span>`];if(it[3]>0)b.push(`<span><b>${fmtKm(it[3]/1000)}</b><small>km</small></span>`);if(it[5]>0)b.push(`<span><b>${nf0.format(it[5])}</b><small>m</small></span>`);{const v=it[7]>0?it[7]*3.6:(it[4]>0&&it[3]>0?it[3]/it[4]*3.6:0);if(v)b.push(`<span><b>${nf1.format(v)}</b><small>km/h</small></span>`);}if(pw)b.push(`<span><b>${nf0.format(pw)}</b><small>W</small></span>`);{const mx=S.P.map?.get(it[0])?.[0];if(mx)b.push(`<span><b>${nf0.format(mx)}</b><small>W max</small></span>`);}return `<span class="mna t-${wcTypeIt(it)}" data-act="wcAct" data-id="${esc(it[0])}"><em class="tp">${esc(tpName(it))}</em><span>${esc(it[6]||SPORT_IT[it[2]]||'Attività')}</span></span><span class="mns" data-act="wcAct" data-id="${esc(it[0])}">${b.join('')}</span>`;}).join('')+'</span>':''}<span class="v">${v?mshort(v):''}</span></div>`;
    }
    const w=vals[i].d,we=addDays(w,7),wt=clip?sum(w<lo?lo:w,we>hi?hi:we):sum(w,we);
    h+=`<div class="cell wk" data-act="goWeek" data-d="${w}" data-tip="${esc(tipOf('Settimana dal '+itDate(w),wt))}"><span class="dn">tot.</span><span class="v">${mval(wt)?mshort(mval(wt)):''}</span>${wt.n?`<span class="wkx"><span><b>${fmtKm(wt.km)}</b><small>km</small></span><span><b>${fmtH(wt.s)}</b></span><span><b>${nf0.format(wt.e)}</b><small>m</small></span><em>${wt.n} ${wt.n===1?'uscita':'uscite'}</em></span>`:''}</div>`;
  }
  h+='</div></div>';
  return h;
}
function vAll(){
  const years=[...new Set(acts().map(it=>it[1].slice(0,4)))].sort();
  if(!years.length) return '';
  const ys=years.map(y=>({y,t:sum(`${y}-01-01`,`${+y+1}-01-01`)}));
  const vals=ys.map(x=>mval(x.t)),max=Math.max(...vals,0);
  const step=niceStep(max||1),top=Math.ceil((max||1)/step)*step;
  const imax=vals.indexOf(max);
  let h='<div class="panel"><h3>'+(S.cal.metric==='km'?'Km':S.cal.metric==='ore'?'Ore in movimento':'Dislivello (m)')+' per anno</h3><div class="chart">';
  for(let v=0;v<=top+1e-9;v+=step) h+=`<div class="gl" style="bottom:${(v/top*100).toFixed(2)}%"><span>${mshort(v)}</span></div>`;
  h+='<div class="bars">'+ys.map((x,i)=>{const pct=vals[i]/top*100;
    return `<div class="b" data-act="goYear" data-d="${x.y}-01-01" data-tip="${esc(tipOf('Anno '+x.y,x.t))}">${i===imax&&max?`<span class="top" style="bottom:calc(${pct.toFixed(2)}% + 4px)">${mshort(vals[i])}</span>`:''}<i style="height:${pct.toFixed(2)}%"></i></div>`;}).join('')+'</div></div>';
  h+='<div class="blabels">'+years.map(y=>`<span>${y}</span>`).join('')+'</div></div>';
  h+=`<div class="panel" style="margin-top:12px"><h3>Tutti gli anni</h3><table class="t"><tr><th>Anno</th><th>Km</th><th>Ore</th><th>Dislivello</th><th>Uscite</th></tr>${[...ys].reverse().map(x=>`<tr class="click" data-act="goYear" data-d="${x.y}-01-01"><td>${x.y}</td><td>${fmtKm(x.t.km)}</td><td>${fmtH(x.t.s)}</td><td>${nf0.format(x.t.e)} m</td><td>${x.t.n}</td></tr>`).join('')}</table></div>`;
  return h;
}
function vYear(lo){
  const y=+lo.slice(0,4);
  const ms=[...Array(12)].map((_,i)=>{const a=`${y}-${pad(i+1)}-01`;return {i,a,t:sum(a,nextMonth(y,i+1))};});
  const vals=ms.map(x=>mval(x.t)),max=Math.max(...vals,0);
  const step=niceStep(max||1),top=Math.ceil((max||1)/step)*step;
  const imax=vals.indexOf(max);
  let h='<div class="panel"><h3>'+(S.cal.metric==='km'?'Km':S.cal.metric==='ore'?'Ore in movimento':'Dislivello (m)')+' per mese</h3><div class="chart">';
  for(let v=0;v<=top+1e-9;v+=step) h+=`<div class="gl" style="bottom:${(v/top*100).toFixed(2)}%"><span>${mshort(v)}</span></div>`;
  h+='<div class="bars">'+ms.map((x,i)=>{const pct=vals[i]/top*100;
    return `<div class="b" data-act="goMonth" data-d="${x.a}" data-tip="${esc(tipOf(MESI[i]+' '+y,x.t))}">${i===imax&&max?`<span class="top" style="bottom:calc(${pct.toFixed(2)}% + 4px)">${mshort(vals[i])}</span>`:''}<i style="height:${pct.toFixed(2)}%"></i></div>`;}).join('')+'</div></div>';
  h+='<div class="blabels">'+MESI3.map(m=>`<span>${m}</span>`).join('')+'</div>';
  h+=`<details><summary>Mostra i numeri mese per mese</summary><table class="t"><tr><th>Mese</th><th>Km</th><th>Ore</th><th>Dislivello</th><th>Uscite</th></tr>${ms.map(x=>`<tr class="click" data-act="goMonth" data-d="${x.a}"><td>${MESI[x.i]}</td><td>${fmtKm(x.t.km)}</td><td>${fmtH(x.t.s)}</td><td>${nf0.format(x.t.e)} m</td><td>${x.t.n}</td></tr>`).join('')}</table></details></div>`;
  const years=[...new Set(acts().map(it=>it[1].slice(0,4)))].sort().reverse();
  h+=`<div class="panel" style="margin-top:12px"><h3>Tutti gli anni</h3><table class="t"><tr><th>Anno</th><th>Km</th><th>Ore</th><th>Dislivello</th><th>Uscite</th></tr>${years.map(yy=>{const t=sum(`${yy}-01-01`,`${+yy+1}-01-01`);
    return `<tr class="click ${+yy===y?'cur':''}" data-act="goYear" data-d="${yy}-01-01"><td>${yy}</td><td>${fmtKm(t.km)}</td><td>${fmtH(t.s)}</td><td>${nf0.format(t.e)} m</td><td>${t.n}</td></tr>`;}).join('')}</table></div>`;
  return h;
}

/* ---------- esportazione ---------- */
function flash(msg){const f=document.getElementById('flash');f.innerHTML=`<div class="flash">${esc(msg)}</div>`;clearTimeout(flash.t);flash.t=setTimeout(()=>f.innerHTML='',3500);}
const dec=(v,d=1)=>v===''||v==null?'':Number(v).toFixed(d).replace('.',',');
function csv(rows){return '﻿'+rows.map(r=>r.map(v=>{v=String(v??'');return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join(';')).join('\r\n');}
const BACKUP_COLS=['components','bikes','settings','rides','sync','acts','pc','perf','gearmap','gearover','rideset','punct','punctauto'];
async function exportBackup(){
  if(!S.db||!S.dl) return;
  try{
    flash('Preparo il backup…');
    const docs={};
    for(const c of BACKUP_COLS){const snap=await S.db.collection(c).get();snap.docs.forEach(d=>{docs[c+'/'+d.id]=d.data();});}
    const r=await S.dl.save({filename:`contakm-backup-${today()}.json`,data:JSON.stringify({app:'contakm',v:1,exported:new Date().toISOString(),docs})});
    if(r?.status==='saved') flash('Backup salvato ('+Object.keys(docs).length+' documenti).');
  }catch(e){
    if(e?.code==='declined') return;
    flash('Backup non riuscito ('+(e?.code||'errore')+').');
  }
}
async function exportCsv(kind){
  if(!S.dl){flash('Il download non è disponibile in questa vista.');return;}
  let rows,name;
  try{
    if(kind==='comp'){
      await Promise.all([...new Set(S.comps.map(c=>c.bikeId))].map(id=>loadCache(id).catch(()=>{})));
      rows=[['Bici','Tipo','Componente','Categoria','Marca','Modello','Larghezza (mm)','Forature','Stato','Montato','Tolto','Km','Ore','D+ (m)','D− (m)','Uscite','Costo (€)','€/h','Soglia km','Soglia ore','Note']];
      [...S.comps].sort((a,b)=>bikeName(a.bikeId).localeCompare(bikeName(b.bikeId))||String(a.installedAt).localeCompare(b.installedAt)).forEach(c=>{
        const st=stats(c);
        rows.push([bikeName(c.bikeId),TYPE_LABEL[c.type]||'Altro',c.name,isTyre(c)?tyreCat(c):'',c.brand||'',c.model||'',c.width??'',isTyre(c)?punctOf(c):'',c.retiredAt?'In pensione':'In uso',itDate(c.installedAt),c.retiredAt?itDate(c.retiredAt):'',st.ready?dec(st.km):'',st.ready?dec(st.s/3600):'',st.ready?dec(st.up,0):'',st.ready?dec(st.down,0):'',st.ready?st.n:'',Number(c.cost)>0?dec(c.cost,2):'',costPerH(c,st)!=null?dec(costPerH(c,st),3):'',c.thrKm??'',c.thrH??'',c.notes||'']);
      });
      name=`componenti-bici-${today()}.csv`;
    } else {
      rows=[['Data','Ora','Attività','Sport','Km','Ore in movimento','Dislivello (m)','Velocità media (km/h)','Battiti medi','Potenza media (W)','Partenza','Bici']];
      [...S.A.map.values()].sort((a,b)=>a[1]<b[1]?-1:1).forEach(it=>rows.push([itDate(it[1].slice(0,10)),it[1].slice(11,16),it[6],SPORT_IT[it[2]]||it[2],dec(it[3]/1000,2),dec(it[4]/3600,2),dec(it[5],0),it[7]!=null?dec(it[7]*3.6,1):'',S.P.perf?.get(it[0])?.[0]??'',S.P.perf?.get(it[0])?.[1]??'',it[8]||'',rideBike(it)?bikeName(rideBike(it)):'']));
      name=`attivita-strava-${today()}.csv`;
    }
    const r=await S.dl.save({filename:name,data:csv(rows)});
    if(r?.status==='saved') flash('File salvato.');
  }catch(e){
    if(e?.code==='declined') return;
    if(e?.code==='rate_limited'){flash('C’è già un download in attesa: riprova tra un attimo.');return;}
    flash('Esportazione non riuscita ('+(e?.code||'errore')+').');
  }
}

/* ---------- record di potenza: storico e ultimi 30 giorni, valutati al momento dell'uscita ---------- */
function recIndex(){
  const key=(S.P.map?.size||0)+'|'+(S.A.map?.size||0)+'|'+(S.P.job?.done||0)+'|'+S.XC.ver+'|'+(S.U?.ver||0);
  if(S.P.riKey===key) return S.P.ri;
  const list=[];
  const rm=rideMap();if(S.P.map&&S.A.map) for(const [id,cv] of S.P.map){if(!cv||xcl(id,'p','r'))continue;const a=rm.get(id);if(!a||!CYC.has(a[2]))continue;list.push([a[1],id,cv]);}
  list.sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:0);
  const best=DUR.map(()=>0),ri=new Map();let j=0;
  for(let k=0;k<list.length;k++){
    const [st,id,cv]=list[k],lo=addDays(st.slice(0,10),-30)+st.slice(10);
    while(j<k&&list[j][0]<lo) j++;
    const all=[],m30=[],pv={};
    cv.forEach((v,i)=>{
      if(v==null||!(v>0)) return;
      if(best[i]>0&&v>best[i]) {all.push(i);pv[i]=best[i];return;}
      let mx=0,has=false;for(let q=j;q<k;q++){const w=list[q][2][i];if(w!=null&&w>0){has=true;if(w>mx)mx=w;}}
      if(!has) {m30.push(i);return;}
      if(v>mx) {m30.push(i);pv[i]=mx;}
    });
    cv.forEach((v,i)=>{if(v!=null&&v>best[i])best[i]=v;});
    if(all.length||m30.length) ri.set(id,{all,m30,cv,pv});
  }
  S.P.ri=ri;S.P.riKey=key;return ri;
}
const recLbl=i=>DUR[i]===1?'picco':durLbl(DUR[i]);
function recLine(it){
  const r=recIndex().get(it[0]);if(!r) return '';
  let h='';
  const one=i=>`<span class="rv">${esc(recLbl(i))} <b>${nf0.format(r.cv[i])} W</b>${r.pv[i]!=null?`<small> (+${nf0.format(r.cv[i]-r.pv[i])})</small>`:''}</span>`;
  if(r.all.length) h+=`<div class="rbadge all" title="Miglior valore di sempre fino a quel giorno; tra parentesi quanto hai migliorato il record precedente">🏆 Record storico: ${r.all.map(one).join(' · ')}</div>`;
  if(r.m30.length) h+=`<div class="rbadge m30" title="Migliore dei 30 giorni precedenti; tra parentesi di quanto">⚡ Record 30 giorni: ${r.m30.map(one).join(' · ')}</div>`;
  return `<div class="rbadges">${h}</div>`;
}

/* record di distanza, dislivello, velocità massima e tratti più veloci (10 km … 200 km): storici e 30 giorni, tra uscite dello stesso tipo */
function recOIndex(){
  const key=(S.A.map?.size||0)+'|'+(S.P.sb?.size||0)+'|'+(S.P.job?.done||0)+'|'+S.XC.ver+'|'+(S.U?.ver||0)+'|'+(S.K?.ver||0)+'|'+(S.XD?.ver||0)+'|'+(S.H?.works?.size||0);
  if(S.P.roKey===key) return S.P.ro;
  const M=[['📏 Distanza',it=>it[3]>0?it[3]:null,1,v=>fmtKm(v/1000)+' km',d=>'+'+fmtKm(d/1000)+' km'],
    ['⛰ Dislivello',it=>elevR(it)>0?it[5]:null,1,v=>nf0.format(v)+' m',d=>'+'+nf0.format(d)+' m'],
    ['⏱ Tempo in movimento',it=>it[4]>0?it[4]:null,1,v=>fmtClock(v),d=>'+'+fmtClock(d)],
    ['🚀 Velocità massima',it=>{const x=S.P.sb?.get(it[0]);return x&&x[0]>0?x[0]/10:null;},1,v=>nf1.format(v)+' km/h',d=>'+'+nf1.format(d)+' km/h'],
    ...SBD.map(([D,l],k)=>['⏱ '+l+' più veloci',it=>{const x=S.P.sb?.get(it[0]);return x&&x[k+1]>0?x[k+1]:null;},-1,v=>fmtClock(v)+' · '+nf1.format(D/v*3.6)+' km/h',d=>'−'+fmtClock(d)])];
  /* distanza, dislivello e tempo: tutte le uscite in bici insieme (anche virtuali); velocità: solo stesso tipo */
  const ro=new Map();
  for(const [Mx,gk] of [[M.slice(0,3),it=>CYC.has(it[2])?'bici':wcType(it[2])],[M.slice(3),it=>wcType(it[2])]]){
  const groups=new Map();
  /* tutte le uscite: Strava, Karoo, Watch e file caricati, mai le eliminate */
  /* su Strava ma con il file del Karoo: distanza, tempo e dislivello del Karoo (regola 13/12/2026) */
  const KI=window.__ck&&S.K?.doc&&typeof karooIdx==='function'?karooIdx().byStrava:null;
  for(const it0 of allRides().filter(it=>!S.XD.items[it[0]])){const k=KI?.has(it0[0])?S.K.doc.items?.[KI.get(it0[0])]:null;
    const it=k?Object.assign(it0.slice(),{3:k[3]>0?k[3]:it0[3],4:k[4]>0?k[4]:it0[4],5:k[5]!=null?k[5]:it0[5]}):it0;const g=gk(it);if(!groups.has(g))groups.set(g,[]);groups.get(g).push(it);}
  for(const list of groups.values()){
    list.sort((x,y)=>x[1]<y[1]?-1:x[1]>y[1]?1:0);
    const M=Mx,V=list.map(it=>M.map(m=>m[1](it))),best=M.map(()=>null);let j=0;
    for(let k=0;k<list.length;k++){
      const st=list[k][1],lo=addDays(st.slice(0,10),-30)+st.slice(10);while(j<k&&list[j][1]<lo)j++;
      const all=[],m30=[];
      M.forEach((m,i)=>{const v=V[k][i];if(v==null)return;const better=(a,b)=>m[2]>0?a>b:a<b;
        if(best[i]!=null&&better(v,best[i])){all.push([m[0],m[3](v),m[4](Math.abs(v-best[i]))]);return;}
        let p=null;for(let q=j;q<k;q++){const w=V[q][i];if(w!=null&&(p==null||better(w,p)))p=w;}
        if(p!=null&&better(v,p))m30.push([m[0],m[3](v),m[4](Math.abs(v-p))]);});
      V[k].forEach((v,i)=>{if(v!=null&&(best[i]==null||(M[i][2]>0?v>best[i]:v<best[i])))best[i]=v;});
      if(all.length||m30.length){const o=ro.get(list[k][0]);if(o){o.all.push(...all);o.m30.push(...m30);}else ro.set(list[k][0],{all,m30});}
    }
  }
  }
  S.P.ro=ro;S.P.roKey=key;return ro;
}
/* coppa accanto al nome: oro = record di sempre (anche potenza) o PR Strava; argento = record dei 30 giorni */
function recCup(it){
  const r=recIndex().get(it[0]),o=recOIndex().get(it[0]),pr=+it[9]||0;
  const g=pr>0||r?.all.length||o?.all.length,sv=!g&&(r?.m30.length||o?.m30.length);
  if(!g&&!sv) return '';
  const t=g?[r?.all.length||o?.all.length?'Record di sempre':'',pr?pr+' PR Strava':''].filter(Boolean).join(' · '):'Record degli ultimi 30 giorni';
  return `<span class="rcup ${g?'gold':'silver'}" title="${t}" aria-label="${t}">🏆</span>`;
}
function hasRec(it){return !!(it&&(recIndex().get(it[0])||recOIndex().get(it[0])));}
function recTab(it){
  const r=recIndex().get(it[0]),o=recOIndex().get(it[0])||{all:[],m30:[]},row=(l,v,d)=>`<div class="recrow"><span>${esc(l)}</span><b>${v}</b><small>${d}</small></div>`;
  const pw=(i,arr)=>arr.map(i=>['⚡ Potenza '+recLbl(i),nf0.format(r.cv[i])+' W',r.pv[i]!=null?'+'+nf0.format(r.cv[i]-r.pv[i])+' W':'']);
  const all=[...(r?pw(0,r.all):[]),...o.all],m30=[...(r?pw(0,r.m30):[]),...o.m30];
  let h='';
  if(all.length) h+=`<h4 class="ansub">🏆 Record di sempre</h4>`+all.map(x=>row(...x)).join('');
  if(m30.length) h+=`<h4 class="ansub">📅 Record degli ultimi 30 giorni</h4>`+m30.map(x=>row(...x)).join('');
  const sbw=S.P.job?.kind==='sb'?` Sto ancora leggendo le velocità delle uscite (${S.P.job.done}/${S.P.job.total}): altri record di velocità possono comparire.`:'';
  return h+`<p class="small" style="margin-top:10px">Confronto con le attività dello stesso tipo fatte prima di questa (un record di sempre non viene ripetuto nei 30 giorni); a destra di quanto hai migliorato il record precedente.${sbw}</p>`;
}

/* ---------- dettaglio di un'uscita ---------- */
const MAPS={std:{l:'Normale',u:(z,x,y)=>`https://tile.openstreetmap.org/${z}/${x}/${y}.png`,max:19,a:'© OpenStreetMap'},
  topo:{l:'Topografica',u:(z,x,y)=>`https://tile.opentopomap.org/${z}/${x}/${y}.png`,max:17,a:'© OpenTopoMap (CC-BY-SA) · © OpenStreetMap'},
  sat:{l:'Satellite',u:(z,x,y)=>`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,max:18,a:'Immagini © Esri, Maxar, Earthstar Geographics'}};
S.D={mcol:(()=>{try{return localStorage.getItem('ck_mcol')||'w'}catch(e){return 'w'}})(),map:(()=>{try{const v=localStorage.getItem('ck_map');return MAPS[v]?v:'std';}catch(e){return 'std';}})(),loading:null,err:null,cache:new Map(),x:'d',tab:'stat',cmp:'28',zones:undefined,ath:null,html:''};
const actIdFromHash=()=>location.hash.startsWith('#analisi')?'analisi':(location.hash.match(/^#uscita\/([\w-]+)/)||[])[1]||null;
const actItem=id=>S.A.map?.get(id)||(String(id).startsWith('w_')&&typeof watchItem==='function'?watchItem(id):String(id).startsWith('k_')&&typeof karooItem==='function'?karooItem(id):String(id).startsWith('u_')&&typeof fileItem==='function'?fileItem(id):null);
const fmtClock=s=>{s=Math.round(s||0);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+pad(m):m)+':'+pad(x);};
const nf2=new Intl.NumberFormat('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
const nf3=new Intl.NumberFormat('it-IT',{minimumFractionDigits:3,maximumFractionDigits:3});
