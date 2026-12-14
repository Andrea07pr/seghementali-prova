/* pagina Forma aerobica in Salute (dopo 16-hHover.js, dove nasce HMX) */
HMX.aerobica={title:'Forma aerobica',color:AE_COL,dayOnly:true,wait:()=>S.AE.loaded,
  first:()=>aerList()[0]?.d||null,
  day:d=>aerSummary(d)+aerRides(d,addDays(d,1),true)+aerFillCard(),
  period:(lo,hi)=>{const L=aerList(),{B,st}=aerBuckets(lo,hi),last=hi>today()?today():addDays(hi,-1);
    const avg=f=>B.map(b=>{const v=L.filter(s=>s.d>=b.a&&s.d<b.b&&f(s)).map(f.val||(s=>s.ef)).filter(v=>v!=null);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null;});
    const trend=g=>B.map(b=>efMed(L,b.b,s=>aerGrp(s)===g,42)),fe=v=>nf2.format(v),fp=v=>nf1.format(v)+'%';
    const ser=[];for(const [g,c] of [['fuori','#7b4fd6'],['rullo','#2f7fd0']]){const v=avg(s=>aerGrp(s)===g);if(!v.some(x=>x!=null))continue;
      ser.push({l:GRP_LBL[g],c,v,dot:1,hollow:g==='rullo',fmt:fe},{l:'media 6 sett. '+GRP_LBL[g],c,v:trend(g),line:1,nolab:0,fmt:fe,leg:'media 6 settimane'});}
    const en=s=>aerEn(s,s.id).ok,dOk=avg(Object.assign(s=>en(s)&&!aerHot(s),{val:s=>s.dc})),dHot=avg(Object.assign(s=>en(s)&&aerHot(s),{val:s=>s.dc}));
    const dser=[{l:'deriva',c:AE_COL,v:dOk,dot:1,fmt:fp}];if(dHot.some(v=>v!=null))dser.push({l:'con caldo (oltre 25 °C)',c:'#e07a1f',v:dHot,dot:1,hollow:1,fmt:fp});
    const dNo=avg(Object.assign(s=>!en(s)&&s.dc!=null,{val:s=>s.dc}));if(dNo.some(v=>v!=null))dser.push({l:'non di fondo (solo da vedere)',c:'#9aa3ad',v:dNo,dot:1,hollow:1,fmt:fp});
    return aerSummary(last)+`<div class="hcard hbigcard"><div class="hct">Efficienza: watt per battito (più alto = più in forma)</div>${ser.length?aerChart('aef',B,st,ser):'<p class="small">Nessuna uscita con FC e potenza in questo periodo.</p>'}
      <p class="small">Un punto per uscita (minuti regolari). Pieni all’aperto, vuoti sui rulli; la linea è la media delle 6 settimane prima. Quarq e misuratori sconosciuti non sono usati.</p></div>
    <div class="hcard hbigcard"><div class="hct">Deriva cardiaca sulle uscite di fondo regolari</div>${aerChart('aed',B,st,dser,5)}
      <p class="small">Sotto la linea tratteggiata (5%) = buona tenuta aerobica. Se i punti scendono nelle settimane, la base migliora. Le uscite col caldo sono a parte: il caldo da solo alza la deriva. I punti grigi sono le altre uscite (corte, a intervalli, salite, troppo intense o con molte pause): li vedi, ma non contano nella media né nel riquadro in alto.</p></div>`+aerRides(lo,hi)+aerFillCard();},
  compare:()=>{const L=aerList(),ys=[...new Set(L.map(s=>s.d.slice(0,4)))].sort().reverse();if(!ys.length)return aerFillCard()||'<div class="hcard hbigcard"><p class="small">Nessun dato.</p></div>';
    return `<div class="hcard hbigcard"><div class="tscroll"><table class="t"><tr><th>Anno</th><th>Efficienza all’aperto</th><th>Efficienza sui rulli</th><th>Deriva (fondo)</th><th>Uscite di fondo</th><th>Uscite</th></tr>${ys.map(y=>{const Y=L.filter(s=>s.d.startsWith(y)),E=Y.filter(s=>aerEn(s,s.id).ok&&!aerHot(s));
      return `<tr><td>${y}</td><td class="mono">${f2(med(Y.filter(s=>aerGrp(s)==='fuori').map(s=>s.ef)))}</td><td class="mono">${f2(med(Y.filter(s=>aerGrp(s)==='rullo').map(s=>s.ef)))}</td><td class="mono">${E.length?nf1.format(med(E.map(s=>s.dc)))+'%':'—'}</td><td class="mono">${E.length}</td><td class="mono">${Y.length}</td></tr>`;}).join('')}</table></div></div>`+aerFillCard();}};
