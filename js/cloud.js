// Login, hak akses, dan penyimpanan data ke Supabase
const sb = window.supabase.createClient(CONFIG.url, CONFIG.key, { auth: { storage: sessionStorage } });
const $ = id => document.getElementById(id);
const version = {}, saved = {};
let ready = false, loggedIn = false, queue = Promise.resolve();

// Cegah penyisipan kode (XSS): ganti karakter berbahaya pada semua teks data
const SAFE = { '<': '‹', '>': '›', '"': '”', "'": '’', '`': '’', '\\': '/' };
function clean(v) {
  if (typeof v === 'string') return v.replace(/[<>"'`\\]/g, c => SAFE[c]);
  if (v && typeof v === 'object') for (const k in v) v[k] = clean(v[k]);
  return v;
}
const render = renderAll;
renderAll = () => { ['transactions', 'members', 'categories'].forEach(k => clean(state[k])); document.body.classList.toggle('readonly', state.role !== 'admin'); render(); };
// Sembunyikan tombol edit untuk yang bukan admin
document.head.insertAdjacentHTML('beforeend', `<style>
.readonly [onclick*="openScanModal"], .readonly [onclick*="openTxModal"],
.readonly [onclick*="openCategoryModal"], .readonly [onclick*="deleteTx"] { display: none !important; }
.readonly [onclick*="toggleMemberDues"] { pointer-events: none; }
</style>`);
setRole = () => {}; // peran hanya ditentukan database

// Nomor WA disimpan terpisah dan hanya bisa dibaca admin
const pack = () => ({
  kas: { transactions: state.transactions, categories: state.categories, members: state.members.map(({ phone, ...m }) => m) },
  kontak: Object.fromEntries(state.members.map(m => [m.id, m.phone]))
});

function save() {
  if (!ready || state.role !== 'admin') return;
  queue = queue.then(async () => {
    const now = pack();
    for (const id in now) {
      const json = JSON.stringify(now[id]);
      if (!ready || json === saved[id]) continue;
      const { data, error } = await sb.from('app_state').update({ data: JSON.parse(json), version: version[id] + 1 })
        .eq('id', id).eq('version', version[id]).select('version');
      if (error) { showToast('Belum tersimpan. Periksa koneksi internet.', 'info'); return; }
      if (!data.length) { ready = false; alert('Data diubah dari perangkat lain. Halaman dimuat ulang, ulangi perubahan terakhir.'); location.reload(); return; }
      version[id]++; saved[id] = json;
    }
  }).catch(console.error);
}

async function load() {
  const { data: { session } } = await sb.auth.getSession();
  loggedIn = !!session; // tanpa login = pengunjung, hanya melihat
  const profile = session ? await sb.from('profiles').select('role').eq('id', session.user.id).single() : { data: { role: 'member' } };
  const rows = await sb.from('app_state').select('id,data,version');
  if (profile.error || rows.error || !rows.data.length) { $('msg').textContent = 'Data gagal dimuat. Cek schema.sql sudah dijalankan.'; return; }
  const got = {};
  rows.data.forEach(r => { got[r.id] = r.data; version[r.id] = r.version; });
  const kas = got.kas || {}, kontak = got.kontak || {};
  state.role = profile.data.role === 'admin' ? 'admin' : 'member';
  state.transactions = kas.transactions || [];
  state.members = (kas.members || []).map(m => ({ ...m, paid: m.paid || {}, phone: kontak[m.id] || '' }));
  if (kas.categories) state.categories = kas.categories;
  state.nextTxId = Math.max(0, ...state.transactions.map(t => t.id)) + 1;
  state.nextMemberId = Math.max(0, ...state.members.map(m => m.id)) + 1;
  $('login').hidden = true;
  renderAll();
  const now = pack(); for (const id in now) saved[id] = JSON.stringify(now[id]);
  ready = true;
  accountBar();
}

function accountBar() {
  const bar = $('akun'); bar.hidden = false; bar.textContent = '';
  const add = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; bar.append(b); };
  if (state.role === 'admin') {
    add('+ Anggota', () => {
      const name = prompt('Nama anggota'); if (!name) return;
      state.members.push({ id: state.nextMemberId++, name, nim: prompt('NIM') || '', divisi: prompt('Divisi') || '', phone: prompt('No. WA (contoh 62812...)') || '', paid: {} });
      renderAll();
    });
    add('− Anggota', () => {
      const nim = prompt('NIM anggota yang dihapus'); if (!nim) return;
      const m = state.members.find(x => x.nim === nim);
      if (m && confirm('Hapus ' + m.name + '?')) { state.members = state.members.filter(x => x !== m); renderAll(); }
    });
  }
  if (loggedIn) add('Keluar', logout);
  else add('Login Bendahara', () => { $('login').hidden = false; });
}

async function logout() { await queue; await sb.auth.signOut(); location.reload(); }

$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('msg').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('email').value, password: $('pass').value });
  if (error) $('msg').textContent = 'Gagal masuk: ' + error.message;
  else { $('pass').value = ''; load(); }
});

// Keluar otomatis setelah 15 menit tanpa aktivitas
let idle;
const touch = () => { clearTimeout(idle); idle = setTimeout(() => { if (loggedIn) logout(); }, 15 * 60 * 1000); };
['pointerdown', 'keydown', 'scroll'].forEach(ev => addEventListener(ev, touch, true));
touch();
const back = document.createElement('button');
back.type = 'button'; back.textContent = 'Kembali, lihat saja';
back.onclick = () => { $('login').hidden = true; };
$('login-form').append(back);
setInterval(save, 1500);
load();
