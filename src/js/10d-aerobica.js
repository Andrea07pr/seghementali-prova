/* ================= FORMA AEROBICA: riassunto cardio di ogni uscita, efficienza (EF) e deriva, pagina in Salute =================
   Riassunto per uscita (D1 'cardio/all', ~150 byte l'una, niente su R2). Misuratore scelto a mano: 'settings/actpm'.
   EF = watt ÷ battiti sui soli minuti regolari (vale per ogni uscita). Deriva: solo uscite di fondo regolari (aerEn). */
S.AE={items:{},loaded:false,dirty:false,fill:null};S.PM={items:{}};
const AE_V=2,AE_REF=150,PM_LBL={favero:'Favero Assioma',kickr:'Wahoo Kickr Core',quarq:'SRAM/Quarq',altro:'altro misuratore',unknown:'non so'};
const AE_OK=new Set(['favero','kickr']);/* i soli misuratori usati per il trend (Quarq: un lato solo, poco affidabile) */
const AE_YES=new Set(['Endurance','Steady Endurance']);
/* quale misuratore: scelto da te > scritto nel file > bilanciamento S/D (ce l'hanno solo i Favero) > rullo virtuale = Kickr > fuori prima del 13/09/2026 = Favero */
function pmAuto(D,it){
  const k=D.pm?.kind;if(k)return {k,src:'dal file'};
  const lr=D._a?.lrb;if(lr){let c=0;for(const v of lr)if(v>0&&++c>60)return {k:'favero',src:'dal bilanciamento sinistra/destra'};}
  if(it?.[2]==='VirtualRide')return {k:'kickr',src:'rullo virtuale'};
  if((D.date||'')<'2026-09-13')return {k:'favero',src:'prima del 13/09/2026'};
  return {k:'unknown',src:'non indicato'};}
function pmOfId(id,s){const m=S.PM.items[String(id)];return m?{k:m,src:'scelto da te'}:{k:s?.pm||'unknown',src:s?.pms||''};}
/* minuti regolari: dopo i primi 5, sopra 40 W, potenza che cambia poco dal minuto prima; FC del minuto contro la media dei 2 minuti (il cuore arriva in ritardo) */
function aerSteady(bins){const o=[];for(let k=5;k<bins.length;k++){const b=bins[k],a=bins[k-1];if(b.H==null||b.P==null||a.P==null)continue;const P=(a.P+b.P)/2;if(P<40||Math.abs(b.P-a.P)>Math.max(15,.2*P))continue;o.push([P,b.H]);}return o;}
/* watt a una certa FC, da tutta l'uscita (riquadro in alto nella scheda Cardio) */
function wAtHr(bins,ref){
  const pts=aerSteady(bins),n=pts.length;if(n<15)return null;const mP=pts.reduce((s,p)=>s+p[0],0)/n,mH=pts.reduce((s,p)=>s+p[1],0)/n;
  let sxy=0,sxx=0,lo=Infinity,hi=-Infinity;pts.forEach(([P,H])=>{sxy+=(P-mP)*(H-mH);sxx+=(P-mP)**2;if(H<lo)lo=H;if(H>hi)hi=H;});
  if(ref<lo-10||ref>hi+10)return null;const b=sxx?sxy/sxx:0;
  if(b>=.08&&b<=.8&&Math.sqrt(sxx/n)>=8)return {w:mP+(ref-mH)/b,b,n};
  return Math.abs(mH-ref)<=10?{w:mP+(ref-mH)/.3,b:.3,n}:null;}
function aerCalc(D,it){
  if(!D?._a||!D.hasHR||!D.hasW||!CYC.has(it?.[2]))return null;
  const c=cardioCalc(D,0,D.n-1);if(!c)return null;
  const A=D._a,t=A.t,mov=A.mov,dt=i=>i<D.n-1?Math.min(Math.max(t[i+1]-t[i],0),5):0;
  let cum=0,i0=0;for(;i0<D.n-1;i0++){if(!mov||mov[i0])cum+=dt(i0);if(cum>=600)break;}
  const sl=a=>a?a.slice(i0):null,tt=t.slice(i0),dc=decoupling(tt,sl(A.hr),sl(A.w),sl(A.vel),sl(mov),i=>i+1<tt.length?Math.min(Math.max(tt[i+1]-tt[i],0),5):0);
  const st=aerSteady(c.bins),ef=st.length>=20?st.reduce((q,p)=>q+p[0],0)/st.reduce((q,p)=>q+p[1],0):null;
  let mv=0,co=0;for(let i=0;i<D.n-1;i++){if(mov&&!mov[i])continue;const d=dt(i);mv+=d;if(!(Number(A.w[i])>0))co+=d;}
  const fe=(S.PR.ftp||[]).filter(x=>x.d<=D.date).pop(),ifr=fe&&dayDiff(fe.d,D.date)<=42&&D.np&&fe.v?D.np/fe.v:null;
  const vi=D.np&&D.pAvg?D.np/D.pAvg:null,wr=wAtHr(c.bins,AE_REF),pm=pmAuto(D,it),r2=x=>x==null?null:Math.round(x*100)/100;
  return {v:AE_V,d:D.date,m:Math.round(c.T/60),hr:Math.round(c.avg),w:Math.round(D.pAvg||0),ef:ef?Math.round(ef*1000)/1000:null,en:st.length,
    dc:dc?Math.round(dc.pct*10)/10:null,vi:r2(vi),if:r2(ifr),co:mv?r2(co/mv):null,w150:wr?Math.round(wr.w):null,t:D.tmp?.avg!=null?Math.round(D.tmp.avg):null,
    in:it[2]==='VirtualRide'||!D.route?1:0,pm:pm.k,pms:pm.src};}
/* uscita di fondo regolare? Prima il tipo di uscita (il tuo vince sempre), poi i dati */
function aerEn(s,id){
  if(s.dc==null)return {ok:0,why:'deriva non calcolabile'};
  if(s.m<45)return {ok:0,why:`troppo corta (${s.m} min, ne servono 45)`};
  const it=actItem(id),k=it?akOf(it):'';if(k)return {ok:AE_YES.has(k)?1:0,why:'tipo di uscita: '+k};
  if(s.vi==null||s.vi>1.10)return {ok:0,why:`variabilità ${nf2.format(s.vi||0)} (massimo 1,10)`};
  if(s.if!=null&&s.if>.80)return {ok:0,why:`intensità ${nf2.format(s.if)} dell’FTP (massimo 0,80)`};
  if(s.co!=null&&s.co>.15)return {ok:0,why:`${nf0.format(s.co*100)}% del tempo senza pedalare (massimo 15%)`};
  return {ok:1,why:`${s.m} min, variabilità ${nf2.format(s.vi)}${s.if!=null?`, intensità ${nf2.format(s.if)} dell’FTP`:''}`};}
const aerHot=s=>s.t>=25&&!s.in;
/* dopo ogni apertura di un'uscita: calcola e salva il riassunto se manca */
function aerAuto(D){
  if(!window.__ck||!S.db||!S.AE.loaded||!D?._a||String(D.id)==='analisi')return;const id=String(D.id),o=S.AE.items[id];if(o&&o.v===AE_V)return;
  const s=aerCalc(D,actItem(id));if(!s)return;S.AE.items[id]=s;aerSave();}
let aerT=null;function aerSave(now){S.AE.dirty=true;clearTimeout(aerT);const go=()=>{if(!S.AE.dirty)return Promise.resolve();S.AE.dirty=false;return S.db.doc('cardio/all').set({items:S.AE.items}).catch(()=>{S.AE.dirty=true;});};if(now)return go();aerT=setTimeout(go,3000);}
const aerList=()=>Object.entries(S.AE.items).filter(([id,s])=>!S.XD?.items?.[id]&&s.v===AE_V&&!s.none).map(([id,s])=>({id,...s,pm:pmOfId(id,s).k})).sort((a,b)=>a.d<b.d?-1:1);
const med=a=>{a=a.filter(v=>v!=null).sort((x,y)=>x-y);return a.length?a[Math.floor(a.length/2)]:null;};
const aerGrp=s=>!AE_OK.has(s.pm)?null:s.in?'rullo':'fuori';
const GRP_LBL={fuori:'all’aperto',rullo:'sui rulli'};
/* mediana EF nei giorni [date-days, date) di uscite simili */
function efMed(L,date,f,days,skip){return med(L.filter(s=>s.id!==skip&&s.ef!=null&&f(s)&&s.d<date&&s.d>=addDays(date,-days)).map(s=>s.ef));}
const f2=v=>v==null?'—':nf2.format(v),pct=(a,b)=>a!=null&&b?(a-b)/b*100:null;
const pctTxt=p=>p==null?'':`<b class="${Math.abs(p)<2?'':p>0?'up':'down'}">${p>=0?'▲ +':'▼ '}${nf0.format(Math.abs(p))}%</b>`;
/* ---------- scheda Cardio: fondo regolare sì/no, EF di quest'uscita contro le 6 settimane prima ---------- */
function aerSumOf(D){const id=String(D.id);let s=S.AE.items[id];if(!s||s.none||s.v!==AE_V)s=aerCalc(D,actItem(id));return s?{...s,id,pm:pmOfId(id,s).k}:null;}
function aerHead(D){
  if(!window.__ck||!D.hasW)return '';const s=aerSumOf(D);if(!s)return '';const id=s.id,e=aerEn(s,id),pm=pmOfId(id,s),g=aerGrp(s);
  const m=g&&s.ef!=null?efMed(aerList(),s.d,x=>x.pm===s.pm&&x.in===s.in,42,id):null,p=pct(s.ef,m);
  return `<div class="aehead"><p><b>Uscita di fondo regolare: ${e.ok?'sì':'no'}</b> · ${esc(e.why)}${e.ok&&aerHot(s)?` · <b>caldo</b> (${s.t} °C): la deriva non conta nel trend`:''} · <button class="linkbtn" data-act="akind" data-id="${esc(id)}">tipo di uscita</button></p>
    <p>Efficienza (EF) sui minuti regolari: <b>${f2(s.ef)}</b> W per battito${s.ef!=null?` (${s.en} minuti)`:' (servono almeno 20 minuti regolari)'}${p!=null?` · ${pctTxt(p)} rispetto alle 6 settimane prima (${f2(m)}, ${GRP_LBL[g]} con ${PM_LBL[s.pm]})`:s.ef!=null&&g?' · nessuna uscita simile nelle 6 settimane prima':''}</p>
    <p class="small">Misuratore di potenza: <b>${PM_LBL[pm.k]}</b> (${esc(pm.src)})${g?'':' · non usato per il trend'} · <button class="linkbtn" data-act="apm" data-id="${esc(id)}">cambia</button></p></div>`;}
function aerSug(D){
  if(!window.__ck||!D.hasW)return '';const s=aerSumOf(D);if(!s)return '';const e=aerEn(s,s.id),SUG=[];
  if(e.ok&&s.dc>=5&&aerHot(s))SUG.push(`Deriva alta con ${s.t} °C: con il caldo tieni la FC 5–10 bpm più bassa e bevi di più.`);
  else if(e.ok&&s.m>=90&&s.dc>=8)SUG.push(`Deriva del ${nf1.format(s.dc)}% su un’uscita lunga: mangia e bevi prima e con regolarità.`);
  else if(e.ok&&s.dc<5)SUG.push(`Deriva sotto il 5%: hai tenuto bene lo sforzo per tutta l’uscita.`);
  const g=aerGrp(s);if(g&&s.ef!=null){const L=aerList(),a=efMed(L,s.d,x=>aerGrp(x)===g,42,s.id),b=efMed(L,addDays(s.d,-42),x=>aerGrp(x)===g,42,s.id),p=pct(a,b);
    if(p!=null&&Math.abs(p)>=4)SUG.push(p>0?`Le ultime 6 settimane ${GRP_LBL[g]}: efficienza +${nf0.format(p)}% rispetto alle 6 prima, la forma sta salendo.`:`Le ultime 6 settimane ${GRP_LBL[g]}: efficienza ${nf0.format(p)}% rispetto alle 6 prima: stanchezza, caldo o poco allenamento.`);}
  return SUG.length?`<h3 class="crh">Suggerimenti</h3><ul class="aesug">${SUG.map(x=>`<li>${x}</li>`).join('')}</ul>`:'';}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-aer]');if(!b)return;const a=b.dataset.aer;if(a==='fill')aerFill();if(a==='fillstop'&&S.AE.fill)S.AE.fill.stop=true;});
/* ---------- storico: tutte le uscite con potenza dal 1° marzo 2025 (i Favero) ---------- */
function aerTodo(){if(!S.A.map||!S.P.map)return [];return [...S.A.map.values()].filter(it=>it[1]>='2025-03-01'&&CYC.has(it[2])&&(S.P.map.has(it[0])||S.P.map.has(String(it[0])))&&!S.XD?.items?.[String(it[0])]&&S.AE.items[String(it[0])]?.v!==AE_V).map(it=>String(it[0]));}
async function aerFill(){
  if(S.AE.fill?.run)return;const todo=aerTodo(),F=S.AE.fill={run:true,i:0,n:todo.length,stop:false,msg:''};render();
  for(const id of todo){if(F.stop)break;F.i++;const had=S.D.cache.has(id);
    try{await loadDetail(id);}catch(e){}
    const er=S.D.err?.id===id?S.D.err.e:null;if(er&&isRate(er)){F.msg='Strava ha chiesto una pausa: riprova tra 15 minuti.';break;}
    S.AE.dirty=true;const D=S.D.cache.get(id),s=D?aerCalc(D,actItem(id)):null;S.AE.items[id]=s||{v:AE_V,d:(actItem(id)?.[1]||'').slice(0,10),none:1};
    if(!had&&id!==String(actIdFromHash()))S.D.cache.delete(id);
    if(F.i%10===0)await aerSave(true);render();await new Promise(r=>setTimeout(r,250));}
  await aerSave(true);F.run=false;if(!F.msg)F.msg=F.stop?'Fermato.':'Fatto.';render();}
function aerFillCard(){
  if(!window.__ck)return '';const F=S.AE.fill;
  if(F?.run)return `<p class="small">Calcolo lo storico: ${F.i} di ${F.n} uscite… <button class="linkbtn" data-aer="fillstop">ferma</button></p>`;
  const n=aerTodo().length;return n?`<p class="small">${n} uscite con potenza dal 1° marzo 2025 non sono ancora calcolate · <button class="linkbtn" data-aer="fill">calcola</button>${F?.msg?' · '+esc(F.msg):''}</p>`:(F?.msg?`<p class="small">${esc(F.msg)}</p>`:'');}
/* ---------- Salute: riquadro e pagina ---------- */
const AE_COL='#c8323c';
function aerNow(L,date){const o={};for(const g of ['fuori','rullo']){const a=efMed(L,addDays(date,1),s=>aerGrp(s)===g,42),b=efMed(L,addDays(date,-41),s=>aerGrp(s)===g,42);if(a!=null)o[g]={v:a,p:pct(a,b),b};}
  const E=L.filter(s=>s.d<=date&&s.d>addDays(date,-42)&&!aerHot(s)&&aerEn(s,s.id).ok);o.dc=med(E.map(s=>s.dc));o.n=E.length;return o;}
function aerTile(){if(!window.__ck)return '';const o=aerNow(aerList(),today()),g=o.fuori?'fuori':o.rullo?'rullo':null,x=g?o[g]:null;
  return vitSmall('aerobica','Forma aerobica',AE_COL,x?nf2.format(x.v)+'<small> W/bpm</small>':'—',x?`efficienza ${GRP_LBL[g]}${x.p!=null?` · ${x.p>=0?'▲ +':'▼ '}${nf0.format(Math.abs(x.p))}% in 6 sett.`:''}`:'efficienza: nessuna uscita nelle ultime 6 settimane','');}
function aerSummary(date){const o=aerNow(aerList(),date),box=(l,v,sub)=>`<div><span>${l}</span><b>${v}</b><small class="muted">${sub}</small></div>`;
  return `<div class="hcard hbigcard"><div class="hct"><span class="hdot" style="background:${AE_COL}"></span>Forma aerobica · 6 settimane fino al ${itDate(date)}</div><div class="estbig aesum">
    ${['fuori','rullo'].map(g=>o[g]?box('Efficienza '+GRP_LBL[g],nf2.format(o[g].v)+' <small>W/bpm</small>',o[g].p!=null?`${pctTxt(o[g].p)} rispetto alle 6 prima (${f2(o[g].b)})`:'nessun confronto con le 6 prima'):'').join('')}
    ${box('Deriva sulle uscite di fondo',o.dc!=null?nf1.format(o.dc)+'%':'—',o.n?`${o.n} uscite · sotto 5% = buona tenuta`:'nessuna uscita di fondo regolare')}</div>
    <p class="small">Efficienza = watt per battito sui minuti regolari di ogni uscita: se sale sei più in forma. Si confronta all’aperto con all’aperto e rulli con rulli.</p></div>`;}
function aerBuckets(lo,hi){const end=hi>today()?addDays(today(),1):hi,n=Math.max(1,dayDiff(lo,end)),st=n>800?30:n>120?7:1,B=[];for(let x=lo;x<end;x=addDays(x,st))B.push({a:x,b:addDays(x,st)>end?end:addDays(x,st)});return {B,st};}
/* grafico con cursore e punto fisso (vitGraph); serie: {l,c,v,dot,line,hollow,fmt,leg} */
function aerChart(id,B,st,series,ref){
  if(!series.some(x=>x.v.some(v=>v!=null)))return '<p class="small">Nessun dato in questo periodo.</p>';
  const all=series.flatMap(x=>x.v).filter(v=>v!=null);if(ref!=null)all.push(ref);
  let lo=Math.min(...all),hi=Math.max(...all);const pd=(hi-lo)*.15||Math.abs(hi)*.05||1;lo-=pd;hi+=pd;const n=B.length,xs=B.map((b,i)=>(i+.5)/n),Y=v=>(200-(v-lo)/(hi-lo)*200).toFixed(1),X=i=>(xs[i]*1000).toFixed(1);
  const yt=niceTicks(lo,hi,4).filter(v=>v>=lo&&v<=hi);let svg=yt.map(v=>`<line x1="0" x2="1000" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join('');
  if(ref!=null)svg+=`<line x1="0" x2="1000" y1="${Y(ref)}" y2="${Y(ref)}" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/>`;
  for(const x of series){if(x.line){const p=x.v.map((v,i)=>v==null?null:X(i)+','+Y(v)).filter(Boolean);if(p.length>1)svg+=`<path d="M${p.join('L')}" fill="none" stroke="${x.c}" stroke-width="2.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;}
    if(x.dot)svg+=x.v.map((v,i)=>v==null?'':`<circle cx="${X(i)}" cy="${Y(v)}" r="${x.hollow?2.6:3.2}" fill="${x.hollow?'var(--card)':x.c}" stroke="${x.c}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`).join('');}
  const fd=d=>st===1?itDate(d):st===7?'sett. '+itDate(d):d.slice(5,7)+'/'+d.slice(0,4);
  const labels=B.map((b,i)=>fd(b.a)+series.map(x=>x.v[i]==null?'':` · ${x.l} ${x.fmt(x.v[i])}`).join(''));
  const extra=yt.map(v=>`<span class="yl" style="top:${(Y(v)/2).toFixed(1)}%">${series[0].fmt(v)}</span>`).join('');
  const leg=[...new Set(series.map(x=>`<span class="ylg"><i style="background:${x.c}"></i>${x.leg||x.l}</span>`))].join('');
  return `<div class="bar" style="margin:6px 0 0">${leg}</div>`+vitGraph(id,xs,labels,B.map(b=>b.a),svg,extra,B.map(b=>b.a));}
function aerRides(lo,hi,open){const L=aerList().filter(s=>s.d>=lo&&s.d<hi);if(!L.length)return '<p class="small">Nessuna uscita con FC e potenza in questo periodo.</p>';
  const t=`<div class="tscroll"><table class="t"><tr><th>Data</th><th>Min</th><th>Fondo regolare</th><th>EF</th><th>Deriva</th><th>°C</th><th>Misuratore</th></tr>
  ${L.slice().reverse().map(s=>{const e=aerEn(s,s.id);return `<tr><td><a href="#uscita/${esc(s.id)}">${itDate(s.d)}</a></td><td class="mono">${s.m}</td><td>${e.ok?'sì':`<span class="small">no · ${esc(e.why)}</span>`}</td><td class="mono">${f2(s.ef)}</td><td class="mono">${s.dc==null?'—':e.ok?nf1.format(s.dc)+'%'+(aerHot(s)?' (caldo)':''):`<span class="aegrey" title="${esc(e.why)}">${nf1.format(s.dc)}%</span>`}</td><td class="mono">${s.t??'—'}${s.in?' (dentro)':''}</td><td class="small">${PM_LBL[s.pm]}</td></tr>`;}).join('')}</table></div>`;
  return open?`<div class="hcard hbigcard"><div class="hct">Uscite (${L.length})</div>${t}</div>`:`<details class="hcard hbigcard aedet"><summary class="hct">Uscite del periodo (${L.length}) ›</summary>${t}</details>`;}
