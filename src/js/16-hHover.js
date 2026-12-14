function hHover(e){
  const el=e.target.closest('.hline');const C=el&&S.HM.charts?.[el.dataset.cid];if(!C) return false;
  if(C.multi) return hMultiHover(el,C,e);
  const {pts,lab,k,lo,hi}=C,n=pts.length,r=el.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
  let i=Math.min(n-1,Math.floor(f*n));
  if(pts[i]?.[1]==null&&(C.snap||HSPARSE.has(k))){const sn=C.snap||n;for(let q=1;q<=sn;q++){if(pts[i-q]?.[1]!=null){i=i-q;break;}if(pts[i+q]?.[1]!=null){i=i+q;break;}}}
  if(pts[i]?.[1]==null){/* giorno senza dati: resta su quel giorno, senza saltare a un altro */
    const x=(i+.5)/n,xh=el.querySelector('.xh'),dot=el.querySelector('.hdot2'),xv=el.querySelector('.xv');
    xh.style.display=xv.style.display='block';dot.style.display='none';xh.style.left=(x*100)+'%';
    xv.textContent=`${lab[i]} · nessun dato`;xv.style.left=x>.7?'auto':`calc(${x*100}% + 8px)`;xv.style.right=x>.7?`calc(${(1-x)*100}% + 8px)`:'auto';return true;}
  const x=(i+.5)/n,v=pts[i][1],vals=pts.map(p=>p[1]).filter(x=>x!=null);
  const y=1-(v-lo)/(hi-lo);
  const xh=el.querySelector('.xh'),dot=el.querySelector('.hdot2'),xv=el.querySelector('.xv');
  xh.style.display=dot.style.display=xv.style.display='block';xh.style.left=(x*100)+'%';
  dot.style.left=(x*100)+'%';dot.style.top=(y*100)+'%';dot.style.background=C.color;
  xv.textContent=`${lab[i]} · ${C.show?C.show(v):hShow(k,v)}`;xv.style.left=x>.7?'auto':`calc(${x*100}% + 8px)`;xv.style.right=x>.7?`calc(${(1-x)*100}% + 8px)`:'auto';
  return true;
}
function hLeave(){document.querySelectorAll('.hline .xh,.hline .xv,.hline .hdot2').forEach(x=>x.style.display='none');}
function hCmp(k,a,b,label){
  if(!a||!b) return `<div class="hcmp"><span>${label}</span><b>—</b></div>`;
  const sum=HSUM.has(k),x=sum?a.avg:a.avg,y=sum?b.avg:b.avg,p=y?(x-y)/y*100:0,good=LOWGOOD.has(k)?p<0:p>0;
  return `<div class="hcmp"><span>${label}</span><b class="${Math.abs(p)<2?'':good?'up':'down'}">${p>=0?'▲ +':'▼ '}${nf0.format(Math.abs(p))}%</b><small>${sum?'media giornaliera ':'media '}${hShow(k,y)}</small></div>`;
}
/* periodi lunghi (più anni) e confronto fra anni */
const HMLONG={anni2:2,anni5:5};
const YCOL=['#2a78d6','#eb6834','#1f9d55','#8b5cf6','#d4a017','#e0457b','#0ea5e9','#6b7280'];
const yCol=y=>YCOL[((+y)%YCOL.length+YCOL.length)%YCOL.length];
function hFirstDay(k){if(HMX[k]?.first)return HMX[k].first();const ks=Object.keys(hAll()).sort();for(const d of ks)if(hVal(k,d)!=null)return d;return null;}
function hmPeriod(view,anchor,k){
  if(HMLONG[view]){const y=+anchor.slice(0,4);return {lo:(y-HMLONG[view]+1)+'-01-01',hi:(y+1)+'-01-01'};}
  if(view==='tutto'){const f=hFirstDay(k)||today();return {lo:f.slice(0,4)+'-01-01',hi:addDays(today(),1)};}
  return period(view,anchor);
}
function hmShift(view,anchor,dir){if(HMLONG[view])return (+anchor.slice(0,4)+dir*HMLONG[view])+anchor.slice(4);if(view==='tutto'||view==='confronto')return anchor;return shift(view,anchor,dir);}
function hmLabel(view,anchor,k){
  if(HMLONG[view]){const {lo,hi}=hmPeriod(view,anchor);return lo.slice(0,4)+' – '+(+hi.slice(0,4)-1);}
  if(view==='tutto'){const {lo}=hmPeriod(view,anchor,k);return 'dal '+lo.slice(0,4)+' a oggi';}
  if(view==='confronto') return '';
  return plabel(view,anchor);
}
/* una media al giorno per ogni settimana (lunedì–domenica) */
function hWeeks(k,lo,hi){const out=[];let d=lo;const dw=(new Date(d+'T12:00:00').getDay()+6)%7;d=addDays(d,-dw);
  const td=today();for(;d<hi;d=addDays(d,7)){const a=d<lo?lo:d,b=addDays(d,7)>hi?hi:addDays(d,7);if(a>td){out.push([d,null]);continue;}const g=hAgg(k,hRange(k,a,b));out.push([d,g?g.avg:null]);}return out;}
function hYearsWithData(k){const ys=new Set();for(const d of Object.keys(hAll()))if(hVal(k,d)!=null)ys.add(d.slice(0,4));return [...ys].sort();}
function hMulti(k,series){
  const all=series.flatMap(x=>x.pts.map(p=>p[1])).filter(v=>v!=null);if(!all.length)return '<p class="small">Nessun dato negli anni scelti.</p>';
  const sum=HSUM.has(k)||k==='sleep_analysis';let mn=Math.min(...all),mx=Math.max(...all);
  let lo=sum?0:mn-(mx-mn)*.25,hi=mx+(mx-mn||mx||1)*.12;if(hi-lo<1){hi+=.5;lo-=.5;}
  const W=1000,H=220,n=52,X=i=>(i+.5)/n*W,Y=x=>H-(x-lo)/(hi-lo)*H,yt=niceTicks(lo,hi,4);
  const path=pts=>{let d='',seg=[];const fl=()=>{d+=smoothPath(seg);seg=[];};pts.forEach(([,x],i)=>{if(x==null){if(!HSPARSE.has(k))fl();return;}seg.push([X(i),Y(x)]);});fl();return d;};
  const cid='c'+(S.HM.cn=(S.HM.cn||0)+1);(S.HM.charts=S.HM.charts||{})[cid]={multi:true,k,series,lo,hi,n};
  const MS=[0,31,59,90,120,151,181,212,243,273,304,334,365];
  return `<div class="hbig hline" data-cid="${cid}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    ${yt.map(v=>`<line x1="0" x2="${W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="dgl"/>`).join('')}
    ${series.map((x,j)=>`<path d="${path(x.pts)}" fill="none" stroke="${x.color}" stroke-width="${j===0?3:2}" ${j===0?'':'stroke-opacity=".85"'} vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</svg>
    ${yt.map(v=>`<span class="yl" style="top:${(Y(v)/H*100).toFixed(1)}%">${k==='sleep_analysis'?nf0.format(v)+' h':hFmt(k,v)}</span>`).join('')}
    <i class="xh"></i>${series.map(()=>'<b class="hdot2 md"></b>').join('')}<b class="xv"></b></div>
    <div class="hbx">${MESI3.map((m,i)=>`<span style="flex:${MS[i+1]-MS[i]}">${m}</span>`).join('')}</div>
    <p class="small hlegend">${series.map(x=>`<span class="ylg"><i style="background:${x.color}"></i>${x.year}</span>`).join(' ')} · ogni punto è la media al giorno di una settimana</p>`;
}
function hMultiHover(el,C,e){
  const r=el.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),i=Math.min(C.n-1,Math.floor(f*C.n)),x=(i+.5)/C.n;
  const xh=el.querySelector('.xh'),xv=el.querySelector('.xv'),dots=el.querySelectorAll('.hdot2');
  xh.style.display=xv.style.display='block';xh.style.left=(x*100)+'%';
  const d0=addDays('2001-01-01',i*7),parts=[];
  C.series.forEach((s,j)=>{const v=s.pts[i]?.[1],dt=dots[j];if(v==null){dt.style.display='none';return;}dt.style.display='block';dt.style.left=(x*100)+'%';dt.style.top=((1-(v-C.lo)/(C.hi-C.lo))*100)+'%';dt.style.background=s.color;parts.push(`${s.year}: ${hShow(C.k,v)}`);});
  xv.textContent=`dal ${+d0.slice(8,10)} ${MESI3[+d0.slice(5,7)-1]} · `+(parts.join(' · ')||'nessun dato');
  xv.style.left=x>.6?'auto':`calc(${x*100}% + 8px)`;xv.style.right=x>.6?`calc(${(1-x)*100}% + 8px)`:'auto';
  return true;
}
function viewHealthCompare(k,color,h){
  const M=S.HM,ys=hYearsWithData(k);
  if(!ys.length) return h+'<p class="small">Nessun dato.</p>';
  if(!M.years||!M.years.length) M.years=ys.slice(-3);
  const sel=ys.filter(y=>M.years.includes(y)).sort().reverse();
  if(k!=='sleep_bank')h+=`<div class="tchips">${ys.slice().reverse().map(y=>`<button class="tchip ${sel.includes(y)?'on':''}" data-act="hmyear" data-v="${y}" style="${sel.includes(y)?`background:${yCol(y)};border-color:${yCol(y)}`:''}">${y}</button>`).join('')}</div>`;
  const td=today();
  const series=sel.map(y=>{const lo=y+'-01-01',pts=[];for(let i=0;i<52;i++){const a=addDays(lo,i*7),b=i===51?(+y+1)+'-01-01':addDays(lo,i*7+7);if(a>td){pts.push([a,null]);continue;}const g=hAgg(k,hRange(k,a,b));pts.push([a,g?g.avg:null]);}return {year:y,color:yCol(y),pts};});
  const sum=HSUM.has(k);
  const rows=sel.map(y=>{const g=hAgg(k,hRange(k,y+'-01-01',(+y+1)+'-01-01'));const pg=hAgg(k,hRange(k,(+y-1)+'-01-01',y+'-01-01'));
    const p=g&&pg&&pg.avg?(g.avg-pg.avg)/pg.avg*100:null,good=p!=null&&(LOWGOOD.has(k)?p<0:p>0),bk=k==='sleep_bank'&&g&&pg?g.avg-pg.avg:null;
    return `<tr><td><span class="ylg"><i style="background:${yCol(y)}"></i>${y}</span>${y===td.slice(0,4)?' <small class="muted">(in corso)</small>':''}</td><td class="mono">${g?hShow(k,g.avg):'—'}</td>${sum?`<td class="mono">${g?hShow(k,g.tot):'—'}</td>`:''}<td class="mono">${g?hShow(k,LOWGOOD.has(k)?g.min:g.max):'—'}</td><td class="mono">${g?g.n:0}</td>${k==='sleep_bank'?`<td class="mono ${bk==null||Math.abs(bk)<0.1?'':bk>0?'dup2':'ddown2'}">${bk==null?'—':(bk>=0?'▲ ':'▼ ')+sbFmt(bk)+' h'}</td>`:`<td class="mono ${p==null||Math.abs(p)<2?'':good?'dup2':'ddown2'}">${p==null?'—':(p>=0?'▲ +':'▼ ')+nf0.format(Math.abs(p))+'%'}</td>`}</tr>`;}).join('');
  h+=`<div class="hcard hbigcard">${hMulti(k,series)}
    <div class="tscroll"><table class="t"><tr><th>Anno</th><th>${sum?'Media al giorno':'Media'}</th>${sum?'<th>Totale</th>':''}<th>${LOWGOOD.has(k)?'Giorno più basso':'Giorno migliore'}</th><th>Giorni con dati</th><th>Rispetto all’anno prima</th></tr>${rows}</table></div></div>`;
  return h;
}
function hIntraCard(k,day,color){
  if(k==='sleep_analysis'||!HDAYRES[k]) return '';
  const d=hIntraGet(day);
  if(d==='loading') return '<div class="hcard"><div class="hct">Durante la giornata</div><p class="small">Carico il dettaglio…</p></div>';
  const o=d?.[k];
  if(!o||Object.keys(o).length<2) return '<div class="hcard"><div class="hct">Durante la giornata</div><p class="small">Per questo giorno non c’è il dettaglio ora per ora: arriva con i dati esportati da Health Auto Export dopo l’aggiornamento dell’app.</p></div>';
  const res=HDAYRES[k],sum=HSUM.has(k),pts=[];let run=0;
  const hhmm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
  const lastMin=day===today()?(new Date().getHours()*60+new Date().getMinutes()):1440;
  for(let m=0;m<1440;m+=res){const v=o[m];if(sum){if(m>lastMin){pts.push([m,null]);continue;}run+=v||0;pts.push([m,Math.round(run*100)/100]);}else pts.push([m,v??null]);}
  const lbl=(m)=>sum?'fino alle '+hhmm(m+res):hhmm(m)+(res>1?'–'+hhmm(m+res):'');
  const xlab=['00','03','06','09','12','15','18','21'].map(x=>`<span style="text-align:left">${x}</span>`).join('');
  const vals=Object.values(o);
  const extra=sum?`totale progressivo nel corso della giornata (un punto ogni ${res} min)`:`un punto ogni ${res===1?'minuto':res+' min'} · minimo ${hShow(k,Math.min(...vals))} · massimo ${hShow(k,Math.max(...vals))}`;
  return `<div class="hcard hbigcard"><div class="hct">Ora per ora · ${itDate(day)}</div>${hBars(k,pts,color,(m)=>lbl(m),{goal:sum,noAvg:sum,zero:sum?true:false,legend:extra,xlab,bridge:sum?0:Math.round(20/res),dots:!sum,snap:Math.round(15/res)})}</div>`;
}
/* nei periodi (settimana, mese…) oggi non conta: è ancora in corso; solo la vista Giorno lo mostra */
/* pagine speciali (Body Battery, parametri vitali, temperatura): HMX[k] = {title,color,wait,day,dayOnly,period,compare} */
var HMX={};
function viewHealthMetric(k){return viewHealthMetric0(k);}
function viewHealthMetric0(k){
  const M=S.HM;if(!M.anchor)M.anchor=today();M.charts={};
  const X=HMX[k]||{},color=X.color||HCOL[k]||HC.gray,title=X.title||HLBL[k]||k.replace(/_/g,' '),sum=HSUM.has(k);
  /* pulsante indietro e titolo sulla stessa riga: meno spazio vuoto in alto */
  let h=`<div class="bar hmbar"><a class="btn ghost" href="#salute">← Salute</a><span class="hdot" style="background:${color}"></span><h2>${esc(title)}</h2><span style="flex:1"></span>${k==='weight_body_mass'?'<button class="btn ghost" data-act="hweight">+ Peso</button>':''}</div>`;
  const views=[['giorno','Giorno'],['settimana','Settimana'],['mese','Mese'],['anno','Anno'],['anni2','2 anni'],['anni5','5 anni'],['tutto','Tutto'],['confronto','Confronta anni']];
  const cp=S.CP.hm,cpn=cp?dayDiff(cp.lo,cp.hi):0,V=cp?(cpn===1?'giorno':'libero'):M.view;
  const noNav=V==='tutto'||V==='confronto';
  h+=`<div class="ctl hmctl"><div class="seg hmseg">${views.map(([v,l])=>`<button class="${V===v?'on':''}" data-act="hmview" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="nav">${noNav?'':`<button class="btn arrow" data-act="hmprev" aria-label="Indietro">‹</button>`}<strong>${V==='confronto'?cpTitle('hm','Scegli date'):cpTitle('hm',cp?cpLabel(cp.lo,cp.hi):hmLabel(M.view,M.anchor,k))}</strong>${noNav?'':`<button class="btn arrow" data-act="hmnext" aria-label="Avanti" ${(cp||hmPeriod(M.view,M.anchor,k)).hi>today()?'disabled':''}>›</button><button class="btn" data-act="hmtoday">Oggi</button>`}</div></div>`;
  if(X.wait&&!X.wait(V,cp||hmPeriod(M.view,M.anchor,k)))return h+'<div class="hcard hbigcard"><p class="small">Carico i dati…</p></div>';
  if(V==='confronto') return X.compare?h+X.compare(color):(k==='sleep_analysis'?h+`<div class="hmcmp"><div>${viewHealthCompare(k,color,'')}</div><div><div class="hct hmcmpt">Banca del sonno (saldo medio)</div>${viewHealthCompare('sleep_bank',color,'')}</div></div>`:viewHealthCompare(k,color,h));
  const {lo,hi}=cp||hmPeriod(M.view,M.anchor,k),td=today();
  const p0=h.length,fitP=k==='sleep_analysis'||k==='body_battery';/* periodi: griglia per desktop (style.css, .hmper) */
  if(V==='giorno'){
    const g0=h.length,fit=k==='sleep_analysis'||k==='body_battery';
    if(X.day){h+=X.day(lo);if(X.dayOnly)return h;}else{
    const v=hVal(k,lo),a7=hAgg(k,hRange(k,addDays(lo,-7),lo)),a30=hAgg(k,hRange(k,addDays(lo,-30),lo)),ly=hVal(k,(+lo.slice(0,4)-1)+lo.slice(4));
    /* oggi: confronti fino all'ora dell'ultima lettura (dal dettaglio minuto per minuto di ogni giorno), non con giorni interi */
    let cv=v,c7=a7?.avg,c30=a30?.avg,cly=ly,at='';
    if(lo===td&&HDAYRES[k]){const lyD=(+lo.slice(0,4)-1)+lo.slice(4),P=[];for(let i=1;i<=30;i++)P.push(addDays(lo,-i));
      if(!vitReady([lo,...P,lyD]))cv='wait';
      else{const nw=new Date(),nm=nw.getHours()*60+nw.getMinutes(),tb=Object.entries(S.HM.dayc.get(lo)?.[k]||{}).filter(([b,y])=>+b<=nm&&+y>0).map(([b])=>+b);/* ultima lettura vera, non nel futuro */
        if(tb.length){const cut=Math.max(...tb),sum=HSUM.has(k);
          const up=d=>{const o=S.HM.dayc.get(d)?.[k];if(!o||typeof o!=='object')return null;const x=Object.entries(o).filter(([b])=>+b<=cut).map(([,y])=>+y).filter(y=>isFinite(y));if(!x.length)return null;const t=x.reduce((a,b)=>a+b,0);return sum?t:t/x.length;};
          const av=a=>{const x=a.map(up).filter(y=>y!=null);return x.length?x.reduce((p,q)=>p+q,0)/x.length:null;};
          cv=up(lo);c7=av(P.slice(0,7));c30=av(P);cly=up(lyD);const e=cut+HDAYRES[k];at=` (fino alle ${pad(Math.floor(e/60)%24)}:${pad(e%60)})`;}}}
    const one=(lbl,ref)=>{if(cv==='wait')return `<div class="hcmp"><span>${lbl}</span><b>…</b></div>`;if(cv==null||ref==null)return `<div class="hcmp"><span>${lbl}</span><b>—</b></div>`;const p=(cv-ref)/ref*100,good=LOWGOOD.has(k)?p<0:p>0;return `<div class="hcmp"><span>${lbl}</span><b class="${Math.abs(p)<2?'':good?'up':'down'}">${p>=0?'▲ +':'▼ '}${nf0.format(Math.abs(p))}%</b><small>${hShow(k,ref)}</small></div>`;};
    const hr0=k==='heart_rate'?hGet(lo,k):null;
    h+=`<div class="hcard hbigcard"><div class="hcv">${hShow(k,v)}${hr0&&isFinite(hr0.min)&&isFinite(hr0.max)?`<small class="muted" style="font-size:15px;margin-left:10px">media del giorno · min ${nf0.format(hr0.min)} · max ${nf0.format(hr0.max)}</small>`:''}</div>${k==='sleep_analysis'&&hGet(lo,k)?sleepDetail(hGet(lo,k)):''}
      <div class="hcmps">${one('rispetto alla media 7 giorni'+at,c7)}${one('rispetto alla media 30 giorni'+at,c30)}${one('stesso giorno anno scorso'+at,cly)}</div>
</div>`;}
    /* prima l'andamento ora per ora del giorno scelto, poi gli ultimi 14 giorni */
    if(k==='sleep_analysis')h+=ssDay(lo,color)+sbDay(lo,color);
    if(fit)h+=hAdvice(lo,k==='body_battery');
    h+=hIntraCard(k,lo,color);
    h+=`<div class="hcard hbigcard"><div class="hct">Ultimi 14 giorni${X.chart?'':' (un punto per giorno)'}</div>${X.chart?X.chart(addDays(lo,-13),hi,hRange(k,addDays(lo,-13),hi),(d,i,short)=>short?(i%2?'':String(+d.slice(8,10))):itDate(d),null,true):hBars(k,hRange(k,addDays(lo,-13),hi),color,(d,i,short)=>short?(i%2?'':String(+d.slice(8,10))):itDate(d))}</div>`;
    /* desktop: tutto in una schermata (griglia in style.css, .hmfit) */
    return fit?h.slice(0,g0)+`<div class="hmfit hmfit-${k}">${h.slice(g0)}</div>`:h;
  }
  if(X.period)return h+X.period(lo,hi,color);
  let pts,labels;
  let xlab=null;
  const wl=d=>{const e=addDays(d,6);return `${+d.slice(8,10)} ${MESI3[+d.slice(5,7)-1]}${d.slice(0,4)!==e.slice(0,4)?' '+d.slice(0,4):''} – ${+e.slice(8,10)} ${MESI3[+e.slice(5,7)-1]} ${e.slice(0,4)} (media al giorno)`;};
  if(V==='libero'){
    if(cpn>120){pts=hWeeks(k,lo,hi);labels=(d,i,short)=>short?'':wl(d);xlab=`<span style="flex:1;text-align:left">${itDate(lo)}</span><span style="flex:1;text-align:right">${itDate(addDays(hi,-1))}</span>`;}
    else{pts=hRange(k,lo,hi);labels=(d,i,short)=>short?(i%Math.ceil(cpn/10)?'':String(+d.slice(8,10))):itDate(d);}
  } else if(V==='anno'||HMLONG[V]||V==='tutto'){
    pts=hWeeks(k,lo,hi);labels=(d,i,short)=>short?'':wl(d);
    if(V==='anno'){const MS=[0,31,59,90,120,151,181,212,243,273,304,334,365];xlab=MESI3.map((m,i)=>`<span style="flex:${MS[i+1]-MS[i]}">${m}</span>`).join('');}
    else{const y0=+lo.slice(0,4),y1=+addDays(hi,-1).slice(0,4);xlab='';for(let y=y0;y<=y1;y++)xlab+=`<span style="flex:${pts.filter(p=>addDays(p[0],3).slice(0,4)===String(y)).length||1};border-left:1px solid var(--line)">${y}</span>`;}
  } else {pts=hRange(k,lo,hi);labels=(d,i,short)=>short?(V==='mese'&&i%3?'':V==='settimana'?GG[i]:String(+d.slice(8,10))):itDate(d);}
  const cur=hAgg(k,hRange(k,lo,hi));
  /* confronti: periodo prima (fermo allo stesso punto se in corso) e stesso periodo anno prima */
  const len=dayDiff(lo,hi),inProg=lo<=td&&td<hi,cut=inProg?dayDiff(lo,td)+1:len;
  const pLo=cp?addDays(lo,-cpn):HMLONG[M.view]?hmPeriod(M.view,hmShift(M.view,M.anchor,-1)).lo:M.view==='tutto'?lo:period(M.view,shift(M.view,M.anchor,-1)).lo,prev=hAgg(k,hRange(k,pLo,addDays(pLo,cut)));
  const yLo=(+lo.slice(0,4)-1)+lo.slice(4),prevY=hAgg(k,hRange(k,yLo,addDays(yLo,cut)));
  const pw={libero:'al periodo prima',settimana:'alla settimana prima',mese:'al mese prima',anno:'all’anno prima'}[V];
  h+=`<div class="hcard hbigcard">
    <div class="hstats">${sum?`<div><span>Totale</span><b>${cur?hShow(k,cur.tot):'—'}</b></div><div><span>Media al giorno</span><b>${cur?hShow(k,cur.avg):'—'}</b></div>`:`<div><span>Media</span><b>${cur?hShow(k,cur.avg):'—'}</b></div>`}
      <div><span>Giorno migliore</span><b>${cur?hShow(k,LOWGOOD.has(k)?cur.min:cur.max):'—'}</b><small>${cur?itDate(LOWGOOD.has(k)?cur.minD:cur.maxD):''}</small></div>
      <div><span>${LOWGOOD.has(k)?'Più alto':'Più basso'}</span><b>${cur?hShow(k,LOWGOOD.has(k)?cur.max:cur.min):'—'}</b><small>${cur?itDate(LOWGOOD.has(k)?cur.maxD:cur.minD):''}</small></div>
      <div><span>Giorni con dati</span><b>${cur?cur.n:0}</b></div></div>
    ${X.chart?X.chart(lo,hi,pts,labels,xlab):hBars(k,pts,color,labels,xlab?{xlab,unitLbl:'settimane'}:{})}
    ${V==='tutto'?'':`<div class="hcmps">${hCmp(k,cur,prev,'rispetto '+(pw||'ai '+HMLONG[V]+' anni prima')+(inProg?' (allo stesso giorno)':''))}${V==='settimana'||V==='mese'||(cp&&cpn<=92)?hCmp(k,cur,prevY,'rispetto allo stesso periodo dell’anno scorso'):''}</div>`}</div>`;
