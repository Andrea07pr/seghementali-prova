function dCurve(D,it){
  const cv=D.curve||S.P.map?.get(D.id);if(!cv) return '<p class="small">Nessun dato di potenza.</p>';
  const eh=dEftp(D,cv);
  const days={'28':28,'90':90,'365':365,'all':null}[S.D.cmp];
  const st=it?.[1]||'9999',lo=days?addDays(st.slice(0,10),-days)+st.slice(10):'';
  const rec=DUR.map(()=>null);let nr=0;
  if(S.P.map&&S.A.map) for(const [id,c] of S.P.map){if(!c||xcl(id,'p','r'))continue;const a=S.A.map.get(id);if(!a||!CYC.has(a[2])||a[1]>st||a[1]<lo)continue;nr++;c.forEach((v,i)=>{if(v!=null&&(rec[i]==null||v>rec[i]))rec[i]=v;});}
  const idx=DUR.map((d,i)=>i).filter(i=>cv[i]!=null);if(!idx.length) return '<p class="small">Nessun dato di potenza.</p>';
  const W=1000,H=260,L=Math.log(DUR[idx[0]]),R=Math.log(DUR[idx[idx.length-1]])||L+1;
  const CBc=(()=>{const B=cmpB(D);return B?(B.curve||S.P.map?.get(B.id)||null):null;})(),CL=CBc?cmpLbl(D.id,S.CMP[D.id]):null;const top=Math.max(...idx.map(i=>Math.max(cv[i],rec[i]||0,CBc?.[i]||0)))*1.08||1;
  const X=i=>((Math.log(DUR[i])-L)/(R-L||1)*W).toFixed(1),Y=v=>(H-v/top*H).toFixed(1);
  const area=(vals,cls)=>{const pts=idx.filter(i=>vals[i]!=null).map(i=>[+X(i),+Y(vals[i])]);if(!pts.length)return '';return `<path class="${cls}" d="${smoothArea(pts,H)}"/><path class="${cls}l" d="${smoothPath(pts)}"/>`;};
  const yt=niceTicks(0,top,4);
  const r=recIndex().get(D.id);
  S.D.cvh={lb:CBc?cmpLbl(D.id,S.CMP[D.id])[1]:'',idx,cv,rec,L,R,cb:CBc};
  return eh+`<div class="seg" style="margin-bottom:10px">${[['28','4 settimane'],['90','3 mesi'],['365','12 mesi'],['all','Tutto']].map(([v,l])=>`<button class="${S.D.cmp===v?'on':''}" data-act="dcmp" data-v="${v}">${l}</button>`).join('')}</div>
  <p class="small"><span class="lgk rec"></span> il tuo meglio nel periodo fino a quest’uscita (${nr} uscite con potenza) · <span class="lgk act"></span> quest’uscita${CBc?` · <b>- - -</b> ${esc(cmpLbl(D.id,S.CMP[D.id])[1])}`:''}</p>
  <div class="dcurve"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="cactg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".45"/><stop offset="1" stop-color="#f43f5e" stop-opacity=".04"/></linearGradient></defs>${yt.map(v=>`<line x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join('')}${area(rec,'crec')}${area(cv,'cact')}${CBc?(()=>{const pts=idx.filter(i=>CBc[i]!=null).map(i=>[+X(i),+Y(CBc[i])]);return pts.length?`<path d="${smoothPath(pts)}" fill="none" stroke="var(--ink)" stroke-opacity=".6" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`:'';})():''}</svg>
  ${yt.map(v=>`<span class="yl" style="top:${(Y(v)/H*100).toFixed(1)}%">${nf0.format(v)} W</span>`).join('')}<i class="xh"></i><b class="xv"></b></div>
  <div class="dxax">${idx.filter(i=>[1,5,10,30,60,120,300,600,1200,1800,3600,7200].includes(DUR[i])).map(i=>`<span style="left:${(X(i)/W*100).toFixed(2)}%">${DUR[i]<60?DUR[i]+' s':DUR[i]<3600?DUR[i]/60+' min':DUR[i]/3600+' h'}</span>`).join('')}</div>
  <div class="tscroll" style="margin-top:22px"><table class="t"><tr><th>Durata</th><th>${CL?esc(CL[0]):'Quest’uscita'}</th>${CL?`<th>${esc(CL[1])}</th><th>Differenza</th>`:''}<th>Meglio nel periodo</th><th>%</th><th></th></tr>
  ${idx.map(i=>`<tr><td>${esc(durLbl(DUR[i]))}</td><td><b>${nf0.format(cv[i])} W</b></td>${CL?`<td>${CBc[i]!=null?nf0.format(CBc[i])+' W':'—'}</td><td>${CBc[i]!=null?cmpSg(cv[i]-CBc[i],v=>nf0.format(v)+' W'):'—'}</td>`:''}<td>${rec[i]!=null?nf0.format(rec[i])+' W':'—'}</td><td>${rec[i]?Math.round(cv[i]/rec[i]*100)+'%':'—'}</td><td>${r?.all.includes(i)?'🏆 storico':r?.m30.includes(i)?'⚡ 30 giorni':''}</td></tr>`).join('')}</table></div>`;
}
function dDecouple(D,mid){
  const V=D._a?dView(D):D,zoomed=V!==D,x=zoomed?V.st.dec:D.dec,off=zoomed?V.st.i0:0;
  const top=(D._a?`<div class="bar" style="margin:0 0 8px"><span class="small">${zoomed?'Calcolato solo sul tratto selezionato.':'Trascina sul grafico qui sotto per analizzare solo un tratto; tocca o passa col cursore per vedere i valori.'}</span><span style="flex:1"></span><button class="btn ghost ${S.D.selMode?'on':''}" data-act="dselm">🔍 ${S.D.selMode?'Trascina sul grafico…':'Seleziona tratto'}</button></div>${zoomed?dZoomBar(D,V):''}`:'')+(mid||'');
  S.D.dv=null;
  if(!x) return top+`<p class="small">${zoomed&&D.hasHR?'Tratto troppo corto: per il disaccoppiamento servono almeno 10 minuti in movimento con la frequenza cardiaca.':!D.hasHR?'Serve la frequenza cardiaca per calcolare il disaccoppiamento.':'Uscita troppo corta o senza dati di potenza/velocità: servono almeno 10 minuti in movimento con la frequenza cardiaca.'}</p>`;
  const pw=x.pw,u=pw?'W':'km/h',fo=v=>v==null?'—':pw?nf0.format(v):nf1.format(v),fe=v=>v==null?'—':pw?nf2.format(v):nf3.format(v);
  const p=Math.round(x.pct*10)/10||0,ap=Math.abs(p),cls=ap<5?'ok':ap<10?'mid':'bad';
  const verdict=p<=-2?'La seconda metà è andata meglio della prima (rapporto salito): di solito vuol dire che hai spinto di più nel finale.':ap<5?'Sotto il 5%: buona tenuta aerobica, il cuore è rimasto “agganciato” allo sforzo.':ap<10?'Tra 5% e 10%: la FC è salita più dello sforzo nella seconda metà (fatica, caldo, poca idratazione o base aerobica da costruire).':'Oltre il 10%: forte deriva cardiaca, sforzo troppo lungo o troppo duro per la base aerobica di oggi (o caldo/disidratazione).';
  /* grafico: potenza (o velocità) e FC per minuto, ciascuna con la sua scala */
  const bs=x.bins,hw=bs.length>=60?2:bs.length>=30?1:0,sm=k=>bs.map((b,i)=>{let sv=0,c=0;for(let j=Math.max(0,i-hw);j<=Math.min(bs.length-1,i+hw);j++)if(bs[j][k]!=null){sv+=bs[j][k];c++;}return c?sv/c:null;});
  const so=sm('o'),sh=sm('h'),W=1000,H=200,T=x.tot;
  /* confronto: l'altra uscita (stesso tempo in movimento dall'inizio), solo se ha FC e lo stesso tipo di sforzo (potenza o velocità) */
  const CB=!zoomed?cmpB(D):null,y=CB?.dec&&CB.dec.pw===x.pw?CB.dec:null,CL=y?cmpLbl(D.id,CB.id):null;
  let bo=null,bh=null;if(y){const bb=y.bins,hb=bb.length>=60?2:bb.length>=30?1:0,smb=k=>bb.map((b,i)=>{let sv=0,c=0;for(let j=Math.max(0,i-hb);j<=Math.min(bb.length-1,i+hb);j++)if(bb[j][k]!=null){sv+=bb[j][k];c++;}return c?sv/c:null;});bo=smb('o');bh=smb('h');}
  S.D.dv={bs,so,sh,T,pw,off,u,y,bo,bh,lb:CL?.[1],la:CL?.[0]};
  const rng=a=>{const v=a.filter(z=>z!=null);let lo=Math.min(...v),hi=Math.max(...v);const pad=(hi-lo)*.12||5;return [Math.max(0,lo-pad),hi+pad];};
  const [ol,oh]=rng(y?[...so,...bo.filter((v,i)=>y.bins[i].t<=T)]:so),[hl,hh]=rng(y?[...sh,...bh.filter((v,i)=>y.bins[i].t<=T)]:sh),X=t=>(t/T*W).toFixed(1),Yo=v=>(H-(v-ol)/(oh-ol)*H).toFixed(1),Yh=v=>(H-(v-hl)/(hh-hl)*H).toFixed(1);
  const line=(a,Y,B0=bs)=>{let d='',seg=[];const fl=()=>{d+=smoothPath(smoothPts(seg,600));seg=[];};a.forEach((v,i)=>{if(v==null||B0[i].t>T){fl();return;}seg.push([+X(B0[i].t),+Y(v)]);});fl();return d;};
  const oc=pw?'#7b4fd6':'#2f7fd0',hc='#c8323c';
  const yo=niceTicks(ol,oh,3).filter(v=>v>=ol&&v<=oh),yh=niceTicks(hl,hh,3).filter(v=>v>=hl&&v<=hh);
  const st=[300,600,900,1200,1800,3600,5400,7200].find(s=>T/s<=7)||10800,tk=[];for(let v=0;v<=T;v+=st)tk.push(v);
  const hf=x.half,row=(l,a,b,f)=>`<tr><td>${l}</td><td>${f(a)}</td><td>${f(b)}</td></tr>`;
  return top+`<div class="ddhead"><div class="ddbig ${cls}"><span class="small">${pw?'Pw:HR':'Pa:HR'} · disaccoppiamento</span><b>${p>0?'+':''}${nf1.format(p)}%</b></div>
    <div class="ddef"><span class="small">Rapporto ${pw?'potenza':'velocità'}/FC (EF)</span><b>${fe(x.ef)}</b><small>${u} per battito, ${zoomed?'tutto il tratto':'tutta l’uscita'}</small></div></div>
  ${y?(()=>{const q=Math.round(y.pct*10)/10||0,d=Math.round((p-q)*10)/10,hy=y.half,r2=(l,a,b,f)=>`<tr><td>${l}</td><td>${f(a)}</td><td>${f(b)}</td></tr>`;
    return `<div class="tscroll"><table class="t"><tr><th>Confronto</th><th>${esc(CL[0])}</th><th>${esc(CL[1])}</th></tr>${r2('Disaccoppiamento',p,q,v=>(v>0?'+':'')+nf1.format(v)+'%')}${r2('Rapporto '+u+'/bpm (EF)',x.ef,y.ef,fe)}${r2(pw?'Potenza media':'Velocità media',(hf[0].o*hf[0].s+hf[1].o*hf[1].s)/((hf[0].s+hf[1].s)||1),(hy[0].o*hy[0].s+hy[1].o*hy[1].s)/((hy[0].s+hy[1].s)||1),v=>fo(v)+' '+u)}${r2('FC media',(hf[0].h*hf[0].s+hf[1].h*hf[1].s)/((hf[0].s+hf[1].s)||1),(hy[0].h*hy[0].s+hy[1].h*hy[1].s)/((hy[0].s+hy[1].s)||1),v=>nf0.format(v)+' bpm')}${r2('FC 2ª metà',hf[1].h,hy[1].h,v=>nf0.format(v)+' bpm')}</table></div><p class="small">Differenza di disaccoppiamento: <b>${d>0?'+':''}${nf1.format(d)} punti</b> (${d<0?esc(CL[0])+' ha tenuto meglio':d>0?esc(CL[1])+' ha tenuto meglio':'uguale'}).</p>`;})():''}
  ${CB&&!y&&!zoomed?`<p class="small">${esc(cmpLbl(D.id,CB.id)[1])}: disaccoppiamento non confrontabile (${CB.dec?'una usa la potenza e l’altra la velocità':'manca la FC o i dati'}).</p>`:''}
  <p class="small">${verdict}</p>
  <div class="tscroll"><table class="t"><tr><th></th><th>1ª metà</th><th>2ª metà</th></tr>
  ${row('Tempo in movimento',hf[0].s,hf[1].s,fmtClock)}${row(pw?'Potenza media':'Velocità media',hf[0].o,hf[1].o,v=>fo(v)+' '+u)}${row('FC media',hf[0].h,hf[1].h,v=>nf0.format(v)+' bpm')}${row('Rapporto '+u+'/bpm',hf[0].ef,hf[1].ef,fe)}</table></div>
  <div class="bar" style="margin:16px 0 6px"><span class="ylg"><i style="background:${oc}"></i>${pw?'Potenza':'Velocità'} (${u}, scala a sinistra)</span><span class="ylg"><i style="background:${hc}"></i>FC (bpm, scala a destra)</span>${y?`<span class="ylg">- - - ${esc(CL[1])}</span>`:''}</div>
  <div class="ddec ${S.D.selMode?'sel':''}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${yo.map(v=>`<line x1="0" x2="${W}" y1="${Yo(v)}" y2="${Yo(v)}" class="dgl"/>`).join('')}
    <rect x="${X(T/2)}" y="0" width="${(W/2).toFixed(1)}" height="${H}" class="ddh2"/><line x1="${X(T/2)}" x2="${X(T/2)}" y1="0" y2="${H}" class="davg"/>
    <line x1="0" x2="${X(T/2)}" y1="${Yo(hf[0].o)}" y2="${Yo(hf[0].o)}" stroke="${oc}" class="ddm"/><line x1="${X(T/2)}" x2="${W}" y1="${Yo(hf[1].o)}" y2="${Yo(hf[1].o)}" stroke="${oc}" class="ddm"/>
    <line x1="0" x2="${X(T/2)}" y1="${Yh(hf[0].h)}" y2="${Yh(hf[0].h)}" stroke="${hc}" class="ddm"/><line x1="${X(T/2)}" x2="${W}" y1="${Yh(hf[1].h)}" y2="${Yh(hf[1].h)}" stroke="${hc}" class="ddm"/>
    <path d="${line(so,Yo)}" stroke="${oc}" class="ddl"/><path d="${line(sh,Yh)}" stroke="${hc}" class="ddl"/>${y?`<path d="${line(bo,Yo,y.bins)}" stroke="${oc}" class="ddl" stroke-dasharray="5 4" stroke-opacity=".7"/><path d="${line(bh,Yh,y.bins)}" stroke="${hc}" class="ddl" stroke-dasharray="5 4" stroke-opacity=".7"/>`:''}</svg>
    ${yo.map(v=>`<span class="yl" style="top:${(Yo(v)/H*100).toFixed(1)}%;color:${oc}">${fo(v)}</span>`).join('')}
    ${yh.map(v=>`<span class="yr" style="top:${(Yh(v)/H*100).toFixed(1)}%;color:${hc}">${nf0.format(v)}</span>`).join('')}
    <span class="ddlab" style="left:1%">1ª metà</span><span class="ddlab" style="left:51%">2ª metà</span><i class="xh"></i><b class="xv"></b></div>
  <div class="dxax ddax">${tk.map(v=>`<span style="left:${(v/T*100).toFixed(2)}%">${fmtClock(v)}</span>`).join('')}</div>
  <p class="small" style="margin-top:22px">Tempo sull’asse: solo il tempo in movimento. Linee tratteggiate sottili: medie di ciascuna metà. Il valore ha senso soprattutto per uscite a ritmo costante (fondo lungo): ripetute, salite e discese lo falsano. Sotto il 5% su un’uscita lunga in Z2 = base aerobica solida.</p>`;
}
function viewActivity(){
  const id=actIdFromHash();
  const stUrl=id&&id!=='analisi'&&!/^[wku]_/.test(String(id))?'https://www.strava.com/activities/'+esc(id):'';
  const nav=(()=>{if(!id||id==='analisi'||!S.A.map)return '';const L=acts(),i=L.findIndex(x=>String(x[0])===String(id));if(i<0)return '';const p=L[i-1],n=L[i+1];
    return `<button class="btn ghost dtnav" data-act="actnav" data-id="${p?esc(p[0]):''}" ${p?'':'disabled'} title="${p?'Attività precedente: '+esc(p[6]||''):'Nessuna attività precedente'}" aria-label="Attività precedente">‹</button><button class="btn ghost dtnav" data-act="actnav" data-id="${n?esc(n[0]):''}" ${n?'':'disabled'} title="${n?'Attività successiva: '+esc(n[6]||''):'Nessuna attività successiva'}" aria-label="Attività successiva">›</button>`;})();
  let h=`<div class="bar tbar dtbar"><button class="btn ghost" data-act="dback">←<span class="dtw"> Indietro</span></button>${nav}<span style="flex:1"></span>${id&&id!=='analisi'&&S.D.cache.get(id)?.route?.length>1?'<button class="btn ghost" data-act="toanalisi" data-id="'+esc(id)+'">Analisi</button>':''}${stUrl?`<a class="btn ghost" href="${stUrl}" target="_blank" rel="noopener"><span class="dtw">Apri su </span>Strava ↗</a>`:''}<span class="tbwrap"><button class="btn ghost tbtog" type="button" aria-label="Altre azioni">⋯</button><div class="tbmore">${id&&S.D.cache.get(id)?.route?`<button class="btn ghost" data-act="gpxShare" data-id="${esc(id)}">⇪ Condividi GPX</button><button class="btn ghost" data-act="gpxDl" data-id="${esc(id)}">⤓ Scarica GPX</button>`:''}${window.__ck&&id?`<button class="btn ghost" data-act="ufup" data-id="${esc(id)}" title="Carica un file GPX, FIT o TCX per quest’uscita">⤒ Carica file</button>`:''}${(S.D.cache.get(id)?.curve||S.P.map?.get(id))?`<button class="btn ghost" data-act="deftp">📈 Stima FTP</button>`:''}${(()=>{const D=S.D.cache.get(id);return id&&D?.hasW&&window.__ck&&D.pm?.kind!=='favero'?`<button class="btn ghost" data-act="pmcedit" data-id="${esc(id)}">Correggi potenza (slope)</button>`:'';})()}${(()=>{const it=S.ready&&id?actItem(id):null;if(!it||!window.__ck)return '';const cyc=CYC.has(it[2]),pu=S.PU?.get(it[0])||[];return `<button class="btn ghost" data-act="actren" data-id="${esc(id)}">Rinomina</button>${cyc?`<button class="btn ghost" data-act="akind" data-id="${esc(id)}">🏷 Tipo di uscita</button>`:''}${cyc?`<button class="btn ghost" data-act="asport" data-id="${esc(id)}">Tipo di bici</button>`:''}${cyc?`<button class="btn ghost" data-act="setBike" data-id="${esc(id)}">Cambia bici</button>`:''}${cyc&&it[2]!=='VirtualRide'&&(rideBike(it)||rideBikeAny(it))?`<button class="btn ghost" data-act="punct" data-id="${esc(id)}">${pu.length?'Modifica foratura':'+ Foratura'}</button>`:''}`;})()}${id&&S.D.cache.get(id)?.hasW&&window.__ck&&S.ready&&actItem(id)?`<button class="btn ghost" data-act="apm" data-id="${esc(id)}">Misuratore di potenza</button>`:''}${(()=>{const it=S.ready&&id&&window.__ck?actItem(id):null;return it&&xclKind(it)?`<button class="btn ghost" data-act="excl" data-id="${esc(id)}">Escludi dati</button>`:'';})()}<button class="btn ghost" data-act="dzones">👤 FTP, zone e peso</button>${(String(id).startsWith('w_')&&S.D.cache.get(id)?.route?.length>1)||(String(id).startsWith('u_')&&S.D.cache.get(id)?._s)||String(id).startsWith('k_')?`<button class="btn ghost" data-act="stup" data-id="${esc(id)}">⇪ Carica su Strava</button>`:''}${id&&id!=='analisi'&&window.__ck?`<button class="btn ghost" data-act="actdel" data-id="${esc(id)}">🗑 Elimina</button>`:''}</div></span></div>`;
  if(S.D.upMsg&&S.D.upMsg.id===id) h+=`<div class="notice ${S.D.upMsg.bad?'bad':''}"><p>${esc(S.D.upMsg.t)}${S.D.upMsg.act?` <a href="https://www.strava.com/activities/${esc(S.D.upMsg.act)}" target="_blank" rel="noopener">Apri su Strava ↗</a>`:''}</p></div>`;
  if(!S.ready) return h+'<div class="skel">Caricamento…</div>';
  const it=actItem(id);
  if(it) h+=`<div class="panel dhead"><div class="small">${esc(itDate(it[1].slice(0,10)).replace(/\/(\d\d)(\d\d)$/,'/$2'))} · ${esc(it[1].slice(11,16))}${it[8]?' · '+esc(it[8]):''}</div>${S.RN.edit===id?`<h2 class="rnrow"><input id="actrename" class="sel" maxlength="80" value="${esc(rnName(id)||String(it[6]||'').replace(/^(⌚|📟|📄) /,''))}"> <button class="btn" data-act="actrenok" data-id="${esc(id)}">Salva</button> <button class="btn ghost" data-act="actrenx">Annulla</button>${rnName(id)?` <button class="linkbtn" data-act="actrenorig" data-id="${esc(id)}">Torna al nome originale</button>`:''}</h2>`:`<h2>${esc(it[6]||'Attività')}</h2>`}
    <div class="dkpi"><div><b>${fmtKm(it[3]/1000)}</b><span>km</span></div><div><b>${fmtClock(it[4])}</b><span data-s="mov.">in movimento</span></div>${S.D.cache.get(id)?.elapsed>0?`<div><b>${fmtClock(S.D.cache.get(id).elapsed)}</b><span data-s="totale">tempo totale</span></div>`:''}<div><b>${nf0.format(it[5])}</b><span>m D+</span></div>${it[7]!=null?`<div><b>${nf1.format(it[7]*3.6)}</b><span data-s="km/h">km/h media</span></div>`:''}</div>
    ${detailLine(it,1)}</div>${xclNote(it[0])}`;
  /* aperta prima che l'elenco del Karoo fosse pronto (presa da Strava): appena il Karoo la riconosce, la ricarico dal suo file (una volta sola) */
  {const D0=S.D.cache.get(id);if(D0?.kMiss&&!S.D.kRetry?.[id]&&window.__ck&&S.K?.doc&&!/^[wku]_/.test(String(id))&&karooIdx().byStrava.get(String(id))){(S.D.kRetry=S.D.kRetry||{})[id]=1;S.D.cache.delete(id);}}
  const D=S.D.cache.get(id);
  if(!D){
    if(S.D.err&&S.D.err.id===id) return h+`<div class="notice bad"><p>${isRate(S.D.err.e)?'Strava ha chiesto una pausa (rate limit): riprova tra qualche minuto.':errMsg(S.D.err.e)}</p><p><button class="btn" data-act="dretry">Riprova</button></p></div>`;
    if(S.D.loading!==id&&S.mcp&&!S.D.err) setTimeout(()=>loadDetail(id),0);
    return h+'<div class="skel">Carico i dati dell’uscita…</div>';
  }
  if(!D.n) return h+'<div class="panel"><p class="small">Strava non ha dati dettagliati (stream) per quest’attività.</p></div>';
  if(D.src==='karoo'){const sid=String(D.id),kid=window.__ck&&S.K?.doc&&typeof karooIdx==='function'?(sid.startsWith('k_')?sid.slice(2):karooIdx().byStrava.get(sid)):null;
    const dev=(kid&&S.K.doc.items?.[kid]?.[7])||'Karoo';
    h+=`<p class="small srcnote">📟 Dati secondo per secondo dal ${esc(dev)} (via ${kid?`<a href="https://intervals.icu/activities/${esc(kid)}" target="_blank" rel="noopener" title="Apri su intervals.icu">intervals.icu</a>`:'intervals.icu'})</p>`;}
  if(String(id).startsWith('w_')&&S.H.works.get(id)?.match) h+=watchCompare(id);
  if(D.src==='file'&&!String(id).startsWith('u_')) h+=`<p class="small srcnote">📄 Dati dal file caricato <b>${esc(D.file.file)}</b> · <button class="linkbtn" data-act="ufdel" data-id="${esc(D.file.id)}">torna ai dati originali</button></p>`;
  if(D.cfgKey!==JSON.stringify(athCfg(D.date))){S.D.cache.set(id,buildDetail(id,D._s,D.perf));}
  /* ogni uscita si apre con le statistiche accanto alla mappa (desktop) */
  if(S.D.mwFor!==D.id){S.D.mwFor=D.id;S.D.mwTab='stat';}
  attGo(D);h+=attBar(D);
  if(D.route){const tb=[];
    if(mwWide())tb.push(['stat','📊 Statistiche',()=>dStats(D)]);
    tb.push(['salite',`⛰ Salite${D.climbs?.length?' ('+D.climbs.length+')':''}`,()=>dsTab(D,SL)]);
    if(D.descents)tb.push(['discese',`⛷ Discese${dsList(D).length?' ('+dsList(D).length+')':''}`,()=>dsTab(D)]);
    {gpsSegs(D);const ns=(D.segs?.length||0)+dsList(D,MS).length;tb.push(['segmenti',`🏁 Segmenti${ns?' ('+ns+')':''}`,()=>msTab(D)]);}
    if(D.catSurf)tb.push(['fondo','🛣 Fondo',()=>catBars(D.catSurf,SURF,D,'surf')]);
    if(D.catWay)tb.push(['strade','🚦 Strade',()=>catBars(D.catWay,WAYT,D,'way')]);
    const kid=axsKid(D.id);if(kid){const X=S.AXS[kid];if(!X)setTimeout(()=>axsLoad(D.id),0);else if(X.x)axsApply(D);
      if(!X||X.wait||X.err||X.x.gears.length||Object.keys(X.x.dev).length)tb.push(['axs',`⚙️ AXS${!X||X.wait?' …':''}`,()=>axsTab(D)]);}
    tb.push(['grafici','📈 Grafici',()=>mwCharts(D)]);
    if(S.CMP[D.id])tb.push(['distacco','Distacco',()=>cmpGap(D)]);
    h+=mapWork(D,routeMap(D),tb);}
  if(!D.route){
    h+=`<div class="panel"><div class="bar" style="margin:0 0 6px"><h3 style="margin:0">Grafici</h3><span style="flex:1"></span>${D._a?`<button class="btn ghost ${S.D.selMode?'on':''}" data-act="dselm" title="Seleziona un tratto trascinando sui grafici">🔍 ${S.D.selMode?'Trascina sul grafico…':'Seleziona tratto'}</button>`:''}<div class="seg"><button class="${S.D.x!=='d'||!D.xd?'on':''}" data-act="dx" data-v="t">Tempo</button>${D.xd?`<button class="${S.D.x==='d'?'on':''}" data-act="dx" data-v="d">Distanza</button>`:''}</div></div>`;
    D.x=S.D.x==='d'&&D.xd?'d':'t';
    const V=dView(D);
    h+=dZoomBar(D,V);
    h+=`<div class="${S.D.selMode?'dselm':''}">`;
    for(const [k,l,u,c] of DCH) h+=dchart(V,k,l,u,c);
    h+=xAxis(V)+'</div>'+(V!==D?dZoomStats(D,V):'')+(S.CMP[D.id]?'<div style="margin-top:26px">'+cmpGap(D)+'</div>':'')+'</div>';
  }
  if(!S.WK[D.id]&&D.hasW)setTimeout(()=>wkLoad(D.id),0);
  akAuto(D);dsAuto(D);dsAuto(D,SL);dsAuto(D,MS);aerAuto(D);
  const tabs=[['stat','Statistiche'],...(hasRec(it)?[['rec','🏆 Record']]:[]),...(wkShow(D)?[['wk','🎯 Allenamento']]:[]),...(D.route?[]:[['salite',`Salite${D.climbs?.length?' ('+D.climbs.length+')':''}`]]),...(D.descents?[['discese',`Discese${dsList(D).length?' ('+dsList(D).length+')':''}`]]:[]),['lap','Lap'],['cmp','Confronta'],['zone','Tempo in ciascuna zona'],['curva','Curva potenza'],['dec','Cardio'],['sim','Uscite simili'],...(window.PMA?[['pma','Analisi potenza']]:[])];
  const TSH={stat:'Statistiche',discese:'Discese',rec:'🏆 Record',wk:'🎯 Allen.',lap:'Lap',cmp:'Confronta',zone:'Zone',curva:'Curva',dec:'Cardio',sim:'Simili',pma:'Potenza'};
  h+=`<div class="panel"><div class="dtabs dtabd">${tabs.map(([v,l])=>`<button class="${S.D.tab===v?'on':''}" data-act="dtab" data-v="${v}"><span class="tl">${l}</span><span class="ts">${TSH[v]||l}</span></button>`).join('')}</div>`;
  h+=S.D.tab==='rec'&&hasRec(it)?recTab(it):S.D.tab==='wk'&&wkShow(D)?wkTab(D):S.D.tab==='salite'&&!D.route?dClimbs(D):S.D.tab==='discese'&&D.descents?dsTab(D):S.D.tab==='lap'?dLaps(D):S.D.tab==='cmp'?cmpTab(D):S.D.tab==='zone'?dZones(D):S.D.tab==='curva'?dCurve(D,it):S.D.tab==='dec'?dCardio(D):S.D.tab==='sim'?simTab(D):S.D.tab==='pma'&&window.PMA?'<div class="pma-slot"></div>':cmpSummary(D)+dStats(D);
  return h+'</div>';
}
/* cursore condiviso sui grafici */
function dHover(e){
  const dd=e.target.closest('.ddec');if(dd){decHover(e,dd);return true;}
  const cr=e.target.closest('.crplot');if(cr){crHover(e,cr);return true;}
  const dc=e.target.closest('.dcurve');if(dc&&S.D.cvh){curveHover(e,dc);return true;}
  const gp=e.target.closest('.gapplot');if(gp){gapHover(e,gp);return true;}
  const cp=e.target.closest('.cpwrap');if(cp){climbHover(e,cp);return true;}
  const pl=e.target.closest('.dplot');if(!pl) return false;
  const D0=S.D.cache.get(actIdFromHash());if(!D0) return true;const D=dView(D0);
  const r=pl.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
  const xs=D.x==='d'?D.xd:D.xt,target=xs[0]+f*((xs[xs.length-1]-xs[0])||1);
  let a=0,b=xs.length-1;while(a<b){const m=(a+b)>>1;if(xs[m]<target)a=m+1;else b=m;}
  dShow(D,a,f);return true;
}
function dShow(D,a,f){
  const xs=D.x==='d'?D.xd:D.xt;
  const xl=D.x==='d'?nf2.format(xs[a])+' km':fmtClock(xs[a]);
  const CB=cmpOn(D),cv=(q,v)=>{if(!CB)return '';const b=CB.ser[q]?.[a];return ` | ${CB.lb} ${dFmt(q,b)}${b!=null&&v!=null?' ('+cmpSg(v-b,x=>dFmt(q,x))+')':''}`;};
  $main.querySelectorAll('.dplot').forEach(p=>{const k=p.dataset.dk,v=D.ser[k]?.[a];const xh=p.querySelector('.xh'),xv=p.querySelector('.xv');
    xh.style.left=(f*100)+'%';xh.style.display='block';xv.style.display='block';
    if(p.dataset.ov)xv.innerHTML=`<span>${xl}</span>`+p.dataset.ov.split(',').map(q=>{const c=DCH.find(z=>z[0]===q);return c?`<span><i style="background:${c[3]}"></i>${c[1]} <b>${dFmt(q,D.ser[q]?.[a])}${c[2]?' '+c[2]:''}</b>${cv(q,D.ser[q]?.[a])}</span>`:'';}).join('');
    else xv.textContent=`${xl} · ${dFmt(k,v)} ${p.dataset.unit}${cv(k,v)}`;
    xv.style.left=f>.75?'auto':`calc(${f*100}% + 6px)`;xv.style.right=f>.75?`calc(${(1-f)*100}% + 6px)`:'auto';});
  mapCursor(D,a);S.D.cur=a;S.D.curF=f;
}
/* cursore sul profilo di una salita: punto sulla mappa come gli altri grafici */
function climbHover(e,cp){
  const D0=S.D.cache.get(actIdFromHash());if(!D0||!D0.xd)return;const V=dView(D0),xs=V.xd;
  const r=cp.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),km=(+cp.dataset.c0+f*+cp.dataset.cl)/1000;
  let a=0,b=xs.length-1;while(a<b){const m=(a+b)>>1;if(xs[m]<km)a=m+1;else b=m;}
  $main.querySelectorAll('.cpwrap .xh,.cpwrap .xv').forEach(x=>x.style.display='none');
  const xh=cp.querySelector('.xh'),xv=cp.querySelector('.xv'),gr=V.ser.grd?.[a],al=V.ser.alt?.[a];
  xh.style.left=(f*100)+'%';xh.style.display='block';xv.style.display='block';
  xv.textContent=`km ${nf2.format(km)}${al!=null?' · '+nf0.format(al)+' m':''}${gr!=null?' · '+nf1.format(gr)+'%':''}`;
  xv.style.left=f>.6?'auto':`calc(${f*100}% + 6px)`;xv.style.right=f>.6?`calc(${(1-f)*100}% + 6px)`:'auto';
  const X=V.x==='d'?V.xd:V.xt;dShow(V,a,(X[a]-X[0])/((X[X.length-1]-X[0])||1));
}
/* cursore sul grafico del disaccoppiamento: valori del punto + stesso punto su mappa e grafici */
function decHover(e,dd){
  const v=S.D.dv;if(!v||!v.bs.length)return;const r=dd.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),tm=f*v.T;
  let k=Math.max(0,Math.min(v.bs.length-1,Math.floor(tm/v.T*v.bs.length)));
  const o=v.so[k],h=v.sh[k],xh=dd.querySelector('.xh'),xv=dd.querySelector('.xv');
  xh.style.left=(f*100)+'%';xh.style.display='block';xv.style.display='block';
  xv.innerHTML=`${fmtClock(v.bs[k].t)} · <span style="color:${v.pw?'#7b4fd6':'#2f7fd0'}">${o==null?'—':v.pw?nf0.format(o):nf1.format(o)} ${v.u}</span> · <span style="color:#c8323c">${h==null?'—':nf0.format(h)} bpm</span> · ${o!=null&&h?(v.pw?nf2.format(o/h):nf3.format(o/h))+' '+v.u+'/bpm':''}${(()=>{if(!v.y)return '';const tt=v.bs[k].t,yb=v.y.bins;let j=0;while(j+1<yb.length&&yb[j+1].t<=tt)j++;if(!yb.length||yb[j].t>tt+120)return '';const bo=v.bo[j],bh=v.bh[j];return ` | ${esc(v.lb)}: ${bo==null?'—':v.pw?nf0.format(bo):nf1.format(bo)} ${v.u} · ${bh==null?'—':nf0.format(bh)} bpm`;})()}`;
  xv.style.left=f>.6?'auto':`calc(${f*100}% + 6px)`;xv.style.right=f>.6?`calc(${(1-f)*100}% + 6px)`:'auto';
  let j=k;while(j>0&&v.bs[j].i==null)j--;const raw=v.bs[j].i==null?null:v.off+v.bs[j].i;
  const D0=S.D.cache.get(actIdFromHash());if(raw==null||!D0?.bi)return;const D=dView(D0);
  let a=0;while(a+1<D.bi.length&&D.bi[a+1]<=raw)a++;const xs=D.x==='d'?D.xd:D.xt;
  dShow(D,a,(xs[a]-xs[0])/((xs[xs.length-1]-xs[0])||1));
}
/* da una frazione del grafico del disaccoppiamento al campione corrispondente */
function decRaw(f,end){const v=S.D.dv;if(!v)return null;let k=Math.max(0,Math.min(v.bs.length-1,Math.floor(f*v.bs.length)));
  if(end){let j=k+1;while(j<v.bs.length&&v.bs[j].i==null)j++;if(j<v.bs.length)return v.off+v.bs[j].i-1;return null;}
  while(k<v.bs.length&&v.bs[k].i==null)k++;return k<v.bs.length?v.off+v.bs[k].i:null;}
/* ---------- zoom su un tratto dei grafici ---------- */
function dView(D){
  const z=S.D.zoom;if(!z||z.id!==D.id||!D._a||z.i1>=D.n||!/^(uscita|analisi)$/.test(route()))return D;
  const key=z.i0+'_'+z.i1+'_'+D.x;if(D._zk===key&&D._zv)return D._zv;
  const V=Object.assign(Object.create(D),dSeries(D,z.i0,z.i1)),st=selStats(D,z.i0,z.i1);
  V.st=st;V.maxSpd=st.maxSpd;V.avg={alt:st.alt?.avg,spd:st.avgSpd,hr:st.hr?.avg,cad:st.cad?.avg,w:st.pAvg,lrb:st.lrb?.avg,tmp:st.tmp?.avg};
  D._zk=key;D._zv=V;return V;
}
function selStats(D,i0,i1){
  const A=D._a,t=A.t,mov=A.mov,dt=i=>i<i1?Math.min(Math.max(t[i+1]-t[i],0),5):0;
  const o={i0,i1,dur:t[i1]-t[i0]};let mv=0;for(let i=i0;i<=i1;i++)if(!mov||mov[i])mv+=dt(i);o.moving=mv;
  o.dist=A.dist?A.dist[i1]-A.dist[i0]:null;
  o.avgSpd=o.dist!=null&&mv?o.dist/mv*3.6:null;
  if(A.vel){let mx=0;for(let i=i0;i<=i1;i++){const v=Number(A.vel[i]);if(v>mx)mx=v;}o.maxSpd=mx*3.6;}
  const stat=(a,nz)=>{if(!a)return null;let sw=0,sv=0,mn=Infinity,mx=-Infinity;for(let i=i0;i<=i1;i++){const v=a[i];if(v==null||(nz&&!(v>0)))continue;const d=dt(i)||1;sw+=d;sv+=v*d;if(v<mn)mn=v;if(v>mx)mx=v;}return sw?{avg:sv/sw,min:mn,max:mx}:null;};
  o.hr=stat(A.hr,true);o.cad=stat(A.cad,true);o.lrb=stat(A.lrb,true);o.tmp=stat(A.tmp,false);o.alt=stat(A.alt,false);
  if(A.alt){let up=0,dn=0;for(let i=i0+1;i<=i1;i++){const d=A.alt[i]-A.alt[i-1];if(d>0)up+=d;else dn-=d;}o.up=up;o.down=dn;o.dAlt=A.alt[i1]-A.alt[i0];
    if(o.dist>50)o.grade=o.dAlt/o.dist*100;if(mv>0&&o.dAlt>0)o.vam=o.dAlt/mv*3600;}
  if(D.hasW&&A.w){
    const T0=Math.round(t[i0]),N=Math.max(1,Math.round(t[i1])-T0+1),p=new Float64Array(N);
    for(let i=i0;i<=i1;i++){const ti=Math.round(t[i])-T0;if(ti<0||ti>=N)continue;const v=Number(A.w[i])||0;p[ti]=v;const g=i<i1?Math.round(t[i+1])-T0-ti:1;if(g>1&&g<=5)for(let k=1;k<g&&ti+k<N;k++)p[ti+k]=v;}
    let sum=0,mx=0;for(let i=0;i<N;i++){sum+=p[i];if(p[i]>mx)mx=p[i];}
    let sw=0,sv=0;for(let i=i0;i<=i1;i++){if(mov&&!mov[i])continue;const d=dt(i)||1;sv+=(Number(A.w[i])||0)*d;sw+=d;}
    o.pAvg=sw?sv/sw:sum/N;o.pMax=mx;o.kj=sum/1000;
    if(N>=30){let acc=0,s4=0,c=0;for(let i=0;i<N;i++){acc+=p[i];if(i>=30)acc-=p[i-30];if(i>=29){const r=acc/30;s4+=r**4;c++;}}o.np=Math.pow(s4/c,.25);}
  }
  const sl=a=>a?a.slice(i0,i1+1):null,tt=t.slice(i0,i1+1);
  o.dec=decoupling(tt,sl(A.hr),D.hasW?sl(A.w):null,sl(A.vel),sl(mov),i=>i+1<tt.length?Math.min(Math.max(tt[i+1]-tt[i],0),5):1);
  return o;
}
function dZoomBar(D,V){
  if(V===D)return S.D.selMode?`<p class="small dzhint">Trascina col dito (o col mouse) sui grafici per scegliere il tratto da ingrandire.</p>`:(D._a?`<p class="small dzhint">Suggerimento: trascina col mouse su un grafico (o usa 🔍 Seleziona tratto) per ingrandire e analizzare solo quel tratto.</p>`:'');
  const s=V.st,km=D._a.dist?` · km ${nf1.format(D._a.dist[s.i0]/1000)} → ${nf1.format(D._a.dist[s.i1]/1000)}`:'',tt=D._a.t;
  return `<div class="dzbar"><span>🔍 Tratto <b>${fmtClock(tt[s.i0]-tt[0])} → ${fmtClock(tt[s.i1]-tt[0])}</b>${km}</span><span style="flex:1"></span><button class="btn ghost" data-act="dzout">↺ Tutta l’uscita</button></div>`;
}
function dZoomStats(D,V){
  const s=V.st,wkg=weightAt(D.date),cfg=athCfg(D.date),IF=s.np&&cfg.ftp?s.np/cfg.ftp:null,TSS=IF?(s.moving*s.np*IF)/(cfg.ftp*3600)*100:null,dc=s.dec;
  const st=segTimes(D._a,s.i0,s.i1),tm=S.segPause?st.el:st.mv,spd=s.dist!=null&&tm?s.dist/tm*3.6:null,pw=(S.segPause?st.w:st.wm)??s.pAvg;
  return `<h3 class="dzt" style="margin-top:22px">Statistiche del tratto selezionato</h3><div class="anrow" style="margin-bottom:8px">${segPBtn()}</div><div class="dsgrid">
  ${statBox('Tratto',[['Distanza',s.dist!=null?nf2.format(s.dist/1000)+' km':null],['Tempo totale',fmtClock(st.el)],['Tempo in movimento',fmtClock(st.mv)],['Fermo',segPct(st.el-st.mv,st.el)],['Coasting',st.cs!=null?segPct(st.cs,st.el):null]])}
  ${statBox('Velocità',[[S.segPause?'Media (pause comprese)':'Media senza pause',spd!=null?nf1.format(spd)+' km/h':null],['Massima',s.maxSpd?nf1.format(s.maxSpd)+' km/h':null]])}
  ${s.pAvg!=null?statBox('Potenza',[[S.segPause?'Media (pause comprese)':'Media senza pause',nf0.format(pw)+' W'+(wkg?` · ${nf2.format(pw/wkg)} W/kg`:'')],['Massima',nf0.format(s.pMax)+' W'],['Normalized Power (NP)',s.np?nf0.format(s.np)+' W'+(wkg?` · ${nf2.format(s.np/wkg)} W/kg`:''):null],['Intensity Factor (IF)',IF?nf3.format(IF):null,1],['TSS del tratto',TSS?nf1.format(TSS):null,1],['Bilanciamento S/D',s.lrb?`${nf0.format(s.lrb.avg)}% S / ${nf0.format(100-s.lrb.avg)}% D`:null,1],['Lavoro',nf0.format(s.kj)+' kJ',1]]):''}
  ${statBox('Frequenza cardiaca',s.hr?[['Media',nf0.format(s.hr.avg)+' bpm'],['Minima',nf0.format(s.hr.min)+' bpm',1],['Massima',nf0.format(s.hr.max)+' bpm']]:[])}
  ${statBox('Quota',[['Salita',s.up!=null?nf0.format(s.up)+' m':null],['Discesa',s.down!=null?nf0.format(s.down)+' m':null],['Pendenza media',s.grade!=null?nf1.format(s.grade)+' %':null],['VAM (velocità di salita)',s.vam&&s.grade>2?nf0.format(s.vam)+' m/h':null,1],['Quota min / max',s.alt?nf0.format(s.alt.min)+' / '+nf0.format(s.alt.max)+' m':null,1]])}
  ${statBox('Cadenza pedalata',s.cad?[['Media',nf0.format(s.cad.avg)+' rpm'],['Massima',nf0.format(s.cad.max)+' rpm']]:[])}
  ${statBox('Temperatura',s.tmp?[['Media',nf1.format(s.tmp.avg)+' °C']]:[])}
  ${statBox('Disaccoppiamento',dc?[[dc.pw?'Pw:HR':'Pa:HR',(dc.pct>0?'+':'')+nf1.format(Math.round(dc.pct*10)/10||0)+' %'],['Rapporto '+(dc.pw?'W':'km/h')+'/bpm',dc.pw?nf2.format(dc.ef):nf3.format(dc.ef),1]]:[])}
  </div>`;
}
/* trascinare sui grafici: col mouse sempre, col dito solo con «Seleziona tratto» attivo */
let DSEL=null;
$main.addEventListener('pointerdown',e=>{const pl=e.target.closest('.dplot,.ddec');if(!pl||!/^(uscita|analisi)$/.test(route())||e.button>0)return;if(e.pointerType!=='mouse'&&!S.D.selMode)return;
  const D=S.D.cache.get(actIdFromHash());if(!D?._a)return;const r=pl.getBoundingClientRect();DSEL={dec:pl.classList.contains('ddec'),x0:e.clientX,r,f0:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),moved:false};if(e.pointerType!=='mouse')e.preventDefault();});
window.addEventListener('pointermove',e=>{if(!DSEL)return;const f=Math.max(0,Math.min(1,(e.clientX-DSEL.r.left)/DSEL.r.width));if(Math.abs(e.clientX-DSEL.x0)>5)DSEL.moved=true;if(!DSEL.moved)return;
  const a=Math.min(f,DSEL.f0),b=Math.max(f,DSEL.f0);$main.querySelectorAll(DSEL.dec?'.ddec':'.dplot').forEach(p=>{let x=p.querySelector('.xsel');if(!x){x=document.createElement('i');x.className='xsel';p.appendChild(x);}x.style.left=(a*100)+'%';x.style.width=((b-a)*100)+'%';});});
const dSelEnd=e=>{if(!DSEL)return;const d=DSEL;DSEL=null;if(d.moved)S.D.dragT=Date.now();$main.querySelectorAll('.xsel').forEach(x=>x.remove());if(!d.moved||e.type==='pointercancel')return;
  const f=Math.max(0,Math.min(1,(e.clientX-d.r.left)/d.r.width)),fa=Math.min(f,d.f0),fb=Math.max(f,d.f0);if(fb-fa<.01)return;
  const D=S.D.cache.get(actIdFromHash());if(!D?._a)return;
  if(d.dec){const last=S.D.zoom&&S.D.zoom.id===D.id?S.D.zoom.i1:D.n-1,i0=decRaw(fa),i1=decRaw(fb,true)??last;if(i0==null||i1-i0<5)return;S.D.zoom={id:D.id,i0,i1};S.D.selMode=false;S.D.cur=null;S.D.html='';render();return;}
  const V=dView(D),xs=V.x==='d'?V.xd:V.xt,x0=xs[0],span=(xs[xs.length-1]-x0)||1;
  const bin=v=>{let a=0,b=xs.length-1;while(a<b){const m=(a+b)>>1;if(xs[m]<v)a=m+1;else b=m;}return a;};
  const ba=bin(x0+fa*span),bb=bin(x0+fb*span),last=V===D?D.n-1:S.D.zoom.i1;
  const i0=V.bi[ba],i1=bb+1<V.bi.length?V.bi[bb+1]-1:last;if(i1-i0<5)return;
  S.D.zoom={id:D.id,i0,i1};S.D.selMode=false;S.D.cur=null;S.D.html='';render();};
window.addEventListener('pointerup',dSelEnd);window.addEventListener('pointercancel',dSelEnd);
function dLeave(){{const g2=document.getElementById('dmapcur2');if(g2)g2.style.display='none';}$main.querySelectorAll('.gapplot .xh,.gapplot .xv,.dcurve .xh,.dcurve .xv,.ddec .xh,.ddec .xv,.crplot .xh,.crplot .xv,.cpwrap .xh,.cpwrap .xv').forEach(x=>x.style.display='none');if(S.D.cur==null)return;S.D.cur=null;$main.querySelectorAll('.dplot .xh,.dplot .xv').forEach(x=>x.style.display='none');const g=document.getElementById('dmapcur');if(g)g.style.display='none';}
$main.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'&&e.target.closest('.dplot,.ddec,.crplot,.cpwrap,.dcurve,.gapplot'))dHover(e);});
document.addEventListener('selectstart',e=>{if(DSEL)e.preventDefault();});
$main.addEventListener('pointerdown',e=>{if(e.target.closest('.dplot,.ddec,.crplot,.cpwrap,.dcurve,.gapplot'))dHover(e);if(e.target.closest('.hline'))hHover(e);});
$main.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'&&e.target.closest('.hline'))hHover(e);});
function gpxOf(id){
  const D=S.D.cache.get(id),it=D?.isPlan?[id,'',S.AN.route?.sport||'Ride',0,0,0,D.anName||'Percorso']:actItem(id),s=D?._s,plan=!!D?.isPlan;
  if(!s||!Array.isArray(s.time)||!Array.isArray(s.location)) return null;
  const n=s.time.length,g=k=>Array.isArray(s[k])&&s[k].length===n?s[k]:null;
  const loc=s.location,alt=g('altitude'),hr=g('heart_rate'),cad=g('cadence'),w=g('watts'),tmp=g('temp');
  const t0=new Date((it?.[1]||'2000-01-01T00:00:00')).getTime();
  const xe=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const typ={Ride:'cycling',VirtualRide:'cycling',GravelRide:'cycling',MountainBikeRide:'cycling',EBikeRide:'cycling',EMountainBikeRide:'cycling',Run:'running',TrailRun:'running',Walk:'walking',Hike:'hiking'}[it?.[2]]||'';
  let o=`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="SegheMentali.cc" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1" xmlns:gpxpx="http://www.garmin.com/xmlschemas/PowerExtension/v1">\n<metadata><name>${xe(String(it?.[6]||'Attività').replace(/^[^\w(]+ /,''))}</name>${plan?'':`<time>${new Date(t0).toISOString()}</time>`}</metadata>\n<trk><name>${xe(it?.[6]||'Attività')}</name>${typ?`<type>${typ}</type>`:''}<trkseg>\n`;
  for(let i=0;i<n;i++){
    const l=loc[i];if(!Array.isArray(l)||l.length!==2||!isFinite(l[0])||(!l[0]&&!l[1])) continue;
    let ext='';
    if(hr&&hr[i]>0) ext+=`<gpxtpx:hr>${Math.round(hr[i])}</gpxtpx:hr>`;
    if(cad&&cad[i]!=null) ext+=`<gpxtpx:cad>${Math.round(cad[i])}</gpxtpx:cad>`;
    if(tmp&&tmp[i]!=null) ext+=`<gpxtpx:atemp>${tmp[i]}</gpxtpx:atemp>`;
    o+=`<trkpt lat="${(+l[0]).toFixed(7)}" lon="${(+l[1]).toFixed(7)}">${alt&&alt[i]!=null?`<ele>${(+alt[i]).toFixed(1)}</ele>`:''}${plan?'':`<time>${new Date(t0+s.time[i]*1000).toISOString()}</time>`}${ext||(w&&w[i]!=null)?`<extensions>${w&&w[i]!=null?`<power>${Math.round(w[i])}</power>`:''}${ext?`<gpxtpx:TrackPointExtension>${ext}</gpxtpx:TrackPointExtension>`:''}</extensions>`:''}</trkpt>\n`;
  }
  o+='</trkseg></trk>\n</gpx>\n';
  const name=((plan?'percorso':(it?.[1]||'').slice(0,10))+'_'+(it?.[6]||'attivita')).replace(/[^\w\-]+/g,'_').replace(/_+/g,'_').slice(0,80)+'.gpx';
  return {name,data:o};
}
/* uscita senza GPS (rullo) → TCX per Strava: orario, distanza, cuore, cadenza e watt di ogni secondo */
function tcxOf(id){
  const D=S.D.cache.get(id),it=actItem(id)||fileItem(id),s=D?._s;
  if(!s||!Array.isArray(s.time)||!s.time.length) return null;
  const n=s.time.length,g=k=>Array.isArray(s[k])&&s[k].length===n?s[k]:null,hr=g('heart_rate'),cad=g('cadence'),w=g('watts'),dist=g('distance');
  if(!(w&&w.some(v=>v>0))&&!(hr&&hr.some(v=>v>0))) return null;
  const t0=new Date(it?.[1]||'2000-01-01T00:00:00').getTime(),iso=t=>new Date(t).toISOString();
  const tot=Math.max(1,Math.round(s.time[n-1]-s.time[0])),dm=dist?(+dist[n-1]||0):0;
  let o=`<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2">\n<Activities><Activity Sport="Biking"><Id>${iso(t0)}</Id><Lap StartTime="${iso(t0)}"><TotalTimeSeconds>${tot}</TotalTimeSeconds><DistanceMeters>${dm.toFixed(1)}</DistanceMeters><Calories>0</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>\n`;
  for(let i=0;i<n;i++){
    o+=`<Trackpoint><Time>${iso(t0+s.time[i]*1000)}</Time>${dist&&dist[i]!=null?`<DistanceMeters>${(+dist[i]).toFixed(1)}</DistanceMeters>`:''}${hr&&hr[i]>0?`<HeartRateBpm><Value>${Math.round(hr[i])}</Value></HeartRateBpm>`:''}${cad&&cad[i]!=null?`<Cadence>${Math.max(0,Math.min(254,Math.round(cad[i])))}</Cadence>`:''}${w&&w[i]!=null?`<Extensions><ns3:TPX><ns3:Watts>${Math.round(w[i])}</ns3:Watts></ns3:TPX></Extensions>`:''}</Trackpoint>\n`;
  }
  return o+'</Track></Lap></Activity></Activities></TrainingCenterDatabase>\n';
}
/* carica su Strava un'uscita dell'Apple Watch (solo a richiesta) */
/* FIT dal GPX (per Strava: col FIT tiene la quota del file; col GPX la ricalcola dalla mappa) */
function fitOfGpx(txt,virt){
  const doc=new DOMParser().parseFromString(txt,'application/xml'),ch=(el,n)=>{for(const c of el.getElementsByTagName('*'))if(c.localName===n)return c;return null;},vv=(el,n)=>{const c=ch(el,n);if(!c)return null;const x=Number(c.textContent);return isFinite(x)?x:null;};
  const P=[];for(const p of doc.getElementsByTagNameNS('*','trkpt')){const tm=ch(p,'time');const t=tm?Date.parse(tm.textContent):NaN;if(!isFinite(t))continue;P.push({t,la:+p.getAttribute('lat'),lo:+p.getAttribute('lon'),el:vv(p,'ele'),hr:vv(p,'hr'),cad:vv(p,'cad'),w:vv(p,'power')});}
  P.sort((a,b)=>a.t-b.t);if(P.length<2)return null;
  let d=0,asc=0;P.forEach((p,i)=>{if(i){const q=P[i-1];if(isFinite(p.la)&&isFinite(q.la))d+=hav(q.la,q.lo,p.la,p.lo);if(p.el!=null&&q.el!=null&&p.el>q.el)asc+=p.el-q.el;p.sp=(d-q.d)/Math.max(1,(p.t-q.t)/1000);}else p.sp=0;p.d=d;});
  const ft=t=>Math.round(t/1000)-631065600,semi=x=>isFinite(x)?Math.round(x*2147483648/180):null;
  const TY={u8:[2,1,255],u16:[132,2,65535],u32:[134,4,4294967295],s32:[133,4,2147483647],z32:[140,4,0],en:[0,1,255]};
  const out=[],defs={};let ln=0;
  const msg=(gm,F)=>{const key=gm+':'+F.map(f=>f[0]+f[1]).join(',');let lt=defs[key];
    if(lt==null){lt=ln++%16;for(const k in defs)if(defs[k]===lt)delete defs[k];defs[key]=lt;out.push(0x40|lt,0,0,gm&255,gm>>8,F.length);F.forEach(f=>out.push(f[0],TY[f[1]][1],TY[f[1]][0]));}
    out.push(lt);for(const [,ty,v0] of F){const [,sz,inv]=TY[ty];let v=v0==null||!isFinite(v0)?inv:Math.round(v0);if(ty==='s32'&&v<0)v+=4294967296;v=Math.max(0,Math.min(v,2**(8*sz)-1));for(let k=0;k<sz;k++)out.push(Math.floor(v/2**(8*k))&255);}};
  const t0=P[0].t,t1=P[P.length-1].t,el=t1-t0,sub=virt?58:0;
  msg(0,[[0,'en',4],[1,'u16',255],[2,'u16',0],[3,'z32',1],[4,'u32',ft(t0)]]);
  msg(21,[[253,'u32',ft(t0)],[0,'en',0],[1,'en',0]]);
  for(const p of P)msg(20,[[253,'u32',ft(p.t)],[0,'s32',semi(p.la)],[1,'s32',semi(p.lo)],[2,'u16',p.el==null?null:(p.el+500)*5],[3,'u8',p.hr],[4,'u8',p.cad],[5,'u32',p.d*100],[6,'u16',p.sp*1000],[7,'u16',p.w]]);
  msg(21,[[253,'u32',ft(t1)],[0,'en',0],[1,'en',4]]);
  const A=k=>P.map(p=>p[k]).filter(v=>v!=null&&v>=0),av=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null,mx=a=>a.length?Math.max(...a):null,hr=A('hr').filter(v=>v>0),w=A('w'),cd=A('cad').filter(v=>v>0);
  const co=[[2,'u32',ft(t0)],[7,'u32',el],[8,'u32',el],[9,'u32',d*100]];
  msg(19,[[253,'u32',ft(t1)],[254,'u16',0],[0,'en',9],[1,'en',1],...co,[21,'u16',asc],[15,'u8',av(hr)],[16,'u8',mx(hr)],[19,'u16',av(w)],[20,'u16',mx(w)],[17,'u8',av(cd)],[25,'en',2],[39,'en',sub]]);
  msg(18,[[253,'u32',ft(t1)],[254,'u16',0],[0,'en',8],[1,'en',1],...co,[5,'en',2],[6,'en',sub],[22,'u16',asc],[16,'u8',av(hr)],[17,'u8',mx(hr)],[20,'u16',av(w)],[21,'u16',mx(w)],[18,'u8',av(cd)],[25,'u16',0],[26,'u16',1]]);
  msg(34,[[253,'u32',ft(t1)],[0,'u32',el],[1,'u16',1],[2,'en',0],[3,'en',26],[4,'en',1]]);
  const CT=[0,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];
  const crc=(a,c=0)=>{for(const x of a){let t=CT[c&15];c=(c>>4)&4095;c=c^t^CT[x&15];t=CT[c&15];c=(c>>4)&4095;c=c^t^CT[(x>>4)&15];}return c;};
  const n=out.length,hd=[14,0x20,0x54,0x08,n&255,(n>>8)&255,(n>>16)&255,(n>>>24)&255,46,70,73,84];const hc=crc(hd);hd.push(hc&255,hc>>8);
  const all=hd.concat(out),fc=crc(all);all.push(fc&255,fc>>8);
  let s='';for(let i=0;i<all.length;i+=8192)s+=String.fromCharCode.apply(null,all.slice(i,i+8192));return btoa(s);
}
/* uscita da intervals.icu senza attività Strava collegata: invio a Strava il suo file FIT originale */
async function stUploadIv(id){
  if(S.D.up)return;
  const kid=String(id).slice(2),it=actItem(id),say=(t,bad,act)=>{S.D.upMsg={id,t,bad:!!bad,act:act||null};render();};
  say('Controllo il collegamento con Strava…');
  const st=await fetch('/api/status',{credentials:'same-origin'}).then(r=>r.json()).catch(()=>({}));
  if(!String(st.scope||'').includes('activity:write')){say('Strava non ha ancora dato il permesso di caricare attività: premi «Carica su Strava» su un allenamento per autorizzarlo.',true);return;}
  const done=(await S.db.doc('health/kupl').get()).data()?.ids||{};
  if(!confirm(done[kid]?'⚠️ Quest’uscita risulta già caricata su Strava.\n\nCaricarla di nuovo crea un doppione. Caricarla lo stesso?':'Caricare quest’uscita su Strava (file originale)?')){S.D.upMsg=null;render();return;}
  S.D.up=true;
  try{
    say('Scarico il file originale da intervals.icu…');
    const u=new Uint8Array(await ivFile(kid));let bin='';for(let i=0;i<u.length;i+=0x8000)bin+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));
    say('Invio il file a Strava…');
    const r=await fetch('/api/strava/upload',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({fit:btoa(bin),name:String(it?.[6]||'').replace(/^📟\s*/,''),external_id:'contakm-'+id+'-'+Date.now().toString(36)})});
    let j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error((j.message||j.error||('Strava ha risposto '+r.status))+(j.errors?' ('+JSON.stringify(j.errors).slice(0,200)+')':''));
    if(!j.id)throw new Error('Strava non ha accettato il file: '+JSON.stringify(j).slice(0,200));
    say('File ricevuto da Strava, lo sta elaborando…');
    for(let k=0;k<45&&!j.activity_id&&!j.error;k++){await sleep(2000);const q=await fetch('/api/strava/upload?id='+j.id,{credentials:'same-origin'});const jj=await q.json().catch(()=>({}));if(!q.ok)throw new Error(jj.message||'errore '+q.status);j={...j,...jj};}
    if(j.error)throw new Error(/duplicate/i.test(j.error)?'Strava dice che è un doppione di un’attività che hai già ('+j.error+')':j.error);
    if(!j.activity_id){say('Strava sta ancora elaborando il file (stato: '+(j.status||'—')+'). Tra qualche minuto controlla su Strava.');return;}
    await S.db.doc('health/kupl').set({ids:{...done,[kid]:j.activity_id}});
    say('✓ Caricata su Strava.',false,j.activity_id);
  }catch(e){say('Caricamento non riuscito: '+(e.message||'errore'),true);}
  finally{S.D.up=false;render();}
}
async function stUpload(id){
  if(String(id).startsWith('k_'))return stUploadIv(id);
  const isF=String(id).startsWith('u_'),fl=isF?S.U.files.get(id):null;/* u_ = uscita caricata da file (anche senza GPS, es. rullo) */
  const w=isF?(fl?{name:fl.title||String(fl.file||'').replace(/\.(gpx|fit|tcx)(\.gz)?$/i,''),upl:fl.upl}:null):S.H.works.get(id);if(!w)return;
  if(S.D.up)return;
  const say=(t,bad,act)=>{S.D.upMsg={id,t,bad:!!bad,act:act||null};render();};
  say('Controllo il collegamento con Strava…');
  const st=await fetch('/api/status',{credentials:'same-origin'}).then(r=>r.json()).catch(()=>({}));
  if(!String(st.scope||'').includes('activity:write')){
    say('Strava non ha ancora dato il permesso di caricare attività (permessi attuali: '+(st.scope||'nessuno')+').',true);
    if(confirm('Per caricare su Strava serve un nuovo permesso («Carica attività»).\n\nTi porto su Strava: se chiede di accedere, accedi; poi lascia TUTTE le caselle spuntate e premi Autorizza. Tornerai su quest’uscita: premi di nuovo «Carica su Strava».')){try{localStorage.setItem('ck_upafter',id);}catch(e){}location.href='/auth/start?force=1';}
    return;}
  const m=w.match&&S.A.map?.get(w.match);
  let warn='Caricare quest’uscita su Strava?';
  if(m) warn='⚠️ Su Strava sembra esserci già quest’uscita («'+String(m[6]||'').slice(0,40)+'» del '+itDate(m[1].slice(0,10))+').\n\nSe la carichi, su Strava avrai un doppione. Caricarla lo stesso?';
  else warn+=isF?'':'\n\nAttenzione: se su Strava è attiva l’importazione automatica da Apple Salute, potresti trovarla due volte.';
  if(w.upl) warn='⚠️ Quest’uscita risulta già caricata su Strava.\n\nCaricarla di nuovo crea un doppione. Caricarla lo stesso?';
  if(!confirm(warn)){S.D.upMsg=null;render();return;}
  let gpx=null;try{gpx=gpxOf(id)?.data||null;}catch(e){say('Non riesco a preparare il file: '+(e.message||e),true);return;}
  let tcx=null;
  if(!gpx||!/<trkpt/.test(gpx)){/* niente GPS (rullo): invio un TCX con watt, cuore, cadenza e distanza */
    try{tcx=tcxOf(id);}catch(e){tcx=null;}
    if(!tcx){say('Quest’uscita non ha né una traccia GPS né dati di potenza o cuore da caricare.',true);return;}
    gpx=null;}
  let fit=null;if(gpx){try{fit=fitOfGpx(gpx,actItem(id)?.[2]==='VirtualRide');}catch(e){fit=null;}}if(fit)gpx=null;
  S.D.up=true;say('Invio il file a Strava…');
  try{
    const r=await fetch('/api/strava/upload',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({gpx,tcx,fit,trainer:!!tcx,name:String(w.name||'').replace(/^⌚\s*/,''),external_id:'contakm-'+id+'-'+Date.now().toString(36)})});
    let j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error((j.message||j.error||('Strava ha risposto '+r.status))+(j.errors?' ('+JSON.stringify(j.errors).slice(0,200)+')':''));
    if(!j.id)throw new Error('Strava non ha accettato il file: '+JSON.stringify(j).slice(0,200));
    say('File ricevuto da Strava, lo sta elaborando…');
    for(let k=0;k<45&&!j.activity_id&&!j.error;k++){await sleep(2000);const q=await fetch('/api/strava/upload?id='+j.id,{credentials:'same-origin'});const jj=await q.json().catch(()=>({}));if(!q.ok)throw new Error(jj.message||'errore '+q.status);j={...j,...jj};}
    if(j.error)throw new Error(/duplicate/i.test(j.error)?'Strava dice che è un doppione di un’attività che hai già ('+j.error+')':j.error);
    if(!j.activity_id){say('Strava sta ancora elaborando il file (stato: '+(j.status||'—')+'). Tra qualche minuto controlla su Strava.');return;}
    if(isF){await S.db.doc('ufile/'+id).set({...fl,upl:j.activity_id});S.U.files.set(id,{...fl,upl:j.activity_id});}
    else{await S.db.doc('hwork/'+id).set({...w,upl:j.activity_id});S.H.works.set(id,{...w,upl:j.activity_id});}
    say('✓ Caricata su Strava.',false,j.activity_id);
  }catch(e){say('Caricamento non riuscito: '+(e.message||'errore'),true);}
  finally{S.D.up=false;render();}
}
async function gpxAction(id,share){
  const g=gpxOf(id);
  if(!g){flash('Quest’attività non ha la traccia GPS.');return;}
  if(share){
    try{
      const f=new File([g.data],g.name,{type:'application/gpx+xml'});
      if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:g.name});return;}
    }catch(e){if(e&&e.name==='AbortError')return;}
    flash('Da qui non posso aprire la condivisione: scarico il file, poi lo condividi tu.');
  }
  try{
    if(S.dl){const r=await S.dl.save({filename:g.name,data:g.data});if(r?.status==='saved')flash('GPX salvato.');return;}
    const u=URL.createObjectURL(new Blob([g.data],{type:'application/gpx+xml'})),a=document.createElement('a');a.href=u;a.download=g.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
  }catch(e){if(e?.code==='declined')return;flash('Download non riuscito ('+(e?.code||'errore')+').');}
}
function openAthModal(){const c=athCfg();openModal({kind:'ath',ftp:c.ftp,hrz:c.hrz,hrSet:c.hrSet,ftpFrom:c.ftpFrom});}

/* ===== Confronta: questa attività con un'altra, o con il piano dell'Analisi ===== */
S.CMP={};
/* etichette del confronto: la data di ciascuna uscita (con l'ora se è lo stesso giorno), "Piano" per l'Analisi */
function cmpLbl(aid,bid){const f=id=>{if(id==='analisi')return ['Piano',''];if(id.startsWith('g_')){const G=S.D.cache.get(id);return [G?.gpxStart?itDate(G.gpxStart.slice(0,10)):'GPX',G?.gpxStart?.slice(11,16)||''];}const it=actItem(id);return it?[itDate(it[1].slice(0,10)),it[1].slice(11,16)]:['Altra',''];};
  const a=f(String(aid)),b=f(String(bid));return a[0]===b[0]&&a[1]!==b[1]?[a[0]+' '+a[1],b[0]+' '+b[1]]:[a[0],b[0]];}
const cmpName=id=>String(id).startsWith('g_')?'GPX: '+(S.D.cache.get(id)?.gpxName||'file'):id==='analisi'?'Piano: '+(S.D.cache.get('analisi')?.anName||'Percorso'):(actItem(id)?.[6]||'Altra attività');
/* l'altra attività del confronto, se è già pronta (altrimenti la carica) */
function cmpB(D){const bid=S.CMP[D?.id];if(!bid)return null;if(bid==='analisi'&&!S.D.cache.get('analisi')&&!S.AN.loaded){anLoadLast();setTimeout(anRestore,0);}
  const B=S.D.cache.get(bid);if(!B?._a){if(!B&&bid!=='analisi'&&!String(bid).startsWith('g_')&&S.D.loading!==bid&&S.D.err?.id!==bid)setTimeout(()=>loadDetail(bid),0);return null;}return B;}
/* serie dell'altra attività negli stessi punti dei grafici (stesso km o stesso tempo dalla partenza) */
function cmpSer(V,B){const key=V.x+'|'+V.bi[0]+'|'+V.bi.length+'|'+B.id+'|'+B.n;if(V._cmpK===key)return V._cmpS;
  const A=V._a,BA=B._a,byD=V.x==='d';let out=null;
  if(A&&BA&&(!byD||(A.dist&&BA.dist))){const bx=byD?BA.dist:BA.t,b0=byD?0:BA.t[0],N=bx.length;
    const idx=x=>{const tx=x+b0;if(tx>bx[N-1])return -1;let lo=0,hi=N-1;while(lo<hi){const m=(lo+hi)>>1;if(bx[m]<tx)lo=m+1;else hi=m;}return lo;};
    const J=V.bi.map(i=>idx(byD?A.dist[i]:A.t[i]-A.t[0]));
    const src={alt:BA.alt,grd:BA.grd,spd:BA.vel,hr:BA.hr,cad:BA.cad,w:BA.w,lrb:BA.lrb,tmp:BA.tmp,gear:BA.gear},mul={spd:3.6};out={};
    for(const k of Object.keys(src)){const a=src[k];if(!a){out[k]=null;continue;}
      out[k]=J.map((j0,n)=>{if(j0<0)return null;let j1=n+1<J.length?J[n+1]:j0+1;if(j1<0)j1=N;if(j1<=j0)j1=j0+1;let sv=0,c=0;
        for(let i=j0;i<j1&&i<N;i++){const v=a[i];if(v==null||Number.isNaN(Number(v)))continue;if((k==='hr'||k==='cad'||k==='lrb')&&!(v>0))continue;sv+=Number(v);c++;}return c?sv/c*(mul[k]||1):null;});}}
  V._cmpK=key;V._cmpS=out;return out;}
function cmpOn(V){if(route()!=='uscita'||!V?.bi)return null;const B=cmpB(V);if(!B)return null;const ser=cmpSer(V,B);if(!ser)return null;const [la,lb]=cmpLbl(V.id,B.id);return {ser,B,name:cmpName(B.id),la,lb};}
const cmpAvg=a=>{const v=(a||[]).filter(x=>x!=null);return v.length?v.reduce((p,q)=>p+q,0)/v.length:null;};
const cmpSg=(v,f)=>v==null||isNaN(v)?'—':(v>0?'+':v<0?'−':'')+f(Math.abs(v));
/* tabella affiancata (Statistiche e Confronta) */
function cmpSummary(D){const B=cmpB(D);if(!B)return '';
  const row=(l,a,b,f)=>`<tr><td>${l}</td><td>${a==null?'—':f(a)}</td><td>${b==null?'—':f(b)}</td><td>${a==null||b==null?'—':cmpSg(a-b,f)}</td></tr>`,n0=v=>nf0.format(v),n1=v=>nf1.format(v);
  return `<div class="tscroll" style="margin-bottom:12px"><table class="t"><tr><th>Confronto</th>${cmpLbl(D.id,B.id).map(x=>`<th>${esc(x)}</th>`).join('')}<th>Differenza</th></tr>
    ${row('Distanza (km)',D.dist/1000,B.dist/1000,n1)}${row('Tempo totale',D.elapsed,B.elapsed,fmtClock)}${row('In movimento',D.moving,B.moving,fmtClock)}${row('Media (km/h)',D.avgSpd,B.avgSpd,n1)}${row('Dislivello + (m)',D.gain,B.gain,n0)}
    ${D.hasW||B.hasW?row('Potenza media (W)',D.hasW?D.pAvg:null,B.hasW?B.pAvg:null,n0)+row('NP (W)',D.hasW?D.np:null,B.hasW?B.np:null,n0):''}${D.hasHR||B.hasHR?row('FC media (bpm)',D.hr?.avg,B.hr?.avg,n0):''}${D.cad||B.cad?row('Cadenza media',D.cad?.avg,B.cad?.avg,n0):''}${D.kj||B.kj?row('Lavoro (kJ)',D.kj,B.kj,n0):''}</table></div>`;}
/* tempi alla stessa distanza */
function cmpTimes(D,B){const num=a=>Array.isArray(a)?a.map(Number):null;
  const ta=num(D._s.time),da=num(D._s.distance),tb=num(B._s?.time),db=num(B._s?.distance);if(!da||!db||!ta||!tb)return null;
  const at=(v,d,x)=>{let lo=0,hi=d.length-1;if(x<=d[0])return v[0];if(x>d[hi])return null;while(hi-lo>1){const m=(lo+hi)>>1;if(d[m]<x)lo=m;else hi=m;}const f=d[hi]>d[lo]?(x-d[lo])/(d[hi]-d[lo]):0;return v[lo]+f*(v[hi]-v[lo]);};
  return {da,db,at,tA:x=>{const v=at(ta,da,x);return v==null?null:v-ta[0];},tB:x=>{const v=at(tb,db,x);return v==null?null:v-tb[0];},Max:Math.min(da[da.length-1],db[db.length-1])};}
/* distacco lungo il percorso (pannello accanto ai Grafici) */
function cmpGap(D){const B=cmpB(D);if(!B)return S.CMP[D.id]?'<div class="skel">Carico l’altra attività…</div>':'';
  const T=cmpTimes(D,B);if(!T)return '<p class="small">Una delle due non ha la distanza secondo per secondo: non posso calcolare il distacco.</p>';
  const {Max,tA,tB,at,da}=T;if(!(Max>500))return '';
  const st=Math.max(25,Max/500),G=[];for(let x=0;x<=Max;x+=st){const a=tA(x),b=tB(x);if(a!=null&&b!=null)G.push([x,a-b]);}if(G.length<2)return '';
  const al=Array.isArray(D._s.altitude)?D._s.altitude.map(Number):null,AL=al?G.map(([x])=>at(al,da,x)):null;
  const W=1000,H=200,gm=Math.max(30,...G.map(g=>Math.abs(g[1])));
  const X=x=>(x/Max*W).toFixed(1),Y=v=>(H/2-(v/gm)*(H/2*.92)).toFixed(1);
  let alp='';if(AL&&AL.some(v=>v!=null)){const v=AL.filter(z=>z!=null),mn=Math.min(...v),mx=Math.max(...v),ya=z=>(H-((z-mn)/((mx-mn)||1))*H*.9).toFixed(1);alp=`<path d="M0,${H} ${G.map((g,i)=>AL[i]==null?'':`L${X(g[0])},${ya(AL[i])}`).join(' ')} L${X(G[G.length-1][0])},${H}Z" fill="currentColor" opacity=".08"/>`;}
  const ln=G.map((g,i)=>(i?'L':'M')+X(g[0])+','+Y(g[1])).join(' ');
  const kst=Max>100e3?20e3:Max>40e3?10e3:Max>15e3?5e3:1e3,tk=[];for(let k=0;k<=Max;k+=kst)tk.push(k);
  {const [la,lb]=cmpLbl(D.id,B.id);S.D.gapc={id:D.id,T,Max,la,lb};}
  const last=G[G.length-1];
  return `<h4 style="margin:6px 0 4px">Distacco: ${esc(cmpLbl(D.id,B.id)[0])} rispetto a ${esc(cmpLbl(D.id,B.id)[1])}</h4><p class="small" style="margin:0 0 10px">Sopra la linea = ${esc(cmpLbl(D.id,B.id)[0])} è in ritardo, sotto = è in vantaggio. Al km ${fmtKm(last[0]/1000)}: ${Math.abs(last[1])<1?'pari':`${last[1]>0?'in ritardo':'in vantaggio'} di <b>${fmtClock(Math.abs(last[1]))}</b>`}.</p>
  <div class="gapplot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${alp}<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" class="dgl"/>
  <path d="${ln}" fill="none" stroke="#e8590c" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg>
  <span class="yl" style="top:${(Y(gm)/H*100).toFixed(1)}%;color:#d33">+${fmtClock(gm)}</span><span class="yl" style="top:50%">0</span><span class="yl" style="top:${(Y(-gm)/H*100).toFixed(1)}%;color:#2a9d4b">−${fmtClock(gm)}</span>
  <i class="xh"></i><b class="xv"></b></div>
  <div class="dxax" style="margin-left:50px">${tk.map(k=>`<span style="left:${(k/Max*100).toFixed(2)}%">${nf1.format(k/1000)} km</span>`).join('')}</div>
  <p class="small" style="margin-top:22px">Passa col mouse o col dito per vedere i tempi; tocca per fissare il punto (anche sulla mappa), trascinalo per spostarlo, doppio tocco o Reset punto per toglierlo.</p>`;}
/* distacco: cursore, punto fisso */
function gapSi(el,cx){const D=S.D.cache.get(actIdFromHash()),g=S.D.gapc;if(!D?._a?.dist||!g||g.id!==D.id)return null;const r=el.getBoundingClientRect(),x=Math.max(0,Math.min(1,(cx-r.left)/r.width))*g.Max,d=D._a.dist;
  let lo=0,hi=d.length-1;while(lo<hi){const m=(lo+hi)>>1;if(d[m]<x)lo=m+1;else hi=m;}return lo;}
function gapHover(e,el){const g=S.D.gapc,D=S.D.cache.get(actIdFromHash());if(!g||!D||g.id!==D.id)return;
  const r=el.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),x=f*g.Max,a=g.T.tA(x),b=g.T.tB(x);
  const xh=el.querySelector('.xh'),xv=el.querySelector('.xv');xh.style.left=(f*100)+'%';xh.style.display='block';xv.style.display='block';
  xv.textContent=`${nf2.format(x/1000)} km · ${esc(g.la)} ${fmtClock(a)} · ${esc(g.lb)} ${fmtClock(b)} · ${a!=null&&b!=null?(Math.abs(a-b)<1?'pari':(a>b?'in ritardo ':'in vantaggio ')+fmtClock(Math.abs(a-b))):'—'}`;
  xv.style.left=f>.55?'auto':`calc(${f*100}% + 6px)`;xv.style.right=f>.55?`calc(${(1-f)*100}% + 6px)`:'auto';
  const si=gapSi(el,e.clientX);if(si!=null&&D.route)mapCursor(Object.assign(Object.create(D),{bi:[si],ser:null,xd:null,gapX:1}),0);}
$main.addEventListener('click',e=>{const el=e.target.closest?.('.gapplot');if(!el||Date.now()-(S.D.dragT||0)<400)return;const D=S.D.cache.get(actIdFromHash());if(!D||pinAt(D)!=null)return;
  const si=gapSi(el,e.clientX);if(si==null)return;S.D.pin={id:D.id,si};pinRedraw();});
function cmpTab(D){
  const bid=S.CMP[D.id],P=S.D.cache.get('analisi');if(!P&&!S.AN.loaded){anLoadLast();setTimeout(anRestore,0);}
  let h=`<div class="anrow" style="margin:0 0 10px">${bid?`<b>Con: ${esc(cmpName(bid))}</b><span style="flex:1"></span>`:''}<button class="btn" data-act="cmpPick" data-id="${esc(D.id)}">${bid?'Cambia':'Scegli un’altra attività'}</button>${P&&bid!=='analisi'?`<button class="btn ghost" data-act="cmpPlan" data-id="${esc(D.id)}">Piano dell’Analisi</button>`:''}<button class="btn ghost" data-act="cmpGpx" data-id="${esc(D.id)}">Confronta con un GPX</button>${bid?`<button class="btn ghost" data-act="cmpClear" data-id="${esc(D.id)}">Togli confronto</button>`:''}</div>`;
  if(!bid) return h+`<p class="small">Scegli un’altra attività dal calendario, dall’elenco o cercandola (per esempio la stessa gara di un altro anno) o il piano dell’Analisi${P?'':' (prima carica un percorso in Analisi)'}, oppure carica un file GPX / FIT / TCX: tutti i grafici e i dati di quest’attività mostrano anche l’altra e la differenza.</p>`;
  if(bid==='analisi'&&!P) return h+'<p class="small">Nessun percorso caricato in Analisi.</p>';
  if(String(bid).startsWith('g_')&&!S.D.cache.get(bid)) return h+'<p class="small">Il GPX non è più in memoria (la pagina è stata ricaricata): caricalo di nuovo.</p>';
  const B=cmpB(D);
  if(!B) return h+(S.D.err?.id===bid?'<p class="ferr">Non riesco a scaricare l’altra attività.</p>':'<div class="skel">Carico l’altra attività…</div>');
  h+=cmpSummary(D)+'<p class="small">Il distacco lungo il percorso è nel pannello accanto ai Grafici; nei grafici l’altra attività è la linea tratteggiata.</p>';
  const T=cmpTimes(D,B);if(!T||!(T.Max>500))return h;const {Max,tA,tB,da,db}=T;
  const ck=Max>60e3?5e3:Max>20e3?2e3:1e3;let tr='';
  for(let k=0;k<Max;k+=ck){const e=Math.min(k+ck,Max),a=tA(e)-tA(k),b=tB(e)-tB(k);const v=s=>s>0?nf1.format((e-k)/s*3.6):'—';
    tr+=`<tr><td>${fmtKm(k/1000)}–${fmtKm(e/1000)}</td><td>${fmtClock(a)} <span class="small">${v(a)} km/h</span></td><td>${fmtClock(b)} <span class="small">${v(b)} km/h</span></td><td style="color:${a-b>0?'#d33':a-b<0?'#2a9d4b':'inherit'}">${cmpSg(a-b,fmtClock)}</td><td>${cmpSg(tA(e)-tB(e),fmtClock)}</td></tr>`;}
  h+=`<h4 style="margin:14px 0 4px">Tempi per tratto (km)</h4><div class="tscroll"><table class="t"><tr><th>Km</th>${cmpLbl(D.id,bid).map(x=>`<th>${esc(x)}</th>`).join('')}<th>Differenza</th><th>Distacco</th></tr>${tr}</table></div>`;
  if(Math.abs(da[da.length-1]-db[db.length-1])>Max*.03) h+=`<p class="small">Le due distanze sono diverse (${fmtKm(da[da.length-1]/1000)} e ${fmtKm(db[db.length-1]/1000)} km): confronto fino al km ${fmtKm(Max/1000)}, con lo stesso km messo a confronto.</p>`;
  return h;
}
/* scelta della seconda attività: dal calendario/elenco (tocca il nome o ⚖) o con la ricerca */
S.CMPK=null;
function cmpPick(id){if(S.CMPK&&S.CMPK.a!==id){cmpDone(S.CMPK.a,id);return;}if(S.CMPK?.a===id&&route()==='statistiche'){S.CMPK=null;render();return;}
  S.CMPK={a:id,q:''};if(route()!=='statistiche'){location.hash='#attivita';}else render();window.scrollTo(0,0);}
function cmpDone(a,b){S.CMP[a]=b;S.CMPK=null;S.D.tab='cmp';S.D.from=true;S.D.html='';if(location.hash==='#uscita/'+a)render();else location.hash='#uscita/'+a;window.scrollTo(0,0);}
function cmpRes(){const q=(S.CMPK?.q||'').trim().toLowerCase();if(q.length<2)return '';const w=q.split(/\s+/);
  const r=acts().filter(x=>String(x[0])!==S.CMPK.a&&w.every(t=>String(x[6]||'').toLowerCase().includes(t)||x[1].slice(0,10).includes(t))).reverse().slice(0,15);
  return r.length?r.map(x=>`<div><a class="alink" href="#uscita/${esc(x[0])}" data-act="openAct" data-id="${esc(x[0])}">${esc(itDate(x[1].slice(0,10)))} · ${esc(x[6]||'Attività')} · ${fmtKm(x[3]/1000)} km</a></div>`).join(''):'<p class="small">Nessuna attività trovata.</p>';}
function cmpBanner(){const K=S.CMPK;if(!K)return '';const it=actItem(K.a),P=S.D.cache.get('analisi');
  return `<div class="notice"><p><b>Confronta «${esc(it?.[6]||'attività')}»</b>${it?' del '+esc(itDate(it[1].slice(0,10))):''}: tocca un’altra attività nel calendario o nell’elenco, oppure cercala.</p>
  <div class="anrow"><input id="cmpq" class="sel" data-inp="cmpq" placeholder="Cerca per nome o data (es. 2025-06)" value="${esc(K.q)}"><button class="btn ghost" data-act="cmpGpx">Carica GPX</button>${P?'<button class="btn ghost" data-act="cmpPlan">Piano dell’Analisi</button>':''}<button class="btn ghost" data-act="cmpOff">Annulla</button></div><div id="cmpres">${cmpRes()}</div></div>`;}
/* curva di potenza: valori sotto il cursore */
function curveHover(e,dc){const c=S.D.cvh,r=dc.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),lg=c.L+f*(c.R-c.L);
  let i=c.idx[0];for(const j of c.idx)if(Math.abs(Math.log(DUR[j])-lg)<Math.abs(Math.log(DUR[i])-lg))i=j;
  const x=(Math.log(DUR[i])-c.L)/((c.R-c.L)||1),xh=dc.querySelector('.xh'),xv=dc.querySelector('.xv');if(!xh||!xv)return;
  xh.style.left=(x*100)+'%';xh.style.display='block';xv.style.display='block';
  xv.textContent=`${durLbl(DUR[i])} · ${nf0.format(c.cv[i])} W${c.cb?.[i]!=null?' · '+c.lb+' '+nf0.format(c.cb[i])+' W ('+cmpSg(c.cv[i]-c.cb[i],nf0.format)+')':''}${c.rec[i]!=null?' · meglio nel periodo '+nf0.format(c.rec[i])+' W':''}`;
  xv.style.left=x>.6?'auto':`calc(${x*100}% + 6px)`;xv.style.right=x>.6?`calc(${(1-x)*100}% + 6px)`:'auto';}
/* uscite paragonabili: stesso tipo, distanza e dislivello simili */
function simTab(D){const it=actItem(D.id);if(!it)return '<p class="small">Nessun dato su quest’attività.</p>';
  const d0=it[3]||0,g0=it[5]||0,cyc=CYC.has(it[2]);if(!(d0>1000))return '<p class="small">Attività troppo corta per cercare uscite simili.</p>';
  const L=[];for(const x of (S.A.map?.values()||[])){if(String(x[0])===String(D.id)||(cyc?!CYC.has(x[2]):x[2]!==it[2]))continue;
    const dd=Math.abs((x[3]||0)-d0)/d0,dg=Math.abs((x[5]||0)-g0)/Math.max(g0,150);if(dd>.12||dg>.3)continue;L.push([dd+dg*.7,x]);}
  /* ordine: prima quelle partite più vicino a dove è partita questa (posizione di partenza), poi le altre */
  const sll=id=>{const B=S.D.cache.get(String(id));if(B?.route?.length)return B.route[0];try{return window.__ck?.startLL?.(id)||null;}catch(e){return null;}};
  const p0=D.route?.length?D.route[0]:sll(D.id);L.forEach(r=>{const q=p0&&sll(r[1][0]);const m=q?hav(p0[0],p0[1],q[0],q[1]):Infinity;r.push(m<1000?0:m,Math.abs((r[1][3]||0)-d0));});
  /* stessa partenza o quasi (entro 1 km): prima quelle con la distanza più vicina a questa */
  L.sort((a,b)=>a[2]-b[2]||a[3]-b[3]||a[0]-b[0]);
  if(!L.length)return '<p class="small">Nessuna uscita con distanza e dislivello simili.</p>';
  const ov=simOvl(D.id);
  return `<p class="small">Uscite dello stesso tipo con distanza (±12%) e dislivello simili, dalle più vicine come luogo di partenza (a pari partenza, entro 1 km, dalla distanza più simile). Premi ⚖ per confrontarle con questa, 🗺 per vederne la traccia sulla mappa (puoi sceglierne più di una).${ov.length?` <button class="linkbtn" data-act="simMapClr" data-id="${esc(D.id)}">Reset mappa</button>`:''}</p><div class="tscroll"><table class="t"><tr><th>Data</th><th>Nome</th><th>km</th><th>D+</th><th>Tempo</th><th>Media</th><th></th></tr>
  ${L.slice(0,25).map(([,x])=>`<tr><td>${esc(itDate(x[1].slice(0,10)))}</td><td><a class="alink" href="#uscita/${esc(x[0])}" data-act="openAct" data-id="${esc(x[0])}">${esc(x[6]||'Attività')}</a></td><td>${fmtKm(x[3]/1000)}</td><td>${nf0.format(x[5]||0)} m</td><td>${fmtClock(x[4])}</td><td>${x[4]>0?nf1.format(x[3]/x[4]*3.6)+' km/h':'—'}</td><td><button class="linkbtn" data-act="cmpWith" data-id="${esc(D.id)}" data-v="${esc(x[0])}" title="Confronta con questa" aria-label="Confronta">⚖</button> ${(()=>{const k=ov.indexOf(String(x[0]));return `<button class="linkbtn" data-act="simMap" data-id="${esc(D.id)}" data-v="${esc(x[0])}" title="${k<0?'Mostra sulla mappa':'Togli dalla mappa'}" aria-label="Mappa"${k<0?'':` style="outline:3px solid ${SIMC[k%SIMC.length]};border-radius:6px"`}>🗺</button>`;})()}</td></tr>`).join('')}</table></div>`;}
/* tracce delle uscite simili mostrate sulla mappa (restano finché non le togli) */
const SIMC=['#2563eb','#db2777','#059669','#ca8a04','#0891b2','#9333ea','#dc2626','#65a30d'];
function simOvl(id){S.D.ovl=S.D.ovl||{};return S.D.ovl[String(id)]||(S.D.ovl[String(id)]=[]);}
function simOvlSvg(D,xy,sw){if(route()!=='uscita')return '';const L=S.D.ovl?.[String(D.id)];if(!L?.length)return '';let h='',need=null;
  L.forEach((oid,k)=>{const B=S.D.cache.get(oid);if(!B){if(!need&&S.D.err?.id!==oid)need=oid;return;}if(!(B.route?.length>1))return;
    const c=SIMC[k%SIMC.length],bs=B.route.map(p=>xy(p).join(',')).join(' ');
    h+=`<polyline points="${bs}" stroke="#fff" stroke-opacity=".8" stroke-width="${sw+2}" fill="none" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${bs}" stroke="${c}" stroke-opacity=".9" stroke-width="${sw-1}" fill="none" stroke-linejoin="round" stroke-linecap="round"><title>${esc(B.name||actItem(oid)?.[6]||'Attività')}</title></polyline>`;});
  if(need&&S.D.loading!==need)setTimeout(()=>loadDetail(need),0);return h;}
/* confronto con un file GPX / FIT / TCX: con i tempi diventa la seconda uscita; senza tempi (solo percorso) va in Analisi e si confronta col Piano */
async function cmpGpx(aid,file){flash('Leggo il file…');
  try{const r=await parseActivityFile(file).catch(()=>null);
    if(r?.s?.time?.length>1){const id='g_'+Date.now(),G=buildDetail(id,r.s,{laps:[]});G.gpxName=r.title||file.name.replace(/\.(gpx|fit|tcx)(\.gz)?$/i,'');G.gpxStart=r.start||'';if(G.gpxStart)G.date=G.gpxStart.slice(0,10);
      for(const k of [...S.D.cache.keys()])if(String(k).startsWith('g_')&&!Object.values(S.CMP).includes(k))S.D.cache.delete(k);
      S.D.cache.set(id,G);cmpDone(aid,id);return;}
    await anLoad(anFromFile(file));if(S.D.cache.get('analisi')){flash('Il file non ha i tempi: lo confronto come percorso (Piano dell’Analisi).');cmpDone(aid,'analisi');}
    else flash(S.AN.err||'File non leggibile.');}
  catch(e){flash(e.message||'File non leggibile.');}}
