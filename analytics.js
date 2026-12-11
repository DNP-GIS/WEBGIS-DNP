// Analitik tambahan Web GIS Kebun Spartan (v2): tren, progres blok, produktivitas, tabel + CSV, realisasi tanam.
// Semua luas dihitung di UTM 48S (EPSG:32748) agar konsisten dengan kolom Luas (ha) pada data asli.
(function(){
'use strict';
const HL_COLOR='#00e5ff';
const NAMA_KAT={'Planting':'Planting (tanam)','Stake Out':'Stake Out titik tanam','Lubang Tanam':'Lubang tanam','OFF Planting':'OFF Planting'};
const A={ready:false,fs:[],hl:null,hlLayer:null,tab:'tren',mode:'day',sort:{blok:{k:'no',d:1},tabel:{k:'Tanggal',d:1},tanam:{k:'no',d:1}},colorBlok:false,tnCat:'Planting',showBlokAll:false};
window.Analytics=A;
const $=id=>document.getElementById(id);
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const pc=window.polygonClipping;
const proj=c=>proj4('EPSG:4326',UTM48S,c);
const toMulti=g=>(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(p=>p.map(r=>r.map(proj)));
function ringArea(r){let s=0;const n=r.length,x0=r[0][0],y0=r[0][1];for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n];s+=(a[0]-x0)*(b[1]-y0)-(b[0]-x0)*(a[1]-y0)}return Math.abs(s/2)}
const areaM2=m=>m.reduce((t,p)=>t+p.reduce((u,r,i)=>u+(i?-1:1)*ringArea(r),0),0);
const ha=m=>m&&m.length?areaM2(m)/1e4:0;
function bboxM(m){let a=1e99,b=1e99,c=-1e99,d=-1e99;m.forEach(p=>p[0].forEach(([x,y])=>{if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y}));return[a,b,c,d]}
const bbHit=(p,q)=>p[0]<=q[2]&&p[2]>=q[0]&&p[1]<=q[3]&&p[3]>=q[1];
const clip=(op,...g)=>{try{return pc[op](...g)}catch(e){console.warn('polygon-clipping gagal',e);return[]}};
// union dengan cadangan: bila polygon-clipping gagal (segmen hampir berimpit, mis. potongan LC identik), gabungkan bertahap & pembulatan 1 cm
const snapM=m=>m.map(p=>p.map(r=>{const o=[];r.forEach(([x,y])=>{const q=[Math.round(x*100)/100,Math.round(y*100)/100],l=o[o.length-1];if(!l||l[0]!==q[0]||l[1]!==q[1])o.push(q)});return o}).filter(r=>r.length>=4||r.length===0)).filter(p=>p.length&&p[0].length>=4);
function unionOf(a){if(a.length===0)return[];if(a.length===1)return a[0];
 try{return pc.union(...a)}catch(e){}
 let acc=a[0];for(let i=1;i<a.length;i++){try{acc=pc.union(acc,a[i])}catch(e2){try{acc=pc.union(snapM(acc),snapM(a[i]))}catch(e3){console.warn('union LC dilewati (1 poligon)',e3.message)}}}
 return acc}
const pctS=n=>fmtN(n,1)+'%';
const tglNum=s=>s?Date.parse(s+'T00:00:00Z'):NaN;
function csv(rows,name){
 const q=x=>{x=x==null?'':String(x);return /[",\n;]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x};
 const txt='\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n');
 const blob=new Blob([txt],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);A.lastCsv={name,rows}}
const stamp=()=>{const d=new Date();return d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')};

// ---------- Inisialisasi: proyeksi + irisan LC x Blok (sekali saja) ----------
A.init=function(o){
 A.map=o.map;A.data=o.data;A.batasHa=o.batasHa;A.blokLayer=o.blokLayer;A.bl=o.bl;A.bk=o.bkReal||o.bk;A.tg=o.bk;
 map.invalidateSize({pan:false});
 map.createPane('hlPane');map.getPane('hlPane').style.zIndex=450;map.getPane('hlPane').style.pointerEvents='none';
 const t0=performance.now();
 A.batasM=o.bk?unionOf(o.bk.features.map(f=>toMulti(f.geometry))):[];
 A.batasM2=areaM2(A.batasM);
 A.blocks=(o.bl?o.bl.features:[]).map((f,i)=>{const p=f.properties,M=toMulti(f.geometry),no=p.No_Blok;
  return{i,f,M,bb:bboxM(M),no,name:p.Blok,label:no!=null?'Blok '+no:`${p.Blok} (tanpa No.)`,luas:ha(M),inBatas:ha(clip('intersection',M,A.batasM))}});
 A.lcs=o.data.features.map((f,i)=>{const M=toMulti(f.geometry);return{id:f.properties.OBJECTID,f,M,bb:bboxM(M),inter:{},interB:{},lcB:null}});
 A.byId={};A.lcs.forEach(l=>{A.byId[l.id]=l;l.lcB=clip('intersection',l.M,A.batasM);{const a0=areaM2(l.M);l.frac=a0>0?Math.min(1,areaM2(l.lcB)/a0):0}
  A.blocks.forEach(b=>{if(!bbHit(l.bb,b.bb))return;const I=clip('intersection',l.M,b.M);if(areaM2(I)<0.5)return;l.inter[b.i]=I;l.interB[b.i]=clip('intersection',I,A.batasM)})});
 A.initMs=Math.round(performance.now()-t0);
 Vault.getJSON('data/tanam_ringkas.json').then(j=>{A.tanam=j;if(A.tab==='tanam')renderTab()}).catch(e=>console.warn('ringkasan tanam gagal',e));
 A.ready=true;if(A.pending){A.update(A.pending,A.pendingC);A.pending=null}
};

// ---------- Update setiap filter berubah ----------
A.update=function(fs,fc){
 if(!A.ready){A.pending=fs;A.pendingC=fc;return}
 A.fs=fs;A.fsCum=fc||fs;clearHL(true);
 const R=window.DateRange?DateRange.getRange():{},dm=s=>s?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'';
 A.periodOn=fc?{from:R.from||'',to:R.to||'',rl:(R.from?dm(R.from):'awal')+' – '+(R.to?dm(R.to):'akhir data'),end:R.to?dm(R.to):'akhir data'}:null;
 const ids=x=>x.map(f=>f.properties.OBJECTID).sort((a,b)=>a-b).join(',');
 const key=ids(A.fsCum)+'#'+(fc?ids(fs):'');
 if(A.key!==key){A.key=key;computeBlocks(A.fsCum,fc?fs:null)}
 renderKPI(fs);renderTab();
};
function computeBlocks(fs,fsP){
 const ls=fs.map(f=>A.byId[f.properties.OBJECTID]),lsP=fsP?fsP.map(f=>A.byId[f.properties.OBJECTID]):null;
 const rows=A.blocks.map(b=>{
  const I=ls.filter(l=>l.inter[b.i]).map(l=>l.inter[b.i]),IB=ls.filter(l=>l.interB[b.i]).map(l=>l.interB[b.i]);
  const lc=ha(unionOf(I)),lcB=ha(unionOf(IB));
  const lcP=lsP?ha(unionOf(lsP.filter(l=>l.inter[b.i]).map(l=>l.inter[b.i]))):null;
  return{i:b.i,no:b.no,label:b.label,name:b.name,luas:b.luas,inBatas:b.inBatas,lc,lcB,lcP,pct:b.luas?lc/b.luas*100:0,pctB:b.inBatas?lcB/b.inBatas*100:0,sisaB:Math.max(b.inBatas-lcB,0)}});
 const lcBatas=ha(unionOf(ls.map(l=>l.lcB).filter(m=>m.length)));
 A.rows=rows;A.tot={lcUnion:ha(unionOf(ls.map(l=>l.M))),lcBatas,sisa:Math.max(A.batasM2/1e4-lcBatas,0),lcBlok:sum(rows,r=>r.lc),sumLuas:sum(fs,f=>f.properties.Luas),pLuas:fsP?sum(fsP,f=>f.properties.Luas):null,pBlok:fsP?sum(rows,r=>r.lcP||0):null};
 if(A.colorBlok)applyChoropleth();
}

// ---------- KPI tambahan ----------
function renderKPI(fs){
 const fsw=fs.filter(f=>{const p=f.properties;return p.Tanggal&&(p.Pengerjaan||p.Operator)});
 const days=new Set(fsw.map(f=>f.properties.Tanggal)),hari=days.size,luasW=sum(fsw,f=>f.properties.Luas),avg=hari?luasW/hari:0;
 A.kpi={hari,avg,luasW,sisa:A.tot.sisa};
 if(window.fillKpi)window.fillKpi();
}

// ---------- Sorotan peta ----------
const inv=c=>proj4(UTM48S,'EPSG:4326',c);
function multiToFeature(m){return{type:'Feature',properties:{},geometry:{type:'MultiPolygon',coordinates:m.map(p=>p.map(r=>r.map(inv)))}}}
function chip(){let c=$('hlChip');if(!c){c=document.createElement('div');c.id='hlChip';c.hidden=true;c.innerHTML='<span id="hlTxt"></span><button type="button" id="hlX" aria-label="Hapus sorotan" title="Hapus sorotan (Esc)">✕ Hapus sorotan</button>';map.getContainer().appendChild(c);L.DomEvent.disableClickPropagation(c);$('hlX').onclick=()=>clearHL()}return c}
function markSel(){document.querySelectorAll('[data-hl]').forEach(e=>e.classList.toggle('sel',!!A.hl&&e.dataset.hl===A.hl.key))}
function clearHL(silent){
 if(A.hlLayer){map.removeLayer(A.hlLayer);A.hlLayer=null}
 A.hl=null;const c=$('hlChip');if(c)c.hidden=true;markSel();
}
function setHL(key,label,feats,extra,fitTo){
 if(A.hl&&A.hl.key===key){clearHL();return}
 clearHL();if(!feats.length&&!(extra&&extra.length))return;
 const all=feats.concat(extra||[]);
 const g=L.featureGroup([
  L.geoJSON({type:'FeatureCollection',features:all},{pane:'hlPane',interactive:false,style:{color:'#fff',weight:8,opacity:.9,fill:false}}),
  L.geoJSON({type:'FeatureCollection',features:all},{pane:'hlPane',interactive:false,style:{color:HL_COLOR,weight:4,opacity:1,fillColor:HL_COLOR,fillOpacity:.18}})]).addTo(map);
 A.hlLayer=g;A.hl={key,label,n:all.length};
 const c=chip();$('hlTxt').textContent=`Sorotan: ${label}`;c.hidden=false;markSel();
 try{const bb=fitTo?L.geoJSON({type:'FeatureCollection',features:fitTo}).getBounds():g.getBounds();map.flyToBounds(bb.pad(.25),{maxZoom:17,duration:.5})}catch(e){}
}
A.setHL=setHL;A.clearHL=clearHL;
document.addEventListener('keydown',e=>{if(e.key==='Escape')clearHL()});
function featsFor(dim,k){
 return A.fs.filter(f=>{const p=f.properties;
  switch(dim){case'code':return String(p.Code)===k;case'peng':return v(p.Pengerjaan)===k;case'op':return v(p.Operator)===k;case'tgl':return (p.Tanggal||'-')===k;
   case'day':return p.Tanggal===k;case'week':return p.Tanggal&&weekStart(p.Tanggal)===k;case'oid':return String(p.OBJECTID)===k;default:return false}})}
const DIMLBL={code:k=>codeLbl(k),peng:k=>'Alat '+k,op:k=>'Operator '+k,tgl:k=>'Tanggal '+tgl(k),day:k=>'Tanggal '+tgl(k),week:k=>'Minggu '+tgl(k),oid:k=>'LC #'+k};
function hlAction(key){
 if(A.hlExt&&A.hlExt(key))return;
 const i=key.indexOf(':'),dim=key.slice(0,i),k=key.slice(i+1);
 if(dim==='blok'){const r=A.rows.find(x=>String(x.i)===k);if(!r)return;const b=A.blocks[r.i];
  const I=unionOf(A.fs.map(f=>A.byId[f.properties.OBJECTID].inter[r.i]).filter(Boolean)),ex=I.length?[multiToFeature(I)]:[];return setHL(key,r.label,[b.f],ex,[b.f])}
 if(dim==='tanam'){const b=A.blocks.find(x=>String(x.no)===k);if(!b)return;return setHL(key,'Blok '+k,[b.f])}
 setHL(key,DIMLBL[dim]?DIMLBL[dim](k):key,featsFor(dim,k));
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-hl]');if(!el)return;hlAction(el.dataset.hl);
 if(typeof mobile==='function'&&mobile()&&el.closest('#panel'))$('panel').classList.remove('open')});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('.bi[data-hl]')){e.preventDefault();hlAction(e.target.dataset.hl)}});

// ---------- Dock & tab ----------
const TABS=A.TABS={tren:renderTren,blok:renderBlok,prod:renderProd,tabel:renderTabel};
A.LC={tren:renderTren,blok:renderBlok,prod:renderProd,tabel:renderTabel,tanam:()=>renderTanam()};
const ALIAS={kurva:'tren',ring:'pb'};
function renderTab(){if(A.ready)(TABS[A.tab]||renderTren)();markSel()}
function showTab(t){if(t==='tanam'){if(A.setDk)A.setDk('planting',true);t='blok'}t=ALIAS[t]||t;A.tab=t;document.querySelectorAll('.dock .tab, #dock .tab').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
 document.querySelectorAll('#dock .pane').forEach(p=>p.classList.toggle('on',p.id==='p-'+t));
 if(!document.body.classList.contains('dock-open'))setDock(true);renderTab()}
function setDock(open){document.body.classList.toggle('dock-open',open);$('dockToggle').setAttribute('aria-expanded',open);
 setTimeout(()=>{map.invalidateSize({pan:false});renderTab()},300)}
document.querySelectorAll('#dock .tab').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
$('dockToggle').onclick=()=>setDock(!document.body.classList.contains('dock-open'));
if(!window.matchMedia('(max-width:760px)').matches&&window.innerHeight>=640)document.body.classList.add('dock-open');
else $('dockToggle').setAttribute('aria-expanded','false');
let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(A.ready)renderTab()},150)});
if(window.ResizeObserver)new ResizeObserver(()=>{clearTimeout(rz);rz=setTimeout(()=>{if(A.ready)renderTab()},120)}).observe($('dock'));

// ---------- Tabel yang bisa diurutkan ----------
function sortRows(rows,s,cols){const c=cols.find(x=>x.k===s.k)||cols[0];const f=c.sv||(r=>r[c.k]);
 return rows.slice().sort((a,b)=>{let x=f(a),y=f(b);if(x==null||x==='')x=c.num?-Infinity:'';if(y==null||y==='')y=c.num?-Infinity:'';
  const r=c.num?(x===y?0:x<y?-1:1):String(x).localeCompare(String(y),'id');return r*s.d||(a._i-b._i)})}
function tableHTML(id,cols,rows,rowAttr,foot){const s=A.sort[id];
 return `<table class="dt" data-tbl="${id}"><thead><tr>${cols.map(c=>`<th data-k="${c.k}" class="${c.num?'n':''}${s.k===c.k?' on':''}" tabindex="0" aria-sort="${s.k===c.k?(s.d>0?'ascending':'descending'):'none'}" title="Klik untuk mengurutkan">${c.t}<i>${s.k===c.k?(s.d>0?'▲':'▼'):''}</i></th>`).join('')}</tr></thead><tbody>${
  rows.map(r=>`<tr${rowAttr?` data-hl="${rowAttr(r)}" tabindex="0"`:''}>${cols.map(c=>`<td class="${c.num?'n':''}">${c.h?c.h(r):esc(c.f?c.f(r):r[c.k])}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${cols.length}" class="empty">Tidak ada data</td></tr>`}</tbody>${foot?`<tfoot>${foot}</tfoot>`:''}</table>`}
function wireSort(pane,id){pane.querySelectorAll(`table[data-tbl="${id}"] th`).forEach(th=>{const go=()=>{const s=A.sort[id];if(s.k===th.dataset.k)s.d*=-1;else{s.k=th.dataset.k;s.d=1}renderTab()};th.onclick=go;th.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}})}
const rowKeyHandler=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-hl]')){e.preventDefault();hlAction(e.target.dataset.hl)}};

// ---------- 1. Tren LC kumulatif ----------
function weekStart(t){const d=new Date(t+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10)}
function trendData(fs,mode){const g={};let nodate=0,nd=0;
 fs.forEach(f=>{const p=f.properties,l=A.byId[p.OBJECTID],fr=l?l.frac:0;if(!p.Tanggal){nodate+=p.Luas;nd++;return}const k=mode==='week'?weekStart(p.Tanggal):p.Tanggal;const o=g[k]||(g[k]={add:0,din:0});o.add+=p.Luas;o.din+=p.Luas*fr});
 let c=0,ci=0;return{pts:Object.keys(g).sort().map(k=>({k,add:g[k].add,cum:(c+=g[k].add),cumIn:(ci+=g[k].din)})),nodate,nd}}
const niceStep=m=>{const p=Math.pow(10,Math.floor(Math.log10(m||1))),r=m/p;return(r<=1?1:r<=2?2:r<=2.5?2.5:r<=5?5:10)*p};
function lcKpiHtml(){const c=(l,v,u,s)=>`<div class="ck"><span class="ck-l">${l}</span><span class="ck-v">${v}${u?`<small>${u}</small>`:''}</span>${s||''}</div>`;
 return `<div class="lc-kpis" aria-label="Angka Land Clearing (mengikuti filter)">`+
  c('Total','<span id="kTot">–</span>','ha','<span class="ck-s" id="kTotS"></span>')+
  c('Di dalam Batas Kebun','<span id="kIn">–</span>','ha','<span class="ck-s"><b><span id="kPct">–</span>%</b> dari <span id="kBatas">–</span> ha</span><div class="kpi-prog"><div id="kPctBar"></div></div>')+
  c('Di luar Batas Kebun','<span id="kOut">–</span>','ha','<span class="ck-s">tidak masuk persen</span>')+
  c('<span id="kOctL">Minggu ini</span>','<span id="kOct">–</span>','ha','<span class="ck-s" id="kOctS"></span>')+
  c('Sisa Batas Kebun belum LC <span class="tip" tabindex="0" data-tip="Luas Batas Kebun dikurangi luas gabungan (tanpa hitung ganda) LC terfilter yang berada di dalam Batas Kebun, dihitung di UTM 48S.">i</span>','<span id="kSisa">–</span>','ha')+`</div>`}
function renderTren(){
 const pane=$('p-tren'),T=trendData(A.fs,A.mode);A.trend=T;
 const target=A.batasHa||0,wk=A.mode==='week',pen=(window.Kegiatan&&Kegiatan.F&&Kegiatan.F.lc&&Kegiatan.F.lc.penyebut)||288.6584;
 pane.innerHTML=`${lcKpiHtml()}<div class="two-col"><div class="card chart-card"><div class="card-h"><h4>Land Clearing kumulatif ${wk?'per minggu':'per tanggal'}</h4><div class="seg" role="group" aria-label="Agregasi"><button data-m="day" class="${!wk?'on':''}">Per tanggal</button><button data-m="week" class="${wk?'on':''}">Per minggu</button></div></div><div id="trendSvg" class="svgbox"></div>
 <div class="foot one und">${T.nd?`<b>${T.nd}</b> poligon tanpa tanggal (${fmt(T.nodate)} ha) — tidak digambar.`:'Semua data punya tanggal.'} Garis putus-putus = luas Batas Kebun ${fmt(target)} ha.</div></div>
 <div class="card"><div class="card-h"><h4>Rincian ${wk?'mingguan':'per tanggal'}</h4></div><div class="tscroll"><table class="dt"><thead><tr><th>${wk?'Minggu mulai':'Tanggal'}</th><th class="n">+ LC (ha)</th><th class="n">Kumulatif (ha)</th><th class="n">Kum. di dalam BK (ha)</th><th class="n">% Batas Kebun</th></tr></thead><tbody>${
 T.pts.map(p=>`<tr data-hl="${A.mode}:${p.k}" tabindex="0"><td>${tgl(p.k)}</td><td class="n">${fmt(p.add)}</td><td class="n">${fmt(p.cum)}</td><td class="n">${fmt(p.cumIn)}</td><td class="n">${pctS(p.cumIn/pen*100)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Tidak ada data bertanggal</td></tr>'}</tbody></table></div></div></div>${A.ketHtml?A.ketHtml('lc'):''}`;
 if(window.fillKpi)window.fillKpi();
 pane.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{A.mode=b.dataset.m;renderTab()});
 pane.querySelectorAll('tr[data-hl]').forEach(r=>r.onkeydown=rowKeyHandler);
 drawCum($('trendSvg'),{series:[{n:'Land Clearing',c:'#8a7a00',main:true,pts:T.pts.map(p=>({k:p.k,v:p.cum,add:p.add,hl:A.mode+':'+p.k}))}],ref:target?{v:target,l:'Batas Kebun '+fmt(target)+' ha'}:null,unit:'ha',dec:2,label:'Grafik Land Clearing kumulatif'});
}
// ---------- v9: grafik kumulatif generik (dipakai semua kegiatan) ----------
function drawCum(box,o){if(!box)return;const W=Math.max(box.clientWidth,300),H=Math.max(box.clientHeight,170);
 const m={l:54,r:22,t:20,b:30},pw=W-m.l-m.r,ph=H-m.t-m.b,dec=o.dec==null?2:o.dec;
 const all=[].concat(...o.series.map(s=>s.pts));if(!all.length){box.innerHTML='<div class="empty" style="padding:20px">Tidak ada data bertanggal untuk digambar.</div>';return}
 const tms=all.map(p=>tglNum(p.k)),t0=Math.min(...tms),t1=Math.max(...tms),span=(t1-t0)||86400000*7,pad=t1>t0?0.05*span:span/2;
 const vmax=Math.max(...all.map(p=>p.v)),useRef=!!(o.ref&&o.ref.v>0&&o.ref.v<=Math.max(vmax,1e-9)*3);
 const yTop=Math.max(vmax,useRef?o.ref.v:0)*1.12||1,ys=niceStep(yTop/4),ym=ys*Math.ceil(yTop/ys);
 const X=t=>m.l+((t-(t0-pad))/(span+2*pad))*pw,Y=y=>m.t+ph-(y/ym)*ph;
 let s=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label||'Grafik kumulatif')}">`;
 for(let i=0;i<=12;i++){const y=ys*i;if(y>ym+1e-9)break;s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(y)}" y2="${Y(y)}" class="gl"/><text x="${m.l-7}" y="${Y(y)+4}" class="ax" text-anchor="end">${fmtN(y,ys<1?(ys<0.1?2:1):0)}</text>`}
 if(useRef)s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(o.ref.v)}" y2="${Y(o.ref.v)}" class="tg"/><text x="${W-m.r}" y="${Y(o.ref.v)-6}" class="tgl" text-anchor="end">${esc(o.ref.l)}</text>`;
 o.series.forEach(se=>{if(!se.pts.length)return;const xy=se.pts.map(p=>[X(tglNum(p.k)),Y(p.v)]);
  if(se.main&&o.series.length===1)s+=`<path d="M${xy[0][0]},${Y(0)} ${xy.map(q=>'L'+q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')} L${xy[xy.length-1][0]},${Y(0)} Z" class="ar"/>`;
  s+=`<polyline points="${xy.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')}" fill="none" stroke="${se.c}" stroke-width="${se.main?2.8:2}" stroke-linejoin="round"${se.dash?' stroke-dasharray="5 3"':''}/>`;
  se.pts.forEach((p,i)=>{const[x,y]=xy[i];const tt=`${esc(se.n)} · ${tgl(p.k)}${p.add!=null?' · +'+fmtN(p.add,dec)+' '+o.unit:''} · kumulatif ${fmtN(p.v,dec)} ${o.unit}`;
   s+=p.hl?`<g class="pt" data-hl="${esc(p.hl)}" tabindex="0" role="button"><title>${tt}</title><circle cx="${x}" cy="${y}" r="11" class="hit"/><circle cx="${x}" cy="${y}" r="4.6" class="dot" style="stroke:${se.c}"/></g>`
    :`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#fff" stroke="${se.c}" stroke-width="2"><title>${tt}</title></circle>`});
  if(se.main){let last=1e9;for(let i=se.pts.length-1;i>=0;i--){const[x,y]=xy[i];if(last-x>=64){const anc=x>W-m.r-30?'end':'middle';s+=`<text x="${x}" y="${Math.max(12,y-10)}" class="vl" text-anchor="${anc}">${fmtN(se.pts[i].v,dec)}</text>`;last=x}}}});
 const uq=[...new Set(all.map(p=>p.k))].sort();let lx=1e9;
 for(let i=uq.length-1;i>=0;i--){const x=X(tglNum(uq[i]));if(lx-x>=50){const[yy,mm,dd]=uq[i].split('-');s+=`<text x="${x}" y="${H-9}" class="ax" text-anchor="${x>W-m.r-20?'end':'middle'}">${dd}/${mm}</text>`;lx=x}}
 box.innerHTML=s+'</svg>';
 box.querySelectorAll('g.pt').forEach(g=>g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();hlAction(g.dataset.hl)}});
 markSel()}

// ---------- 2. Progres per blok ----------
const BCOLS=[
 {k:'no',t:'Blok',sv:r=>r.no==null?1000+r.i:r.no,num:true,h:r=>`<b>${esc(r.label)}</b>${r.name&&r.no!=null&&!new RegExp('^Blok\\s*'+r.no+'$').test(r.name)?`<em class="nm" title="Nama pada atribut: ${esc(r.name)}"> ·${esc(r.name)}</em>`:''}`},
 {k:'luas',t:'Luas blok (ha)',num:true,f:r=>fmt(r.luas)},
 {k:'inBatas',t:'Dlm batas (ha)',num:true,f:r=>fmt(r.inBatas)},
 {k:'lc',t:'LC (ha)',num:true,f:r=>fmt(r.lc)},
 {k:'pct',t:'% LC / blok',num:true,h:r=>`<span class="pb"><i style="width:${Math.min(r.pct,100)}%"></i></span><b>${pctS(r.pct)}</b>`},
 {k:'pctB',t:'% LC / dlm batas',num:true,f:r=>r.inBatas>0.05?pctS(r.pctB):'–'},
 {k:'sisaB',t:'Sisa dlm batas (ha)',num:true,f:r=>fmt(r.sisaB)}];
function blokCols(){const P=A.periodOn;if(!P)return BCOLS;const c=BCOLS.map(x=>x.k==='lc'?Object.assign({},x,{t:`LC s.d. ${P.end} (ha)`}):x.k==='pct'?Object.assign({},x,{t:`% LC / blok s.d. ${P.end}`}):x.k==='sisaB'?Object.assign({},x,{t:`Sisa dlm batas s.d. ${P.end} (ha)`}):x);
 c.splice(1,0,{k:'lcP',t:`Penambahan ${P.rl} (ha)`,num:true,sv:r=>r.lcP||0,h:r=>r.lcP>0.0005?`<b class="lp-add">${fmt(r.lcP)}</b>`:'<span class="dash">–</span>'});return c}
function visibleBlocks(){return A.rows.filter(r=>A.showBlokAll||r.lc>0.0005||r.inBatas>0.05).map((r,i)=>(r._i=i,r))}
function renderBlok(){
 const P=A.periodOn,BC=blokCols(),pane=$('p-blok'),all=A.rows,rows=sortRows(visibleBlocks(),A.sort.blok,BC),T=A.tot;
 const fl=sum(rows,r=>r.luas),fi=sum(rows,r=>r.inBatas),fc=sum(rows,r=>r.lc),fs_=sum(rows,r=>r.sisaB),fcb=sum(rows,r=>r.lcB);
 const foot=`<tr><td><b>Total (${rows.length} blok)</b></td>${P?`<td class="n"><b>${fmt(sum(rows,r=>r.lcP||0))}</b></td>`:''}<td class="n">${fmt(fl)}</td><td class="n">${fmt(fi)}</td><td class="n">${fmt(fc)}</td><td class="n"><b>${fl?pctS(fc/fl*100):'–'}</b></td><td class="n">${fi?pctS(fcb/fi*100):'–'}</td><td class="n">${fmt(fs_)}</td></tr>`;
 const pctBatas=A.batasM2?T.lcBatas/(A.batasM2/1e4)*100:0;
 pane.innerHTML=`<div class="two-col wide-left"><div class="card"><div class="card-h"><h4>Land Clearing per blok${P?' — kumulatif s.d. '+P.end:''} <small>(klik baris = zoom &amp; sorot)</small></h4><div class="card-tools"><label class="chk"><input type="checkbox" id="chkBlokAll"${A.showBlokAll?' checked':''}> Semua blok</label><button class="btn-mini" id="csvBlok">⭳ CSV</button></div></div><div class="tscroll">${tableHTML('blok',BC,rows,r=>'blok:'+r.i,foot)}</div></div>
 <div class="card side-card"><div class="card-h"><h4>Ringkasan${P?` <small>(kumulatif s.d. ${P.end})</small>`:''}</h4></div>${P?`<div class="mini-kv"><span>Penambahan ${P.rl} (Σ Luas)</span><b>${fmt(T.pLuas||0)} ha</b></div>`:''}
  <div class="mini-kv"><span>Sisa belum LC (batas kebun)</span><b>${fmt(T.sisa)} ha</b></div>
  <div class="mini-kv"><span>LC dalam batas (union)</span><b>${fmt(T.lcBatas)} ha · ${pctS(pctBatas)}</b></div>
  <div class="kpi-prog wide"><div style="width:${Math.min(pctBatas,100)}%"></div></div>
  <div class="mini-kv"><span>LC di dalam blok</span><b>${fmt(T.lcBlok)} ha</b></div>
  <div class="mini-kv"><span>LC di luar semua blok</span><b>${fmt(Math.max(T.lcUnion-T.lcBlok,0))} ha</b></div>
  <label class="chk big"><input type="checkbox" id="chkColor"${A.colorBlok?' checked':''}> Warnai blok di peta menurut % LC</label>
  <div class="ramp"><i></i><span>0%</span><span>50%</span><span>100%</span></div>
  <div class="foot">% LC / blok = luas gabungan LC (tanpa hitung ganda) ∩ blok ÷ luas blok, dihitung di UTM 48S. <b>Sisa dlm batas</b> = bagian blok yang berada di Batas Kebun dan belum LC. Blok tanpa LC &amp; di luar batas disembunyikan (centang “Semua blok”).${P?` <b>Mode rentang tanggal:</b> kolom “Penambahan ${P.rl}” = LC bertanggal di dalam rentang; LC, %, dan Sisa = <b>kumulatif s.d. ${P.end}</b> (Tanggal ≤ ${P.end}, termasuk poligon tanpa tanggal).`:''}</div></div></div>`;
 wireSort(pane,'blok');pane.querySelectorAll('tr[data-hl]').forEach(r=>r.onkeydown=rowKeyHandler);
 $('chkBlokAll').onchange=e=>{A.showBlokAll=e.target.checked;renderTab()};
 $('chkColor').onchange=e=>{A.colorBlok=e.target.checked;A.colorBlok?applyChoropleth():resetChoropleth()};
 $('csvBlok').onclick=()=>csv([['Blok','Nama_atribut','No_Blok','Luas_blok_ha','Luas_dlm_batas_ha'].concat(P?['Penambahan_'+P.from+'_'+P.to+'_ha']:[]).concat(['LC_ha','Pct_LC_per_blok','LC_dlm_batas_ha','Pct_LC_per_luas_dlm_batas','Sisa_dlm_batas_ha'])].concat(rows.map(r=>[r.label,r.name,r.no==null?'':r.no,r.luas.toFixed(4),r.inBatas.toFixed(4)].concat(P?[(r.lcP||0).toFixed(4)]:[]).concat([r.lc.toFixed(4),r.pct.toFixed(2),r.lcB.toFixed(4),r.inBatas>0.05?r.pctB.toFixed(2):'',r.sisaB.toFixed(4)]))),`progres_blok_${stamp()}.csv`);
 markSel();
}
const ramp=p=>{const a=[232,241,239],b=[4,51,45],t=Math.min(Math.max(p/100,0),1);return'rgb('+a.map((x,i)=>Math.round(x+(b[i]-x)*t)).join(',')+')'};
function applyChoropleth(){if(!A.blokLayer)return;A.blokLayer.eachLayer(l=>{const i=A.blocks.findIndex(b=>b.f===l.feature),r=A.rows[i];if(!r)return;
 const on=r.lc>0.0005||r.inBatas>0.05;l.setStyle(on?{fill:true,fillColor:ramp(r.pct),fillOpacity:.6}:{fillOpacity:0})})}
function resetChoropleth(){if(A.blokLayer)A.blokLayer.setStyle({fillOpacity:0})}

// ---------- 3. Produktivitas ----------
function prodGroups(fs,key){const g={};fs.forEach(f=>{const p=f.properties,k=p[key];if(!k||!p.Tanggal)return;const o=g[k]||(g[k]={k,ha:0,days:new Set(),n:0});o.ha+=p.Luas;o.days.add(p.Tanggal);o.n++});
 return Object.values(g).map(o=>({k:o.k,ha:o.ha,hari:o.days.size,n:o.n,rate:o.ha/o.days.size})).sort((a,b)=>b.rate-a.rate)}
function prodBlock(title,arr,dim){const mx=Math.max(...arr.map(a=>a.rate),0);
 return `<div class="card"><div class="card-h"><h4>${title}</h4></div><div class="pbody">${arr.map(a=>`<div class="bi" data-hl="${dim}:${esc(a.k)}" tabindex="0" role="button" title="Klik untuk menyorot &amp; zoom ke peta"><div class="row"><span>${esc(a.k)}</span><b>${fmt(a.rate)} ha/hari<em>${fmt(a.ha)} ha · ${a.hari} hari · ${a.n} poligon</em></b></div><div class="bar"><div style="width:${mx?a.rate/mx*100:0}%"></div></div></div>`).join('')||'<div class="empty">Tidak ada data alat/operator pada filter ini</div>'}</div></div>`}
function renderProd(){
 const fs=A.fs,pa=prodGroups(fs,'Pengerjaan'),po=prodGroups(fs,'Operator');
 const excl=fs.filter(f=>!f.properties.Pengerjaan&&!f.properties.Operator);
 $('p-prod').innerHTML=`<div class="lc-kpis">${[['Rata-rata ha/hari kerja','kAvg','ha/hari'],['Jumlah hari kerja','kHari','hari']].map(([l,id,u])=>`<div class="ck"><span class="ck-l">${l}</span><span class="ck-v"><span id="${id}">–</span><small>${u}</small></span></div>`).join('')}</div><div class="three-col">${prodBlock('Produktivitas per alat (Pengerjaan)',pa,'peng')}${prodBlock('Produktivitas per operator',po,'op')}
 <div class="card"><div class="card-h"><h4>Cara membaca</h4></div><div class="pbody notes"><p><b>ha/hari</b> = total luas LC ÷ jumlah <b>tanggal berbeda</b> (hari kerja) pada poligon alat/operator tsb.</p><p>Tanggal pada data adalah tanggal rekap/pengukuran (umumnya mingguan), sehingga hari kerja sebenarnya bisa lebih banyak dan produktivitas riil lebih rendah.</p><p>${excl.length?`<b>${excl.length} poligon (${fmt(sum(excl,f=>f.properties.Luas))} ha)</b> tidak punya data alat/operator (mis. LC s/d 31 Agu 2026) sehingga tidak dihitung.`:'Semua poligon pada filter ini punya data alat/operator.'}</p></div></div></div>`;
 A.prod={alat:pa,operator:po};if(window.fillKpi)window.fillKpi();markSel();
}

// ---------- 4. Tabel data + CSV ----------
const TCOLS=[{k:'OBJECTID',t:'ID',num:true,f:r=>r.OBJECTID},{k:'Tanggal',t:'Tanggal',sv:r=>r.Tanggal||'',f:r=>tgl(r.Tanggal)},{k:'Luas',t:'Luas (ha)',num:true,f:r=>fmt(r.Luas)},{k:'_in',t:'Di dalam BK (ha)',num:true,f:r=>fmt(r._in)},{k:'Pengerjaan',t:'Alat',f:r=>r.Pengerjaan||'tanpa data'},{k:'Operator',t:'Operator',f:r=>r.Operator||'tanpa data'},{k:'Blok_utama',t:'Blok',num:true,f:r=>r.Blok_utama==null?'–':r.Blok_utama}];
function renderTabel(){
 const rows=A.fs.map((f,i)=>{const l=A.byId[f.properties.OBJECTID];return Object.assign({_i:i,_in:f.properties.Luas*(l?l.frac:0)},f.properties)}),sorted=sortRows(rows,A.sort.tabel,TCOLS);
 const foot=`<tr><td><b>Total</b></td><td>${rows.length} row (baris)</td><td class="n"><b>${fmt(sum(rows,r=>r.Luas))}</b></td><td class="n"><b>${fmt(sum(rows,r=>r._in))}</b></td><td colspan="3"></td></tr>`;
 $('p-tabel').innerHTML=`<div class="card full"><div class="card-h"><h4>Tabel data Land Clearing <small>(sesuai filter · klik judul kolom = urutkan · klik baris = zoom &amp; sorot)</small></h4><div class="card-tools"><button class="btn-mini" id="csvTabel">⭳ Ekspor CSV</button></div></div><div class="tscroll">${tableHTML('tabel',TCOLS,sorted,r=>'oid:'+r.OBJECTID,foot)}</div></div>`;
 wireSort($('p-tabel'),'tabel');$('p-tabel').querySelectorAll('tr[data-hl]').forEach(r=>r.onkeydown=rowKeyHandler);
 $('csvTabel').onclick=()=>csv([['OBJECTID','Tanggal','Luas_ha','Dalam_BK_ha','Alat','Operator','Blok']].concat(sorted.map(r=>[r.OBJECTID,r.Tanggal?tgl(r.Tanggal):'',r.Luas.toFixed(4),r._in.toFixed(4),r.Pengerjaan||'',r.Operator||'',r.Blok_utama==null?'':r.Blok_utama])),`land_clearing_terfilter_${stamp()}.csv`);
 markSel();
}

// ---------- 7. Realisasi tanam ----------
function blokTanam(){ // baris per nomor blok dari ringkasan
 const T=A.tanam;if(!T)return null;const bl=T.bulan.filter(m=>m),hasNo=T.bulan.includes('');
 const cats=A.tnCat==='ALL'?T.kategori:[A.tnCat];
 const val=(no,m)=>sum(cats,c=>((T.blok[no]||{})[c]||{})[m]||0);
 const nos=Object.keys(T.blok).map(Number).sort((a,b)=>a-b);
 return{bl,hasNo,rows:nos.map((no,i)=>{const r={_i:i,no,rencana:T.rencana[no]||0,tot:0};T.bulan.forEach(m=>{r['m'+m]=val(no,m);r.tot+=r['m'+m]});return r}).filter(r=>r.tot>0),cats}
}
function bulanLbl(m){if(!m)return'Tanpa bulan';const[y,mm]=m.split('-');return BLN[mm-1]+' '+y}
function renderTanam(){
 const pane=$('p-blok'),B=blokTanam();
 if(!B){pane.innerHTML='<div class="empty" style="padding:16px">Memuat ringkasan realisasi tanam…</div>';return}
 const cols=[{k:'no',t:'Blok',num:true,h:r=>`<b>Blok ${r.no}</b>`}].concat(A.tanam.bulan.filter(m=>B.hasNo||m).filter(m=>B.rows.some(r=>r['m'+m])).map(m=>({k:'m'+m,t:bulanLbl(m),num:true,f:r=>r['m'+m]?fmtN(r['m'+m],0):'–'})),[{k:'tot',t:'Total',num:true,h:r=>`<b>${fmtN(r.tot,0)}</b>`},{k:'rencana',t:'Titik plan (info)*',num:true,f:r=>fmtN(r.rencana,0)}]);
 const rows=sortRows(B.rows,A.sort.tanam,cols);
 const mt={};cols.forEach(c=>{if(c.k.startsWith('m'))mt[c.k]=sum(B.rows,r=>r[c.k])});const tot=sum(B.rows,r=>r.tot);
 const foot=`<tr><td><b>Total</b></td>${cols.slice(1,-2).map(c=>`<td class="n"><b>${fmtN(mt[c.k],0)}</b></td>`).join('')}<td class="n"><b>${fmtN(tot,0)}</b></td><td class="n">${fmtN(sum(B.rows,r=>r.rencana),0)}</td></tr>`;
 const mx=Math.max(...Object.values(mt),0);
 A.tanamAgg={cols:cols.map(c=>c.t),rows:B.rows,totals:mt,total:tot};
 pane.innerHTML=`<div class="two-col wide-left"><div class="card"><div class="card-h"><h4>Realisasi tanam per blok &amp; bulan <small>(klik baris = zoom ke blok)</small></h4><div class="card-tools"><select id="tnCat" aria-label="Jenis titik">${A.tanam.kategori.map(c=>`<option value="${c}"${A.tnCat===c?' selected':''}>${NAMA_KAT[c]||c}</option>`).join('')}<option value="ALL"${A.tnCat==='ALL'?' selected':''}>Semua jenis</option></select><button class="btn-mini" id="csvTanam">⭳ CSV</button></div></div><div class="tscroll">${tableHTML('tanam',cols,rows,r=>'tanam:'+r.no,foot)}</div></div>
 <div class="card side-card"><div class="card-h"><h4>Per bulan — ${A.tnCat==='ALL'?'semua jenis':NAMA_KAT[A.tnCat]||A.tnCat}</h4></div><div class="pbody">${Object.keys(mt).map(k=>`<div class="bi"><div class="row"><span>${bulanLbl(k.slice(1))}</span><b>${fmtN(mt[k],0)} titik</b></div><div class="bar"><div style="width:${mx?mt[k]/mx*100:0}%"></div></div></div>`).join('')}
  <label class="chk big"><input type="checkbox" id="chkTanam"${window.Atlas&&Atlas.isShown('titik_tanam_realisasi')?' checked':''}> Tampilkan titik tanam di peta</label>
  <div class="foot">Hitungan = jumlah titik layer <b>Realisasi Titik Tanam</b> (SHP dedup; 1 titik = 1 kode pokok) per jenis (field <i>Name</i>) dan <i>Bulan</i>. Format kode pokok: <b>B11/R001/02</b> (blok / baris 3 digit / pohon 2 digit). Kode blok pada Kode_Pokok (mis. <b>B11</b>) cocok dengan <i>No_Blok</i> pada blok_sawit.geojson (diverifikasi spasial). *Titik plan = jumlah titik tahap “Plan Titik Tanam” (pada layer Realisasi Titik Tanam, hasil dedup) per blok, <b>informasi saja</b>: bukan target resmi, tidak dipakai untuk persentase capaian (Planting, Stake Out, Lubang Tanam, OFF hanya angka realisasi).</div></div></div></div>`;
 wireSort(pane,'tanam');pane.querySelectorAll('tr[data-hl]').forEach(r=>r.onkeydown=rowKeyHandler);
 $('tnCat').onchange=e=>{A.tnCat=e.target.value;renderTab()};
 $('chkTanam').onchange=e=>{if(window.Atlas){Atlas.setVisible('titik_tanam_realisasi',e.target.checked);if(window.Kegiatan&&Kegiatan.markMan)Kegiatan.markMan(['titik_tanam_realisasi'],e.target.checked)}};
 $('csvTanam').onclick=()=>csv([['Blok'].concat(cols.slice(1,-2).map(c=>c.t),['Total','Titik_plan_info'])].concat(rows.map(r=>['Blok '+r.no].concat(cols.slice(1,-2).map(c=>r[c.k]),[r.tot,r.rencana]))),`realisasi_tanam_${A.tnCat}_${stamp()}.csv`);
 markSel();
}
function syncTanamChk(){const c=$('chkTanam');if(c&&window.Atlas)c.checked=Atlas.isShown('titik_tanam_realisasi')}
document.addEventListener('atlas:layer',e=>{if(e.detail.id==='titik_tanam_realisasi')syncTanamChk()});
map.on('click',()=>{clearHL()});
A.renderTab=renderTab;A.showTab=showTab;A.drawCum=drawCum;A.hlAction=hlAction;A.geo={toMulti,areaM2,bboxM,bbHit,ha,unionOf,snapM,clipX:(op,...g)=>{try{return pc[op](...g)}catch(e){try{return pc[op](...g.map(snapM))}catch(e2){return null}}}};A.u={tableHTML,wireSort,sortRows,csv,stamp,sum,$,markSel,rowKeyHandler,niceStep,tglNum,pctS};
// mulai dengan tab aktif ter-render setelah data ada
})();
