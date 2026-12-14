function athCfg(date){
  const z=S.D.zones||{},a=S.D.ath||{};
  if(S.PR?.ftp?.length){const hz=S.PR.hrz?.length?hrzAt(date):null;const hz2=hz||(Array.isArray(a.hrz)&&a.hrz.length===5?a.hrz.map(Number):null);return {ftp:ftpAt(date),ftpFrom:'storico',hrz:hz2||[0,0,0,0,0],hrSet:!!hz2};}
  const ftp=Number(a.ftp)||Number(z.ftp)||null;
  let hrz=Array.isArray(a.hrz)&&a.hrz.length===5?a.hrz.map(Number):null;
  if(!hrz&&Array.isArray(z.heart_rate_zones)&&z.heart_rate_zones.length===5) hrz=z.heart_rate_zones.map(x=>Number(x.min)||0);
  return {ftp,ftpFrom:Number(a.ftp)?'app':Number(z.ftp)?'strava':null,hrz:hrz||[0,0,0,0,0],hrSet:!!hrz};
}
async function loadDetail(id){
  if(S.D.cache.has(id)||S.D.loading===id) return;
  if(!S.PMC){S.D.loading=id;await pmcLoad();S.D.loading=null;}
  if(String(id).startsWith('w_')){const w=S.H?.works.get(id);if(!w){return;}S.D.cache.set(id,buildDetail(id,w.s||{},{laps:[],calories:w.kcal}));render();return;}
  const uf=window.__ck?(String(id).startsWith('u_')?S.U.files.get(String(id)):fileFor(id)):null;
  if(uf){
    S.D.loading=id;S.D.err=null;render();
    try{const s=await blobGet('u:'+uf.id);let perf={laps:[]};
      /* REGOLA lap (02/12/2026, solo uscite da oggi): lap del file se ci sono; altrimenti quelli di Strava se l'uscita è su Strava; altrimenti nessuno */
      if(String(uf.start).slice(0,10)>='2026-12-02'){
        const tt=Array.isArray(s.time)?s.time:[],ti=q=>{let lo=0,hi=tt.length-1;while(lo<hi){const m=(lo+hi)>>1;if(tt[m]<q)lo=m+1;else hi=m;}return lo;};
        if(uf.laps?.length&&tt.length){perf={laps:uf.laps.map(l=>{const i0=ti(tt[0]+l.o);return {elapsed_time:l.el,moving_time:l.el,distance:l.dist,avg_speed:l.dist&&l.el?l.dist/l.el:null,avg_watts:l.w,avg_hr:l.hr,max_hr:l.mhr,avg_cadence:l.cad,start_index:i0,end_index:Math.max(i0,ti(tt[0]+l.o+l.el))};}),lapSrc:'file'};}
        else{const sid=uf.attach||uf.upl;if(sid&&S.mcp){try{const sp=await strava('get_activity_performance',{activity_id:sid});if(sp?.laps?.length)perf={laps:sp.laps,start:new Date(uf.start).toISOString()};}catch(e){if(isRate(e))throw e;}}}
      }
      if(S.D.zones===undefined&&S.mcp){try{S.D.zones=await strava('get_athlete_zones',{})||{};}catch(e){S.D.zones={};}}
      const D=buildDetail(id,s,perf);D.src='file';D.file=uf;S.D.cache.set(id,D);}
    catch(e){S.D.err={id,e:{code:'tool_error',message:'File non trovato'}};}
    S.D.loading=null;render();return;
  }
  if(String(id).startsWith('u_')) return;
  const kid=window.__ck&&S.K?.doc?(String(id).startsWith('k_')?String(id).slice(2):karooIdx().byStrava.get(String(id))):null;
  if(kid){
    S.D.loading=id;S.D.err=null;render();
    try{
      /* REGOLA: un'attività viene da UNA sola fonte. Karoo = dati e lap dal file FIT originale (intervals.icu).
         Se il file non c'è o non ha i lap → tutta l'attività da Strava (si va sotto). Solo se non è su Strava: dati di intervals.icu senza lap */
      const kOnly=String(id).startsWith('k_');let fit=null;
      let why=null;try{const x=parseAxs(await ivFile(kid));if(!x.laps?.length)why='nel file non ci sono lap';else if(!(x.rec?.length>10))why='nel file non ci sono i dati secondo per secondo';else fit=x;}catch(e){why=e?.message||'file non letto';}
      if(!fit&&!kOnly&&S.mcp) throw {code:'use_strava',why};
      let s,perf;
      if(fit){const F=fitStreams(fit);s=F.s;perf={laps:F.laps,start:F.start,lapSrc:'file del Karoo'};}
      else{s=await karooStreams(kid);perf={laps:[]};}
      if(!s.time||!s.time.length) throw {code:'tool_error'};
      try{const a=await iv(`/activity/${kid}`);perf.calories=a.calories;perf.average_watts=a.icu_average_watts||a.average_watts;}catch(e){}
      /* segmenti di Strava: messi per orario, poi tenuti solo se distanza, dislivello e watt del Karoo combaciano */
      let sp=null;if(fit&&!kOnly&&S.mcp){try{sp=await strava('get_activity_performance',{activity_id:id});}catch(e){}}
      if(sp?.segs?.length)perf.segs=sp.segs;
      if(S.D.zones===undefined&&S.mcp){try{S.D.zones=await strava('get_athlete_zones',{})||{};}catch(e){S.D.zones={};}}
      const D=buildDetail(id,s,perf);D.src='karoo';if(fit&&window.PMA)D.pm=PMA.pmOf([...fit.devs.values()]);D.lapSrc=perf.lapSrc||null;if(D.segs)D.segs=D.segs.filter(g=>segSync(D,g));
      S.D.cache.set(id,D);S.D.loading=null;render();return;
    }catch(e){S.D.loading=null;if(String(id).startsWith('k_')){S.D.err={id,e};render();return;}/* altrimenti: tutta l'attività da Strava */S.D.why=S.D.why||{};S.D.why[id]=e?.why||(e?.code==='use_strava'?null:'errore: '+(e?.message||e?.code||'?'));}
  }
  if(!S.mcp){S.D.err={id,e:{code:'no_mcp'}};render();return;}
  S.D.loading=id;S.D.err=null;render();
  try{
    const ST=['time','distance','location','altitude','velocity_smooth','heart_rate','cadence','watts','temp','moving'];
    let s;
    try{s=await strava('get_activity_streams',{activity_id:id,streams:ST});}
    catch(e){if(isRate(e)||e?.code==='no_mcp'||needsOk(e))throw e;s=await strava('get_activity_streams',{activity_id:id,streams:ST,resolution:4000});}
    let perf=null;try{perf=await strava('get_activity_performance',{activity_id:id});}catch(e){if(isRate(e))throw e;}
    if(S.D.zones===undefined){try{S.D.zones=await strava('get_athlete_zones',{})||{};}catch(e){if(isRate(e))throw e;S.D.zones={};}}
    {const D=buildDetail(id,s||{},perf);if(D.laps?.length){const why=!kid?(window.__ck?(S.K?.doc?'uscita non trovata tra quelle del Karoo':'elenco del Karoo non ancora caricato'):null):S.D.why?.[id];D.lapSrc='Strava'+(D.lapClock?' (per orario)':'')+(why?` · file del Karoo non usato: ${why}`:'');}if(!kid)D.kMiss=1;S.D.cache.set(id,D);}
    if(S.D.cache.size>8) S.D.cache.delete(S.D.cache.keys().next().value);
  }catch(e){S.D.err={id,e};}
  S.D.loading=null;render();
}
function buildDetail(id,s,perf){
  const s0=s;[s,perf]=pmcApply(id,s,perf);
  const t=Array.isArray(s.time)?s.time.map(Number):[];const n=t.length;
  const arr=k=>Array.isArray(s[k])&&s[k].length===n?s[k]:null;
  const lrb=arr('left_right_balance'),dist=arr('distance'),alt=arr('altitude'),vel=arr('velocity_smooth'),hr=arr('heart_rate'),cad=arr('cadence'),w=arr('watts'),tmp=arr('temp'),mov=arr('moving'),loc=arr('location');
  const it=actItem(id);
  const D={_s:s,_s0:s0,pmc:pmcGet(id),id,n,perf,hasW:!!(w&&w.some(v=>v>0)),hasHR:!!(hr&&hr.some(v=>v>0))};
  if(!n) return D;
  const dt=i=>i+1<n?Math.min(Math.max(t[i+1]-t[i],0),5):1;
  /* tempo in movimento */
  let movT=0;for(let i=0;i<n;i++) if(!mov||mov[i]) movT+=dt(i);
  D.elapsed=t[n-1]-t[0];D.moving=it?.[4]||movT;
  D.dist=dist?dist[n-1]:it?.[3]||0;
  D.avgSpd=D.moving?D.dist/D.moving*3.6:null;
  D.maxSpd=vel?Math.max(...vel.filter(v=>v!=null))*3.6:null;
  const stat=(a,nz)=>{if(!a)return null;let sw=0,sv=0,mn=Infinity,mx=-Infinity;for(let i=0;i<n;i++){const v=a[i];if(v==null||(nz&&!(v>0)))continue;const d=dt(i);sw+=d;sv+=v*d;if(v<mn)mn=v;if(v>mx)mx=v;}return sw?{avg:sv/sw,min:mn,max:mx}:null;};
  D.hr=stat(hr,true);D.cad=stat(cad,true);D.lrb=stat(lrb,true);D.tmp=stat(tmp,false);D.alt=stat(alt,false);
  D.gain=it?.[5]??null;
  if(alt){let up=0;for(let i=1;i<n;i++){const d=alt[i]-alt[i-1];if(d>0)up+=d;}if(D.gain==null)D.gain=Math.round(up);D.loss=descentFrom(alt,D.gain);}
  /* potenza a 1 Hz */
  if(D.hasW){
    const N=Math.round(t[n-1])+1,p=new Float64Array(N);
    for(let i=0;i<n;i++){const ti=Math.round(t[i]);if(ti<0||ti>=N)continue;const v=Number(w[i])||0;p[ti]=v;const g=i+1<n?Math.round(t[i+1])-ti:1;if(g>1&&g<=5)for(let k=1;k<g&&ti+k<N;k++)p[ti+k]=v;}
    let sum=0,mx=0,mv=0;for(let i=0;i<N;i++){sum+=p[i];if(p[i]>mx)mx=p[i];}
    let cnt=0;for(let i=0;i<n;i++){if(!mov||mov[i]){mv+=Number(w[i])||0;cnt++;}}
    D.pAvg=perf?.average_watts>0?perf.average_watts:(cnt?mv/cnt:sum/N);D.pMax=mx;D.kj=sum/1000;
    if(N>=30){let acc=0,s4=0,c=0;for(let i=0;i<N;i++){acc+=p[i];if(i>=30)acc-=p[i-30];if(i>=29){const r=acc/30;s4+=r*r*r*r;c++;}}D.np=Math.pow(s4/c,.25);}
    D.curve=curveFrom(w,t);
  }
  /* zone */
  D.date=(it?.[1]||'').slice(0,10)||today();const cfg=athCfg(D.date);D.cfgKey=JSON.stringify(cfg);
  if(D.hasHR&&cfg.hrSet){const z=[0,0,0,0,0];for(let i=0;i<n;i++){const v=hr[i];if(!(v>0))continue;let k=-1;for(let q=4;q>=0;q--)if(v>=cfg.hrz[q]){k=q;break;}if(k>=0)z[k]+=dt(i);}D.hrZ=z;}
  if(D.hasW&&cfg.ftp){const lim=[.55,.75,.9,1.05,1.2,1.5].map(x=>x*cfg.ftp),z=[0,0,0,0,0,0,0];for(let i=0;i<n;i++){const v=Number(w[i])||0;let k=0;while(k<6&&v>lim[k])k++;z[k]+=dt(i);}D.pZ=z;}
  /* disaccoppiamento cardio (come intervals.icu) */
  D.dec=decoupling(t,hr,D.hasW?w:null,vel,mov,dt);
  /* giri */
  /* lap di Strava messi per orario (inizio del lap + durata, dalla stessa attività Strava), non per numero di campione */
  const T0L=perf?.start?Date.parse(perf.start):NaN,tiL=x=>{let lo=0,hi=n-1;while(lo<hi){const m=(lo+hi)>>1;if(t[m]<x)lo=m+1;else hi=m;}return lo;};
  if(n&&perf?.laps?.length&&!perf.lapSrc){const clk=isFinite(T0L)&&perf.laps.every(l=>l.start_date);let c=0;/* senza orario: somma delle durate (come la colonna «Cumulato») */
    perf={...perf,lapClock:1,laps:perf.laps.map(l=>{const e=+l.elapsed_time||0,o=clk?(Date.parse(l.start_date)-T0L)/1000:c;c=o+e;const i0=tiL(t[0]+o);return {...l,start_index:i0,end_index:Math.max(i0,tiL(t[0]+o+e))};})};}
  D.lapClock=!!perf?.lapClock;
  D.laps=(perf?.laps||[]).map(l=>{let dn=null;if(alt&&l.end_index>l.start_index){let up=0,d=0;for(let i=l.start_index+1;i<=Math.min(l.end_index,n-1);i++){const x=alt[i]-alt[i-1];if(x>0)up+=x;else d-=x;}dn=Math.round(d);}return {...l,dn};});
  const grd=dist&&alt?gradeArray(dist,alt):null;D.grdArr=grd;
  /* pendenza massima: salita su 15 m di strada, discesa su 40 m (in discesa si va forte: pochi punti) */
  if(dist&&alt){const gx=(W,up)=>{let best=null,j=0;for(let i=0;i<n;i++){if(alt[i]==null||dist[i]==null)continue;if(j<i)j=i;while(j<n&&(dist[j]==null||dist[j]-dist[i]<W))j++;if(j>=n)break;const L=dist[j]-dist[i];if(L>W*1.6||alt[j]==null)continue;const g=(alt[j]-alt[i])/L*100;if(best==null||(up?g>best:g<best))best=g;}return best;};
    const up=gx(15,true),dn=gx(40,false);D.gMax=up>0?up:null;D.gMin=dn<0?dn:null;}
  D.climbs=dist&&alt?findClimbs(t,dist,alt,w,hr):[];
  /* discese (solo MTB): stesso metodo delle salite sulla quota capovolta */
  D.descents=(it?.[2]==='MountainBikeRide'||it?.[2]==='EMountainBikeRide')&&dist&&alt?findClimbs(t,dist,alt.map(a=>a==null?null:-a),w,hr):null;
  /* segmenti Strava dell'uscita: punto di inizio/fine trovato dall'ora (vale anche con stream ridotti) */
  if(perf?.segs?.length){const T0=perf.start?Date.parse(perf.start):NaN,ti=x=>{let lo=0,hi=n-1;while(lo<hi){const m=(lo+hi)>>1;if(t[m]<x)lo=m+1;else hi=m;}return lo;};
    D.segs=perf.segs.map(g=>{let i0=g.si,i1=g.ei;if(isFinite(T0)&&g.start){const o=(Date.parse(g.start)-T0)/1000;i0=ti(t[0]+o);i1=ti(t[0]+o+(g.el||0));}
      i0=Math.max(0,Math.min(n-1,i0|0));i1=Math.max(i0,Math.min(n-1,i1|0));return {...g,i0,i1,km0:dist?dist[i0]/1000:null};}).filter(g=>g.i1>g.i0).sort((a,b)=>a.i0-b.i0);}
  /* serie per i grafici: ~700 punti */
  D._a={t,dist,alt,grd,vel,hr,cad,w,lrb,tmp,mov};
  Object.assign(D,dSeries(D,0,n-1));
  D.avg={alt:D.alt?.avg,spd:D.avgSpd,hr:D.hr?.avg,cad:D.cad?.avg,w:D.pAvg,lrb:D.lrb?.avg,tmp:D.tmp?.avg};
  /* percorso */
  if(loc){/* punti dove la strada curva (polyIdx) + uno ogni n/900 campioni per i colori */
    const V=[];for(let i=0;i<n;i++){const l=loc[i];if(Array.isArray(l)&&l.length===2&&isFinite(l[0])&&isFinite(l[1])&&(l[0]||l[1]))V.push(i);}
    const step=Math.max(1,Math.floor(n/900)),keep=new Set(polyIdx(V.map(i=>loc[i])).map(k=>V[k]));V.forEach((i,k)=>{if(k%step===0)keep.add(i);});
    const ks=[...keep].sort((a,b)=>a-b),pts=ks.map((i,j)=>{let pw=null;if(w){const e=j+1<ks.length?ks[j+1]:i+1;let sv=0,c=0;for(let q=i;q<e;q++){sv+=Number(w[q])||0;c++;}pw=c?sv/c:null;}return [loc[i][0],loc[i][1],pw,i];});
    D.route=pts.length>1?pts:null;}
  return D;
}
/* Disaccoppiamento cardio (aerobic decoupling) come su intervals.icu:
   si divide il tempo in movimento in due metà uguali; per ognuna rapporto = potenza media / FC media
   (senza potenza: velocità media / FC media). Disaccoppiamento = (rapporto 1ª metà − rapporto 2ª metà) / rapporto 1ª metà. */
/* serie per i grafici (~700 punti) dal campione i0 al campione i1: tutta l'uscita o solo il tratto ingrandito */
function dSeries(D,i0,i1){
  const A=D._a,t=A.t,dist=A.dist,m=i1-i0+1,B=Math.max(1,Math.min(700,m)),xt=[],xd=[],bi=[],ser={alt:[],grd:[],spd:[],hr:[],cad:[],w:[],lrb:[],tmp:[],gear:[]};
  const src={alt:A.alt,grd:A.grd,spd:A.vel,hr:A.hr,cad:A.cad,w:A.w,lrb:A.lrb,tmp:A.tmp,gear:A.gear},mul={spd:3.6};
  for(let b=0;b<B;b++){
    const j0=i0+Math.floor(b*m/B),j1=Math.max(j0+1,i0+Math.floor((b+1)*m/B));
    bi.push(j0);xt.push(t[j0]-t[0]);xd.push(dist?(dist[j0]||0)/1000:null);
    for(const k of Object.keys(ser)){const a=src[k];if(!a){ser[k]=null;continue;}let sv=0,c=0;for(let i=j0;i<j1;i++){const v=a[i];if(v==null||Number.isNaN(v))continue;if((k==='hr'||k==='cad'||k==='lrb')&&!(v>0))continue;sv+=Number(v);c++;}ser[k].push(c?sv/c*(mul[k]||1):null);}
  }
  return {xt,xd:dist?xd:null,ser,bi};
}
function decoupling(t,hr,w,vel,mov,dt){
  const n=t.length,out=w||vel;if(!hr||!out||n<2)return null;
  const ok=i=>(!mov||mov[i])&&hr[i]>0&&out[i]!=null&&!Number.isNaN(Number(out[i]));
  let tot=0;for(let i=0;i<n;i++)if(ok(i))tot+=dt(i);
  if(tot<600)return null;
  const mul=w?1:3.6,B=Math.max(20,Math.min(150,Math.round(tot/60))),bw=tot/B;
  const half=[{o:0,h:0,s:0},{o:0,h:0,s:0}],bin=[...Array(B)].map(()=>({o:0,h:0,s:0,t:0}));
  let cum=0;
  for(let i=0;i<n;i++){if(!ok(i))continue;const d=dt(i),o=Number(out[i])*mul,h=Number(hr[i]);
    const x=half[cum+d/2<tot/2?0:1];x.o+=o*d;x.h+=h*d;x.s+=d;
    const b=bin[Math.min(B-1,Math.floor(cum/bw))];if(!b.s)b.i=i;b.o+=o*d;b.h+=h*d;b.s+=d;cum+=d;}
  const r=half.map(x=>({s:x.s,o:x.s?x.o/x.s:null,h:x.s?x.h/x.s:null,ef:x.h?x.o/x.h:null}));
  if(!(r[0].ef>0)||!(r[1].ef>0))return null;
  return {pw:!!w,tot,half:r,pct:(r[0].ef-r[1].ef)/r[0].ef*100,ef:half[0].h+half[1].h?(half[0].o+half[1].o)/(half[0].h+half[1].h):null,
    bins:bin.map((b,i)=>({t:(i+.5)*bw,i:b.i,o:b.s?b.o/b.s:null,h:b.s?b.h/b.s:null}))};
}
const DCH=[['alt','Quota','m','#3f9b52'],['grd','Pendenza','%','#64748b'],['spd','Velocità','km/h','#2f7fd0'],['hr','Frequenza cardiaca','bpm','#c8323c'],['cad','Cadenza pedalata','rpm','#e07a1f'],['w','Potenza','W','#7b4fd6'],['lrb','Bilanciamento S/D','% sinistra','#d946ef'],['tmp','Temperatura','°C','#8a8f94'],['gear','Rapporto','','#0d9488']];
const dFmt=(k,v)=>v==null?'—':k==='gear'?nf2.format(v):k==='spd'||k==='grd'?nf1.format(v):k==='tmp'?nf1.format(v):nf0.format(v);
function niceTicks(lo,hi,cnt){const r=(hi-lo)/cnt||1,m=10**Math.floor(Math.log10(r)),f=r/m,st=(f<=1?1:f<=2?2:f<=5?5:10)*m,out=[];for(let v=Math.ceil(lo/st)*st;v<=hi+1e-9;v+=st)out.push(v);return out;}
/* media del grafico (pendenza: media dei valori mostrati) */
function dAvg(D,k){if(D.avg[k]!=null||k!=='grd')return D.avg[k];const v=(D.ser.grd||[]).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;}
function dchart(D,k,label,unit,color){
  const ys=D.ser[k];if(!ys||!ys.some(v=>v!=null&&(k==='alt'||k==='tmp'||k==='grd'||v>0))) return '';
  const freeLo=k==='alt'||k==='tmp'||k==='lrb'||k==='grd';
  const xs=D.x==='d'?D.xd:D.xt,x0=xs[0]||0,xmax=(xs[xs.length-1]-x0)||1;
  const CB=cmpOn(D),yb=CB?.ser?.[k]||null;
  let mn=Infinity,mx=-Infinity;[ys,yb||[]].forEach(a=>a.forEach(v=>{if(v!=null){if(v<mn)mn=v;if(v>mx)mx=v;}}));
  let lo=freeLo?mn:0,hi=mx;if(hi-lo<1){hi+=1;lo-=freeLo?1:0;}
  const padv=(hi-lo)*.08;hi+=padv;if(freeLo)lo-=padv;
  const W=1000,H=120,X=i=>((xs[i]-x0)/xmax*W).toFixed(1),Y=v=>(H-(v-lo)/(hi-lo)*H).toFixed(1);
  let d='',ln='',seg=[];const BL=k==='grd'&&lo<0&&hi>0?Y(0):H;
  const fl=()=>{if(!seg.length)return;const q=smoothPts(seg);d+=smoothArea(q,BL);ln+=smoothPath(q);seg=[];};
  ys.forEach((v,i)=>{if(v==null){fl();return;}seg.push([+X(i),+Y(v)]);});fl();
  let lb='';if(yb){let sg=[];const f2=()=>{if(sg.length)lb+=smoothPath(smoothPts(sg));sg=[];};yb.forEach((v,i)=>{if(v==null||(!freeLo&&!(v>0)&&k!=='w')){f2();return;}sg.push([+X(i),+Y(v)]);});f2();}
  const avb=yb?cmpAvg(yb.filter(v=>freeLo||k==='w'||v>0)):null;
  const gid='dg'+k+(S.D.gn=(S.D.gn||0)+1);
  const av=dAvg(D,k),yt=niceTicks(lo,hi,3);
  return `<div class="dch"><div class="dch-h"><span class="dot" style="background:${color}"></span><b>${label}</b><span class="dch-avg">${av!=null?`Media: ${dFmt(k,av)} ${unit}`:''}${k==='spd'&&D.maxSpd>0?` · <b>Max: ${dFmt(k,D.maxSpd)} ${unit}</b>`:''}${avb!=null?` · <span title="${esc(CB.name)}">- - - ${esc(CB.lb)}: ${dFmt(k,avb)}${av!=null?' ('+cmpSg(av-avb,x=>dFmt(k,x))+')':''}</span>`:''}</span></div>
  <div class="dplot" data-dk="${k}" data-unit="${unit}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
  ${yt.map(v=>`<line x1="0" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join('')}
  <defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".42"/><stop offset="1" stop-color="${color}" stop-opacity=".04"/></linearGradient></defs>
  <path d="${d}" fill="url(#${gid})"/><path d="${ln}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  ${av!=null?`<line x1="0" x2="${W}" y1="${Y(av)}" y2="${Y(av)}" class="davg"/>`:''}${lb?`<path d="${lb}" fill="none" stroke="var(--ink)" stroke-opacity=".6" stroke-width="1.8" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`:''}</svg>
  ${yt.map(v=>`<span class="yl" style="top:${(Y(v)/H*100).toFixed(1)}%">${dFmt(k,v)}</span>`).join('')}${dMinMax(ys,k,unit,color,freeLo,X,Y,W,H)}
  <i class="xh"></i><b class="xv"></b></div></div>`;
}
/* punto più basso e più alto del grafico (valori mostrati; per cardio/cadenza/potenza/velocità il minimo è il più basso sopra 0) */
function dMinMax(ys,k,unit,color,freeLo,X,Y,W,H){
  let a=-1,b=-1;ys.forEach((v,i)=>{if(v==null||(!freeLo&&!(v>0)))return;if(a<0||v<ys[a])a=i;if(b<0||v>ys[b])b=i;});
  if(a<0||a===b)return '';
  const pt=(i,up)=>{const l=+X(i)/W*100,t=+Y(ys[i])/H*100,tx=l>80?'calc(-100% - 9px)':'9px';
    return `<i class="dmm" style="left:${l.toFixed(2)}%;top:${t.toFixed(2)}%;background:${color}"></i><span class="dmml ${up?'up':'dn'}" style="left:${l.toFixed(2)}%;top:${t.toFixed(2)}%;--tx:${tx}">${up?'Max':'Min'} ${dFmt(k,ys[i])}${unit&&unit.length<5?' '+unit:''}</span>`;};
  return pt(a,false)+pt(b,true);
}
/* grafici sovrapposti: tutti quelli scelti in un solo riquadro, ognuno con la sua scala */
function dchartOv(D,list){
  const xs=D.x==='d'?D.xd:D.xt,x0=xs[0]||0,xmax=(xs[xs.length-1]-x0)||1;
  const W=1000,H=240,X=i=>((xs[i]-x0)/xmax*W).toFixed(1);let body='',lab='',leg='';const CB=cmpOn(D);
  list.forEach(([k,label,unit,color],n)=>{
    /* come Garmin: ogni linea usa tutta l'altezza, dal suo minimo al suo massimo (punte estreme tagliate all'1%) */
    const ys=D.ser[k],full=k==='alt'||k==='grd'||k==='tmp';
    const vs=ys.filter(v=>v!=null&&(full||k==='lrb'||v>0)).sort((a,b)=>a-b);if(!vs.length)return;
    const q=f=>vs[Math.min(vs.length-1,Math.max(0,Math.round(f*(vs.length-1))))];
    let lo,hi;
    if(k==='alt'){lo=vs[0];hi=vs[vs.length-1];if(hi-lo<1){hi+=.5;lo-=.5;}const padv=(hi-lo)*.04;hi+=padv;lo-=padv;}
    else{/* le altre: la media (dell'uscita o del tratto scelto) a metà altezza, il massimo in cima */
      const c=D.avg[k]!=null?D.avg[k]:vs.reduce((a,b)=>a+b,0)/vs.length;hi=Math.max(vs[vs.length-1],c+.5);lo=2*c-hi;}
    const Y=v=>(H-(Math.max(lo,Math.min(hi,v))-lo)/(hi-lo)*H).toFixed(1);
    let d='',ln='',seg=[];const area=k==='alt';
    const fl=()=>{if(!seg.length)return;const q=smoothPts(seg);if(area)d+=smoothArea(q,H);ln+=smoothPath(q);seg=[];};
    ys.forEach((v,i)=>{if(v==null){fl();return;}seg.push([+X(i),+Y(v)]);});fl();
    if(area){const gid='dgo'+(S.D.gn=(S.D.gn||0)+1);body=`<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity=".04"/></linearGradient></defs><path d="${d}" fill="url(#${gid})"/>`+body;}
    body+=`<path d="${ln}" fill="none" stroke="${color}" stroke-width="${area?1.6:1.8}" stroke-opacity="${area?.8:.95}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    {const yb=CB?.ser?.[k];if(yb){let lb='',sg=[];const f2=()=>{if(sg.length)lb+=smoothPath(smoothPts(sg));sg=[];};yb.forEach((v,i)=>{if(v==null){f2();return;}sg.push([+X(i),+Y(v)]);});f2();if(lb)body+=`<path d="${lb}" fill="none" stroke="${color}" stroke-width="1.5" stroke-opacity=".7" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`;}}
    if(n<2){const yt=niceTicks(lo,hi,4).filter(v=>v>=lo&&v<=hi&&(full||k==='lrb'||v>=0));
      if(!n)lab=[0,.25,.5,.75,1].map(f=>`<line x1="0" x2="${W}" y1="${f*H}" y2="${f*H}" class="dgl"/>`).join('')+'@@YL@@';
      lab+=yt.map(v=>`<span class="${n?'yr':'yl'}" style="top:${(Y(v)/H*100).toFixed(1)}%;color:${color}">${dFmt(k,v)}</span>`).join('');}
    const av=dAvg(D,k);leg+=`<span class="dovl"><i style="background:${color}"></i>${label}${av!=null?` <em>media ${dFmt(k,av)}${unit?' '+unit:''}</em>`:''}</span>`;
  });
  const [gl,yl]=lab.split('@@YL@@');
  if(CB)leg+=`<span class="dovl">- - - ${esc(CB.lb)}</span>`;
  return `<div class="dch"><div class="dch-h dovh">${leg}</div>
  <div class="dplot dovp" data-ov="${list.map(c=>c[0]).join(',')}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${gl}${body}</svg>${yl}
  <i class="xh"></i><b class="xv"></b></div></div>`;
}
function xAxis(D){
  const xs=D.x==='d'?D.xd:D.xt,x0=xs[0]||0,x1=xs[xs.length-1]||1,xmax=(x1-x0)||1;
  const tk=D.x==='d'?niceTicks(x0,x1,6).filter(v=>v>=x0&&v<=x1):(()=>{const st=[5,10,15,30,60,120,300,600,900,1200,1800,3600,5400,7200].find(s=>xmax/s<=7)||10800;const o=[];for(let v=Math.ceil(x0/st)*st;v<=x1;v+=st)o.push(v);return o;})();
  return `<div class="dxax">${tk.map(v=>`<span style="left:${((v-x0)/xmax*100).toFixed(2)}%">${D.x==='d'?nf1.format(v)+' km':fmtClock(v)}</span>`).join('')}</div>`;
}
let MW=900,MH=360;const TS=256;
function mapDims(){
  if(S.D.full){const f=document.querySelector('.dmap.full .dmapf');MW=innerWidth;MH=Math.max(200,innerHeight-(f?f.offsetHeight:70));return;}
  const cw=$main.clientWidth||900;
  if(/^(uscita|analisi)$/.test(route())){/* mappa grande con il pannello a lato (pc) o fissa in alto (telefono) */
    if(mwLand()){const side=Math.round(cw*.42);MW=Math.max(280,cw-side-10);MH=Math.max(200,innerHeight-16);return;}
    if(mwWide()){const side=Math.round(Math.min(470,Math.max(340,cw*.3)));MW=Math.max(400,cw-side-16);MH=Math.round(Math.min(900,Math.max(420,innerHeight-150)));return;}
    if(S.D.mwFs){MW=Math.max(280,innerWidth);MH=Math.round(Math.max(170,innerHeight*.36));return;}
    MW=Math.max(280,cw-2);MH=Math.round(Math.max(190,Math.min(innerHeight*.36,MW*.8)));return;}
  const w=Math.max(280,Math.round(cw-2));MW=w;MH=Math.round(Math.min(400,Math.max(240,w*.5)));
}
const mX=(lng,z)=>(lng+180)/360*TS*2**z,mY=(lat,z)=>{const s=Math.sin(lat*Math.PI/180);return (.5-Math.log((1+s)/(1-s))/(4*Math.PI))*TS*2**z;};
function mapFit(D){
  const P=D.route,ML=MAPS[S.D.map]||MAPS.std;
  let la0=Infinity,la1=-Infinity,lo0=Infinity,lo1=-Infinity;P.forEach(([a,b])=>{la0=Math.min(la0,a);la1=Math.max(la1,a);lo0=Math.min(lo0,b);lo1=Math.max(lo1,b);});
  let z=Math.min(16,ML.max);while(z>2&&(mX(lo1,z)-mX(lo0,z)>MW-40||mY(la0,z)-mY(la1,z)>MH-40))z--;
  return {id:D.id,z,cx:(mX(lo0,z)+mX(lo1,z))/2,cy:(mY(la0,z)+mY(la1,z))/2};
}
function mapView(D){if(!S.D.mv||S.D.mv.id!==D.id)S.D.mv=mapFit(D);return S.D.mv;}
function mapInner(D){
  const P=D.route,ML=MAPS[S.D.map]||MAPS.std,v=mapView(D);
  if(v.z>ML.max){const f=2**(ML.max-v.z);v.z=ML.max;v.cx*=f;v.cy*=f;}
  const z=v.z,ox=v.cx-MW/2,oy=v.cy-MH/2,n2=2**z;
  let tiles='';
  for(let tx=Math.floor(ox/TS);tx<=Math.floor((ox+MW)/TS);tx++)for(let ty=Math.floor(oy/TS);ty<=Math.floor((oy+MH)/TS);ty++){
    if(ty<0||ty>=n2)continue;const wx=((tx%n2)+n2)%n2;
    tiles+=`<image href="${ML.u(z,wx,ty)}" x="${(tx*TS-ox).toFixed(1)}" y="${(ty*TS-oy).toFixed(1)}" width="${TS}" height="${TS}" onerror="this.remove()"/>`;}
  const mc=mapColor(D),vals=mc?P.map(p=>mc.val(p)):null,col=mc?mc.col:null;const pws=vals?vals.filter(v=>v!=null):[];
  const xy=p=>[(mX(p[1],z)-ox).toFixed(1),(mY(p[0],z)-oy).toFixed(1)];
  const pts=P.map(xy);
  let segs='';
  const hl=S.D.mhl&&mc&&mc.k===S.D.mhl.k&&S.D.mhl.c!=null?S.D.mhl.c:null;let glow='';const rg=hl==null?mwRange(D):null,hi=hl!=null||!!rg;let marks='';
  if(pws.length&&hl!=null){/* una sola voce di fondo/strada: lei colorata e luminosa, il resto grigio chiaro */
    let on='',off='';for(let i=1;i<P.length;i++){const l=`<line x1="${pts[i-1][0]}" y1="${pts[i-1][1]}" x2="${pts[i][0]}" y2="${pts[i][1]}"/>`;if(vals[i]===hl)on+=l;else off+=l;}
    const c=col(hl);segs=`<g stroke="#9ca3af" stroke-opacity=".55">${off}</g><g stroke="${c}">${on}</g>`;
    glow=`<g stroke="${c}" stroke-opacity=".55" stroke-width="16" stroke-linecap="round" filter="url(#mglow)">${on}</g><g stroke="#fff" stroke-width="10" stroke-linecap="round">${on}</g>`;}
  else if(rg){/* un segmento o una salita scelti nell'elenco: lui luminoso, il resto grigio chiaro */
    /* salita: ogni tratto colorato con la sua pendenza (sfumata), anche il bagliore */
    const gc=rg.gr?.length?i=>gradeColorS(climbGradeAt(rg.gr,(P[i-1][3]+P[i][3])/2)):null;
    let on='',off='',onG='';for(let i=1;i<P.length;i++){const xy4=`x1="${pts[i-1][0]}" y1="${pts[i-1][1]}" x2="${pts[i][0]}" y2="${pts[i][1]}"`;if(P[i][3]>=rg.i0&&P[i-1][3]<=rg.i1){if(gc){const c=gc(i);on+=`<line ${xy4} stroke="${c}"/>`;onG+=`<line ${xy4} stroke="${c}"/>`;}else on+=`<line ${xy4}/>`;}else off+=`<line ${xy4}/>`;}
    segs=`<g stroke="#9ca3af" stroke-opacity=".55">${off}</g><g stroke="${rg.c}">${on}</g>`;
    glow=`<g stroke="${rg.c}" stroke-opacity=".55" stroke-width="16" stroke-linecap="round" filter="url(#mglow)">${gc?onG:on}</g><g stroke="#fff" stroke-width="10" stroke-linecap="round">${gc?on.replace(/ stroke="[^"]*"/g,''):on}</g>`;
    const ends=[P.findIndex(p=>p[3]>=rg.i0),(()=>{let j=-1;P.forEach((p,i)=>{if(p[3]<=rg.i1)j=i;});return j;})()];
    marks=ends.filter(j=>j>=0).map((j,q)=>`<circle cx="${pts[j][0]}" cy="${pts[j][1]}" r="5" fill="${q?'#111':'#fff'}" stroke="${rg.c}" stroke-width="2.5"/>`).join('');}
  else if(pws.length){for(let i=1;i<P.length;i++)segs+=`<line x1="${pts[i-1][0]}" y1="${pts[i-1][1]}" x2="${pts[i][0]}" y2="${pts[i][1]}" stroke="${vals[i]==null?'var(--accent)':col(vals[i])}"/>`;}
  else segs=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" stroke="var(--accent)" fill="none"/>`;
  const sw=z>=15?5:4;
  let halo='';const zz=S.D.zoom&&S.D.zoom.id===D.id&&/^(uscita|analisi)$/.test(route())?S.D.zoom:null,cs=zz&&!rg?zz:null;
  if(cs){const cp=pts.filter((q,i)=>P[i][3]>=cs.i0&&P[i][3]<=cs.i1);if(cp.length>1)halo=`<polyline points="${cp.map(q=>q.join(',')).join(' ')}" stroke="#111" stroke-opacity=".55" stroke-width="${sw+10}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;}
  const under=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" stroke="#fff" stroke-opacity=".85" stroke-width="${sw+3}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  const s=pts[0],e=pts[pts.length-1];
  const CBm=route()==='uscita'?cmpB(D):null,trk=CBm?.route?.length>1?(S.D.cmpTrk||'ab'):'a';
  const ovl=simOvlSvg(D,xy,sw);let bln='';if(trk!=='a'){const bp=CBm.route.map(xy),bs=bp.map(p=>p.join(',')).join(' '),b0=bp[0],b1=bp[bp.length-1];
    bln=`<polyline points="${bs}" stroke="#fff" stroke-opacity=".85" stroke-width="${sw+3}" fill="none" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${bs}" stroke="#7c3aed" stroke-width="${sw}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${b0[0]}" cy="${b0[1]}" r="5" fill="#2e9e4f" stroke="#7c3aed" stroke-width="2"/><circle cx="${b1[0]}" cy="${b1[1]}" r="5" fill="#c8323c" stroke="#7c3aed" stroke-width="2"/>`;}
  if(trk==='ab'&&!hi)segs=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" stroke="#e8590c" fill="none" stroke-linejoin="round"/>`;
  if(trk==='b')return `<defs><filter id="mglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs><rect width="${MW}" height="${MH}" class="dmapbg"/>${tiles}${ovl}${bln}${mapPinSvg(D,z,ox,oy)}<g id="dmapcur2" style="display:none"><circle r="9" fill="#fff" fill-opacity=".9" stroke="#7c3aed" stroke-width="3"/><circle r="3" fill="#7c3aed"/></g><g id="dmapcur" style="display:none"><circle r="9" fill="#fff" fill-opacity=".9" stroke="#111" stroke-width="3"/><circle r="3" fill="#111"/><g transform="translate(14,-14)"><rect id="dmaplbg" x="0" y="-15" rx="6" height="22" width="120" fill="#111" fill-opacity=".85"/><text id="dmaplbl" x="7" y="0" fill="#fff" font-size="12.5" font-weight="700" font-family="system-ui"></text></g></g>`;
  return `<defs><filter id="mglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter></defs><rect width="${MW}" height="${MH}" class="dmapbg"/>${tiles}${ovl}${halo}${hi?'':under}${glow}<g stroke-width="${hi?sw+1:sw}" stroke-linecap="round">${segs}</g>${marks}
  <circle cx="${s[0]}" cy="${s[1]}" r="6" fill="#2e9e4f" stroke="#fff" stroke-width="2"/><circle cx="${e[0]}" cy="${e[1]}" r="6" fill="#c8323c" stroke="#fff" stroke-width="2"/>${bln}
  ${D.windPts&&S.AN.rainLayer?(()=>{const mpp=156543.03*Math.cos(v.cy?D.route[0][0]*Math.PI/180:0)/2**z,R=Math.max(14,(D.wxStep||3000)*0.75/mpp);
    return `<g class="rainl">${D.windPts.map(r=>{const p=r.pp??(r.pr>0?60:0);if(p<30&&!(r.pr>0.1))return '';const x=mX(r.lon,z)-ox,y=mY(r.lat,z)-oy;return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${R.toFixed(1)}" fill="#1d4ed8" fill-opacity="${(0.12+0.4*Math.min(100,p)/100).toFixed(2)}"/>`;}).join('')}</g>`;})():''}
  ${D.windPts&&!(D.id==='analisi'&&S.AN.noWind)?D.windPts.map(r=>{const x=mX(r.lon,z)-ox,y=mY(r.lat,z)-oy;if(x<-20||y<-20||x>MW+20||y>MH+20)return '';return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><circle r="13" fill="#fff" fill-opacity=".92" stroke="#111" stroke-width="1"/><g transform="rotate(${(r.wd+180)%360})"><path d="M0,-9 L5.5,5 L0,2 L-5.5,5Z" fill="#111"/></g><text y="25" text-anchor="middle" font-size="11" font-weight="700" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${Math.round(r.ws)}</text></g>`;}).join(''):''}
  ${mapPinSvg(D,z,ox,oy)}<g id="dmapcur2" style="display:none"><circle r="9" fill="#fff" fill-opacity=".9" stroke="#7c3aed" stroke-width="3"/><circle r="3" fill="#7c3aed"/></g><g id="dmapcur" style="display:none"><circle r="9" fill="#fff" fill-opacity=".9" stroke="#111" stroke-width="3"/><circle r="3" fill="#111"/><g transform="translate(14,-14)"><rect id="dmaplbg" x="0" y="-15" rx="6" height="22" width="120" fill="#111" fill-opacity=".85"/><text id="dmaplbl" x="7" y="0" fill="#fff" font-size="12.5" font-weight="700" font-family="system-ui"></text></g></g>`;
}
/* colore del percorso: potenza, velocità, quota, pendenza, temperatura */
const MCOL={gear:['Rapporto','',null],ring:['Corona','',null],wind:['Vento','km/h',null],rain:['Pioggia','%',null],surf:['Fondo','',null],way:['Strada','',null],w:['Potenza','W','watts'],spd:['Velocità','km/h','velocity_smooth'],alt:['Quota','m','altitude'],grd:['Pendenza','%',null],tmp:['Temperatura','°C','temp']};
function mapColorOpts(D){const s=D._s||{},n=D.n,ok=k=>Array.isArray(s[k])&&s[k].length===n&&s[k].some(v=>v!=null&&(k==='altitude'||k==='temp'||v>0));
  return Object.keys(MCOL).filter(k=>k==='gear'?!!D.catGear:k==='ring'?!!D.catRing&&D.ringCats?.length>1:k==='grd'?!!D.grdArr:k==='wind'?!!D.windArr:k==='rain'?!!D.rainArr:k==='surf'?!!D.catSurf:k==='way'?!!D.catWay:ok(MCOL[k][2]));}
