function parseXML(txt,kind){
  const doc=new DOMParser().parseFromString(txt,'application/xml');if(doc.querySelector('parsererror'))throw new Error('File non leggibile');
  const loc=(el,n)=>{for(const c of el.getElementsByTagName('*'))if(c.localName===n)return c;return null;};
  const val=(el,n)=>{const c=loc(el,n);return c?Number(c.textContent):null;};
  const pts=[];
  if(kind==='gpx'){
    for(const p of doc.getElementsByTagNameNS('*','trkpt')){const tm=loc(p,'time');if(!tm)continue;
      pts.push({t:Date.parse(tm.textContent),la:+p.getAttribute('lat'),lo:+p.getAttribute('lon'),al:val(p,'ele'),hr:val(p,'hr'),cad:val(p,'cad'),w:val(p,'power')??val(p,'PowerInWatts'),tmp:val(p,'atemp'),d:null,sp:null,lrb:null});}
    const ty=(doc.getElementsByTagNameNS('*','type')[0]?.textContent||'').toLowerCase();
    return {pts,sport:/run|corsa/.test(ty)?'Run':/walk|hik|cammin/.test(ty)?'Hike':'Ride',name:doc.getElementsByTagNameNS('*','name')[0]?.textContent};
  }
  for(const p of doc.getElementsByTagNameNS('*','Trackpoint')){const tm=loc(p,'Time');if(!tm)continue;const pos=loc(p,'Position');const hr=loc(p,'HeartRateBpm');
    pts.push({t:Date.parse(tm.textContent),la:pos?val(pos,'LatitudeDegrees'):null,lo:pos?val(pos,'LongitudeDegrees'):null,al:val(p,'AltitudeMeters'),d:val(p,'DistanceMeters'),hr:hr?val(hr,'Value'):null,cad:val(p,'Cadence'),w:val(p,'Watts'),sp:val(p,'Speed'),tmp:null,lrb:null});}
  const sp=(doc.getElementsByTagNameNS('*','Activity')[0]?.getAttribute('Sport')||'').toLowerCase();
  return {pts,sport:/run/.test(sp)?'Run':'Ride'};
}
function ptsToStreams(pts){
  pts=pts.filter(p=>isFinite(p.t)).sort((a,b)=>a.t-b.t);if(pts.length<2) throw new Error('Troppi pochi punti nel file');
  const t0=pts[0].t,step=Math.max(1,Math.ceil(pts.length/6000));
  const has=k=>pts.some(p=>p[k]!=null);
  const s={time:[]};const ks={location:has('la'),altitude:has('al'),heart_rate:has('hr'),cadence:has('cad'),watts:has('w'),temp:has('tmp'),left_right_balance:has('lrb'),velocity_smooth:true,distance:true};
  for(const k of Object.keys(ks))if(ks[k])s[k]=[];
  let d=0,prev=null,moving=0,gain=0;
  for(let i=0;i<pts.length;i++){const p=pts[i];
    if(p.d!=null)d=p.d;else if(prev&&p.la!=null&&prev.la!=null)d+=hav(prev.la,prev.lo,p.la,p.lo);
    if(prev){const dt=(p.t-prev.t)/1000,dd=d-(prev._d||0);if(dt>0&&dt<30&&dd/dt>0.8)moving+=dt;if(p.al!=null&&prev.al!=null&&p.al>prev.al)gain+=p.al-prev.al;}
    p._d=d;
    if(i%step===0||i===pts.length-1){
      s.time.push(Math.round((p.t-t0)/1000));s.distance.push(Math.round(d*10)/10);
      const sp=p.sp!=null?p.sp:prev&&p.t>prev.t?(d-(prev._d||0))/((p.t-prev.t)/1000):0;s.velocity_smooth.push(Math.round(sp*100)/100);
      if(s.location)s.location.push(p.la!=null?[+p.la.toFixed(6),+p.lo.toFixed(6)]:null);
      if(s.altitude)s.altitude.push(p.al!=null?Math.round(p.al*10)/10:null);
      if(s.heart_rate)s.heart_rate.push(p.hr);if(s.cadence)s.cadence.push(p.cad);if(s.watts)s.watts.push(p.w);if(s.temp)s.temp.push(p.tmp);if(s.left_right_balance)s.left_right_balance.push(p.lrb);
    }
    prev=p;
  }
  const loc=new Date(t0),iso=`${loc.getFullYear()}-${pad(loc.getMonth()+1)}-${pad(loc.getDate())}T${pad(loc.getHours())}:${pad(loc.getMinutes())}:${pad(loc.getSeconds())}`;
  return {s,start:iso,dur:Math.round((pts[pts.length-1].t-t0)/1000),moving:Math.round(moving),dist:Math.round(d),elev:Math.round(gain)};
}
async function parseActivityFile(file){
  const name=file.name.toLowerCase().replace(/\.gz$/,'');const buf=await readMaybeGz(file);
  let r;
  if(name.endsWith('.fit')) r=parseFIT(buf);
  else{const txt=new TextDecoder().decode(buf);r=parseXML(txt,name.endsWith('.tcx')||/<TrainingCenterDatabase/i.test(txt.slice(0,500))?'tcx':'gpx');}
  const o=ptsToStreams(r.pts);let laps=null;
  if(r.lapm?.length){const t0=Math.min(...r.pts.map(p=>p.t).filter(isFinite));laps=r.lapm.filter(l=>l.st!=null&&l.el>0).map(l=>({o:Math.round((l.st-t0)/1000),el:l.el,dist:l.dist,w:l.w,hr:l.hr,mhr:l.mhr,cad:l.cad}));if(!laps.length)laps=null;}
  return {...o,sport:r.sport,title:r.name,laps};
}
async function blobPut(k,obj){const r=await fetch('/api/blob?k='+encodeURIComponent(k),{method:'PUT',credentials:'same-origin',body:JSON.stringify(obj)});if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(j.message||'Salvataggio non riuscito');}}
async function blobGet(k){const r=await fetch('/api/blob?k='+encodeURIComponent(k),{credentials:'same-origin'});if(!r.ok)throw {code:'tool_error'};return r.json();}
function pickFile(cb){const i=document.createElement('input');i.type='file';i.accept='.gpx,.fit,.tcx,.gz';i.onchange=()=>{if(i.files[0])cb(i.files[0]);};i.click();}
async function uploadFile(file,attachTo){
  if(S.U.busy) return;S.U.busy=true;flash('Leggo il file…');
  try{
    const r=await parseActivityFile(file);
    if(!attachTo){/* doppione? */
      const t=Date.parse(r.start),e=t+r.dur*1000;let dup=null;
      for(const it of acts()){const a=Date.parse(it[1]),b=a+(it[4]||0)*1000;if(Math.min(e,b)-Math.max(t,a)>0.3*Math.min(e-t,(b-a)||1)||Math.abs(a-t)<5*60000){dup=it;break;}}
      if(dup&&confirm(`Questo file corrisponde a “${dup[6]}” del ${itDate(dup[1].slice(0,10))} alle ${dup[1].slice(11,16)}.\n\nOK = usa il file per quell’uscita (sostituisce i dati)\nAnnulla = aggiungilo come uscita nuova`)) attachTo=dup[0];
    }
    const id='u_'+r.start.replace(/\D/g,'').slice(0,14)+'_'+Date.now().toString(36);
    await blobPut('u:'+id,r.s);
    await S.db.doc('ufile/'+id).set({id,file:file.name,title:r.title||null,sport:r.sport,start:r.start,dur:r.dur,moving:r.moving,dist:r.dist,elev:r.elev,attach:attachTo||null,laps:r.laps||null,lv:1,at:new Date().toISOString()});
    S.D.cache.delete(attachTo||id);
    flash(attachTo?'File caricato: ora l’uscita usa i dati del file.':'Uscita aggiunta dal file.');
    if(!attachTo){S.D.from=true;location.hash='#uscita/'+id;}else render();
  }catch(e){flash('Non riesco a leggere il file: '+(e.message||e.code||'errore'));}
  S.U.busy=false;
}
function fileFor(id){for(const f of S.U.files.values())if(f.attach===String(id))return f;return null;}
function fileItem(id){const f=S.U.files.get(id);if(!f||f.attach)return null;return [f.id,f.start,spName(f.id)||f.sport,f.dist||0,f.moving||f.dur||0,f.elev||0,'📄 '+(rnName(f.id)||f.title||f.file.replace(/\.(gpx|fit|tcx)(\.gz)?$/i,'')),f.dist&&f.moving?f.dist/f.moving:null,''];}
function fileLine(it){const f=S.U.files.get(it[0]);return `<div class="dl2"><span>📄 da file ${esc(f?.file||'')}</span><button class="linkbtn" data-act="ufdel" data-id="${esc(it[0])}">Elimina</button></div>`;}

/* ---------- pendenza e salite ---------- */
function gradeArray(dist,alt){
  const n=dist.length,g=new Float32Array(n).fill(NaN);let a=0,b=0;
  for(let i=0;i<n;i++){const d=Number(dist[i]);if(!isFinite(d))continue;
    while(a<i&&!(Number(dist[a])>=d-50))a++;
    if(b<i)b=i;while(b<n-1&&Number(dist[b])<d+50)b++;
    const dd=Number(dist[b])-Number(dist[a]);
    if(dd>25&&alt[a]!=null&&alt[b]!=null){const v=(alt[b]-alt[a])/dd*100;if(Math.abs(v)<40)g[i]=v;}}
  return g;
}
const climbCat=s=>s>=80000?'HC':s>=64000?'1ª cat.':s>=32000?'2ª cat.':s>=16000?'3ª cat.':s>=8000?'4ª cat.':'';
/* colori delle salite come Hammerhead Karoo (CLIMBER) */
const gradeColor=g=>g<2?'#1e7b3a':g<5?'#40d078':g<8?'#f0d800':g<11?'#f08868':g<14?'#f06020':g<20?'#d01020':'#9020a0';
/* colore continuo per pendenza (sfuma tra i colori della legenda) e pendenza in un punto della salita */
const GRS=[[1,[30,123,58]],[3.5,[64,208,120]],[6.5,[240,216,0]],[9.5,[240,136,104]],[12.5,[240,96,32]],[17,[208,16,32]],[22,[144,32,160]]];
const gradeColorS=g=>{if(g<=GRS[0][0])return gradeColor(g);let k=1;while(k<GRS.length-1&&g>GRS[k][0])k++;const [g0,c0]=GRS[k-1],[g1,c1]=GRS[k],f=Math.max(0,Math.min(1,(g-g0)/(g1-g0)));return 'rgb('+c0.map((v,q)=>Math.round(v+(c1[q]-v)*f)).join(',')+')';};
const climbGradeAt=(gr,ix)=>{let lo=0,hi=gr.length-1;if(ix<=gr[0][0])return gr[0][1];if(ix>=gr[hi][0])return gr[hi][1];while(hi-lo>1){const m=(lo+hi)>>1;if(gr[m][0]<=ix)lo=m;else hi=m;}const [x0,y0]=gr[lo],[x1,y1]=gr[hi];return x1>x0?y0+(y1-y0)*(ix-x0)/(x1-x0):y0;};
function findClimbs(t,dist,alt,w,hr){
  const n=dist?.length||0;if(n<10||!alt) return [];
  const total=Number(dist[n-1])||0;if(total<1000) return [];
  /* quota ricampionata ogni 20 m e smussata su 100 m */
  const ST=20,K=Math.floor(total/ST)+1,A=new Float64Array(K),IX=new Int32Array(K);let j=0;
  for(let k=0;k<K;k++){const d=k*ST;while(j<n-1&&Number(dist[j+1])<=d)j++;
    const d0=Number(dist[j]),d1=Number(dist[Math.min(j+1,n-1)]),a0=alt[j],a1=alt[Math.min(j+1,n-1)];
    A[k]=a0==null?(k?A[k-1]:0):a1==null||d1<=d0?a0:a0+(a1-a0)*(d-d0)/(d1-d0);IX[k]=j;}
  const M=new Float64Array(K);for(let k=0;k<K;k++){let s=0,c=0;for(let q=Math.max(0,k-2);q<=Math.min(K-1,k+2);q++){s+=A[q];c++;}M[k]=s/c;}
  const out=[];let s=0,p=0;
  const close=()=>{
    /* togli i tratti piatti all'inizio e alla fine */
    let a=s,b=p;while(a<b-25&&(M[a+25]-M[a])/(25*ST)<0.025)a++;while(a<b-5&&(M[a+5]-M[a])/(5*ST)<0.02)a++;while(b>a+25&&(M[b]-M[b-25])/(25*ST)<0.025)b--;while(b>a+5&&(M[b]-M[b-5])/(5*ST)<0.02)b--;
    const len=(b-a)*ST,gain=M[b]-M[a];if(len<500) return;const avg=gain/len*100;if(avg<=3) return;
    let mx=-99;for(let k=a;k+5<=b;k++){const g=(M[k+5]-M[k])/(5*ST)*100;if(g>mx)mx=g;}
    const i0=IX[a],i1=IX[b];let ws=0,wc=0,hs=0,hc=0;
    /* pendenza massima su 5 m, dai dati grezzi */
    let mx5=null;{/* finestra di 5 m esatti, con la quota interpolata tra i punti registrati */
      const ai=d=>{let lo=i0,hi=i1;while(lo<hi){const m=(lo+hi+1)>>1;if(Number(dist[m])<=d)lo=m;else hi=m-1;}const d0=Number(dist[lo]),d1=Number(dist[Math.min(lo+1,i1)]),a0=alt[lo],a1=alt[Math.min(lo+1,i1)];if(a0==null)return null;return a1==null||d1<=d0?a0:a0+(a1-a0)*(d-d0)/(d1-d0);};
      const D0=Number(dist[i0]),D1=Number(dist[i1]);
      for(let d=D0;d+5<=D1;d+=1){const a=ai(d),b=ai(d+5);if(a==null||b==null)continue;const g=(b-a)/5*100;if(g<45&&(mx5==null||g>mx5))mx5=g;}}
    for(let i=i0;i<=i1;i++){if(w&&w[i]!=null){ws+=Number(w[i])||0;wc++;}if(hr&&hr[i]>0){hs+=hr[i];hc++;}}
    const time=t?Math.max(1,t[i1]-t[i0]):null,segs=[];
    for(let k=a;k<b;k+=5){const e=Math.min(b,k+5);segs.push([(k-a)*ST,(e-a)*ST,(M[e]-M[k])/((e-k)*ST)*100,M[k],M[e]]);}
    out.push({k0:a,k1:b,i0,i1,start:a*ST,len,gain,avg,max:mx,max5:mx5!=null?Math.max(mx5,mx):null,alt0:M[a],alt1:M[b],time,vam:time?gain/time*3600:null,speed:time?len/time*3.6:null,
      watts:wc?ws/wc:null,hr:hc?hs/hc:null,score:len*avg,segs,
      gr:(()=>{const g=[];for(let k=a;k<=b;k++){const k0=Math.max(a,k-5),k1=Math.min(b,k+5);if(k1>k0)g.push([IX[k],(M[k1]-M[k0])/((k1-k0)*ST)*100]);}return g;})()});
  };
  for(let k=1;k<K;k++){
    if(M[k]>M[p]) p=k;
    const climbed=M[p]-M[s],drop=M[p]-M[k];
    if(drop>Math.max(15,0.25*climbed)){close();s=k;p=k;}
    else if(M[k]<M[s]){s=k;p=k;}
  }
  close();
  return out;
}
function climbProfile(c){
  const W=600,H=110,mn=c.alt0,mx=c.alt1,pad=(mx-mn)*.12+2,lo=mn-pad,hi=mx+pad;
  const X=d=>(d/c.len*W).toFixed(1),Y=a=>(H-(a-lo)/(hi-lo)*H).toFixed(1);
  return `<div class="cpwrap" data-c0="${c.start}" data-cl="${c.len}"><svg class="cprof" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${c.segs.map(([d0,d1,g,a0,a1])=>`<path d="M${X(d0)},${H}L${X(d0)},${Y(a0)}L${X(d1)},${Y(a1)}L${X(d1)},${H}Z" fill="${gradeColor(g)}"/>`).join('')}</svg><i class="xh"></i><b class="xv"></b></div>
  <div class="cprofx">${c.segs.filter((s,i)=>c.segs.length<=12||i%Math.ceil(c.segs.length/12)===0).map(s=>`<span style="left:${(s[0]/c.len*100).toFixed(1)}%;color:${gradeColor(s[2])}">${nf0.format(s[2])}%</span>`).join('')}</div>`;
}
function dClimbs(D){
  const cl=D.climbs||[];
  if(!cl.length) return '<p class="small">Nessuna salita importante in quest’uscita (conto quelle lunghe almeno 500 m con pendenza media oltre il 3%).</p>';
  const wkg=S.P.weight;
  return `<div class="glegend">${[[0,'< 2%'],[2,'2–5%'],[5,'5–8%'],[8,'8–11%'],[11,'11–14%'],[14,'14–20%'],[20,'> 20%']].map(([g,l])=>`<span><i style="background:${gradeColor(g)}"></i>${l}</span>`).join('')}</div>`+cl.map((c,i)=>`<div class="climb ${S.D.csel===i?'sel':''}">
    <div class="ch"><b>Salita ${i+1}</b>${climbCat(c.score)?`<span class="ccat">${climbCat(c.score)}</span>`:''}<span class="small">dal km ${nf1.format(c.start/1000)} al km ${nf1.format((c.start+c.len)/1000)}</span><span style="flex:1"></span><button class="linkbtn" data-act="dzoomc" data-v="${i}">🔍 Analizza nei grafici</button> · <button class="linkbtn" data-act="csel" data-v="${i}">${S.D.csel===i?'Togli dalla mappa':'Mostra sulla mappa'}</button></div>
    ${climbProfile(c)}
    <div class="cgrid">
      <div><b>${nf2.format(c.len/1000)} km</b><span>lunghezza</span></div><div><b>${nf0.format(c.gain)} m</b><span>dislivello</span></div>
      <div><b>${nf1.format(c.avg)}%</b><span>pendenza media</span></div><div><b>${nf1.format(c.max)}%</b><span>pendenza max (100 m)</span></div>${c.max5!=null?`<div><b>${nf1.format(c.max5)}%</b><span>pendenza max (5 m)</span></div>`:''}
      <div><b>${nf0.format(c.alt0)} → ${nf0.format(c.alt1)} m</b><span>quota inizio → fine</span></div>
      ${c.time?`<div><b>${fmtClock(c.time)}</b><span>tempo</span></div><div><b>${nf0.format(c.vam)} m/h</b><span>VAM</span></div><div><b>${nf1.format(c.speed)} km/h</b><span>velocità media</span></div>`:''}
      ${c.watts?`<div><b>${nf0.format(c.watts)} W${wkg?` · ${nf2.format(c.watts/wkg)} W/kg`:''}</b><span>potenza media</span></div>`:''}
      ${c.hr?`<div><b>${nf0.format(c.hr)} bpm</b><span>FC media</span></div>`:''}
    </div></div>`).join('');
}

function dDescents(D){
  const cl=D.descents||[];
  if(!cl.length) return '<p class="small">Nessuna discesa importante in quest’uscita (conto quelle lunghe almeno 500 m con pendenza media oltre il 3%).</p>';
  return `<div class="glegend">${[[0,'< 2%'],[2,'2–5%'],[5,'5–8%'],[8,'8–11%'],[11,'11–14%'],[14,'14–20%'],[20,'> 20%']].map(([g,l])=>`<span><i style="background:${gradeColor(g)}"></i>${l}</span>`).join('')}</div>`+cl.map((c,i)=>{
    const hi=-c.alt0,lo=-c.alt1,pc={...c,alt0:lo,alt1:hi,segs:c.segs.map(([d0,d1,g,a0,a1])=>[d0,d1,g,-a0,-a1])};
    return `<div class="climb"><div class="ch"><b>Discesa ${i+1}</b><span class="small">dal km ${nf1.format(c.start/1000)} al km ${nf1.format((c.start+c.len)/1000)}</span></div>
    ${climbProfile(pc)}
    <div class="cgrid">
      <div><b>${nf2.format(c.len/1000)} km</b><span>lunghezza</span></div><div><b>${nf0.format(c.gain)} m</b><span>dislivello</span></div>
      <div><b>${nf1.format(c.avg)}%</b><span>pendenza media</span></div><div><b>${nf1.format(c.max)}%</b><span>pendenza max (100 m)</span></div>${c.max5!=null?`<div><b>${nf1.format(c.max5)}%</b><span>pendenza max (5 m)</span></div>`:''}
      <div><b>${nf0.format(hi)} → ${nf0.format(lo)} m</b><span>quota inizio → fine</span></div>
      ${c.time?`<div><b>${fmtClock(c.time)}</b><span>tempo</span></div><div><b>${nf1.format(c.speed)} km/h</b><span>velocità media</span></div>`:''}
      ${c.hr?`<div><b>${nf0.format(c.hr)} bpm</b><span>FC media</span></div>`:''}
    </div></div>`;}).join('');
}

/* ---------- scheda Salute aperta: statistiche approfondite di una metrica ---------- */
S.HM={view:'giorno',anchor:null};
const HCOL={heart_rate:HC.heart,step_count:HC.green,walking_running_distance:HC.blue,active_energy:HC.orange,apple_exercise_time:HC.orange,apple_stand_hour:HC.teal,flights_climbed:HC.gray,
  sleep_analysis:HC.sleep,heart_rate_variability:HC.green,resting_heart_rate:HC.heart,respiratory_rate:HC.blue,blood_oxygen_saturation:HC.teal,weight_body_mass:HC.blue,vo2_max:HC.green,
  body_fat_percentage:HC.gray,walking_heart_rate_average:HC.heart,time_in_daylight:HC.orange};
const LOWGOOD=new Set(['resting_heart_rate','respiratory_rate','body_fat_percentage','walking_heart_rate_average']);
function hVal(k,d){if(HMX[k]?.val)return HMX[k].val(d);if(k==='body_battery')return bbVal(d);if(k==='sleep_bank')return sleepBank(d);if(k==='sleep_score')return sleepScore(d);let v=hGet(d,k);if(k==='sleep_analysis')v=v?.total??null;else if(k==='heart_rate')v=v?.avg??null;return typeof v==='number'?v:null;}
function hRange(k,lo,hi){const out=[];for(let d=lo;d<hi;d=addDays(d,1))out.push([d,d>today()?null:hVal(k,d)]);return out;}
function hAgg(k,list){const v=list.map(x=>x[1]).filter(x=>x!=null);if(!v.length)return null;
  const tot=v.reduce((a,b)=>a+b,0);let mi=0,ma=0;v.forEach((x,i)=>{if(x<v[mi])mi=i;if(x>v[ma])ma=i;});
  const days=list.filter(x=>x[1]!=null);return {n:v.length,tot,avg:tot/v.length,min:v[mi],max:v[ma],minD:days[mi][0],maxD:days[ma][0]};}
function hUnit(k){return k==='sleep_analysis'?'':(HUNIT[k]??S.H.meta?.units?.[k]??'');}
function hShow(k,v){if(v==null)return '—';if(k==='sleep_analysis')return fmtSleep(v);return hFmt(k,v)+(hUnit(k)?' '+hUnit(k):'');}
const HSPARSE=new Set(['weight_body_mass','body_fat_percentage','body_mass_index','lean_body_mass','vo2_max']);
function hBars(k,pts,color,labels,opt={}){
  if(HSPARSE.has(k)&&opt.bridge==null)opt={...opt,bridge:1e9,dots:true};/* misure rade: unisci tutti i punti */
  const v=pts.map(p=>p[1]),ok=v.filter(x=>x!=null);if(!ok.length) return '<p class="small">Nessun dato in questo periodo.</p>';
  const gl=opt.goal===false?null:goal(k),sum=opt.zero??(HSUM.has(k)||k==='sleep_analysis');
  let mn=Math.min(...ok),mx=Math.max(...ok);if(gl&&GOALLBL[k]){mx=Math.max(mx,gl);mn=Math.min(mn,gl);}
  let lo=sum?0:mn-(mx-mn)*.25,hi=mx+(mx-mn||mx||1)*.12;if(hi-lo<1){hi+=.5;lo-=.5;}
  const W=1000,H=220,n=pts.length,X=i=>(i+.5)/Math.max(1,n)*W,Y=x=>H-(x-lo)/(hi-lo)*H;/* ogni punto sta al centro della sua etichetta */
  const avg=ok.reduce((a,b)=>a+b,0)/ok.length,yt=niceTicks(Math.max(lo,sum?0:lo),hi,4);
  let d='',area='',seg=[];
  {let gap=0;pts.forEach(([,x],i)=>{if(x==null){gap++;if(seg.length&&gap>(opt.bridge||0))flush();return;}gap=0;seg.push([X(i),Y(x)]);});flush();}
  function flush(){if(!seg.length)return;const q=smoothPts(seg,360);d+=smoothPath(q);area+=smoothArea(q,H);seg=[];}
  const dots=true?pts.map(([,x],i)=>x==null||!(n<=40||(opt.dots&&n<=400)||(pts[i-1]?.[1]==null&&pts[i+1]?.[1]==null))?'':`<circle cx="${X(i).toFixed(1)}" cy="${Y(x).toFixed(1)}" r="${n<=40?3.5:2.2}" fill="${color}" vector-effect="non-scaling-stroke"/>`).join(''):'';
  const cid='c'+(S.HM.cn=(S.HM.cn||0)+1);(S.HM.charts=S.HM.charts||{})[cid]={k,pts,lab:pts.map(([dd],i)=>labels(dd,i)),color,lo,hi,show:opt.show,snap:opt.snap||0};
  const vls=hValLabels(k,pts,X,Y,W,H);
  const legend=opt.legend!=null?opt.legend:`<span class="lg avg"></span> media del periodo ${hShow(k,avg)}${gl&&GOALLBL[k]?` · <span class="lg goal"></span> obiettivo ${hShow(k,gl)} · raggiunto ${pts.filter(p=>p[1]!=null&&p[1]>=gl).length} ${opt.unitLbl||'giorni'} su ${ok.length}`:''}`;
  return `<div class="hbig hline" data-hk="${k}" data-cid="${cid}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="hlg${cid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".34"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${yt.map(v=>`<line x1="0" x2="${W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="dgl"/>`).join('')}
    <path d="${area}" fill="url(#hlg${cid})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>
    ${opt.noAvg?'':`<line x1="0" x2="${W}" y1="${Y(avg).toFixed(1)}" y2="${Y(avg).toFixed(1)}" class="davg"/>`}
    ${gl&&GOALLBL[k]?`<line x1="0" x2="${W}" y1="${Y(gl).toFixed(1)}" y2="${Y(gl).toFixed(1)}" class="dgoal"/>`:''}</svg>
    ${dots?`<svg class="hdots" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${dots}</svg>`:''}${vls}
    ${yt.map(v=>`<span class="yl" style="top:${(Y(v)/H*100).toFixed(1)}%">${k==='sleep_analysis'?nf0.format(v)+' h':hFmt(k,v)}</span>`).join('')}
    ${gl&&GOALLBL[k]?`<span class="glbl" style="top:${(Y(gl)/H*100).toFixed(1)}%">obiettivo</span>`:''}
    <i class="xh"></i><b class="hdot2"></b><b class="xv"></b></div>
    <div class="hbx">${opt.xlab||pts.map(([dd],i)=>`<span>${labels(dd,i,true)}</span>`).join('')}</div>
    ${legend?`<p class="small hlegend">${legend}</p>`:''}`;
}
/* numeri sopra i punti: tutti se sono pochi (settimana…), solo massimo e minimo se il grafico è fitto (es. battito del giorno) */
function hValLabels(k,pts,X,Y,W,H){
  const idx=pts.map((p,i)=>p[1]==null?-1:i).filter(i=>i>=0);if(!idx.length)return '';
  let mi=idx[0],ma=idx[0];for(const i of idx){if(pts[i][1]<pts[mi][1])mi=i;if(pts[i][1]>pts[ma][1])ma=i;}
  const n=pts.length,fmt=v=>k==='sleep_analysis'?fmtSleep(v):hFmt(k,v);
  /* quanti numeri: tutti fino a un mese, uno ogni tanto fino a 2 anni (settimane), poi solo massimo e minimo */
  const step=n<=31?1:n<=120?Math.ceil(n/26):0,dense=n>16;
  const isLow=i=>{const a=pts[i-1]?.[1],b=pts[i+1]?.[1],v=pts[i][1];return (a!=null||b!=null)&&(a==null||v<a)&&(b==null||v<b);};
  const one=(i,cls)=>{const x=X(i)/W*100,y=Y(pts[i][1])/H*100,low=cls.includes('mx')?false:cls.includes('mn')?true:isLow(i);
    return `<span class="hvl ${cls} ${low?'low':''} ${dense?'sm':''} ${x<4?'l':x>96?'r':''}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%">${cls.includes('ext')&&step!==1?(cls.includes('mx')?'▲ ':'▼ '):''}${fmt(pts[i][1])}</span>`;};
  const pick=step?idx.filter(i=>i===ma||i===mi||i%step===0):[ma,mi];
  return `<div class="hvls ${n>8?'many':''}">${[...new Set(pick)].map(i=>one(i,(i===ma?'ext mx ':'')+(i===mi&&i!==ma?'ext mn ':'')+(i!==ma&&i!==mi?'oth':''))).join('')}</div>`;
}
