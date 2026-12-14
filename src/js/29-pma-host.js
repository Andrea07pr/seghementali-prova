
/* ================= Analisi power meter: collegamento all'app =================
   Il modulo vero è in src/pma/ (indipendente: può diventare un'app a sé). Qui solo:
   pagina #pma/<id>, attività e link Strava passati al modulo, correzione della potenza (slope) di un'uscita. */
function pmaShow(){
  const id=decodeURIComponent(location.hash.slice(5)||'');
  const cur=$main.querySelector('.pma-root');if(cur&&cur.dataset.for===id)return;
  $main.innerHTML='<div class="pma-root"></div>';const el=$main.firstChild;el.dataset.for=id;
  if(!window.PMA){el.textContent='Analisi power meter non disponibile.';return;}
  PMA.mount(el,{
    back:()=>{location.hash=id?'#uscita/'+id:'#attivita';},
    preload:id?()=>pmaFromAct(id):null,
    loadLink:async u=>{u=String(u).trim();const m=u.match(/strava\.com\/activities\/(\d+)/)||u.match(/^(\d{6,})$/);
      if(!m)throw new Error('Link non riconosciuto: incolla il link di una tua attività Strava (strava.com/activities/…)');return pmaFromAct(m[1]);}
  });
}
/* scheda «Misuratore di potenza» dell'attività: il modulo resta montato (stesso elemento) anche quando la pagina si ridisegna */
function pmaTabAfter(){
  const slot=$main.querySelector('.pma-slot');if(!slot||!window.PMA)return;const id=actIdFromHash();
  if(!S.D.pmaEl||S.D.pmaEl.dataset.for!==id){const el=document.createElement('div');el.className='pma-root';el.dataset.for=id;S.D.pmaEl=el;
    PMA.mount(el,{single:true,title:'Analisi potenza',preload:()=>pmaFromAct(id)});}
  slot.replaceWith(S.D.pmaEl);
}
/* un'attività dell'app → dati grezzi per il modulo. Karoo: il file FIT originale (con misuratore e sinistra/destra); altrimenti i dati senza correzione */
async function pmaFromAct(id){
  id=String(id);const it=S.ready?actItem(id):null,nm=String(it?.[6]||'Attività '+id).replace(/^(⌚|📟|📄) /,'');
  const kid=window.__ck&&S.K?.doc?(id.startsWith('k_')?id.slice(2):karooIdx().byStrava.get(id)):null;
  if(kid){try{return {name:nm+' · Karoo',fit:await ivFile(kid)};}catch(e){}}
  const D=S.D.cache.get(id),s0=D?(D._s0||D._s):null,start=it?.[1]?Date.parse(it[1])/1000:null;
  if(s0?.time?.length)return {name:nm+(D.src==='file'?' · file':' · Strava'),streams:s0,start};
  if(/^[wku]_/.test(id))throw new Error('apri prima l’attività, poi riprova');
  if(!S.mcp)throw new Error('Strava non è collegato');
  let s;try{s=await strava('get_activity_streams',{activity_id:id,streams:['time','watts','cadence','temp','altitude','heart_rate']});}
  catch(e){throw new Error('Strava non mi dà quest’attività (posso aprire solo le tue)');}
  if(!s?.time?.length)throw new Error('quest’attività non ha dati secondo per secondo');
  return {name:nm+' · Strava',streams:s,start};
}
/* ---- correzione della potenza di un'uscita (es. slope del Quarq sbagliata). Salvata in D1: docs pmcorr/all = {items:{id:%}} (pochi byte) ---- */
async function pmcLoad(){
  if(S.PMC)return;S.PMC={items:{}};if(!S.db)return;
  try{const sn=await S.db.doc('pmcorr/all').get();if(sn.exists)S.PMC.items=sn.data().items||{};}catch(e){}
}
function pmcGet(id){const v=S.PMC?.items?.[String(id)];return typeof v==='number'&&isFinite(v)?v:0;}
function pmcApply(id,s,perf){
  const p=pmcGet(id);if(!p||!Array.isArray(s?.watts))return [s,perf];const f=1+p/100;
  s={...s,watts:s.watts.map(v=>v==null?v:Math.round(v*f))};
  if(perf){perf={...perf};if(Array.isArray(perf.laps))perf.laps=perf.laps.map(l=>l&&l.avg_watts!=null?{...l,avg_watts:l.avg_watts*f}:l);if(perf.average_watts)perf.average_watts*=f;}
  return [s,perf];
}
async function pmcSave(id,p){
  id=String(id);await pmcLoad();if(!S.db)throw new Error('Non riesco a salvare.');
  const old=pmcGet(id);p=Math.round((+p||0)*10)/10;if(Math.abs(p)>30)throw new Error('Correzione troppo grande (massimo ±30%).');
  const items={...S.PMC.items};if(p)items[id]=p;else delete items[id];
  await S.db.doc('pmcorr/all').set({items});S.PMC.items=items;
  /* curva di potenza salvata (migliori potenze, eFTP): dal vecchio al nuovo valore */
  try{if(!S.P.map)await loadPC();const cv=S.P.map?.get(id);if(Array.isArray(cv)){const k=(1+p/100)/(1+old/100);S.P.map.set(id,cv.map(v=>v==null?v:Math.round(v*k)));S.P.cache=null;await savePC();}}catch(e){}
  S.D.cache.delete(id);S.D.html='';S.PMC.edit=null;render();
}
function pmcPanel(D){
  if(!S.PMC||S.PMC.edit!==String(D.id))return '';const p=pmcGet(D.id);
  return `<div class="panel"><h4 style="margin:0 0 6px">Correggi potenza (slope)</h4>
    <p class="small">Misuratore: <b>${D.pm?esc(D.pm.label):'non indicato nel file'}</b>. Scrivi di quanto correggere i watt, in percentuale: è il numero «Correzione da applicare» della pagina <i>Analisi misuratore di potenza</i> (confronto tra due misuratori) (es. −3,5 se il Quarq leggeva il 3,5% in più). I watt di quest’uscita vengono ricalcolati e usati anche per migliori potenze ed eFTP; il file originale non cambia.</p>
    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input id="pmcval" class="sel" type="number" step="0.1" style="width:110px" value="${p||''}" placeholder="es. -3.5"> %
    <button class="btn" data-act="pmcok" data-id="${esc(D.id)}">Salva</button>${p?`<button class="btn ghost" data-act="pmcok" data-id="${esc(D.id)}" data-v="0">Togli correzione</button>`:''}<button class="btn ghost" data-act="pmcx">Annulla</button></div></div>`;
}
