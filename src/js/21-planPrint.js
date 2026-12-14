function planPrint(small){
  const D=S.D.cache.get('analisi');if(!D?.plan)return;
  const w=window.open('','_blank');if(!w){flash('Il browser ha bloccato la finestra di stampa: consenti i popup.');return;}
  w.document.write(planDoc(D,small).replace('</body>','<scr'+'ipt>setTimeout(()=>print(),400)</scr'+'ipt></body>'));w.document.close();
}
async function planShare(){
  const D=S.D.cache.get('analisi');if(!D?.plan)return;
  const name='Piano '+(D.anName||'gara').replace(/[^\w\- ]+/g,'').slice(0,40);
  const text=planText(D);
  try{
    const f=new File([planDoc(D,false)],name+'.html',{type:'text/html'}),f2=new File([planDoc(D,true)],name+' manubrio.html',{type:'text/html'});
    if(navigator.canShare?.({files:[f,f2]})){await navigator.share({title:name,text,files:[f,f2]});return;}
    if(navigator.share){await navigator.share({title:name,text});return;}
  }catch(e){if(e?.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(text);flash('Piano copiato: incollalo dove vuoi.');}catch(e){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([planDoc(D,false)],{type:'text/html'}));a.download=name+'.html';a.click();}
}
const ANSETK=['bike','kgO','ftpO','int','wattO','ass','grp'];
/* B effettiva: con il collegamento 🔗 usa gli stessi watt, sforzo, tipo di uscita e FTP di A */
const ANLINKK=['int','wattO','grp','ftpO'];
function anCmpB(){const A=S.AN,B=A.cmpB;if(!B)return null;if(!A.cmpLink)return B;const o={...B};for(const k of ANLINKK)o[k]=A[k]??'';return o;}
const anGrpSeg=(act,on)=>anSeg(act,[['0','Da solo'],['1','Granfondo · in gruppo']],on?'1':'0');
function anEstWith(D,B){
  if(!D._run||!B)return null;const key=JSON.stringify([B,S.AN.tgt,!!D._run.env]);D._bc=D._bc||{};if(key in D._bc)return D._bc[key];
  const A=S.AN,old={};for(const k of ANSETK){old[k]=A[k];A[k]=B[k];}
  let r=null;try{r=anRun(D._run.dist,D._run.g,D._run.surf0,D._run.env);r.cfg=anCfg();}catch(e){console.error(e);}finally{for(const k of ANSETK)A[k]=old[k];}
  D._bc[key]=r;return r;
}
function anSetNow(){const o={};for(const k of ANSETK)o[k]=S.AN[k]??'';return o;}
const anBN=b=>esc(String(b?.n||'').replace(/\s*\(.*\)$/,''));
function anSeg(act,items,cur){return `<div class="seg mini">${items.map(([k,l])=>`<button class="${cur===k?'on':''}" data-act="${act}" data-v="${k}">${l}</button>`).join('')}</div>`;}
/* durata leggibile: 1 h 12 min / 8 min */
const anDur=s=>{const mm=Math.round(Math.abs(s)/60);return mm>=60?Math.floor(mm/60)+' h '+(mm%60)+' min':mm+' min';};
/* risultato sotto ogni colonna */
function anResBox(r,km,tempo){
  if(!r)return '<div class="anres"><b>—</b></div>';const c=r.cfg,eb=c.b.t==='emtb';
  if(!tempo)return `<div class="anres"><span class="small">Tempo stimato</span><b>${fmtClock(r.T)}</b><span>${nf1.format(km/(r.T/3600))} km/h · ${nf0.format(r.P)} W</span><span>${nf0.format(r.kJ)} kcal${eb&&r.wh!=null?' · 🔋 '+nf0.format(r.wh)+' Wh':''}</span></div>`;
  const sp=sustP(c.ftp,r.T,c),q=r.P/sp,ok=q<=.85?['✓','Fattibile','dup2']:q<=1?['⚠','Al limite','']:['✗','Irrealistico','ddown2'];
  return `<div class="anres"><span class="small">Watt che servono</span><b>${nf0.format(r.P)} W</b><span>${nf1.format(r.P/c.wr)} W/kg · ${nf0.format(r.P/c.ftp*100)}% FTP · NP ${nf0.format(r.np||r.P)} W</span><span>${nf0.format(r.kJ)} kcal${eb&&r.wh!=null?' · 🔋 '+nf0.format(r.wh)+' Wh':''}</span><span class="${ok[2]}">${ok[0]} ${ok[1]} <span class="small">(reggi ~${nf0.format(sp)} W)</span></span></div>`;
}
/* una colonna di impostazioni: A (sfx '') oppure B (sfx 'B') */
function anSetCol(X,c,sfx,tempo,r,km){
  const ints=Object.entries(ANINT).filter(([k])=>k!=='target').map(([k,[l]])=>[k,l]);
  return `<div class="ancol"><div class="ancolh">${sfx||'A'}<span>${anBN(c.b)}</span></div>
    <label><span>Bici</span><select class="sel" data-chg="anbike${sfx}">${ANBIKES.map(x=>`<option value="${x.k}" ${c.b.k===x.k?'selected':''}>${esc(x.n)} · ${x.kg} kg</option>`).join('')}</select></label>
    <div class="ancol2"><label><span>Peso (kg)</span><input type="text" inputmode="decimal" class="sel" placeholder="${nf1.format(c.wr+c.b.kg+c.T.gear)}" value="${esc(X.kgO||'')}" data-chg="ankg${sfx}"></label>
    ${sfx&&S.AN.cmpLink?`<label><span>FTP (W) 🔗</span><input type="text" class="sel" disabled value="${nf0.format(c.ftp)}" title="Uguale ad A"></label>`:`<label><span>FTP (W)</span><input type="text" inputmode="decimal" class="sel" placeholder="${ftpAt(today())||''}" value="${esc(X.ftpO||'')}" data-chg="anftp${sfx}"></label>`}</div>
    ${sfx&&S.AN.cmpLink?`<p class="small anlinked">🔗 ${tempo?'Uscita e FTP':'Come vai, uscita e FTP'}: come A</p>`:`${tempo?'':`<label><span>Come vai</span>${anSeg(sfx?'anintB':'anint',ints,c.int)}</label>${c.int==='watt'?`<label><span>Watt medi</span><input type="text" inputmode="decimal" class="sel" value="${c.watt}" data-chg="anwatt${sfx}"></label>`:''}`}<label><span>Uscita</span>${anGrpSeg('angrp'+sfx,c.grp)}</label>`}
    ${c.b.t==='emtb'?`<label><span>Motore</span>${anSeg(sfx?'anassB':'anass',Object.entries(ANASS).map(([k,[l]])=>[k,l]),c.ass)}</label>`:''}
    ${anResBox(r,km,tempo)}</div>`;
}
/* profilo di potenza e velocità lungo il percorso, A e B sovrapposti, quota in grigio.
   Col mouse (o toccando) leggi i valori; trascinando col mouse (o con 🔍 Seleziona tratto) ingrandisci un tratto e vedi i numeri solo di quello. */
function anPwProf(D,a,b){
  const R=D._run;if(!R||!a?.pw||!b?.pw||!a.time||!b.time)return '';const dist=R.dist,n=dist.length,L=dist[n-1]||1,alt=R.alt||[],A=S.AN;
  let z=A.pz;if(z&&!(z[2]===D.anName&&z[1]<=L+1&&z[1]-z[0]>50))z=A.pz=null;const d0=z?z[0]:0,d1=z?z[1]:L,span=d1-d0||1;
  const j0=idxAtDist(dist,d0),j1=Math.max(j0+1,idxAtDist(dist,d1)),NB=Math.max(2,Math.min(140,j1-j0));
  const kOf=i=>Math.max(0,Math.min(NB-1,Math.floor((dist[i]-d0)/span*NB)));
  const acc=()=>({w:new Float64Array(NB),ds:new Float64Array(NB),dt:new Float64Array(NB)}),xa=acc(),xb=acc(),last=new Int32Array(NB).fill(-1),first=new Int32Array(NB).fill(-1);
  for(let i=j0+1;i<=j1;i++){const k=kOf(i),ds=dist[i]-dist[i-1];if(first[k]<0)first[k]=i-1;last[k]=i;
    for(const [x,r] of [[xa,a],[xb,b]]){x.w[k]+=r.pw[i]*ds;x.ds[k]+=ds;x.dt[k]+=r.time[i]-r.time[i-1];}}
  for(let k=0;k<NB;k++){if(last[k]<0){last[k]=k?last[k-1]:j0;first[k]=last[k];}}
  const fill=o=>{for(let k=0;k<NB;k++)if(!isFinite(o[k]))o[k]=k?o[k-1]:0;return o;},sm=o=>o.map((v,k)=>(o[k-1]??v)*.25+v*.5+(o[k+1]??v)*.25);
  const pw=x=>sm(fill(Array.from({length:NB},(_,k)=>x.ds[k]?x.w[k]/x.ds[k]:NaN))),sp=x=>sm(fill(Array.from({length:NB},(_,k)=>x.dt[k]?x.ds[k]/x.dt[k]*3.6:NaN)));
  const pa=pw(xa),pb=pw(xb),va=sp(xa),vb=sp(xb);
  const info=Array.from({length:NB},(_,k)=>{const i0=first[k],i1=last[k],dd=dist[i1]-dist[i0];return {km:dist[i1]/1000,alt:alt[i1],gr:dd>0&&alt.length?((alt[i1]??0)-(alt[i0]??0))/dd*100:0,ta:a.time[i1],tb:b.time[i1]};});
  /* due pannelli: potenza sopra, velocità sotto */
  const W=600,H=250,P1=[8,112],P2=[128,222],x=k=>(k+.5)/NB*W;
  const mk=(sa,sb,[t,bt],u)=>{const mx=Math.max(...sa,...sb,1)*1.08,y=v=>t+(1-v/mx)*(bt-t);
    const gl=[.5,1].map(f=>{const v=mx/1.08*f;return `<line x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="anpg"/><text x="2" y="${(y(v)-3).toFixed(1)}">${nf0.format(v)} ${u}</text>`;}).join('');
    const ln=(s,cl)=>`<path class="${cl}" d="${smoothPath(s.map((v,k)=>[x(k),y(v)]))}"/>`;
    return {svg:gl+ln(sa,'anpla')+ln(sb,'anplb'),y};};
  const amn=Math.min(...alt.slice(j0,j1+1)),amx=Math.max(...alt.slice(j0,j1+1)),step=Math.max(1,Math.floor((j1-j0)/300));
  const area=([t,bt])=>alt.length?`<path class="anpa" d="M0 ${bt}${Array.from({length:Math.ceil((j1-j0)/step)+1},(_,q)=>{const i=Math.min(j1,j0+q*step);return ` L${((dist[i]-d0)/span*W).toFixed(1)} ${(t+(1-(alt[i]-amn)/((amx-amn)||1))*(bt-t)*.6+(bt-t)*.4).toFixed(1)}`;}).join('')} L${W} ${bt} Z"/>`:'';
  const c1=mk(pa,pb,P1,'W'),c2=mk(va,vb,P2,'km/h');
  const tk=[0,.25,.5,.75,1].map(f=>`<text x="${(f*W).toFixed(0)}" y="${H-4}" text-anchor="${f===0?'start':f===1?'end':'middle'}">${nf1.format((d0+f*span)/1000).replace(/,0$/,'')} km</text>`).join('');
  window.ANPW={pa,pb,va,vb,info,NB,W,x,y1:c1.y,y2:c2.y,d0,span,nm:D.anName};
  /* numeri del tratto ingrandito */
  let st='';if(z){const seg=r=>{const T=r.time[j1]-r.time[j0];let w=0;for(let i=j0+1;i<=j1;i++)w+=r.pw[i]*(r.time[i]-r.time[i-1]);return {T,P:T?w/T:0,v:T?(dist[j1]-dist[j0])/T*3.6:0};},sa=seg(a),sb=seg(b),dT=sb.T-sa.T;
    const one=(l,s)=>`<span><span class="${l==='A'?'anpka':'anpkb'}">${l}</span> <b>${fmtClock(s.T)}</b> · ${nf0.format(s.P)} W · ${nf1.format(s.v)} km/h</span>`;
    st=`<div class="anpzs"><b>Tratto km ${nf1.format(d0/1000)}–${nf1.format(d1/1000)}</b> (${nf1.format(span/1000)} km)${one('A',sa)}${one('B',sb)}${Math.abs(dT)>=5?`<span>${dT<0?'B':'A'} guadagna <b>${Math.abs(dT)>=60?anDur(dT):Math.round(Math.abs(dT))+' s'}</b></span>`:''}</div>`;}
  return `<div class="anpw ${A.pzSel?'sel':''}"><div class="anpwh"><span class="small"><b>Profilo potenza e velocità</b> · <span class="anpka">━ A</span> <span class="anpkb">━ B</span> · quota in grigio</span><span style="flex:1"></span>
      <button class="linkbtn" data-act="anpzsel">${A.pzSel?'✕ Annulla selezione':'🔍 Seleziona tratto'}</button>${z?'<button class="btn ghost" data-act="anpzout">↺ Tutto il percorso</button>':''}</div>
    ${st}<p class="small anpwhint">${A.pzSel?'Trascina sul grafico il tratto da ingrandire.':'Passa col mouse o tocca per leggere i valori · trascina col mouse per ingrandire un tratto.'}</p>
    <div class="anpwb"><svg viewBox="0 0 ${W} ${H}">${area(P1)}${area(P2)}<text x="${W-2}" y="${P1[0]+10}" text-anchor="end" class="anpt">Potenza</text><text x="${W-2}" y="${P2[0]+10}" text-anchor="end" class="anpt">Velocità</text>${c1.svg}${c2.svg}${tk}
    <g class="anpcur" style="display:none"><line class="anpcl" y1="${P1[0]}" y2="${P2[1]}"/><circle class="anpca" r="3.5"/><circle class="anpcb" r="3.5"/><circle class="anpca v" r="3.5"/><circle class="anpcb v" r="3.5"/></g></svg><div class="xsel" hidden></div><div class="anptip" hidden></div></div></div>`;
}
const anPwF=(e,box)=>{const rc=box.querySelector('svg').getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-rc.left)/rc.width));};
function anPwHover(e,box){
  const P=window.ANPW;if(!P)return;const svg=box.querySelector('svg'),f=anPwF(e,box),k=Math.min(P.NB-1,Math.floor(f*P.NB)),it=P.info[k],X=P.x(k);
  const g=svg.querySelector('.anpcur');g.style.display='';const cl=g.querySelector('.anpcl');cl.setAttribute('x1',X);cl.setAttribute('x2',X);
  const cs=g.querySelectorAll('circle');[[P.y1(P.pa[k])],[P.y1(P.pb[k])],[P.y2(P.va[k])],[P.y2(P.vb[k])]].forEach(([y],q)=>{cs[q].setAttribute('cx',X);cs[q].setAttribute('cy',y);});
  const d=it.tb-it.ta,tip=box.querySelector('.anptip');tip.hidden=false;
  tip.innerHTML=`<b>km ${nf1.format(it.km)}</b>${it.alt!=null?` · ${nf0.format(it.alt)} m · ${nf1.format(it.gr)}%`:''}<br><span class="anpka">A</span> ${nf0.format(P.pa[k])} W · ${nf1.format(P.va[k])} km/h · ${fmtClock(it.ta)}<br><span class="anpkb">B</span> ${nf0.format(P.pb[k])} W · ${nf1.format(P.vb[k])} km/h · ${fmtClock(it.tb)}${Math.abs(d)>=60?`<br><span class="small">${d<0?'B':'A'} è avanti di ${anDur(d)}</span>`:''}`;
  const bw=box.clientWidth,px=f*bw;tip.style.left=Math.max(0,Math.min(bw-tip.offsetWidth,px+(px>bw/2?-tip.offsetWidth-10:10)))+'px';
}
const ANPZ={drag:null};
$main.addEventListener('pointerdown',e=>{const b=e.target.closest('.anpwb');if(!b)return;
  if((e.pointerType==='mouse'&&e.button===0)||S.AN.pzSel){ANPZ.drag={f0:anPwF(e,b),box:b,id:e.pointerId};try{b.setPointerCapture(e.pointerId);}catch(x){}if(S.AN.pzSel)e.preventDefault();}
  anPwHover(e,b);});
$main.addEventListener('pointermove',e=>{const b=e.target.closest('.anpwb')||ANPZ.drag?.box;if(!b)return;anPwHover(e,b);const g=ANPZ.drag;if(!g||g.box!==b)return;
  const f=anPwF(e,b),s=b.querySelector('.xsel'),l=Math.min(g.f0,f),r=Math.max(g.f0,f);if(r-l<.01){s.hidden=true;return;}s.hidden=false;const sw=b.querySelector('svg').clientWidth;s.style.left=l*sw+'px';s.style.width=(r-l)*sw+'px';});
$main.addEventListener('pointerup',e=>{const g=ANPZ.drag;if(!g)return;ANPZ.drag=null;const f=anPwF(e,g.box),l=Math.min(g.f0,f),r=Math.max(g.f0,f);g.box.querySelector('.xsel').hidden=true;
  const P=window.ANPW;if(!P||r-l<.02)return;S.AN.pz=[P.d0+l*P.span,P.d0+r*P.span,P.nm];S.AN.pzSel=false;render();});
$main.addEventListener('pointerleave',e=>{if(e.target.classList?.contains('anpwb')&&e.pointerType==='mouse'&&!ANPZ.drag){e.target.querySelector('.anptip').hidden=true;e.target.querySelector('.anpcur').style.display='none';}},true);
function anEstCmp(D){
  const a0=D.est,A=S.AN,B=A.cmpB;if(!a0)return '';const km=D.dist/1000;
  if(!B){const ra=a0;return `<div class="anestq"><div><span class="small">Tempo stimato</span><b>${fmtClock(ra.T)}</b></div><div><span class="small">Media</span><b>${nf1.format(km/(ra.T/3600))} km/h</b></div><div><span class="small">Watt</span><b>${nf0.format(ra.P)} W</b></div><div><span class="small">Energia</span><b>${nf0.format(ra.kJ)} kcal</b></div><button class="btn" data-act="ancmp">⇄ Confronta con un’altra configurazione</button></div>`;}
  return '';
}
/* confronto affiancato A | B */
function anCmpPanel(D){
  const A=S.AN,B=anCmpB(),tempo=A.cmpM==='tempo',km=D.dist/1000;
  const a=tempo?anEstWith(D,{...anSetNow(),int:'target'}):D.est,b=anEstWith(D,tempo?{...B,int:'target'}:B);
  const ca=a?.cfg||anCfg(),cb=b?.cfg||ca;
  let dl='';if(a&&b){if(!tempo){const d=b.T-a.T;dl=Math.abs(d)<30?'≈ stesso tempo':`<b>${d<0?'B':'A'}</b> arriva prima di <b>${anDur(d)}</b>`;}
    else{const d=b.P-a.P;dl=Math.abs(d)<2?'≈ stessa potenza':`Per lo stesso tempo <b>${d<0?'B':'A'}</b> ti chiede <b>${nf0.format(Math.abs(d))} W in meno</b> (${nf0.format(Math.abs(d)/Math.max(a.P,b.P)*100)}%)`;}}
  return `<div class="ancmp">
    <div class="ancmph"><b>Confronta</b>${anSeg('ancmpm',[['sforzo','Stesso sforzo → tempo'],['tempo','Stesso tempo → watt']],tempo?'tempo':'sforzo')}
      ${tempo?`<label class="small anctgt">Tempo obiettivo ${hmsInputs('antgt',A.tgt,a0T(D))}</label>`:''}
      <button class="btn ghost anlinkb ${A.cmpLink?'on':''}" data-act="ancmplink" aria-pressed="${!!A.cmpLink}" title="Acceso: B usa gli stessi watt, lo stesso sforzo, lo stesso tipo di uscita e lo stesso FTP di A. Spento: puoi sceglierli diversi.">🔗 ${tempo?'Stessa uscita e FTP':'Stessi watt, sforzo e FTP'}${A.cmpLink?' ✓':''}</button><span style="flex:1"></span><button class="linkbtn" data-act="ancmpuse">⇄ Scambia A e B</button><button class="btn ghost" data-act="ancmp">✕ Chiudi</button></div>
    <div class="ancols">${anSetCol(A,ca,'',tempo,a,km)}${anSetCol(B,cb,'B',tempo,b,km)}</div>
    ${dl?`<p class="ancmpd">${dl}</p>`:''}
    ${anPwProf(D,a,b)}</div>`;
}
const a0T=D=>{const T=D.est?.T||7200;return Math.max(600,Math.round(T/300)*300);};
/* tutte le impostazioni dell'Analisi in un posto solo (riga ⚙ in alto) */
function anSetSummary(D){
  const c=D.est?.cfg||anCfg(),A=S.AN,st=A.start||anStartDefault(),dt=new Date(st);
  const when=isNaN(dt)?'':dt.toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'short'})+' '+st.slice(11,16);
  const bits=[esc(c.b.n.replace(/\s*\(.*\)$/,'')),nf1.format(c.tot)+' kg',`FTP ${nf0.format(c.ftp)} W`,esc(ANINT[c.int]?.[0]||''),c.int==='target'?fmtClock(c.target):c.int==='watt'?c.watt+' W':'',c.b.t==='emtb'?esc(ANASS[c.ass]?.[0]||''):'',c.grp?'in gruppo':'','🕒 '+when].filter(Boolean);
  return `<button class="anset ${A.setOpen?'on':''}" data-act="anset" aria-expanded="${!!A.setOpen}"><span class="ansg">⚙</span>${bits.map(x=>`<span>${x}</span>`).join('<i>·</i>')}<span class="ansm">${A.setOpen?'Chiudi ▴':'Modifica ▾'}</span></button>`;
}
function anSetPanel(D){
  const A=S.AN,c=D.est?.cfg||anCfg();
  const seg=(act,items,cur)=>`<div class="seg mini">${items.map(([k,l])=>`<button class="${cur===k?'on':''}" data-act="${act}" data-v="${k}">${l}</button>`).join('')}</div>`;
  if(A.cmpB) return `<div class="panel ansetp">${anCmpPanel(D)}
    ${anGndBox(D)}
    <div class="anrow"><label class="small">Partenza <input type="datetime-local" class="sel" value="${esc(A.start||anStartDefault())}" data-chg="anstart"></label><label class="toggle" style="margin:0"><input type="checkbox" data-chg="anusewx" ${A.useWx?"checked":""}> 🌬 Conta vento e temperatura</label>${anWindUI()}${A.kgO||A.ftpO||A.wattO?'<button class="linkbtn" data-act="anreset">Torna ai miei dati</button>':''}</div>
    <details class="anftpd" ${A.hist?"open":""}><summary>📈 FTP stimato dalle uscite, storico FTP e peso</summary>${eftpBox()}</details>
  </div>`;
  return `<div class="panel ansetp">
    <div class="ansgrid">
      <label><span>Bici</span><select class="sel" data-chg="anbike">${ANBIKES.map(b=>`<option value="${b.k}" ${c.b.k===b.k?'selected':''}>${esc(b.n)} · ${b.kg} kg</option>`).join('')}</select></label>
      <label><span>Partenza</span><input type="datetime-local" class="sel" value="${esc(A.start||anStartDefault())}" data-chg="anstart"></label>
      <label><span>Peso totale (kg)</span><input type="text" inputmode="decimal" class="sel" placeholder="${nf1.format(c.wr+c.b.kg+c.T.gear)}" value="${esc(A.kgO||'')}" data-chg="ankg"></label>
      <label><span>FTP (W)</span><input type="text" inputmode="decimal" class="sel" placeholder="${ftpAt(today())||''}" value="${esc(A.ftpO||'')}" data-chg="anftp"></label>
    </div>
    <div class="anrow"><span class="small">Come vai</span>${seg('anint',Object.entries(ANINT).map(([k,[l]])=>[k,l]),c.int)}${c.b.t==='emtb'?seg('anass',Object.entries(ANASS).map(([k,[l]])=>[k,l]),c.ass):''}${anGrpSeg('angrp',c.grp)}
      ${c.int==='target'?`<label class="small">Tempo obiettivo ${hmsInputs('antgt',A.tgt,7200)}</label>`:''}
      ${c.int==='watt'?`<label class="small">Watt medi <input type="text" inputmode="decimal" class="sel" style="width:80px" value="${c.watt}" data-chg="anwatt"></label>`:''}</div>
    <div class="anrow"><label class="toggle" style="margin:0"><input type="checkbox" data-chg="anusewx" ${A.useWx?'checked':''}> 🌬 Conta vento e temperatura nella stima del tempo</label>${anWindUI()}
      ${A.kgO||A.ftpO||A.wattO?'<button class="linkbtn" data-act="anreset">Torna ai miei dati (peso e FTP del Profilo)</button>':''}</div>
    ${anGndBox(D)}
    ${anEstCmp(D)}
    <details class="anftpd" ${A.hist?'open':''}><summary>📈 FTP stimato dalle uscite, storico FTP e peso</summary>${eftpBox()}</details>
  </div>`;
}
/* metri del segmento: saliti, o persi se è soprattutto discesa */
function anClimb(a){let u=0,d=0;for(let i=1;i<a.length;i++){const x=a[i]-a[i-1];if(x>0)u+=x;else d-=x;}return Math.max(u,d);}
function anHBox(D){
  const R=S.AN.route,o=anGnd(R),mud=`<div class="anrow"><span class="small"><b>Trasmissione</b></span>${anSeg('anmud',[['0','Pulita'],['1','Fango']],S.AN.mud?'1':'0')}</div>`;
  if(!R.seg||!(D.hcur>0))return mud;
  return mud+`<div class="anrow"><label class="small"><b>Dislivello (m)</b> <input type="text" inputmode="decimal" class="sel" style="width:90px" value="${o.h!=null?String(o.h).replace('.',','):''}" placeholder="${nf0.format(D.hcur)}" data-chg="andisl"></label><span class="small">${o.h!=null?'Corretto da te (salvato: '+nf0.format(D.hcur)+' m). Cancella per tornare indietro.':'Vuoto: uso i '+nf0.format(D.hcur)+' m salvati col segmento.'}</span></div>`;
}
/* fondo e condizione scelti a mano, salvati per segmento o percorso (settings/anground) */
const anGKey=R=>R.seg?'s'+R.seg.id:R.arId||arKey(R)||'n'+(R.name||'');
const anGnd=R=>S.AN.gnd?.[anGKey(R)]||{};
async function anGndSet(f,v){const R=S.AN.route;if(!R)return;const k=anGKey(R),o={...anGnd(R)};if(v==='auto')delete o[f];else o[f]=+v;
  S.AN.gnd={...S.AN.gnd,[k]:o};anRefresh();
  try{const cur=(await S.db.doc('settings/anground').get()).data()?.items||{};if(Object.keys(o).length)cur[k]=o;else delete cur[k];await S.db.doc('settings/anground').set({items:cur});}catch(e){flash('Non sono riuscito a salvare la scelta del fondo.');}}
/* quanto di ogni fondo, e se è un dato vero o una supposizione */
function anSurfLine(D,o){
  const R=S.AN.route;if(o.g!=null)return `<p class="small"><b>Fondo del percorso:</b> ${SURF[o.g][0]} 100% (scelto da te)</p>`;
  const c=D.catSurf;if(!c)return `<p class="small"><b>Fondo del percorso:</b> non ancora letto.</p>`;
  const d=D._run.dist,T=SURF.map(()=>[0,0]);let tot=0;for(let i=1;i<c.length;i++){const k=c[i]>=0?c[i]:5,x=(d[i]-d[i-1])/1000;T[k][0]+=x;tot+=x;if(!R.ksurf&&R.oguess?.[i])T[k][1]+=x;}
  if(!tot)return '';const pc=x=>nf0.format(x/tot*100)+'%',old=!R.ksurf&&!R.oguess;
  const li=T.map(([x,g],k)=>{if(x<.05)return '';const real=x-g,how=k===5?'':old?'':g<.05?'dato vero':real<.05?'presunto':`dato vero ${pc(real)} · presunto ${pc(g)}`;return `<br>${SURF[k][0]} <b>${pc(x)}</b> (${nf1.format(x)} km)${how?' — '+how:''}`;}).join('');
  return `<p class="small"><b>Fondo del percorso</b> · Fonte: ${R.ksurf?'Komoot':R.vfast?'OpenStreetMap (lettura veloce)':'OpenStreetMap'}${li}${old?'<br>Dato vero o presunto: non ancora disponibile.':''}</p>`;
}
function anAsfLine(D,o){
  const s=D._run.surf0;if(!s?.acond)return '';const d=D._run.dist,km=[0,0,0];let no=0,tot=0;
  for(let i=1;i<s.length;i++)if(s[i]===0){const x=(d[i]-d[i-1])/1000,k=s.acond[i];km[k>=0?k:0]+=x;if(k<0)no+=x;tot+=x;}
  if(!tot)return '<p class="small">Nessun tratto su asfalto.</p>';
  const l=km.map((x,i)=>x>=.05?ANASFN[i]+' '+nf1.format(x)+' km':'').filter(Boolean).join(' · ');
  return `<p class="small">Asfalto: ${l}${o.a!=null?' (scelto da te)':no<.05?' — dato vero (OpenStreetMap)':` — di cui ${nf1.format(no)} km presunti «Liscio» (condizione non indicata)`}</p>`;
}
function anGndBox(D){
  const R=S.AN.route,o=anGnd(R),G=D.gnd,tot=G?G.km.reduce((a,b)=>a+b,0):0,km=v=>nf1.format(v)+' km';
  const row=(l,f,items)=>`<div class="anrow"><span class="small"><b>${l}</b></span>${anSeg(f,[['auto','Auto'],...items],o[f.slice(-1)]==null?'auto':String(o[f.slice(-1)]))}</div>`;
  const found=!D._run.surf0?'Fondo non ancora letto: la stima non distingue il terreno.':!tot?'Nessun tratto fuori asfalto.':'Fuori asfalto: '+ANCORD.map(i=>G.km[i]>=.05?ANCOND[i]+' '+km(G.km[i]):'').filter(Boolean).join(' · ')+(o.c!=null?' (scelto da te)':'');
  /* avviso quando in Auto manca la condizione */
  let w='';if(o.c==null&&!S.AN.osmBusy){
    if(!R.ocond){if(S.AN.osmErr)w='Non sono riuscito a leggere la condizione da OpenStreetMap. Riprova o scegli tu. <button class="btn ghost" data-act="anosm">Riprova</button>';}
    else if(tot&&G.nod>=.05)w=tot-G.nod<.05?'OpenStreetMap non indica la condizione di questo tratto: stimo come «Mosso». Se è diverso, scegli tu la condizione.':'Per '+km(G.nod)+' su '+km(tot)+' fuori asfalto OpenStreetMap non indica la condizione: lì stimo come «Mosso».';}
  if(w)w=`<p class="small" role="alert" style="border:1px solid #d97706;background:rgba(217,119,6,.14);border-radius:8px;padding:8px 10px">⚠ ${w}</p>`;
  return anSurfLine(D,o)+row('Fondo','angndg',[['0','Asfalto'],['1','Sterrato compatto'],['2','Ghiaia'],['3','Terra / sentiero']])+row('Condizione sterrato','angndc',ANCORD.map(i=>[String(i),ANCOND[i]]))+row('Condizione asfalto','angnda',ANASFN.map((l,i)=>[String(i),l]))+anAsfLine(D,o)
    +`<p class="small">${found}${S.AN.osmBusy?(D._run.surf0?' Cerco i dettagli su OpenStreetMap…':' Leggo OpenStreetMap…'):''}${o.g!=null?' Il fondo scelto vale per tutto il tratto.':''}</p>`+w+anHBox(D);
}
function anEstPanel(D){
  const A=S.AN,r=D.est;if(!r)return '';const c=r.cfg;
  const seg=(act,items,cur)=>`<div class="seg mini">${items.map(([k,l])=>`<button class="${cur===k?'on':''}" data-act="${act}" data-v="${k}">${l}</button>`).join('')}</div>`;
  let h=`<div class="panel"><h3 style="margin:0 0 8px">Stima del tempo</h3>
    ${A.useWx&&A.wxBusy?'<p class="small">Scarico il meteo…</p>':''}${A.useWx&&A.wxErr?`<p class="ferr">${esc(A.wxErr)}</p>`:''}
    ${r.base?(()=>{const km=D.dist/1000,d=r.T-r.base.T,mm=Math.round(Math.abs(d)/60),v0=km/(r.base.T/3600),v1=km/(r.T/3600),dv=v1-v0;const cl=x=>x>60?'ddown2':x<-60?'dup2':'';
      return `<div class="tscroll"><table class="t wxtab"><tr><th></th><th>Tempo</th><th>Media</th>${c.b.t==='emtb'?'<th>Batteria</th>':''}</tr>
      <tr><td>Senza meteo</td><td class="mono">${fmtClock(r.base.T)}</td><td class="mono">${nf1.format(v0)} km/h</td>${c.b.t==='emtb'?`<td class="mono">${nf0.format(r.base.wh)} Wh</td>`:''}</tr>
      <tr><td><b>Con vento e temperatura</b></td><td class="mono"><b>${fmtClock(r.T)}</b></td><td class="mono"><b>${nf1.format(v1)} km/h</b></td>${c.b.t==='emtb'?`<td class="mono"><b>${nf0.format(r.wh)} Wh</b></td>`:''}</tr>
      <tr><td>Differenza</td><td class="mono ${cl(d)}">${mm<1?'≈ uguale':(d>0?'+':'−')+mm+' min'}</td><td class="mono ${cl(-dv*100)}">${Math.abs(dv)<.05?'≈ uguale':(dv>0?'+':'−')+nf1.format(Math.abs(dv))+' km/h'}</td>${c.b.t==='emtb'?`<td class="mono">${(r.wh-r.base.wh>=0?'+':'−')+nf0.format(Math.abs(r.wh-r.base.wh))} Wh</td>`:''}</tr></table></div>
      <p class="small">${r.headAvg>1?`Vento contrario medio ${nf0.format(r.headAvg)} km/h su ${nf0.format(r.headShare*100)}% del percorso`:'Vento quasi assente o a favore'}${r.tAvg!=null?` · ${nf0.format(r.tAvg)}°C in media`:''} · partenza ${esc((A.start||'').replace('T',' alle '))}. ${wMan()?`Vento scelto a mano: ${wDir()[0].toLowerCase()}, ${wStr()[0].toLowerCase()} (${wStr()[1]} km/h) su tutto il percorso${A.wx?'':'; temperatura 15°C'}.`:`Il vento del meteo è a 10 m d’altezza: ne conto il ${nf0.format(WEXP()*100)}% (${WEXPS[A.wxExp||'normale'][0].toLowerCase()}).`}</p>`;})():''}
    ${c.int==='target'?(()=>{const sp=sustP(c.ftp,r.T,c),q=r.P/sp,ok=q<=.85?['✓','Fattibile','dup2']:q<=1?['⚠','Al limite','']:['✗','Irrealistico','ddown2'];return `<p class="wxcmp">Per farla in <b>${fmtClock(c.target)}</b> servono <b>${nf0.format(r.P)} W</b> medi · <b>${nf1.format(r.P/c.wr)} W/kg</b> · <b>${nf0.format(r.P/c.ftp*100)}%</b> del tuo FTP · <span class="${ok[2]}">${ok[0]} ${ok[1]}</span> <span class="small">(per ${fmtClock(r.T)} riesci a tenere circa ${nf0.format(sp)} W, secondo la ${pdModel(c).src==='tua'?'tua curva di potenza':'curva generica: servono uscite con il misuratore'})</span></p>`;})():''}
    <div class="estbig"><div><b>${fmtClock(r.T)}</b><span>tempo in movimento</span></div><div><b>${nf1.format(D.dist/1000/(r.T/3600))}</b><span>km/h media</span></div><div><b>${nf0.format(r.P)}</b><span>W ${c.b.t==='emtb'?'medi tue (senza motore)':'medi'}</span></div><div><b>≈ ${nf0.format(r.kJ)}</b><span>kcal tue</span></div>${c.b.t==='emtb'?`<div><b>${nf0.format(r.wh)}</b><span>Wh di batteria</span></div>`:''}</div>
    <p class="small">Peso totale ${nf1.format(c.tot)} kg${A.kgO?' (inserito da te)':` = tu ${nf1.format(c.wr)} kg${c.noW?' (peso non trovato, uso 75)':''} + bici ${c.b.kg} kg + ${c.T.gear>3?'casco integrale, protezioni, attrezzi, zaino e acqua':'scarpe, casco e 1 litro d’acqua'} ${nf1.format(c.T.gear)} kg`} · FTP ${nf0.format(c.ftp)} W${A.ftpO?' (inserito da te)':c.noF?' (FTP non impostato: uso 150, mettilo nel Profilo)':''}${c.int==='max'?' · “a tutta” = la potenza che puoi tenere per tutta la durata':''}.</p>`;
  if(r.modes) h+=`<div class="tscroll"><table class="t"><tr><th>Assistenza Bosch CX</th><th>Tempo</th>${c.int==='target'?'<th>Watt tuoi</th>':''}<th>Media</th><th>Batteria usata</th></tr>${r.modes.map(m=>`<tr ${m.k===c.ass?'style="font-weight:700"':''}><td>${m.l}</td><td class="mono">${fmtClock(m.T)}</td>${c.int==='target'?`<td class="mono">${nf0.format(m.P)} W</td>`:''}<td class="mono">${nf1.format(m.v*3.6)} km/h</td><td class="mono">${nf0.format(m.wh)} Wh</td></tr>`).join('')}</table></div><p class="small">Il motore aiuta fino a 25 km/h. Batteria: confronta i Wh con la capacità della tua (es. 625 o 750 Wh); con freddo e fango ne serve di più.</p>`;
  h+=`<p class="small">Stima con modello fisico: pendenza, fondo (rotolamento), aria e discese prudenti in base alla bici. Non conta le soste.</p></div>`;
  return h;
}
function anBuild(){
  const R=S.AN.route;if(!R) return null;const P=R.pts,n=P.length;
  /* quota mancante: riempi */
  for(let i=0;i<n;i++)if(P[i][2]==null)P[i][2]=i?P[i-1][2]:(P.find(p=>p[2]!=null)?.[2]??0);
  /* distanza: se la traccia porta già la distanza di Strava (segmenti), uso quella; altrimenti la calcolo */
  const dist=[0];if(n>1&&P.every(p=>p[3]!=null)){for(let i=1;i<n;i++)dist.push(Math.max(dist[i-1],P[i][3]-P[0][3]));}else for(let i=1;i<n;i++)dist.push(dist[i-1]+hav(P[i-1][0],P[i-1][1],P[i][0],P[i][1]));
  let alt=P.map(p=>p[2]);
  /* dislivello corretto a mano (solo segmenti): scalo tutte le pendenze */
  const hcur=anClimb(alt),hset=R.seg?anGnd(R).h:null;if(hset!=null&&hcur>0){const k=hset/hcur,a0=alt[0];alt=alt.map(a=>a0+(a-a0)*k);}
  const g=gradeArray(dist,alt);
  const cat=(segs)=>{if(!segs)return null;const a=new Int8Array(n).fill(-1);for(const [f,t,c] of segs)for(let i=Math.max(0,f);i<=Math.min(n-1,t);i++)a[i]=c;return a;};
  let surf0=R.ksurf?cat(R.ksurf):R.osurf?Int8Array.from(R.osurf):null;
  const ov=anGnd(R);if(ov.g!=null)surf0=new Int8Array(n).fill(ov.g);
  if(surf0)surf0.cond=ov.c!=null?new Int8Array(n).fill(ov.c):R.ocond?Int8Array.from(R.ocond):new Int8Array(n).fill(-1);
  if(surf0){const orig=R.ksurf?cat(R.ksurf):R.osurf;surf0.acond=ov.a!=null?new Int8Array(n).fill(ov.a):Int8Array.from({length:n},(_,i)=>R.ocond&&orig&&orig[i]===0?R.ocond[i]:-1);}
  let est=anRun(dist,g,surf0),base=null,env=null;
  const W=S.AN.wx;
  if(S.AN.useWx&&(wMan()||W?.rows?.length)){
    const head=new Float32Array(n),rho=new Float32Array(n),rows=W?.rows||[];let q=0,hs=0,hd=0;
    for(let i=0;i<n;i++){while(q<rows.length-1&&Math.abs(rows[q+1].i-i)<Math.abs(rows[q].i-i))q++;
      const a=Math.max(0,i-3),b=Math.min(n-1,i+3),br=bearing(P[a][0],P[a][1],P[b][0],P[b][1]),rw=rows[q]||{};
      head[i]=wMan()?wStr()[1]/3.6*wDir()[1]:(rw.ws||0)/3.6*WEXP()*Math.cos(((rw.wd||0)-br)*Math.PI/180);
      const alt0=alt[i]??0,Tk=(rw.temp??15)+273.15;rho[i]=101325*Math.exp(-alt0/8434)/(287.05*Tk);
      if(i){const dd=dist[i]-dist[i-1];if(head[i]>0){hs+=head[i]*dd;hd+=dd;}}}
    env={head,rho};base=est;est=anRun(dist,g,surf0,env);est.base=base;est.headAvg=hd?hs/hd*3.6/WK():0;est.headShare=dist[n-1]?hd/dist[n-1]:0;
    const ts=rows.map(r=>r.temp).filter(x=>x!=null);est.tAvg=ts.length?ts.reduce((a,b)=>a+b,0)/ts.length:null;
  }
  let plan=null;
  if(S.AN.rpOn){try{plan=anPlan(dist,g,surf0,alt,env);plan.alt=anPlan(dist,g,surf0,alt,env,!S.AN.rpDesc).sum;}catch(e){console.error(e);plan=null;}}
  const time=(plan?plan.est:est).time,vel=(plan?plan.est:est).vel;
  const s={time:time.map(x=>Math.round(x)),distance:dist.map(x=>Math.round(x*10)/10),location:P.map(p=>[p[0],p[1]]),altitude:alt,velocity_smooth:vel};
  if(plan) s.watts=[...plan.est.pw].map(x=>Math.round(x));
  const D=buildDetail('analisi',s,{laps:[]});D.anName=R.name;D.isPlan=true;D.est=est;D.plan=plan;D._run={dist,g,surf0,env,alt};D.hcur=hcur;
  /* km fuori asfalto per condizione usata nella stima */
  D.gnd={km:[0,0,0,0],nod:0};if(surf0)for(let i=1;i<n;i++)if(surf0[i]>=1&&surf0[i]<=3){const d=(dist[i]-dist[i-1])/1000,k=surf0.cond[i];D.gnd.km[k>=0?k:1]+=d;if(k<0)D.gnd.nod+=d;}
  /* fondo e tipo di strada per punto */
  D.catSurf=R.ksurf?cat(R.ksurf):R.osurf?Int8Array.from(R.osurf):null;D.catWay=R.kway?cat(R.kway):R.oway?Int8Array.from(R.oway):null;
  D.cum=dist;
  if(S.AN.wx) anApplyWx(D);
  return D;
}
function anRefresh(){anTouchedCfg();const D=anBuild();if(D){S.D.cache.set('analisi',D);S.D.mv=null;}else S.D.cache.delete('analisi');S.D.html='';render();}
async function anLoad(promise){
  S.AN.busy='Leggo il percorso…';S.AN.err=null;render();
  try{const r=await promise;S.AN.route=r;S.AN.parent=null;S.SG.list=null;S.AN.wx=null;S.D.csel=null;
    if(!r.ocond||!(r.ksurf||r.oguess)) anOSM().catch(()=>{});
    await blobPut('analisi:last',r).catch(()=>{});anRefresh();
  }catch(e){S.AN.err=e.message||String(e);}
  S.AN.busy=null;render();
}
async function anRestore(){if(S.AN.loaded)return;S.AN.loaded=true;try{const r=await blobGet('analisi:last');if(r?.pts){S.AN.route=r;anRefresh();}}catch(e){}}
/* ---------- fondo e strade da OpenStreetMap (per i file) ---------- */
/* Overpass: provo più server, ognuno con un tempo massimo, così non resta “in caricamento” per sempre */
const OVERPASS=['https://overpass-api.de/api/interpreter','https://z.overpass-api.de/api/interpreter','https://lz4.overpass-api.de/api/interpreter'];
async function overpass(q){
  let last='';
  for(const u of OVERPASS){const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),90000);
    try{const r=await fetch(u,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'content-type':'application/x-www-form-urlencoded'},signal:ac.signal});clearTimeout(tm);
      if(r.ok){const j=await r.json().catch(()=>null);if(j)return j;last='risposta non valida';}else last='errore '+r.status;}
    catch(e){clearTimeout(tm);last=e.name==='AbortError'?'nessuna risposta in 90 s':'non raggiungibile';}}
  throw new Error('OpenStreetMap non risponde ('+last+'). Riprova tra poco.');
}
/* lettura veloce del fondo con Valhalla (pochi secondi), in attesa dei dettagli di Overpass */
async function valhallaSurf(P){
  const n=P.length,sm=[],at=[];let acc=0,lastA=0;
  for(let i=0;i<n;i++){if(i)acc+=hav(P[i-1][0],P[i-1][1],P[i][0],P[i][1]);if(!sm.length||acc-lastA>=30||i===n-1){sm.push(i);lastA=acc;}at.push(sm.length-1);}
  const res=new Array(sm.length).fill(null);
  for(let c=0;c<sm.length;c+=1000){
    const part=sm.slice(c,c+1000);if(part.length<2)break;
    const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),15000);
    try{const r=await fetch('https://valhalla1.openstreetmap.de/trace_attributes',{method:'POST',headers:{'content-type':'application/json'},signal:ac.signal,
        body:JSON.stringify({shape:part.map(i=>({lat:+P[i][0].toFixed(5),lon:+P[i][1].toFixed(5)})),costing:'bicycle',shape_match:'map_snap',filters:{attributes:['edge.surface','edge.use','edge.road_class','matched.edge_index','matched.type','matched.distance_from_trace_point'],action:'include'}})});
      if(!r.ok)continue;const j=await r.json();
      (j.matched_points||[]).forEach((m,k)=>{const e=m.type!=='unmatched'&&!(m.distance_from_trace_point>40)&&j.edges?.[m.edge_index];if(e)res[c+k]=e;});
    }catch(e){}finally{clearTimeout(tm);}
  }
  if(!res.some(e=>e))return null;
  const SF={paved_smooth:'asphalt',paved:'asphalt',paved_rough:'asphalt',compacted:'compacted',gravel:'gravel',dirt:'dirt',path:'dirt',impassable:'dirt'},RC={motorway:'motorway',trunk:'trunk',primary:'primary',secondary:'secondary',tertiary:'tertiary',unclassified:'unclassified',residential:'residential',service_other:'service'};
  const tg=e=>({surface:SF[e.surface],highway:/^(cycleway|track|path|footway|steps|bridleway|pedestrian)$/.test(e.use)?e.use:e.use==='mountain_bike'?'path':RC[e.road_class]});
  return {surf:at.map(k=>res[k]?surfCat(tg(res[k])):5),way:at.map(k=>res[k]?wayCat(tg(res[k])):6)};
}
async function anOSM(){
  const R=S.AN.route;if(!R||(R.ocond&&(R.ksurf||R.oguess))||S.AN.osmFor===R) return;S.AN.osmFor=R;S.AN.osmBusy=true;S.AN.osmErr=null;render();
  try{
    if(!R.ksurf&&!R.osurf){const v=await valhallaSurf(R.pts);if(S.AN.osmFor!==R) return;
      if(v){R.osurf=v.surf;R.oway=v.way;R.vfast=1;if(!R.seg)await blobPut('analisi:last',R).catch(()=>{});if(S.AN.route===R) anRefresh();}}
    const P=R.pts,n=P.length,sm=[];let acc=0;for(let i=0;i<n;i++){if(i)acc+=hav(P[i-1][0],P[i-1][1],P[i][0],P[i][1]);if(!sm.length||acc-sm[sm.length-1][2]>=80||i===n-1)sm.push([P[i][0],P[i][1],acc,i]);}
    const tags=new Array(n).fill(null),ways=[];
    for(let c=0;c<sm.length;c+=400){/* a pezzi, per non chiedere troppo a Overpass */
      const part=sm.slice(Math.max(0,c-1),c+400),line=part.map(p=>p[0].toFixed(5)+','+p[1].toFixed(5)).join(',');
      const q=`[out:json][timeout:60];way(around:15,${line})[highway];out tags geom;`;
      const j=await overpass(q);for(const w of j.elements||[])if(w.geometry)ways.push(w);
      if(S.AN.osmFor!==R) return;
    }
    /* griglia per cercare la strada più vicina a ogni punto */
    const G={},key=(la,lo)=>Math.floor(la*500)+':'+Math.floor(lo*350);
    ways.forEach((w,wi)=>{for(let k=0;k<w.geometry.length-1;k++){const a=w.geometry[k],b=w.geometry[k+1];const ks=new Set([key(a.lat,a.lon),key(b.lat,b.lon),key((a.lat+b.lat)/2,(a.lon+b.lon)/2)]);for(const kk of ks)(G[kk]=G[kk]||[]).push([wi,k]);}});
    const segD=(p,a,b)=>{const kx=Math.cos(p[0]*Math.PI/180)*111320,ky=110540;const ax=(a.lon-p[1])*kx,ay=(a.lat-p[0])*ky,bx=(b.lon-p[1])*kx,by=(b.lat-p[0])*ky;const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy;let t=L?-(ax*dx+ay*dy)/L:0;t=Math.max(0,Math.min(1,t));const x=ax+t*dx,y=ay+t*dy;return Math.sqrt(x*x+y*y);};
    const os=new Int8Array(n).fill(5),ow=new Int8Array(n).fill(6),oc=new Int8Array(n).fill(-1),og=new Int8Array(n);let last=null;
    for(let i=0;i<n;i++){const p=P[i];let best=null,bd=25;const k0=Math.floor(p[0]*500),k1=Math.floor(p[1]*350);
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const [wi,k] of G[(k0+a)+':'+(k1+b)]||[]){const w=ways[wi];const d=segD(p,w.geometry[k],w.geometry[k+1])-(last===wi?4:0);if(d<bd){bd=d;best=wi;}}
      if(best!=null){last=best;os[i]=surfCat(ways[best].tags||{});ow[i]=wayCat(ways[best].tags||{});oc[i]=condCat(ways[best].tags||{});og[i]=os[i]!==5&&surfCat({surface:ways[best].tags?.surface})===5?1:0;}}
    R.ocond=[...oc];if(!R.ksurf){R.osurf=[...os];R.oway=[...ow];R.oguess=[...og];delete R.vfast;}if(!R.seg)await blobPut('analisi:last',R).catch(()=>{});
    if(S.AN.route===R) anRefresh();
  }catch(e){if(S.AN.osmFor===R)S.AN.osmErr=e.message||'errore';}
  finally{if(S.AN.osmFor===R){S.AN.osmBusy=false;S.AN.osmFor=null;}render();}
}
/* ---------- meteo lungo il percorso (Open-Meteo) ---------- */
function anStartDefault(){const d=new Date(Date.now()+3600000);d.setMinutes(0,0,0);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;}
async function anWeather(){
  const D=S.D.cache.get('analisi');if(!D) return;const start=S.AN.start||anStartDefault();S.AN.start=start;
  const t0=new Date(start).getTime(),dur=D.xt[D.xt.length-1]||0;
  if(t0>Date.now()+15.5*86400000){S.AN.wxErr='Le previsioni arrivano solo a circa 15 giorni: scegli una data più vicina.';render();return;}
  S.AN.wxBusy=true;S.AN.wxErr=null;render();
  try{
    const s=D._s,n=s.time.length,tot=s.distance[n-1],step=Math.max(3000,tot/24),pts=[];
    for(let d=0;d<=tot+1;d+=step){let i=0;while(i<n-1&&s.distance[i]<d)i++;pts.push(i);}if(pts[pts.length-1]!==n-1)pts.push(n-1);
    const lat=pts.map(i=>s.location[i][0].toFixed(4)).join(','),lon=pts.map(i=>s.location[i][1].toFixed(4)).join(',');
    const day=x=>{const d=new Date(x);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;};
    const base=t0>Date.now()-80*86400000?'https://api.open-meteo.com/v1/forecast':t0>=new Date('2022-01-01T00:00').getTime()?'https://historical-forecast-api.open-meteo.com/v1/forecast':'https://archive-api.open-meteo.com/v1/archive';
    const u=`${base}?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kmh&timezone=auto&timeformat=unixtime&start_date=${day(t0)}&end_date=${day(t0+dur*1000+3600000)}`;
    const r=await fetch(u);if(!r.ok) throw new Error('Il servizio meteo ha risposto '+r.status);
    let j=await r.json();if(!Array.isArray(j))j=[j];
    const rows=pts.map((i,q)=>{const w=j[q]?.hourly;if(!w)return null;const at=t0+s.time[i]*1000;
      let h=0,bd=Infinity;w.time.forEach((tt,k)=>{const d=Math.abs(tt*1000-at);if(d<bd){bd=d;h=k;}});
      return {i,km:s.distance[i]/1000,at,temp:w.temperature_2m[h],feels:w.apparent_temperature?.[h],pp:w.precipitation_probability?.[h],pr:w.precipitation?.[h],code:w.weather_code?.[h],ws:w.wind_speed_10m[h],wd:w.wind_direction_10m[h],wg:w.wind_gusts_10m?.[h],lat:s.location[i][0],lon:s.location[i][1]};}).filter(r=>r&&r.ws!=null&&r.temp!=null);
    if(!rows.length)throw new Error('Meteo non disponibile per questa data');
    S.AN.wx={start,rows};if(S.AN.useWx){S.AN.wxBusy=false;anRefresh();}else{anApplyWx(S.D.cache.get('analisi')||D);S.D.html='';}
  }catch(e){S.AN.wxErr=e.message||'Meteo non disponibile';}
  S.AN.wxBusy=false;render();
}
