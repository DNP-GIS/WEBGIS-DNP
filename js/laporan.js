// v10r4 PREVIEW (10 Des 2026): tab "Laporan progres" di dock analitik.
// Tabel laporan progres mingguan DNP (format Excel Pak Dwi) dihitung DINAMIS dari rentang tanggal di bilah atas.
// Semua pemisahan memakai kolom Tanggal fitur (bukan kolom Code). LC dan Rumpukan tidak pernah dijumlah. STO = hitungan titik saja.
(function(){
'use strict';
const A=window.Analytics,K=window.Kegiatan;if(!A||!K||!window.Atlas)return;
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(n,d)=>(+n).toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d});
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const SPH=142.57;                  // pokok per Ha: jarak tanam 9 m segitiga sama sisi = 10.000 ÷ (9 × 9 × sin 60°) ≈ 142,57 (dibulatkan 2 desimal, sama dengan tabel Excel)
const PKK_M2=1e4/SPH;
const LP=window.Laporan={act:null,lastSel:undefined,lastDk:undefined,data:{},PKK_M2,SPH,lastCopy:'',lastCsvName:''};
const UNIT={ha:{h:'Ha',d:2,w:'Ha'},m2:{h:'m²',d:0,w:'m²'},titik:{h:'Titik',d:0,w:'titik'}};
const BKP=()=>(K.F&&K.F.lc&&K.F.lc.penyebut)||288.6584;
const blokNum=s=>{const m=/^\d+/.exec(String(s));return m?+m[0]:1e9};
const sortBlok=a=>[...a].sort((x,y)=>blokNum(x)-blokNum(y)||String(x).localeCompare(String(y)));
const joinID=a=>a.length<=1?a.join(''):a.slice(0,-1).join(', ')+' dan '+a[a.length-1];
const cleanBlok=v=>{if(v==null)return null;const s=String(v).trim();if(!s||s==='0'||s==='tanpa_No'||/^none$/i.test(s))return null;return s.replace(/^Blok\s*/i,'')};
// ---------- definisi 7 kegiatan ----------
const ORDER_DRAIN=['Main Drain','Collection Drain','Field Drain','Perimeter Drain','Gorong Gorong','Cuci Parit','Drain Tanggul','Tanggul','Reaktivasi Sungai','Levelling Drain'];
const DEF={
 lc:{name:'Land Clearing',title:'LAND CLEARING',kind:'target',unit:'ha',lyr:'land_clearing',
  rows:()=>[{key:'Land Clearing',target:BKP()}],cls:()=>'Land Clearing',val:p=>+p.Luas||0,blok:p=>cleanBlok(p.Blok_utama!=null?p.Blok_utama:p.NoBlok),
  cap:()=>`Satuan Ha = Σ kolom Luas poligon Land Clearing (termasuk di luar Batas Kebun). Target = luas Batas Kebun DNP ${nf(BKP(),2)} ha. LC tidak dijumlah dengan Rumpukan.`},
 rumpukan:{name:'Rumpukan',title:'RUMPUKAN',kind:'target',unit:'ha',lyr:'rumpukan',
  rows:()=>[{key:'Rumpukan',target:BKP()},{key:'Maintenance Rumpukan'},{key:'Timbun Rumpukan'}],cls:p=>p.Name||'(tanpa kelas)',val:p=>+p.Luas||0,blok:p=>cleanBlok(p.Blok_utama),
  cap:()=>`Satuan Ha = Σ kolom Luas per kelas (tidak digabung). Target hanya untuk kelas Rumpukan = luas Batas Kebun DNP ${nf(BKP(),2)} ha; % = Σ Luas ÷ target (format Excel). Rumpukan tidak dijumlah dengan Land Clearing.`},
 drain:{name:'Drain',title:'DRAIN',kind:'target',unit:'m2',lyr:'drain_realisasi',plan:'drain_rencana',
  rows:()=>{const T=planTargets('drain_rencana',p=>String(p.Nama||'').replace(/^Rencana\s+/i,''),['Main Drain','Collection Drain','Field Drain']);return ORDER_DRAIN.map(k=>({key:k,target:T[k]}))},
  cls:p=>p.Name||'(tanpa tipe)',val:p=>+p.Shape_Area||0,blok:p=>cleanBlok(p.Blok_utama),
  cap:()=>'Satuan m² = Σ Shape_Area (UTM 48S) per tipe drain. Target = Σ Shape_Area layer Rencana Drain untuk Main, Collection & Field Drain (dihitung dari data). Tipe lain tanpa target (seperti format Excel). Hanya 10 tipe tabel acuan yang ditampilkan (Tanggul Top, Drain Bottom A/B tidak ditampilkan).'},
 jalan:{name:'Jalan (Road)',title:'JALAN (ROAD)',kind:'target',unit:'m2',lyr:'jalan_realisasi',plan:'jalan_rencana',extra:'jalan_maintenance',
  rows:()=>{const T=planTargets('jalan_rencana',p=>p.Name,null);return ['Main Road','Collection Road','Perimeter Road'].map(k=>({key:k,target:T[k]})).concat([{key:'Maintenance Road'}])},
  cls:p=>p.Name||'(tanpa tipe)',val:p=>+p.Shape_Area||0,blok:p=>cleanBlok(p.Blok_utama),
  cap:()=>'Satuan m² = Σ Shape_Area per tipe jalan (kolom Luas jalan tidak konsisten, tidak dipakai). Target = Σ Shape_Area Plan Road per tipe (Main Road & Collection Road); Perimeter Road tidak punya rencana. Maintenance Road = layer terpisah tanpa tanggal (Luasm2), tidak dijumlah ke realisasi. 1 Ha = 10.000 m².'},
 planting:{name:'Planting',title:'PLANTING',kind:'count',unit:'titik',lyr:'titik_tanam_realisasi',pts:true,
  rows:()=>[{key:'Planting',sat:'Titik'},{key:'Luas Lahan Planting',sat:'Ha',derived:true}],
  cls:p=>p.Name==='Planting'?'Planting':null,val:()=>1,blok:p=>cleanBlok(p.Blok!=null&&p.Blok!==0?p.Blok:p.No_Blok),
  cap:()=>`Planting = jumlah titik layer Realisasi Titik Tanam dengan Name “Planting” (titik unik hasil dedup 3 m; 1 titik = 1 kode pokok). Luas Lahan Planting (Ha) = titik ÷ ${nf(SPH,2)} SPH (jarak tanam 9 m segitiga sama sisi: 10.000 ÷ (9 × 9 × sin 60°) ≈ ${nf(SPH,2)} pokok/Ha; ≈ ${nf(PKK_M2,2)} m² per pokok). Plan Titik Tanam = acuan, bukan target.`},
 sto:{name:'STO – Stake Out Surveyor',title:'STO (STAKE OUT SURVEYOR)',kind:'count',unit:'titik',lyr:'sto',pts:true,
  rows:()=>['Rumpukan','Road & Rumpukan','Road','Drain','Acuan Timbun Rumpukan','Tanggul','Road & Drain','Patok Batas'].map(k=>({key:k,sat:'Titik'})),
  cls:p=>p.Name||'(tanpa jenis)',val:()=>1,blok:p=>cleanBlok(p.Blok_sjoin!=null?p.Blok_sjoin:p.No_Blok),
  cap:()=>'STO = jumlah titik per jenis pekerjaan (hitungan saja, tanpa target dan tanpa persen). Blok = hasil spatial join titik ke blok.'},
 statuslahan:{name:'Status Lahan',title:'STATUS LAHAN',kind:'status',unit:'ha',lyr:'status_lahan_dnp',
  rows:()=>[{key:'Sudah Dibebaskan'},{key:'Sudah ada SKTH',label:'Sudah Ada SKTH'},{key:'Sudah Diukur Belum Ada SKTH'}],
  cls:p=>p.Status_Lah||'(tanpa status)',val:p=>+p.Luas||0,blok:p=>cleanBlok(p.Blok_utama),
  cap:()=>'Luas = Σ kolom Luas per status (Ha); % terhadap total seluruh bidang. Status Lahan tidak memiliki atribut tanggal progres per fitur (data snapshot terakhir); kolom Survey_Dat (tanggal survei) dipakai hanya untuk catatan per desa. Tidak dijumlah dengan LC/Rumpukan.'}};
const ORDER=['lc','rumpukan','drain','jalan','planting','sto','statuslahan'];
const SHORT={lc:'Land Clearing',rumpukan:'Rumpukan',drain:'Drain',jalan:'Jalan',planting:'Planting',sto:'STO',statuslahan:'Status Lahan'};
LP.DEF=DEF;LP.ORDER=ORDER;
function lyrData(id){const s=Atlas.st[id];if(id==='land_clearing'&&A.data&&A.data.features)return{feats:A.data.features};if(!s)return null;if(s.pts)return{pts:s.pts};if(s.data&&s.data.features)return{feats:s.data.features};return null}
function planTargets(lyr,nameOf,only){const d=lyrData(lyr),T={};if(!d||!d.feats)return T;const seen=new Set();
 d.feats.forEach(ft=>{const p=ft.properties,n=nameOf(p);if(!n||(only&&!only.includes(n)))return;
  // poligon identik (mis. Rencana Perimeter Drain OBJECTID 2 & 336) dihitung sekali
  const g=ft.geometry,c0=g&&(g.type==='Polygon'?g.coordinates[0][0]:g.coordinates[0][0][0]),sig=n+'|'+Math.round((+p.Shape_Area||0)*100)+'|'+(c0?c0.map(x=>x.toFixed(7)).join(','):Math.random());if(seen.has(sig))return;seen.add(sig);T[n]=(T[n]||0)+(+p.Shape_Area||0)});
 return T}
function needLyrs(id){const d=DEF[id];return [d.lyr,d.plan,d.extra].filter(Boolean).filter(x=>x!=='land_clearing'||!(A.data&&A.data.features))}
function ready(id){return needLyrs(id).every(l=>!!lyrData(l))}
// ---------- filter non-tanggal ----------
const vLC=x=>(x===null||x===undefined||x==='')?'-':x;
function fltFor(id){const f=K.fltOf?K.fltOf(id):{};const out={f,lab:[]};
 if(f.blok)out.lab.push('Blok '+f.blok);if(f.peng)out.lab.push('Alat: '+f.peng);if(f.op)out.lab.push('Operator: '+f.op);if(f.item&&f.itemAct===id)out.lab.push('Item: '+f.item);
 if(id==='lc'){const pg=$('fPeng')&&$('fPeng').value,op=$('fOp')&&$('fOp').value;out.lcPg=pg;out.lcOp=op;if(pg)out.lab.push('Alat: '+(pg==='-'?'tanpa data':pg));if(op)out.lab.push('Operator: '+(op==='-'?'tanpa data':op))}
 out.ok=p=>{if(K.mfb&&!K.mfb(p,f))return false;if(id==='lc'){if(out.lcPg&&String(vLC(p.Pengerjaan))!==out.lcPg)return false;if(out.lcOp&&String(vLC(p.Operator))!==out.lcOp)return false}return true};
 return out}
// ---------- rentang ----------
function lastData(){return (K.P&&K.P.meta&&K.P.meta.tanggal_data)||''}
function ymd(s){const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?{y:+m[1],m:+m[2],d:+m[3]}:null}
function dShort(s,withY){const p=ymd(s);return p?`${p.d} ${BLN[p.m-1]}${withY?' '+p.y:''}`:'–'}
function dmy(s){const p=ymd(s);return p?`${String(p.d).padStart(2,'0')}/${String(p.m).padStart(2,'0')}/${p.y}`:'–'}
function addDays(s,n){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function period(){const DR=window.DateRange,r=DR?DR.getRange():{from:'',to:''},last=lastData();
 if(!r.from&&!r.to)return{all:true,from:'',to:'',end:last,preset:'semua'};
 const from=r.from||r.to,to=r.to||r.from,ys=ymd(from),ye=ymd(to),cross=ys&&ye&&ys.y!==ye.y,hm1=addDays(from,-1);
 return{all:false,from,to,end:to,preset:r.preset,hm1,
  lblH:dShort(hm1,cross||ymd(hm1).y!==ye.y),lblR:`${dShort(from,cross)} – ${dShort(to,cross)}`,lblE:dShort(to,cross),
  long:`${dShort(from,cross)} – ${dShort(to,true)}`}}
LP.period=period;
// ---------- hitung ----------
function compute(id){const D=DEF[id],P=period(),F=fltFor(id),rowsDef=D.rows(),acc={};
 const get=k=>acc[k]||(acc[k]={pre:0,inr:0,post:0,und:0,undN:0,n:0,blokIn:new Set(),nIn:0});
 const take=(p,k,v,t)=>{const o=get(k);o.n++;
  if(D.kind==='status'){o.pre+=v;return}
  if(!t){o.und+=v;o.undN++;o.pre+=v;return}                           // tanpa tanggal → masuk "Hingga" & Total (seperti Excel)
  if(P.all){if(!P.end||t<=P.end)o.pre+=v;else o.post+=v;return}
  if(t<P.from)o.pre+=v;else if(t<=P.to){o.inr+=v;o.nIn++;const b=D.blok(p);if(b)o.blokIn.add(b)}else o.post+=v};
 const d=lyrData(D.lyr);let survey=null;
 if(d&&d.pts){const Pt=d.pts;for(let i=0;i<Pt.n;i++){const p=Atlas.rowProps(Pt,i),k=D.cls(p);if(k==null||!F.ok(p))continue;take(p,k,D.val(p),p.Tanggal||'')}}
 else if(d&&d.feats){d.feats.forEach(ft=>{const p=ft.properties,k=D.cls(p);if(k==null||!F.ok(p))return;take(p,k,D.val(p),p.Tanggal||'')})}
 if(id==='jalan'){const m=lyrData('jalan_maintenance');if(m&&m.feats)m.feats.forEach(ft=>{const p=ft.properties;if(!F.ok(p))return;const v=+p.Luasm2||((+p.LuasHa||0)*1e4);take(p,'Maintenance Road',v,p.Tanggal||'')})}
 if(id==='statuslahan'&&d&&d.feats){survey=surveyNote(d.feats,F,P)}
 // baris: urutan format Excel + item lain yang ada di data (tidak ada yang dibuang)
 const known=new Set(rowsDef.map(r=>r.key));
 Object.keys(acc).filter(k=>!known.has(k)).sort().forEach(k=>{if(id==='drain')return;rowsDef.push({key:k,extra:true})});   // v10r4 (Pak Dwi 15:29): Drain hanya 10 tipe tabel acuan (Tanpa Tanggul Top / Drain Bottom A / Drain Bottom B)
 let rows;
 if(id==='planting'){const o=get('Planting'),toHa=x=>x/SPH;
  rows=[Object.assign({key:'Planting',label:'Planting',sat:'Titik',unit:'titik'},pack(o)),
   Object.assign({key:'Luas Lahan Planting',label:'Luas Lahan Planting',sat:'Ha',unit:'ha',derived:true},{pre:toHa(o.pre),inr:toHa(o.inr),post:toHa(o.post),und:0,undN:0,n:o.n,blok:[...o.blokIn],nIn:o.nIn})]}
 else rows=rowsDef.map(r=>Object.assign({key:r.key,label:r.label||r.key,target:r.target,sat:r.sat,unit:D.unit,extra:!!r.extra},pack(acc[r.key]||get(r.key))));
 rows.forEach(r=>{r.tot=r.pre+r.inr;if(r.target){r.pAdd=r.inr/r.target*100;r.pTot=r.tot/r.target*100}});
 const res={id,P,rows,filt:F.lab,survey,undN:rows.reduce((t,r)=>t+(r.derived?0:r.undN||0),0)};
 if(D.kind==='status'){const tot=rows.reduce((t,r)=>t+r.pre,0);rows.forEach(r=>r.pct=tot?r.pre/tot*100:0);res.total=tot}
 res.notes=notes(id,res);LP.data[id]=res;return res}
function pack(o){return{pre:o.pre,inr:o.inr,post:o.post,und:o.und,undN:o.undN,n:o.n,blok:sortBlok(o.blokIn),nIn:o.nIn}}
const DESA_FIX={'Kuang Dalam Bara':'Kuang Dalam Barat'};
function surveyNote(feats,F,P){let nDate=0,last='';const per={};
 feats.forEach(ft=>{const p=ft.properties;if(!F.ok(p))return;const t=p.Survey_Dat||'';if(!t)return;nDate++;if(t>last)last=t;
  if(P.all||t<P.from||t>P.to)return;let ds=String(p.N_Desa||'').trim();ds=DESA_FIX[ds]||ds||'(desa belum diisi)';
  const o=per[ds]||(per[ds]={n:0,ha:0});o.n++;o.ha+=+p.Luas||0});
 return{nDate,last,per,nAll:feats.filter(ft=>F.ok(ft.properties)).length}}
function fmtV(v,u){return nf(v,UNIT[u].d)}
function notes(id,res){const P=res.P,D=DEF[id];
 if(D.kind==='status'){const S=res.survey||{per:{}};
  const head=P.all?'Status Lahan tidak memiliki atribut tanggal progres per fitur — tabel adalah snapshot data terakhir.':`Status Lahan tidak memiliki atribut tanggal progres per fitur — tabel adalah snapshot data terakhir (tidak dipotong rentang).`;
  const ks=Object.keys(S.per).sort();
  const items=P.all?[]:ks.map(k=>`Desa ${k}: ${S.per[k].n} bidang disurvei seluas ${nf(S.per[k].ha,2)} Ha`);
  const tail=P.all?`Tanggal survei (Survey_Dat) terisi pada ${S.nDate||0} dari ${S.nAll||0} bidang; survei terakhir ${dmy(S.last)}.`:(ks.length?'':`Tidak ada bidang dengan tanggal survei (Survey_Dat) pada rentang ${P.long}. Survei terakhir: ${dmy(S.last)}.`);
  return{head,intro:items.length?`Dari tgl ${P.long} terdapat bidang dengan tanggal survei (Survey_Dat) baru:`:'',items,tail}}
 if(P.all)return{head:'',intro:'',items:[],tail:'Pilih rentang tanggal di bilah atas untuk melihat penambahan progres per periode.'};
 const items=[];res.rows.forEach(r=>{if(r.derived||!(r.inr>0))return;const bl=r.blok&&r.blok.length?` pada Blok ${joinID(r.blok)}`:'';
  if(r.unit==='titik')items.push(`${r.label} sebanyak ${nf(r.inr,0)} titik${bl}`);else items.push(`${r.label} seluas ${fmtV(r.inr,r.unit)} ${UNIT[r.unit].w}${bl}`)});
 return{head:'',intro:items.length?`Dari tgl ${P.long} terdapat penambahan progres:`:'',items,tail:items.length?'':`Dari tgl ${P.long}: Tidak ada penambahan progres pada rentang tanggal ini.${lastData()&&P.from>lastData()?` Data terakhir: ${dmy(lastData())}.`:''}`}}
// ---------- tabel (header + baris sebagai matriks; satu sumber untuk HTML, CSV & salin) ----------
function matrix(res){const D=DEF[res.id],P=res.P,u=UNIT[D.unit].h,rows=res.rows;
 const pct=v=>v==null?'':nf(v,2);
 if(D.kind==='status'){const H=['No','Nama','Luas (Ha)','(%)'];
  const B=rows.map((r,i)=>[String(i+1),r.label,nf(r.pre,2),nf(r.pct,2)]);
  return{H,B,F:[['','Total',nf(res.total,2),nf(res.total?100:0,2)]],num:[0,2,3]}}
 if(D.kind==='count'){
  const H=P.all?['No','Nama','Satuan',`Total s.d ${dShort(P.end,true)}`]:['No','Nama','Satuan',`Hingga ${P.lblH}`,P.lblR,`Total s.d ${P.lblE}`];
  const B=rows.map((r,i)=>{const d=UNIT[r.unit].d;return P.all?[String(i+1),r.label,r.sat,nf(r.tot,d)]:[String(i+1),r.label,r.sat,nf(r.pre,d),nf(r.inr,d),nf(r.tot,d)]});
  return{H,B,F:[],num:P.all?[0,3]:[0,3,4,5]}}
 const H=P.all?['No','Nama',`Target (${u})`,`Total s.d ${dShort(P.end,true)} (${u})`,'Total Pengerjaan (%)']
  :['No','Nama',`Target (${u})`,`Hingga ${P.lblH} (${u})`,`${P.lblR} (${u})`,'Pertambahan terhadap target (%)',`Total s.d ${P.lblE} (${u})`,'Total Pengerjaan (%)'];
 const d=UNIT[D.unit].d;
 const B=rows.map((r,i)=>{const nm=r.label+(r.extra||(res.id==='drain'&&/^(Drain Bottom|Tanggul Top)/.test(r.label))?' †':'');const tg=r.target?nf(r.target,d):'';
  return P.all?[String(i+1),nm,tg,nf(r.tot,d),r.target?pct(r.pTot):'']:[String(i+1),nm,tg,nf(r.pre,d),nf(r.inr,d),r.target?pct(r.pAdd):'',nf(r.tot,d),r.target?pct(r.pTot):'']});
 return{H,B,F:[],num:P.all?[0,2,3,4]:[0,2,3,4,5,6,7]}}
LP.matrix=matrix;
function subtitle(P){return P.all?`Periode: Semua tanggal (s.d. ${dmy(P.end)})`:`Periode: ${P.long}`}
function textLines(res){const N=res.notes,out=[];if(N.head)out.push(N.head);if(N.intro)out.push(N.intro);N.items.forEach((x,i)=>out.push(`${i+1}. ${x}`));if(N.tail)out.push(N.tail);return out}
function cardHTML(res){const D=DEF[res.id],M=matrix(res),N=res.notes,isNum=j=>M.num.includes(j);
 const th=M.H.map((h,j)=>`<th class="${isNum(j)?'n':''}${j===1?' nm':''}" scope="col">${esc(h)}</th>`).join('');
 const tr=M.B.map((r,i)=>`<tr${res.rows[i]&&res.rows[i].target?' class="has-t"':''}>${r.map((c,j)=>`<td class="${isNum(j)?'n':''}${j===1?' nm':''}${c===''?' bl':''}">${esc(c)}</td>`).join('')}</tr>`).join('');
 const tf=M.F.map(r=>`<tr class="tot">${r.map((c,j)=>`<td class="${isNum(j)?'n':''}${j===1?' nm':''}">${esc(c)}</td>`).join('')}</tr>`).join('');
 const und=res.undN?`<div class="lp-und">Termasuk ${nf(res.undN,0)} fitur tanpa tanggal yang dihitung di kolom “Hingga” &amp; Total (seperti tabel Excel).</div>`:'';
 const badge=res.filt.length?`<span class="lp-fb" title="Filter non-tanggal aktif">Filter: ${esc(res.filt.join(' · '))}</span>`:'';
 return `<article class="lp-card" data-lp="${res.id}" aria-label="Laporan progres ${esc(D.name)}">
 <div class="lp-head"><div class="lp-ttl"><h3>LAPORAN PROGRES PENGERJAAN ${esc(D.title)}</h3><div class="lp-per">${esc(subtitle(res.P))}${badge}</div></div>
 <div class="lp-tools"><button type="button" class="btn-mini lp-csv" data-act="${res.id}" title="Unduh tabel + catatan sebagai CSV">⭳ Ekspor CSV</button><button type="button" class="btn-mini lp-copy" data-act="${res.id}" title="Salin tabel ke clipboard (bisa ditempel ke Excel/WA)">⧉ Salin tabel</button></div></div>
 <div class="lp-scroll"><table class="lp-tbl lp-${D.kind}${res.P.all?' lp-all':''}"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody>${tf?`<tfoot>${tf}</tfoot>`:''}</table></div>
 <div class="lp-notes">${N.head?`<p class="lp-nh">${esc(N.head)}</p>`:''}${N.intro?`<p class="lp-ni">${esc(N.intro)}</p>`:''}${N.items.length?`<ol>${N.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}${N.tail?`<p class="lp-nt">${esc(N.tail)}</p>`:''}</div>
 ${und}<div class="lp-cap">${esc(D.cap())}</div></article>`}
function csvRows(res){const D=DEF[res.id],M=matrix(res);return [[`LAPORAN PROGRES PENGERJAAN ${D.title}`],[subtitle(res.P)]].concat(res.filt.length?[['Filter: '+res.filt.join(' · ')]]:[]).concat([M.H],M.B,M.F,[[]],textLines(res).map(x=>[x]),[[D.cap()]])}
function tsv(res){const D=DEF[res.id],M=matrix(res);return [`LAPORAN PROGRES PENGERJAAN ${D.title}`,subtitle(res.P)].concat(res.filt.length?['Filter: '+res.filt.join(' · ')]:[]).concat([M.H.join('\t')],M.B.map(r=>r.join('\t')),M.F.map(r=>r.join('\t')),[''],textLines(res)).join('\n')}
LP.tsv=tsv;LP.csvRows=csvRows;
function fname(id,P){return `laporan_progres_${id}_${P.all?'semua_sd_'+(P.end||'').replace(/-/g,''):P.from.replace(/-/g,'')+'_'+P.to.replace(/-/g,'')}.csv`}
function copyText(txt){LP.lastCopy=txt;
 if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(txt).catch(()=>fallbackCopy(txt));
 return Promise.resolve(fallbackCopy(txt))}
function fallbackCopy(txt){const t=document.createElement('textarea');t.value=txt;t.setAttribute('readonly','');t.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}t.remove();return ok}
// ---------- render pane ----------
function effAct(){const sel=K.sel||'';
 if(LP.lastDk!==K.dk){if(LP.lastDk!==undefined)LP.act=K.dk;LP.lastDk=K.dk}
 if(LP.lastSel!==sel){LP.lastSel=sel;LP.act=sel&&DEF[sel]?sel:'all'}
 if(!LP.act)LP.act='all';return LP.act}
function render(){const pane=$('p-lap');if(!pane)return;const act=effAct(),ids=act==='all'?ORDER:[act];
 const miss=[...new Set([].concat(...ids.map(needLyrs)))].filter(l=>!lyrData(l));
 const pills=`<div class="lp-pills" role="toolbar" aria-label="Pilih kegiatan laporan progres"><button type="button" class="lp-pill${act==='all'?' on':''}" data-lpact="all" aria-pressed="${act==='all'}">Semua kegiatan</button>${ORDER.map(id=>`<button type="button" class="lp-pill${act===id?' on':''}" data-lpact="${id}" aria-pressed="${act===id}">${esc(SHORT[id])}</button>`).join('')}<span class="lp-sp"></span>${act==='all'?'<button type="button" class="btn-mini lp-csv-all" title="Unduh semua tabel dalam satu CSV">⭳ CSV semua</button>':''}</div>`;
 if(miss.length){pane.innerHTML=`<div class="lp-wrap">${pills}<div class="g-note lp-load">Memuat data laporan progres…</div></div>`;wire(pane);
  if(!LP.busy){LP.busy=true;Promise.all(miss.map(l=>Atlas.ensure(l).catch(()=>null))).then(()=>{LP.busy=false;if(A.tab==='lap')render()})}return}
 const res=ids.map(compute);LP.shown=ids;
 pane.innerHTML=`<div class="lp-wrap">${pills}<div class="lp-list">${res.map(cardHTML).join('')}</div></div>`;wire(pane);
 const t0=pane.querySelector('.lp-card');if(t0&&act!=='all'&&pane.scrollTop>0)pane.scrollTop=0}
function wire(pane){
 pane.querySelectorAll('[data-lpact]').forEach(b=>b.onclick=()=>{LP.act=b.dataset.lpact;render()});
 pane.querySelectorAll('.lp-csv').forEach(b=>b.onclick=()=>{const r=LP.data[b.dataset.act]||compute(b.dataset.act);const n=fname(b.dataset.act,r.P);LP.lastCsvName=n;A.u.csv(csvRows(r),n)});
 const all=pane.querySelector('.lp-csv-all');if(all)all.onclick=()=>{let rows=[];ORDER.forEach((id,i)=>{const r=LP.data[id]||compute(id);if(i)rows.push([]);rows=rows.concat(csvRows(r))});const P=period(),n=fname('semua',P);LP.lastCsvName=n;A.u.csv(rows,n)};
 pane.querySelectorAll('.lp-copy').forEach(b=>b.onclick=()=>{const r=LP.data[b.dataset.act]||compute(b.dataset.act);const lab=b.textContent;
  Promise.resolve(copyText(tsv(r))).then(()=>{b.textContent='✓ Tersalin!';b.classList.add('ok');clearTimeout(b._t);b._t=setTimeout(()=>{b.textContent=lab;b.classList.remove('ok')},1800)})})}
LP.render=render;LP.compute=compute;
A.TABS.lap=()=>render();
if(window.DateRange&&DateRange.onChange)DateRange.onChange(()=>{if(A.tab==='lap')setTimeout(render,0)});
const ta=$('topAct');if(ta)ta.addEventListener('change',()=>setTimeout(()=>{if(A.tab==='lap')render()},50));
['fPeng','fOp'].forEach(i=>{const e=$(i);if(e)e.addEventListener('change',()=>{if(A.tab==='lap')render()})});
})();
