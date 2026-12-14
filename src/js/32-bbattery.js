
/* ================= SALUTE: Body Battery (5–100) =================
 Modello minuto per minuto:
 - nel sonno ricarica: k·Q·R·(100−BB)  (più si è carichi, più lenta la ricarica)
   Q = qualità del sonno dalle fasi (profondo e REM valgono di più, sveglio zero)
   R = prontezza: ln HRV e FC a riposo della notte rispetto ai 60 giorni prima (z-score, metodo Plews/Kiviniemi)
   D = ore dormite ÷ obiettivo sonno (max 1): una notte corta ricarica meno; il bonus HRV si riduce allo stesso modo
   disturbi del respiro nel sonno (Apple) sopra il solito: Q fino a −15%
   banca del sonno (34-sleepbank.js) delle notti prima: ogni ora di debito abbassa il tetto di ricarica
   (meno se HRV e FC a riposo della notte sono migliori del solito: R>1 toglie fino al 30% del calo)
 - da svegli consuma: base fissa + carico TRIMP di Banister sulla riserva cardiaca
   HRR = (FC − FC riposo)/(FC max − FC riposo), TRIMP/min = HRR·0,64·e^(1,92·HRR)
   se i battiti non mostrano sforzo ma le calorie attive (ogni 5 min) sono alte (camminare, portare pesi): consumo in più
 - riposo tranquillo da svegli (HRR < 8% e niente passi) ricarica un poco */
var BBK={sleep:0.004,base:0.05,act:0.2,rest:0.04,debt:2.5,debtMax:25,eff:0.05,bd:0.15,rc:0.3,rcMax:96,st:0.20};
const BBT0=0.15*0.64*Math.exp(1.92*0.15);/* TRIMP sotto cui non c'è sforzo né stress */
const BBST={sleep:['Sonno',HC.sleep],rest:['Riposo',HC.blue],norm:['Sveglio',HC.gray],stress:['Stress',HC.orange],act:['Attività',HC.heart]};
function bbTs(s){return new Date(s.slice(0,10)+'T'+s.slice(11,16)+':00').getTime();}
function bbStats(a){const v=a.filter(x=>x!=null&&isFinite(x));if(v.length<5)return null;const m=v.reduce((p,q)=>p+q,0)/v.length,sd=Math.sqrt(v.reduce((p,q)=>p+(q-m)**2,0)/v.length);return {m,sd:sd||1};}
function bbRhr(x){const v=hGet(x,'resting_heart_rate');if(v>0)return v;const a=[];for(let i=1;i<=60;i++){const y=hGet(addDays(x,-i),'resting_heart_rate');if(y>0)a.push(y);}return a.length?a.reduce((p,q)=>p+q,0)/a.length:55;}
function bbHrMax(){const lo=addDays(today(),-365);let mx=0;for(const [d,v] of Object.entries(hAll()))if(d>=lo){const h=v?.heart_rate?.max;if(h>mx&&h<230)mx=h;}
  let z=0;try{z=athCfg().hrz?.[4]||0;}catch(e){}return Math.max(mx,z?z/0.9:0)||185;}
/* notte che finisce il giorno d */
function bbNight(d){
  const sl=hGet(d,'sleep_analysis');if(!sl?.sleepStart||!sl.sleepEnd||!(sl.total>0))return null;
  const tot=(sl.deep||0)+(sl.core||0)+(sl.rem||0),aw=sl.awake||0;
  const Q=tot?((sl.deep||0)*1.3+(sl.rem||0)*1.1+(sl.core||0))/(tot+aw):0.9;
  const hv=x=>{const v=hGet(x,'heart_rate_variability');return v>0?Math.log(v):null;},rh=x=>{const v=hGet(x,'resting_heart_rate');return v>0?v:null;};
  const past=[];for(let i=1;i<=60;i++)past.push(addDays(d,-i));
  const bh=bbStats(past.map(hv)),br=bbStats(past.map(rh)),cl=z=>Math.max(-2.5,Math.min(2.5,z));
  const zh=bh&&hv(d)!=null?cl((hv(d)-bh.m)/bh.sd):0,zr=br&&rh(d)!=null?cl((rh(d)-br.m)/br.sd):0;
  const bdv=x=>{const v=hGet(x,'breathing_disturbances');return v>=0&&typeof v==='number'?v:null;},bs=bbStats(past.map(bdv)),zb=bs&&bdv(d)!=null?(bdv(d)-bs.m)/bs.sd:0,bd=Math.min(BBK.bd,0.075*Math.max(0,zb-1));
  const T=goal('sleep_analysis')||7,D=Math.min(1,sl.total/T);let R=Math.max(0.6,Math.min(1.3,1+0.12*zh-0.08*zr));if(R>1)R=1+(R-1)*D;
  const debt=Math.max(0,-(sleepBank(addDays(d,-1))||0));
  return {a:bbTs(sl.sleepStart),b:bbTs(sl.sleepEnd),Q:Q*(1-bd),bd,R,D,C:100-Math.min(BBK.debtMax,BBK.debt*debt)*Math.min(1,2-R)};
}
/* simula dai 3 giorni prima di lo fino a hi; per ogni giorno lo..hi: punti ogni 5 min, caricata, consumata, max, min */
function bbSim(lo,hi){
  const start=addDays(lo,-3),hmax=bbHrMax(),td=today(),now=new Date(),nowM=now.getHours()*60+now.getMinutes();
  const nights=[];for(let x=start;x<=addDays(hi,1);x=addDays(x,1)){const n=bbNight(x);if(n)nights.push(n);}
  let bb=60,rc=0;const out={};/* rc = tempo di recupero (ore), 35-stressrec.js */
  for(let x=start;x<=hi&&x<=td;x=addDays(x,1)){
    const o=S.HM.dayc?.get(x),hr=(o&&typeof o==='object'&&o.heart_rate)||{},st=(o&&typeof o==='object'&&o.step_count)||{},ae=(o&&typeof o==='object'&&o.active_energy)||{};
    const rhr=bbRhr(x),t0=bbTs(x+' 00:00'),end=x===td?nowM+1:1440,pts=[];
    let ch=0,dr=0,lastHr=null,lastM=-99,cnt={},mx=-1,mn=101,sA=0,sN=0,bS=0,bN=0,rcMx=rc;const sm={r:0,l:0,m:0,h:0};
    for(let m=0;m<1440;m++){
      if(m>=end){if(m%5===4&&m-4>=end)pts.push({m:m-4,v:null});continue;}
      const t=t0+m*60000,n=nights.find(q=>t>=q.a&&t<q.b);
      if(hr[m]!=null){lastHr=hr[m];lastM=m;}
      const h=m-lastM<=15?lastHr:null,steps=st[Math.floor(m/5)*5]||0,kc=(ae[Math.floor(m/5)*5]||0)/5;
      const hrr=h==null?null:Math.max(0,Math.min(1.1,(h-rhr)/(hmax-rhr)));
      let dv,s,tr=0;
      if(n){dv=BBK.sleep*n.Q*n.R*n.D*Math.max(0,n.C-bb);s='sleep';}
      else{dv=-BBK.base;s='norm';
        tr=hrr!=null?hrr*0.64*Math.exp(1.92*hrr)-BBT0:0;
        if(tr>0){dv-=BBK.act*tr;s=hrr>=0.3||steps>=150?'act':'stress';}
        else if(kc>2){dv-=BBK.eff*Math.min(8,kc-2);s='act';}/* sforzo che i battiti non mostrano: kcal attive al minuto oltre 2 */
        else if(hrr!=null&&hrr<0.08&&steps<10){dv=BBK.rest*(100-bb)/100;s='rest';}}
      const nb=Math.max(5,Math.min(100,bb+dv));if(nb>bb)ch+=nb-bb;else dr+=bb-nb;bb=nb;
      cnt[s]=(cnt[s]||0)+1;if(bb>mx)mx=bb;if(bb<mn)mn=bb;
      /* stress 0–100 dalla riserva cardiaca quando non ci si muove (attività esclusa; media del giorno e minuti per livello solo da svegli); recupero: +ore dal TRIMP degli sforzi, −1 h ogni ora */
      if(hrr!=null&&s!=='act'){const sv=Math.max(0,Math.min(100,Math.round(hrr/BBK.st*100)));bS+=sv;bN++;if(s!=='sleep'){sA+=sv;sN++;sm[sv<=25?'r':sv<=50?'l':sv<=75?'m':'h']++;}}
      if(s==='act'&&tr>0)rc+=BBK.rc*tr*(1-rc/BBK.rcMax);else rc=Math.max(0,rc-1/60);if(rc>rcMx)rcMx=rc;
      if(m%5===4||m===end-1){const k=cnt.act?'act':Object.keys(cnt).sort((p,q)=>cnt[q]-cnt[p])[0];pts.push({m:m-m%5,v:Math.round(bb),s:k,st:bN?Math.round(bS/bN):null,rc:Math.round(rc*10)/10});cnt={};bS=bN=0;}
    }
    if(x>=lo)out[x]={night:nights.find(q=>q.b>=t0&&q.b<t0+864e5)||null,pts,ch:Math.round(ch),dr:Math.round(dr),hi:Math.round(mx),lo:Math.round(mn),now:Math.round(bb),hasHr:Object.keys(hr).length>1,sa:sN?Math.round(sA/sN):null,sm,rcHi:Math.round(rcMx),rcNow:Math.round(rc)};
  }
  return out;
}
function bbNeed(lo,hi){const a=[];for(let x=addDays(lo,-3);x<=hi;x=addDays(x,1))a.push(x);return a;}
function bbDay(d){if(!vitReady(bbNeed(d,d)))return 'loading';return bbSim(d,d)[d]||null;}
/* anello della pagina Salute (al posto di «ore in piedi») */
function bbRing(d){const r=bbDay(d),v=r&&r!=='loading'?r.now:null;
  return `<a class="bbring" href="#salute/body_battery">${ring((v||0)/100,bbCol(v),r==='loading'?'…':v!=null?nf0.format(v):'—','body<br>battery')}</a>`;}
HLBL.body_battery='Body Battery';
/* media mobile centrata (7 punti = 35 min) solo per disegnare la linea */
function bbSmooth(P,w=3){return P.map((p,i)=>{if(p.v==null)return null;let t=0,c=0;for(let j=i-w;j<=i+w;j++){const v=P[j]?.v;if(v!=null){t+=v;c++;}}return t/c;});}
/* linea colorata secondo lo stato: un pezzo per ogni tratto con lo stesso stato, unito al successivo */
function bbSegs(id,P,sv,X,Y){let h='',ar='',run=[],st=null;
  const fl=()=>{if(run.length>1){ar+=`<path d="${smoothArea(run,200)}" fill="url(#bbg${id}${st})"/>`;h+=`<path d="${smoothPath(run)}" fill="none" stroke="${BBST[st][1]}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`;}};
  P.forEach((p,i)=>{if(p.v==null){fl();run=[];st=null;return;}const pt=[X(i),Y(sv[i])];
    if(st!==null&&p.s!==st){run.push(pt);fl();run=[pt];}else run.push(pt);st=p.s;});
  fl();return ar+h;}
const bbHm=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60);
/* striscia sottile con lo stato (sonno, riposo, stress, attività) sotto il grafico */
function bbStrip(P){let h='',s=null,c=0;const fl=()=>{if(c)h+=`<i style="flex:${c};background:${s?BBST[s][1]:'transparent'}"></i>`;};
  for(const p of P){const k=p.v==null?null:p.s;if(k!==s){fl();s=k;c=0;}c++;}fl();return `<div class="sbar bbstrip">${h}</div>`;}
/* grafico del giorno: linea morbida e sfumatura come gli altri grafici di Salute */
/* disegno comune (grafico grande e riquadro piccolo): linea e sfumatura colorate per stato, punti massimo/minimo/attuale */
function bbDraw(id,P,grid){
  const n=P.length,Y=v=>196-v*1.9,X=i=>(i+.5)/n*1000,sv=bbSmooth(P);let L='';
  const idx=P.map((p,i)=>p.v==null?-1:i).filter(i=>i>=0);
  if(idx.length){let ma=idx[0],mi=idx[0];for(const i of idx){if(P[i].v>P[ma].v)ma=i;if(P[i].v<P[mi].v)mi=i;}
    const cu=idx[idx.length-1],one=i=>{const x=X(i)/10,y=Y(sv[i])/2,pos=`left:${x.toFixed(2)}%;top:${y.toFixed(2)}%`;return `<b class="bbpt" style="${pos};background:${BBST[P[i].s][1]}"></b><span class="bbpn ${x<4?'l':x>96?'r':''}" style="${pos}">${P[i].v}</span>`;};
    L=one(ma);if(P[mi].v!==P[ma].v)L+=one(mi);if(P[cu].v!==P[ma].v&&P[cu].v!==P[mi].v)L+=one(cu);}
  const svg=`<defs>${Object.entries(BBST).map(([k,[,c]])=>`<linearGradient id="bbg${id}${k}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".34"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`).join('')}</defs>${grid?[25,50,75,100].map(v=>`<line x1="0" x2="1000" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join(''):''}${bbSegs(id,P,sv,X,Y)}`;
  return {svg,labels:`<div class="hvls">${L}</div>`,Y};
}
function bbChart(id,r){
  const P=r.pts,n=P.length,D=bbDraw(id,P,true),svg=D.svg;
  const ticks=[25,50,75,100].map(v=>`<span class="yl" style="top:${D.Y(v)/2}%">${v}</span>`).join('')+D.labels;
  const lab=P.map(p=>`${bbHm(p.m)}–${bbHm(p.m+5)}\n${p.v==null?'nessun dato':'Body Battery '+p.v+'\n'+BBST[p.s][0]}`);
  const sotto=[0,6,12,18,24].map(h=>`<span style="left:${h/24*100}%">${pad(h%24)}</span>`).join('');
  return vitGraph(id,P.map((p,i)=>(i+.5)/n),lab,P.map(p=>p.m),svg,ticks,[],sotto).replace('<div class="vgfoot">',bbStrip(P)+bbLegend()+'<div class="vgfoot">');
}
const bbLegend=()=>`<div class="bblg">${['sleep','rest','stress','act'].map(k=>`<span><i style="background:${BBST[k][1]}"></i>${BBST[k][0]}</span>`).join('')}</div>`;
const bbNums=(r,avg)=>`<div class="bbnums"><div><span>${avg?'Caricata (media)':'Caricata'}</span><b class="up">+${r.ch}</b></div><div><span>${avg?'Consumata (media)':'Consumata'}</span><b class="down">−${r.dr}</b></div><div><span>${avg?'Massimo (media)':'Massimo'}</span><b>${r.hi}</b></div><div><span>${avg?'Minimo (media)':'Minimo'}</span><b>${r.lo}</b></div></div>`;
/* riquadro normale nella pagina Salute (stessa misura degli altri) */
function bbCard(){
  const d=cpDay(),r=bbDay(d),head=`<div class="hct"><span class="hdot" style="background:${HC.blue}"></span>Body Battery<span class="hgo">›</span></div>`;
  if(r==='loading')return `<a class="hcard hlink bbtile" href="#salute/body_battery">${head}<div class="hcv">…</div><div class="hcs">Carico i dati…</div></a>`;
  if(!r)return `<a class="hcard hlink bbtile" href="#salute/body_battery">${head}<div class="hcv">—</div><div class="hcs">Nessun dato per questo giorno.</div></a>`;
  return `<a class="hcard hlink bbtile" href="#salute/body_battery">${head}<div class="hcv">${r.now}<small> / 100</small></div><div class="hcs">caricata +${r.ch} · consumata −${r.dr}</div>${(D=>`<div class="bbmini"><svg viewBox="0 0 1000 200" preserveAspectRatio="none">${D.svg}</svg>${D.labels}</div>`)(bbDraw('bbt',r.pts,false))}</a>`;
}
/* periodi (settimana, mese, anno…): una colonna dal minimo al massimo per ogni giorno (o settimana), colorata secondo il livello */
function bbCols(lo,hi,pts,labels,xlab,withToday){
  const td=addDays(today(),1),N=pts.length,weekly=N<dayDiff(lo,hi),Y=v=>196-v*1.9,X=i=>(i+.5)/N;
  const B=pts.map(([d])=>{let h=null,l=null,c=0,r=0,n=0;const e=weekly?addDays(d,7):addDays(d,1);
    for(let x=d<lo?lo:d;x<e&&x<hi&&x<td;x=addDays(x,1)){const q=S.BBD?.[x]||S.BBL?.[x];if(!q)continue;h=h==null?q.hi:Math.max(h,q.hi);l=l==null?q.lo:Math.min(l,q.lo);c+=q.ch;r+=q.dr;n++;}
    return n?{hi:h,lo:l,ch:Math.round(c/n),dr:Math.round(r/n),n}:null;});
  if(!B.some(Boolean))return '<p class="small">Nessun dato in questo periodo.</p>';
  const gid='bbcg'+(S.HM.cn=(S.HM.cn||0)+1),step=N<=31?1:Math.ceil(N/30),sm=N>14?' sm':'',bw=Math.max(3,1000/N*(N>60?.6:.4));
  let g=[25,50,75,100].map(v=>`<line x1="0" x2="1000" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join('');
  let ex=[25,50,75,100].map(v=>`<span class="yl" style="top:${Y(v)/2}%">${v}</span>`).join('');
  const pw=N<=14?16:N<=31?10:N<=62?6:3,pwc=`max(4px,min(44px,${(100/N*.8).toFixed(2)}%))`;
  B.forEach((q,i)=>{if(!q)return;
    /* come la barra del Sonno, ma in verticale: pillola, pezzi a tinta unita con 2 px di stacco */
    const parts=[];for(const [a,b,c] of [[0,25,HC.heart],[25,50,HC.orange],[50,75,HC.blue],[75,101,HC.green]]){const f=Math.max(a,q.lo),t=Math.min(b,q.hi);if(t>f)parts.push([t-f,c]);}
    if(!parts.length)parts.push([1,bbCol(q.hi)]);
    ex+=`<div class="bbsb" style="left:${X(i)*100}%;width:${pwc};top:${Y(q.hi)/2}%;height:max(${pw}px,${((Y(q.lo)-Y(q.hi))/2).toFixed(2)}%)">${parts.map(([n,c])=>`<i style="flex:${n};background:${c}"></i>`).join('')}</div>`;
    if((N-1-i)%step===0)ex+=`<span class="bbv${sm}" style="left:${X(i)*100}%;top:${Y(q.hi)/2}%">${q.hi}</span><span class="bbv lo${sm}" style="left:${X(i)*100}%;top:${Y(q.lo)/2}%">${q.lo}</span>`;});
  const lab=pts.map(([d],i)=>{const q=B[i];return labels(d,i)+'\n'+(q?`massimo ${q.hi} · minimo ${q.lo}\ncaricata +${q.ch} · consumata −${q.dr}${weekly?' (media al giorno)':''}`:'nessun dato');});
  const hbx=`<div class="hbx">${xlab||pts.map(([d],i)=>`<span>${labels(d,i,true)}</span>`).join('')}</div>`;
  return vitGraph('bbcol',pts.map((p,i)=>X(i)),lab,pts.map(p=>p[0]),g,ex,[],'').replace('<div class="vgx">','<div class="vgx" style="display:none">').replace('<div class="vgfoot">',hbx+'<div class="vgfoot">')+`<p class="small hlegend">colonna = dal minimo al massimo del ${weekly?'periodo (una colonna per settimana)':'giorno'}</p>`;
}
/* colore secondo il livello: colori già usati nella pagina */
const bbCol=v=>v==null?HC.blue:v>=75?HC.green:v>=50?HC.blue:v>=25?HC.orange:HC.heart;
/* valore del giorno per Settimana/Mese/Anno…: il massimo raggiunto (la carica dopo il sonno) */
function bbVal(d){const q=S.BBD?.[d]||S.BBL?.[d];return q?q.hi:null;}
function bbKeep(o,into){for(const [d,q] of Object.entries(o))if(q.hasHr)into[d]=q;}
/* tutti i giorni con il dettaglio minuto per minuto: calcolati una volta (ricalcolo se arrivano giorni nuovi) */
function bbEnsureAll(){const K=hKeys();if(!K)return false;const days=[...K].sort();if(!days.length){S.BBD={};return true;}
  if(!vitReady(bbNeed(days[0],today())))return false;
  const sig=days.length+'|'+S.HM.dayc.size;if(S.BBDs!==sig){S.BBD={};bbKeep(bbSim(days[0],today()),S.BBD);S.BBDs=sig;}return true;}
HMX.body_battery={title:'Body Battery',color:HC.blue,chart:bbCols,first:()=>[...(hKeys()||[])].sort()[0]||null,
  wait:(V,per)=>V==='giorno'?vitReady(bbNeed(addDays(per.lo,-13),per.lo)):bbEnsureAll(),
  day:d=>{const all=bbSim(addDays(d,-13),d),r=all[d];S.BBL=S.BBL||{};bbKeep(all,S.BBL);
    if(!r)return '<div class="hcard hbigcard"><p class="small">Nessun dato per questo giorno.</p></div>';
    return `<div class="hcard hbigcard"><div class="bbhead">${ring(r.now/100,bbCol(r.now),nf0.format(r.now),d===today()?'adesso':'fine giornata')}${bbNums(r)}</div>
      ${r.night?`<p class="small">Notte: ricarica al ${Math.round(r.night.D*100)}% per le ore dormite · prontezza (HRV, FC a riposo) ×${nf2.format(r.night.R)}${r.night.bd>0.005?` · respiro disturbato −${Math.round(r.night.bd*100)}%`:''}${r.night.C<99.5?` · debito di sonno: tetto ${Math.round(r.night.C)}`:''}</p>`:''}
      <div class="hct" style="margin-top:12px">Durante la giornata</div>${bbChart('bbd',r)}</div>`;}};
/* ogni riquadro o anello di Salute apre la sua pagina sulla vista Giorno, sul giorno che si stava guardando */
/* arrivando su una pagina di Salute da un'altra pagina (tocco, indietro, link): vista Giorno, sul giorno che si guardava */
addEventListener('hashchange',e=>{const nu=location.hash,old=(e.oldURL||'').split('#')[1]||'';if(!/^#salute\/\w/.test(nu)||'#'+old===nu)return;
  S.HM.view='giorno';S.CP.hm=null;S.HM.anchor=old.startsWith('salute')&&S.H?.day?cpDay():today();setTimeout(render,0);},true);
