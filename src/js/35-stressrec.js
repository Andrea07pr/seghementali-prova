/* ================= SALUTE: Stress e Tempo di recupero (come Suunto) =================
 Calcolati dentro bbSim (32-bbattery.js), dagli stessi battiti minuto per minuto della Body Battery:
 - Stress 0–100 = riserva cardiaca (FC − FC riposo)/(FC max − FC riposo) ÷ 0,20 nei minuti senza attività.
   0–25 riposo · 26–50 basso · 51–75 medio · 76–100 alto. Valore del giorno = media delle ore da svegli (il sonno si vede nel grafico ma non conta).
 - Tempo di recupero (ore): ogni minuto di sforzo aggiunge 0,3 h × TRIMP (rallenta verso 96 h); poi scende di 1 h ogni ora.
   Valore del giorno = il massimo raggiunto. */
HLBL.stress='Stress';HUNIT.stress='';LOWGOOD.add('stress');
HLBL.recovery_time='Tempo di recupero';HUNIT.recovery_time='h';LOWGOOD.add('recovery_time');
const SRL=[['r','Riposo',HC.blue,.9],['l','Basso',HC.orange,.4],['m','Medio',HC.orange,.7],['h','Alto',HC.orange,1]];
const srLvl=v=>v==null?null:SRL[v<=25?0:v<=50?1:v<=75?2:3];
const srQ=d=>S.BBD?.[d]||S.BBL?.[d]||null;
const srMin=n=>n>=60?Math.floor(n/60)+' h '+pad(n%60):n+' min';
/* giorni lo..hi con i 4 giorni prima (il recupero si porta dietro le uscite dei giorni precedenti) */
function srSim(lo,hi){S.BBL=S.BBL||{};const sig=lo+hi+'|'+(S.HM.dayc?.size||0)+'|'+(S.HM.dayc?.get(today())?.heart_rate?Object.keys(S.HM.dayc.get(today()).heart_rate).length:0);
  if(S.SRs!==sig){bbKeep(bbSim(addDays(lo,-4),hi),S.BBL);S.SRs=sig;}}
function srNeed(lo,hi){return bbNeed(addDays(lo,-4),hi);}
/* riquadro: stessa misura e stile degli altri */
function srCard(k){
  const d=cpDay(),X=HMX[k],head=`<div class="hct"><span class="hdot" style="background:${X.color}"></span>${X.title}<span class="hgo">›</span></div>`,a=`<a class="hcard hlink" href="#salute/${k}">`;
  if(!vitReady(srNeed(addDays(d,-6),d)))return `${a}${head}<div class="hcv">…</div><div class="hcs">Carico i dati…</div></a>`;
  srSim(addDays(d,-6),d);const q=srQ(d);
  if(!q||!q.hasHr)return `${a}${head}<div class="hcv">—</div><div class="hcs">Nessun dato per questo giorno.</div></a>`;
  const ser=[];for(let i=6;i>=0;i--){const x=addDays(d,-i);ser.push([x,X.val(x)]);}
  return `${a}${head}${X.tile(q,d)}${spark(ser,X.color,'bar')}</a>`;
}
/* confronti del giorno: media 7 e 30 giorni prima, stesso giorno dell'anno scorso */
function srCmps(k,d){const v=HMX[k].val(d),av=n=>{const a=[];for(let i=1;i<=n;i++){const y=HMX[k].val(addDays(d,-i));if(y!=null)a.push(y);}return a.length?a.reduce((p,q)=>p+q,0)/a.length:null;};
  const one=(l,r)=>{if(v==null||r==null||!r)return `<div class="hcmp"><span>${l}</span><b>—</b></div>`;const p=(v-r)/r*100;return `<div class="hcmp"><span>${l}</span><b class="${Math.abs(p)<2?'':p<0?'up':'down'}">${p>=0?'▲ +':'▼ '}${nf0.format(Math.abs(p))}%</b><small>${hShow(k,r)}</small></div>`;};
  return `<div class="hcmps">${one('rispetto alla media 7 giorni',av(7))}${one('rispetto alla media 30 giorni',av(30))}${one('stesso giorno anno scorso',HMX[k].val((+d.slice(0,4)-1)+d.slice(4)))}</div>`;}
const srLy=d=>(+d.slice(0,4)-1)+d.slice(4);
function srWait(V,per){if(V!=='giorno')return bbEnsureAll();const d=per.lo;return vitReady([...srNeed(addDays(d,-30),d),...srNeed(srLy(d),srLy(d))]);}
function srDayPrep(d){srSim(addDays(d,-30),d);srSim(srLy(d),srLy(d));return srQ(d);}
const srX=n=>i=>(i+.5)/n*1000,srSotto=[0,6,12,18,24].map(h=>`<span style="left:${h/24*100}%">${pad(h%24)}</span>`).join('');
const srNoDay='<div class="hcard hbigcard"><p class="small">Nessun dato per questo giorno.</p></div>';

/* ---------- Stress ---------- */
function stChart(id,P){
  const n=P.length,X=srX(n),Y=v=>196-v*1.9,bw=1000/n*.8;let g=[25,50,75,100].map(v=>`<line x1="0" x2="1000" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join('');
  P.forEach((p,i)=>{if(p.st==null)return;const L=srLvl(p.st);g+=`<rect x="${(X(i)-bw/2).toFixed(1)}" y="${Y(Math.max(2,p.st)).toFixed(1)}" width="${bw.toFixed(1)}" height="${(196-Y(Math.max(2,p.st))).toFixed(1)}" fill="${L[2]}" fill-opacity="${L[3]}"/>`;});
  const ticks=[25,50,75,100].map(v=>`<span class="yl" style="top:${Y(v)/2}%">${v}</span>`).join('');
  const lab=P.map(p=>`${bbHm(p.m)}–${bbHm(p.m+5)}\n${p.st==null?(p.s==='act'?'attività (non conta)':'nessun dato'):'Stress '+p.st+' · '+srLvl(p.st)[1].toLowerCase()}`);
  return vitGraph(id,P.map((p,i)=>(i+.5)/n),lab,P.map(p=>p.m),g,ticks,[],srSotto);
}
const stLegend=()=>`<div class="bblg">${SRL.map(([,l,c,o])=>`<span><i style="background:${c};opacity:${o}"></i>${l}</span>`).join('')}</div>`;
const stBar=sm=>`<div class="sbar">${SRL.map(([k,l,c,o])=>sm[k]?`<i style="flex:${sm[k]};background:${c};opacity:${o}" title="${l}: ${srMin(sm[k])}"></i>`:'').join('')}</div>`;
HMX.stress={title:'Stress',color:HC.orange,val:d=>{const q=srQ(d);return q?.hasHr?q.sa:null;},
  first:()=>[...(hKeys()||[])].sort()[0]||null,wait:srWait,
  tile:q=>`<div class="hcv">${q.sa??'—'}<small> / 100</small></div><div class="hcs">${q.sa!=null?srLvl(q.sa)[1]:''} · riposo ${srMin(q.sm.r)} · alto ${srMin(q.sm.h)}</div>`,
  day:d=>{const q=srDayPrep(d);if(!q||!q.hasHr)return srNoDay;
    return `<div class="hcard hbigcard"><div class="hcv">${q.sa??'—'}<small> / 100</small><small class="muted" style="font-size:15px;margin-left:10px">${q.sa!=null?'media da svegli · '+srLvl(q.sa)[1].toLowerCase():''}</small></div>
      ${stBar(q.sm)}<div class="bbnums">${SRL.map(([k,l])=>`<div><span>${l}</span><b>${srMin(q.sm[k])}</b></div>`).join('')}</div>${srCmps('stress',d)}
      <div class="hct" style="margin-top:12px">Durante la giornata</div>${stChart('std',q.pts)}${stLegend()}
      <p class="small">Dai battiti nei momenti in cui non ti muovi (i minuti di attività non contano; la media e i minuti per livello sono solo delle ore da svegli). Apple non dà la variabilità battito per battito durante il giorno, quindi è una stima dalla frequenza cardiaca.</p></div>`;}};

/* ---------- Tempo di recupero ---------- */
function rcChart(id,P){
  const n=P.length,X=srX(n),mx=Math.max(24,Math.ceil(Math.max(0,...P.map(p=>p.rc||0))/12)*12),Y=v=>196-v/mx*190,tk=[mx/4,mx/2,mx*3/4,mx].map(Math.round);
  let g=tk.map(v=>`<line x1="0" x2="1000" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join(''),run=[];
  const fl=()=>{if(run.length>1)g+=`<path d="${smoothArea(run,196)}" fill="${HC.teal}" fill-opacity=".22"/><path d="${smoothPath(run)}" fill="none" stroke="${HC.teal}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;run=[];};
  P.forEach((p,i)=>{if(p.rc==null){fl();return;}run.push([X(i),Y(p.rc)]);});fl();
  const ticks=tk.map(v=>`<span class="yl" style="top:${Y(v)/2}%">${v} h</span>`).join('');
  const lab=P.map(p=>`${bbHm(p.m+5)}\n${p.rc==null?'nessun dato':'recupero ancora '+nf0.format(Math.ceil(p.rc))+' h'+(p.s==='act'?' · attività':'')}`);
  return vitGraph(id,P.map((p,i)=>(i+.5)/n),lab,P.map(p=>p.m),g,ticks,[],srSotto);
}
HMX.recovery_time={title:'Tempo di recupero',color:HC.teal,val:d=>{const q=srQ(d);return q?.hasHr?q.rcHi:null;},
  first:()=>[...(hKeys()||[])].sort()[0]||null,wait:srWait,
  tile:(q,d)=>`<div class="hcv">${nf0.format(q.rcNow)}<small> h</small></div><div class="hcs">${d===today()?(q.rcNow?'ancora da recuperare':'recuperato'):'a fine giornata'} · massimo ${q.rcHi} h</div>`,
  day:d=>{const q=srDayPrep(d);if(!q||!q.hasHr)return srNoDay;
    return `<div class="hcard hbigcard"><div class="hcv">${nf0.format(q.rcNow)}<small> h</small><small class="muted" style="font-size:15px;margin-left:10px">${d===today()?(q.rcNow?'ancora da recuperare adesso':'recuperato'):'a fine giornata'} · massimo del giorno ${q.rcHi} h</small></div>${srCmps('recovery_time',d)}
      <div class="hct" style="margin-top:12px">Durante la giornata</div>${rcChart('rcd',q.pts)}
      <p class="small">Ogni sforzo (dai battiti) aggiunge ore, di più se è intenso; poi il tempo scende di un’ora ogni ora. Nelle settimane e nei mesi il valore del giorno è il massimo raggiunto.</p></div>`;}};
