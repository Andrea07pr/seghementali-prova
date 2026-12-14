/* ================= pagina Record (#potenza): schede Potenza · Riding · Salute ================= */
S.REC={tab:'pot',type:'',bike:'',per:{rb:{v:'sempre',a:null},rs:{v:'sempre',a:null}},rx:null,rxdocs:{},rxLoading:false,job:null,err:null,skip:new Set()};
function viewRecord(){
  const R=S.REC,tabs=`<div class="bar rectabs"><div class="seg">${[['pot','Potenza'],['rid','Riding'],['sal','Salute']].map(([k,l])=>`<button class="${R.tab===k?'on':''}" data-rc="tab" data-v="${k}">${l}</button>`).join('')}</div></div>`;
  return tabs+(R.tab==='rid'?viewRecRide():R.tab==='sal'?viewRecHealth():viewPower());
}
/* ---------- periodo (G S M A ∞ + personalizzato) ---------- */
function recPer(k){
  const p=S.REC.per[k];if(S.CP[k]) return S.CP[k];
  return p.v==='sempre'?{lo:'2000-01-01',hi:addDays(today(),1)}:period(p.v,p.a||today());
}
function recPbar(k,extra=''){
  const p=S.REC.per[k],cp=S.CP[k],view=cp?(dayDiff(cp.lo,cp.hi)===1?'giorno':'libero'):p.v;
  const txt=cp?cpLabel(cp.lo,cp.hi):p.v==='sempre'?'Sempre':plabel(p.v,p.a||today()),hi=recPer(k).hi;
  const arr=(d,l,dis)=>view==='sempre'?'':`<button class="btn arrow" data-rc="shift" data-k="${k}" data-v="${d}" aria-label="${l}" ${dis?'disabled':''}>${d<0?'‹':'›'}</button>`;
  return `<div class="ctlcard pbar"><div class="pbrow"><div class="seg vseg pseg">${[['giorno','G','Giorno'],['settimana','S','Settimana'],['mese','M','Mese'],['anno','A','Anno'],['sempre','∞','Totale']].map(([v,l,t])=>`<button class="${view===v?'on':''}" data-rc="view" data-k="${k}" data-v="${v}" title="${t}" aria-label="${t}"><span class="psh">${l}</span><span class="plg">${t}</span></button>`).join('')}</div>
    <div class="pnav">${arr(-1,'Periodo precedente')}<strong>${cpTitle(k,txt)}</strong>${arr(1,'Periodo successivo',hi>today())}</div></div>${extra}</div>`;
}
/* in «Personalizza» le righe sono semplici div, così i pulsanti ↑ ↓ 🚫 funzionano ovunque */
const recRow=(label,value,sub,attr)=>{const body=`<span class="rcl">${label}${sub?`<small>${sub}</small>`:''}</span><b>${value}</b>`,t=`data-tile="rr:${label}"`;return !attr||S.LYedit?`<div class="rcrow" ${t}>${body}</div>`:attr.href?`<a class="rcrow" ${t} href="${attr.href}">${body}</a>`:`<button class="rcrow" ${t} data-rc="day" data-v="${attr.day}">${body}</button>`;};
const recPanel=(title,rows)=>rows.length?`<div class="panel rcpanel" data-tile="rc:${title}"><h3>${title}</h3><div class="rcrows" data-k="${title}">${rows.join('')}</div></div>`:'';
const recBest=(list,f,dir=1)=>{let b=null,bv=null;for(const x of list){const v=f(x);if(v==null||!isFinite(v))continue;if(bv==null||(v-bv)*dir>0){b=x;bv=v;}}return b==null?null:[b,bv];};
/* serie più lunga di giorni (o settimane, o mesi) di fila: [quanti, primo, ultimo] */
function recStreak(days,next=d=>addDays(d,1)){let best=0,n=0,prev=null,first=null,res=null;for(const d of [...days].sort()){if(prev&&next(prev)===d)n++;else{n=1;first=d;}prev=d;if(n>best){best=n;res=[n,first,d];}}return res;}
/* ---------- dati calcolati dagli stream di ogni uscita (salite, 5 e 140 km, imprese), salvati in D1 rx/y_YYYY ----------
   c = [m lunghezza, m dislivello, pendenza media ×10] della salita più lunga, con più dislivello, più ripida */
async function loadRX(){
  await pmcLoad();
  const snap=await S.db.collection('rx').get();const map=new Map();
  snap.docs.forEach(d=>{const it=d.data().items||{};S.REC.rxdocs[d.id]=JSON.stringify(it);for(const k of Object.keys(it))map.set(k,it[k]);});
  S.REC.rx=map;
}
async function saveRX(){
  const by={};
  for(const [id,v] of S.REC.rx){const y=S.REC.years?.get(id)||S.A.map?.get(id)?.[1].slice(0,4)||'0000';(by[y]=by[y]||{})[id]=v;}
  for(const y of Object.keys(by)){const key='y_'+y,js=JSON.stringify(by[y]);if(S.REC.rxdocs[key]!==js){await S.db.doc('rx/'+key).set({year:y,items:by[y]});S.REC.rxdocs[key]=js;}}
}
/* stessa regola della pagina dell'uscita: una sola fonte (file caricato, Karoo, altrimenti tutto da Strava) */
async function recStreams(id){
  if(id.startsWith('w_')) return S.H.works.get(id)?.s||{};
  const uf=window.__ck?(id.startsWith('u_')?S.U.files.get(id):fileFor(id)):null;
  if(uf) return blobGet('u:'+uf.id);
  if(id.startsWith('u_')) return {};
  const kid=window.__ck&&S.K?.doc?(id.startsWith('k_')?id.slice(2):karooIdx().byStrava.get(id)):null;
  if(kid){
    const kOnly=id.startsWith('k_');
    try{const x=parseAxs(await ivFile(kid));if(x.laps?.length&&x.rec?.length>10)return fitStreams(x).s;}catch(e){}
    if(kOnly||!S.mcp) return karooStreams(kid);
  }
  if(!S.mcp) throw {code:'no_mcp'};
  return strava('get_activity_streams',{activity_id:id,streams:['time','distance','location','altitude','velocity_smooth','heart_rate','cadence','watts','temp','moving']});
}
function recFast(t,d,D){
  const n=d.length;if(!(+d[n-1]-+d[0]>=D)) return null;let best=Infinity,i=0;
  for(let j=1;j<n;j++){while(i+1<j&&+d[j]-+d[i+1]>=D)i++;if(+d[j]-+d[i]>=D){const x=+t[j]-+t[i];if(x>0&&x<best)best=x;}}
  return best<Infinity&&D/best<40?Math.round(best):null;
}
function recVals(id,s){
  const t=s?.time,d=s?.distance,n=t?.length||0,o={};if(n<2) return 0;
  const put=(k,v)=>{if(v!=null&&isFinite(v))o[k]=Math.round(v*10)/10;};
  const hasD=d?.length===n,alt=s.altitude?.length===n?s.altitude:null;
  if(hasD){
    put('k5',recFast(t,d,5000));put('k140',recFast(t,d,140000));
    /* tratto più lungo senza fermarsi: si interrompe con 10 s fermo o una pausa della registrazione */
    let a=0,stop=0,best=0;
    for(let i=1;i<n;i++){const dt=t[i]-t[i-1];if(dt>10){a=i;stop=0;continue;}if(dt>0&&(d[i]-d[i-1])/dt<0.8){stop+=dt;if(stop>=10){a=i;continue;}}else stop=0;best=Math.max(best,d[i]-d[a]);}
    put('ns',best||null);
    if(alt){const c=findClimbs(t,d,alt,null,null);
      if(c.length){o.c=['len','gain','avg'].flatMap(k=>{const x=recBest(c,y=>y[k])[0];return [Math.round(x.len),Math.round(x.gain),Math.round(x.avg*10)];});
        const v=recBest(c,y=>y.vam<2500?y.vam:null);if(v)put('vam',v[1]);}}
  }
  if(alt){let hi=null,lo=null,drop=0,top=null;
    for(const x of alt){if(x==null||x<-100||x>6000)continue;if(top==null||x>top)top=x;if(hi==null){hi=lo=x;continue;}if(x<lo)lo=x;drop=Math.max(drop,hi-lo);if(x>hi||x-lo>20)hi=lo=x;}
    put('alt',top);put('dsc',drop||null);}
  let p0=null,far=0;const R=Math.PI/180;
  for(const p of s.location||[]){if(!p||p[0]==null||(!p[0]&&!p[1]))continue;if(!p0){p0=p;continue;}const x=Math.sin((p[0]-p0[0])*R/2)**2+Math.cos(p0[0]*R)*Math.cos(p[0]*R)*Math.sin((p[1]-p0[1])*R/2)**2;far=Math.max(far,12742000*Math.asin(Math.sqrt(x)));}
  put('far',far||null);put('el',t[n-1]-t[0]);
  let j=0,hr=0,cs=0,cn=0,hot=null,cold=null;const f=1+pmcGet(id)/100;
  for(let i=0;i<n;i++){const dt=i?t[i]-t[i-1]:0,w=s.watts?.[i],h=s.heart_rate?.[i],c=s.cadence?.[i],g=s.temp?.[i];
    if(w>0&&dt>0&&dt<=10)j+=w*f*dt;if(h>hr&&h<=220)hr=h;if(c>0&&c<200){cs+=c;cn++;}if(g!=null&&g>-30&&g<60){if(hot==null||g>hot)hot=g;if(cold==null||g<cold)cold=g;}}
  /* potenza media (in movimento) e NP di tutta l'uscita, come nella pagina dell'uscita: serie a 1 Hz, media mobile di 30 s */
  if(s.watts?.length===n){const N=Math.round(t[n-1]-t[0])+1,p=new Float64Array(N);let mv=0,cnt=0;
    for(let i=0;i<n;i++){const k=Math.round(t[i]-t[0]),v=(Number(s.watts[i])||0)*f;if(k<0||k>=N)continue;p[k]=v;const g=i+1<n?Math.round(t[i+1]-t[0])-k:1;if(g>1&&g<=5)for(let q=1;q<g&&k+q<N;q++)p[k+q]=v;if(!s.moving||s.moving[i]){mv+=v;cnt++;}}
    if(j&&cnt&&N>=1200){let acc=0,s4=0,c=0;for(let k=0;k<N;k++){acc+=p[k];if(k>=30)acc-=p[k-30];if(k>=29){const r=Math.max(0,acc/30);s4+=r*r*r*r;c++;}}put('pa',mv/cnt);put('np',Math.pow(s4/c,.25));}}
  put('kj',j?j/1000:null);put('hr',hr||null);put('cad',cn>=600?cs/cn:null);put('hot',hot);put('cold',cold);
  return o;
}
const recReadable=it=>CYC.has(it[2])&&it[3]>1000;
async function runRX(list){
  const R=S.REC;
  if(!R.rx||R.job||R.err||S.LYedit||(S.pauseUntil&&Date.now()<S.pauseUntil)) return;
  if(window.__ck&&(!S.K.ver||!S.U.ver||!S.H.ver)) return; /* prima si deve sapere quali uscite sono del Karoo, di file o del Watch */
  const todo=list.filter(it=>recReadable(it)&&!R.rx.has(it[0])&&!R.skip.has(it[0])).sort((x,y)=>x[1]<y[1]?1:-1);
  if(!todo.length) return;
  const job=R.job={done:0,total:todo.length};R.years=R.years||new Map();render();
  let i=0,since=0,chain=Promise.resolve();
  async function worker(){
    while(!R.err&&i<todo.length&&R.tab==='rid'&&route()==='potenza'){
      const it=todo[i++],id=String(it[0]);
      try{const v=recVals(id,await recStreams(id));R.years.set(it[0],it[1].slice(0,4));R.rx.set(it[0],v);since++;}
      catch(e){if(isRate(e)||needsOk(e)||e?.code==='no_mcp'||e?.code==='offline'){R.err=e;break;}R.skip.add(it[0]);}
      job.done++;if(!S.LYedit)render();
      if(since>=20){since=0;chain=chain.then(saveRX).catch(()=>{});}
    }
  }
  await Promise.all([worker(),worker()]);
  await chain;try{await saveRX();}catch(e){}
  R.job=null;render();
}
/* ---------- record in bici ---------- */
/* tutte le uscite, senza i filtri della pagina Attività */
function recActs(){const c=S.cal,k=[c.sel,c.bike,c.wk];c.sel=[];c.bike=null;c.wk='';try{return acts().slice();}finally{[c.sel,c.bike,c.wk]=k;}}
function viewRecRide(){
  let h=topNotices();if(!S.ready||!S.db) return h;
  const R=S.REC;
  if(!R.rx&&!R.rxLoading&&!R.err){R.rxLoading=true;loadRX().then(render).catch(()=>{R.err={code:'db'};render();}).finally(()=>{R.rxLoading=false;});}
  if(!S.A.map) return h+'<div class="skel">Carico le tue attività…</div>';
  S.bikes.forEach(b=>{if(!S.rides[b.id]&&!S.cacheLoading[b.id]) loadCache(b.id).then(render).catch(()=>{});});
  const all=recActs().filter(it=>CYC.has(it[2])),p=recPer('rb');
  const bikeOf=it=>rideBikeAny(it)||null;
  const list=all.filter(it=>it[1]>=p.lo&&it[1]<p.hi&&(!R.type||wcTypeIt(it)===R.type)&&(!R.bike||bikeOf(it)===R.bike));
  const opt=(v,l,cur)=>`<option value="${esc(v)}" ${cur===v?'selected':''}>${esc(l)}</option>`;
  h+=recPbar('rb',`<div class="rcfilt"><select class="sel" data-rcsel="type" aria-label="Tipo di bici">${opt('','Tutti i tipi',R.type)}${BSUBT.map(t=>opt(t[0],t[1],R.type)).join('')}</select><select class="sel" data-rcsel="bike" aria-label="Bici">${opt('','Tutte le bici',R.bike)}${S.bikes.map(b=>opt(b.id,bikeName(b.id),R.bike)).join('')}</select></div>`);
  if(R.rx) setTimeout(()=>runRX(all),0);
  if(R.job) h+=`<p class="bar small">Leggo le uscite (salite, imprese, 5 e 140 km): ${R.job.done}/${R.job.total} (solo la prima volta, poi restano salvate).</p>`;
  else if(R.err) h+=`<p class="bar small" style="color:var(--warn)">⏸ Lettura uscite: ${R.err.code==='db'?'non riesco a leggere i dati salvati.':errMsg(R.err)} <button class="btn ghost" data-rc="retry">Riprova</button></p>`;
  if(S.P.job?.kind==='sb') h+=`<p class="bar small">Leggo velocità e distanze delle uscite: ${S.P.job.done}/${S.P.job.total}.</p>`;
  if(!list.length) return h+'<div class="empty"><h3>Nessuna uscita</h3><p>Con questi filtri non ci sono uscite.</p></div>';
  const sub=it=>`${itDate(it[1].slice(0,10))} · ${esc((it[6]||'').slice(0,40))}`;
  const row=(l,f,fmt,dir,src=list)=>{const b=recBest(src,f,dir);return b&&b[1]>0?recRow(l,fmt(b[1],b[0]),sub(b[0]),{href:'#uscita/'+esc(b[0][0])}):'';};
  const km=v=>fmtKm(v)+' km',m=v=>nf0.format(v)+' m',kmh=v=>nf1.format(v)+' km/h';
  /* velocità: senza una scelta di tipo, niente virtuali né e-bike */
  const fair=R.type?list:list.filter(it=>!['virtuale','ebike'].includes(wcTypeIt(it)));
  h+=recPanel('🏆 I grandi record',[row('Uscita più lunga',it=>it[3]/1000,km),row('Più dislivello in un’uscita',elevR,m)].filter(Boolean));
  const cl=(l,o,fmt)=>row(l,it=>{if(wcTypeIt(it)==='virtuale'||xcl(it[0],'c','r'))return null;const v=R.rx?.get(it[0])?.c;return v?(o===6?v[8]/10:v[o+(o===3?1:0)]):null;},(x,it)=>{const v=R.rx.get(it[0]).c,len=km(v[o]/1000),g='+'+m(v[o+1]),a=nf1.format(v[o+2]/10)+'%';return `${fmt===0?len:fmt===1?g:a}<small>${[len,g,a].filter((_,i)=>i!==fmt).join(' · ')}</small>`;});
  h+=recPanel('⛰ Salite',[cl('Salita più lunga',0,0),cl('Salita con più dislivello',3,1),cl('Salita più ripida (media)',6,2)].filter(Boolean));
  const rx=(it,k)=>R.rx?.get(it[0])?.[k]??null;
  const sb=(it,i)=>{const x=S.P.sb?.get(it[0]);return x&&x[i]>0?x[i]:null;};
  h+=recPanel('🚀 Velocità',[row('Velocità massima',it=>{const v=sb(it,0);return v==null?null:v/10;},kmh,1,fair),
    row('Media più alta (uscite da 20 km)',it=>it[3]>=20000&&it[4]>0?it[3]/it[4]*3.6:null,kmh,1,fair),
    ...[[5000,'5 km',it=>rx(it,'k5')],...SBD.map(([D,l],k)=>[D,l,it=>sb(it,k+1)]),[140000,'140 km',it=>rx(it,'k140')]].sort((a,b)=>a[0]-b[0])
      .map(([D,l,f])=>row(l+' più veloci',f,v=>`${fmtClock(v)}<small>${kmh(D/v*3.6)}</small>`,-1,fair))].filter(Boolean));
  const out=list.filter(it=>wcTypeIt(it)!=='virtuale');
  const rr=(l,k,fmt,src=out)=>row(l,it=>rx(it,k),fmt,1,src);
  const sign=(l,f,fmt,dir)=>{const b=recBest(out,f,dir);return b?recRow(l,fmt(b[1]),sub(b[0]),{href:'#uscita/'+esc(b[0][0])}):'';};
  const clock=it=>+it[1].slice(11,13)*60+ +it[1].slice(14,16),hhmm=v=>pad(Math.floor(v/60))+':'+pad(v%60),deg=v=>nf0.format(v)+' °C';
  const feats=recPanel('🔥 Imprese',[rr('Più km senza fermarti','ns',v=>km(v/1000)),rr('Punto più lontano dalla partenza','far',v=>km(v/1000)+'<small>in linea d’aria</small>'),
    rr('Quota più alta raggiunta','alt',m),rr('VAM migliore in salita','vam',v=>nf0.format(v)+' m/h',out.filter(it=>!xcl(it[0],'c','r'))),rr('Discesa più grande tutta d’un fiato','dsc',m),
    rr('Più energia in un’uscita','kj',v=>nf0.format(v)+' kJ',list.filter(it=>!xcl(it[0],'p','r'))),rr('Più tempo fuori, soste comprese','el',fmtClock),
    rr('Battito più alto in bici','hr',v=>nf0.format(v)+' bpm',list),rr('Cadenza media più alta','cad',v=>nf0.format(v)+' rpm',list),
    sign('Uscita più calda',it=>rx(it,'hot'),deg,1),sign('Uscita più fredda',it=>rx(it,'cold'),deg,-1),
    sign('Partenza più mattiniera',clock,hhmm,-1),sign('Partenza più tarda',clock,hhmm,1)].filter(Boolean));
  const pf=it=>{const x=S.P.perf?.get(it[0]);return x&&it[4]>=1200?x[0]:null;};
  h+=recPanel('⚡ Sforzo',[row('Tempo in movimento più lungo',it=>it[4],v=>fmtClock(v)),
    row('Potenza media più alta su tutta l’uscita (almeno 20 min)',it=>it[4]>=1200&&!xcl(it[0],'p','r')?rx(it,'pa'):null,v=>nf0.format(v)+' W'),
    row('NP più alta su tutta l’uscita (almeno 20 min)',it=>it[4]>=1200&&!xcl(it[0],'p','r')?rx(it,'np'):null,v=>nf0.format(v)+' W'),
    row('Battiti medi più alti (almeno 20 min, dal 2025)',it=>pf(it),v=>nf0.format(v)+' bpm'),
    row('Più dislivello per km (uscite da 20 km)',it=>it[3]>=20000&&!xcl(it[0],'c','r')?it[5]/(it[3]/1000):null,v=>nf1.format(v)+' m/km')].filter(Boolean));
  const span=dayDiff(p.lo,p.hi),tot=[];
  for(const [name,len,key,lab] of [['Giorno',1,d=>d,d=>itDate(d)],['Settimana',7,mondayOf,d=>'dal '+itDate(d)],['Mese',28,d=>d.slice(0,7),d=>MESI[+d.slice(5,7)-1]+' '+d.slice(0,4)],['Anno',365,d=>d.slice(0,4),d=>d]]){
    if(span<len) continue;
    const g=new Map();for(const it of list){const k=key(it[1].slice(0,10)),t=g.get(k)||g.set(k,{k,km:0,s:0,e:0,n:0}).get(k);t.km+=it[3]/1000;t.s+=it[4];t.e+=elevR(it)||0;t.n++;}
    const V=[...g.values()],r=(l,f,fmt)=>{const b=recBest(V,f);if(b&&b[1]>0)tot.push(recRow(`${name}: ${l}`,fmt(b[1]),lab(b[0].k)));};
    r('più km',t=>t.km,km);r('più ore',t=>t.s,v=>fmtClock(v));r('più dislivello',t=>t.e,m);if(len>1)r('più uscite',t=>t.n,v=>nf0.format(v));
  }
  const days=new Map();for(const it of list){const k=it[1].slice(0,10),t=days.get(k)||days.set(k,{km:0,n:0}).get(k);t.km+=it[3]/1000;t.n++;}
  const D=[...days.keys()].sort(),first=[],range=x=>`${itDate(x[1])} – ${itDate(x[2])}`,month=k=>MESI[+k.slice(5,7)-1]+' '+k.slice(0,4);
  const many=(n,uno,tanti)=>nf0.format(n)+' '+(n===1?uno:tanti);
  const sd=recStreak(D),sw=recStreak(new Set(D.map(mondayOf)),d=>addDays(d,7)),sm=recStreak(new Set(D.map(d=>d.slice(0,7))),k=>nextMonth(+k.slice(0,4),+k.slice(5,7)).slice(0,7));
  if(sw) first.push(recRow('Più settimane di fila con almeno un’uscita',many(sw[0],'settimana','settimane'),`${itDate(sw[1])} – ${itDate(addDays(sw[2],6))}`));
  if(sd) first.push(recRow('Più giorni di fila in bici',many(sd[0],'giorno','giorni'),range(sd)));
  if(sm) first.push(recRow('Più mesi di fila con almeno un’uscita',many(sm[0],'mese','mesi'),`${month(sm[1])} – ${month(sm[2])}`));
  const gap=recBest(D.slice(1).map((d,i)=>[D[i],d]),x=>dayDiff(x[0],x[1])-1);
  if(gap&&gap[1]>0) first.push(recRow('Pausa più lunga senza bici',many(gap[1],'giorno','giorni'),`${itDate(gap[0][0])} – ${itDate(gap[0][1])}`));
  const md=recBest(D,d=>days.get(d).n);if(md&&md[1]>1) first.push(recRow('Più uscite in un giorno',nf0.format(md[1]),itDate(md[0])));
  const kms=[...days.values()].map(t=>t.km).sort((a,b)=>b-a);let ed=0;while(ed<kms.length&&kms[ed]>=ed+1)ed++;
  if(ed) first.push(recRow('Numero di Eddington',nf0.format(ed),`almeno ${ed} km in ${ed} giorni diversi`));
  const count=(l,f)=>recRow(l,nf0.format(list.filter(f).length),'');
  const T=list.reduce((t,it)=>{t.km+=it[3]/1000;t.s+=it[4];t.e+=elevS(it)||0;return t;},{km:0,s:0,e:0});
  h+=feats;
  h+=recPanel('📅 Costanza',first.concat(tot));
  h+=recPanel('🔢 Quante volte',[count('Uscite da almeno 50 km',it=>it[3]>=50000),count('Uscite da almeno 100 km',it=>it[3]>=100000),count('Uscite da almeno 150 km',it=>it[3]>=150000),count('Uscite da almeno 100 miglia',it=>it[3]>=160934),count('Uscite di più di 4 ore in movimento',it=>it[4]>14400),
    count('Uscite con almeno 1000 m di dislivello',it=>elevR(it)>=1000),count('Uscite con almeno 2000 m di dislivello',it=>elevR(it)>=2000)]);
  h+=recPanel('🌍 Totali del periodo',[recRow('Uscite',nf0.format(list.length),''),recRow('Chilometri',km(T.km),`${nf2.format(T.km/40075)} giri della Terra`),
    recRow('Ore in movimento',fmtClock(T.s),''),recRow('Dislivello',m(T.e),`${nf1.format(T.e/8848)} volte l’Everest`)]);
  return h;
}
/* ---------- record di salute ---------- */
function viewRecHealth(){
  let h=topNotices();if(!S.ready||!S.db) return h;
  if(!hasHealth()) return h+'<div class="empty"><h3>Nessun dato di salute</h3></div>';
  const p=recPer('rs'),all=hAll(),td=today();
  const days=Object.keys(all).filter(d=>d>=p.lo&&d<p.hi).sort();
  h+=recPbar('rs');
  const num=x=>typeof x==='number'&&x>0?x:null;
  const val=k=>d=>num(hGet(d,k));
  /* full = solo giorni finiti (oggi non è completo: non vale per i minimi) */
  const row=(l,f,fmt,dir=1,full=false)=>{const b=recBest(full?days.filter(d=>d<td):days,f,dir);return b?recRow(l,fmt(b[1]),itDate(b[0]),{day:b[0]}):'';};
  const u=(unit,dec)=>v=>(dec?nf1:nf0).format(v)+(unit?' '+unit:'');
  const hr=k=>d=>num(hGet(d,'heart_rate')?.[k]),sl=d=>num(hGet(d,'sleep_analysis')?.total);
  const panel=(t,rows)=>recPanel(t,rows.filter(Boolean));
  let b=panel('❤️ Cuore',[row('Battito più basso',hr('min'),u('bpm'),-1),row('Battito più alto',hr('max'),u('bpm')),
    row('FC a riposo più bassa',val('resting_heart_rate'),u('bpm'),-1),row('FC a riposo più alta',val('resting_heart_rate'),u('bpm')),
    row('HRV migliore',val('heart_rate_variability'),u('ms')),row('HRV peggiore',val('heart_rate_variability'),u('ms'),-1),
    row('VO2 max migliore',val('vo2_max'),u('ml/kg/min',1)),row('Recupero cardio migliore',val('cardio_recovery'),u('bpm'))]);
  const st=recStreak(days.filter(d=>(num(hGet(d,'step_count'))||0)>=(goal('step_count')||1e9)));
  b+=panel('👟 Passi e movimento',[row('Più passi in un giorno',val('step_count'),u('')),row('Meno passi in un giorno',val('step_count'),u(''),-1,true),
    st?recRow('Più giorni di fila con l’obiettivo passi',st[0]+(st[0]===1?' giorno':' giorni'),`${itDate(st[1])} – ${itDate(st[2])}`):'',
    row('Più km a piedi',val('walking_running_distance'),u('km',1)),row('Più calorie attive',val('active_energy'),u('kcal')),
    row('Più minuti di esercizio',val('apple_exercise_time'),u('min')),row('Più ore in piedi',val('apple_stand_hour'),u('h')),row('Più piani saliti',val('flights_climbed'),u(''))]);
  b+=panel('😴 Sonno',[row('Notte più lunga',sl,fmtSleep),row('Notte più corta',sl,fmtSleep,-1)]);
  b+=panel('🫁 Respiro e temperatura',[row('Ossigeno nel sangue più basso (media del giorno)',val('blood_oxygen_saturation'),u('%',1),-1),
    row('Respirazione più alta',val('respiratory_rate'),u('resp/min',1)),row('Respirazione più bassa',val('respiratory_rate'),u('resp/min',1),-1),
    row('Polso più caldo nel sonno',val('apple_sleeping_wrist_temperature'),u('°C',1)),row('Polso più freddo nel sonno',val('apple_sleeping_wrist_temperature'),u('°C',1),-1)]);
  b+=panel('🔊 Rumore e luce',[row('Giorno più rumoroso (ambiente)',val('environmental_audio_exposure'),u('dB')),row('Cuffie al volume più alto',val('headphone_audio_exposure'),u('dB')),
    row('Più tempo alla luce del sole',val('time_in_daylight'),u('min'))]);
  b+=panel('⚖️ Corpo',[row('Peso più basso',val('weight_body_mass'),u('kg',1),-1),row('Peso più alto',val('weight_body_mass'),u('kg',1)),
    row('Massa grassa più bassa',val('body_fat_percentage'),u('%',1),-1),row('Massa grassa più alta',val('body_fat_percentage'),u('%',1))]);
  return h+(b||'<div class="empty"><h3>Nessun dato</h3><p>In questo periodo non ci sono dati di salute.</p></div>');
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-rc]');if(!t||e.target.closest('.lytool'))return;e.preventDefault();
  const a=t.dataset.rc,v=t.dataset.v,k=t.dataset.k,R=S.REC;
  if(a==='tab') R.tab=v;
  else if(a==='view'){S.CP[k]=null;R.per[k]={v,a:today()};}
  else if(a==='shift'){if(S.CP[k])S.CP[k]=cpShift(S.CP[k],+v);else R.per[k].a=shift(R.per[k].v,R.per[k].a||today(),+v);}
  else if(a==='retry'){R.err=null;R.skip.clear();}
  else if(a==='day'){S.CP.h=null;S.H.day=v;location.hash='#salute';return;}
  render();
});
document.addEventListener('change',e=>{const k=e.target?.dataset?.rcsel;if(k){S.REC[k]=e.target.value;render();}});
