function homeSave(order){S.home={...(S.home||{}),order};render();S.db?.doc('settings/home').set({...S.home}).catch(()=>flash('Non sono riuscito a salvare la disposizione.'));}
/* anelli della prima pagina: 4 dati a scelta (✎ Personalizza) */
const RING_DEF=['sleep_analysis','step_count','recovery_time','body_battery'];
/* «ore in piedi» sostituito da Body Battery e «km a piedi» da Tempo di recupero (finché lui non sceglie di nuovo gli anelli) */
const homeRings=()=>{const r=S.home?.rings;return Array.isArray(r)&&r.length===4?r.map(k=>!S.home.bbOk&&k==='apple_stand_hour'?'body_battery':!S.home.rcOk&&k==='walking_running_distance'?'recovery_time':k):RING_DEF;};
function ringsSave(i,k){const r=[...homeRings()];r[i]=k;S.home={...(S.home||{}),order:homeLayout(),rings:r,bbOk:true,rcOk:true};render();S.db?.doc('settings/home').set({...S.home}).catch(()=>flash('Non sono riuscito a salvare.'));}
function ringOne(k,d){
  if(k==='body_battery'){const r=bbDay(d),ok=r&&r!=='loading';return `<a class="hring" href="#salute/body_battery">${ring(ok?r.now/100:0,ok?bbCol(r.now):HC.blue,r==='loading'?'…':ok?nf0.format(r.now):'—','body<br>battery')}<span class="hrsub">${ok?`+${r.ch} · −${r.dr}`:'&nbsp;'}</span></a>`;}
  if(k==='recovery_time'){const ok=vitReady(srNeed(addDays(d,-6),d));if(ok)srSim(addDays(d,-6),d);const q=ok?srQ(d):null,v=q?.hasHr?q.rcNow:null;
    /* recuperato (0 h): mostra il livello di stress del giorno */
    if(v===0&&q.sa!=null){const L=srLvl(q.sa);return `<a class="hring" href="#salute/stress">${ring(q.sa/100,L[2],nf0.format(q.sa),'stress')}<span class="hrsub">${L[1].toLowerCase()} · recuperato</span></a>`;}
    return `<a class="hring" href="#salute/recovery_time">${ring(v==null?0:Math.min(1,v/72),HC.teal,!ok?'…':v==null?'—':nf0.format(v)+' h','recupero')}<span class="hrsub">${v==null?'&nbsp;':v?'massimo oggi '+q.rcHi+' h':'recuperato'}</span></a>`;}
  const sum=HSUM.has(k)||k==='sleep_analysis',[,lv]=sum?[d,hGet(d,k)]:hLatest(k,d,30),v=k==='sleep_analysis'?lv?.total:k==='heart_rate'&&lv&&typeof lv==='object'?lv.avg:lv;
  const g=goal(k),avg=hAvg(k,d,30),frac=v==null?0:g?v/g:avg?v/(avg*1.25):1;
  const sub=k==='sleep_analysis'?(lv?.sleepStart?`${lv.sleepStart.slice(11,16)} → ${(lv.sleepEnd||'').slice(11,16)}`:'stanotte'):k==='apple_stand_hour'&&g?'obiettivo '+nf0.format(g):vsAvg(k,d,v);
  const lbl=(k==='sleep_analysis'?'sonno':(HLBL[k]||k.replace(/_/g,' ')).toLowerCase())+(k!=='sleep_analysis'&&hUnit(k)&&!/km|passi|ore|minuti/i.test(HLBL[k]||'')?' · '+hUnit(k):'');
  const col=k==='sleep_analysis'?HC.sleep:HCOL[k]||HC.blue;
  return `<a class="hring" href="#salute/${k}">${ring(frac,col,hFmt(k,lv),lbl)}<span class="hrsub">${sub||'&nbsp;'}</span></a>`;}
function healthStrip(){
  if(!window.__ck||!hasHealth()) return '';
  const d=today(),R=homeRings();
  let h=`<div class="hrings home">${R.map(k=>ringOne(k,d)).join('')}</div>`;
  if(S.homeEdit){const av=Object.keys(HLBL).filter(m=>RING_DEF.includes(m)||hLatest(m,d,3650)[0]!=null);
    h+=`<div class="ringpick">${R.map((k,i)=>`<label><span class="small">Anello ${i+1}</span><select data-chg="homering" data-k="${i}">${av.map(m=>`<option value="${m}" ${m===k?'selected':''}>${esc(HLBL[m]||m)}</option>`).join('')}</select></label>`).join('')}</div>`;}
  return h;
}
function vsAvg(k,d,v){const a=hAvg(k,d,30);if(v==null||!a)return '';const p=Math.round((v-a)/a*100);return `${p>=0?'▲ +':'▼ '}${p}% sulla media`;}
/* ---------- pagina Salute ---------- */
/* con un periodo personalizzato: giorno di riferimento = ultimo del periodo, valori = media al giorno */
function cpDay(){const c=S.CP.h;if(!c)return S.H.day;const l=addDays(c.hi,-1);return l>today()?today():l;}
function hPer(k,d){const c=S.CP.h;if(!c)return hGet(d,k);const v=[];for(let x=c.lo;x<c.hi&&x<=today();x=addDays(x,1)){const y=hGet(x,k);if(y!=null)v.push(y);}
  if(!v.length)return null;const m=a=>a.reduce((s,n)=>s+n,0)/a.length;if(typeof v[0]!=='object')return m(v);
  const o={};for(const f of new Set(v.flatMap(y=>Object.keys(y)))){const n=v.map(y=>y[f]).filter(y=>typeof y==='number');if(n.length)o[f]=m(n);}return o;}
function ring(frac,color,big,small){const r=42,c=2*Math.PI*r,f=Math.max(0,Math.min(1,frac||0));
  return `<div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" class="rbg"/><circle cx="50" cy="50" r="${r}" stroke="${color}" stroke-dasharray="${(c*f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)" class="rfg"/></svg><div class="rin"><b>${big}</b><span>${small}</span></div></div>`;}
function spark(series,color,kind){
  const v=series.map(x=>x[1]),ok=v.filter(x=>x!=null);if(ok.length<2) return '<div class="spark empty">pochi dati</div>';
  const W=300,H=60,mn=Math.min(...ok),mx=Math.max(...ok),lo=kind==='bar'?0:mn-(mx-mn)*.15,hi=mx+(mx-mn)*.1||mx+1;
  const X=i=>i/(v.length-1)*W,Y=x=>H-(x-lo)/((hi-lo)||1)*H;
  if(kind==='bar'){const bw=W/v.length*.7;return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${v.map((x,i)=>x==null?'':`<rect x="${(i*W/v.length+W/v.length*.15).toFixed(1)}" y="${Y(x).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H-Y(x)).toFixed(1)}" rx="1.5" fill="${color}" opacity="${i===v.length-1?1:.55}"/>`).join('')}</svg>`;}
  let d='';v.forEach((x,i)=>{if(x==null)return;d+=(d?'L':'M')+X(i).toFixed(1)+','+Y(x).toFixed(1);});
  const li=v.length-1-[...v].reverse().findIndex(x=>x!=null);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><circle cx="${X(li)}" cy="${Y(v[li])}" r="3.5" fill="${color}"/></svg>`;
}
const HC={sleep:'#8b7cf6',heart:'#ef5a6f',green:'#2fbf71',orange:'#f59e0b',blue:'#3b9eff',teal:'#14b8a6',gray:'#9aa0a6'};
function hcard(k,title,color,opts={}){
  const d=cpDay(),n=S.H.range;
  if(hLatest(k,d,3650)[0]==null&&!opts.btn) return '';
  const pv=S.CP.h?hPer(k,d):null;
  const [ld,lv]=pv!=null?[d,pv]:opts.exact?[d,hPer(k,d)]:hLatest(k,d);
  const v=k==='sleep_analysis'?lv?.total:k==='heart_rate'?lv?.avg:lv;
  const avg=hAvg(k,ld||d,30);
  let dl='';if(v!=null&&avg){const p=(v-avg)/avg*100;const good=opts.lowGood?p<0:p>0;dl=`<span class="hd ${Math.abs(p)<3?'':good?'up':'down'}">${p>=0?'▲':'▼'} ${nf0.format(Math.abs(p))}% vs media 30 gg</span>`;}
  const unit=k==='sleep_analysis'?'':(HUNIT[k]??S.H.meta?.units?.[k]??'');
  return `<a class="hcard hlink" href="#salute/${k}"><div class="hct"><span class="hdot" style="background:${color}"></span>${title}${opts.btn||''}<span class="hgo">›</span></div>
    <div class="hcv">${k==='sleep_analysis'?fmtSleep(v):hFmt(k,v)}<small> ${esc(unit)}</small></div>
    <div class="hcs">${k==='heart_rate'&&isFinite(lv?.min)&&isFinite(lv?.max)?`min ${nf0.format(lv.min)} · max ${nf0.format(lv.max)} bpm · `:''}${ld&&ld!==d?`ultimo dato: ${itDate(ld)} · `:''}${dl}</div>${spark(hSeries(k,d,n),color,opts.bar?'bar':'line')}</a>`;
}
function sleepCard(){
  const d=cpDay(),sl=hPer('sleep_analysis',d);
  if(!sl) return `<a class="hcard hlink" href="#salute/sleep_analysis"><div class="hct"><span class="hdot" style="background:${HC.sleep}"></span>Sonno<span class="hgo">›</span></div><p class="small">Nessun dato di sonno per questa notte.</p></a>`;
  const ph=[['deep','Profondo','#5b4bdb'],['core','Leggero (core)','#8b7cf6'],['rem','REM','#38bdf8'],['awake','Sveglio','#f59e0b']];
  const tot=ph.reduce((a,[k])=>a+(sl[k]||0),0)||1;
  return `<a class="hcard hlink" href="#salute/sleep_analysis"><div class="hct"><span class="hdot" style="background:${HC.sleep}"></span>Sonno${sl.sleepStart?`<span class="hsub">${sl.sleepStart.slice(11,16)} → ${(sl.sleepEnd||'').slice(11,16)}</span>`:''}</div>
    <div class="hcv">${fmtSleep(sl.total)}</div>
    <div class="sbar">${ph.map(([k,l,c])=>sl[k]?`<i style="flex:${sl[k]};background:${c}" title="${l}: ${fmtSleep(sl[k])}"></i>`:'').join('')}</div>
    <div class="slegend">${ph.map(([k,l,c])=>sl[k]?`<span><i style="background:${c}"></i>${l} <b>${fmtSleep(sl[k])}</b> · ${Math.round(sl[k]/tot*100)}%</span>`:'').join('')}</div>
    <div class="hcs">media 30 gg: ${fmtSleep(hAvg('sleep_analysis',d,30))}</div></a>`;
}
function viewHealth(){
  const hm=location.hash.match(/^#salute\/(\w+)/);if(hm&&hasHealth())return viewHealthMetric(hm[1]);
  let h='';const H=S.H;if(!H.day)H.day=today();const cp=S.CP.h,d=cpDay();
  const msg=H.proc||H.err||H.info?.total||H.bad||H.skipped||H.foreign;
  if(msg){h+='<div class="bar tbar">';
  if(H.proc) h+=`Elaboro i dati arrivati dall’iPhone… ${H.proc.n}${H.proc.tot?' di '+H.proc.tot:''} (lascia la pagina aperta)`;
  else if(H.err) h+=`<span style="color:var(--bad)">Errore nel leggere i dati arrivati (${esc(H.err.code||'')}).</span> <button class="btn" data-act="hproc">Riprova</button>`;
  else h+=`${H.info?.total?`<b>${H.info.total} invii in coda</b> · `:''}${H.bad?`${H.bad} invii illeggibili scartati · `:''}${H.skipped?`Scartate ${H.skipped} uscite in bici precedenti al 19/11/2026 · `:''}${H.foreign?`Ignorate ${H.foreign} copie scritte da altre app (es. Strava) · `:''}<button class="btn ghost" data-act="hproc">↻ Controlla</button>`;
  h+='</div>';}
  if(!hasHealth()) return h+hSetup(true);
  if(H.showSetup) h+=hSetup(false);
  h+=`<div class="ctl"><div class="nav"><button class="btn arrow" data-act="hprev" aria-label="Indietro">‹</button><strong>${cpTitle('h',cp?cpLabel(cp.lo,cp.hi):`${GGL[(new Date(d+'T12:00:00').getDay()+6)%7]} ${+d.slice(8,10)} ${MESI3[+d.slice(5,7)-1]} ${d.slice(0,4)}`)}</strong><button class="btn arrow" data-act="hnext" aria-label="Avanti" ${(cp?cp.hi>today():d>=today())?'disabled':''}>›</button><button class="btn" data-act="htoday">Oggi</button></div>
    <div class="seg">${[[7,'7 gg'],[30,'30 gg'],[90,'90 gg'],[365,'1 anno']].map(([v,l])=>`<button class="${H.range===v?'on':''}" data-act="hrange" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  const st=hPer('step_count',d),sl=hPer('sleep_analysis',d),ex=hPer('apple_exercise_time',d);
  if(cp) h+=`<p class="small">Media al giorno del periodo (${dayDiff(cp.lo,cp.hi)} giorni).</p>`;
  h+=`<div class="hrings">${ring((sl?.total||0)/goal('sleep_analysis'),HC.sleep,fmtSleep(sl?.total),'sonno / '+nf1.format(goal('sleep_analysis'))+' h')}${ring((st||0)/goal('step_count'),HC.green,st!=null?nf0.format(st):'—','passi / '+nf0.format(goal('step_count')))}${bbRing(d)}${ring((ex||0)/goal('apple_exercise_time'),HC.orange,ex!=null?nf0.format(ex):'—','min esercizio / '+nf0.format(goal('apple_exercise_time')))}</div>`;
  /* l'ordine nel codice decide i colori (nth-child): i nuovi riquadri vanno in fondo; l'ordine a schermo lo decide «order» (FC minima accanto alle altre FC) */
  const ho=(n,t)=>t.replace('class="hcard','style="order:'+n+'" class="hcard');
  h+='<h3 class="hsec">Sonno e recupero</h3><div class="hgrid">'+ho(2,sleepCard())+ho(3,hcard('heart_rate','Frequenza cardiaca',HC.heart,{lowGood:true}))+ho(6,hcard('heart_rate_variability','HRV',HC.green))+ho(5,hcard('resting_heart_rate','FC a riposo',HC.heart,{lowGood:true}))+ho(7,hcard('respiratory_rate','Frequenza respiratoria',HC.blue,{lowGood:true}))+ho(8,hcard('blood_oxygen_saturation','Ossigeno nel sangue',HC.teal))+ho(1,bbCard())+ho(9,hcard('breathing_disturbances','Disturbi del respiro',HC.teal,{lowGood:true}))+ho(10,vitalsTile())+ho(11,tempTile())+ho(4,hcard('heart_rate_min','FC minima',HC.heart,{lowGood:true}))+ho(12,srCard('stress'))+ho(13,srCard('recovery_time'))+'</div>';
  h+='<h3 class="hsec">Attività</h3><div class="hgrid">'+hcard('step_count','Passi',HC.green,{exact:true,bar:true})+hcard('walking_running_distance','Km a piedi',HC.blue,{exact:true,bar:true})+hcard('active_energy','Calorie attive',HC.orange,{exact:true,bar:true})+hcard('apple_exercise_time','Minuti di esercizio',HC.orange,{exact:true,bar:true})+hcard('apple_stand_hour','Ore in piedi',HC.teal,{exact:true,bar:true})+hcard('flights_climbed','Piani saliti',HC.gray,{exact:true,bar:true})+'</div>';
  if(S.HFTP) setTimeout(()=>{if(!S.P.map&&S.db&&!S.P.pcLoading){S.P.pcLoading=true;loadPC().then(render).catch(()=>{});}},0);
  h+='<h3 class="hsec">Corpo e forma</h3><div class="hgrid">'+hcard('weight_body_mass','Peso',HC.blue,{btn:'<button class="linkbtn hbtn" data-act="hweight">+ aggiungi</button>'})+(()=>{const f=ftpAt(today()),w=weightAt();let e=S.P.map?eFTP(42):null;if(!e?.ok&&S.P.map)e=eFTP(90);
    return `<button class="hcard hlink ftpcard ${S.HFTP?'on':''}" data-act="hftp"><div class="hct"><span class="hdot" style="background:#7b4fd6"></span>FTP</div><div class="hcv">${f?nf0.format(f):'—'}<small> W</small></div><div class="hcs">${f&&w?nf2.format(f/w)+' W/kg':''}${e?.ok?` · stimato ${e.ftp} W`:''} · storico ›</div></button>`;})()+hcard('vo2_max','VO2 max',HC.green)+hcard('body_fat_percentage','Massa grassa',HC.gray,{lowGood:true})+hcard('walking_heart_rate_average','FC media camminando',HC.heart,{lowGood:true})+aerTile()+'</div>';
  if(S.HFTP) h+=prFtpCard()+eftpCard();
  /* altri dati presenti */
  const shown=new Set(['sleep_analysis','heart_rate_variability','resting_heart_rate','respiratory_rate','blood_oxygen_saturation','step_count','walking_running_distance','active_energy','apple_exercise_time','apple_stand_hour','flights_climbed','weight_body_mass','vo2_max','body_fat_percentage','walking_heart_rate_average','apple_sleeping_wrist_temperature','weight_manual']);
  const other=new Set();for(const v of Object.values(hAll()))for(const k of Object.keys(v))if(!shown.has(k))other.add(k);
  if(other.size) h+=`<h3 class="hsec">Altri dati</h3><div class="panel"><table class="t">${[...other].sort().map(k=>{const pv=cp?hPer(k,d):null,[ld,lv]=pv!=null?[null,pv]:hLatest(k,d);return `<tr><td>${esc(HLBL[k]||k.replace(/_/g,' '))}</td><td class="mono">${hFmt(k,lv)} ${esc(HUNIT[k]??S.H.meta?.units?.[k]??'')}</td><td class="small">${ld?itDate(ld):''}</td></tr>`;}).join('')}</table></div>`;
  /* allenamenti dal Watch */
  if(H.works.size) h+=`<h3 class="hsec">Allenamenti da Apple Watch</h3><div class="panel"><div class="alist">${[...H.works.values()].sort((a,b)=>a.start<b.start?1:-1).map(w=>{const it=watchItem(w.id);return rideRow(it,'y');}).join('')}</div></div>`;
  return h;
}
function hSetup(first){
  const url=location.origin+'/api/health/ingest',tok=S.H.info?.token;
  return `<div class="panel hsetup">${first?'<h3>Collega Apple Salute</h3><p>I dati arrivano dall’iPhone con l’app <b>Health Auto Export</b> (Premium per l’invio automatico).</p>':'<h3>Come collegare l’iPhone</h3>'}
  ${tok===false?'<p class="notice bad">Manca il segreto <b>HEALTH_TOKEN</b> su Cloudflare: aggiungilo prima.</p>':''}
  <ol><li>In Health Auto Export apri <b>Automazioni</b> → <b>Nuova automazione</b> → tipo <b>REST API</b>.</li>
  <li><b>URL</b>: <code class="sel-all">${esc(url)}</code> <button class="linkbtn" data-act="hcopy" data-v="${esc(url)}">copia</button></li>
  <li><b>Headers</b>: aggiungi chiave <code>x-token</code> con valore la tua parola <b>HEALTH_TOKEN</b>.</li>
  <li><b>Formato</b>: JSON, versione 2. <b>Raggruppa per</b> (Aggregation): <b>Giorni</b>. Attiva <b>Batch requests</b> se c’è.</li>
  <li><b>Dati</b>: Metriche di salute → seleziona tutto. Per la prima prova attiva anche <b>Allenamenti</b> con intervallo “ieri/oggi”, così arriva solo l’ultimo.</li>
  <li>Premi <b>Esporta manualmente</b> (Manual export) con intervallo da quando vuoi: arrivano qui e l’app li elabora da sola.</li></ol>
  <p class="small"><b>Regole per gli allenamenti:</b> le uscite in bici di prima del 19/11/2026 vengono scartate; gli altri allenamenti di prima del 19/11 doppi con Strava tengono la versione Apple; dal 19/11 in poi i doppioni restano tutti e due e l’app ti chiede quale tenere (per le uscite col Karoo vince il Karoo).</p>
  <label class="toggle"><input type="checkbox" data-chg="hacceptold" ${S.H.opts?.acceptOldBike?'checked':''}> Prova di confronto: accetta per ora anche le uscite in bici precedenti al 19/11 (poi spegnilo)</label></div>`;
}

/* ================= KAROO (Hammerhead) via intervals.icu — solo versione Cloudflare ================= */
S.K={doc:null,ver:0,sync:null,err:null,off:false};
const ivZ=s=>String(s||'').replace(/Z$/,'');
const isKarooIv=a=>/karoo|hammerhead|igps|binavi/i.test(String(a.device_name||'')+' '+String(a.source||''));
async function iv(path){
  const r=await fetch('/api/intervals?path='+encodeURIComponent(path),{credentials:'same-origin'});
  if(r.status===409){S.K.off=true;throw {code:'no_intervals'};}
  if(r.status===429) throw {code:'rate',message:'rate limit'};
  if(r.status===404) throw {code:'tool_error',message:'Non trovato su intervals.icu'};
  if(!r.ok) throw {code:'http_'+r.status,message:'intervals.icu ha risposto '+r.status};
  return r.json();
}
async function syncKaroo(force){
  if(!window.__ck||!S.db||S.K.sync||S.K.off) return;
  const cur=S.K.doc||{};
  if(!force&&cur.syncedAt&&Date.now()-Date.parse(cur.syncedAt)<10*60000) return;
  S.K.sync=true;S.K.err=null;render();
  try{
    const items={...(cur.items||{})};
    const oldest=cur.syncedAt&&!force?addDays(cur.syncedAt.slice(0,10),-14):'2015-01-01';
    const list=await iv(`/athlete/ATH/activities?oldest=${oldest}&newest=${addDays(today(),1)}`);
    const seen={};
    for(const a of Array.isArray(list)?list:[]){
      const k=(a.source||'?')+' · '+(a.device_name||'?');seen[k]=(seen[k]||0)+1;
      if(!isKarooIv(a)) continue;
      items[String(a.id)]=[String(a.id),ivZ(a.start_date_local),a.type||'Ride',Number(a.distance)||0,Number(a.moving_time)||0,Number(a.total_elevation_gain)||0,String(a.name||'Uscita'),String(a.device_name||'Karoo'),(Array.isArray(a.interval_summary)&&a.interval_summary.some(x=>/^\s*([2-9]|\d\d+)\s*x/i.test(String(x))))?1:0];
    }
    await S.db.doc('karoo/index').set({items,syncedAt:new Date().toISOString(),seen:force||!cur.seen?seen:{...cur.seen,...seen}});
  }catch(e){if(e.code!=='no_intervals')S.K.err=e;}
  S.K.sync=null;render();
}
/* abbinamento con le uscite Strava (stesso orario di partenza, ±5 min) */
