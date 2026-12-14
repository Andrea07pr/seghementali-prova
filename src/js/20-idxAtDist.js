const idxAtDist=(ds,d)=>{let lo=0,hi=ds.length-1;while(lo<hi){const m=(lo+hi)>>1;if(ds[m]<d)lo=m+1;else hi=m;}return lo;};
function anPlan(dist,g,surf,alt,env,descO){
  const A=S.AN,c=anCfg(),n=dist.length,type=A.rpType||'gruppo',draft=RTYPE[type][1],goal=A.rpGoal||'max',tot=dist[n-1],desc=descO??!!A.rpDesc;
  const climbs=findClimbs(null,dist,alt,null,null);
  const base=anSim(dist,g,surf,c,c.ftp*.75,0,env,null,draft);
  const inC=new Int16Array(n).fill(-1);climbs.forEach((cl,k)=>{for(let i=cl.i0;i<=cl.i1;i++)inC[i]=k;});
  let segs=[],i=0,lastK=-1;
  while(i<n-1){
    if(inC[i]>=0&&inC[i]!==lastK){lastK=inC[i];const cl=climbs[inC[i]];segs.push({type:'salita',i0:i,i1:Math.max(i+1,cl.i1),cl});i=Math.max(i+1,cl.i1);continue;}
    let j=i+1;while(j<n-1&&(inC[j]<0||inC[j]===lastK)&&dist[j]-dist[i]<5000)j++;
    const dd=dist[j]-dist[i],dz=(alt[j]??0)-(alt[i]??0),gr=dd?dz/dd*100:0;
    segs.push({type:gr<-2.5?'discesa':'pianura',i0:i,i1:j});i=j;
  }
  const m2=[];for(const sg of segs){const p=m2[m2.length-1];if(p&&(dist[sg.i1]-dist[sg.i0]<400)&&sg.type!=='salita'){p.i1=sg.i1;continue;}if(p&&p.type===sg.type&&sg.type!=='salita'&&dist[p.i1]-dist[p.i0]<1500){p.i1=sg.i1;continue;}m2.push(sg);}segs=m2;
  const pm=new Float32Array(n).fill(1);
  for(const sg of segs){
    let f;
    if(sg.type==='salita'){const dur=base.time[sg.i1]-base.time[sg.i0];f=dur<300?1.15:dur<900?1.10:dur<1800?1.06:1.03;sg.note=dur>1800?'Salita lunga: entra regolare, non partire forte':dur<300?'Strappo breve: puoi spingere':'Ritmo costante, un po’ sopra la media';}
    else if(sg.type==='discesa'){if(desc){f=.65;sg.note='Spingi anche qui finché la velocità lo permette, poi in posizione';}else{f=.35;sg.note=type==='mtb'?'Discesa: guida pulita, recupera':'Recupera, bevi';}}
    else{f=draft?.85:.95;sg.note=draft?'Stai coperto in gruppo, risparmia':'Ritmo regolare';}
    if(env&&sg.type!=='salita'){let h=0,dd=0;for(let q=sg.i0+1;q<=sg.i1;q++){const d=dist[q]-dist[q-1];h+=env.head[q]*d;dd+=d;}const hm=dd?h/dd:0;sg.head=hm*3.6/WK();
      if(hm>2){f+=.05;sg.note=draft?'Vento contrario: stai a ruota':'Vento contrario: posizione bassa, spingi un filo di più';sg.wind=1;}else if(hm<-2){f-=.05;sg.note='Vento a favore: sfruttalo senza esagerare';sg.wind=-1;}}
    if(type==='mtb'&&surf&&sg.type!=='salita'){let un=0,dd=0;for(let q=sg.i0+1;q<=sg.i1;q++){const d=dist[q]-dist[q-1];dd+=d;if(surf[q]>=2&&surf[q]<=3)un+=d;}if(dd&&un/dd>.5)sg.note+=' · fondo sconnesso';}
    sg.f=f;for(let q=sg.i0;q<=sg.i1;q++)pm[q]=f;
  }
  const run=P=>anSim(dist,g,surf,c,P,0,env,pm,draft);let r;
  const tgt=parseHM(A.rpTgt)||parseHM(A.tgt);
  if(goal==='time'&&tgt){r=solveForTime(run,tgt,c.ftp);}
  else{const pd=pdModel(c),mg=A.rpMargin==='limite'?1:.97;let P=c.ftp*.75;for(let k=0;k<8;k++){r=run(P);const want=pd(r.T)*mg;P=P*want/(r.np||P);}r=run(P);r.P=P;}
  const t0=new Date(A.start||anStartDefault()).getTime();
  let rNo=null;if(env){rNo=anSim(dist,g,surf,c,r.P,0,{head:new Float32Array(n),rho:env.rho},pm,draft);}
  for(const sg of segs){const dt=r.time[sg.i1]-r.time[sg.i0];if(rNo)sg.windS=dt-(rNo.time[sg.i1]-rNo.time[sg.i0]);let w=0;for(let q=sg.i0+1;q<=sg.i1;q++)w+=r.pw[q]*(r.time[q]-r.time[q-1]);
    Object.assign(sg,{W:dt?w/dt:0,km0:dist[sg.i0]/1000,km1:dist[sg.i1]/1000,t:dt,at:r.time[sg.i0],clock:t0+r.time[sg.i0]*1000});
    if(sg.cl)Object.assign(sg,{len:sg.cl.len,avgG:sg.cl.avg,gain:sg.cl.gain});}
  const W=S.AN.wx;const temps=W?.rows?.map(x=>x.temp).filter(x=>x!=null)||[];const temp=temps.length?temps.reduce((a,b)=>a+b,0)/temps.length:null;
  const carb=+A.rpCarb||67,T=r.T,tt=temp??18;
  const ml=Math.round(Math.max(400,Math.min(1000,500+25*(tt-15)))/50)*50;
  const doses=[];let last=-1e9;
  for(let td=20*60;td<T-10*60;td+=30*60){let x=td;const ix=idxAtTime(r.time,x);if(inC[ix]>=0){const cs=r.time[climbs[inC[ix]].i0]-180;if(cs>last+15*60&&cs>5*60)x=cs;}
    const k=idxAtTime(r.time,x);doses.push({t:x,km:dist[k]/1000,g:Math.round(carb/2/5)*5,clock:t0+x*1000,pre:x!==td});last=x;}
  const nr=A.rpN||0,kms=(A.rpKm||[]).slice(0,nr).map(Number).filter(x=>x>0&&x*1000<tot).sort((a,b)=>a-b);
  const bounds=[0,...kms,tot/1000],legs=[];
  for(let q=0;q<bounds.length-1;q++){const a=r.time[idxAtDist(dist,bounds[q]*1000)],b=r.time[idxAtDist(dist,bounds[q+1]*1000)],h=(b-a)/3600;
    legs.push({from:bounds[q],to:bounds[q+1],t:b-a,carb:Math.round(carb*h/5)*5,ml:Math.round(ml*h/50)*50,bott:Math.max(1,Math.ceil(ml*h/750)),clock:t0+b*1000});}
  const IF=r.np/c.ftp,tss=T/3600*IF*IF*100,ifMax=sustP(c.ftp,T,c)/c.ftp;
  return {segs,est:r,doses,legs,kms,ml,carb,temp,salt:T>7200&&(tt>22||ml>=750),type,goal,t0,c,sum:{T,avg:r.avgP,np:r.np,IF,tss,ifMax,hard:IF>ifMax*1.0}};
}
const SEGI={salita:'⛰',pianura:'➡',discesa:'⬇'};
function anPlanPanel(D){
  const A=S.AN,pl=D.plan;
  let h=`<div class="panel"><div class="bar" style="margin:0 0 6px"><h3 style="margin:0">🏁 Piano di gara</h3><span style="flex:1"></span><button class="btn ${A.rpOn?'':'primary'}" data-act="rpon">${A.rpOn?'Chiudi piano':'Prepara il piano'}</button></div>`;
  if(!A.rpOn) return h+'<p class="small">Tratto per tratto: watt obiettivo, tempi e orari di passaggio, alimentazione e ristori. Stampabile e condivisibile.</p></div>';
  const seg=(act,items,cur)=>`<div class="seg mini">${items.map(([k,l])=>`<button class="${cur===k?'on':''}" data-act="${act}" data-v="${k}">${l}</button>`).join('')}</div>`;
  h+=`<div class="anrow"><span class="small">Gara</span>${seg('rptype',Object.entries(RTYPE).map(([k,[l]])=>[k,l]),A.rpType||'gruppo')}</div>
    <div class="anrow"><span class="small">Obiettivo</span>${seg('rpgoal',[['max','Più forte possibile'],['time','⏱ Tempo obiettivo']],A.rpGoal||'max')}${(A.rpGoal||'max')==='time'?hmsInputs('rptgt',A.rpTgt||A.tgt,10800):''}
    <label class="small">Partenza <input type="datetime-local" class="sel" value="${esc(A.start||anStartDefault())}" data-chg="anstart"></label></div>
    <div class="anrow"><span class="small">Margine</span>${seg('rpmargin',[['prudente','Prudente'],['limite','Al limite']],A.rpMargin||'prudente')}<label class="toggle" style="margin:0"><input type="checkbox" data-chg="rpdesc" ${A.rpDesc?'checked':''}> ⬇ Spingi anche in discesa</label></div>
    <div class="anrow"><label class="small">Carboidrati massimi (g/ora) <input type="text" inputmode="numeric" class="sel" style="width:70px" value="${esc(A.rpCarb||'67')}" data-chg="rpcarb"></label>
    <label class="small">Ristori <select class="sel" data-chg="rpnr"><option value="0" ${!A.rpN?'selected':''}>Nessuno: porto tutto</option>${[1,2,3,4,5,6,7,8].map(k=>`<option value="${k}" ${A.rpN===k?'selected':''}>${k}</option>`).join('')}</select></label>
    ${A.rpN?Array.from({length:A.rpN},(_,k)=>`<label class="small">${k+1}° al km <input type="text" inputmode="decimal" class="sel" style="width:64px" value="${esc(A.rpKm?.[k]||'')}" data-chg="rpkm" data-i="${k}"></label>`).join(''):''}</div>`;
  if(!pl) return h+'<p class="ferr">Non riesco a calcolare il piano per questo percorso.</p></div>';
  const S2=pl.sum,ck=t=>new Date(t).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
  h+=`<div class="estbig"><div><b>${fmtClock(S2.T)}</b><span>tempo previsto</span></div><div><b>${ck(pl.t0+S2.T*1000)}</b><span>arrivo</span></div><div><b>${nf0.format(S2.avg)}</b><span>W medi</span></div><div><b>${nf0.format(S2.np)}</b><span>W normalizzati</span></div><div><b>${nf2.format(S2.IF)}</b><span>IF</span></div><div><b>${nf0.format(S2.tss)}</b><span>TSS</span></div></div>
    ${pl.alt?(()=>{const on=!!A.rpDesc,w=on?S2:pl.alt,wo=on?pl.alt:S2,dT=w.T-wo.T;return `<div class="tscroll"><table class="t wxtab"><tr><th></th><th>Tempo</th><th>W medi</th><th>W normalizzati</th><th>IF</th></tr>
      <tr><td>${on?'':'<b>'}Recupero in discesa${on?'':'</b>'}</td><td class="mono">${fmtClock(wo.T)}</td><td class="mono">${nf0.format(wo.avg)}</td><td class="mono">${nf0.format(wo.np)}</td><td class="mono">${nf2.format(wo.IF)}</td></tr>
      <tr><td>${on?'<b>':''}Spingendo anche in discesa${on?'</b>':''}</td><td class="mono">${fmtClock(w.T)}</td><td class="mono">${nf0.format(w.avg)}</td><td class="mono">${nf0.format(w.np)}</td><td class="mono">${nf2.format(w.IF)}</td></tr>
      <tr><td>Differenza</td><td class="mono ${dT<-30?'dup2':dT>30?'ddown2':''}">${Math.abs(dT)<30?'≈ uguale':(dT>0?'+':'−')+fmtClock(Math.abs(dT))}</td><td class="mono">${(w.avg-wo.avg>=0?'+':'−')+nf0.format(Math.abs(w.avg-wo.avg))} W</td><td class="mono">${(w.np-wo.np>=0?'+':'−')+nf0.format(Math.abs(w.np-wo.np))} W</td><td></td></tr></table></div>
      <p class="small">${(A.rpGoal||'max')==='time'?'Con lo stesso tempo obiettivo, spingendo in discesa servono meno watt nelle salite e in pianura.':'Allo stesso sforzo totale: spingendo in discesa l’app abbassa un po’ i watt di salite e pianura.'} Nelle discese dove senza pedalare superi già circa 55 km/h (40 km/h sullo sterrato) spingere non serve, quindi lì non cambia niente.</p>`;})():''}
    ${S2.hard?`<p class="ferr">⚠ Piano molto impegnativo: per ${fmtClock(S2.T)} di solito si tiene un IF fino a circa ${nf2.format(S2.ifMax)}. Valuta un tempo obiettivo più largo.</p>`:''}
    <div class="anrow"><button class="btn" data-act="rpprint" data-v="big">🖨 Stampa piano (A4)</button><button class="btn" data-act="rpprint" data-v="small">🖨 Striscia da manubrio</button><button class="btn primary" data-act="rpshare">⇪ Condividi piano</button></div>
    <div class="tscroll"><table class="t rptab"><tr><th>Km</th><th>Tratto</th><th>Watt</th><th>Tempo</th>${pl.segs.some(x=>x.windS!=null)?'<th>Vento</th>':''}<th>Passaggio</th><th>Note</th></tr>
    ${pl.segs.map(sg=>`<tr class="rp-${sg.type}"><td class="mono">${nf1.format(sg.km0)}–${nf1.format(sg.km1)}</td><td>${SEGI[sg.type]} ${sg.type==='salita'?`Salita ${nf1.format(sg.len/1000)} km al ${nf1.format(sg.avgG)}%`:sg.type==='discesa'?'Discesa':'Pianura'}${sg.wind===1?' 🌬':''}</td><td class="mono"><b>${sg.type==='discesa'&&sg.W<pl.c.ftp*.4?'recupero':nf0.format(sg.W)+' W'}</b></td><td class="mono">${fmtClock(sg.t)}</td>${sg.windS!=null?`<td class="mono ${sg.windS>5?'ddown2':sg.windS<-5?'dup2':''}">${Math.abs(sg.windS)<1?'0 s':(sg.windS>0?'+':'−')+(Math.abs(sg.windS)>=60?fmtClock(Math.abs(sg.windS)):Math.round(Math.abs(sg.windS))+' s')}</td>`:''}<td class="mono">${ck(sg.clock)}</td><td class="small">${esc(sg.note||'')}</td></tr>`).join('')}</table></div>
    <h4 class="ansub">🍌 Alimentazione e 💧 acqua</h4>
    <p class="small">${pl.carb} g di carboidrati all’ora, metà ogni 30 minuti${pl.doses.some(d=>d.pre)?' (anticipati prima delle salite quando capita)':''} · bevi circa <b>${pl.ml} ml all’ora</b>${pl.temp!=null?` (con ${nf0.format(pl.temp)}°C)`:' (senza meteo: considero 18°C)'}, a piccoli sorsi ogni 10–15 minuti${pl.salt?' · aggiungi <b>sali</b> nella borraccia (300–600 mg di sodio per litro)':''}.</p>
    <div class="rpdoses">${pl.doses.map(d=>`<span>${ck(d.clock)} · km ${nf0.format(d.km)} · <b>${d.g} g</b>${d.pre?' ⛰':''}</span>`).join('')}</div>
    <h4 class="ansub">${pl.kms.length?'🚩 Tra un ristoro e l’altro':'🎒 Da portare (nessun ristoro)'}</h4>
    <div class="tscroll"><table class="t"><tr><th>Tratto</th><th>Tempo</th><th>Carboidrati</th><th>Acqua</th><th>Borracce da 750 ml</th></tr>${pl.legs.map((l,k)=>`<tr><td>${k?'Ristoro km '+nf0.format(l.from):'Partenza'} → ${k===pl.legs.length-1?'arrivo':'ristoro km '+nf0.format(l.to)}</td><td class="mono">${fmtClock(l.t)}</td><td class="mono">${l.carb} g</td><td class="mono">${nf0.format(l.ml)} ml</td><td class="mono">${l.bott}</td></tr>`).join('')}</table></div>
    <p class="small">Sulla mappa scegli “Colore: Potenza” per vedere i watt obiettivo lungo il percorso. ${RTYPE[pl.type][1]?'In gruppo considero la scia in pianura e in discesa.':''}</p></div>`;
  return h;
}
function planText(D){
  const pl=D.plan,S2=pl.sum,ck=t=>new Date(t).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
  let t=`PIANO DI GARA · ${D.anName||'Percorso'}\n${nf1.format(D.dist/1000)} km · ${nf0.format(D.gain||0)} m D+ · partenza ${ck(pl.t0)} · arrivo ${ck(pl.t0+S2.T*1000)} (${fmtClock(S2.T)})\n${nf0.format(S2.avg)} W medi · NP ${nf0.format(S2.np)} · IF ${nf2.format(S2.IF)} · TSS ${nf0.format(S2.tss)}\n\n`;
  t+=pl.segs.map(sg=>`km ${nf1.format(sg.km0)}–${nf1.format(sg.km1)} ${SEGI[sg.type]} ${sg.type==='salita'?`salita ${nf1.format(sg.len/1000)} km ${nf1.format(sg.avgG)}%`:sg.type} · ${sg.type==='discesa'&&sg.W<pl.c.ftp*.4?'recupero':nf0.format(sg.W)+' W'} · ${ck(sg.clock)} · ${sg.note||''}`).join('\n');
  t+=`\n\nMangiare (${pl.carb} g/h): `+pl.doses.map(d=>`km ${nf0.format(d.km)} ${d.g} g`).join(', ');
  t+=`\nBere: ${pl.ml} ml/h${pl.salt?' + sali':''}\n`+pl.legs.map((l,k)=>`${k?'ristoro km '+nf0.format(l.from):'partenza'} → ${k===pl.legs.length-1?'arrivo':'km '+nf0.format(l.to)}: ${l.carb} g, ${nf0.format(l.ml)} ml (${l.bott} borr.)`).join('\n');
  return t;
}
function planDoc(D,small){
  const pl=D.plan,S2=pl.sum,ck=t=>new Date(t).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}),e=esc;
  const css=small?`@page{size:auto;margin:6mm}body{font:700 15px/1.25 -apple-system,Helvetica,Arial,sans-serif;margin:0;width:62mm}h1{font-size:15px;margin:0 0 2px}p{margin:0 0 6px;font-size:12px;font-weight:600}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #999;padding:3px 2px;vertical-align:top}td.k{width:12mm}td.w{text-align:right;white-space:nowrap}.f td{background:#eee}.r td{background:#ddd;font-weight:800}`
    :`@page{size:A4;margin:12mm}body{font:12px/1.4 -apple-system,Helvetica,Arial,sans-serif;color:#111}h1{font-size:20px;margin:0}h2{font-size:14px;margin:14px 0 4px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ccc;padding:4px 5px;text-align:left}th{font-size:10px;text-transform:uppercase;color:#555}.k{display:flex;gap:18px;flex-wrap:wrap;margin:8px 0}.k b{font-size:16px;display:block}.salita td{background:#f6efe6}`;
  let b;
  if(small){
    const ev=[...pl.segs.map(sg=>({km:sg.km0,h:`<tr><td class="k">${nf0.format(sg.km0)}</td><td>${SEGI[sg.type]} ${sg.type==='salita'?`${nf1.format(sg.len/1000)}k ${nf0.format(sg.avgG)}%`:sg.type==='discesa'?'giù':'piano'}${sg.wind===1?' 🌬':''}</td><td class="w">${sg.type==='discesa'&&sg.W<pl.c.ftp*.4?'rec':nf0.format(sg.W)+'W'}<br>${ck(sg.clock)}</td></tr>`})),
      ...pl.doses.map(d=>({km:d.km+.001,h:`<tr class="f"><td class="k">${nf0.format(d.km)}</td><td>🍌 ${d.g} g</td><td class="w">${ck(d.clock)}</td></tr>`})),
      ...pl.kms.map(k=>({km:k+.002,h:`<tr class="r"><td class="k">${nf0.format(k)}</td><td colspan="2">🚩 RISTORO</td></tr>`}))].sort((a,b)=>a.km-b.km);
    b=`<h1>${e(D.anName||'Piano')}</h1><p>${nf0.format(D.dist/1000)} km · ${nf0.format(D.gain||0)} D+ · arrivo ${ck(pl.t0+S2.T*1000)} · 💧${pl.ml} ml/h${pl.salt?' +sali':''}</p><table>${ev.map(x=>x.h).join('')}<tr class="r"><td class="k">${nf0.format(D.dist/1000)}</td><td colspan="2">🏁 ARRIVO ${ck(pl.t0+S2.T*1000)}</td></tr></table>`;
  } else {
    b=`<h1>🏁 ${e(D.anName||'Piano di gara')}</h1><div class="k"><div><b>${nf1.format(D.dist/1000)} km</b>distanza</div><div><b>${nf0.format(D.gain||0)} m</b>dislivello</div><div><b>${ck(pl.t0)} → ${ck(pl.t0+S2.T*1000)}</b>${fmtClock(S2.T)}</div><div><b>${nf0.format(S2.avg)} W</b>medi · NP ${nf0.format(S2.np)}</div><div><b>IF ${nf2.format(S2.IF)}</b>TSS ${nf0.format(S2.tss)}</div><div><b>${e(RTYPE[pl.type][0])}</b>FTP ${pl.c.ftp} W · ${nf1.format(pl.c.tot)} kg</div></div>
      <h2>Tratti</h2><table><tr><th>Km</th><th>Tratto</th><th>Watt</th><th>Tempo</th><th>Passaggio</th><th>Note</th></tr>${pl.segs.map(sg=>`<tr class="${sg.type}"><td>${nf1.format(sg.km0)}–${nf1.format(sg.km1)}</td><td>${SEGI[sg.type]} ${sg.type==='salita'?`Salita ${nf1.format(sg.len/1000)} km al ${nf1.format(sg.avgG)}%, ${nf0.format(sg.gain)} m`:sg.type==='discesa'?'Discesa':'Pianura'}${sg.wind===1?' 🌬':''}</td><td><b>${sg.type==='discesa'&&sg.W<pl.c.ftp*.4?'recupero':nf0.format(sg.W)+' W'}</b></td><td>${fmtClock(sg.t)}</td><td>${ck(sg.clock)}</td><td>${e(sg.note||'')}</td></tr>`).join('')}</table>
      <h2>🍌 Alimentazione · 💧 acqua</h2><p>${pl.carb} g/h di carboidrati · ${pl.ml} ml/h di acqua${pl.salt?' con sali (300–600 mg sodio/l)':''}</p><table><tr><th>Ora</th><th>Km</th><th>Carboidrati</th></tr>${pl.doses.map(d=>`<tr><td>${ck(d.clock)}</td><td>${nf0.format(d.km)}</td><td>${d.g} g${d.pre?' (prima della salita)':''}</td></tr>`).join('')}</table>
      <h2>${pl.kms.length?'🚩 Ristori':'🎒 Da portare: nessun ristoro'}</h2><table><tr><th>Tratto</th><th>Tempo</th><th>Carboidrati</th><th>Acqua</th><th>Borracce</th></tr>${pl.legs.map((l,k)=>`<tr><td>${k?'Ristoro km '+nf0.format(l.from):'Partenza'} → ${k===pl.legs.length-1?'arrivo':'ristoro km '+nf0.format(l.to)}</td><td>${fmtClock(l.t)}</td><td>${l.carb} g</td><td>${nf0.format(l.ml)} ml</td><td>${l.bott}</td></tr>`).join('')}</table>`;
  }
  return `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Piano di gara · ${e(D.anName||'')}</title><style>${css}</style></head><body>${b}</body></html>`;
}
