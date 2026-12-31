
const helm=()=>`<svg class="helm" viewBox="0 0 679 675"><g class="spin" fill="#10294f"><circle cx="341" cy="337" r="215" fill="none" stroke="#10294f" stroke-width="34"/>${[0,45,90,135,180,225,270,315].map(a=>`<g transform="rotate(${a} 341 337)"><rect x="317" y="6" width="48" height="88" rx="22"/><rect x="329" y="85" width="24" height="35"/></g>`).join('')}</g><clipPath id="cp"><circle cx="341" cy="337" r="228"/></clipPath><image href="${LOGO}" width="679" height="675" clip-path="url(#cp)"/></svg>`;
const waves=c=>[1,2].map(()=>`<svg class="wave" viewBox="0 0 1200 80" preserveAspectRatio="none"><path fill="${c}" d="M0 40${'q75-35 150 0t150 0'.repeat(4)}V80H0Z"/></svg>`).join('');

let hide=true;try{hide=localStorage.getItem('sikeu-sensor')!=='0'}catch(e){}
function toggleSensor(){hide=!hide;try{localStorage.setItem('sikeu-sensor',hide?'1':'0')}catch(e){}lastKey='';renderAll()}

function seaBanner(){const b=computeBalances(),j=new Date().getHours();
return `<div class="sea"><div class="deco">${helm().replace('id="cp"','id="cp2"').replace('#cp)','#cp2)')}</div>
<div style="font-size:13px">Selamat ${j<11?'pagi':j<15?'siang':j<18?'sore':'malam'}, ${state.role==='admin'?'Bendahara':'Anggota'}. Total saldo kas HMP MPLM</div>
<div class="big money">${formatRupiah(b.totalBalance)}</div>
<div style="font-size:12px;opacity:.95">Iuran kas HMP MPLM: <b data-open>${formatRupiah(DUES_NOMINAL)}</b> per anggota / bulan</div>
<div class="flex flex-wrap gap-2">${state.role==='admin'?'<button onclick="openTxModal()">Catat transaksi</button><button onclick="openScanModal()">Pindai nota</button>':''}<button onclick="setPage('dues')">Lihat iuran</button><button onclick="setPage('lpj')">Buka LPJ</button></div>
<svg class="ship" viewBox="0 0 110 60"><path fill="#fff" d="M4 34h102L90 56H20z"/><path fill="#bae6fd" d="M28 20h44v14H28zM40 8h20v12H40z"/><path fill="#F97316" d="M62 2h9v18h-9z"/></svg>${waves('#7dd3fc')}</div>`}

function categoryPanel(){const s={};state.transactions.filter(t=>t.type==='expense').forEach(t=>s[t.category]=(s[t.category]||0)+t.amount);
const a=Object.entries(s).sort((x,y)=>y[1]-x[1]),max=a[0]?a[0][1]:1;
return `<div class="${getCardClass()} p-5"><h3 class="font-extrabold text-navy">Ke mana uang kas dipakai</h3>${a.map(([n,v])=>`<div class="cat"><span>${n}</span><span class="money">${formatRupiah(v)}</span></div><div class="h-2.5 rounded-full bg-sky-100 overflow-hidden"><div class="h-full rounded-full" style="width:${v/max*100}%;background:linear-gradient(90deg,#0B4A7A,#38BDF8)"></div></div>`).join('')||'<p class="text-xs text-muted mt-2">Belum ada pengeluaran. Catat transaksi untuk melihat rinciannya.</p>'}</div>`}

const RP=/[+-]?Rp\s?\d[\d.]*/g;
function mask(root){if(!hide)return;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(n.parentNode.closest('textarea,script,[data-open]'))continue;const t=n.nodeValue.replace(RP,'Rp ••••••');if(t!==n.nodeValue)n.nodeValue=t}}
['viewport-root','toast-container'].forEach(id=>{const e=document.getElementById(id);new MutationObserver(()=>mask(e)).observe(e,{childList:true,subtree:true})});

let lastKey='';
function decorate(){const root=document.getElementById('viewport-root'),key=state.page+state.concept+state.viewport,fresh=key!==lastKey;lastKey=key;
root.classList.toggle('anim',fresh);document.body.classList.toggle('sensor',hide);
document.getElementById('eyefab').textContent=hide?'👁 Tampilkan saldo':'🙈 Sembunyikan saldo';
mask(root);
root.querySelectorAll('.money').forEach(el=>{if(!/text-[234]xl|big/.test(el.className)||!el.textContent.includes("Rp"))return;
const end=el.textContent.trim();
if(fresh&&!hide&&/^Rp [\d.]+$/.test(end)){const v=+end.replace(/\D/g,''),t0=performance.now();(function f(t){const p=Math.min(1,Math.max(0,(t-t0)/1100));el.firstChild.nodeValue=formatRupiah(Math.round(v*(1-(1-p)**3)));if(p<1)requestAnimationFrame(f)})(t0)}
el.insertAdjacentHTML('beforeend',`<button class="eye" onclick="toggleSensor()" aria-label="${hide?'Tampilkan':'Sembunyikan'} nominal">${hide?'Lihat':'Tutup'}</button>`)})}

const baseRender=renderAll;renderAll=function(){baseRender();decorate()};
if(window.Chart)Chart.defaults.animation={duration:1400,easing:'easeOutQuart',delay:c=>c.type==='data'?c.dataIndex*160:0};
document.body.insertAdjacentHTML('beforeend',`<button id="eyefab" class="no-print" onclick="toggleSensor()"></button><div id="intro">${helm()}<b>SIKEU Maritim</b>${waves('#0B4A7A')}</div>`);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('button'))return;const r=document.createElement('i');r.className='rip';r.style.left=e.clientX+'px';r.style.top=e.clientY+'px';document.body.append(r);setTimeout(()=>r.remove(),600)});
let done=false;function endIntro(){if(done)return;done=true;const i=document.getElementById('intro');i.classList.add('out');lastKey='';renderAll();setTimeout(()=>i.remove(),1000)}
document.getElementById('intro').onclick=endIntro;
window.addEventListener('load',()=>setTimeout(endIntro,3300));
let was;window.addEventListener('beforeprint',()=>{was=hide;hide=false;renderAll()});window.addEventListener('afterprint',()=>{hide=was;renderAll()});


document.addEventListener('click',e=>{
const b=e.target.closest(
'[data-concept-btn],[data-role-btn],[data-view-btn]');
if(!b)return;
const d=b.dataset;
if(d.conceptBtn)setConcept(d.conceptBtn);
else if(d.roleBtn)setRole(d.roleBtn);
else setViewport(d.viewBtn);
});
