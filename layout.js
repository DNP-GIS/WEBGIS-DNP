// Tata letak v8 "Glass" (preview redesign): peta penuh layar, rail ikon, panel kaca yang bisa dilipat.
// Semua panel DEFAULT tertutup. Hanya tinggi panel analitik & status "Cari kode" yang diingat (kunci dnp_v8_ui).
// Tidak menyimpan kredensial. API window.Layout tetap kompatibel (dipakai kegiatan.js).
(function(){
'use strict';
const KEY='dnp_v8_ui';
const $=id=>document.getElementById(id);
const mq=window.matchMedia('(max-width:760px)');
const mobile=()=>mq.matches;
const B=document.body,root=document.documentElement;
const S={panel:false,legend:false,bm:false,dock:false,dockMax:false,fullmap:false,cari:false,dockH:Math.round(Math.min(420,Math.max(300,(window.innerHeight||900)*0.42)))};
const LEFT=['panel','bm'],RIGHT=['legend'],SHEETS=['panel','bm','legend','dock'];
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s&&typeof s.dockH==='number')S.dockH=s.dockH;}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify({v:1,dockH:S.dockH,cari:S.cari}))}catch(e){}}
function clamp(n,a,b){return Math.max(a,Math.min(b,n))}
let applying=false;

function open(name,opts){
 opts=opts||{};
 if(!(name in S))return;
 if(!opts.keep){
  if(mobile()){SHEETS.forEach(k=>{if(k!==name)S[k]=false})}
  else if(LEFT.includes(name))LEFT.forEach(k=>{if(k!==name)S[k]=false});
  else if(RIGHT.includes(name))RIGHT.forEach(k=>{if(k!==name)S[k]=false});
 }
 S[name]=true;S.fullmap=false;
 if(name==='dock'&&!mobile())S.dockMax=!!S.dockMax;
 apply();
 if(name==='bm'&&!opts.keep){const bb=document.querySelector('#bmCtl .bm-btn'),bp=$('bmPanel');if(bb&&bp&&bp.hidden)setTimeout(()=>bb.click(),30)}
}
function close(name){if(name in S){S[name]=false;if(name==='dock')S.dockMax=false;apply()}}
function toggle(name){S[name]?close(name):open(name)}
function closeAll(){['panel','legend','bm','dock'].forEach(k=>S[k]=false);S.dockMax=false;apply()}

function measure(){
 const kw=$('kpiWrap');
 const h=(S.kpi&&kw&&!mobile())?Math.ceil(kw.getBoundingClientRect().height)+10:0;
 root.style.setProperty('--kpiH',h+'px');
 root.style.setProperty('--dockh',clamp(S.dockH,180,Math.max(200,innerHeight-140))+'px');
 try{if(window.Atlas&&Atlas.fitLegend)Atlas.fitLegend()}catch(e){}
}
function apply(){
 applying=true;
 const c=(k,v)=>B.classList.toggle(k,!!v);
 c('ui-panel',S.panel);c('ui-legend',S.legend);c('ui-bm',S.bm);
 c('dock-open',S.dock);c('dock-max',S.dock&&S.dockMax);c('fullmap',S.fullmap);
 c('ui-sheet',mobile()&&(S.panel||S.legend||S.bm||S.dock));
 const p=$('panel');if(p)p.classList.toggle('open',!!S.panel);
 const pr=(id,v)=>{const e=$(id);if(e)e.setAttribute('aria-pressed',String(!!v))};
 const tg=$('toggle');if(tg){tg.setAttribute('aria-expanded',String(!!S.panel));tg.classList.toggle('on',!!S.panel)}
 [['railLegend','legend'],['railKpi','kpi'],['railDock','dock'],['railBm','bm']].forEach(([id,k])=>{pr(id,S[k]);const e=$(id);if(e)e.classList.toggle('on',!!S[k])});
 pr('fullMapBtn',S.fullmap);
 const km=$('kpiMini');if(km)km.setAttribute('aria-expanded',String(!!S.kpi));
 const dt=$('dockToggle');if(dt)dt.setAttribute('aria-expanded',String(!!S.dock));
 const dm=$('dockMax');if(dm)dm.setAttribute('aria-pressed',String(!!(S.dock&&S.dockMax)));
 const cari=$('secCari');if(cari)cari.open=!!S.cari;
 const bd=$('panelBackdrop');if(bd){const show=mobile()&&(S.panel||S.legend||S.bm||S.dock);bd.classList.toggle('show',show);bd.hidden=!show}
 measure();
 applying=false;
 setTimeout(()=>{measure();try{if(window.Atlas&&Atlas.map)Atlas.map.invalidateSize({pan:false})}catch(e){}},60);
}

// API lama (kegiatan.js, tes)
function setCollapsed(v){v?close('panel'):open('panel')}
function setSheet(v){v?open('panel'):close('panel')}
function setDockOpen(v){v?open('dock'):close('dock')}
function setDockMax(v){S.dockMax=!!v;if(v){S.dock=true;S.fullmap=false}apply()}
function setFullMap(v){if(v){closeAll();S.fullmap=true;apply()}else{S.fullmap=false;apply()}}
function setSide(){/* v8: lebar panel tetap */}
function setDockH(px){S.dockH=clamp(Math.round(px),180,Math.max(200,innerHeight-140));S.dock=true;S.dockMax=false;apply();save()}

// ---------- topbar: pilih kegiatan ----------
function actName(c){const b=c.querySelector('.act-h b');return b?b.textContent.trim():c.dataset.act}
function fillActs(){
 const sel=$('topAct');if(!sel)return;
 const cards=[...document.querySelectorAll('#actList .act[data-act]')];
 if(!cards.length)return;
 const sig=cards.map(c=>c.dataset.act).join(',');
 if(sel.dataset.sig!==sig){
  sel.dataset.sig=sig;
  sel.innerHTML='<option value="">Semua kegiatan</option>'+cards.map(c=>`<option value="${c.dataset.act}">${actName(c).replace(/[<>&"]/g,'')}</option>`).join('');
 }
 const cur=document.querySelector('#actList .act.sel');
 const v=cur?cur.dataset.act:'';
 if(sel.value!==v)sel.value=v;
}
function bindTop(){
 const sel=$('topAct');
 if(sel)sel.addEventListener('change',()=>{
  const v=sel.value;
  if(!v){const back=$('actBack');if(back&&back.offsetParent!==null)back.click();else{const cur=document.querySelector('#actList .act.sel');if(cur)cur.click()}return}
  const c=document.querySelector('#actList .act[data-act="'+v+'"]');
  if(c&&!c.classList.contains('sel'))c.click();
  open('panel');
 });
 const host=$('topDateHost');
 if(host&&window.DateRange&&!host.dataset.mounted){host.dataset.mounted='1';DateRange.mount(host,{variant:'top'})}
 const al=$('actList');
 if(al&&window.MutationObserver)new MutationObserver(()=>{fillActs();syncMini()}).observe(al,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 const st=$('strip');
 if(st&&window.MutationObserver)new MutationObserver(()=>{syncMini();if(S.kpi)measure()}).observe(st,{childList:true,subtree:true,characterData:true});
 fillActs();syncMini();
}
function syncMini(){
 const it=document.querySelector('#strip .strip-item[data-act="lc"]');if(!it)return;
 const v=it.querySelector('.val'),p=it.querySelector('.pct');
 const kv=$('kmV'),kp=$('kmP');
 if(kv&&v)kv.textContent=v.textContent.replace(/ha$/,' ha');
 if(kp&&p)kp.textContent=p.textContent;
 const lu=$('lastUpd'),ku=$('kpiUpd');if(lu&&ku&&ku.textContent!==lu.textContent)ku.textContent=lu.textContent;
}

// ---------- rail ----------
function visible(el){return !!(el&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden')}
function focusFilter(){
 open('panel');
 if(!document.querySelector('#actList .act.sel')){const c=document.querySelector('#actList .act[data-act="lc"]')||document.querySelector('#actList .act');if(c)c.click()}
 setTimeout(()=>{const t=[$('gDateHost'),$('fDateHost')].find(visible);if(t){const sec=t.closest('.filters,.g-flt,section,div')||t;sec.scrollIntoView({block:'start',behavior:'smooth'})}},120);
}
function resetAll(){
 if(window.resetAllFilters){window.resetAllFilters();return}
 const b=[$('gReset'),$('reset')].find(visible);
 if(b){b.click();return}
 if(window.DateRange)DateRange.clearRange();
}
function bind(){
 const on=(id,fn)=>{const e=$(id);if(e)e.onclick=fn};
 on('toggle',()=>toggle('panel'));
 on('panelClose',()=>close('panel'));
 on('railLegend',()=>toggle('legend'));
 on('railFilter',focusFilter);
 on('railKpi',()=>toggle('kpi'));
 on('kpiMini',()=>toggle('kpi'));
 on('kpiClose',()=>close('kpi'));
 on('railDock',()=>toggle('dock'));
 on('railBm',()=>toggle('bm'));
 on('railReset',resetAll);
 on('fullMapBtn',()=>setFullMap(!S.fullmap));
 const bd=$('panelBackdrop');if(bd)bd.onclick=()=>{['panel','legend','bm','dock'].forEach(k=>S[k]=false);apply()};
 const dm=$('dockMax');if(dm)dm.onclick=()=>setDockMax(!(S.dock&&S.dockMax));
 const cari=$('secCari');if(cari)cari.addEventListener('toggle',()=>{if(applying)return;S.cari=cari.open;save()});
 // tombol tutup di dalam legenda (judul) -> tutup panel legenda
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(document.querySelector('.dr.is-open'))return;
  // v8: Escape hanya keluar dari mode fokus peta (Escape lain tetap dipakai popup/sorotan)
  if(S.fullmap)setFullMap(false);
 });
 // basemap: tutup panel ikon saat pilihan dibuat di HP
 const bm=$('bmCtl');if(bm)bm.addEventListener('change',()=>{if(mobile())setTimeout(()=>close('bm'),250)});
 // dock resize (atas panel analitik)
 const rz=$('dockResize');
 if(rz)rz.addEventListener('pointerdown',e=>{
  if(mobile())return;e.preventDefault();try{rz.setPointerCapture(e.pointerId)}catch(err){}
  const y0=e.clientY,h0=S.dockH;
  const mv=ev=>{S.dockH=clamp(h0-(ev.clientY-y0),180,Math.max(200,innerHeight-140));measure()};
  const up=()=>{rz.removeEventListener('pointermove',mv);rz.removeEventListener('pointerup',up);save();apply()};
  rz.addEventListener('pointermove',mv);rz.addEventListener('pointerup',up);
 });
 // analytics.js / kegiatan.js mengubah kelas dock-open langsung -> sinkronkan
 if(window.MutationObserver)new MutationObserver(()=>{
  if(applying)return;
  const d=B.classList.contains('dock-open');
  if(d!==S.dock){if(d)open('dock');else{S.dock=false;S.dockMax=false;apply()}}
 }).observe(B,{attributes:true,attributeFilter:['class']});
 // analytics.js menutup sheet #panel di HP setelah klik baris -> sinkronkan
 const p=$('panel');
 if(p&&window.MutationObserver)new MutationObserver(()=>{if(applying)return;const o=p.classList.contains('open');if(o!==S.panel){S.panel=o;apply()}}).observe(p,{attributes:true,attributeFilter:['class']});
 // peta diklik di HP -> tutup sheet
 try{if(window.Atlas&&Atlas.map)Atlas.map.on('click',()=>{if(mobile()&&(S.panel||S.bm)){S.panel=false;S.bm=false;apply()}})}catch(e){}
 if(mq.addEventListener)mq.addEventListener('change',()=>apply());
 window.addEventListener('resize',measure);
}

// Default v8: semua panel tertutup (analytics.js membuka dock saat start; kita tutup).
B.classList.remove('dock-open','collapsed');
bind();bindTop();
document.addEventListener('kegiatan:ready',()=>{fillActs();syncMini()});
apply();

window.Layout={setCollapsed,setDockOpen,setDockMax,setFullMap,setSide,setDockH,setSheet,apply,save,get state(){return Object.assign({},S)}};
window.UI={open,close,toggle,closeAll,get state(){return Object.assign({},S)}};
})();
