// Dashboard multi-kegiatan (v5): kartu per kegiatan, kurva kumulatif per tanggal, tabel per blok, toggle layer peta per kegiatan.
// Data ringkasan: data/progres.json (terenkripsi; dihitung di UTM 48S dari layer Puzzle17 oleh prep_p17.py). Dimuat SETELAH login.
(function(){
'use strict';
const A=window.Analytics;if(!A||!window.Vault||!window.Atlas)return;
const $=id=>document.getElementById(id);
const nf=(n,d)=>(+n).toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const tg=s=>{if(!s)return'–';const[y,m,d]=s.split('-');return `${d}/${m}/${y}`};
const K=window.Kegiatan={P:null,sel:null,eye:{},excl:new Set(),csel:'lc'};
const CATMAP={'Planting':'Planting','Stake Out Titik Tanam':'Stake Out','Lubang Tanam':'Lubang Tanam','OFF Planting':'OFF Planting'};
const ha2=v=>nf(v,2),ha3=v=>nf(v,3),ha4=v=>nf(v,4),n0=v=>nf(v,0);
// ---- definisi kegiatan ----
const ACTS=[
 {id:'lc',name:'Land Clearing',color:'#e6c800',layers:['land_clearing'],unit:'ha'},
 {id:'rumpukan',name:'Rumpukan',color:'#ffaa00',layers:['rumpukan'],unit:'ha'},
 {id:'sto',name:'STO – Stake Out Surveyor',color:'#0070ff',layers:['sto'],unit:'titik'},
 {id:'planting',name:'Planting',color:'#4ce600',layers:['titik_tanam_realisasi'],unit:'titik',group:'tanam'},
 {id:'jalan',name:'Jalan (Road)',color:'#5aa9e6',layers:['jalan_realisasi','jalan_rencana','jalan_maintenance'],unit:'ha'},
 {id:'drain',name:'Drain',color:'#ff3b30',layers:['drain_realisasi','drain_rencana'],unit:'ha'},
 {id:'statuslahan',name:'Status Lahan',color:'#1b7a3a',layers:['status_lahan_dnp'],unit:'ha',noDate:true}];
const ACT=Object.fromEntries(ACTS.map(a=>[a.id,a]));
const basis=()=>(window.TARGET&&TARGET.basis==='status_lahan')?'kebun':'batas';
const tgtLabel=()=>(window.TARGET&&TARGET.label)||'Target = luas Batas Kebun DNP';
function lcIn(o){return basis()==='kebun'?{in:o.dalam_kebun_ha,out:o.luar_kebun_ha,pct:o.persen_kebun}:{in:o.dalam_batas_ha,out:o.luar_batas_ha,pct:o.persen_batas}}
// ---- angka per kegiatan (satu sumber untuk kartu, tabel ringkasan, tes) ----
function figures(P){
 const lc=P.lc,rp=P.rumpukan,ci=rp.kelas_info,sto=P.sto,tn=P.tanam.cats,jl=P.jalan,dr=P.drain,F={};
 const L=lcIn(lc),R=lcIn(rp);
 const fromAt=(At,extra)=>{const und={n:At.tanpa_tanggal_n||0,ha:At.tanpa_tanggal_ha||0};
  return Object.assign({real:At.sum_ha,dalam:At.dalam_ha,luar:At.luar_ha,pct:At.persen_dalam_batas,penyebut:At.penyebut_ha,
   w1:At.code1_sum_ha||0,w0:At.code0_sum_ha||0,und,n:At.n,residual:At.selisih_atribut_minus_geom_ha,rawSum:At.mentah_geom_sum_ha,
   metode:At.metode_dalam_luar,kolom:At.kolom,total:At.sum_ha,out:At.luar_ha,perTipe:At.per_tipe||{},last:null},extra||{})};
 F.lc=fromAt(lc.atribut,{last:lc.tanggal_maks});
 const At=rp.atribut,pk=At&&At.per_kelas||{},kR=pk.Rumpukan||{},kM=pk['Maintenance Rumpukan']||{},kT=pk['Timbun Rumpukan']||{};
 F.rumpukan={real:At.sum_luas_ha,dalam:At.dalam_ha,luar:At.luar_ha,pct:At.persen_dalam_batas,penyebut:At.penyebut_ha,
  w1:At.code1_sum_luas_ha,w0:At.code0_sum_luas_ha,und:rp.tanpa_tanggal,last:rp.tanggal_maks,n:At.n,
  kelas:kR.sum_luas_ha,kelasDalam:kR.dalam_ha,kelasLuar:kR.luar_ha,
  maint:kM.sum_luas_ha,maintDalam:kM.dalam_ha,timbun:kT.sum_luas_ha,timbunDalam:kT.dalam_ha,
  residual:At.selisih_atribut_minus_geom_ha,rawSum:At.mentah_geom_sum_ha,rawDalam:At.mentah_geom_dalam_ha,rawLuar:At.mentah_geom_luar_ha,
  metode:At.metode_dalam_luar,unionKomposit:rp.semua_kelas&&rp.semua_kelas.union_ha,unionDalam:rp.semua_kelas&&rp.semua_kelas.dalam_batas_ha,
  total:At.sum_luas_ha,out:At.luar_ha};
 F.sto={real:sto.n,w1:sto.code1,w0:sto.code0,und:sto.tanpa_tanggal.n,last:sto.tanggal_maks,per:sto.per_name};
 ['Stake Out','Lubang Tanam','Planting','OFF Planting'].forEach(c=>{const o=tn[c];F[c]={real:o.unik,w1:o.code1,w0:o.code0,und:o.tanpa_tanggal,last:o.tanggal_maks,baris:o.baris}});
 const ja=jl.atribut,jra=jl.rencana.atribut,da=dr.atribut,dra=dr.rencana.atribut;
 F.jalan=fromAt(ja,{last:jl.tanggal_maks,plan:jra.sum_ha,planDalam:jra.dalam_ha,planLuar:jra.luar_ha,
  perimeter:ja.perimeter_ha,mc:ja.main_collection_ha,pctPlan:ja.persen_main_collection_dari_rencana,
  maint:ja.maintenance_luas_ha,maintDalam:ja.maintenance_dalam_ha,maintLuar:ja.maintenance_luar_ha,
  alasanKolom:ja.alasan_kolom_bukan_Luas,planUnion:jl.rencana.union_ha,planN:jra.n});
 F.drain=fromAt(da,{last:dr.tanggal_maks,plan:dra.sum_ha,planDalam:dra.dalam_ha,planLuar:dra.luar_ha,
  planRaw:dra.sum_mentah_ha,planN:dra.n,planNMentah:dra.n_mentah,planDelta:dra.delta_duplikat_ha,
  planDup:dra.duplikat,planned:da.tipe_berencana_ha,pctPlan:da.persen_tipe_berencana_dari_rencana,
  pctPlanAll:da.persen_semua_dari_rencana,nonPlan:da.tipe_tanpa_rencana,vol:dr.volume_m3,planUnion:dr.rencana.union_ha,planTypes:dra.per_tipe});
 const sl=P.status_lahan,sa=sl&&sl.atribut;
 if(sa){F.statuslahan={real:sa.sum_ha,dalam:sa.dalam_ha,luar:sa.luar_ha,pct:sa.persen_dalam_batas,penyebut:sa.penyebut_ha,
  n:sa.n,residual:sa.selisih_atribut_minus_geom_ha,rawSum:sa.mentah_geom_sum_ha,metode:sa.metode_dalam_luar,kolom:sa.kolom||'Luas',
  perStatus:sa.per_status||{},urutan:sa.urutan||Object.keys(sa.per_status||{}),union:sl.union_ha,sumberLuas:sl.sumber_Luas_ha,
  sumberUnion:sl.sumber_union_ha,catatan:sa.catatan,identitas:sl.identitas||['Nama_SKTH','N_Pemilik']}}
 applyWeek(F);return F}
function weekBounds(){const DR=window.DateRange;return DR?DR.presetRange('minggu_ini'):{from:'',to:''}}
function sumDates(map,from,to){let s=0;if(!map||!from||!to)return 0;for(const[t,v] of Object.entries(map)){if(t>=from&&t<=to)s+=+v||0}return s}
function sumBefore(map,from){let s=0;if(!map||!from)return 0;for(const[t,v] of Object.entries(map)){if(t&&t<from)s+=+v||0}return s}
function applyWeek(F){
 const KT=window.KpiTanggal||{},w=weekBounds();
 const set=(obj,key)=>{if(!obj)return;const m=KT[key]||{};obj.w1=sumDates(m,w.from,w.to);obj.w0=sumBefore(m,w.from)};
 set(F.lc,'lc');set(F.rumpukan,'rumpukan');set(F.jalan,'jalan');set(F.drain,'drain');set(F.sto,'sto');
 ['Stake Out','Lubang Tanam','Planting','OFF Planting'].forEach(c=>set(F[c],c));
 return F}
K.applyWeek=applyWeek;
K.refreshWeek=function(){if(!K.F)return;applyWeek(K.F);renderCards();try{if(A.ready)A.renderTab()}catch(e){}};
// ---- kartu ----
const EYE='<svg viewBox="0 0 24 24" width="15" height="15"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const ZICO='<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function fmtTipe(pt){if(!pt||!Object.keys(pt).length)return'';return Object.entries(pt).map(([k,o])=>`${k} ${ha2(o.sum_ha)} (dalam ${ha2(o.dalam_ha)} / luar ${ha2(o.luar_ha)})`).join('; ')}
function areaCard(f,opt){opt=opt||{};
 const tip=`Total ${ha2(f.real)} ha = Σ ${f.kolom||'atribut'} (${n0(f.n)} poligon), dalam + luar Batas Kebun. Dalam ${ha2(f.dalam)} + Luar ${ha2(f.luar)} = ${ha2(f.real)}. Metode: setiap poligon, nilai atribut dibagi proporsional menurut clip geometri ke Batas Kebun (UTM 48S), dijumlah per poligon (bukan union).`+
  (f.rawSum!=null?` Mentah geometri: Σ area ${ha2(f.rawSum)} ha; selisih Σ atribut − Σ geometri = ${(+f.residual||0).toLocaleString('id-ID',{minimumFractionDigits:4,maximumFractionDigits:4})} ha (pembulatan koordinat).`:'')+
  (opt.tipeTxt?` Per tipe (Σ atribut): ${opt.tipeTxt}.`:'')+
  ` Persen ${nf(f.pct,1)}% = ${ha2(f.dalam)} / ${ha2(f.penyebut)} ha Batas Kebun, bukan dari angka total yang mencakup luar kebun.`+
  (opt.extraTip||'');
 const s3=`Dalam Batas Kebun ${ha2(f.dalam)} ha (${nf(f.pct,1)}% dari ${ha2(f.penyebut)} ha Batas Kebun) · Luar Batas Kebun ${ha2(f.luar)} ha`+(opt.extraS3||'');
 const subs=[{k:'dalam',lab:'Dalam Batas Kebun',v:ha2(f.dalam)+' ha',s:`${nf(f.pct,1)}% dari ${ha2(f.penyebut)} ha Batas Kebun`},
  {k:'luar',lab:'Luar Batas Kebun',v:ha2(f.luar)+' ha',s:'tidak masuk persen target'}].concat(opt.subs||[]);
 return{v:ha2(f.real),u:'ha',pill:`+${ha2(f.w1)} ha`,s3,bar:f.pct,hidePctOnTotal:true,barOnCard:false,s4:opt.s4||tgtLabel(),tip,subs,heroExtra:opt.heroExtra||''};}
function cardData(a,F){const t=tgtLabel(),f=F[a.id];
 switch(a.id){
 case'lc':return areaCard(f,{s4:t,extraTip:' Layer LC tidak memiliki kelas/tipe.',heroExtra:'Tidak ada pembagian kelas pada Land Clearing.'});
 case'rumpukan':{const tip=`Total ${ha2(f.real)} ha = Σ kolom Luas semua kelas (${n0(f.n)} poligon), dalam + luar Batas Kebun. Dalam ${ha2(f.dalam)} + Luar ${ha2(f.luar)} = ${ha2(f.real)}. Metode: setiap poligon, Luas dibagi proporsional menurut clip geometri ke Batas Kebun (UTM 48S), dijumlah per poligon (bukan union — union semua kelas ∩ BK ≈ ${ha2(f.unionDalam)} ha karena tumpang tindih antar-kelas). Mentah geometri: Σ area ${ha2(f.rawSum)} ha; dalam ${ha2(f.rawDalam)}; luar ${ha2(f.rawLuar)}; selisih Σ Luas − Σ geometri = ${f.residual.toLocaleString('id-ID',{minimumFractionDigits:4,maximumFractionDigits:4})} ha (pembulatan koordinat). Per kelas (Σ Luas): Rumpukan ${ha2(f.kelas)} (dalam ${ha2(f.kelasDalam)} / luar ${ha2(f.kelasLuar)}); Maintenance ${ha2(f.maint)} (semua dalam); Timbun ${ha2(f.timbun)} (semua dalam). Persen ${nf(f.pct,1)}% = ${ha2(f.dalam)} / ${ha2(f.penyebut)} ha Batas Kebun, bukan dari angka total yang mencakup luar kebun.`;
  return{v:ha2(f.real),u:'ha',pill:`+${ha2(f.w1)} ha`,
   s3:`Dalam Batas Kebun ${ha2(f.dalam)} ha (${nf(f.pct,1)}% dari ${ha2(f.penyebut)} ha Batas Kebun) · Luar Batas Kebun ${ha2(f.luar)} ha · kelas: Rumpukan ${ha2(f.kelas)} · Maintenance ${ha2(f.maint)} · Timbun ${ha2(f.timbun)}`,
   bar:f.pct,hidePctOnTotal:true,barOnCard:false,s4:t,tip,
   subs:[
    {k:'dalam',lab:'Dalam Batas Kebun',v:ha2(f.dalam)+' ha',s:`${nf(f.pct,1)}% dari ${ha2(f.penyebut)} ha Batas Kebun`},
    {k:'luar',lab:'Luar Batas Kebun',v:ha2(f.luar)+' ha',s:'tidak masuk persen target'}
   ]};}
 case'sto':{const top=Object.entries(f.per).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([k,v])=>`${k} ${n0(v)}`).join(' · ');return{v:n0(f.real),u:'titik',pill:`+${n0(f.w1)}`,s3:top,s4:'Stake Out oleh surveyor · tanpa target (jumlah titik saja)'}}
 case'planting':{const o=F['Planting'],of=F['OFF Planting'],lb=F['Lubang Tanam'],so=F['Stake Out'],m=K.P.tanam.mentah||{};
  const planU=K.P.tanam.rencana_referensi_unik,planM=K.P.tanam.rencana_referensi_mentah||m.rencana;
  const tip=`Angka besar = Planting (tahap tertinggi), titik unik setelah dedup 3 m. Mentah sumber: Planting ${n0(m.Planting)} baris → ${n0(o.real)} unik; Lubang Tanam ${n0(m['Lubang Tanam']||lb.baris)} baris → ${n0(lb.real)} unik; Stake Out Titik Tanam ${n0(m['Stake Out']||so.baris)} baris → ${n0(so.real)} unik; Plan Titik Tanam ${n0(planM)} baris → ${n0(planU)} unik (referensi, bukan target; tidak ada % vs Plan). OFF Planting ${n0(m['OFF Planting'])} baris → ${n0(of.real)} unik (tidak dinomori, keputusan Pak Dwi).`;
  return{v:n0(o.real),u:'titik unik',pill:`+${n0(o.w1)}`,s3:`OFF Planting: ${n0(of.real)} titik unik (minggu ini ${n0(of.w1)}) · tidak dinomori`,
   s4:'Kelompok titik tanam (4 kelas) · Plan = referensi, bukan target · tidak ada capaian vs Plan',tip,bar:null,
   subs:[
    {k:'planting',lab:'Planting',v:n0(o.real),s:`titik unik · mentah ${n0(m.Planting)} baris`},
    {k:'lubang',lab:'Lubang Tanam',v:n0(lb.real),s:`titik unik · mentah ${n0(m['Lubang Tanam']||lb.baris)} baris`},
    {k:'stakeout',lab:'Stake Out Titik Tanam',v:n0(so.real),s:`titik unik · mentah ${n0(m['Stake Out']||so.baris)} baris`},
    {k:'plan',lab:'Plan Titik Tanam',v:n0(planU),s:`referensi, bukan target · mentah ${n0(planM)} baris`}
   ]};}
 case'statuslahan':{const f=F.statuslahan,order=f.urutan||Object.keys(f.perStatus||{});
  const tip=`Total ${ha2(f.real)} ha = Σ kolom Luas (${n0(f.n)} poligon Status Lahan). Dalam ${ha2(f.dalam)} + Luar ${ha2(f.luar)} = ${ha2(f.real)}. Metode: setiap poligon, Luas dibagi proporsional menurut clip geometri ke Batas Kebun (UTM 48S), dijumlah per poligon (bukan union). Persen ${nf(f.pct,1)}% = ${ha2(f.dalam)} / ${ha2(f.penyebut)} ha Batas Kebun. ${f.sumberLuas!=null?`Σ Luas sumber GDB ${ha2(f.sumberLuas)} ha. `:''}${f.union!=null?`${ha2(f.union)} ha = union geometri Status Lahan (kebun_dnp), overlap dihitung sekali — bukan luas Batas Kebun (${ha2(f.penyebut)} ha).`:''} Identitas: Nama_SKTH dan N_Pemilik (field No_Rekap tidak ada di data). Bukan kegiatan berprogres: tanpa simbologi tanggal, tanpa pill minggu ini, tidak dijumlah dengan LC/Rumpukan.`+
   order.map(k=>{const o=f.perStatus[k];return o?` ${k}: ${ha2(o.sum_ha)} ha (${n0(o.n)} poligon; dalam ${ha2(o.dalam_ha)} / luar ${ha2(o.luar_ha)}).`:'';}).join('');
  const subs=[{k:'dalam',lab:'Dalam Batas Kebun',v:ha2(f.dalam)+' ha',s:`${nf(f.pct,1)}% dari ${ha2(f.penyebut)} ha Batas Kebun`},
   {k:'luar',lab:'Luar Batas Kebun',v:ha2(f.luar)+' ha',s:'tidak masuk persen target'}].concat(order.map(k=>{const o=f.perStatus[k]||{};return{k,lab:k,v:ha2(o.sum_ha)+' ha',s:`dalam ${ha2(o.dalam_ha||0)} / luar ${ha2(o.luar_ha||0)} · ${n0(o.n||0)} poligon`}}));
  return{v:ha2(f.real),u:'ha',noPill:true,hidePctOnTotal:true,barOnCard:false,bar:f.pct,
   s3:`Dalam Batas Kebun ${ha2(f.dalam)} ha (${nf(f.pct,1)}% dari ${ha2(f.penyebut)} ha Batas Kebun) · Luar Batas Kebun ${ha2(f.luar)} ha`,
   s4:'Bukan kegiatan berprogres · tidak dijumlah dengan LC/Rumpukan · identitas Nama_SKTH / N_Pemilik (tanpa No_Rekap)',
   tip,subs,heroExtra:`${ha2(f.real)} ha (Σ Luas) vs ${f.union!=null?ha2(f.union):'–'} ha (union / kebun_dnp).`};}
 case'jalan':{const tipe=fmtTipe(f.perTipe);
  return areaCard(f,{s4:`Rencana ${ha2(f.plan)} ha (Σ Shape_Area, ${n0(f.planN)} poligon) · Maintenance ${ha2(f.maint)} ha (dalam ${ha2(f.maintDalam)} / luar ${ha2(f.maintLuar)}; layer terpisah, tidak masuk ${ha2(f.real)})`,
   tipeTxt:tipe,extraTip:' '+ (f.alasanKolom||'')+` Vs rencana ${ha2(f.plan)} ha (hanya Main+Collection): Main+Collection realisasi ${ha2(f.mc)} ha = ${nf(f.pctPlan,1)}% dari ${ha2(f.plan)} ha. Perimeter Road ${ha2(f.perimeter)} ha tidak punya pasangan rencana.`,
   extraS3:` · vs rencana ${ha2(f.plan)} ha: Main+Collection ${ha2(f.mc)} ha = ${nf(f.pctPlan,1)}% dari ${ha2(f.plan)} ha · Perimeter ${ha2(f.perimeter)} ha tanpa pasangan rencana`,
   heroExtra:`Per tipe (Σ Shape_Area): ${tipe}. Rencana ${ha2(f.plan)} ha (penyebut pembanding Main+Collection).`,
   subs:[{k:'rencana',lab:'Rencana Jalan (Σ Shape_Area)',v:ha2(f.plan)+' ha',s:`penyebut pembanding Main+Collection · ${n0(f.planN)} poligon`}]});}
 case'drain':{const tipe=fmtTipe(f.perTipe);
  const dup=(f.planDup&&f.planDup[0])||{objectid:[2,336],ha_masing:0.81560301};
  const dupNote=`Dua poligon Rencana Perimeter Drain identik (OBJECTID ${dup.objectid.join(' & ')}) dihitung sekali (${ha2(dup.ha_masing)} ha), bukan dua kali. Mentah ${ha2(f.planRaw)} ha → resmi ${ha2(f.plan)} ha (${n0(f.planN)} dari ${n0(f.planNMentah)} poligon).`;
  return areaCard(f,{s4:`Rencana ${ha2(f.plan)} ha (Σ Shape_Area, ${dupNote}) · volume galian ${n0(f.vol)} m³`,
   tipeTxt:tipe,extraTip:' '+dupNote+` Vs rencana: semua tipe ${ha2(f.real)} / ${ha2(f.plan)} = ${nf(f.pctPlanAll,1)}%; tipe berencana (tanpa ${esc((f.nonPlan||[]).join(', ')||'tipe tanpa rencana')}) ${ha2(f.planned)} / ${ha2(f.plan)} = ${nf(f.pctPlan,1)}%.`,
   extraS3:` · vs rencana ${ha2(f.plan)} ha (dedup): semua tipe ${nf(f.pctPlanAll,1)}% · tipe berencana ${ha2(f.planned)} ha = ${nf(f.pctPlan,1)}%`,
   heroExtra:`Per tipe (Σ Shape_Area): ${tipe}. ${dupNote}`,
   subs:[{k:'rencana',lab:'Rencana Drain (Σ Shape_Area, dedup)',v:ha2(f.plan)+' ha',s:`Rencana Perimeter Drain berisi 2 poligon identik (OBJECTID 2 & 336); dihitung sekali; mentah ${ha2(f.planRaw)} ha`}]});}}}
const SHORT={lc:'LC',rumpukan:'Rumpukan',sto:'STO',planting:'Planting',jalan:'Jalan',drain:'Drain',statuslahan:'Status Lahan'};
function pctTxt(d){return d.bar!=null?nf(d.bar,1)+'%':''}
function renderCards(){const F=K.F,host=$('actList')||$('kpis');if(!host)return;const wrap=$('actDetailWrap');if(wrap&&host.contains(wrap))(host.parentNode||document.body).insertBefore(wrap,host.nextSibling);host.innerHTML=ACTS.map(a=>{const d=cardData(a,F);K.cards=K.cards||{};K.cards[a.id]=d;
 const pct=d.bar!=null?nf(d.bar,1)+'%':'';
 const pctTip=d.bar!=null?`${pct} = dalam Batas Kebun / ${ha2((K.F.lc&&K.F.lc.penyebut)||288.6584)} ha Batas Kebun`:'Tanpa persen (jumlah titik, tidak dibandingkan dengan Batas Kebun)';
 return `<article class="act act-row${K.sel===a.id?' sel':''}" data-act="${a.id}" tabindex="0" role="button" aria-expanded="${K.sel===a.id}" aria-label="${esc(a.name)}: ${esc(d.v+' '+d.u)}${pct?', '+pct+' Batas Kebun':''}. Klik untuk detail" style="--ac:${a.color}">
 <div class="act-h"><i class="act-dot"></i><b title="${esc(a.name)}">${esc(a.name)}</b><span class="act-v"><span class="v">${d.v}</span><small>${d.u}</small></span><span class="pct${pct?'':' na'}" title="${esc(pctTip)}">${pct||'–'}</span><button type="button" class="act-eye" data-eye="${a.id}" aria-pressed="false" title="Tampilkan/sembunyikan layer ${esc(a.name)} di peta" aria-label="Layer peta ${esc(a.name)}">${EYE}</button><i class="act-chev" aria-hidden="true"></i></div>
 </article>`}).join('');
 renderStrip();placeDetail();syncEyes()}
function renderStrip(){const host=$('strip');if(!host||!K.F)return;
 host.innerHTML=ACTS.map(a=>{const d=K.cards[a.id],pct=pctTxt(d),tip=esc((d.tip||d.s3||'')+' · '+(d.s4||''));
  return `<button type="button" class="strip-item${K.sel===a.id?' sel':''}" data-act="${a.id}" style="--ac:${a.color}" title="${tip}">
   <span class="meta"><span class="nm">${esc(SHORT[a.id]||a.name)}</span><span class="val">${d.v}<small>${d.u}</small></span></span>
   ${pct?`<span class="pct">${pct}</span>`:'<span class="pct" style="color:var(--mut);font-weight:600">—</span>'}
   <span class="info" title="${tip}" aria-label="Catatan ${esc(a.name)}">i</span>
  </button>`}).join('')}
function barsMini(items,unit){if(!items||!items.length)return'<div class="empty">Tidak ada data</div>';
 const mx=Math.max(...items.map(x=>x.v),0);
 return items.map(x=>`<div class="bi"><div class="row"><span>${esc(x.l)}</span><b>${esc(x.t)}${x.s?`<em>${esc(x.s)}</em>`:''}</b></div><div class="bar"><div style="width:${mx?Math.min(100,x.v/mx*100):0}%"></div></div></div>`).join('')}
function topBlok(field,pctField,unit){
 if(!K.P||!K.P.blok)return'';
 const rows=K.P.blok.map((b,i)=>{const t=K.P.tanam&&K.P.tanam.per_blok_idx?K.P.tanam.per_blok_idx[i]||{}:{};
  const rec=Object.assign({},b,{so:t['Stake Out']||0,lt:t['Lubang Tanam']||0,pl:t['Planting']||0,off:t['OFF Planting']||0,ref:t.ref||0,
   lc_pct:b.bk_blok>0.0005?b.lc_batas/b.bk_blok*100:null,rp_pct:b.bk_blok>0.0005?b.rumpukan_batas/b.bk_blok*100:null});
  return rec}).filter(r=>(+r[field]||0)>0).sort((a,b)=>b[field]-a[field]).slice(0,12);
 const isHa=unit==='ha';
 return barsMini(rows.map(r=>{const pct=pctField?r[pctField]:null;
  return{l:r.label||('Blok '+r.no),v:r[field],t:isHa?ha2(r[field])+' ha':n0(r[field]),s:pctField?(pct==null?'—':nf(pct,1)+'%'):''}}),unit)}
function lyBox(a){const host=$('actLy');if(!host)return;
 if(!(a.cat||['planting','jalan','drain'].includes(a.id))){host.innerHTML='';return}
 const chk=(id,lab,on)=>`<label><input type="checkbox" data-ly="${esc(id)}" ${on?'checked':''}> ${esc(lab)}</label>`;
 if(!window.Atlas){host.innerHTML='';return}
 if(a.group==='tanam'||a.id==='planting'||a.cat){
  const cats=[['Planting','Planting'],['Lubang Tanam','Lubang Tanam'],['Stake Out','Stake Out Titik Tanam'],['Plan Titik Tanam','Plan Titik Tanam (referensi)'],['OFF Planting','OFF Planting (tidak dinomori)']];
  const onLay=Atlas.isShown('titik_tanam_realisasi');
  host.innerHTML=`<div class="ly-hint">Layer peta: Realisasi Titik Tanam (termasuk Plan sebagai referensi, bukan target)</div>`+
   chk('titik_tanam_realisasi','Tampilkan layer',onLay)+
   cats.map(([cat,lab])=>`<label><input type="checkbox" data-cat="${esc(cat)}" ${!K.excl.has(cat)?'checked':''}> ${esc(lab)}</label>`).join('');
  host.querySelectorAll('[data-ly]').forEach(i=>i.onchange=()=>{markMan(['titik_tanam_realisasi'],i.checked);Atlas.setVisible('titik_tanam_realisasi',i.checked)});
  host.querySelectorAll('[data-cat]').forEach(i=>i.onchange=()=>{if(i.checked)K.excl.delete(i.dataset.cat);else K.excl.add(i.dataset.cat);if(Atlas.isShown('titik_tanam_realisasi')){const a=ACT[K.sel];Atlas.setPointFilter('titik_tanam_realisasi',(a&&isTanamAct(a))?pointPred(a):tanamFlt)}syncEyes()});
  return}
 const LYS={lc:[['land_clearing','Land Clearing']],rumpukan:[['rumpukan','Rumpukan']],sto:[['sto','STO – Stake Out Surveyor']],
  statuslahan:[['status_lahan_dnp','Status Lahan']],
  jalan:[['jalan_realisasi','Jalan realisasi'],['jalan_rencana','Jalan rencana (Plan Road)'],['jalan_maintenance','Maintenance Road']],
  drain:[['drain_realisasi','Drain realisasi'],['drain_rencana','Rencana Drain']]}[a.id]||a.layers.map(id=>[id,id]);
 host.innerHTML=`<div class="ly-hint">Toggle layer di peta untuk kegiatan ini</div>`+LYS.map(([id,lab])=>chk(id,lab,Atlas.st[id]?Atlas.isShown(id):false)).join('');
 host.querySelectorAll('[data-ly]').forEach(i=>i.onchange=()=>{markMan([i.dataset.ly],i.checked);Atlas.setVisible(i.dataset.ly,i.checked);syncEyes()})}

// ---- Filter (blok, rentang tanggal global, Rumpukan juga alat & operator) ----
K.gflt={};
const TANPA='tanpa data';
function cleanVal(x){if(x==null||x===undefined)return TANPA;const s=String(x).trim();return s===''?TANPA:s}
K.cleanVal=cleanVal;
function fltOf(id){const o=K.gflt[id]||(K.gflt[id]={blok:'',peng:'',op:''});if(o.peng==null)o.peng='';if(o.op==null)o.op='';return o}
function dateR(){const DR=window.DateRange;if(!DR)return{from:'',to:''};const r=DR.getRange();return{from:r.from||'',to:r.to||''}}
function fltActive(f){const r=dateR();return !!(f&&(f.blok||f.peng||f.op||f.item||r.from||r.to))}
function matchDate(p){const r=dateR(),tg0=p.Tanggal||'';if((r.from||r.to)&&!tg0)return false;if(r.from&&tg0<r.from)return false;if(r.to&&tg0>r.to)return false;return true}
function matchFltBase(p,f){if(f.item&&f.itemAct&&DK[f.itemAct]&&DK[f.itemAct].cls(p)!==f.item)return false;if(f.blok&&!blokSet(p).has(String(f.blok)))return false;if(f.peng&&cleanVal(p.Pengerjaan)!==f.peng)return false;if(f.op&&cleanVal(p.Operator)!==f.op)return false;return true}
function blokSet(p){const out=new Set();const add=v=>{if(v==null||v==='')return;String(v).split(/[;,]/).forEach(x=>{x=String(x).trim();if(!x||x==='tanpa_No')return;out.add(x.replace(/^Blok\s*/i,''))})};add(p.Blok_utama);add(p.Blok_semua);add(p.No_Blok);add(p.Blok);add(p.Blok_sjoin);return out}
function matchFlt(p,f){if(!f)f=fltOf((K.sel)||'');if(!fltActive(f))return true;return matchFltBase(p,f)&&matchDate(p)}
function lyrIds(a){return (a.group==='tanam'||a.cat||a.id==='planting')?['titik_tanam_realisasi']:a.layers.slice()}
function isTanamAct(a){return !!(a&&(a.group==='tanam'||a.cat||a.id==='planting'))}
function catOf(p){return CATMAP[p.Name]||p.Name}
function pointPred(a){const f=fltOf(a.id);return p=>{if(isTanamAct(a)&&!tanamFlt(p))return false;/* v10r3: tanggal tidak menyaring titik di peta (STO di luar rentang = kode 0, tetap tampil) */return matchFltBase(p,f)}}
function restoreLayer(id){const s=Atlas.st[id];if(!s||!Atlas.lay[id])return;if(Atlas.lay[id].fmt==='pts'){if(s.pts)Atlas.setPointFilter(id,tanamFlt)}else if(s.data&&s.data.features){const all=s.data.features;if(s.feats&&s.feats.length!==all.length)Atlas.setFeatures(id,all);else if(s.feats&&s.feats!==all)Atlas.setFeatures(id,all)}}
function restoreAllLayers(){const seen=new Set(),SD=window.SymbologiTanggal;ACTS.forEach(a=>lyrIds(a).forEach(id=>{if(!seen.has(id)){seen.add(id);if(SD&&SD.handles(id))SD.clearLayerRange(id);restoreLayer(id)}}))}
function applyMapFlt(a){if(!window.Atlas||!a)return;lyrIds(a).forEach(id=>{const s=Atlas.st[id],L=Atlas.lay[id];if(!s||!L)return;if(L.fmt==='pts'){if(s.pts)Atlas.setPointFilter(id,pointPred(a))}else if(s.data&&s.data.features){const f=fltOf(a.id),SD=window.SymbologiTanggal;
  /* simbologi tanggal: rentang global (DateRange) tidak membuang fitur; di luar rentang / tanpa rentang = arsir */
  const sdOn=!!(SD&&SD.handles(id));if(sdOn)SD.clearLayerRange(id);
  const local=!!(f.blok||f.peng||f.op||f.item);
  if(a.noDate){Atlas.setFeatures(id,local?s.data.features.filter(ft=>matchFltBase(ft.properties,f)):s.data.features);return}
  /* v10r3: rentang tanggal tidak membuang fitur (Plan Road / Rencana Drain tanpa Tanggal tetap tampil); blok/alat/operator/item tetap memotong */
  Atlas.setFeatures(id,local?s.data.features.filter(ft=>matchFltBase(ft.properties,f)):s.data.features)}})}
function layerReady(id){const s=Atlas.st[id];return !!(s&&(s.pts||(s.data&&s.data.features)))}
async function ensureAndApply(a,forceLoad){if(!window.Atlas||!a)return;const ids=lyrIds(a);const need=ids.filter(id=>!layerReady(id));if(need.length&&(forceLoad||fltActive(fltOf(a.id)))){await Promise.all(need.map(id=>((Atlas.ensure||(x=>Atlas.setVisible(x,true)))(id)).catch(()=>null)));need.forEach(id=>{if(Atlas.st[id]&&!Atlas.isShown(id)&&wantOn(id)!==false)Atlas.setVisible(id,true)})}restoreAllLayers();applyMapFlt(a);syncEyes()}
function featProps(id){const s=Atlas.st[id];if(!s)return null;if(s.pts){const o=[];for(let i=0;i<s.pts.n;i++)o.push(Atlas.rowProps(s.pts,i));return o}if(s.data&&s.data.features)return s.data.features.map(f=>f.properties);return null}
function filteredProps(a){const f=fltOf(a.id);let all=[];let ready=true;lyrIds(a).forEach(id=>{const arr=featProps(id);if(!arr){ready=false;return}arr.forEach(p=>all.push(p))});if(!ready&&!all.length)return null;if(isTanamAct(a)&&a.cat)all=all.filter(p=>catOf(p)===a.cat);return all.filter(p=>a.noDate?matchFltBase(p,f):matchFlt(p,f))}
function uniqClean(id,field){const arr=featProps(id);if(!arr)return[];const s=new Set(arr.map(p=>cleanVal(p[field])));
 return[...s].sort((a,b)=>a===TANPA?1:b===TANPA?-1:a.localeCompare(b,'id'))}
function optList(vals,sel,allLab){return `<option value="">${esc(allLab)}</option>`+vals.map(x=>`<option value="${esc(x)}"${sel===x?' selected':''}>${esc(x)}</option>`).join('')}
function genFilterUI(a){const f=fltOf(a.id);const seen=new Set();const bloks=[];(K.P.blok||[]).forEach(b=>{if(b.no==null||seen.has(b.no))return;seen.add(b.no);bloks.push(b)});bloks.sort((x,y)=>x.no-y.no);
 const opts=['<option value="">Semua blok</option>'].concat(bloks.map(b=>`<option value="${esc(b.no)}"${String(f.blok)===String(b.no)?' selected':''}>${esc(b.label||('Blok '+b.no))}</option>`));
 const full=a.id==='rumpukan';
 const alat=full?uniqClean('rumpukan','Pengerjaan'):[];
 const ops=full?uniqClean('rumpukan','Operator'):[];
 const title='Filter';
 const extra=full?`
  <label>Pengerjaan (Alat)<select id="gPeng">${optList(alat,f.peng,'Semua alat')}</select></label>
  <label>Operator<select id="gOp">${optList(ops,f.op,'Semua operator')}</select></label>`:'';
 return `<h3>${title} <span class="badge" id="gCount"${fltActive(f)?'':' hidden'}>Terfilter</span></h3>
 <div class="filters gen-filters" data-act="${a.id}">
  <label>Blok<select id="gBlok">${opts.join('')}</select></label>${extra}
  <div class="ly-hint" id="gHint">Rentang tanggal diatur di bilah atas.<span class="d-only"> Reset semua filter: tombol Reset di menu kiri.</span></div>
  <button type="button" id="gReset" class="btn-sec m-only">Reset semua filter</button>
 </div>`}
function fltSummary(a){const f=fltOf(a.id);if(!fltActive(f))return'';const rows=filteredProps(a);if(!rows){return `<div class="flt-sum">Filter siap. <button type="button" id="gLoad">Muat layer &amp; terapkan di peta</button></div>`}
 const n=rows.length;const unit=a.unit==='ha'?'fitur':'titik';let extra='';
 if(a.unit==='ha'){let m2=0,ha=0,useHa=false;rows.forEach(p=>{const L=p.Luas,S=p.Shape_Area;if(typeof L==='number'){if(L>80)m2+=L;else{ha+=L;useHa=true}}else if(typeof S==='number')m2+=S});if(useHa||m2)extra=` · luas ± ${ha2(useHa?ha:m2/1e4)} ha`}
 const per={};rows.forEach(p=>{const B=blokSet(p);if(!B.size){(per['(tanpa blok)']=(per['(tanpa blok)']||0)+1);return}B.forEach(b=>{if(!f.blok||String(b)===String(f.blok))per['Blok '+b]=(per['Blok '+b]||0)+1})});
 const top=Object.entries(per).sort((x,y)=>y[1]-x[1]).slice(0,8).map(([k,v])=>`${esc(k)} ${n0(v)}`).join(' · ');
 return `<div class="flt-sum">Hasil filter: <b>${n0(n)}</b> ${unit}${extra}.${top?`<br>${top}`:''}</div>`}
function bindGen(a){const read=()=>{const f=fltOf(a.id);f.blok=$('gBlok')?$('gBlok').value:'';f.peng=$('gPeng')?$('gPeng').value:'';f.op=$('gOp')?$('gOp').value:''};
 const run=()=>{read();ensureAndApply(a,true).then(()=>{genStats(a);if(K.dk===a.id&&A.ready)A.renderTab()})};
 ['gBlok','gPeng','gOp'].forEach(id=>{const e=$(id);if(e)e.onchange=run});
 const rs=$('gReset');if(rs)rs.onclick=()=>{if(window.resetAllFilters){window.resetAllFilters();return}const f=fltOf(a.id);f.blok=f.peng=f.op='';if(window.DateRange)DateRange.clearRange();if(isTanamAct(a))K.excl.clear();restoreAllLayers();applyMapFlt(a);syncEyes();lyBox(a);genStats(a);if(window.UiState)UiState.saveNow()};
 const ld=$('gLoad');if(ld)ld.onclick=()=>ensureAndApply(a,true).then(()=>genStats(a))}
function recapBy(rows,field){const tot=rows.reduce((s,p)=>s+(+p.Luas||0),0),g={};
 rows.forEach(p=>{const k=cleanVal(p[field]);if(!g[k])g[k]={k,ha:0,n:0};g[k].ha+=(+p.Luas||0);g[k].n++});
 return{tot,rows:Object.values(g).sort((a,b)=>b.ha-a.ha||a.k.localeCompare(b.k,'id')).map(r=>Object.assign(r,{share:tot?r.ha/tot*100:0}))}}
function recapBars(rc,id){const mx=Math.max(0,...rc.rows.map(r=>r.ha));
 const body=rc.rows.map(r=>`<div class="bi" data-k="${esc(r.k)}"><div class="row"><span>${esc(r.k)}</span><b>${ha2(r.ha)} ha<em>${n0(r.n)} poligon · ${nf(r.share,1)}%</em></b></div><div class="bar"><div style="width:${mx?r.ha/mx*100:0}%"></div></div></div>`).join('')||'<div class="empty">Tidak ada data</div>';
 const sumG=rc.rows.reduce((s,r)=>s+r.ha,0);
 const ok=Math.abs(sumG-rc.tot)<1e-6;
 return `<div id="${id}">${body}</div><div class="ly-hint" id="${id}Sum">Jumlah kelompok: <b>${ha2(sumG)} ha</b> (${n0(rc.rows.reduce((s,r)=>s+r.n,0))} poligon)${ok?' = total':' ≠ total — periksa data'}.</div>`}
function rumpFilteredBlok(rows){
 const by={};rows.forEach(p=>{const no=p.Blok_utama;const k=(no==null||no==='')?'(tanpa blok)':String(no);if(!by[k])by[k]={no:k,ha:0,n:0};by[k].ha+=(+p.Luas||0);by[k].n++});
 const bk={};(K.P.blok||[]).forEach(b=>{if(b.no!=null)bk[String(b.no)]=b});
 return Object.values(by).sort((a,b)=>b.ha-a.ha).slice(0,12).map(r=>{
  const b=bk[r.no];const hasBk=b&&b.bk_blok>0.0005;const lab=b&&b.label?b.label:(r.no==='(tanpa blok)'?r.no:('Blok '+r.no));
  return{l:lab,v:r.ha,t:ha2(r.ha)+' ha',s:hasBk?n0(r.n)+' poligon':(r.no==='(tanpa blok)'?n0(r.n)+' poligon':'— · '+n0(r.n)+' poligon')}})
}
K.applyGenFlt=ensureAndApply;K.fltOf=fltOf;K.matchFlt=matchFlt;K.matchFltBase=matchFltBase;K.dateR=dateR;K.lyrIds=lyrIds;K.ACT=ACT;K.isTanamAct=isTanamAct;K.ACTS=ACTS;

function genStats(a){const host=$('genTools');if(!host)return;if(!K.P){host.innerHTML='';return}
 const F=K.F,P=K.P;let html='';
 if(a.id==='rumpukan'){const f0=fltOf(a.id),rg=rngOn(a),rowsP=filteredProps(a)||[];const rows=rg?(featProps('rumpukan')||[]).filter(p=>matchFltBase(p,f0)&&cumOK(p.Tanggal||'')):rowsP;const on=fltActive(f0);const byName={},byP={};rows.forEach(p=>{const k=p.Name||'(tanpa kelas)';if(!byName[k])byName[k]={ha:0,n:0};byName[k].ha+=(+p.Luas||0);byName[k].n++});if(rg)rowsP.forEach(p=>{const k=p.Name||'(tanpa kelas)';byP[k]=(byP[k]||0)+(+p.Luas||0)});
  const komp=['Rumpukan','Maintenance Rumpukan','Timbun Rumpukan'].filter(k=>byName[k]).map(k=>({l:k,v:byName[k].ha,t:ha2(byName[k].ha)+' ha',s:n0(byName[k].n)+' poligon'+(rg?` · +${ha2(byP[k]||0)} ha periode`:'')}));
  html=`<h3>Per kelas <small>(${rg?'kumulatif s.d. '+endL():on?'hasil filter':'semua poligon'})</small></h3>`+(komp.length?barsMini(komp):'<div class="empty">Tidak ada data</div>');}
 else if(a.id==='sto'){html=`<h3>Per jenis STO</h3>`+barsMini(Object.entries(F.sto.per||{}).sort((x,y)=>y[1]-x[1]).map(([k,v])=>({l:k,v,t:n0(v)+' titik'})))}
 else if(a.id==='planting'){const planU=P.tanam.rencana_referensi_unik;
  html=`<h3>Per tahap</h3>`+barsMini([['Planting','Planting'],['Lubang Tanam','Lubang Tanam'],['Stake Out','Stake Out Titik Tanam'],['OFF Planting','OFF Planting']].map(([c,l])=>({l,v:F[c].real,t:n0(F[c].real)+' titik'})).concat([{l:'Plan Titik Tanam (acuan)',v:planU,t:n0(planU)+' titik',s:'bukan target'}]))}
 else if(a.id==='statuslahan'){const f=F.statuslahan,order=f.urutan||Object.keys(f.perStatus||{});html=`<h3>Per status</h3>`+barsMini(order.map(k=>{const o=f.perStatus[k]||{};return{l:k,v:o.sum_ha||0,t:ha2(o.sum_ha||0)+' ha',s:n0(o.n||0)+' poligon'}}))}
 else if(a.id==='jalan'||a.id==='drain'){let PT=P[a.id].per_tipe||[];if(a.id==='drain'){const m={};PT.forEach(x=>{const k=drainKey(x.tipe);if(k)m[k]=Object.assign({},x,{tipe:k})});PT=DRAIN10.filter(k=>m[k]).map(k=>m[k])}
  const pt=PT.map(x=>({l:x.tipe,v:x.real_ha||0,t:ha2(x.real_ha||0)+' ha'}));html=`<h3>Per tipe</h3>`+(pt.length?barsMini(pt):'<div class="empty">Tidak ada rincian tipe</div>')}
 if(a.id!=='lc'&&a.id!=='statuslahan'){html=genFilterUI(a)+fltSummary(a)+html}
 host.innerHTML=html;if(a.id!=='lc')bindGen(a)}
function renderDetail(){const wrap=$('actDetailWrap');if(!wrap)return;
 if(!K.sel||!K.F){wrap.hidden=true;return}
 const a=ACT[K.sel],d=K.cards[K.sel];if(!a||!d){wrap.hidden=true;return}
 wrap.hidden=false;wrap.className='sec sec-detail act-'+a.id;
 const title=$('actDetailTitle');if(title)title.textContent=a.name;
 const dz=$('actZoom');if(dz){dz.dataset.zoom=a.id;dz.setAttribute('aria-label','Zoom ke layer '+a.name)}
 const hero=$('actHero');const pct=pctTxt(d);
 if(hero){const showPct=(!d.hidePctOnTotal)&&pct;
  const pairs=d.subs?`<div class="info-pairs" title="${esc(d.tip||'')}">${d.subs.map(x=>`<div class="ip" data-rp="${esc(x.k||'')}"><b>${esc(x.v)}</b><span>${esc(x.lab)}</span>${x.s?`<span class="sp">${esc(x.s)}</span>`:''}</div>`).join('')}</div>`:'';
  const extra=d.heroExtra?`<p class="hero-s2 rp-kelas">${esc(d.heroExtra)}</p>`:(a.id==='rumpukan'?`<p class="hero-s2 rp-kelas">Per kelas (Σ Luas): Rumpukan ${ha2(K.F.rumpukan.kelas)} ha (dalam ${ha2(K.F.rumpukan.kelasDalam)} / luar ${ha2(K.F.rumpukan.kelasLuar)}) · Maintenance ${ha2(K.F.rumpukan.maint)} ha · Timbun ${ha2(K.F.rumpukan.timbun)} ha</p>`:'');
  const heroPill=(!d.noPill&&d.pill)?`<span class="pill" title="Minggu ini = Senin–Minggu minggu berjalan (zona Asia/Jakarta)">${d.pill} minggu ini</span>`:'';
  hero.innerHTML=`<div class="hero-v"><span class="v">${d.v}</span><small>${d.u}</small>${showPct?`<span class="pct" style="font-weight:800;color:var(--g8)">${pct}</span>`:''}${heroPill}</div>
  ${d.bar!=null&&d.barOnCard!==false?`<div class="kpi-prog"><div style="width:${Math.min(d.bar,100)}%"></div></div>`:''}
  ${d.s4?`<p class="hero-s2">${esc(d.s4)}</p>`:''}
  ${pairs}${extra}
  <button type="button" class="open-dock" id="actOpenDock">Lihat grafik &amp; tabel</button>`;}
 const od=$('actOpenDock');if(od)od.onclick=()=>{setDk(K.sel,true);if(window.Layout){Layout.setFullMap(false);Layout.setDockOpen(true)}else document.body.classList.add('dock-open');A.showTab('tren')};
 lyBox(a);genStats(a)}
function placeDetail(){const wrap=$('actDetailWrap');if(!wrap)return;
 const hint=$('actHint');if(hint)hint.hidden=!!K.sel;
 if(!K.sel){wrap.hidden=true;return}
 const card=document.querySelector('#actList .act[data-act="'+K.sel+'"]');
 if(card){const nx=card.nextElementSibling;(nx&&nx.classList.contains('act-items')?nx:card).after(wrap)}
 renderDetail();
 try{card&&card.scrollIntoView({block:'start',behavior:'smooth'})}catch(e){}}
function openAct(id,toggle){
 if(toggle&&K.sel===id){closeAct();return}
 if(K.item&&K.item.act!==id)clearItem(true);
 K.sel=id;K.csel=csTab(id);setDk(id,true);syncLayers();selCards();placeDetail();
 const a=ACT[id],force=a&&a.id==='rumpukan';
 ensureAndApply(a,!!force).then(()=>{if(K.sel===id&&a&&a.id!=='lc'){lyBox(a);genStats(a);syncEyes()}})}
function closeAct(){clearItem(true);K.sel=null;selCards();placeDetail();restoreAllLayers();syncLayers()}
K.openAct=openAct;K.closeAct=closeAct;
// ---- toggle layer peta per kegiatan ----
// ---- v10: sinkron kegiatan terpilih ↔ layer progres di peta & legenda (permintaan Dwi 9 Des 2026 14:35 WIB) ----
// Layer progres = semua layer grup "01 PROGRESS". Yang tampil: layer milik kegiatan aktif + yang dinyalakan manual.
// Layer konteks (Batas, Blok, Stage, DAS, Banjir, Sungai, Benchmark, dll.) tidak diubah oleh sinkron.
// Pilihan manual (centang legenda/daftar layer, tombol mata, kotak layer di panel) berlaku selama sesi; tidak disimpan ke localStorage.
const PROG=['titik_tanam_realisasi','sto','jalan_maintenance','jalan_realisasi','jalan_rencana','drain_realisasi','drain_rencana','rumpukan','land_clearing','status_lahan_dnp'];
K.PROG=PROG;K.man={};
// v10r2: K.sel = kegiatan terpilih (topbar / daftar / tombol mata / dock). Tanpa pilihan = mode "Semua kegiatan" → semua layer 01 PROGRESS.
// (v10 jatuh ke K.dk yang default 'lc' → "Semua kegiatan" hanya menampilkan LC / kegiatan dock terakhir.)
// K.man = centang manual (legenda / kotak layer / cari kode) → menang, bertahan selama sesi, dihapus Reset.
// K.hide = layer yang disembunyikan lewat tombol mata dalam mode saat ini; otomatis dikosongkan saat mode/kegiatan berganti.
K.hide={};let lastMode=null;
const activeAct=()=>(K.sel&&ACT[K.sel])?K.sel:null;
const modeLayers=()=>{const a=K.sel&&ACT[K.sel];if(a&&K.item&&K.item.act===a.id)return K.item.kind==='lyr'?[K.item.layer]:[DK[a.id].lyr];return a?a.layers:PROG};
// v10r4: paket layer konteks Status Lahan
const SL_PACK=['status_lahan_dnp','batas_desa','pkkpr_terbaru'];K.SL_PACK=SL_PACK;
const slPackOn=()=>K.sel==='statuslahan';
function wantRef(id){if(id in K.man)return K.man[id];if(K.hide[id])return false;return slPackOn()}
function wantOn(id){if(SL_PACK.includes(id)){if(id in K.man)return K.man[id];if(K.hide[id])return false;return slPackOn()}if(!PROG.includes(id))return null;if(id in K.man)return K.man[id];if(K.hide[id])return false;return modeLayers().includes(id)}
function syncLayers(){if(!window.Atlas||!Atlas.st)return;const m=(K.sel||'')+'|'+(K.item&&K.item.act===K.sel?K.item.key:'');if(m!==lastMode){K.hide={};lastMode=m}PROG.forEach(id=>{const s=Atlas.st[id];if(!s)return;const on=wantOn(id);if(!!s.own!==on)Atlas.setVisible(id,on)});
 SL_PACK.forEach(id=>{if(PROG.includes(id))return;const s=Atlas.st[id];if(!s)return;const on=wantRef(id);if(!!s.own!==on)Atlas.setVisible(id,on)});if(typeof syncEyes==='function')syncEyes();if(typeof renderItems==='function'&&K.F)renderItems()}
function markMan(ids,on){(ids||[]).forEach(id=>{if(PROG.includes(id)||SL_PACK.includes(id))K.man[id]=!!on})}
K.syncLayers=syncLayers;K.activeAct=activeAct;K.markMan=markMan;K.wantOn=wantOn;
document.addEventListener('atlas:user',e=>{const d=e.detail||{};markMan(d.ids,d.on)});
// "Tampilkan semua" / "Matikan semua" = aksi sekali jalan; tidak membekukan sinkron (v10 menandai semua layer manual → LC tidak pernah mati lagi)
document.addEventListener('atlas:userAll',()=>{K.man={};K.hide={};syncEyes()});
// ================= v10r2: item pekerjaan per kegiatan (permintaan Dwi 10/12/2026 09:01 WIB) =================
// Item = nilai kolom kelas data asli (Rumpukan/Jalan/Drain/STO: Name; Status Lahan: Status_Lah; Titik Tanam: tahap Name).
// Kolom Code tidak dipakai. Kelas berbeda tidak digabung. LC tidak punya kolom jenis pekerjaan → satu item.
// Jalan & Drain juga punya item tingkat layer: Plan Road / Maintenance Road / Rencana Drain.
K.item=null;K.itOpen=new Set();
const ITEM_LYR={jalan:[['jalan_rencana','Plan Road (rencana, info)'],['jalan_maintenance','Maintenance Road']],drain:[['drain_rencana','Rencana Drain (info)']]};
const ITEM_PAL=['#d62728','#1f77b4','#2ca02c','#ff7f0e','#9467bd','#8c564b','#e377c2','#17becf','#bcbd22','#7f7f7f','#393b79','#ad494a','#637939','#843c39','#5254a3','#e7ba52'];
const IC={};
function lyrVal(id,p){if(id==='jalan_maintenance'&&p.LuasHa!=null)return +p.LuasHa||0;return p.Shape_Area!=null?(+p.Shape_Area||0)/1e4:(+p.Luas||0)}
function lyrIn(ft){const G=A.geo;try{const M=G.toMulti(ft.geometry),ar=G.areaM2(M),I=G.clipX('intersection',M,A.batasM);return ar>0&&I?Math.min(1,G.areaM2(I)/ar):0}catch(e){return 0}}
const itData=id=>{const s=Atlas.st[id];return !!(s&&(s.pts||(s.data&&s.data.features)))};
function itemList(a){if(!a)return null;const d=DK[a.id];if(!d)return[];
 if(IC[a.id])return IC[a.id];
 if(!A.ready||!A.batasM||!itData(d.lyr))return null;
 const s=Atlas.st[d.lyr],g={};
 const add=(k,v,vin)=>{const o=g[k]||(g[k]={key:k,label:k,kind:'cls',layer:d.lyr,v:0,vin:0,n:0});o.v+=v;o.vin+=vin;o.n++};
 if(d.kind==='pts'){const P=s.pts;for(let i=0;i<P.n;i++)add(d.cls(Atlas.rowProps(P,i)),1,0)}
 else s.data.features.forEach((ft,i)=>{const p=ft.properties,v=d.val(p);add(d.cls(p),v,v*gInfo(a,{i,ft}).frac)});
 const out=Object.values(g).sort((x,y)=>y.v-x.v||x.key.localeCompare(y.key,'id'));
 if(a.id==='planting'){out.forEach(o=>{o.label=PLLAB[o.key]||o.key;if(o.key==='Plan Titik Tanam'){o.ref=true;o.label='Plan Titik Tanam (acuan, bukan target)'}});out.sort((x,y)=>(x.ref?1:0)-(y.ref?1:0)||y.v-x.v)}
 let done=true;
 (ITEM_LYR[a.id]||[]).forEach(([id,lab])=>{const o={key:'@'+id,label:lab,kind:'lyr',layer:id,v:null,vin:null,n:null,info:/rencana|Plan/i.test(lab)};
  const t=Atlas.st[id];if(t&&t.data&&t.data.features){o.v=0;o.vin=0;o.n=t.data.features.length;t.data.features.forEach(ft=>{const v=lyrVal(id,ft.properties);o.v+=v;o.vin+=v*lyrIn(ft)})}else done=false;
  out.push(o)});
 {const oo=orderItems(a,out);if(oo!==out){out.length=0;oo.forEach(o=>out.push(o))}}
 out.forEach((o,i)=>o.col=itemMapColor(a,o)||ITEM_PAL[i%ITEM_PAL.length]);
 if(done)IC[a.id]=out;return out}
// ---- v10r4: warna item = warna simbologi peta ----
const ITEMLYR={lc:'land_clearing',rumpukan:'rumpukan',drain:'drain_realisasi',jalan:'jalan_realisasi',sto:'sto',planting:'titik_tanam_realisasi',statuslahan:'status_lahan_dnp'};
const normIt=s=>String(s==null?'':s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ').trim();
function clsColor(c){if(!c)return null;const lf=c.leaflet||{},sy=c.sym||{};
 if(sy.t==='c'&&sy.f)return sy.f;
 if(sy.svg){const cols=[...sy.svg.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{6})"/g)].map(x=>x[1]).filter(x=>!/^#(000000|ffffff|333333)$/i.test(x));if(cols.length)return cols[0];
  const any=[...sy.svg.matchAll(/fill="(#[0-9a-fA-F]{6})"/g)].map(x=>x[1]);if(any.length)return any[0]}
 const fill=lf.fillColor;
 if(typeof fill==='string'&&fill[0]==='#')return fill;
 if(typeof fill==='string'&&/url\(/.test(fill)){const id=(/url\(#([^)]+)\)/.exec(fill)||[])[1];const P=window.P17_PATTERNS||'';const i=id?P.indexOf('id="'+id+'"'):-1;
  if(i>=0){const seg=P.slice(i,P.indexOf('</pattern>',i));const cols=[...seg.matchAll(/(?:stroke|fill)="(#[0-9a-fA-F]{6})"/g)].map(x=>x[1]).filter(x=>!/^#(ffffff)$/i.test(x));if(cols.length)return cols[0]}}
 if(typeof lf.color==='string'&&lf.color[0]==='#')return lf.color;
 return null}
function itemMapColor(a,o){const lyr=o.kind==='lyr'?o.layer:(ITEMLYR[a.id]||null);if(!lyr)return null;const nm=(a.id==='planting'&&typeof PLLAB!=='undefined'&&PLLAB[o.key])||o.key;
 const L=(window.ATLAS_CFG&&ATLAS_CFG.layers[lyr]);if(!L)return null;
 const SD=window.SymbologiTanggal;
 if(o.kind!=='lyr'&&SD&&SD.handles&&SD.handles(lyr)){const j=SD.jenisOf(lyr,{Name:nm,Code:'1'});if(j&&j.color)return j.color}
 if(o.kind==='lyr'&&SD&&SD.handles&&SD.handles(lyr)){const j=SD.jenisOf(lyr,{});if(j&&j.color&&!j.noDate)return j.color}   // layer tanpa Tanggal (Maintenance Road) memakai simbologi p17 (arsir abu #333333)
 const cs=L.classes||[];const key=normIt(nm);
 const find=k=>cs.find(c=>normIt(String(c.key))===k);
 const k=stoKode(lyr);
 const c=find(key+'|'+k)||find(key+'|'+(k==='1'?'0':'1'))||find(key)||(o.kind==='lyr'?(cs.find(x=>x.drawn)||cs[0]):null);
 return clsColor(c)}
// STO: tanpa rentang semua titik tampil simbol kode 0 (hitam; Tanggul beige); dengan rentang titik di dalam rentang tampil simbol kode 1 (biru; Tanggul coklat)
function stoKode(lyr){const SD=window.SymbologiTanggal;if(!SD||!SD.getRange)return '0';const r=SD.getRange(lyr)||{};return (r.from||r.to)?'1':'0'}
function itemStoClass(a,o){const lyr=o.kind==='lyr'?o.layer:(ITEMLYR[a.id]||null);if(lyr!=='sto')return null;
 const L=(window.Atlas&&Atlas.lay&&Atlas.lay.sto)||(window.ATLAS_CFG&&ATLAS_CFG.layers.sto);if(!L||!L.classes)return null;
 const key=normIt(o.key),k=stoKode('sto'),find=q=>L.classes.find(c=>normIt(String(c.key))===q);
 return find(key+'|'+k)||find(key+'|'+(k==='1'?'0':'1'))||null}
/** HTML swatch item: STO = SVG simbol peta (bentuk + warna); lainnya = kotak warna peta. */
function itemSw(a,o,cls){const c=itemStoClass(a,o);
 if(c&&window.Atlas&&Atlas.ptSw&&c.sym){return `<i class="${cls} it-sym" data-sym="${esc(String(c.key))}">${'<svg class="atl-sw" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">'+Atlas.ptSw(c.sym,16,16)+'</svg>'}</i>`}
 return `<i class="${cls}" style="background:${o.col}"></i>`}
K.itemSw=itemSw;K.itemStoClass=itemStoClass;
// v10r4 (Pak Dwi 15:29 WIB): "untuk drain yang ditampilin hanya di bagian tabel ya" -> daftar item Drain = 10 tipe tabel acuan, urutan tetap; Rencana Drain tetap acuan target di Laporan progres.
const DRAIN10=['Main Drain','Collection Drain','Field Drain','Perimeter Drain','Gorong Gorong','Cuci Parit','Drain Tanggul','Tanggul','Reaktivasi Sungai','Levelling Drain'];
function drainKey(k){const n=normIt(k);return DRAIN10.find(x=>normIt(x)===n)||null}
function orderItems(a,out){if(a.id!=='drain')return out;
 const m={};out.forEach(o=>{if(o.kind==='lyr')return;const k=drainKey(o.key);if(k)m[k]=Object.assign(o,{key:k,label:k})});
 return DRAIN10.filter(k=>m[k]).map(k=>m[k])}
K.DRAIN10=DRAIN10;
K.itemMapColor=itemMapColor;
function itCol(a,k,j){const L=itemList(a)||[];const o=L.find(x=>x.key===k);return o?o.col:ITEM_PAL[(j||0)%ITEM_PAL.length]}
function itemOn(a,o){if(!Atlas.st[o.layer]||!Atlas.isShown(o.layer))return false;if(o.kind==='lyr')return true;
 const it=K.item;if(it&&it.act===a.id&&it.key!==o.key)return false;if(a.id==='planting'&&K.excl.has(o.key))return false;return true}
function selectItem(act,key){const a=ACT[act];if(!a)return;const o=(itemList(a)||[]).find(x=>x.key===key);if(!o)return;
 if(K.item&&K.item.act===act&&K.item.key===key){clearItem();return}
 if(K.item&&K.item.act!==act)clearItem(true);
 if(K.sel!==act)openAct(act,false);
 K.item={act,key,kind:o.kind,layer:o.layer,label:o.label};const f=fltOf(act);f.item=o.kind==='cls'?key:'';f.itemAct=act;K.itOpen.add(act);
 const go=()=>{syncLayers();ensureAndApply(a,true).then(()=>{syncLayers();genStats(a);renderItems();if(A.ready&&K.dk===act)A.renderTab()})};
 (Atlas.ensure?Atlas.ensure(o.layer):Promise.resolve()).then(go,go)}
function clearItem(quiet){const it=K.item;if(!it)return;K.item=null;const f=fltOf(it.act);f.item='';if(quiet)return;const a=ACT[it.act];
 syncLayers();ensureAndApply(a,false).then(()=>{genStats(a);renderItems();if(A.ready&&K.dk===it.act)A.renderTab()})}
K.selectItem=selectItem;K.clearItem=clearItem;K.itemList=itemList;
function itemsHtml(a){const open=K.itOpen.has(a.id)||K.sel===a.id;const op=open?' open':'';
 if(!DK[a.id])return `<details class="act-items" data-for="${a.id}"${op}><summary>Item pekerjaan <b>1</b></summary><div class="it-note">Data LC tidak punya kolom jenis pekerjaan (hanya kolom Code, yang tidak dipakai), jadi LC tampil sebagai satu item. Rincian alat ada di tab “Alat &amp; operator”.</div></details>`;
 const L=itemList(a);
 if(!L)return `<details class="act-items" data-for="${a.id}"${op}><summary>Item pekerjaan <small>(buka untuk memuat)</small></summary><div class="it-note">Memuat data…</div></details>`;
 const area=DK[a.id].kind==='poly',cur=K.item&&K.item.act===a.id?K.item:null;
 const rows=L.map(o=>{const on=itemOn(a,o),sel=!!(cur&&cur.key===o.key),ha=area||o.kind==='lyr';
  const val=o.v==null?'…':ha?ha2(o.v)+' ha':n0(o.v)+' titik';
  const pct=o.ref?'acuan':o.info?'info':(ha&&o.vin!=null?nf(o.vin/BKP()*100,1)+'%':'');
  return `<div class="it-row${sel?' sel':''}${o.ref||o.info?' ref':''}" role="button" tabindex="0" data-it-act="${a.id}" data-it="${esc(o.key)}" aria-pressed="${sel}" title="${esc(o.label)}${ha&&o.vin!=null?' · di dalam BK '+ha2(o.vin)+' ha':''}"><button type="button" class="it-eye${on?' on':''}" aria-pressed="${on}" aria-label="Tampilkan hanya ${esc(o.label)}" data-it-act="${a.id}" data-it="${esc(o.key)}">${EYE}</button>${itemSw(a,o,'it-dot')}<span class="it-n">${esc(o.label)}</span><span class="it-v">${val}</span><span class="it-p">${pct}</span></div>`}).join('');
 return `<details class="act-items" data-for="${a.id}"${op}><summary>Item pekerjaan <b>${L.length}</b>${cur?` · <span class="it-cur">${esc(cur.label)}</span>`:''}</summary><div class="it-list">${rows}</div><div class="it-foot">${area?`ha = Σ luas per item (semua data); % = bagian di dalam Batas Kebun ÷ ${ha2(BKP())} ha.`:'Jumlah titik per item (semua data).'} Klik item = hanya item itu di peta, grafik &amp; tabel; klik lagi = semua item.</div></details>`}
function renderItems(){const host=$('actList');if(!host||!K.F)return;
 ACTS.forEach(a=>{const card=host.querySelector('.act[data-act="'+a.id+'"]');if(!card)return;
  const el=host.querySelector('.act-items[data-for="'+a.id+'"]');const tmp=document.createElement('div');tmp.innerHTML=itemsHtml(a);const nw=tmp.firstElementChild;
  if(el){if(el.outerHTML===nw.outerHTML)return;el.replaceWith(nw)}else card.after(nw);
  nw.addEventListener('toggle',()=>{if(nw.open){K.itOpen.add(a.id);if(!itemList(a)||(itemList(a)||[]).some(o=>o.v==null))Promise.all(lyrIds(a).concat((ITEM_LYR[a.id]||[]).map(x=>x[0])).map(id=>(Atlas.ensure?Atlas.ensure(id):Promise.resolve()).catch(()=>null))).then(()=>renderItems())}else K.itOpen.delete(a.id)})});
 renderDkItems()}
K.renderItems=renderItems;
{const _rc=renderCards;renderCards=function(){_rc.apply(this,arguments);renderItems()}}
function renderDkItems(){const sel=$('dkAct'),body=document.querySelector('#dock .dock-body');if(!sel||!body)return;let bar=$('dkItems');
 if(!bar){bar=document.createElement('div');bar.id='dkItems';bar.className='dk-items';bar.setAttribute('role','group');bar.setAttribute('aria-label','Item pekerjaan');body.before(bar);
  bar.addEventListener('click',e=>{const b=e.target.closest('button[data-it]');if(!b)return;const act=K.dk;if(!b.dataset.it){if(K.item&&K.item.act===act)clearItem();return}selectItem(act,b.dataset.it)})}
 const a=ACT[K.dk],L=a&&DK[a.id]?itemList(a):null;
 if(!L||!L.length){bar.hidden=true;if(bar.innerHTML)bar.innerHTML='';return}
 bar.hidden=false;const cur=K.item&&K.item.act===a.id?K.item.key:'';
 const html=`<span class="dk-it-l">Item pekerjaan:</span><button type="button" data-it="" class="${cur?'':'on'}" aria-pressed="${!cur}">Semua item</button>`+L.map(o=>`<button type="button" data-it="${esc(o.key)}" class="${cur===o.key?'on':''}" aria-pressed="${cur===o.key}" title="${esc(o.label)}">${itemSw(a,o,'dk-it-sw')}${esc(o.label.replace(/ \((acuan|rencana|info)[^)]*\)$/,''))}</button>`).join('');
 if(bar.innerHTML!==html)bar.innerHTML=html}
document.addEventListener('click',e=>{const r=e.target.closest&&e.target.closest('.it-eye, .it-row');if(!r||!r.dataset.itAct)return;e.preventDefault();e.stopPropagation();selectItem(r.dataset.itAct,r.dataset.it)});
document.addEventListener('keydown',e=>{const r=e.target.closest&&e.target.closest('.it-row');if(r&&e.target===r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();selectItem(r.dataset.itAct,r.dataset.it)}});
document.addEventListener('atlas:layer',()=>{clearTimeout(K._itT);K._itT=setTimeout(renderItems,60)});
function itemCard(a,G,area){if(!G.cls||G.cls.length<2)return'';
 return `<div class="card it-card"><div class="card-h"><h4>Per item pekerjaan <small>(${isFlt(a)?'sesuai filter':'semua data'})</small></h4></div><div class="tscroll"><table class="dt" id="dkItTbl"><thead><tr><th>Item pekerjaan</th><th class="n">${area?'Poligon':'Titik'}</th>${area?'<th class="n">Luas (ha)</th><th class="n">Di dalam BK (ha)</th><th class="n">% Batas Kebun</th>':''}</tr></thead><tbody>${G.cls.map((c,j)=>`<tr><td>${(()=>{const o=(itemList(a)||[]).find(x=>x.key===c.k)||{key:c.k,col:itCol(a,c.k,j)};return itemSw(a,o,'it-dot')})()} ${esc(PLLAB[c.k]||c.k)}</td><td class="n">${n0(c.n)}</td>${area?`<td class="n">${ha2(c.v)}</td><td class="n">${ha2(c.din)}</td><td class="n">${nf(c.din/BKP()*100,1)}%</td>`:''}</tr>`).join('')}</tbody></table></div><div class="foot one">Garis tipis di grafik = kumulatif per item; garis tebal = total kegiatan.</div></div>`}

const tanamFlt=p=>!K.excl.has(CATMAP[p.Name]||p.Name);
function eyeOn(a){if(a.cat)return Atlas.isShown('titik_tanam_realisasi')&&!K.excl.has(a.cat);const main=a.id==='jalan'?['jalan_realisasi','jalan_rencana']:a.layers;return main.every(l=>Atlas.st[l]&&Atlas.isShown(l))}
function syncEyes(){document.querySelectorAll('.act-eye').forEach(b=>{const a=ACT[b.dataset.eye],on=eyeOn(a);b.setAttribute('aria-pressed',on);b.classList.toggle('on',on)})}
function toggleEye(id){const a=ACT[id];if(!a)return;const on=eyeOn(a);
 if(a.cat){if(on){K.excl.add(a.cat)}else{K.excl.delete(a.cat);if(!Atlas.isShown('titik_tanam_realisasi')){openAct('planting',false)}}Atlas.setPointFilter('titik_tanam_realisasi',tanamFlt);syncEyes();return}
 // v10r2: mata MATI pada kegiatan lain saat satu kegiatan terpilih → pilih kegiatan itu (yang lama, termasuk LC, otomatis mati).
 if(!on&&K.sel&&K.sel!==id){openAct(id,false);return}
 // selain itu: sembunyikan / tampilkan kembali layer kegiatan ini dalam mode sekarang (tanpa menjadikannya "manual").
 a.layers.forEach(l=>{delete K.man[l];if(on)K.hide[l]=true;else delete K.hide[l]});
 syncLayers()}
document.addEventListener('atlas:layer',()=>{syncEyes();document.querySelectorAll('[data-ly]').forEach(i=>{if(i.dataset.ly&&Atlas.st[i.dataset.ly])i.checked=Atlas.isShown(i.dataset.ly)})});
// ---- kurva ----
const csTab=id=>id==='planting'?'tanam':id;
function selCards(){document.querySelectorAll('.act,.strip-item').forEach(c=>c.classList.toggle('sel',c.dataset.act===K.sel));document.querySelectorAll('#actList .act').forEach(c=>c.setAttribute('aria-expanded',String(c.dataset.act===K.sel)))}
// ---- tabel per blok ----
const PBCOLS=[
 {k:'no',t:'Blok',sv:r=>r.no==null?1000+r.i:r.no,num:true,h:r=>`<b>${esc(r.label)}</b>`},
 {k:'luas',t:'Luas blok (ha)',num:true,f:r=>ha2(r.luas)},{k:'bk_blok',t:'Dlm Batas Kebun (ha)',num:true,f:r=>ha2(r.bk_blok)},
 {k:'lc_all',t:'LC (ha)',num:true,sv:r=>r.lc_all||0,f:r=>pbxH(r.lc_all)},{k:'lc_batas',t:'LC di dalam BK (ha)',num:true,f:r=>pbxH(r.lc_batas)},{k:'lc_pct',t:'% LC',num:true,sv:r=>r.lc_pct==null?-1:r.lc_pct,h:r=>r.lc_pct==null?'<span class="dash" title="Tidak ada Batas Kebun pada blok ini">—</span>':`<span class="pb"><i style="width:${Math.min(r.lc_pct,100)}%"></i></span><b>${nf(r.lc_pct,1)}%</b>`},
 {k:'rp_all',t:'Rumpukan (ha)',num:true,sv:r=>r.rp_all||0,f:r=>pbxH(r.rp_all)},{k:'rumpukan_batas',t:'Rumpukan di dalam BK (ha)',num:true,f:r=>pbxH(r.rumpukan_batas)},{k:'rp_pct',t:'% Rumpukan',num:true,sv:r=>r.rp_pct==null?-1:r.rp_pct,h:r=>r.rp_pct==null?'<span class="dash" title="Tidak ada Batas Kebun pada blok ini">—</span>':`<span class="pb"><i style="width:${Math.min(r.rp_pct,100)}%"></i></span><b>${nf(r.rp_pct,1)}%</b>`},
 {k:'jalan_real',t:'Jalan real. (ha)',num:true,f:r=>ha2(r.jalan_real)},{k:'jalan_rencana',t:'Jalan rencana (ha)',num:true,f:r=>ha2(r.jalan_rencana)},
 {k:'drain_real',t:'Drain real. (ha)',num:true,f:r=>ha2(r.drain_real)},{k:'drain_rencana',t:'Drain rencana (ha)',num:true,f:r=>ha2(r.drain_rencana)},
 {k:'sto',t:'STO (titik)',num:true,f:r=>n0(r.sto)},{k:'so',t:'Stake Out',num:true,f:r=>n0(r.so)},{k:'lt',t:'Lubang',num:true,f:r=>n0(r.lt)},{k:'pl',t:'Planting',num:true,f:r=>n0(r.pl)},{k:'off',t:'OFF',num:true,f:r=>n0(r.off)},{k:'ref',t:'Titik plan (info)',num:true,f:r=>n0(r.ref)}];
const pbOn=()=>{const r=dateR();return !!(r.from||r.to)};
function pbAgg(C,pred){const acc={},accIn={};let out=0,outIn=0;C.fe.forEach(e=>{if(!pred(e.t))return;for(const k in e.a)acc[k]=(acc[k]||0)+e.a[k];for(const k in e.ai)accIn[k]=(accIn[k]||0)+e.ai[k];out+=e.o;outIn+=e.oi});return{acc,accIn,out,outIn}}
function pbView(){const C=PBA.cache;if(!C||!pbOn())return C;const r=dateR(),k=r.from+'|'+r.to;if(PBA.view&&PBA.view.k===k&&PBA.view.src===C)return PBA.view;
 const V={k,src:C};['lc','rumpukan'].forEach(id=>{V[id]=C[id]?Object.assign(pbAgg(C[id],cumOK),{p:pbAgg(C[id],perOK)}):null});PBA.view=V;return V}
function pbDyn(all){const r=dateR(),k=r.from+'|'+r.to;let D=PBA.dyn&&PBA.dyn.k===k?PBA.dyn:null;
 if(!D){const ids=['jalan','drain','sto','planting'],miss=ids.filter(id=>!dkReady(ACT[id]));
  if(miss.length){if(!PBA.dbusy){PBA.dbusy=true;Promise.all(miss.map(id=>Atlas.ensure(DK[id].lyr))).then(()=>{PBA.dbusy=false;if(A.tab==='pb')renderPB()}).catch(()=>{PBA.dbusy=false})}}
  else{D={k,c:{},p:{},oc:{},op:{}};const add=(o,key,i,v)=>{const m=o[key]||(o[key]={});m[i]=(m[i]||0)+v};const PK={Planting:'pl','Stake Out':'so','Lubang Tanam':'lt','OFF Planting':'off'};
   ids.forEach(id=>{const a=ACT[id],d=DK[id];rawRows(a,p=>cumOK(p.Tanggal||'')).forEach(rw=>{const per=perOK(rw.t),key=id==='planting'?PK[rw.c]:id==='sto'?'sto':id+'_real';if(!key)return;
    if(d.kind==='poly'){const bf=blkFrac(a,rw);let s=0;for(const b in bf){add(D.c,key,b,rw.v*bf[b]);if(per)add(D.p,key,b,rw.v*bf[b]);s+=bf[b]}const o=rw.v*Math.max(0,1-s);D.oc[key]=(D.oc[key]||0)+o;if(per)D.op[key]=(D.op[key]||0)+o}
    else{const b=ptBlock(a,rw);if(b==null){D.oc[key]=(D.oc[key]||0)+1;if(per)D.op[key]=(D.op[key]||0)+1}else{add(D.c,key,b,1);if(per)add(D.p,key,b,1)}}})});PBA.dyn=D}}
 all.forEach(row=>{const i=row._i;['jalan_real','drain_real','sto','so','lt','pl','off'].forEach(key=>{row[key]=D?((D.c[key]||{})[i]||0):null});['jalan_real','drain_real','sto','pl'].forEach(key=>{row[key+'_p']=D?((D.p[key]||{})[i]||0):null})});
 return D}
function pbCols(){if(!pbOn())return PBCOLS;const E=endL(),R=rngL(),hx=v=>v==null?'<span class="dash" title="Memuat data…">…</span>':v>0.00005?`<b class="lp-add">${ha2(v)}</b>`:'<span class="dash">–</span>',nx=v=>v==null?'…':v>0?`<b class="lp-add">${n0(v)}</b>`:'<span class="dash">–</span>',out=[];
 const T={lc_all:`LC s.d. ${E} (ha)`,lc_batas:`LC di dalam BK s.d. ${E} (ha)`,lc_pct:`% LC s.d. ${E}`,rp_all:`Rumpukan s.d. ${E} (ha)`,rumpukan_batas:`Rumpukan di dalam BK s.d. ${E} (ha)`,rp_pct:`% Rumpukan s.d. ${E}`,jalan_real:`Jalan real. s.d. ${E} (ha)`,drain_real:`Drain real. s.d. ${E} (ha)`,sto:`STO s.d. ${E} (titik)`,so:`Stake Out s.d. ${E}`,lt:`Lubang s.d. ${E}`,pl:`Planting s.d. ${E}`,off:`OFF s.d. ${E}`};
 const P={lc_all:['lc_p','LC'],rp_all:['rp_p','Rumpukan'],jalan_real:['jalan_real_p','Jalan'],drain_real:['drain_real_p','Drain'],sto:['sto_p','STO'],pl:['pl_p','Planting']};
 PBCOLS.forEach(c=>{if(P[c.k]){const[k,l]=P[c.k],pt=c.k==='sto'||c.k==='pl';out.push({k,t:`${l} penambahan ${R}${pt?' (titik)':' (ha)'}`,num:true,sv:r=>r[k]||0,h:r=>pt?nx(r[k]):hx(r[k])})}
  const c2=Object.assign({},c,T[c.k]?{t:T[c.k]}:{});if(['jalan_real','drain_real'].includes(c.k))c2.f=r=>pbxH(r[c.k]);if(['sto','so','lt','pl','off'].includes(c.k))c2.f=r=>r[c.k]==null?'…':n0(r[c.k]);out.push(c2)});return out}
function pbRows(){const P=K.P,all=P.blok.map((b,i)=>{const t=P.tanam.per_blok_idx[i]||{};
  return Object.assign({},b,{_i:i,lc_pct:b.bk_blok>0.0005?b.lc_batas/b.bk_blok*100:null,rp_pct:b.bk_blok>0.0005?b.rumpukan_batas/b.bk_blok*100:null,rump_mt:(b.rump_maint||0)+(b.rump_timbun||0),
   so:t['Stake Out']||0,lt:t['Lubang Tanam']||0,pl:t['Planting']||0,off:t['OFF Planting']||0,ref:t.ref||0})});
 // v9b: selalu semua blok (45). LC & Rumpukan = Σ atribut bagian di dalam BK, proporsional per poligon (aturan kartu)
 all.forEach(r=>{r.lc_all=null;r.rp_all=null;r._lcb=r.lc_batas;r._rpb=r.rumpukan_batas;r.lc_batas=null;r.rumpukan_batas=null});
 if(pbOn())pbDyn(all);
 if(pbaEnsure()){const C=pbView();all.forEach(r=>{const i=r._i;
   if(C.lc){r.lc_all=C.lc.acc[i]||0;r.lc_batas=C.lc.accIn[i]||0;r.lc_p=C.lc.p?(C.lc.p.acc[i]||0):null}
   if(C.rumpukan){r.rp_all=C.rumpukan.acc[i]||0;r.rumpukan_batas=C.rumpukan.accIn[i]||0;r.rp_p=C.rumpukan.p?(C.rumpukan.p.acc[i]||0):null}
   r.lc_pct=r.bk_blok>0.0005?r.lc_batas/r.bk_blok*100:null;r.rp_pct=r.bk_blok>0.0005?r.rumpukan_batas/r.bk_blok*100:null})}
 return all}
function renderPB(){const pane=$('p-pb');if(!K.P){pane.innerHTML='<div class="empty" style="padding:16px">Memuat…</div>';return}
 A.sort.pb=A.sort.pb||{k:'no',d:1};const PC=pbCols(),on=pbOn(),base=pbRows(),rows=A.u.sortRows(base,A.sort.pb,PC),S=k=>A.u.sum(rows,r=>r[k]||0),PV=pbView()||{},DY=on?PBA.dyn:null;
 const foot=`<tr><td><b>Total (${rows.length} blok)</b></td>${PC.slice(1).map(c=>{const k=c.k;if(k==='lc_p'||k==='rp_p'){const C=PV[k==='lc_p'?'lc':'rumpukan'];return`<td class="n"><b>${pbxReady()&&C&&C.p?ha2(S(k)+C.p.out):'…'}</b></td>`}if(on&&/^(jalan_real|drain_real|sto|so|lt|pl|off)(_p)?$/.test(k)&&!DY)return '<td class="n"><b>…</b></td>';if(k==='lc_pct')return`<td class="n"><b>${pbxReady()?nf((S('lc_batas')+PV.lc.outIn)/BKP()*100,1)+'%':'…'}</b></td>`;if(k==='rp_pct')return`<td class="n"><b>${pbxReady()?nf((S('rumpukan_batas')+PV.rumpukan.outIn)/BKP()*100,1)+'%':'…'}</b></td>`;if((k==='lc_all'||k==='rp_all')&&!pbxReady())return '<td class="n"><b>…</b></td>';if(!pbxReady()&&(k==='lc_batas'||k==='rumpukan_batas'))return '<td class="n"><b>…</b></td>';if(k==='lc_all'&&pbxReady())return`<td class="n"><b>${ha2(S('lc_all')+PV.lc.out)}</b></td>`;if(k==='rp_all'&&pbxReady())return`<td class="n"><b>${ha2(S('rp_all')+PV.rumpukan.out)}</b></td>`;if(k==='lc_batas')return`<td class="n"><b>${ha2(S('lc_batas')+PV.lc.outIn)}</b></td>`;if(k==='rumpukan_batas')return`<td class="n"><b>${ha2(S('rumpukan_batas')+PV.rumpukan.outIn)}</b></td>`;return`<td class="n"><b>${['sto','so','lt','pl','off','ref','sto_p','pl_p'].includes(k)?n0(S(k)):ha2(S(k))}</b></td>`}).join('')}</tr>`;
 pane.innerHTML=`<div class="card" style="height:100%"><div class="card-h"><h4>Semua kegiatan per blok${on?' — kumulatif s.d. '+endL():''} <small>(klik baris = zoom ke blok)</small></h4><div class="card-tools"><button class="btn-mini" id="csvPB">⭳ CSV</button></div></div><div class="tscroll">${on?`<div class="g-note rng-note"><b>Mode rentang tanggal.</b> Kolom “… penambahan ${rngL()}” = progres bertanggal di dalam rentang. Kolom lain (LC, Rumpukan, % dan bagian di dalam BK, Jalan, Drain, STO, titik tanam) = <b>kumulatif s.d. ${endL()}</b> (Tanggal ≤ ${endL()}, termasuk fitur tanpa tanggal). Jalan/Drain realisasi pada mode ini = Σ Shape_Area dibagi proporsional ke blok. Rencana &amp; titik plan tidak bertanggal.</div>`:''}${A.u.tableHTML('pb',PC,rows,r=>r.no==null?'':'tanam:'+r.no,foot)}
  ${ketPB()}${pbExtra()}</div></div>`;
 A.u.wireSort(pane,'pb');pane.querySelectorAll('tr[data-hl]').forEach(r=>r.onkeydown=A.u.rowKeyHandler);
 $('csvPB').onclick=()=>A.u.csv([PC.map(c=>c.t)].concat(rows.map(r=>PC.map(c=>c.k==='no'?r.label:c.k==='lc_pct'||c.k==='rp_pct'?(r[c.k]==null?'':r[c.k].toFixed(2)):(typeof r[c.k]==='number'?r[c.k]:r[c.k])))),`progres_per_blok_${A.u.stamp()}.csv`);
 A.u.markSel()}
// ---- pasang tab ----

function boot(){
 if(!A.ready){setTimeout(boot,120);return}
 Vault.getJSON('data/progres.json?v=202612110900').then(P=>{K.P=P;K.F=figures(P);
  renderCards();fillDk();A.renderTab();
  const d=P.meta.tanggal_data,[y,m]=d.split('-');const per=$('periode'),up=$('lastUpd');
  if(per)per.textContent=`Periode: ${['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'][m-1]} ${y}`;if(up)up.textContent=tg(d);
  if(window.DateRange&&!K._drBound){K._drBound=true;DateRange.onChange(()=>{K.refreshWeek();const a=ACT[K.sel];if(a)ensureAndApply(a,false).then(()=>genStats(a));if(window.UiState)UiState.save();setTimeout(()=>{try{renderItems()}catch(e){}},0)})}
  K.ready=true;
  if(window.UiState){UiState.restoreKegiatan();UiState.hook()}
  syncLayers();
  document.dispatchEvent(new CustomEvent('kegiatan:ready'))}).catch(e=>{console.warn('progres gagal',e);($('actList')||$('kpis')).innerHTML='<div class="note" style="padding:12px">Ringkasan kegiatan gagal dimuat. Muat ulang halaman.</div>'})}
document.addEventListener('click',e=>{const z=e.target.closest('.act-zbtn');if(z){e.stopPropagation();if(window.Atlas&&Atlas.zoomToAct)Atlas.zoomToAct(z.dataset.zoom);return}const eye=e.target.closest('.act-eye');if(eye){e.stopPropagation();toggleEye(eye.dataset.eye);return}
 if(e.target.closest('.info')&&e.target.closest('.strip-item')){e.stopPropagation();return}
 const c=e.target.closest('.act, .strip-item');if(c&&c.dataset.act&&(c.closest('#actList')||c.closest('#strip'))){openAct(c.dataset.act,!!c.closest('#actList'))}});
document.addEventListener('keydown',e=>{const c=e.target.closest&&e.target.closest('.act, .strip-item');if(c&&c.dataset.act&&(e.key==='Enter'||e.key===' ')&&e.target===c){e.preventDefault();openAct(c.dataset.act,!!c.closest('#actList'))}});
// ---- Cari kode pokok (format baku B11/R001/02; format lama B11/R1/2, huruf kecil & spasi tetap diterima) ----
async function cariKode(){const q=$('kodeQ').value,res=$('kodeRes');if(!q.trim()){res.textContent='';return}
 const n=Atlas.kode.norm(q);if(!n){res.innerHTML='Format tidak dikenali. Contoh: <b>B11/R001/02</b> (B+blok / R+baris 3 digit / pohon 2 digit).';return}
 res.textContent='Mencari '+n+'…';let r;try{r=await Atlas.findKode(q)}catch(e){res.textContent='Gagal mencari: '+e.message;return}
 const note=(n!==String(q).trim()?` (dari masukan “${esc(q.trim())}”)`:'');
 if(!r.hits.length){res.innerHTML=`<b>${n}</b>${note}: tidak ditemukan pada layer Realisasi Titik Tanam (semua tahap, termasuk Plan).`;return}
 const hs=[];r.hits.forEach(h=>{let o=hs.find(x=>x.id===h.id);if(!o)hs.push(o={id:h.id,hit:[]});o.hit.push({p:h.p})});
 hs.forEach(o=>{if(!Atlas.isShown(o.id)){markMan([o.id],true);Atlas.setVisible(o.id,true)}});
 const h=r.hits[0],ll=[h.lat,h.lng];Atlas.map.setView(ll,19,{animate:false});
 setTimeout(()=>Atlas.showAttr(ll,hs),150);
 res.innerHTML=`<b>${n}</b>${note}: ${r.hits.length} titik (${hs.map(o=>Atlas.lay[o.id].name+' ×'+o.hit.length).join(', ')}).`}
if($('kodeGo')){$('kodeGo').onclick=cariKode;$('kodeQ').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();cariKode()}}}
if($('actBack'))$('actBack').onclick=closeAct;
// ================= v9: panel Analitik mengikuti kegiatan terpilih (grafik, per blok, alat & operator, tabel) =================
K.dk='lc';
const DK={
 rumpukan:{lyr:'rumpukan',kind:'poly',val:p=>+p.Luas||0,cls:p=>p.Name||'(tanpa kelas)',clsLab:'Kelas',basis:'Σ kolom Luas semua kelas'},
 jalan:{lyr:'jalan_realisasi',kind:'poly',val:p=>(+p.Shape_Area||0)/1e4,cls:p=>p.Name||'(tanpa tipe)',clsLab:'Tipe jalan',basis:'Σ Shape_Area ÷ 10.000'},
 drain:{lyr:'drain_realisasi',kind:'poly',val:p=>(+p.Shape_Area||0)/1e4,cls:p=>p.Name||'(tanpa tipe)',clsLab:'Tipe drain',basis:'Σ Shape_Area ÷ 10.000'},
 statuslahan:{lyr:'status_lahan_dnp',kind:'poly',noDate:true,val:p=>+p.Luas||0,cls:p=>p.Status_Lah||'(tanpa status)',clsLab:'Status',basis:'Σ kolom Luas'},
 sto:{lyr:'sto',kind:'pts',cls:p=>p.Name||'(tanpa jenis)',clsLab:'Jenis STO'},
 planting:{lyr:'titik_tanam_realisasi',kind:'pts',cls:p=>catOf(p),clsLab:'Tahap',keep:p=>catOf(p)!=='Plan Titik Tanam'}};
K.DK=DK;K.fltOf=fltOf;K.mfb=matchFltBase;
const PLCATS=[['Planting','#2fb300'],['Stake Out','#005ce6'],['Lubang Tanam','#8a5a00'],['OFF Planting','#e60000']];
const PLLAB={'Stake Out':'Stake Out Titik Tanam'};
const BKP=()=>(K.F&&K.F.lc&&K.F.lc.penyebut)||288.6584;
const ymdF=s=>{if(!s)return'tanpa tanggal';const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));return m?`${m[3]}/${m[2]}/${m[1]}`:String(s)};
K.ymdF=ymdF;
function wkStart(t){const d=new Date(t+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10)}
function fillDk(){const s=$('dkAct');if(!s)return;if(!s.options.length){s.innerHTML=ACTS.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');s.onchange=()=>{const v=s.value;if(K.sel!==v&&K.openAct)openAct(v,false);else setDk(v)}}if(s.value!==K.dk)s.value=K.dk}
function setDk(id,silent){if(!ACT[id])return;K.dk=id;fillDk();if(typeof syncLayers==='function')syncLayers();if(!silent||document.body.classList.contains('dock-open'))A.renderTab()}
K.setDk=setDk;A.setDk=setDk;
function isFlt(a){const f=fltOf(a.id);return a.noDate?!!(f.blok||f.peng||f.op):fltActive(f)}
K.isFlt=isFlt;
// ---- baris data (mengikuti filter kegiatan + rentang tanggal global) ----
const RC={};
function dkKey(a){const f=fltOf(a.id),r=dateR();return [a.id,f.blok,f.peng,f.op,f.item||'',a.noDate?'':r.from+'|'+r.to].join('|')}
function dkReady(a){const s=Atlas.st[DK[a.id].lyr];return !!(s&&(s.pts||(s.data&&s.data.features)))}
function dkRows(a){const d=DK[a.id],k=dkKey(a);if(RC[a.id]&&RC[a.id].k===k)return RC[a.id].rows;
 const s=Atlas.st[d.lyr],f=fltOf(a.id),out=[];
 const ok=p=>(!d.keep||d.keep(p))&&(d.noDate?matchFltBase(p,f):matchFlt(p,f));
 if(d.kind==='pts'){const P=s.pts;for(let i=0;i<P.n;i++){const p=Atlas.rowProps(P,i);if(!ok(p))continue;out.push({p,i,t:p.Tanggal||'',v:1,c:d.cls(p),lat:P.lat[i],lon:P.lon[i]})}}
 else s.data.features.forEach((ft,i)=>{const p=ft.properties;if(!ok(p))return;out.push({p,i,ft,t:d.noDate?'':(p.Tanggal||''),v:d.val(p),c:d.cls(p)})});
 out.forEach((r,j)=>r._i=j);RC[a.id]={k,rows:out};return out}
K.dkRows=dkRows;
// v10r4: progres KUMULATIF s.d. tanggal akhir rentang (Tanggal <= akhir, termasuk fitur tanpa tanggal) + filter non-tanggal
const RCC={};
function rngOn(a){const r=dateR();return !(a&&a.noDate)&&!!(r.from||r.to)}
function cumOK(t){const r=dateR();return !r.to||!t||t<=r.to}
function perOK(t){const r=dateR();if(!t)return false;if(r.from&&t<r.from)return false;if(r.to&&t>r.to)return false;return true}
function rngL(){const r=dateR();return (r.from?ymdF(r.from):'awal')+' – '+(r.to?ymdF(r.to):'akhir data')}
function endL(){const r=dateR();return r.to?ymdF(r.to):'akhir data'}
function rawRows(a,pred){const d=DK[a.id],s=Atlas.st[d.lyr],out=[];
 if(d.kind==='pts'){const P=s.pts;for(let i=0;i<P.n;i++){const p=Atlas.rowProps(P,i);if(d.keep&&!d.keep(p))continue;if(!pred(p))continue;out.push({p,i,t:p.Tanggal||'',v:1,c:d.cls(p),lat:P.lat[i],lon:P.lon[i]})}}
 else s.data.features.forEach((ft,i)=>{const p=ft.properties;if(d.keep&&!d.keep(p))return;if(!pred(p))return;out.push({p,i,ft,t:d.noDate?'':(p.Tanggal||''),v:d.val(p),c:d.cls(p)})});
 out.forEach((r,j)=>r._i=j);return out}
function dkRowsCum(a){if(DK[a.id].noDate||!rngOn(a))return dkRows(a);const k='C|'+dkKey(a);if(RCC[a.id]&&RCC[a.id].k===k)return RCC[a.id].rows;
 const f=fltOf(a.id),rows=rawRows(a,p=>matchFltBase(p,f)&&cumOK(p.Tanggal||''));RCC[a.id]={k,rows};return rows}
K.rngOn=rngOn;K.dkRowsCum=dkRowsCum;
// ---- geometri: proporsi di dalam Batas Kebun & per blok (UTM 48S, sama dengan aturan kartu) ----
const GC={},PB={};
function gInfo(a,r){const d=DK[a.id],k=d.lyr+':'+r.i;let g=GC[k];if(g)return g;const G=A.geo;
 const M=G.toMulti(r.ft.geometry),ar=G.areaM2(M),I=G.clipX('intersection',M,A.batasM);
 g=GC[k]={M,I,bb:G.bboxM(M),ar,frac:ar>0&&I?Math.min(1,G.areaM2(I)/ar):0,err:!I};return g}
function blkFrac(a,r){const g=gInfo(a,r);if(g.blk)return g.blk;const G=A.geo,o={};
 A.blocks.forEach(b=>{if(!G.bbHit(g.bb,b.bb))return;const I=G.clipX('intersection',g.M,b.M);if(!I)return;const x=G.areaM2(I);if(x>0.5)o[b.i]=Math.min(1,x/g.ar)});return g.blk=o}
function llbb(gm){let a=1e9,b=1e9,c=-1e9,d=-1e9;(gm.type==='Polygon'?[gm.coordinates]:gm.coordinates).forEach(p=>p[0].forEach(([x,y])=>{if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y}));return[a,b,c,d]}
function ptBlock(a,r){const lyr=DK[a.id].lyr,m=PB[lyr]||(PB[lyr]={});if(r.i in m)return m[r.i];let res=null;
 for(const b of A.blocks){if(!b.llbb)b.llbb=llbb(b.f.geometry);const q=b.llbb;if(r.lon<q[0]||r.lon>q[2]||r.lat<q[1]||r.lat>q[3])continue;const gm=b.f.geometry;
  if(gm.type==='Polygon'?Atlas.inPoly(gm.coordinates,r.lon,r.lat):gm.coordinates.some(p=>Atlas.inPoly(p,r.lon,r.lat))){res=b.i;break}}
 return m[r.i]=res}
function agg(a,rows,mode){const area=DK[a.id].kind==='poly',g={},und={n:0,v:0},cls={};let tot=0,din=0;
 rows.forEach(r=>{const fr=area?gInfo(a,r).frac:0;tot+=r.v;din+=r.v*fr;const c=cls[r.c]||(cls[r.c]={k:r.c,v:0,n:0,din:0});c.v+=r.v;c.n++;c.din+=r.v*fr;
  if(!r.t){und.n++;und.v+=r.v;return}const k=mode==='week'?wkStart(r.t):r.t;const o=g[k]||(g[k]={k,add:0,din:0,n:0,per:{}});o.add+=r.v;o.din+=r.v*fr;o.n++;o.per[r.c]=(o.per[r.c]||0)+r.v});
 let c=0,ci=0;const pc={};
 const pts=Object.keys(g).sort().map(k=>{const o=g[k];c+=o.add;ci+=o.din;Object.entries(o.per).forEach(([x,v])=>pc[x]=(pc[x]||0)+v);return Object.assign(o,{cum:c,cumIn:ci,pc:Object.assign({},pc)})});
 let CL=Object.values(cls).sort((x,y)=>y.v-x.v);
 if(a.id==='drain'){const m={};CL.forEach(c=>{const k=drainKey(c.k);if(k)m[k]=Object.assign(c,{k})});CL=DRAIN10.filter(k=>m[k]).map(k=>m[k])}
 return{pts,und,tot,din,dout:tot-din,cls:CL,n:rows.length}}
K.dkAgg=agg;
// ---- bantuan tampilan ----
function kpiRow(list){return `<div class="lc-kpis g-kpis">${list.map(c=>`<div class="ck"><span class="ck-l">${c.l}</span><span class="ck-v">${c.v}${c.u?`<small>${c.u}</small>`:''}</span>${c.s?`<span class="ck-s">${c.s}</span>`:''}</div>`).join('')}</div>`}
function paneMsg(id,html){const p=$(id);if(p)p.innerHTML=`<div class="g-note">${html}</div>`}
function needLayer(a,pane){if(dkReady(a))return false;paneMsg(pane,`Memuat data ${esc(a.name)}…`);
 Atlas.ensure(DK[a.id].lyr).then(()=>{if(K.dk===a.id)A.renderTab()}).catch(e=>paneMsg(pane,'Data gagal dimuat: '+esc(e&&e.message||e)));return true}
function ketHtml(id){const F=K.F||{};
 const sp={lc:'Land Clearing: angka besar = Σ kolom Luas semua poligon, termasuk yang di luar Batas Kebun. Tidak dijumlah dengan Rumpukan.',
  rumpukan:'Rumpukan: angka besar = Σ kolom Luas semua kelas (Rumpukan, Maintenance, Timbun), termasuk di luar Batas Kebun. Tidak dijumlah dengan Land Clearing.',
  jalan:'Jalan: angka = Σ Shape_Area ÷ 10.000 semua tipe (kolom Luas jalan berisi m², tidak dipakai). Rencana jalan hanya pembanding (garis info).',
  drain:`Drain: angka = Σ Shape_Area ÷ 10.000 semua tipe. Rencana Perimeter Drain berisi 2 poligon identik (OBJECTID 2 & 336), dihitung sekali${F.drain?` (rencana ${ha2(F.drain.plan)} ha)`:''}.`,
  statuslahan:'Status Lahan: Σ kolom Luas. Bukan kegiatan bertahap, tidak punya tanggal progres, tidak dijumlah dengan LC/Rumpukan.',
  sto:'STO – Stake Out Surveyor: jumlah titik saja, tanpa target dan tanpa persen.',
  planting:'Titik tanam: titik unik setelah dedup 3 m. Plan Titik Tanam = acuan, bukan target (tidak ada % capaian).'}[id]||'';
 return `<details class="ket"><summary>Keterangan angka</summary><p>${esc(sp)}</p><p><b>% Batas Kebun</b> = luas yang berada di dalam Batas Kebun ÷ ${ha2(BKP())} ha. Bagian dalam/luar dihitung per poligon menurut proporsi geometri (UTM 48S).</p><p><b>Minggu ini</b> = Senin–Minggu minggu berjalan (zona Asia/Jakarta), dihitung dari kolom Tanggal, bukan field Code. Data tanpa tanggal ditandai “tanpa tanggal” dan tidak digambar di grafik.</p><p>Data terbaru: <b>${K.P?ymdF(K.P.meta.tanggal_data):'–'}</b>. Format tanggal dd/mm/yyyy.</p></details>`}
A.ketHtml=ketHtml;K.ketHtml=ketHtml;
// ---- Grafik ----
function genTren(a){const pane='p-tren';if(needLayer(a,pane))return;
 const d=DK[a.id],rows=dkRows(a),mode=A.mode,G=agg(a,rows,mode),area=d.kind==='poly',flt=isFlt(a),F=K.F,dec=area?2:0,wkm=mode==='week';
 const w=weekBounds(),wsum=rows.filter(r=>r.t&&r.t>=w.from&&r.t<=w.to&&(a.id!=='planting'||r.c==='Planting')).reduce((s,r)=>s+r.v,0);
 let cards;
 if(area){const off=!flt&&F[a.id];const tot=off?off.real:G.tot,din=off?off.dalam:G.din,dout=off?off.luar:G.dout,pct=off?off.pct:din/BKP()*100;
  cards=[{l:flt?'Total (terfilter)':'Total',v:ha2(tot),u:'ha',s:`${n0(G.n)} poligon · ${esc(d.basis)}`},{l:'Di dalam Batas Kebun',v:ha2(din),u:'ha',s:`<b>${nf(pct,1)}%</b> dari ${ha2(BKP())} ha`},{l:'Di luar Batas Kebun',v:ha2(dout),u:'ha',s:'tidak masuk persen'}];
  if(!d.noDate)cards.push({l:'Minggu ini',v:ha2(wsum),u:'ha',s:`${ymdF(w.from)} – ${ymdF(w.to)}`},{l:'Tanpa tanggal',v:n0(G.und.n),u:'poligon',s:G.und.n?ha2(G.und.v)+' ha · tidak digambar':'semua bertanggal'});
  A.dkStat={id:a.id,flt,tot,din,dout,pct,n:G.n,und:G.und,clientTot:G.tot,clientDin:G.din,cumLast:G.pts.length?G.pts[G.pts.length-1].cum:0,cumInLast:G.pts.length?G.pts[G.pts.length-1].cumIn:0,dates:G.pts.length}}
 else{const per={};G.cls.forEach(c=>per[c.k]=c.v);
  cards=a.id==='planting'?PLCATS.map(([c])=>({l:PLLAB[c]||c,v:n0(per[c]||0),u:'titik'})):[{l:flt?'Total (terfilter)':'Total',v:n0(G.tot),u:'titik',s:'jumlah titik, tanpa target'}];
  cards.push({l:a.id==='planting'?'Planting minggu ini':'Minggu ini',v:n0(wsum),u:'titik',s:`${ymdF(w.from)} – ${ymdF(w.to)}`},{l:'Tanpa tanggal',v:n0(G.und.n),u:'titik',s:G.und.n?'tidak digambar':'semua bertanggal'});
  A.dkStat={id:a.id,flt,tot:G.tot,n:G.n,und:G.und,per,cumLast:G.pts.length?G.pts[G.pts.length-1].cum:0,dates:G.pts.length}}
 const P=$(pane);
 if(d.noDate){
  P.innerHTML=kpiRow(cards)+`<div class="two-col"><div class="card chart-card"><div class="card-h"><h4>Luas per status</h4></div><div class="g-note small" id="dkNoDate">${esc(a.name)} tidak punya tanggal progres (bukan kegiatan bertahap), jadi tidak ada kurva per tanggal. Grafik ini menampilkan luas per status.</div><div class="pbody">${barsMini(G.cls.map(c=>({l:c.k,v:c.v,t:ha2(c.v)+' ha',s:n0(c.n)+' poligon'})))}</div></div>
  <div class="card"><div class="card-h"><h4>Rincian per status</h4><div class="card-tools"><button class="btn-mini" id="csvDk">⭳ CSV</button></div></div><div class="tscroll"><table class="dt" id="dkTbl"><thead><tr><th>Status</th><th class="n">Poligon</th><th class="n">Luas (ha)</th><th class="n">Di dalam BK (ha)</th><th class="n">% Batas Kebun</th></tr></thead><tbody>${G.cls.map(c=>`<tr><td>${esc(c.k)}</td><td class="n">${n0(c.n)}</td><td class="n">${ha2(c.v)}</td><td class="n">${ha2(c.din)}</td><td class="n">${nf(c.din/BKP()*100,1)}%</td></tr>`).join('')}</tbody><tfoot><tr><td><b>Total</b></td><td class="n"><b>${n0(G.n)}</b></td><td class="n"><b>${ha2(G.tot)}</b></td><td class="n"><b>${ha2(G.din)}</b></td><td class="n"><b>${nf(G.din/BKP()*100,1)}%</b></td></tr></tfoot></table></div></div></div>`+ketHtml(a.id);
  $('csvDk').onclick=()=>A.u.csv([['Status','Poligon','Luas_ha','Dalam_BK_ha','Pct_Batas_Kebun']].concat(G.cls.map(c=>[c.k,c.n,c.v.toFixed(4),c.din.toFixed(4),(c.din/BKP()*100).toFixed(2)])),`status_lahan_${A.u.stamp()}.csv`);
  A.dkAgg=G;return}
 const heads=area?['+ ha','Kumulatif (ha)','Kum. di dalam BK (ha)','% Batas Kebun']:(a.id==='planting'?PLCATS.map(([c])=>(PLLAB[c]||c)+' (kum.)'):['+ titik','Kumulatif (titik)']);
 const body=G.pts.map(p=>`<tr data-hl="gd:${a.id}:${mode}:${p.k}" tabindex="0"><td>${ymdF(p.k)}</td>${area?`<td class="n">${ha2(p.add)}</td><td class="n">${ha2(p.cum)}</td><td class="n">${ha2(p.cumIn)}</td><td class="n">${nf(p.cumIn/BKP()*100,1)}%</td>`:a.id==='planting'?PLCATS.map(([c])=>`<td class="n">${n0(p.pc[c]||0)}</td>`).join(''):`<td class="n">${n0(p.add)}</td><td class="n">${n0(p.cum)}</td>`}</tr>`).join('');
 const undTxt=G.und.n?`<b>${n0(G.und.n)}</b> ${area?'poligon':'titik'} tanpa tanggal${area?' ('+ha2(G.und.v)+' ha)':''} — tidak digambar.`:'Semua data punya tanggal.';
 const ref=a.id==='rumpukan'?{v:BKP(),l:'Batas Kebun '+ha2(BKP())+' ha'}:(a.id==='jalan'||a.id==='drain')&&F[a.id]?{v:F[a.id].plan,l:'Rencana '+ha2(F[a.id].plan)+' ha (info)'}:null;
 const series=a.id==='planting'?PLCATS.map(([c,col],j)=>({n:PLLAB[c]||c,c:col,main:j===0,pts:G.pts.filter(p=>p.pc[c]!=null).map(p=>({k:p.k,v:p.pc[c],hl:j===0?`gd:${a.id}:${mode}:${p.k}`:null}))})).filter(s=>s.pts.length)
  :[{n:(G.cls.length>1?'Total ':'')+a.name,c:a.color,main:true,pts:G.pts.map(p=>({k:p.k,v:p.cum,add:p.add,hl:`gd:${a.id}:${mode}:${p.k}`}))}].concat(G.cls.length>1?G.cls.map((c,j)=>({n:PLLAB[c.k]||c.k,c:itCol(a,c.k,j),pts:G.pts.filter(p=>p.pc[c.k]!=null).map(p=>({k:p.k,v:p.pc[c.k]}))})).filter(x=>x.pts.length):[]);
 const lg=series.length>1?`<div class="legend-ln">${series.map(s=>`<span>${(()=>{const o=s.main?null:(itemList(a)||[]).find(x=>x.key===s.n);return o?itemSw(a,o,'ln-sw'):`<i style="background:${s.c}"></i>`})()}${esc(s.n)}</span>`).join('')}</div>`:'';
 P.innerHTML=kpiRow(cards)+`<div class="two-col"><div class="card chart-card"><div class="card-h"><h4>${esc(a.name)}${K.item&&K.item.act===a.id?' — '+esc(K.item.label):''} kumulatif ${wkm?'per minggu':'per tanggal'}</h4><div class="seg" role="group" aria-label="Agregasi"><button data-m="day" class="${!wkm?'on':''}">Per tanggal</button><button data-m="week" class="${wkm?'on':''}">Per minggu</button></div></div>${lg}<div id="dkSvg" class="svgbox"></div><div class="foot one und">${undTxt}${ref?' Garis putus-putus = '+esc(ref.l)+'.':''}</div></div>
 <div class="card"><div class="card-h"><h4>Rincian ${wkm?'mingguan':'per tanggal'}</h4><div class="card-tools"><button class="btn-mini" id="csvDk">⭳ CSV</button></div></div><div class="tscroll"><table class="dt" id="dkTbl"><thead><tr><th>${wkm?'Minggu mulai':'Tanggal'}</th>${heads.map(h=>`<th class="n">${h}</th>`).join('')}</tr></thead><tbody>${body||`<tr><td colspan="${heads.length+1}" class="empty">Tidak ada data bertanggal${flt?' pada filter ini':''}</td></tr>`}</tbody></table></div></div></div>`+itemCard(a,G,area)+ketHtml(a.id);
 P.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{A.mode=b.dataset.m;A.renderTab()});
 P.querySelectorAll('tr[data-hl]').forEach(r=>r.onkeydown=A.u.rowKeyHandler);
 $('csvDk').onclick=()=>A.u.csv([[wkm?'Minggu_mulai':'Tanggal'].concat(heads)].concat(G.pts.map(p=>[ymdF(p.k)].concat(area?[p.add.toFixed(4),p.cum.toFixed(4),p.cumIn.toFixed(4),(p.cumIn/BKP()*100).toFixed(2)]:a.id==='planting'?PLCATS.map(([c])=>p.pc[c]||0):[p.add,p.cum]))),`grafik_${a.id}_${A.u.stamp()}.csv`);
 A.drawCum($('dkSvg'),{series,ref,unit:area?'ha':'titik',dec,label:'Grafik kumulatif '+a.name});
 A.dkAgg=G}
// ---- Per blok ----
function blkFracIn(a,r){const g=gInfo(a,r);if(g.blkIn)return g.blkIn;const G=A.geo,o={};
 if(!g.I||g.frac<=0)return g.blkIn=o;
 A.blocks.forEach(b=>{if(!G.bbHit(g.bb,b.bb))return;const X=G.clipX('intersection',g.I,b.M);if(!X)return;const x=G.areaM2(X);if(x>0.5)o[b.i]=Math.min(1,x/g.ar)});return g.blkIn=o}
// v10: kolom "% dari total" & "Jumlah poligon" diganti "% luas blok" + "Sisa belum dikerjakan" (permintaan Dwi 9 Des 2026)
function genBlok(a){const pane='p-blok';if(a.id==='planting'){A.LC.tanam();return}if(needLayer(a,pane))return;
 const d=DK[a.id],rows=dkRowsCum(a),on=rngOn(a),area=d.kind==='poly',acc={},cls={},f=fltOf(a.id);let out=0,outIn=0,tot=0,totIn=0;const tI={},oI={};
 rows.forEach(r=>{tot+=r.v;const c=cls[r.c]||(cls[r.c]={l:r.c,v:0,n:0,p:0});c.v+=r.v;c.n++;
  if(area){const g=gInfo(a,r),bf=blkFrac(a,r),bi=blkFracIn(a,r);let s=0,si=0;totIn+=r.v*g.frac;
   Object.entries(bf).forEach(([k,fr])=>{const o=acc[k]||(acc[k]={v:0,vin:0,ci:{}});o.v+=r.v*fr;s+=fr});
   Object.entries(bi).forEach(([k,fr])=>{const o=acc[k]||(acc[k]={v:0,vin:0,ci:{}});o.vin+=r.v*fr;o.ci[r.c]=(o.ci[r.c]||0)+r.v*fr;si+=fr});
   out+=r.v*Math.max(0,1-s);outIn+=r.v*Math.max(0,g.frac-si);tI[r.c]=(tI[r.c]||0)+r.v*g.frac;oI[r.c]=(oI[r.c]||0)+r.v*Math.max(0,g.frac-si)}
  else{tI[r.c]=(tI[r.c]||0)+1;const k=ptBlock(a,r);if(k==null){out+=1;oI[r.c]=(oI[r.c]||0)+1}else{const o=acc[k]||(acc[k]={v:0,vin:0,ci:{}});o.v+=1;o.ci[r.c]=(o.ci[r.c]||0)+1}}});
 const accP={};let pOut=0,pTot=0;
 if(on)dkRows(a).forEach(r=>{pTot+=r.v;if(cls[r.c])cls[r.c].p+=r.v;if(area){const bf=blkFrac(a,r);let s=0;Object.entries(bf).forEach(([k,fr])=>{accP[k]=(accP[k]||0)+r.v*fr;s+=fr});pOut+=r.v*Math.max(0,1-s)}else{const k=ptBlock(a,r);if(k==null)pOut++;else accP[k]=(accP[k]||0)+1}});
 const PB=(K.P&&K.P.blok)||[],bkOf=i=>{const b=PB[i];return b&&b.bk_blok>0.0005?b.bk_blok:0};
 const fb=f&&f.blok?String(f.blok):'';
 const list=A.blocks.map(b=>{const o=acc[b.i]||{v:0,vin:0},bk=bkOf(b.i);
   const r={_i:b.i,no:b.no,label:b.label,v:o.v,vin:o.vin,bk,ci:o.ci||{},vp:accP[b.i]||0};
   if(area){r.pct=bk?o.vin/bk*100:null;r.sisa=bk?bk-o.vin:null}else{r.dens=bk?o.v/bk:null}
   return r}).filter(r=>(fb?String(r.no)===fb:true)&&(r.v>(area?0.00005:0)||r.vp>0||r.bk>0.05));
 const fv=v=>area?ha2(v):n0(v),sid='gb_'+a.id,dash='<span class="dash" title="Blok ini tidak punya luas di dalam Batas Kebun">—</span>';
 const sisaH=r=>r.sisa==null?dash:(r.sisa<-0.01?`<span class="over" title="Luas kegiatan di dalam BK melebihi luas blok di dalam BK (poligon/kelas saling tumpang tindih)">lebih ${ha2(-r.sisa)}</span>`:ha2(Math.max(r.sisa,0)));
 const IK=Object.values(cls).sort((x,y)=>y.v-x.v).map(c=>c.l),fI=v=>area?ha2(v):n0(v);
 const IT=IK.length>1?IK.map((c,j)=>({k:'it'+j,t:(PLLAB[c]||c)+(area?' (ha)':''),num:true,sv:r=>r.ci[c]||0,h:r=>r.ci[c]?fI(r.ci[c]):'<span class="dash">–</span>'})):[];
 const PC=on?[{k:'vp',t:`Penambahan ${rngL()} (${area?'ha':'titik'})`,num:true,sv:r=>r.vp,h:r=>r.vp>(area?0.00005:0)?`<b class="lp-add">${area?ha2(r.vp):n0(r.vp)}</b>`:'<span class="dash">–</span>'}]:[],pTd=v=>on?`<td class="n">${v}</td>`:'';
 const cols=area?[{k:'no',t:'Blok',num:true,sv:r=>r.no==null?1000+r._i:r.no,h:r=>`<b>${esc(r.label)}</b>`},...IT,...PC,
   {k:'v',t:on?`Total s.d. ${endL()} (ha)`:'Luas (ha)',num:true,f:r=>ha2(r.v)},
   {k:'vin',t:'Di dalam BK (ha)',num:true,f:r=>ha2(r.vin)},
   {k:'bk',t:'Luas blok dlm BK (ha)',num:true,sv:r=>r.bk||0,h:r=>r.bk?ha2(r.bk):dash},
   {k:'pct',t:'% luas blok',num:true,sv:r=>r.pct==null?-1:r.pct,h:r=>r.pct==null?dash:`<span class="pb"><i style="width:${Math.min(r.pct,100)}%"></i></span><b>${nf(r.pct,1)}%</b>`},
   {k:'sisa',t:'Sisa belum dikerjakan (ha)',num:true,sv:r=>r.sisa==null?-1e9:r.sisa,h:sisaH}]
  :[{k:'no',t:'Blok',num:true,sv:r=>r.no==null?1000+r._i:r.no,h:r=>`<b>${esc(r.label)}</b>`},...IT,...PC,
   {k:'v',t:on?`Jumlah titik s.d. ${endL()}`:'Jumlah titik',num:true,f:r=>n0(r.v)},
   {k:'bk',t:'Luas blok dlm BK (ha)',num:true,sv:r=>r.bk||0,h:r=>r.bk?ha2(r.bk):dash},
   {k:'dens',t:'Titik per ha (info)',num:true,sv:r=>r.dens==null?-1:r.dens,h:r=>r.dens==null?dash:nf(r.dens,1)}];
 A.sort[sid]=A.sort[sid]||{k:'no',d:1};
 const sorted=A.u.sortRows(list,A.sort[sid],cols);
 const itTot=c=>fb?sorted.reduce((t,r)=>t+(r.ci[c]||0),0):(tI[c]||0),itTd=fn=>IT.map((x,j)=>`<td class="n itc">${fn(IK[j])}</td>`).join('');
 const sBk=sorted.reduce((t,r)=>t+r.bk,0),den=fb?sBk:BKP();
 const blkV=sorted.reduce((t,r)=>t+r.v,0),blkIn=sorted.reduce((t,r)=>t+r.vin,0);
 const totInShown=fb?blkIn:totIn,totShown=fb?blkV:tot,pShown=fb?sorted.reduce((t,r)=>t+r.vp,0):pTot,fvp=v=>area?ha2(v):n0(v);
 const foot=area?(fb?'':`<tr><td>Di luar semua blok</td>${itTd(c=>oI[c]?fI(oI[c]):'')}${pTd(fvp(pOut))}<td class="n">${ha2(out)}</td><td class="n">${ha2(outIn)}</td><td></td><td></td><td></td></tr>`)+`<tr><td><b>Total${fb?' (blok terpilih)':''}</b></td>${itTd(c=>'<b>'+fI(itTot(c))+'</b>')}${pTd('<b>'+fvp(pShown)+'</b>')}<td class="n"><b>${ha2(totShown)}</b></td><td class="n"><b>${ha2(totInShown)}</b></td><td class="n"><b>${ha2(fb?sBk:BKP())}</b>${fb?'':' <small>(Batas Kebun)</small>'}</td><td class="n"><b>${den?nf(totInShown/den*100,1)+'%':'—'}</b></td><td class="n"><b>${den?ha2(Math.max(den-totInShown,0)):'—'}</b></td></tr>`
  :(fb?'':`<tr><td>Di luar semua blok</td>${itTd(c=>oI[c]?fI(oI[c]):'')}${pTd(fvp(pOut))}<td class="n">${n0(out)}</td><td></td><td></td></tr>`)+`<tr><td><b>Total${fb?' (blok terpilih)':''}</b></td>${itTd(c=>'<b>'+fI(itTot(c))+'</b>')}${pTd('<b>'+fvp(pShown)+'</b>')}<td class="n"><b>${n0(fb?blkV:tot)}</b></td><td class="n"><b>${ha2(fb?sBk:BKP())}</b></td><td class="n"><b>${den?nf((fb?blkV:(tot-out))/den,1):'—'}</b></td></tr>`;
 const cl=Object.values(cls).sort((x,y)=>y.v-x.v).map(c=>({l:c.l,v:c.v,t:fv(c.v)+(area?' ha':' titik'),s:n0(c.n)+(area?' poligon':'')+(on?` · +${fv(c.p)} periode`:'')}));
 const linear=a.id==='jalan'||a.id==='drain';
 const itNote=IT.length?(area?'<b>Kolom per item pekerjaan</b> = luas item di dalam Batas Kebun pada blok itu (ha); jumlah kolom item = kolom “Di dalam BK”. Bila jumlahnya melebihi luas blok, kelas saling tumpang tindih (mis. Maintenance Rumpukan di atas Rumpukan). ':'<b>Kolom per item</b> = jumlah titik item itu pada blok. '):'';
 const cumNote=on?`<b>Mode rentang tanggal.</b> Kolom “Penambahan ${rngL()}” = progres bertanggal di dalam rentang. Semua kolom lain (Total, Di dalam BK, % luas blok, Sisa, kolom item) dan panel samping = <b>progres kumulatif s.d. ${endL()}</b> (Tanggal ≤ ${endL()}, termasuk fitur tanpa tanggal), bukan hanya periode. `:'';
 const note=cumNote+itNote+(area?`<b>% luas blok</b> = luas kegiatan di dalam Batas Kebun pada blok itu ÷ luas blok di dalam Batas Kebun (basis sama dengan tab “Semua kegiatan per blok”). <b>Sisa belum dikerjakan</b> = luas blok di dalam Batas Kebun − luas kegiatan di dalam Batas Kebun pada blok itu; “lebih …” bila luas kegiatan melebihi luas blok (poligon/kelas tumpang tindih). Luas tiap poligon dibagi ke blok menurut proporsi geometri (UTM 48S), sehingga kolom Luas berjumlah sama dengan angka kartu.${linear?' Catatan: '+esc(a.name)+' berupa jalur, jadi tidak pernah menutup seluruh blok; “sisa” di sini hanya luas blok yang tidak tertutup '+esc(a.name.toLowerCase())+', bukan sisa target.':''}`
  :`Kegiatan titik tidak punya luas, jadi <b>% luas blok</b> dan <b>sisa (ha)</b> tidak bisa dihitung. Ditampilkan jumlah titik per blok, luas blok di dalam Batas Kebun, dan <b>titik per ha</b> (jumlah titik ÷ luas blok dlm BK) sebagai informasi kepadatan, bukan target. Titik dihitung pada blok tempat titik berada di peta.`);
 $(pane).innerHTML=`<div class="two-col wide-left"><div class="card"><div class="card-h"><h4>${esc(a.name)}${K.item&&K.item.act===a.id?' — '+esc(K.item.label):''} per blok${on?' — kumulatif s.d. '+endL():''} <small>(klik baris = zoom ke blok)</small></h4><div class="card-tools"><button class="btn-mini" id="csvGb">⭳ CSV</button></div></div><div class="tscroll">${A.u.tableHTML(sid,cols,sorted,r=>r.no==null?'':'tanam:'+r.no,foot)}</div></div>
 <div class="card side-card"><div class="card-h"><h4>Per ${esc(d.clsLab.toLowerCase())}${on?` <small>(kumulatif s.d. ${endL()})</small>`:''}</h4></div><div class="pbody">${barsMini(cl)}</div><div class="foot">${note}${isFlt(a)?' Mengikuti filter.':''}</div></div></div>`;
 A.u.wireSort($(pane),sid);$(pane).querySelectorAll('tr[data-hl]').forEach(r=>r.onkeydown=A.u.rowKeyHandler);
 $('csvGb').onclick=()=>A.u.csv([['Blok'].concat(IT.length?IK.map(c=>(PLLAB[c]||c)+(area?'_dlm_BK_ha':'_titik')):[]).concat(on?['Penambahan_'+dateR().from+'_'+dateR().to+(area?'_ha':'_titik')]:[]).concat(area?['Luas_ha','Di_dalam_BK_ha','Luas_blok_dlm_BK_ha','Pct_luas_blok','Sisa_belum_dikerjakan_ha']:['Jumlah_titik','Luas_blok_dlm_BK_ha','Titik_per_ha'])].concat(sorted.map(r=>[r.label].concat(IT.length?IK.map(c=>area?(r.ci[c]||0).toFixed(4):(r.ci[c]||0)):[]).concat(on?[area?r.vp.toFixed(4):r.vp]:[]).concat(area?[r.v.toFixed(4),r.vin.toFixed(4),r.bk.toFixed(4),r.pct==null?'':r.pct.toFixed(2),r.sisa==null?'':r.sisa.toFixed(4)]:[r.v,r.bk.toFixed(4),r.dens==null?'':r.dens.toFixed(2)]))),`${a.id}_per_blok_${A.u.stamp()}.csv`);
 A.dkBlok={id:a.id,rows:list,out,outIn,tot,totIn,items:IK,itTot:tI,cum:on,pTot,pOut};A.u.markSel()}
// ---- Alat & operator ----
function genProd(a){const P=$('p-prod');
 if(a.id!=='rumpukan'){P.innerHTML=`<div class="g-note" id="prodNa">Layer <b>${esc(a.name)}</b> tidak punya data alat (Pengerjaan) atau operator, jadi tidak ada rincian alat &amp; operator untuk kegiatan ini. Lihat tab <b>Grafik</b>, <b>Per blok</b>, atau <b>Tabel data</b>.</div>`;return}
 if(needLayer(a,'p-prod'))return;
 const rows=dkRows(a).map(r=>r.p),on=isFlt(a),rp=recapBy(rows,'Pengerjaan'),ro=recapBy(rows,'Operator'),rt=recapBy(rows,'Tanggal');
 const tglRows=rt.rows.slice().sort((x,y)=>x.k===TANPA?1:y.k===TANPA?-1:x.k<y.k?-1:1).map(r=>({k:r.k===TANPA?'tanpa tanggal':ymdF(r.k),ha:r.ha,n:r.n,share:r.share}));
 P.innerHTML=`<div class="flt-sum" id="rRecapHead">${on?'Hasil filter':'Semua poligon'}: <b>${n0(rows.length)}</b> poligon · jumlah Luas <b>${ha2(rp.tot)} ha</b> (semua kelas).</div><div class="three-col"><div class="card"><div class="card-h"><h4>Per alat (Pengerjaan)</h4></div><div class="pbody">${recapBars(rp,'rPeng')}</div></div><div class="card"><div class="card-h"><h4>Per operator</h4></div><div class="pbody">${recapBars(ro,'rOp')}</div></div><div class="card"><div class="card-h"><h4>Per tanggal</h4></div><div class="pbody">${recapBars({tot:rt.tot,rows:tglRows},'rTgl')}</div></div></div>`}
// ---- Tabel data ----
const TC={
 rumpukan:[['OBJECTID','ID',1],['Tanggal','Tanggal'],['Name','Kelas'],['_v','Luas (ha)',1,'ha'],['_in','Di dalam BK (ha)',1,'ha'],['Pengerjaan','Alat'],['Operator','Operator'],['Blok_utama','Blok',1]],
 jalan:[['OBJECTID','ID',1],['Tanggal','Tanggal'],['Name','Tipe'],['_v','Luas (ha)',1,'ha'],['_in','Di dalam BK (ha)',1,'ha'],['Blok_utama','Blok',1]],
 drain:[['OBJECTID','ID',1],['Tanggal','Tanggal'],['Name','Tipe'],['_v','Luas (ha)',1,'ha'],['_in','Di dalam BK (ha)',1,'ha'],['Volumem3','Volume (m³)',1,'n0'],['Blok_utama','Blok',1]],
 statuslahan:[['OBJECTID','ID',1],['Status_Lah','Status'],['N_Pemilik','Pemilik'],['Nama_SKTH','Nama SKTH'],['_v','Luas (ha)',1,'ha'],['_in','Di dalam BK (ha)',1,'ha'],['Survey_Dat','Tgl survei'],['Blok_utama','Blok',1]],
 sto:[['OBJECTID','ID',1],['Tanggal','Tanggal'],['Name','Jenis'],['No_Blok','Blok']],
 planting:[['Kode_Pokok','Kode pokok'],['_c','Tahap'],['Tanggal','Tanggal'],['Blok','Blok'],['Row','Row (baris)'],['Pohon','Pohon']]};
A.pg=A.pg||{};
function cellTxt(c,o){const x=o[c[0]];if(c[0]==='Tanggal'||c[0]==='Survey_Dat')return x?ymdF(x):(c[0]==='Tanggal'?'tanpa tanggal':'–');if(c[3]==='ha')return x==null?'–':ha2(x);if(c[3]==='n0')return x==null||x===''?'–':n0(x);if(x==null||String(x).trim()==='')return'–';return String(x)}
function genTabel(a){const pane='p-tabel';if(needLayer(a,pane))return;
 const d=DK[a.id],rows=dkRows(a),area=d.kind==='poly',sid='gt_'+a.id,defs=TC[a.id];
 const objs=rows.map(r=>Object.assign({},r.p,{_i:r._i,_v:r.v,_c:PLLAB[r.c]||r.c,_in:area?r.v*gInfo(a,r).frac:null}));
 const cols=defs.map(c=>({k:c[0],t:c[1],num:!!c[2],sv:(c[0]==='Tanggal'||c[0]==='Survey_Dat')?(o=>o[c[0]]||''):undefined,f:o=>cellTxt(c,o)}));
 A.sort[sid]=A.sort[sid]||{k:defs[0][0],d:1};
 const sorted=A.u.sortRows(objs,A.sort[sid],cols),lim=A.pg[a.id]||200,shown=sorted.slice(0,lim);
 const sumC=k=>objs.reduce((s,o)=>s+(+o[k]||0),0);
 const foot=`<tr>${cols.map((c,j)=>j===0?`<td><b>Total</b></td>`:c.k==='_v'||c.k==='_in'?`<td class="n"><b>${ha2(sumC(c.k))}</b></td>`:j===1?`<td>${n0(objs.length)} row (baris)</td>`:'<td></td>').join('')}</tr>`;
 $(pane).innerHTML=`<div class="card full"><div class="card-h"><h4>Tabel data ${esc(a.name)} <small>(${isFlt(a)?'sesuai filter':'semua data'} · klik judul kolom = urutkan · klik baris = zoom)</small></h4><div class="card-tools"><button class="btn-mini" id="csvGt">⭳ Ekspor CSV</button></div></div><div class="tscroll">${A.u.tableHTML(sid,cols,shown,o=>'gf:'+a.id+':'+o._i,foot)}
 <div class="g-more" id="gtInfo">Menampilkan ${n0(shown.length)} dari ${n0(objs.length)} row (baris).${objs.length>shown.length?` <button type="button" class="btn-mini" id="gtMore">Tampilkan 200 row (baris) lagi</button>`:''}</div></div></div>`;
 A.u.wireSort($(pane),sid);$(pane).querySelectorAll('tr[data-hl]').forEach(r=>r.onkeydown=A.u.rowKeyHandler);
 const mo=$('gtMore');if(mo)mo.onclick=()=>{A.pg[a.id]=lim+200;A.renderTab()};
 $('csvGt').onclick=()=>A.u.csv([defs.map(c=>c[1])].concat(sorted.map(o=>defs.map(c=>{const x=o[c[0]];if(c[0]==='Tanggal'||c[0]==='Survey_Dat')return x?ymdF(x):'';if(c[3]==='ha')return x==null?'':(+x).toFixed(4);return x==null?'':x}))),`${a.id}_tabel_${A.u.stamp()}.csv`);
 A.dkTabel={id:a.id,n:objs.length,shown:shown.length,sumV:sumC('_v'),sumIn:sumC('_in')};A.u.markSel()}
// ---- sorotan peta dari grafik/tabel kegiatan ----
function hlRows(key,label,a,rows){const d=DK[a.id];const feats=d.kind==='poly'?rows.map(r=>r.ft):rows.slice(0,3000).map(r=>{const e=0.00003;return{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[[r.lon-e,r.lat-e],[r.lon+e,r.lat-e],[r.lon+e,r.lat+e],[r.lon-e,r.lat+e],[r.lon-e,r.lat-e]]]}}});A.setHL(key,label,feats)}
A.hlExt=key=>{
 if(key.startsWith('gd:')){const[,id,mode,k]=key.split(':');const a=ACT[id];if(!DK[id]||!dkReady(a))return true;
  const rows=dkRows(a).filter(r=>r.t&&(mode==='week'?wkStart(r.t):r.t)===k&&(id!=='planting'||r.c==='Planting'));hlRows(key,`${a.name} ${mode==='week'?'minggu mulai ':''}${ymdF(k)}`,a,rows);return true}
 if(key.startsWith('gf:')){const[,id,j]=key.split(':');const a=ACT[id];if(!DK[id]||!dkReady(a))return true;const r=dkRows(a)[+j];if(!r)return true;
  if(DK[id].kind==='pts'){A.clearHL();A.hl={key,label:a.name,n:1};A.u.markSel();Atlas.map.setView([r.lat,r.lon],19,{animate:false});setTimeout(()=>Atlas.showAttr([r.lat,r.lon],[{id:DK[id].lyr,hit:[{p:r.p}]}]),150)}
  else hlRows(key,`${a.name} #${r.p.OBJECTID}`,a,[r]);return true}
 return false};
// ---- pasang ke tab panel bawah ----
const dkIsLC=()=>K.dk==='lc';
A.TABS.tren=()=>{fillDk();dkIsLC()?A.LC.tren():genTren(ACT[K.dk])};
A.TABS.blok=()=>{fillDk();dkIsLC()?A.LC.blok():genBlok(ACT[K.dk])};
A.TABS.prod=()=>{fillDk();dkIsLC()?A.LC.prod():genProd(ACT[K.dk])};
A.TABS.tabel=()=>{fillDk();dkIsLC()?A.LC.tabel():genTabel(ACT[K.dk])};
function rngNote(pid,what){const a=ACT[K.dk];if(!rngOn(a))return;const P=$(pid);if(!P||P.querySelector('.rng-note'))return;const d=document.createElement('div');d.className='g-note rng-note';d.innerHTML=`${what} = progres bertanggal <b>${rngL()}</b> saja (penambahan periode). Progres kumulatif s.d. ${endL()}, % luas blok, dan sisa: tab <b>Per blok</b> &amp; <b>Laporan progres</b>.`;P.insertBefore(d,P.firstChild)}
['tren','tabel','prod'].forEach(t=>{const o=A.TABS[t],pid={tren:'p-tren',tabel:'p-tabel',prod:'p-prod'}[t],w={tren:'Grafik',tabel:'Tabel data',prod:'Alat &amp; operator'}[t];A.TABS[t]=()=>{o();rngNote(pid,w)}});
A.TABS.pb=()=>{fillDk();renderPB()};
// ---- satu tombol Reset untuk semua filter (menu kiri) ----
window.resetAllFilters=function(){Object.keys(K.gflt).forEach(id=>{const f=K.gflt[id];f.blok=f.peng=f.op=f.item=''});K.item=null;K.excl.clear();K.man={};K.hide={};syncLayers();
 if(window.resetLcFilters)window.resetLcFilters();if(window.DateRange)DateRange.clearRange();
 restoreAllLayers();if(K.sel&&ACT[K.sel]){const a=ACT[K.sel];applyMapFlt(a);lyBox(a);genStats(a)}
 if(Atlas.st.titik_tanam_realisasi&&Atlas.st.titik_tanam_realisasi.pts)Atlas.setPointFilter('titik_tanam_realisasi',tanamFlt);
 syncEyes();A.renderTab();if(window.UiState&&UiState.saveNow)UiState.saveNow()};
// ---- v9b: "Semua kegiatan per blok" — semua 45 blok; LC & Rumpukan = Σ Luas (semua kelas), proporsional per poligon (aturan kartu) ----
const PBA={cache:null,busy:false};
function pbaCompute(){const G=A.geo,res={};
 for(const id of ['lc','rumpukan']){
  const rows=id==='lc'?(A.lcs||[]).map(l=>({ft:l.f,v:+l.f.properties.Luas||0})):(Atlas.st.rumpukan&&Atlas.st.rumpukan.data?Atlas.st.rumpukan.data.features.map(ft=>({ft,v:+ft.properties.Luas||0})):null);
  if(!rows){res[id]=null;continue}
  const acc={},accIn={},o={full:0,in:0},fe=[];let tot=0,din=0,nd=0;
  rows.forEach(r=>{const M=G.toMulti(r.ft.geometry),ar=G.areaM2(M);if(!(ar>0))return;tot+=r.v;
   const I=G.clipX('intersection',M,A.batasM);const inBK=I?Math.min(1,G.areaM2(I)/ar):0;if(!I)nd++;din+=r.v*inBK;
   let s=0,si=0;const bb=G.bboxM(M);const e={t:r.ft.properties.Tanggal||'',a:{},ai:{},o:0,oi:0};fe.push(e);
   A.blocks.forEach(b=>{if(!G.bbHit(bb,b.bb))return;
    const X=G.clipX('intersection',M,b.M);if(X){const x=G.areaM2(X)/ar;if(x>1e-7){acc[b.i]=(acc[b.i]||0)+r.v*x;e.a[b.i]=r.v*x;s+=x}}
    if(I){const Y=G.clipX('intersection',I,b.M);if(Y){const y=G.areaM2(Y)/ar;if(y>1e-7){accIn[b.i]=(accIn[b.i]||0)+r.v*y;e.ai[b.i]=r.v*y;si+=y}}}});
   e.o=r.v*Math.max(0,1-s);e.oi=r.v*Math.max(0,inBK-si);o.full+=e.o;o.in+=e.oi});
  res[id]={acc,accIn,out:o.full,outIn:o.in,tot,din,nd,n:rows.length,fe}}
 return res}
function pbaEnsure(){const needR=!(Atlas.st.rumpukan&&Atlas.st.rumpukan.data);
 if(!needR){if(!PBA.cache)PBA.cache=pbaCompute();return true}
 if(!PBA.busy){PBA.busy=true;Atlas.ensure('rumpukan').then(()=>{PBA.busy=false;PBA.cache=pbaCompute();if(A.tab==='pb')renderPB()}).catch(()=>{PBA.busy=false})}
 return false}

function ketAll(){const F=K.F;return `<details class="ket"><summary>Keterangan angka</summary><p><b>Minggu ini</b> = Senin–Minggu minggu berjalan (zona Asia/Jakarta), dari kolom Tanggal, bukan field Code. Data terbaru ${K.P?ymdF(K.P.meta.tanggal_data):'–'}.</p><p><b>% Batas Kebun</b> = bagian di dalam Batas Kebun ÷ ${ha2(BKP())} ha (dalam/luar dibagi proporsional per poligon). LC dan Rumpukan tidak dijumlah.</p><p>Drain: Rencana Perimeter Drain berisi 2 poligon identik (OBJECTID 2 &amp; 336), dihitung sekali. STO – Stake Out Surveyor = jumlah titik saja. Titik tanam = titik unik (dedup 3 m); Plan = acuan, bukan target.</p></details>`}

function pbxH(v){return v==null?'<span class="dash" title="Memuat data…">…</span>':ha2(v)}
function pbxReady(){return !!(PBA.cache&&PBA.cache.lc&&PBA.cache.rumpukan)}
function pbExtra(){if(!pbxReady())return '<div class="g-note" id="pbLoad">Memuat data Rumpukan…</div>';if(pbOn())return '<div class="g-note" id="pbRecOff">Rekonsiliasi dengan kartu kegiatan hanya ditampilkan pada “Semua tanggal” (kartu = seluruh data).</div>';
 const C=PBA.cache,F=K.F,rows=pbRows(),S=k=>rows.reduce((t,r)=>t+(r[k]||0),0);
 const line=(lab,c,f)=>{const blk=S(c==='lc'?'lc_all':'rp_all'),blkIn=S(c==='lc'?'lc_batas':'rumpukan_batas');
  return `<tr><td>${lab}</td><td class="n"><b>${ha2(blk)}</b></td><td class="n">${ha2(C[c].out)}</td><td class="n"><b>${ha2(blk+C[c].out)}</b></td><td class="n">${ha2(f.real)}</td><td class="n">${ha2(blkIn)}</td><td class="n">${ha2(C[c].outIn)}</td><td class="n"><b>${ha2(blkIn+C[c].outIn)}</b></td><td class="n">${ha2(f.dalam)}</td><td class="n"><b>${nf((blkIn+C[c].outIn)/BKP()*100,1)}%</b></td><td class="n">${nf(f.pct,1)}%</td></tr>`};
 return `<div class="card" style="margin-top:10px"><div class="card-h"><h4>Rekonsiliasi dengan kartu kegiatan</h4></div><div class="tscroll"><table class="dt" id="pbRec"><thead><tr><th rowspan="2">Kegiatan</th><th class="n" colspan="4">Total Σ Luas (ha)</th><th class="n" colspan="4">Di dalam Batas Kebun (ha)</th><th class="n" colspan="2">% Batas Kebun</th></tr><tr><th class="n">Jumlah semua blok</th><th class="n">Di luar semua blok</th><th class="n">Total tab ini</th><th class="n">Kartu</th><th class="n">Jumlah semua blok</th><th class="n">Di luar semua blok</th><th class="n">Total tab ini</th><th class="n">Kartu</th><th class="n">Tab ini</th><th class="n">Kartu</th></tr></thead><tbody>${line('Land Clearing','lc',F.lc)}${line('Rumpukan (semua kelas)','rumpukan',F.rumpukan)}</tbody></table></div></div>`}
function ketPB(){const F=K.F;return `<details class="ket"><summary>Keterangan angka</summary>
<p><b>Semua 45 blok</b> ditampilkan, termasuk blok tanpa kegiatan, sehingga baris Total mencakup seluruh data.</p>
<p><b>LC (ha)</b> dan <b>Rumpukan (ha)</b> = Σ kolom Luas semua poligon (Rumpukan: semua kelas — Rumpukan, Maintenance Rumpukan, Timbun Rumpukan), termasuk bagian di luar Batas Kebun. Setiap poligon dibagi ke blok menurut proporsi geometrinya (UTM 48S), sehingga Total = angka besar kartu (LC 234,87 ha, Rumpukan 199,30 ha).</p>
<p><b>LC di dalam BK</b> dan <b>Rumpukan di dalam BK</b> = bagian Σ Luas yang berada di dalam Batas Kebun, dibagi dengan cara yang sama. Total = “Di dalam Batas Kebun” pada kartu (LC 233,73 ha, Rumpukan 198,83 ha).</p>
<p><b>% per blok</b> = luas di dalam BK pada blok itu ÷ luas blok di dalam Batas Kebun. “—” bila blok tidak punya Batas Kebun (bukan 0%). Untuk Rumpukan, % bisa lebih dari 100% bila kelas saling tumpang tindih.</p>
<p><b>% pada baris Total</b> = total di dalam BK ÷ ${ha2(BKP())} ha (luas Batas Kebun) = % pada kartu: LC 81,0%, Rumpukan 68,9%. Bagian kecil di luar semua blok (Rumpukan 0,02 ha) ikut dihitung pada baris Total; rinciannya di tabel “Rekonsiliasi dengan kartu kegiatan”.</p>
<p><b>Sebelumnya</b> tab ini memakai luas gabungan (union) di dalam Batas Kebun (LC 233,72 ha; Rumpukan hanya kelas Rumpukan 183,63 ha) dan hanya blok berkegiatan (32 blok), sehingga % Total LC 86,1% dan % Rumpukan 67,6%. Sekarang memakai basis kartu (Σ Luas proporsional) dan semua 45 blok.</p>
<p><b>Kolom lain (belum disamakan dengan kartu):</b> Jalan/Drain di tab ini = luas gabungan (union) poligon ∩ blok: realisasi Jalan 7,10 ha (kartu 7,11) dan Drain 5,48 ha (kartu 6,56; kartu Drain memakai Σ Luas atribut, bukan luas gabungan). Titik tanam per blok: Planting 12.322 (kartu 12.326 titik unik) dan Titik plan 21.524 (kartu 21.595) — selisihnya titik di luar semua blok. STO 4.592 sama dengan kartu.</p>
<p><b>Minggu ini</b> = Senin–Minggu minggu berjalan (zona Asia/Jakarta), dari kolom Tanggal, bukan field Code. Data terbaru ${K.P?ymdF(K.P.meta.tanggal_data):'–'}.</p>
<p>Drain: Rencana Perimeter Drain berisi 2 poligon identik (OBJECTID 2 &amp; 336), dihitung sekali. STO – Stake Out Surveyor = jumlah titik saja. Titik tanam = titik unik (dedup 3 m); Plan = acuan, bukan target. LC dan Rumpukan tidak dijumlah.</p>
<p>Tabel ini memakai seluruh data (tidak mengikuti filter); rincian per kegiatan yang mengikuti filter ada di tab “Per blok”.</p></details>`}
boot();
})();
