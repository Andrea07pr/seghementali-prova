/* ================= scheda Cardio: disaccoppiamento + analisi della FC + Zona 2 stimata dell'uscita ================= */
/* minuti di movimento dal campione i0 al campione i1: FC e potenza medie di ogni minuto */
function cardioCalc(D,i0,i1){
  const A=D._a;if(!A||!A.hr)return null;
  const t=A.t,hr=A.hr,w=D.hasW?A.w:null,tm=A.tmp,mov=A.mov,dt=i=>i<i1?Math.min(Math.max(t[i+1]-t[i],0),5):0;
  const bins=[];let cum=0,sh=0,sd=0,mx=0,mn=Infinity,beats=0;
  for(let i=i0;i<=i1;i++){if(mov&&!mov[i])continue;const d=dt(i),h=Number(hr[i]),k=Math.floor(cum/60);
    let b=bins[k];if(!b)b=bins[k]={i,h:0,hd:0,p:0,pd:0,c:0,cd:0};
    if(h>0){b.h+=h*d;b.hd+=d;sh+=h*d;sd+=d;beats+=h*d/60;if(h>mx)mx=h;if(h<mn)mn=h;}
    if(w){const p=Number(w[i]);if(p>=0){b.p+=p*d;b.pd+=d;}}
    if(tm&&tm[i]!=null&&!Number.isNaN(Number(tm[i]))){b.c+=Number(tm[i])*(d||1);b.cd+=d||1;}
    cum+=d;}
  if(sd<300)return null;
  const B=bins.length;for(let k=0;k<B;k++){const b=bins[k]||(bins[k]={i:null,h:0,hd:0,p:0,pd:0,c:0,cd:0});b.t=(k+.5)*60;b.H=b.hd>=20?b.h/b.hd:null;b.P=b.pd>=20?b.p/b.pd:null;b.C=b.cd?b.c/b.cd:null;}
  const c={T:cum,bins,avg:sh/sd,max:mx,min:mn,beats,dist:A.dist?A.dist[i1]-A.dist[i0]:null};
  /* watt a 150 bpm minuto per minuto: dai minuti regolari quanti battiti dà ogni watt, poi una finestra mobile di ±10 minuti */
  const cfg=athCfg(D.date);c.ftp=cfg.ftp;
  if(w){const pts=[];for(let k=3;k<B;k++){const b=bins[k],a=bins[k-1];if(b.H==null||b.P==null||a.P==null)continue;const P2=(a.P+b.P)/2;if(P2<40||Math.abs(b.P-a.P)>Math.max(15,.2*P2))continue;pts.push({k,P:P2,H:b.H});}
    if(pts.length>=12){const n=pts.length,mP=pts.reduce((q,p)=>q+p.P,0)/n,mH=pts.reduce((q,p)=>q+p.H,0)/n;let sxy=0,sxx=0;pts.forEach(p=>{sxy+=(p.P-mP)*(p.H-mH);sxx+=(p.P-mP)**2;});
      let b=sxx?sxy/sxx:0;const fix=!(b>=.08&&b<=.8)||Math.sqrt(sxx/n)<8;if(fix)b=.3;pts.forEach(p=>p.a=p.H-b*p.P);
      const off=k=>{for(const R of [10,20]){let q=0,m=0;for(const p of pts)if(Math.abs(p.k-k)<=R){q+=p.a;m++;}if(m>=4)return q/m;}return null;};
      c.w150=[];for(let k=0;k<B;k++){const o=off(k);c.w150.push(o==null?null:Math.max(0,(AE_REF-o)/b));}if(!c.w150.some(v=>v!=null))c.w150=null;c.wb=b;c.wfix=fix;c.wn=n;}}
  /* tratto per tratto */
  const L=cum<=5400?10:cum<=10800?15:30;c.L=L;c.blocks=[];
  for(let k0=0;k0<B;k0+=L){let h=0,hd=0,p=0,pd=0,cs=0,cn=0,ws=0,wn=0;
    for(let k=k0;k<Math.min(B,k0+L);k++){const b=bins[k];h+=b.h;hd+=b.hd;p+=b.p;pd+=b.pd;if(b.C!=null){cs+=b.C;cn++;}if(c.w150?.[k]!=null){ws+=c.w150[k];wn++;}}
    if(hd<120)continue;const H=h/hd,P=pd>=120?p/pd:null;
    c.blocks.push({a:k0*60,b:Math.min(cum,(k0+L)*60),H,P,ef:P!=null&&H?P/H:null,C:cn?cs/cn:null,w5:wn?ws/wn:null});}
  /* recupero: calo della FC nei 60 s dopo i picchi più alti (solo FC) */
  const thr=cfg.hrSet&&cfg.hrz[3]>0?cfg.hrz[3]:mx*.9,pk=[];
  for(let i=i0,a=i0,b=i0;i<=i1;i++){const h=Number(hr[i]);if(!(h>=thr))continue;
    while(t[a]<t[i]-60)a++;if(b<i)b=i;while(b<i1&&t[b+1]<=t[i]+60)b++;
    let top=true;for(let j=a;j<=b;j++){const v=Number(hr[j]);if(v>h||(v===h&&j<i)){top=false;break;}}if(!top)continue;
    let j=i;while(j<i1&&t[j]<t[i]+60)j++;if(t[j]-t[i]<55||t[j]-t[i]>75||!(hr[j]>0))continue;pk.push({i,h,d:h-Number(hr[j])});}
  pk.sort((x,y)=>y.h-x.h);const sel=[];for(const p of pk){if(sel.every(q=>Math.abs(t[q.i]-t[p.i])>=300))sel.push(p);if(sel.length>=5)break;}
  c.rec=sel.sort((x,y)=>x.i-y.i).map(p=>({...p,s:t[p.i]-t[i0]}));c.thr=thr;
  return c;
}
function dCardio(D){
  const V=D._a?dView(D):D,zoomed=V!==D;
  if(!D._a||!D.hasHR)return dDecouple(D);
  const i0=zoomed?V.st.i0:0,i1=zoomed?V.st.i1:D.n-1,key=i0+'_'+i1+'_'+(D.cfgKey||'');
  if(D._crk!==key){D._cr=cardioCalc(D,i0,i1);D._crk=key;}const c=D._cr;S.D.crv=null;
  if(!c)return dDecouple(D);
  const cfg=athCfg(D.date),fz=v=>v==null?'—':nf0.format(v),zr=(l,h)=>l==null?'—':fz(l)+'–'+fz(h)+' bpm';
  const tiles=`<div class="ddhead">
    <div><span class="small">FC media</span><b>${fz(c.avg)}</b><small>bpm, in movimento</small></div>
    <div><span class="small">FC massima</span><b>${fz(c.max)}</b><small>bpm</small></div>
    <div><span class="small">FC minima</span><b>${fz(c.min)}</b><small>bpm, in movimento</small></div>
    <div><span class="small">Battiti totali</span><b>${fz(c.beats)}</b><small>${c.dist>500?nf1.format(c.beats/(c.dist/1000))+' battiti per km':'in movimento'}</small></div>
    ${D.hasW?(()=>{const q=wAtHr(c.bins,AE_REF);return `<div><span class="small">W a ${AE_REF} bpm</span><b>${q?Math.round(q.w):'—'}</b><small>${q?'watt a parità di battiti':'servono 15 min regolari vicino a '+AE_REF+' bpm'}</small></div>`;})():''}
</div>`;
  const hasT=c.bins.some(b=>b.C!=null);
  let zh=D.hasW?`<h3 class="crh">Minuto per minuto</h3>`+crChart(c,null)+(c.w150?`<p class="small" style="margin-top:22px">W a ${AE_REF} bpm: dai ${c.wn} minuti regolari ${c.wfix?'(uscita molto uniforme: uso un valore tipico di 0,30 battiti per watt)':`calcolo quanti battiti in più dà ogni watt (${nf2.format(c.wb)} bpm/W)`} e, con una finestra mobile di ±10 minuti, quanti watt servivano per stare a ${AE_REF} bpm. Se scende durante l’uscita, il cuore sta scivolando.</p>`:''):'';
  /* tratto per tratto */
  const pw=c.blocks.some(b=>b.P!=null);
  const bt=c.blocks.length>1?`<h3 class="crh">Tratto per tratto (ogni ${c.L} minuti in movimento)</h3><div class="tscroll"><table class="t"><tr><th>Tratto</th>${pw?'<th>Potenza</th>':''}<th>FC media</th>${pw?'<th>Rapporto W/bpm</th>':''}${c.w150?`<th>W a ${AE_REF} bpm</th>`:''}${hasT?'<th>Temp.</th>':''}</tr>
    ${c.blocks.map(b=>`<tr><td>${fmtClock(b.a)}–${fmtClock(b.b)}</td>${pw?`<td>${b.P!=null?nf0.format(b.P)+' W':'—'}</td>`:''}<td>${fz(b.H)} bpm</td>${pw?`<td>${b.ef!=null?nf2.format(b.ef):'—'}</td>`:''}${c.w150?`<td>${b.w5!=null?nf0.format(b.w5)+' W':'—'}</td>`:''}${hasT?`<td>${b.C!=null?nf1.format(b.C)+' °C':'—'}</td>`:''}</tr>`).join('')}</table></div>
    <p class="small">Se il rapporto W/bpm scende da un tratto all’altro a parità di potenza, il cuore sta “scivolando” (deriva cardiaca).</p>`:'';
  /* recupero */
  const rc=c.rec.length?`<h3 class="crh">Recupero cardiaco (60 s dopo i picchi)</h3><p>Calo medio: <b>${nf0.format(c.rec.reduce((s,p)=>s+p.d,0)/c.rec.length)} bpm</b> in 60 secondi</p>
    <div class="tscroll"><table class="t"><tr><th>Quando</th><th>Picco</th><th>Dopo 60 s</th><th>Calo</th></tr>${c.rec.map(p=>`<tr><td>${fmtClock(p.s)}</td><td>${fz(p.h)} bpm</td><td>${fz(p.h-p.d)} bpm</td><td><b>${p.d>0?'−':''}${fz(Math.abs(p.d))} bpm</b></td></tr>`).join('')}</table></div>
    <p class="small">Picchi sopra ${fz(c.thr)} bpm${cfg.hrSet?' (inizio della tua Z4)':' (90% della FC massima dell’uscita)'}, distanti almeno 5 minuti. Più il calo è grande, meglio recuperi (indicativo: oltre 20 bpm buono, sotto 12 basso); dipende anche da quanto smetti di spingere dopo il picco.</p>`:'';
  return dDecouple(D,aerHead(D)+tiles)+zh+bt+rc+aerSug(D);
}
/* grafico: Z2 in watt (fascia), potenza al minuto, temperatura (scala a destra) */
function crChart(c,z){
  const bs=c.bins,T=c.T,W=1000,H=200,hasP=bs.some(b=>b.P!=null);if(!hasP&&!z)return '';
  const sm=k=>{const hw=bs.length>=90?2:1;return bs.map((b,i)=>{if(b[k]==null)return null;let sv=0,n=0;for(let j=Math.max(0,i-hw);j<=Math.min(bs.length-1,i+hw);j++)if(bs[j][k]!=null){sv+=bs[j][k];n++;}return sv/n;});};
  const sp=sm('P'),sc=bs.some(b=>b.C!=null)?sm('C'):null,fw=null;
  const w5=c.w150,all=[...(z?z.lo:[]),...(z?z.hi:[]),...(fw||[]),...(w5||[])].filter(v=>v!=null),pv=sp.filter(v=>v!=null).sort((a,b)=>a-b);
  if(pv.length)all.push(pv[Math.floor(pv.length*.03)],pv[Math.floor(pv.length*.97)]);
  let lo=Math.max(0,Math.min(...all)),hi=Math.max(...all);const pad=(hi-lo)*.1||10;lo=Math.max(0,lo-pad);hi+=pad;
  const X=t=>(Math.min(t,T)/T*W).toFixed(1),Y=v=>(H-(Math.max(lo,Math.min(hi,v))-lo)/(hi-lo)*H).toFixed(1);
  let cl=0,ch=1;if(sc){const v=sc.filter(x=>x!=null);cl=Math.min(...v);ch=Math.max(...v);if(ch-cl<4){const m=(ch+cl)/2;cl=m-2;ch=m+2;}const pd=(ch-cl)*.12;cl-=pd;ch+=pd;}
  const Yc=v=>(H-(v-cl)/(ch-cl)*H).toFixed(1),shr=sm('H'),hv=shr.filter(x=>x!=null);let hl=Math.min(...hv),hh=Math.max(...hv);{const pd=(hh-hl)*.1||5;hl-=pd;hh+=pd;}const Yh=v=>(H-(v-hl)/(hh-hl)*H).toFixed(1);
  const line=(a,Yf=Y)=>{let d='',seg=[];const fl=()=>{if(seg.length)d+=smoothPath(smoothPts(seg,600));seg=[];};a.forEach((v,i)=>{if(v==null){fl();return;}seg.push([+X(bs[i].t),+Yf(v)]);});fl();return d;};
  let band='';if(z){let seg=[];const fl=()=>{if(seg.length>1)band+='M'+seg.map(k=>X(bs[k].t)+','+Y(z.hi[k])).join('L')+'L'+seg.slice().reverse().map(k=>X(bs[k].t)+','+Y(z.lo[k])).join('L')+'Z';seg=[];};
    z.hi.forEach((v,k)=>{if(v==null){fl();return;}seg.push(k);});fl();}
  S.D.crv={bs:bs.map(b=>({t:b.t,i:b.i})),T,off:0,step:60,sp,sc,z,w5,H:bs.map(b=>b.H)};
  const yt=niceTicks(lo,hi,4).filter(v=>v>=lo&&v<=hi),ytc=sc?niceTicks(cl,ch,3).filter(v=>v>=cl&&v<=ch):[],st=[300,600,900,1200,1800,3600,5400,7200].find(s=>T/s<=7)||10800,tk=[];for(let v=0;v<=T;v+=st)tk.push(v);
  const zc='#16a34a',pc='#7b4fd6',tc='#e07a1f';
  return `<div class="bar" style="margin:12px 0 6px">${z?`<span class="ylg"><i style="background:${zc}"></i>Z2 in watt (dalla FC)</span>`:''}${hasP?`<span class="ylg"><i style="background:${pc}"></i>Potenza (W, scala a sinistra)</span>`:''}${w5?`<span class="ylg"><i style="background:#0d9488"></i>W a ${AE_REF} bpm</span>`:''}${hv.length?'<span class="ylg"><i style="background:#c8323c"></i>FC</span>':''}${fw?'<span class="ylg">- - - Z2 da FTP</span>':''}${sc?`<span class="ylg"><i style="background:${tc}"></i>Temperatura (°C, scala a destra)</span>`:''}</div>
  <div class="crplot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${yt.map(v=>`<line x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join('')}
    ${band?`<path d="${band}" fill="${zc}" fill-opacity=".18"/><path d="${line(z.hi)}" stroke="${zc}" class="ddl"/><path d="${line(z.lo)}" stroke="${zc}" class="ddl" stroke-opacity=".6"/>`:''}
    ${fw?fw.map(v=>`<line x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--muted)" class="ddm"/>`).join(''):''}
    ${hasP?`<path d="${line(sp)}" stroke="${pc}" class="ddl" stroke-opacity=".55" style="stroke-width:1.4"/>`:''}
    ${sc?`<path d="${line(sc,Yc)}" stroke="${tc}" class="ddl"/>`:''}
    ${hv.length?`<path d="${line(shr,Yh)}" stroke="#c8323c" class="ddl" stroke-opacity=".8" style="stroke-width:1"/>`:''}${w5?`<path d="${line(w5)}" stroke="#0d9488" class="ddl" style="stroke-width:2.2"/>`:''}</svg>
    ${yt.map(v=>`<span class="yl" style="top:${(Y(v)/H*100).toFixed(1)}%">${nf0.format(v)} W</span>`).join('')}${ytc.map(v=>`<span class="yr" style="top:${(Yc(v)/H*100).toFixed(1)}%;color:${tc}">${nf0.format(v)}°</span>`).join('')}<i class="xh"></i><b class="xv"></b></div>
  <div class="dxax ddax">${tk.map(v=>`<span style="left:${(v/T*100).toFixed(2)}%">${fmtClock(v)}</span>`).join('')}</div>`;
}
/* cursore sul grafico Cardio: valori del minuto + stesso punto su mappa e grafici */
function crHover(e,pl){
  const v=S.D.crv;if(!v||!v.bs.length)return;const r=pl.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
  const k=Math.max(0,Math.min(v.bs.length-1,Math.floor(f*v.T/v.step))),h=v.H[k],l=v.z?.lo[k],u=v.z?.hi[k],p=v.sp[k],tc=v.sc?.[k],w5=v.w5?.[k];
  const xh=pl.querySelector('.xh'),xv=pl.querySelector('.xv');xh.style.left=(f*100)+'%';xh.style.display='block';xv.style.display='block';
  xv.innerHTML=`${fmtClock(k*60)}${l!=null?` · <span style="color:#16a34a">Z2 ${nf0.format(l)}–${nf0.format(u)} W</span>`:''}${p!=null?` · <span style="color:#7b4fd6">${nf0.format(p)} W</span>`:''}${w5!=null?` · <span style="color:#0d9488">${nf0.format(w5)} W a ${AE_REF} bpm</span>`:''} · <span style="color:#c8323c">${h==null?'—':nf0.format(h)} bpm</span>${tc!=null?` · <span style="color:#e07a1f">${nf1.format(tc)} °C</span>`:''}`;
  xv.style.left=f>.6?'auto':`calc(${f*100}% + 6px)`;xv.style.right=f>.6?`calc(${(1-f)*100}% + 6px)`:'auto';
  const raw=binSi(pl,e.clientX),D0=S.D.cache.get(actIdFromHash());if(raw==null||!D0?.bi)return;const D=dView(D0);
  let a=0;while(a+1<D.bi.length&&D.bi[a+1]<=raw)a++;const xs=D.x==='d'?D.xd:D.xt;
  dShow(D,a,(xs[a]-xs[0])/((xs[xs.length-1]-xs[0])||1));
}
/* grafici a minuti di movimento (disaccoppiamento, Cardio): dal punto toccato al campione e ritorno (per il punto fisso) */
function binPlot(pl){return pl.classList.contains('ddec')?S.D.dv:pl.classList.contains('crplot')?S.D.crv:null;}
function binSi(pl,cx){const v=binPlot(pl);if(!v?.bs?.length)return null;const r=pl.getBoundingClientRect(),f=Math.max(0,Math.min(1,(cx-r.left)/r.width)),N=v.bs.length;
  const k=Math.max(0,Math.min(N-1,Math.floor(v.step?f*v.T/v.step:f*N)));let j=k;while(j>0&&v.bs[j].i==null)j--;if(v.bs[j].i==null){j=k;while(j<N-1&&v.bs[j].i==null)j++;}
  return v.bs[j].i==null?null:v.off+v.bs[j].i;}
function binF(v,si){if(!v?.bs?.length||si<v.off)return null;let k=-1;for(let j=0;j<v.bs.length;j++){const b=v.bs[j];if(b.i==null)continue;if(v.off+b.i<=si)k=j;else break;}
  return k<0?null:Math.min(1,v.bs[k].t/v.T);}
$main.addEventListener('click',e=>{const pl=e.target.closest?.('.ddec,.crplot');if(!pl||Date.now()-(S.D.dragT||0)<400||S.D.selMode)return;
  const D0=S.D.cache.get(actIdFromHash());if(!D0?._a||pinAt(D0)!=null)return;const si=binSi(pl,e.clientX);if(si==null)return;S.D.pin={id:D0.id,si};pinRedraw();});
