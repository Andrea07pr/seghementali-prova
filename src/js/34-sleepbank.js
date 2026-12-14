/* ================= SALUTE: Banca del sonno =================
 Saldo delle ore dormite rispetto all'obiettivo (goal sleep_analysis, 7 h) nelle ultime 14 notti.
 - ogni notte vale (ore dormite − obiettivo); l'ultima pesa 100%, quella di 14 giorni prima 35%
 - le notti senza dati dell'orologio si saltano (non contano come 0 ore)
 - il credito non si accumula: sopra lo zero il saldo si ferma a +3 h (il sonno non si mette da parte)
 La usa anche la Body Battery (tetto di ricarica). */
const SB_DAYS=14,SB_CAP=3;
function sleepBank(d){
  const T=goal('sleep_analysis')||7;let b=0,n=0;
  for(let i=0;i<SB_DAYS;i++){const t=hGet(addDays(d,-i),'sleep_analysis')?.total;if(t>0){b+=(t-T)*(1-0.05*i);n++;}}
  return n?Math.min(SB_CAP,b):null;
}
const sbFmt=v=>v==null?'—':(v>0?'+':v<0?'−':'')+nf1.format(Math.abs(v));
const sbCol=v=>v>=0?HC.green:v>=-5?HC.orange:'#dc2626';
const sbLab=(d,i,short)=>short?(i%2?'':String(+d.slice(8,10))):itDate(d);
/* differenza in ore (non in %: il saldo può essere negativo) */
function sbCmp(a,b,label){
  if(!a||!b)return `<div class="hcmp"><span>${label}</span><b>—</b></div>`;
  const x=a.avg-b.avg;return `<div class="hcmp"><span>${label}</span><b class="${Math.abs(x)<0.1?'':x>0?'up':'down'}">${x>=0?'▲ ':'▼ '}${sbFmt(x)} h</b><small>media ${sbFmt(b.avg)} h</small></div>`;
}
/* Giorno: saldo della mattina, come ripagarlo, ultimi 14 giorni */
function sbDay(lo,color){
  const v=sleepBank(lo),T=goal('sleep_analysis')||7;
  const nn=v!=null&&v<0?Math.ceil(-v/1.5):0;
  const hint=v==null?'nessuna notte con dati':v>=0?'in pari con l’obiettivo di '+fmtSleep(T)+' a notte':`per ripagarla: ${nn} ${nn===1?'notte':'notti'} da ${fmtSleep(T+1.5)}`;
  return `<div class="hcard hbigcard"><div class="hct">Banca del sonno</div>
    <div class="hcv" style="color:${v==null?'inherit':sbCol(v)}">${sbFmt(v)}<small> h</small></div>
    <p class="small">${hint} · saldo delle ultime 14 notti rispetto a ${fmtSleep(T)} (le più vicine pesano di più, credito massimo +${SB_CAP} h)</p>
    ${hBars('sleep_bank',hRange('sleep_bank',addDays(lo,-13),addDays(lo,1)),color,sbLab)}</div>`;
}
/* periodi: andamento del saldo e confronti */
function sbPeriod(lo,hi,weekly,labels,xlab,prevLo,yLo,cut,cmpLbl,cmpY,color){
  const pts=weekly?hWeeks('sleep_bank',lo,hi):hRange('sleep_bank',lo,hi),cur=hAgg('sleep_bank',hRange('sleep_bank',lo,hi));
  const prev=prevLo?hAgg('sleep_bank',hRange('sleep_bank',prevLo,addDays(prevLo,cut))):null,prY=hAgg('sleep_bank',hRange('sleep_bank',yLo,addDays(yLo,cut)));
  return `<div class="hcard hbigcard"><div class="hct">Banca del sonno</div>
    <div class="hstats"><div><span>Saldo medio</span><b>${cur?sbFmt(cur.avg)+' h':'—'}</b></div>
      <div><span>Più in debito</span><b>${cur?sbFmt(cur.min)+' h':'—'}</b><small>${cur?itDate(cur.minD):''}</small></div>
      <div><span>Più in pari</span><b>${cur?sbFmt(cur.max)+' h':'—'}</b><small>${cur?itDate(cur.maxD):''}</small></div></div>
    ${hBars('sleep_bank',pts,color,labels,xlab?{xlab,unitLbl:'settimane'}:{})}
    ${cmpLbl?`<div class="hcmps">${sbCmp(cur,prev,cmpLbl)}${cmpY?sbCmp(cur,prY,'rispetto allo stesso periodo dell’anno scorso'):''}</div>`:''}</div>`;
}
HLBL.sleep_bank='Banca del sonno';HUNIT.sleep_bank='h';

/* ================= SALUTE: Punteggio sonno (0–100, come lo descrive Apple) =================
 durata fino a 50 (ore dormite ÷ obiettivo) · orario fino a 30 (ora ideale di addormentamento 21:30–22:30: dopo le 22:30 zero a mezzanotte, a curva: poco all'inizio, sempre di più verso le 00:00 (23:30 = metà);
 prima delle 21:30 toglie la metà: zero in 4 h) · interruzioni fino a 20 (minuti svegli: pieno fino a 10, zero da 90) */
function sleepScoreParts(d){
  const sl=hGet(d,'sleep_analysis');if(!(sl?.total>0))return null;
  const T=goal('sleep_analysis')||7,cl=x=>Math.max(0,Math.min(1,x));
  const sm=s=>{const h=+s.slice(11,13),m=+s.slice(14,16);return (h*60+m+720)%1440;};/* minuti da mezzogiorno: la notte non si spezza a mezzanotte */
  const st=sl.sleepStart?sm(sl.sleepStart):600,dev=st>630?st-630:st<570?st-570:0,aw=(sl.awake||0)*60;/* 570 = 21:30, 630 = 22:30; dev>0 = dopo, <0 = prima */
  const dur=50*cl(sl.total/T),bed=30*cl(dev>0?1-(dev/90)**1.71:1+dev/240),intr=20*cl(1-(aw-10)/80);
  return {dur,bed,intr,dev,aw,tot:Math.round(dur+bed+intr)};
}
function sleepScore(d){return sleepScoreParts(d)?.tot??null;}
function ssDay(lo,color){
  const p=sleepScoreParts(lo);if(!p)return '';
  const hm=m=>{m=Math.round(m);return m>=60?`${Math.floor(m/60)} h ${pad(m%60)}`:`${m} min`;};
  return `<div class="hcard hbigcard"><div class="hct">Punteggio sonno</div>
    <div class="hcv">${p.tot}<small> / 100</small></div>
    <div class="hstats"><div><span>Durata</span><b>${Math.round(p.dur)} / 50</b></div>
      <div><span>Orario</span><b>${Math.round(p.bed)} / 30</b><small>${Math.abs(p.dev)>=1?hm(Math.abs(p.dev))+(p.dev>0?' dopo le 22:30':' prima delle 21:30'):'tra 21:30 e 22:30'}</small></div>
      <div><span>Interruzioni</span><b>${Math.round(p.intr)} / 20</b><small>${hm(p.aw)} svegli</small></div></div>
    ${hBars('sleep_score',hRange('sleep_score',addDays(lo,-13),addDays(lo,1)),color,sbLab)}</div>`;
}
HLBL.sleep_score='Punteggio sonno';HUNIT.sleep_score='';
HLBL.breathing_disturbances='Disturbi del respiro';HUNIT.breathing_disturbances='';LOWGOOD.add('breathing_disturbances');

/* ================= SALUTE: Analisi e consigli (pagine Sonno e Body Battery, vista Giorno) =================
 Solo testo, dalle ultime 7 notti: ore, orari, banca del sonno, HRV e FC a riposo; per la Body Battery anche il tetto di ricarica
 e quante notti da 8 h 30 servono per tornare a 100 (stesse regole di bbNight: il tetto di una mattina dipende dalle notti prima). */
function sbWith(d,extra){/* banca del sonno con notti ipotetiche dopo il giorno d (l'ultima dell'elenco è la più recente) */
  const T=goal('sleep_analysis')||7,a=[...extra].reverse();
  for(let i=0;a.length<SB_DAYS;i++){const t=hGet(addDays(d,-i),'sleep_analysis')?.total;a.push(t>0?t:null);}
  let b=0,n=0;a.forEach((t,i)=>{if(t!=null){b+=(t-T)*(1-0.05*i);n++;}});return n?Math.min(SB_CAP,b):null;
}
const bbCap=(bank,R)=>100-Math.min(BBK.debtMax,BBK.debt*Math.max(0,-(bank||0)))*Math.min(1,2-R);
function hAdvice(lo,isBB){
  const T=goal('sleep_analysis')||7,N=[],sm=s=>{const h=+s.slice(11,13),m=+s.slice(14,16);return (h*60+m+720)%1440;};
  for(let i=6;i>=0;i--){const d=addDays(lo,-i),s=hGet(d,'sleep_analysis');if(s?.total>0)N.push({d,t:s.total,st:s.sleepStart?sm(s.sleepStart):null,aw:(s.awake||0)*60});}
  /* si può chiudere (Nascondi/Mostra): la scelta resta salvata nel browser */
  const card=b=>`<details class="hcard hbigcard hadv"${hadvOpen()?' open':''}><summary class="hct">Analisi e consigli</summary>${b}</details>`;
  if(!N.length)return card('<p class="small">Nessuna notte con dati negli ultimi 7 giorni.</p>');
  const dd=d=>+d.slice(8,10)+'/'+ +d.slice(5,7),avg=N.reduce((a,n)=>a+n.t,0)/N.length,short=N.filter(n=>n.t<6);
  const late=N.filter(n=>n.st!=null&&n.st>630),vlate=N.filter(n=>n.st!=null&&n.st>720),aw=N.reduce((a,n)=>a+n.aw,0)/N.length;
  const mean=(a,f)=>{const v=a.map(f).filter(x=>x>0);return v.length?v.reduce((p,q)=>p+q,0)/v.length:null;};
  const rec=[0,1,2].map(i=>addDays(lo,-i)),old=[];for(let i=3;i<63;i++)old.push(addDays(lo,-i));
  const hv=d=>hGet(d,'heart_rate_variability'),rh=d=>hGet(d,'resting_heart_rate');
  const h3=mean(rec,hv),h60=mean(old,hv),r3=mean(rec,rh),r60=mean(old,rh);
  const good=h3&&h60&&r3&&r60?(h3>h60*1.05&&r3<=r60)?1:(h3<h60*0.95&&r3>r60)?-1:0:null;
  const bank=sleepBank(lo),R=bbNight(lo)?.R??1,A=[],C=[];
  A.push(`Ultime ${N.length} notti: in media <b>${fmtSleep(avg)}</b> (obiettivo ${fmtSleep(T)}).${short.length?` Notti corte: ${short.map(n=>`${dd(n.d)} (${fmtSleep(n.t)})`).join(', ')}.`:''}`);
  A.push(`Addormentato dopo le 22:30 in <b>${late.length}</b> notti su ${N.length}${vlate.length?`, dopo mezzanotte in ${vlate.length}`:''}. Svegli in media ${Math.round(aw)} min a notte.`);
  if(bank!=null)A.push(`Banca del sonno: <b>${sbFmt(bank)} h</b>${bank<-0.5?' di debito':''}.`);
  if(h3&&h60&&r3&&r60)A.push(`Ultimi 3 giorni: HRV ${nf0.format(h3)} ms (di solito ${nf0.format(h60)}), FC a riposo ${nf0.format(r3)} (di solito ${nf0.format(r60)})${good===1?': il corpo sta recuperando bene':good===-1?': il corpo è sotto sforzo':''}.`);
  if(isBB&&bank!=null)A.push(`Tetto di ricarica per domattina: circa <b>${Math.round(bbCap(bank,R))}</b> (dipende dalle notti già fatte, non da stanotte).`);
  if(bank!=null&&bank<-0.5){let k=0;for(let n=1;n<=14;n++)if(bbCap(sbWith(lo,Array(n-1).fill(8.5)),1)>=99){k=n;break;}
    C.push(k?`Per tornare a 100: circa <b>${k} notti di fila da 8 h 30</b>. Una notte lunga in mezzo a notti corte non basta.`:'Servono più di due settimane di notti da 8 h 30 per azzerare il debito.');}
  else C.push(`Sei in pari: resta sulle ${fmtSleep(T)} o più a notte.`);
  if(late.length)C.push('Addormentati entro le 22:30: orario pieno nel punteggio e spazio per 8–9 h di sonno.');
  if(short.length){const w=Math.min(...short.map(n=>n.t));C.push(`Evita le notti sotto le 6 h: quella da ${fmtSleep(w)} vale ${fmtSleep(T-w)} di debito e servono 2–3 notti buone per recuperarle.`);}
  if(aw>30)C.push('Molti risvegli: stanza fresca e buia, niente caffè dopo pranzo e niente alcol la sera.');
  if(good===1)C.push('Il recupero è buono: una giornata tranquilla oggi lascia più carica per stanotte.');
  else if(good===-1)C.push('HRV bassa e battiti a riposo alti: oggi meglio uscita facile o riposo.');
  return card(`<div class="hadvc"><div><ul class="hadvl">${A.map(x=>`<li>${x}</li>`).join('')}</ul></div><div><div class="hct">Cosa fare</div><ul class="hadvl">${C.map(x=>`<li>${x}</li>`).join('')}</ul></div></div>`);
}
const hadvOpen=()=>{try{return localStorage.getItem('ck_hadv')!=='0';}catch(e){return true;}};
addEventListener('toggle',e=>{if(e.target.classList?.contains('hadv'))try{localStorage.setItem('ck_hadv',e.target.open?'1':'0');}catch(x){}},true);
HLBL.heart_rate_min='FC minima del giorno';HUNIT.heart_rate_min='bpm';HCOL.heart_rate_min=HC.heart;LOWGOOD.add('heart_rate_min');
