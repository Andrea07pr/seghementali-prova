/* ===================== Analisi power meter (PMA) =====================
   Modulo INDIPENDENTE: non usa niente del resto dell'app (niente S, niente render()).
   Per farne un'app a sé bastano questo file + pma.css e una pagina che chiami:
     PMA.mount(elemento, host)
   host (tutto facoltativo):
     back()            → torna indietro
     preload()         → Promise<sorgente grezza> caricata subito (es. l'attività aperta)
     loadLink(url)     → Promise<sorgente grezza> per i link (es. Strava)
   sorgente grezza = {name, fit:ArrayBuffer} oppure {name, streams:{time,watts,cadence,temp,heart_rate,left_right_balance,lte,rte,lps,rps}, start:secondi unix|null}
   Funzioni riusabili anche fuori: PMA.parseFit(buf) · PMA.pmOf(dispositivi) · PMA.lrStats(watt,bilanciamento,extra) · PMA.lrRows(stat)
   Niente viene salvato: tutto resta nel browser. */
(function(){
'use strict';
const COL=['#2f7fd0','#e0531f','#16a34a'];
const CH=['w','cad','tmp','alt','hr','lrb','lte','rte','lps','rps'];
const nf=(v,d=0)=>v==null||!isFinite(v)?'—':Number(v).toLocaleString('it-IT',{minimumFractionDigits:d,maximumFractionDigits:d});
const sg=(v,d=1)=>v==null||!isFinite(v)?'—':(v>0?'+':v<0?'−':'±')+nf(Math.abs(v),d);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clk=s=>{s=Math.round(s);const neg=s<0;s=Math.abs(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (neg?'−':'')+(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');};
const pc=(r,d=1)=>r==null||!isFinite(r)?'—':sg((r-1)*100,d)+'%';

/* ---------------- lettura file ---------------- */
function parseFit(buf){
  const u8=new Uint8Array(buf),dv=new DataView(buf),hs=u8[0];
  if(u8.length<14||String.fromCharCode(u8[8],u8[9],u8[10],u8[11])!=='.FIT')throw new Error('Non è un file FIT valido');
  const end=Math.min(buf.byteLength,hs+dv.getUint32(4,true)),defs={},rec=[],devs=new Map();let p=hs,last=0;
  const BS={0:1,1:1,2:1,3:2,4:2,5:4,6:4,7:1,8:4,9:8,10:1,11:2,12:4,13:1,14:8,15:8,16:8};
  const INV={0:0xff,1:0x7f,2:0xff,3:0x7fff,4:0xffff,5:0x7fffffff,6:0xffffffff,10:0,11:0,12:0,13:0xff};
  const one=(o,b,le)=>{switch(b){case 0:case 2:case 10:case 13:return u8[o];case 1:return dv.getInt8(o);case 3:return dv.getInt16(o,le);case 4:case 11:return dv.getUint16(o,le);case 5:return dv.getInt32(o,le);case 6:case 12:return dv.getUint32(o,le);case 8:return dv.getFloat32(o,le);case 9:return dv.getFloat64(o,le);default:return null;}};
  const rd=(o,size,bt,le)=>{const b=bt&0x1f;if(b===7){let s='';for(let i=0;i<size&&u8[o+i];i++)s+=String.fromCharCode(u8[o+i]);return s;}if(size!==(BS[b]||1))return null;const v=one(o,b,le);return v===INV[b]?null:v;};
  while(p<end){
    const h=u8[p++];let d,ts=null;
    if(h&0x80){d=defs[(h>>5)&3];const o=h&0x1f;ts=(last&~0x1f)+o;if(o<(last&0x1f))ts+=0x20;last=ts;}
    else if(h&0x40){const le=u8[p+1]===0,g=dv.getUint16(p+2,le),n=u8[p+4];p+=5;const f=[];for(let i=0;i<n;i++){f.push([u8[p],u8[p+1],u8[p+2]]);p+=3;}let ds=0;if(h&0x20){const nd=u8[p++];for(let i=0;i<nd;i++){ds+=u8[p+1];p+=3;}}defs[h&0x0f]={g,le,f,ds};continue;}
    else d=defs[h&0x0f];
    if(!d)throw new Error('File FIT non leggibile');
    const v={};for(const [num,size,bt] of d.f){if(p+size>u8.length)return done();v[num]=rd(p,size,bt,d.le);p+=size;}p+=d.ds;
    if(ts!=null)v[253]=ts;else if(v[253]!=null)last=v[253];
    if(d.g===20&&v[253]!=null){const b=v[30];rec.push({t:v[253]+631065600,w:v[7],cad:v[4],hr:v[3],tmp:v[13],alt:v[78]!=null?v[78]/5-500:v[2]!=null?v[2]/5-500:null,lrb:b!=null&&(b&0x7f)>0&&(b&0x7f)<100?((b&0x80)?100-(b&0x7f):(b&0x7f)):null,lte:v[43]!=null?v[43]/2:null,rte:v[44]!=null?v[44]/2:null,lps:v[45]!=null?v[45]/2:null,rps:v[46]!=null?v[46]/2:null});}
    else if(d.g===23){const k=v[0]??'x',o=devs.get(k)||{};devs.set(k,{idx:k,type:v[1]??o.type,manu:v[2]??o.manu,serial:v[3]??o.serial,prod:v[4]??o.prod,name:v[27]||o.name});}
  }
  return done();
  function done(){return {rec,devs:[...devs.values()]};}
}
const MANU={1:'Garmin',7:'Quarq',9:'SRM',263:'Favero',268:'SRAM'};
/* quale misuratore di potenza c'è nel file (dai “device_info” del FIT) */
function pmOf(devs){
  const D=(devs||[]).filter(Boolean),P11=D.filter(d=>d.type===11);
  const L=P11.length?P11:D.filter(d=>(d.type==null||d.type===11)&&([7,9,263].includes(d.manu)||/assioma|quarq|power|favero/i.test(d.name||'')));
  if(!L.length)return null;
  const d=L[0],nm=/[a-z]/i.test(d.name||'')?d.name:'',quarq=d.manu===7||d.manu===268||/quarq|sram/i.test(nm),fav=d.manu===263||/assioma|favero/i.test(nm);
  let label=nm;
  if(!label)label=fav?'Favero Assioma'+(d.prod===12?' Duo':d.prod===10?' Uno':''):quarq?'SRAM/Quarq':(MANU[d.manu]||'Misuratore')+(d.prod!=null?' (modello '+d.prod+')':'');
  else if(fav&&!/favero/i.test(label))label='Favero '+label;
  else if(quarq&&!/sram|quarq/i.test(label))label='SRAM/Quarq '+label;
  if(d.serial)label+=' · n° …'+String(d.serial).slice(-4);
  return {label,kind:quarq?'quarq':fav?'favero':'altro',serial:d.serial??null};
}
function parseXml(txt){
  const doc=new DOMParser().parseFromString(txt,'application/xml');
  let pts=[...doc.getElementsByTagNameNS('*','trkpt')];if(!pts.length)pts=[...doc.getElementsByTagNameNS('*','Trackpoint')];
  if(!pts.length)throw new Error('Nel file non ci sono punti registrati');
  const rows=[];
  for(const p of pts){const r={};for(const e of p.getElementsByTagName('*')){const k=e.localName.toLowerCase(),v=e.textContent.trim();
    if(k==='time')r.t=Date.parse(v)/1000;else if(k==='power'||k==='watts'||k==='powerinwatts')r.w=+v;else if(k==='cad'||k==='cadence')r.cad=+v;else if(k==='atemp'||k==='temp'||k==='temperature')r.tmp=+v;else if(k==='hr'||k==='heartratebpm')r.hr=+v;else if(k==='ele'||k==='altitudemeters')r.alt=+v;}
    if(r.t!=null&&isFinite(r.t))rows.push(r);}
  return rows;
}
function parseCsv(txt){
  const lines=txt.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);if(lines.length<10)throw new Error('File di testo troppo corto');
  let sep=null;for(const s of ['\t',';',',',/\s+/]){const c=lines.slice(1,13).map(l=>l.split(s).length);if(c[0]>=2&&c.every(x=>x===c[0])){sep=s;break;}}
  const cells=l=>sep?l.split(sep).map(x=>x.trim().replace(/^"|"$/g,'')):[l];
  const hdr=/[a-z]/i.test(lines[0].replace(/\d{4}-\d\d-\d\d[T ][\d:.]+Z?|[eE][+-]?\d/g,''));
  const H=hdr?cells(lines[0]).map(x=>x.toLowerCase()):[];
  const f=re=>H.findIndex(h=>re.test(h));
  const it=hdr?f(/time|tempo|sec|timestamp|elapsed|^t$|^ora/):(sep?0:-1),iw=hdr?f(/watt|power|potenza|pwr|^w$/):(sep?1:0),ic=hdr?f(/cad|rpm/):(sep?2:-1),
    itp=hdr?f(/temp(?!o)/):-1,ih=hdr?f(/^hr|heart|bpm|cardio|^fc/):-1,ib=hdr?f(/bal|^lr|l\/r/):-1;
  if(iw<0)throw new Error('Nel file di testo non trovo la colonna della potenza (watt/power)');
  const nv=x=>{if(x==null||x==='')return null;const v=parseFloat(sep===','?x:x.replace(',','.'));return isFinite(v)?v:null;};
  const tv=x=>{if(x==null||x==='')return null;if(/^\d+([.,]\d+)?$/.test(x)){let v=+x.replace(',','.');if(v>1e12)v/=1000;return v;}
    if(/^\d+:\d\d(:\d\d([.,]\d+)?)?$/.test(x)){const q=x.replace(',','.').split(':').map(Number);return q.length===3?q[0]*3600+q[1]*60+q[2]:q[0]*60+q[1];}const d=Date.parse(x);return isNaN(d)?null:d/1000;};
  const rows=[];lines.slice(hdr?1:0).forEach((l,k)=>{const c=cells(l);const t=it>=0?tv(c[it]):k;if(t==null)return;const b=ib>=0?nv(c[ib]):null;
    rows.push({t,w:nv(c[iw]),cad:ic>=0?nv(c[ic]):null,tmp:itp>=0?nv(c[itp]):null,hr:ih>=0?nv(c[ih]):null,lrb:b!=null&&b>0&&b<100?b:null});});
  return rows;
}
/* righe {t,w,cad,...} → sorgente a 1 secondo */
function fromRows(name,rows,devs){
  rows=rows.filter(r=>r.t!=null&&isFinite(r.t)).sort((a,b)=>a.t-b.t);
  if(rows.length<10)throw new Error('Troppi pochi dati nel file');
  const t0=rows[0].t,n=Math.round(rows[rows.length-1].t-t0)+1;if(n>48*3600)throw new Error('File troppo lungo (oltre 48 ore)');
  const ch={};for(const k of CH)if(rows.some(r=>r[k]!=null&&isFinite(r[k])))ch[k]=new Array(n).fill(null);
  for(const r of rows){const i=Math.round(r.t-t0);for(const k in ch){const v=r[k];if(v!=null&&isFinite(v))ch[k][i]=v;}}
  for(const k in ch){const a=ch[k];let last=null,gap=0;for(let i=0;i<n;i++){if(a[i]!=null){last=a[i];gap=0;}else if(last!=null&&++gap<=2)a[i]=last;}}
  if((!ch.w||!ch.w.some(v=>v>0))&&!ch.tmp&&!ch.hr)throw new Error('In “'+name+'” non ci sono potenza, temperatura o battito');
  if(ch.w&&!ch.w.some(v=>v>0))delete ch.w;
  return {name,start:t0>1e8?t0:null,n,ch,pm:pmOf(devs)};
}
async function gunzip(buf){const u=new Uint8Array(buf);if(u[0]===0x1f&&u[1]===0x8b)return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return buf;}
async function fromRaw(x){
  if(x.fit){const F=parseFit(await gunzip(x.fit));return fromRows(x.name,F.rec,F.devs);}
  const s=x.streams||{},t=s.time||[],st=x.start??0,K={watts:'w',cadence:'cad',temp:'tmp',altitude:'alt',heart_rate:'hr',left_right_balance:'lrb',lte:'lte',rte:'rte',lps:'lps',rps:'rps'};
  const rows=t.map((v,i)=>{const r={t:st+Number(v)};for(const k in K){const a=s[k];if(Array.isArray(a)&&a[i]!=null)r[K[k]]=Number(a[i]);}return r;});
  return fromRows(x.name,rows,x.devs||[]);
}
async function parseFile(file){
  const nm=file.name.replace(/\.gz$/i,''),buf=await gunzip(await file.arrayBuffer());
  if(/\.fit$/i.test(nm))return fromRaw({name:nm,fit:buf});
  const txt=new TextDecoder().decode(buf);
  return fromRows(nm,txt.trimStart().startsWith('<')?parseXml(txt):parseCsv(txt),[]);
}

/* ---------------- calcoli ---------------- */
const mean=a=>{let s=0,n=0;for(const v of a)if(v!=null){s+=v;n++;}return n?s/n:null;};
/* media mobile centrata su w secondi (null se mancano più del 30% dei dati) */
function roll(a,w){const n=a.length,o=new Array(n).fill(null),h=Math.floor(w/2);let s=0,c=0;
  for(let i=0;i<n+h;i++){if(i<n&&a[i]!=null){s+=a[i];c++;}const j=i-w;if(j>=0&&j<n&&a[j]!=null){s-=a[j];c--;}const m=i-h;if(m>=0&&m<n&&c>=w*.7)o[m]=s/c;}return o;}
const best=(a,d)=>{if(a.length<d)return null;let s=0,m=null;for(let i=0;i<a.length;i++){s+=a[i]??0;if(i>=d)s-=a[i-d]??0;if(i>=d-1&&(m==null||s/d>m))m=s/d;}return m;};
const np=a=>{const r=roll(a,30);let s=0,n=0;for(const v of r)if(v!=null){s+=v**4;n++;}return n?(s/n)**.25:null;};
function pear(x,y){const n=x.length;if(n<3)return null;const mx=x.reduce((a,b)=>a+b)/n,my=y.reduce((a,b)=>a+b)/n;let sxy=0,sxx=0,syy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sxx+=(x[i]-mx)**2;syy+=(y[i]-my)**2;}return sxx&&syy?{r:sxy/Math.sqrt(sxx*syy),b:sxy/sxx}:null;}
const ratioOf=L=>{let x=0,y=0;for(const p of L){x+=p.x;y+=p.y;}return x?y/x:null;};

/* bilanciamento sinistra/destra (lrb = % sinistra). Usato anche dalla pagina dell'attività */
function lrStats(w,lrb,x){
  x=x||{};const n=Math.min(w?.length||0,lrb?.length||0),idx=[];
  for(let i=0;i<n;i++){const v=w[i],b=lrb[i];if(v!=null&&v>=30&&b!=null&&b>0&&b<100)idx.push(i);}
  if(idx.length<60)return null;
  const L=ii=>{let s=0,sw=0;for(const i of ii){s+=w[i]*lrb[i];sw+=w[i];}return sw?s/sw:null;};
  const ws=idx.map(i=>w[i]).sort((a,b)=>a-b),q=f=>ws[Math.floor(f*(ws.length-1))],mw=ws.reduce((a,b)=>a+b,0)/ws.length;
  const o={n:idx.length,avg:L(idx),thr:Math.max(q(.95),mw*1.5),q1:q(.25),q3:q(.75)};
  const sp=idx.filter(i=>w[i]>=o.thr);o.spike=sp.length>=5?L(sp):null;
  o.low=L(idx.filter(i=>w[i]<=o.q1));o.high=L(idx.filter(i=>w[i]>=o.q3));
  const k=Math.floor(idx.length/3);o.first=L(idx.slice(0,k));o.last=L(idx.slice(-k));
  /* i 3 sprint più forti (5 s), lontani almeno 60 s */
  const w5=roll(w.slice(0,n),5),cand=[];for(let i=0;i<n;i++)if(w5[i]!=null&&w5[i]>=o.thr)cand.push(i);cand.sort((a,b)=>w5[b]-w5[a]);
  o.spr=[];for(const i of cand){if(o.spr.length>=3)break;if(o.spr.some(s=>Math.abs(s.i-i)<60))continue;const ii=[];for(let j=i-2;j<=i+2;j++)if(j>=0&&j<n&&w[j]>=30&&lrb[j]>0&&lrb[j]<100)ii.push(j);if(ii.length>=3)o.spr.push({i,w:w5[i],l:L(ii)});}
  const av=a=>{if(!a)return null;const v=a.filter(z=>z!=null&&z>0);return v.length>30?v.reduce((s,z)=>s+z,0)/v.length:null;};
  o.lte=av(x.lte);o.rte=av(x.rte);o.lps=av(x.lps);o.rps=av(x.rps);
  return o;
}
const lr=v=>`${nf(v,1)}% S / ${nf(100-v,1)}% D`;
const sideTxt=v=>Math.abs(v-50)<.5?'pari':(v>50?'sinistra':'destra')+' (+'+nf(Math.abs(v-50)*2,1)+'%)';
function behind(o){
  const dE=o.high-o.low,dF=o.last-o.first,t=[];
  if(Math.abs(dE)>=.5)t.push(`la ${dE<0?'sinistra':'destra'} cede quando spingi forte (${sg(dE,1)} punti di sinistra)`);
  if(Math.abs(dF)>=.5)t.push(`la ${dF<0?'sinistra':'destra'} cala con la fatica (${sg(dF,1)} punti dall’inizio alla fine)`);
  return t.length?t.join('; '):'nessuna: equilibrio stabile';
}
/* righe [etichetta, valore, secondaria] per i riquadri delle statistiche */
function lrRows(o){
  if(!o)return [];
  return [['Media',lr(o.avg)],
    o.spike!=null?[`Sui picchi (≥ ${nf(o.thr)} W)`,lr(o.spike)]:null,
    o.spike!=null?['Gamba più forte sui picchi',sideTxt(o.spike)]:null,
    [`Potenza bassa (≤ ${nf(o.q1)} W) → alta (≥ ${nf(o.q3)} W)`,`${nf(o.low,1)}% → ${nf(o.high,1)}% S`,1],
    ['Primo → ultimo terzo dell’uscita',`${nf(o.first,1)}% → ${nf(o.last,1)}% S`,1],
    ['Gamba che resta indietro',behind(o)],
    o.spr.length?['Sprint più forti (5 s)',o.spr.map(s=>`${nf(s.w)} W: ${nf(s.l,0)}/${nf(100-s.l,0)}`).join(' · '),1]:null,
    o.lte!=null?['Efficacia di coppia',`S ${nf(o.lte)}% · D ${nf(o.rte)}%`,1]:null,
    o.lps!=null?['Fluidità di pedalata',`S ${nf(o.lps)}% · D ${nf(o.rps)}%`,1]:null].filter(Boolean);
}

/* ---------------- pagina ---------------- */
function mount(root,host){
  host=host||{};
  const P={ov:false,ovk:null,srcs:[],mode:'over',sm:3,zoom:null,fix:null,cur:null,sel:false,msg:'',busy:0,seq:0,charts:[],ana:null};
  root.classList.add('pma');
  const R=()=>P.srcs.find(s=>s.role==='ref')||P.srcs.find(s=>s.ch.w)||P.srcs[0];
  const tests=()=>{const r=R();return P.srcs.filter(s=>s!==r&&s.role==='test');};
  const clockOff=s=>{const r=R();return s.start!=null&&r?.start!=null?Math.round(s.start-r.start):0;};
  const off=s=>s===R()?0:clockOff(s)+s.shift;
  const span=()=>{let a=Infinity,b=-Infinity;for(const s of P.srcs){const o=off(s);a=Math.min(a,o);b=Math.max(b,o+s.n-1);}return [a,b];};
  const view=()=>P.zoom||span();
  const val=(s,k,g)=>{const A=s.ch[k],i=g-off(s);return A&&i>=0&&i<s.n?A[i]:null;};
  const smA=(s,k)=>{const key=k+P.sm;s._c=s._c||{};if(!s._c[key])s._c[key]=P.sm>1?roll(s.ch[k],P.sm):s.ch[k];return s._c[key];};
  const vS=(s,k,g)=>{if(!s.ch[k])return null;const A=smA(s,k),i=g-off(s);return i>=0&&i<s.n?A[i]:null;};
  const series=(s,k,a,b)=>{const o=off(s),A=s.ch[k],out=new Array(b-a+1).fill(null);if(A)for(let g=a;g<=b;g++){const i=g-o;if(i>=0&&i<s.n)out[g-a]=A[i];}return out;};
  const tmpSrc=()=>{const L=P.srcs.filter(s=>s.ch.tmp);return L;};

  /* allineamento automatico: confronta la potenza (prima a blocchi di 5–10 s, poi al secondo). L'owner ha detto sì (01/12/2026) */
  function autoAlign(T){
    const r=R();if(!r||r===T||!r.ch.w||!T.ch.w){T.shift=0;T.how='clock';T.alr=null;return;}
    const A=r.ch.w,Bw=T.ch.w,bin=Math.max(A.length,Bw.length)>4*3600?10:5;
    const bn=a=>{const o=[];for(let i=0;i<a.length;i+=bin){let s=0;for(let j=i;j<i+bin&&j<a.length;j++)s+=a[j]??0;o.push(s/bin);}return o;};
    const a=bn(A),b=bn(Bw),minOv=Math.max(12,Math.floor(Math.min(a.length,b.length)*.3));
    const corr=(x,y,k,step)=>{/* y[j] ↔ x[j+k] */let n=0,sx=0,sy=0,sxx=0,syy=0,sxy=0;const j0=Math.max(0,-k),j1=Math.min(y.length,x.length-k);for(let j=j0;j<j1;j+=step){const u=x[j+k]??0,v=y[j]??0;n++;sx+=u;sy+=v;sxx+=u*u;syy+=v*v;sxy+=u*v;}if(n<10)return -2;const c=(sxy-sx*sy/n),d=Math.sqrt((sxx-sx*sx/n)*(syy-sy*sy/n));return d?c/d:-2;};
    const lo=-(b.length-minOv),hi=a.length-minOv,clk0=T.start!=null&&r.start!=null?clockOff(T):null;
    const scan=(l,h)=>{let k0=null,c0=-2;for(let k=Math.max(lo,l);k<=Math.min(hi,h);k++){const c=corr(a,b,k,1);if(c>c0){c0=c;k0=k;}}return [k0,c0];};
    let [bk,br]=clk0!=null?scan(Math.floor((clk0-900)/bin),Math.ceil((clk0+900)/bin)):[null,-2];
    if(bk==null||br<.6){const g=scan(lo,hi);if(bk==null||g[1]>br+.1){bk=g[0];br=g[1];}}
    if(bk==null){T.shift=0;T.how='clock';T.alr=null;return;}
    let bo=bk*bin,bf=-2;for(let d=-bin-2;d<=bin+2;d++){const c=corr(A,Bw,bk*bin+d,1);if(c>bf){bf=c;bo=bk*bin+d;}}
    if(clk0!=null&&bf<.3){T.shift=0;T.how='clock';T.alr=bf;return;}
    T.shift=bo-clockOff(T);T.alr=bf;T.how='auto';
  }
  async function add(raw){
    if(P.srcs.length>=3){P.msg='Massimo 3 file: togline uno prima.';return render();}
    P.busy++;P.msg='';render();
    try{const s=typeof raw?.arrayBuffer==='function'?await parseFile(raw):await fromRaw(raw);
      s.id=++P.seq;s.role=!s.ch.w?'view':P.srcs.some(x=>x.role==='ref'&&x.ch.w)?'test':'ref';s.single=s.pm?.kind==='quarq'||/quarq|xplr|spindle|\bx0\b|force.*\bpm\b/i.test(s.name+' '+(s.pm?.label||''));if(s.single){delete s.ch.lrb;delete s.ch.lte;delete s.ch.rte;delete s.ch.lps;delete s.ch.rps;}s.shift=0;s.how='clock';
      /* potenza sinistra e destra (dal bilanciamento S/D, % sinistra): per i grafici della scheda dell'attività */
      if(s.ch.w&&s.ch.lrb){const W=s.ch.w,B=s.ch.lrb,wl=new Array(W.length),wr=new Array(W.length);for(let i=0;i<W.length;i++){const w=W[i],b=B[i];if(w==null||!(b>0&&b<100)){wl[i]=wr[i]=null;}else{wl[i]=w*b/100;wr[i]=w-w*b/100;}}s.ch.wl=wl;s.ch.wr=wr;}s.col=COL[[0,1,2].find(i=>!P.srcs.some(x=>x.col===COL[i]))];
      P.srcs.push(s);P.zoom=null;if(s.role!=='ref')autoAlign(s);}
    catch(e){P.msg=(e&&e.message)||'File non letto';}
    P.busy--;P.ana=null;render();
  }

  /* ----- confronto riferimento ↔ misuratore da correggere, nell'area visibile ----- */
  function compare(T,a,b){
    const r0=R(),r=series(r0,'w',a,b),t=series(T,'w',a,b),N=r.length;
    const cadS=r0.ch.cad?r0:T.ch.cad?T:null,cad=cadS?series(cadS,'cad',a,b):null;
    const tS=T.ch.tmp?T:tmpSrc()[0],tmp=tS?series(tS,'tmp',a,b):null,lrb=r0.ch.lrb?series(r0,'lrb',a,b):null;
    let sr=0,st=0,nb=0;for(let i=0;i<N;i++)if(r[i]!=null&&t[i]!=null&&(r[i]>0||t[i]>0)){sr+=r[i];st+=t[i];nb++;}
    if(nb<60)return {few:true};
    const o={n:nb,avgR:sr/nb,avgT:st/nb};o.dW=o.avgT-o.avgR;o.rAvg=o.avgT/o.avgR;
    /* tratti regolari: medie di 30 s, potenza > 60 W, poca variazione */
    const r30=roll(r,30),t30=roll(t,30),rq=roll(r.map(v=>v==null?null:v*v),30),c30=cad?roll(cad,30):null;
    const pts=[];for(let i=0;i<N;i+=5){const x=r30[i],y=t30[i];if(x==null||y==null||x<60||y<20)continue;const sd=Math.sqrt(Math.max(0,rq[i]-x*x));if(sd/x>.25)continue;pts.push({i,x,y,c:c30?c30[i]:null});}
    o.np=pts.length;
    if(pts.length>=12){
      o.ratio=ratioOf(pts);const f=pear(pts.map(p=>p.x),pts.map(p=>p.y));if(f){o.fb=f.b;o.fa=mean(pts.map(p=>p.y))-f.b*mean(pts.map(p=>p.x));}
      const xs=pts.map(p=>p.x).sort((u,v)=>u-v),q=z=>xs[Math.floor(z*(xs.length-1))],b1=q(1/3),b2=q(2/3);
      o.bands=[[xs[0],b1],[b1,b2],[b2,xs[xs.length-1]]].map(([lo,hi],k)=>{const L=pts.filter(p=>p.x>=lo&&(k===2||p.x<hi));return L.length>=4?{lo,hi,ratio:ratioOf(L)}:null;}).filter(Boolean);
      if(c30){o.cb=[[0,75,'< 75 rpm'],[75,90,'75–90 rpm'],[90,999,'≥ 90 rpm']].map(([lo,hi,l])=>{const L=pts.filter(p=>p.c!=null&&p.c>=lo&&p.c<hi);return L.length>=5?{l,ratio:ratioOf(L)}:null;}).filter(Boolean);}
      const rs=o.bands.map(z=>z.ratio);o.bandSpread=rs.length>1?(Math.max(...rs)-Math.min(...rs))*100:0;
    }
    const base=o.ratio??o.rAvg;
    /* deriva nel tempo (blocchi di 2–10 min) e legame con la temperatura */
    const W=Math.max(120,Math.min(600,Math.round(N/8)));o.W=W;o.wins=[];
    for(let s0=0;s0+W<=N;s0+=W){let x=0,y=0,c=0,tt=0,tn=0;for(let i=s0;i<s0+W;i++){if(r[i]!=null&&t[i]!=null&&r[i]>=50){x+=r[i];y+=t[i];c++;}if(tmp&&tmp[i]!=null){tt+=tmp[i];tn++;}}if(c>=W*.4)o.wins.push({g:a+s0+W/2,ratio:y/x,tmp:tn?tt/tn:null});}
    if(o.wins.length>=3){const f=pear(o.wins.map(w=>(w.g-a)/3600),o.wins.map(w=>(w.ratio-1)*100));o.drift=f?f.b:null;o.driftR=f?f.r:null;const rr=o.wins.map(w=>w.ratio);o.wMin=Math.min(...rr);o.wMax=Math.max(...rr);}
    const tw=o.wins.filter(w=>w.tmp!=null);
    if(tw.length>=4){const ts=tw.map(w=>w.tmp);o.tRange=Math.max(...ts)-Math.min(...ts);if(o.tRange>=2){const f=pear(ts,tw.map(w=>(w.ratio-1)*100));if(f){o.tR=f.r;o.tB=f.b;}}o.tSrc=tS.name;}
    /* picchi: durante, picco massimo, nei 60 s dopo, ritardo in salita/discesa */
    const thr=Math.max(o.avgR*1.5,o.avgR+100),spk=[];
    for(let i=0;i<N;){if(r[i]!=null&&r[i]>=thr){let j=i;while(j+1<N&&r[j+1]!=null&&r[j+1]>=thr*.85)j++;if(j-i>=2)spk.push([i,j]);i=j+1;}else i++;}
    o.thr=thr;o.nSpk=spk.length;
    if(spk.length){
      let dx=0,dy=0,ax=0,ay=0,pk=[];const sseUp=new Array(11).fill(0),sseDn=new Array(11).fill(0);
      for(const [i,j] of spk){for(let k=i;k<=j;k++)if(t[k]!=null){dx+=r[k];dy+=t[k];}
        for(let k=j+5;k<=Math.min(N-1,j+65);k++)if(r[k]!=null&&t[k]!=null&&r[k]>=30&&!spk.some(([u,v])=>k>=u&&k<=v)){ax+=r[k];ay+=t[k];}
        let mr=0,mt=0;for(let k=Math.max(0,i-3);k<=Math.min(N-1,j+3);k++){mr=Math.max(mr,r[k]??0);mt=Math.max(mt,t[k]??0);}if(mr)pk.push(mt/mr);
        for(let d=-5;d<=5;d++){for(let k=i-8;k<=i+12;k++){const u=r[k],v=t[k+d];if(u!=null&&v!=null)sseUp[d+5]+=(v/base-u)**2;}for(let k=j-8;k<=j+12;k++){const u=r[k],v=t[k+d];if(u!=null&&v!=null)sseDn[d+5]+=(v/base-u)**2;}}}
      o.spkR=dx?dy/dx:null;o.aftR=ax>1000?ay/ax:null;o.pkR=pk.length?pk.reduce((s,v)=>s+v,0)/pk.length:null;
      o.lagUp=sseUp.indexOf(Math.min(...sseUp))-5;o.lagDn=sseDn.indexOf(Math.min(...sseDn))-5;
    }
    /* nervosità: quanto cambia da un secondo all'altro rispetto al riferimento */
    {let du=0,dv=0;for(let i=1;i<N;i++)if(r[i]!=null&&r[i-1]!=null&&t[i]!=null&&t[i-1]!=null){du+=Math.abs(r[i]-r[i-1]);dv+=Math.abs(t[i]-t[i-1]);}o.jit=du?dv/du:null;}
    /* buchi: il riferimento spinge (≥ 80 W) e l'altro segna 0 o niente; e il contrario */
    const eps=(cond)=>{const L=[];for(let i=0;i<N;){if(cond(i)){let j=i;while(j+1<N&&cond(j+1))j++;if(j-i>=1)L.push([i,j]);i=j+1;}else i++;}return L;};
    const tLo=off(T)-a,tHi=tLo+T.n-1;
    o.drop=eps(i=>i>=tLo&&i<=tHi&&r[i]!=null&&r[i]>=80&&(!cad||cad[i]==null||cad[i]>20)&&(t[i]==null||t[i]===0));
    o.ghost=eps(i=>t[i]!=null&&t[i]>=80&&r[i]===0);
    {let s=0,c=0;for(let i=0;i<N;i++)if(r[i]===0&&t[i]!=null&&(!cad||!cad[i])){s+=t[i];c++;}o.coast=c>=30?s/c:null;}
    o.best=[[5,'5 s'],[60,'1 min'],[300,'5 min'],[1200,'20 min']].map(([d,l])=>{const x=best(r,d),y=best(t,d);return x&&y?{l,x,y}:null;}).filter(Boolean);
    o.npR=np(r);o.npT=np(t);
    if(r0.ch.cad&&T.ch.cad){const rc=series(r0,'cad',a,b),tc=series(T,'cad',a,b);let s=0,c=0;for(let i=0;i<N;i++)if(rc[i]>0&&tc[i]>0){s+=tc[i]-rc[i];c++;}o.cadD=c>60?s/c:null;}
    /* misuratore solo sinistro: quanto della differenza viene dallo squilibrio delle gambe (dal bilanciamento del riferimento) */
    if(T.single&&lrb){let s=0,sw=0;for(let i=0;i<N;i++)if(r[i]>=60&&lrb[i]>0&&lrb[i]<100){s+=r[i]*lrb[i];sw+=r[i];}if(sw)o.lw=s/sw;}
    o.base=base;return o;
  }

  /* ---------------- disegno ---------------- */
  const OVC={wl:'#2f7fd0',wr:'#e0531f',w:'#2f7fd0',cad:'#16a34a',alt:'#8a6d3b',lrb:'#9b59b6'};
  const FMT={alt:v=>nf(v)+' m',w:v=>nf(v)+' W',d:v=>sg(v,0)+' W',cad:v=>nf(v)+' rpm',tmp:v=>nf(v,1)+' °C',lrb:v=>nf(v,1)+'% S',wl:v=>nf(v)+' W',wr:v=>nf(v)+' W'};
  function charts(noOv){
    const r=R(),L=[],T=tests(),ws=P.srcs.filter(s=>s.ch.w),ts=tmpSrc(),ls=P.srcs.filter(s=>s.ch.lrb),cs=P.srcs.filter(s=>s.ch.cad);
    const line=(s,k,lab)=>({label:lab||s.name,color:s.col,get:g=>vS(s,k,g)});
    if(host.single&&P.srcs[0]?.ch.wl){const s=P.srcs[0];L.push({k:'wl',title:'Potenza sinistra',lines:[line(s,'wl','Sinistra')]},{k:'wr',title:'Potenza destra',lines:[line(s,'wr','Destra')]});}
    else if(P.mode==='over'){
      if(ws.length)L.push({k:'w',title:'Potenza',lines:ws.map(s=>line(s,'w'))});
    }else ws.forEach(s=>L.push({k:'w',title:'Potenza · '+s.name,lines:[line(s,'w')]}));
    if(r?.ch.w&&T.length)L.push({k:'d',title:'Differenza dal riferimento',lines:T.map(s=>({label:s.name+' − '+r.name,color:s.col,get:g=>{const u=vS(s,'w',g),v=vS(r,'w',g);return u==null||v==null?null:u-v;}}))});
    if(P.mode==='over'){if(cs.length)L.push({k:'cad',title:'Cadenza',lines:cs.map(s=>line(s,'cad'))});}else cs.forEach(s=>L.push({k:'cad',title:'Cadenza · '+s.name,lines:[line(s,'cad')]}));
    if(host.single){const s=P.srcs[0];if(s?.ch.alt)L.push({k:'alt',title:'Quota',lines:[line(s,'alt')]});}
    else if(ts.length===1)L.push({k:'tmp',title:'Temperatura (da '+ts[0].name+', vale per tutti)',lines:[line(ts[0],'tmp')]});
    else if(ts.length){if(P.mode==='over')L.push({k:'tmp',title:'Temperatura',lines:ts.map(s=>line(s,'tmp'))});else ts.forEach(s=>L.push({k:'tmp',title:'Temperatura · '+s.name,lines:[line(s,'tmp')]}));}
    if(P.mode==='over'){if(ls.length)L.push({k:'lrb',title:'Bilanciamento S/D (% sinistra)',lines:ls.map(s=>line(s,'lrb'))});}else ls.forEach(s=>L.push({k:'lrb',title:'Bilanciamento S/D · '+s.name,lines:[line(s,'lrb')]}));
    if(host.single&&P.ov&&!noOv){/* grafici sovrapposti: ogni linea con la sua scala */
      const ks=L.map(c=>c.k);if(!P.ovk)P.ovk=ks.slice();const sel=L.filter(c=>P.ovk.includes(c.k));
      if(sel.length<2)return L;const rest=L.filter(c=>!sel.includes(c));
      return [{k:'ov',title:'Sovrapposti',lines:sel.map(c=>({...c.lines[0],label:c.title,color:OVC[c.k]||'#888',fmt:FMT[c.k],k:c.k}))},...rest];
    }
    return L;
  }
  function ticks(lo,hi,n){const st=Math.pow(10,Math.floor(Math.log10((hi-lo)/n||1))),m=[1,2,5,10].find(x=>(hi-lo)/(x*st)<=n)*st,o=[];for(let v=Math.ceil(lo/m)*m;v<=hi;v+=m)o.push(+v.toFixed(6));return o;}
  function chartHtml(c,ci){
    const [a,b]=view(),B=Math.min(500,Math.max(2,b-a+1)),step=(b-a+1)/B,H=c.k==='w'||c.k==='d'?150:c.k==='ov'?200:110;
    const ys=c.lines.map(L=>{const out=new Array(B).fill(null);for(let j=0;j<B;j++){const g0=a+Math.floor(j*step),g1=Math.max(g0+1,a+Math.floor((j+1)*step));let s=0,n=0;for(let g=g0;g<g1;g++){const v=L.get(g);if(v!=null){s+=v;n++;}}if(n)out[j]=s/n;}return out;});
    if(c.k==='ov')ys.forEach((y,k)=>{let l=Infinity,u=-Infinity;y.forEach(v=>{if(v!=null){if(v<l)l=v;if(v>u)u=v;}});if(!isFinite(l))return;
      if(c.lines[k].k==='w'||c.lines[k].k==='cad')l=Math.min(0,l);if(u-l<1e-9)u=l+1;y.forEach((v,j)=>{if(v!=null)y[j]=(v-l)/(u-l);});});
    let lo=Infinity,hi=-Infinity;ys.forEach(y=>y.forEach(v=>{if(v!=null){if(v<lo)lo=v;if(v>hi)hi=v;}}));
    if(!isFinite(lo))return '';
    if(c.k==='w'||c.k==='cad')lo=Math.min(0,lo);
    if(c.k==='d'){const m=Math.max(Math.abs(lo),Math.abs(hi),5);lo=-m;hi=m;}
    if(hi-lo<2){hi+=1;lo-=1;}const pd=(hi-lo)*.06;hi+=pd;if(c.k!=='w'&&c.k!=='cad')lo-=pd;
    const X=j=>((j+.5)/B*1000).toFixed(1),Y=v=>((1-(v-lo)/(hi-lo))*H).toFixed(1);
    const paths=ys.map((y,k)=>{let d='',pen=false;y.forEach((v,j)=>{if(v==null){pen=false;return;}d+=(pen?'L':'M')+X(j)+' '+Y(v);pen=true;});return `<path d="${d}" stroke="${c.lines[k].color}"/>`;}).join('');
    const yt=c.k==='ov'?'':ticks(lo,hi,4).map(v=>`<span class="pma-yl" style="top:${(Y(v)/H*100).toFixed(1)}%">${nf(v,Math.abs(hi-lo)<10?1:0)}</span><i class="pma-gl" style="top:${(Y(v)/H*100).toFixed(1)}%"></i>`).join('');
    const xt=ticks(a,b,5).filter(v=>v>=a&&v<=b).map(v=>`<span style="left:${((v-a+.5)/(b-a+1)*100).toFixed(2)}%">${clk(v)}</span>`).join('');
    const leg=c.lines.length>1?c.lines.map(L=>`<span class="pma-lg"><i style="background:${L.color}"></i>${esc(L.label)}</span>`).join(''):'';
    return `<div class="pma-ch" data-ci="${ci}"><div class="pma-cht"><b>${esc(c.title)}</b>${leg}</div><div class="pma-plot" style="height:${H}px">${yt}${c.k==='d'?`<i class="pma-zero" style="top:${(Y(0)/H*100).toFixed(1)}%"></i>`:''}<svg viewBox="0 0 1000 ${H}" preserveAspectRatio="none">${paths}</svg><i class="pma-fix"></i><i class="pma-cur"></i><span class="pma-lab"></span><span class="pma-selr"></span></div><div class="pma-xax">${xt}</div></div>`;
  }
  function showCur(){
    const [a,b]=view(),x=g=>((g-a+.5)/(b-a+1)*100);
    root.querySelectorAll('.pma-ch').forEach(el=>{const c=P.charts[+el.dataset.ci];if(!c)return;const cur=el.querySelector('.pma-cur'),lab=el.querySelector('.pma-lab'),fx=el.querySelector('.pma-fix');
      if(P.fix!=null&&P.fix>=a&&P.fix<=b){fx.style.display='block';fx.style.left=x(P.fix)+'%';}else fx.style.display='none';
      const g=P.cur;if(g==null||g<a||g>b){cur.style.display=lab.style.display='none';return;}
      const xp=x(g);cur.style.display='block';cur.style.left=xp+'%';
      lab.innerHTML=`<span>${clk(g)}</span>`+c.lines.map(L=>`<b style="color:${L.color}">${(L.fmt||FMT[c.k])(L.get(g))}</b>`).join('');
      lab.style.display='block';if(xp>55){lab.style.left='';lab.style.right=(100-xp+1)+'%';}else{lab.style.right='';lab.style.left=(xp+1)+'%';}});
  }

  /* ---------------- analisi (testo) ---------------- */
  const row=(l,v,cls)=>`<div class="pma-r${cls?' '+cls:''}"><span>${l}</span><b>${v}</b></div>`;
  function ensureAna(a,b){const T=tests(),key=JSON.stringify([a,b,P.srcs.map(s=>[s.id,s.role,s.shift,s.single,s.corr])]);
    if(!P.ana||P.ana.key!==key){P.ana={key,res:new Map()};for(const s of T)P.ana.res.set(s.id,compare(s,a,b));}}
  /* riquadri «Correggi»: prima dei grafici */
  function fixesHtml(){
    const r=R();if(!r||!r.ch.w)return '';const [a,b]=view(),T=tests(),area=P.zoom?`area ${clk(a)} – ${clk(b)} (${clk(b-a)})`:'tutta l’uscita';
    if(!T.length)return `<div class="pma-box pma-corr"><h3>Correggi</h3><p>Per sapere come correggere un misuratore serve un confronto: aggiungi anche il file <b>della stessa uscita</b> registrato dall’altro misuratore (es. Assioma + Quarq). Il misuratore giusto va su «Riferimento (giusto)», quello da sistemare su «Da correggere».</p></div>`;
    ensureAna(a,b);let h='';
    for(const s of T){const o=P.ana.res.get(s.id);
      if(!o||o.few||!(o.avgT>0&&o.avgR>0)){h+=`<div class="pma-box pma-corr"><h3><i class="pma-dot" style="background:${s.col}"></i>Correggi ${esc(s.name)}</h3><p>Troppo pochi secondi in comune con ${esc(r.name)}: controlla l’allineamento (Auto o ±1 s / ±10 s).</p></div>`;continue;}
      h+=fixHtml(s,o,area);}
    return h;
  }
  function anaHtml(){
    const r=R();if(!r)return '';const [a,b]=view(),T=tests();let h='';
    const area=P.zoom?`area ${clk(a)} – ${clk(b)} (${clk(b-a)})`:'tutta l’uscita';
    ensureAna(a,b);
    if(P.fix!=null&&r.ch.w){
      h+=`<div class="pma-box"><h3>Punto fisso · ${clk(P.fix)}</h3>`;
      for(const s of P.srcs){const v=vS(s,'w',P.fix);let m=0,c=0;for(let g=P.fix-15;g<=P.fix+15;g++){const u=val(s,'w',g);if(u!=null){m+=u;c++;}}
        h+=row(`<i class="pma-dot" style="background:${s.col}"></i>${esc(s.name)}`,`${FMT.w(v)} · ±15 s: ${c?nf(m/c)+' W':'—'}${s.ch.cad?' · '+FMT.cad(vS(s,'cad',P.fix)):''}${s.ch.lrb?' · '+lr(vS(s,'lrb',P.fix)):''}`);}
      for(const s of T){const u=vS(s,'w',P.fix),v=vS(r,'w',P.fix);let x=0,y=0;for(let g=P.fix-15;g<=P.fix+15;g++){const p=val(r,'w',g),q=val(s,'w',g);if(p!=null&&q!=null){x+=p;y+=q;}}
        h+=row(`Scarto di ${esc(s.name)}`,`${u!=null&&v!=null?sg(u-v,0)+' W'+(v>0?' ('+pc(u/v)+')':''):'—'} · ±15 s: ${x?sg(y-x,0)+' W ('+pc(y/x)+')':'—'}`);}
      h+=`<p class="pma-s">Valori ${P.sm>1?'mediati su '+P.sm+' s':'al secondo'}. Doppio tocco sul grafico o «Reset punto» per toglierlo.</p></div>`;
    }
    for(const s of P.srcs){
      const w=series(s,'w',a,b),wv=w.filter(v=>v!=null),hr=s.ch.hr?series(s,'hr',a,b).filter(v=>v>0):[],cad=s.ch.cad?series(s,'cad',a,b).filter(v=>v>0):[],tp=s.ch.tmp?series(s,'tmp',a,b).filter(v=>v!=null):[];
      if(!wv.length&&!hr.length)continue;
      const avg=mean(wv),n=np(w),mov=wv.filter(v=>v>0);
      h+=`<div class="pma-box"><h3><i class="pma-dot" style="background:${s.col}"></i>Riepilogo · ${esc(s.name)} · ${area}</h3>`;
      if(wv.length){h+=row('Durata',`${clk(w.length)} · pedalando ${clk(mov.length)} (${nf(mov.length/w.length*100,1)}%)`);
        h+=row('Potenza',`media ${nf(avg)} W · in pedalata ${nf(mean(mov))} W · NP ${nf(n)} W · massima ${nf(Math.max(...wv))} W`);
        h+=row('Lavoro',`${nf(wv.reduce((x,y)=>x+y,0)/1000)} kJ · indice di variabilità ${n&&avg?nf(n/avg,2):'—'}`);
        h+=row('Migliori potenze',[[5,'5 s'],[60,'1 min'],[300,'5 min'],[1200,'20 min']].map(([d,l])=>{const v=best(w,d);return v?`${l} ${nf(v)} W`:null;}).filter(Boolean).join(' · ')||'—','sec');
        const Z=[[0,0],[1,100],[100,200],[200,300],[300,400],[400,1e9]];h+=row('Tempo per fascia',Z.map(([lo,hi])=>{const c=wv.filter(v=>lo===0?v===0:v>=lo&&v<hi).length;return c?`${lo===0?'0 W':hi>1e8?'≥'+lo:lo+'–'+hi} ${nf(c/wv.length*100,1)}%`:null;}).filter(Boolean).join(' · '),'sec');}
      if(cad.length)h+=row('Cadenza',`media ${nf(mean(cad))} rpm · massima ${nf(Math.max(...cad))} rpm`);
      if(cad.length&&wv.length){const tq=[];for(let i=0;i<w.length;i++){const c=s.ch.cad?vS(s,'cad',a+i):null;if(w[i]>0&&c>0)tq.push(w[i]*60/(2*Math.PI*c));}if(tq.length)h+=row('Coppia',`media ${nf(mean(tq),1)} Nm · massima ${nf(Math.max(...tq),1)} Nm`,'sec');}
      if(hr.length)h+=row('Battito',`medio ${nf(mean(hr))} bpm · massimo ${nf(Math.max(...hr))} bpm${avg&&mean(hr)?` · ${nf(avg/mean(hr),2)} W per battito`:''}`);
      if(tp.length)h+=row('Temperatura',`${nf(Math.min(...tp),1)} – ${nf(Math.max(...tp),1)} °C`,'sec');
      if(s.corr)h+=row('Correzione applicata',`watt × ${nf(s.corr,3)} (${sg((s.corr-1)*100,1)}%)`);
      h+='</div>';
    }
    for(const s of T){
      const o=P.ana.res.get(s.id);h+=`<div class="pma-box"><h3><i class="pma-dot" style="background:${s.col}"></i>${esc(s.name)} rispetto a ${esc(r.name)} · ${area}</h3>`;
      if(!o||o.few){h+='<p>Troppo pochi secondi in comune: controlla l’allineamento.</p></div>';continue;}
      h+=row('Media',`${nf(o.avgT)} W contro ${nf(o.avgR)} W → ${sg(o.dW,0)} W (${pc(o.rAvg)})`);
      if(o.ratio!=null)h+=row(`Nei tratti regolari (${o.np*5>=120?clk(o.np*5):o.np*5+' s'})`,`${pc(o.ratio)}`);
      if(o.npR&&o.npT)h+=row('Normalized Power',`${nf(o.npT)} W contro ${nf(o.npR)} W (${pc(o.npT/o.npR)})`,'sec');
      if(o.bands?.length)h+=row('Per livello di potenza',o.bands.map(z=>`${nf(z.lo)}–${nf(z.hi)} W: ${pc(z.ratio)}`).join(' · '));
      if(o.fa!=null&&o.fb)h+=row('Retta di confronto',`${s.name.slice(0,14)} ≈ ${nf(o.fb,3)} × rif. ${o.fa>=0?'+':'−'} ${nf(Math.abs(o.fa))} W`,'sec');
      if(o.cb?.length)h+=row('Per cadenza',o.cb.map(z=>`${z.l}: ${pc(z.ratio)}`).join(' · '));
      if(o.drift!=null)h+=row(`Nel tempo (blocchi di ${Math.round(o.W/60)} min)`,`da ${pc(o.wMin)} a ${pc(o.wMax)} · tendenza ${sg(o.drift,1)}% all’ora`);
      if(o.tR!=null)h+=row('Legame con la temperatura',`${Math.abs(o.tR)>=.6?'forte':Math.abs(o.tR)>=.35?'medio':'nessuno'} (r = ${nf(o.tR,2)}; ${sg(o.tB,2)}% per °C, escursione ${nf(o.tRange,1)} °C)`);
      else if(o.tRange!=null)h+=row('Legame con la temperatura',`non valutabile: la temperatura è cambiata solo di ${nf(o.tRange,1)} °C`,'sec');
      if(o.nSpk){h+=row(`Picchi (≥ ${nf(o.thr)} W): ${o.nSpk}`,`durante ${pc(o.spkR)} · massimo del picco ${pc(o.pkR)} · nei 60 s dopo ${pc(o.aftR)} (di solito ${pc(o.base)})`);
        h+=row('Ritardo di lettura',`quando la potenza sale ${o.lagUp===0?'in tempo':Math.abs(o.lagUp)+' s '+(o.lagUp>0?'in ritardo':'in anticipo')} · quando scende ${o.lagDn===0?'in tempo':Math.abs(o.lagDn)+' s '+(o.lagDn>0?'in ritardo':'in anticipo')}`);}
      if(o.jit!=null)h+=row('Reattività',o.jit<.75?`più “lento”: varia ${nf((1-o.jit)*100)}% meno del riferimento (media i dati)`:o.jit>1.3?`più nervoso: varia ${nf((o.jit-1)*100)}% più del riferimento`:'simile al riferimento');
      h+=row('Cadute a zero',o.drop.length?`${o.drop.length} (${o.drop.reduce((s,[i,j])=>s+j-i+1,0)} s): `+o.drop.slice(0,5).map(([i])=>`<button class="pma-lk" data-pa="goto" data-g="${a+i}">${clk(a+i)}</button>`).join(' '):'nessuna');
      if(o.ghost.length)h+=row('Watt quando il riferimento è a 0',`${o.ghost.length} volte: `+o.ghost.slice(0,5).map(([i])=>`<button class="pma-lk" data-pa="goto" data-g="${a+i}">${clk(a+i)}</button>`).join(' '));
      if(o.coast!=null)h+=row('In coasting',o.coast>3?`segna ancora ${nf(o.coast)} W in media: rifai lo zero (calibrazione) prima di partire`:'segna 0 come deve');
      if(o.best.length)h+=row('Migliori potenze',o.best.map(z=>`${z.l} ${nf(z.y)} / ${nf(z.x)} W (${pc(z.y/z.x)})`).join(' · '),'sec');
      if(o.cadD!=null)h+=row('Cadenza',`${sg(o.cadD,1)} rpm in media rispetto al riferimento`,'sec');
      h+='</div>';
    }
    for(const s of P.srcs.filter(x=>x.ch.lrb)){
      const w=series(s,'w',a,b),st=lrStats(w,series(s,'lrb',a,b),{lte:s.ch.lte&&series(s,'lte',a,b),rte:s.ch.rte&&series(s,'rte',a,b),lps:s.ch.lps&&series(s,'lps',a,b),rps:s.ch.rps&&series(s,'rps',a,b)});
      h+=`<div class="pma-box"><h3>Sinistra / destra · ${esc(s.name)}${s.pm?' · '+esc(s.pm.label):''}</h3>${st?lrRows(st).map(x=>row(x[0],esc(x[1]),x[2]?'sec':'')).join(''):'<p>Troppo pochi dati di bilanciamento in quest’area.</p>'}</div>`;
    }
    return h;
  }
  /* «Correggi»: 1) cosa cambiare nel misuratore (dalle medie), 2) correggere i dati dell'uscita */
  function fixHtml(s,o,area){
    const issues=[],C=s.corr||1,k=C*o.avgR/o.avgT,kS=o.ratio!=null?C/o.ratio:null,P_=x=>(x-1)*100;
    if(o.bandSpread>2.5)issues.push(`l’errore cambia con la potenza (${nf(o.bandSpread,1)}% tra basso e alto)`);
    if(o.drift!=null&&Math.abs(o.drift)>=1&&Math.abs(o.driftR)>=.5)issues.push(`l’errore si sposta nel tempo (${sg(o.drift,1)}% all’ora)`);
    if(o.tR!=null&&Math.abs(o.tR)>=.6)issues.push(`l’errore segue la temperatura (${sg(o.tB,2)}% per °C)`);
    if(o.aftR!=null&&Math.abs(o.aftR-o.base)*100>=2)issues.push(`dopo i picchi legge ${pc(o.aftR/o.base)} rispetto al solito`);
    if(o.drop.length>=3)issues.push(`${o.drop.length} cadute a zero (batteria, segnale o magnete?)`);
    const auto=/kickr|wahoo/i.test(s.name+' '+(s.pm?.label||''))?'kickr':/assioma|favero/i.test(s.name+' '+(s.pm?.label||''))?'favero':/quarq|sram/i.test(s.name+' '+(s.pm?.label||''))?'quarq':s.pm?.kind||(s.single?'quarq':null),kind=s.kind||auto||'other';
    let h=`<div class="pma-box pma-corr"><h3><i class="pma-dot" style="background:${s.col}"></i>Correggi ${esc(s.name)} · ${area}</h3>
      <p class="pma-big">Media ${nf(o.avgT/C)} W contro ${nf(o.avgR)} W di ${esc(R().name)}: legge ${pc(o.avgR&&o.avgT?o.avgT/C/o.avgR:null)}</p>
      <h4>1 · Il misuratore</h4>`+row('Che misuratore è?',`<select class="pma-in" data-pc="kind" data-id="${s.id}">${[['quarq','Quarq / SRAM (slope)'],['favero','Favero Assioma (lunghezza pedivella)'],['kickr','Wahoo KICKR'],['other','Altro']].map(([v,l])=>`<option value="${v}" ${kind===v?'selected':''}>${l}</option>`).join('')}</select>`);
    const warn=kS!=null&&Math.abs(P_(kS)-P_(k))>=1?`<p class="pma-s">Nei tratti regolari verrebbe ${sg(P_(kS),1)}% invece di ${sg(P_(k),1)}%: oltre all’errore di scala c’è altro (vedi «Da controllare»). Le medie restano il numero da usare.</p>`:'';
    if(kind==='quarq'){
      const cur=s.slope||0,tgt=((1+cur/100)*k-1)*100,step=Math.round(tgt*2)/2,n=Math.round((step-cur)*2);
      h+=row('Slope Adjustment % che vedi ora nell’app SRAM AXS',`<input class="pma-in pma-num" type="number" step="0.5" data-pc="slope" data-id="${s.id}" value="${cur}"> %`);
      h+=`<p class="pma-big">Impostala a <b>${sg(step,1)}%</b></p><p class="pma-s">${n?`premi <b>${n>0?'+':'−'}</b> ${Math.abs(n)} ${Math.abs(n)===1?'volta':'volte'} (passi da 0,5%)`:'è già giusta: non cambiare niente'}</p>${warn}
      <div class="pma-how"><ol><li>Scendi, piedi giù dai pedali, pedivella lato catena a ore 6. App SRAM AXS → il power meter → <b>Set Zero</b>.</li>
      <li>Il power meter → <b>Power Meter Settings and Info</b> → <b>ADJUST SLOPE</b> → con + / − porta «<b>Slope Adjustment %</b>» a <b>${sg(step,1)}%</b>.</li>
      <li>Di nuovo <b>Set Zero</b>.</li>
      <li>Giro breve con entrambi i misuratori, ricaricalo qui e scrivi sopra la nuova slope: la differenza deve calare. Se è aumentata la slope va nell’altro verso (per tornare indietro: «Reset to factory slope»).</li></ol></div>`;
    }else if(kind==='favero'){
      h+=`<p class="pma-big">Legge ${pc(o.avgR&&o.avgT?o.avgT/C/o.avgR:null)}: la Assioma non ha una slope da cambiare</p>${warn}
      <div class="pma-how"><ol><li><b>Lunghezza pedivella</b>: deve essere quella vera delle tue pedivelle (scritta sulla pedivella, es. 172,5), impostata prima di partire${window.LIVE?' (Live → Calibra → «Invia ai pedali»)':''} e uguale sul ciclocomputer. Non va cambiata per correggere i watt.</li>
      <li>Zero manuale prima di partire: app Favero Assioma → impostazioni → Calibrazione manuale → Calibra (bici dritta, pedivelle verticali, niente peso sui pedali)${window.LIVE?', oppure Live → Calibra → «Fai lo zero»':''}.</li>
      <li>Firmware aggiornato dall’app Favero Assioma.</li>
      <li>Rifai un giro di prova con entrambi i misuratori e ricaricalo qui. Se l’errore resta, contatta l’assistenza Favero. Intanto i dati delle uscite si correggono qui sotto.</li></ol></div>`;
    }else if(kind==='kickr')h+=`<p class="pma-big">Va corretto di ${sg(P_(k),1)}%: il KICKR non ha una slope</p>${warn}<div class="pma-how"><ol><li>Pedala 10 minuti per scaldare il rullo.</li><li><b>Spindown</b>: app Wahoo → tocca il rullo → «Perform Spindown».</li>
      <li>Rullo in piano, firmware aggiornato. Rifai lo spindown dopo spostamenti o cambio cassetta.</li><li>Se dopo lo spindown l’errore resta oltre il 2%, Wahoo chiede di contattare l’assistenza.</li></ol></div>`;
    else h+=`<p class="pma-big">Se il misuratore ha una slope o un fattore di scala, cambialo di <b>${sg(P_(k),1)}%</b></p>${warn}`;
    if(issues.length||o.lw!=null)h+=`<h4>Da controllare</h4>`;
    if(issues.length)h+=row('Errore non costante',issues.join('; '));
    if(o.lw!=null){const exp=2*o.lw/100;h+=row('Effetto gamba sinistra',`${esc(s.name)} misura solo la sinistra e la raddoppia. Col tuo bilanciamento (${nf(o.lw,1)}% S) dovrebbe già leggere ${pc(exp)}; il resto (${pc(o.avgT/C/o.avgR/exp)}) è l’errore vero del misuratore.`);}
    h+=`<h4>2 · I dati di quest’uscita</h4>`;
    if(s.corr){h+=row('Dati corretti',`watt × ${nf(s.corr,3)} (${sg(P_(s.corr),1)}%) · ora media ${nf(o.avgT)} W`);
      h+=`<div class="pma-row"><button class="pma-btn pma-pri" data-pa="dlfit" data-id="${s.id}">Scarica FIT corretto</button><button class="pma-btn" data-pa="unfixw" data-id="${s.id}">Togli correzione</button></div>`;}
    else h+=row('Correzione',`watt × ${nf(k,3)} (${sg(P_(k),1)}%) <button class="pma-btn pma-pri" data-pa="fixw" data-id="${s.id}" data-v="${k}">Correggi i dati</button>`);
    return h+'</div>';
  }

  /* ---------------- pagina intera ---------------- */
  function render(){
    const r=R(),T=tests();
    let h=`<div class="pma-head">${host.back?'<button class="pma-btn" data-pa="back">← Indietro</button>':''}<h2>${esc(host.title||'Analisi misuratore di potenza')}</h2><span class="pma-s">versione 01/12 20:45 · Correggi sopra i grafici</span></div>`;
    if(host.single){const s=P.srcs[0];h+=`<div class="pma-box">${P.busy?'<p>Leggo…</p>':''}${P.msg?`<p class="pma-err">${esc(P.msg)}</p>`:''}${s?`<div class="pma-s">${s.pm?'Misuratore: <b>'+esc(s.pm.label)+'</b> · ':''}${clk(s.n)}</div>`:''}</div>`;}
    else h+=`<div class="pma-box"><div class="pma-row"><label class="pma-btn pma-pri">Aggiungi file<input type="file" multiple accept=".fit,.gpx,.tcx,.csv,.txt,.gz" data-pc="files" hidden></label>
      ${host.loadLink?`<input class="pma-in" data-pc="link" placeholder="Link Strava" ${P.srcs.length>=3?'disabled':''}><button class="pma-btn" data-pa="link">Carica link</button>`:''}</div>
      <p class="pma-s">FIT, GPX, TCX, CSV o TXT della stessa uscita (fino a 3). Vengono sincronizzati da soli con l’orario e la potenza, anche se iniziano a orari diversi o durano diversamente; un file senza potenza (es. GPX con la temperatura) serve per il legame con la temperatura. Niente viene salvato.</p>
      ${P.busy?'<p>Leggo…</p>':''}${P.msg?`<p class="pma-err">${esc(P.msg)}</p>`:''}
      ${P.srcs.map(s=>{const o=off(s),ch=Object.keys(s.ch).filter(k=>['w','cad','tmp','lrb','lte','lps'].includes(k)).map(k=>({w:'potenza',cad:'cadenza',tmp:'temperatura',lrb:'sinistra/destra',lte:'efficacia',lps:'fluidità'})[k]).join(', ');
        return `<div class="pma-src"><div class="pma-row"><i class="pma-dot" style="background:${s.col}"></i><b>${esc(s.name)}</b><button class="pma-x" data-pa="del" data-id="${s.id}" aria-label="Togli">×</button></div>
        <div class="pma-s">${s.pm?esc(s.pm.label)+' · ':''}${clk(s.n)} · ${ch}</div>
        <div class="pma-row"><select class="pma-in" data-pc="role" data-id="${s.id}"><option value="ref" ${s===r?'selected':''}>Riferimento (giusto)</option><option value="test" ${s!==r&&s.role==='test'?'selected':''}>Da correggere</option><option value="view" ${s!==r&&s.role==='view'?'selected':''}>Solo da vedere</option></select>
        ${s!==r?`<label class="pma-ck"><input type="checkbox" data-pc="single" data-id="${s.id}" ${s.single?'checked':''}> solo gamba sinistra (×2)</label>`:''}</div>
        ${s!==r?`<div class="pma-row pma-al"><span>Spostamento ${sg(o,0)} s${s.start!=null&&r.start!=null?` (orario ${sg(clockOff(s),0)} s, ${s.how==='auto'?'auto':'a mano'} ${sg(s.shift,0)} s)`:''}${s.how==='auto'&&s.alr!=null&&s.alr<.5?' · <span class="pma-err">automatico incerto</span>':''}</span>
          <button class="pma-btn" data-pa="sh" data-id="${s.id}" data-v="-10">−10 s</button><button class="pma-btn" data-pa="sh" data-id="${s.id}" data-v="-1">−1 s</button><button class="pma-btn" data-pa="sh" data-id="${s.id}" data-v="1">+1 s</button><button class="pma-btn" data-pa="sh" data-id="${s.id}" data-v="10">+10 s</button>
          <button class="pma-btn" data-pa="auto" data-id="${s.id}">Auto</button>${s.start!=null&&r.start!=null?`<button class="pma-btn" data-pa="clock" data-id="${s.id}">Solo orario</button>`:''}</div>`:''}</div>`;}).join('')}</div>`;
    if(!r){root.innerHTML=h+(host.single?'':'<p class="pma-s">Carica il primo file per cominciare.</p>');return;}
    const [a,b]=view();
    if(!host.single)h+=`<div class="pma-fixes">${fixesHtml()}</div>`;
    h+=`<div class="pma-box pma-bar">${host.single?'':`<div class="pma-seg"><button class="pma-btn ${P.mode==='over'?'on':''}" data-pa="mode" data-v="over">Sovrapposti</button><button class="pma-btn ${P.mode==='list'?'on':''}" data-pa="mode" data-v="list">Elenco</button></div>`}
      <select class="pma-in" data-pc="sm">${[1,3,5,10,30].map(v=>`<option value="${v}" ${P.sm===v?'selected':''}>media ${v} s</option>`).join('')}</select>
      <button class="pma-btn ${P.sel?'on':''}" data-pa="sel">${P.sel?'Trascina sul grafico…':'Zoom su un’area'}</button>${P.zoom?'<button class="pma-btn" data-pa="all">Tutta l’uscita</button>':''}
      ${P.fix!=null?'<button class="pma-btn" data-pa="unfix">Reset punto</button>':''}<span class="pma-s">${clk(a)} – ${clk(b)}</span></div>`;
    P.charts=charts();
    if(host.single){const all=charts(true);
      if(all.length>1)h=h.replace(/<\/div>$/,`<button class="pma-btn ${P.ov?'on':''}" data-pa="ov">Sovrapponi grafici</button>${P.ov?all.map(c=>`<button class="pma-btn ${P.ovk?.includes(c.k)?'on':''}" data-pa="ovk" data-v="${c.k}">${esc(c.title)}</button>`).join(''):''}</div>`);
      h=`${h.slice(0,h.lastIndexOf('<div class="pma-box pma-bar">'))}<div class="pma-ana">${anaHtml()}</div>${h.slice(h.lastIndexOf('<div class="pma-box pma-bar">'))}`;}
    h+=`<div class="pma-charts">${P.charts.map(chartHtml).join('')}</div><p class="pma-s">Muovi il mouse o il dito per leggere i valori. Un tocco fissa un punto (trascinalo per spostarlo, doppio tocco per toglierlo). «Zoom su un’area» e poi trascina per analizzare solo quel tratto.</p>`;
    if(!host.single)h+=`<div class="pma-ana">${anaHtml()}</div>`;
    root.innerHTML=h;showCur();
    root.querySelectorAll('.pma-plot').forEach(pl=>pl.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!drag&&P.cur!=null){P.cur=null;showCur();}}));
  }
  const reAna=()=>{const el=root.querySelector('.pma-ana');if(el)el.innerHTML=anaHtml();const fx=root.querySelector('.pma-fixes');if(fx)fx.innerHTML=fixesHtml();const bt=root.querySelector('[data-pa="unfix"]');if(!!bt!==(P.fix!=null))render();};
  const byId=id=>P.srcs.find(s=>String(s.id)===String(id));
  root.addEventListener('click',async e=>{
    const t=e.target.closest('[data-pa]');if(!t||!root.contains(t))return;const a=t.dataset.pa,s=byId(t.dataset.id);
    if(a==='back')return host.back&&host.back();
    if(a==='link'){const v=root.querySelector('[data-pc="link"]')?.value.trim();if(!v)return;P.busy++;P.msg='';render();let raw=null;try{raw=await host.loadLink(v);}catch(x){P.msg=(x&&x.message)||'Link non caricato';}P.busy--;if(raw)await add(raw);else render();return;}
    if(a==='del'&&s){P.srcs=P.srcs.filter(x=>x!==s);if(!P.srcs.some(x=>x.role==='ref')&&P.srcs[0]){P.srcs[0].role='ref';P.srcs.slice(1).forEach(autoAlign);}P.zoom=null;P.fix=null;P.ana=null;return render();}
    if(a==='sh'&&s){s.shift+=+t.dataset.v;s.how='mano';P.ana=null;return render();}
    if(a==='auto'&&s){autoAlign(s);P.ana=null;return render();}
    if(a==='clock'&&s){s.shift=0;s.how='clock';P.ana=null;return render();}
    if(a==='mode'){P.mode=t.dataset.v;return render();}
    if(a==='sel'){P.sel=!P.sel;return render();}
    if(a==='all'){P.zoom=null;return render();}
    if(a==='unfixw'&&s&&s.orig){Object.assign(s.ch,s.orig);s.orig=null;s.corr=null;s._c={};P.ana=null;return render();}
    if(a==='fixw'&&s){const f=+t.dataset.v;if(!s.orig)s.orig={w:s.ch.w,wl:s.ch.wl,wr:s.ch.wr};for(const k of ['w','wl','wr'])if(s.ch[k])s.ch[k]=s.ch[k].map(v=>v==null?null:v*f);s.corr=(s.corr||1)*f;s._c={};P.ana=null;return render();}
    if(a==='dlfit'&&s){const b=fitOut(s),u=URL.createObjectURL(b),el=document.createElement('a');el.href=u;el.download=s.name.replace(/\.[^.]+$/,'').replace(/[^\w.-]+/g,'_')+'_corretto.fit';document.body.appendChild(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);return;}
    if(a==='unfix'){P.fix=null;return render();}
    if(a==='ov'){P.ov=!P.ov;return render();}
    if(a==='ovk'){const k=t.dataset.v;P.ovk=P.ovk||[];P.ovk=P.ovk.includes(k)?P.ovk.filter(x=>x!==k):[...P.ovk,k];return render();}
    if(a==='goto'){const g=+t.dataset.g;P.zoom=[g-60,g+90];P.fix=g;render();root.querySelector('.pma-charts')?.scrollIntoView({behavior:'smooth',block:'start'});}
  });
  root.addEventListener('change',e=>{
    const t=e.target.closest('[data-pc]');if(!t)return;const k=t.dataset.pc,s=byId(t.dataset.id);
    if(k==='files'){const L=[...t.files];(async()=>{for(const f of L)await add(f);})();return;}
    if(k==='role'&&s){if(t.value==='ref'){const old=R();if(old&&old!==s)old.role='test';s.role='ref';P.srcs.filter(x=>x!==s&&x.ch.w).forEach(autoAlign);P.zoom=null;}else{if(s===R()){const nx=P.srcs.find(x=>x!==s);if(nx){nx.role='ref';s.role=t.value;P.srcs.filter(x=>x!==nx).forEach(autoAlign);}else s.role='ref';}else s.role=t.value;}P.ana=null;return render();}
    if(k==='single'&&s){s.single=t.checked;P.ana=null;return render();}
    if(k==='sm'){P.sm=+t.value;return render();}
    if(k==='kind'&&s){s.kind=t.value;if(t.value==='quarq')s.single=true;P.ana=null;return render();}
    if(k==='slope'&&s){const v=parseFloat(String(t.value).replace(',','.'));s[k]=isFinite(v)?v:null;return reAna();}
  });
  root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.pc==='link')root.querySelector('[data-pa="link"]')?.click();});
  /* grafici: cursore, punto fisso, zoom (regole dei grafici dell'owner) */
  let drag=null,lastTap=0;
  const gAt=(pl,cx)=>{const rc=pl.getBoundingClientRect(),[a,b]=view(),f=Math.min(1,Math.max(0,(cx-rc.left)/rc.width));return Math.round(a+f*(b-a));};
  const xAt=(pl,g)=>{const rc=pl.getBoundingClientRect(),[a,b]=view();return rc.left+(g-a+.5)/(b-a+1)*rc.width;};
  root.addEventListener('pointerdown',e=>{const pl=e.target.closest('.pma-plot');if(!pl)return;const g=gAt(pl,e.clientX);
    if(P.sel){drag={k:'sel',g0:g,pl};try{pl.setPointerCapture(e.pointerId);}catch(x){}e.preventDefault();return;}
    if(P.fix!=null&&Math.abs(e.clientX-xAt(pl,P.fix))<16){drag={k:'fix',pl};try{pl.setPointerCapture(e.pointerId);}catch(x){}e.preventDefault();return;}
    drag={k:'tap',x:e.clientX,g,pl};if(e.pointerType!=='mouse'){P.cur=g;showCur();}});
  root.addEventListener('pointermove',e=>{const pl=drag?.pl||e.target.closest('.pma-plot');if(!pl)return;const g=gAt(pl,e.clientX);
    if(drag?.k==='fix'){P.fix=g;P.cur=g;showCur();return;}
    if(drag?.k==='sel'){const [a,b]=view(),lo=Math.min(drag.g0,g),hi=Math.max(drag.g0,g);root.querySelectorAll('.pma-selr').forEach(el=>{el.style.display='block';el.style.left=((lo-a)/(b-a+1)*100)+'%';el.style.width=((hi-lo+1)/(b-a+1)*100)+'%';});return;}
    if(drag?.k==='tap'&&Math.abs(e.clientX-drag.x)>6)drag.moved=true;
    P.cur=g;showCur();});
  root.addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;
    if(d.k==='fix'){reAna();return;}
    if(d.k==='sel'){const g=gAt(d.pl,e.clientX),lo=Math.min(d.g0,g),hi=Math.max(d.g0,g);if(hi-lo>=10){P.zoom=[lo,hi];P.sel=false;}render();return;}
    if(!d.moved){const now=Date.now();if(now-lastTap<350){lastTap=0;if(P.fix!=null){P.fix=null;render();}return;}lastTap=now;if(P.fix==null){P.fix=d.g;showCur();reAna();}}});
  root.addEventListener('pointercancel',()=>{drag=null;});
  root.addEventListener('dblclick',e=>{if(e.target.closest('.pma-plot'))e.preventDefault();});
  render();
  if(host.preload)(async()=>{P.busy++;render();let raw=null;try{raw=await host.preload();}catch(x){P.msg='Attività non caricata: '+((x&&x.message)||'errore');}P.busy--;if(raw)await add(raw);else render();})();
  /* svuota l'analisi (per caricare una sessione intera al posto dei file di prima) */
  const clear=()=>{P.srcs=[];P.zoom=null;P.fix=null;P.ana=null;P.msg='';render();};
  return {add,clear};
}

/* FIT minimo (file_id, record al secondo, session, activity) per scaricare l'uscita corretta */
function fitOut(s){
  const CRC=[0,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];
  const crc=(c,b)=>{let t=CRC[c&15];c=(c>>4)&0xFFF;c=c^t^CRC[b&15];t=CRC[c&15];c=(c>>4)&0xFFF;return c^t^CRC[(b>>4)&15];};
  const out=[],u8=v=>out.push(v&255),u16=v=>{u8(v);u8(v>>8);},u32=v=>{u16(v&65535);u16(Math.floor(v/65536));};
  const def=(loc,glob,f)=>{u8(0x40|loc);u8(0);u8(0);u16(glob);u8(f.length);for(const [n,z,t] of f){u8(n);u8(z);u8(t);}};
  const W={1:u8,2:u16,4:u32},put=(f,v)=>f.forEach(([,z],i)=>W[z](v[i]));
  const st=Math.round(s.start!=null?s.start:Date.now()/1000)-631065600,ch=s.ch,n=s.n,iv=(v,z)=>v==null||!isFinite(v)?(z===1?255:z===2?65535:4294967295):Math.round(v);
  const FI=[[0,1,0],[1,2,0x84],[4,4,0x86]];def(0,0,FI);u8(0);put(FI,[4,255,st]);
  const RF=[[253,4,0x86],[7,2,0x84],[4,1,2],[3,1,2],[13,1,1],[2,2,0x84],[30,1,2]];def(1,20,RF);let sw=0,cw=0;
  for(let i=0;i<n;i++){const w=ch.w?.[i],c=ch.cad?.[i],hr=ch.hr?.[i],tp=ch.tmp?.[i],al=ch.alt?.[i],lb=ch.lrb?.[i];
    if(w==null&&c==null&&hr==null&&tp==null&&al==null)continue;if(w!=null){sw+=w;cw++;}
    u8(1);u32(st+i);u16(iv(w,2));u8(iv(c,1));u8(iv(hr,1));u8(tp==null||!isFinite(tp)?127:Math.round(tp)&255);u16(al==null?65535:iv((al+500)*5,2));u8(lb>0&&lb<100?0x80|Math.round(100-lb):255);}
  const SF=[[253,4,0x86],[2,4,0x86],[7,4,0x86],[8,4,0x86],[5,1,0],[20,2,0x84]];def(2,18,SF);u8(2);put(SF,[st+n,st,n*1000,n*1000,2,cw?Math.round(sw/cw):65535]);
  const AF=[[253,4,0x86],[0,4,0x86],[1,2,0x84],[2,1,0],[3,1,0],[4,1,0]];def(3,34,AF);u8(3);put(AF,[st+n,n*1000,1,0,26,1]);
  const H=[14,0x20,2132&255,2132>>8,out.length&255,(out.length>>8)&255,(out.length>>16)&255,(out.length>>24)&255,46,70,73,84];
  let c=0;for(const b of H)c=crc(c,b);H.push(c&255,c>>8);c=0;for(const b of out)c=crc(c,b);
  return new Blob([new Uint8Array([...H,...out,c&255,c>>8])],{type:'application/octet-stream'});
}

window.PMA={mount,parseFit,parseFile,pmOf,lrStats,lrRows};
})();
