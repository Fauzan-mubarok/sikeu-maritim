
    // =========================================================
    // 1. INLINE SVG LOGO KEMUDI KAPAL MPLM (SHARED COMPONENT)
    // =========================================================
    function getLogoSVG(size = 40) {
      return `<img src="${LOGO}" alt="Logo HMP MPLM" width="${size}" height="${size}" class="shrink-0" style="border-radius:22%">`;
    }

    // =========================================================
    // 2. DATA SIMULASI & STATE APLIKASI
    // =========================================================
    const INITIAL_CATEGORIES = [
      'Kas Rutin',
      'Kemahasiswaan',
      'Pelabuhan & Field Trip',
      'Seminar Maritim',
      'Kesekretariatan',
      'Usaha Dana (Danus)',
      'Operasional',
    ];

    const INITIAL_TRANSACTIONS = [];

    // Saldo awal sebelum Desember agar total saldo akhir tepat Rp 6.850.000
    // Masuk Des: 2.500.000 + 320.000 + 1.500.000 + 480.000 = 4.800.000
    // Keluar Des: 450.000 + 280.000 + 650.000 + 170.000 + 900.000 = 2.450.000
    // Net Des: +2.350.000 => Saldo Awal = 4.500.000 => Total = 6.850.000
    const OPENING_BALANCE_CASH = 1250000;
    const OPENING_BALANCE_BANK = 3250000;
    const DUES_NOMINAL = 10000;

    const INITIAL_MEMBERS = [];

    const state = {
      concept: 'A', // 'A' Kemudi Command | 'B' Horizon Pelabuhan | 'C' Manifesto Clean
      role: 'admin', // 'admin' | 'member'
      viewport: 'desktop', // 'desktop' | 'mobile'
      page: 'dashboard', // 'dashboard' | 'transactions' | 'dues' | 'lpj'
      categories: [...INITIAL_CATEGORIES],
      transactions: INITIAL_TRANSACTIONS.map(t => ({ ...t })),
      members: INITIAL_MEMBERS.map(m => ({ ...m, paid: { ...m.paid } })),
      // Filters
      txFilterType: 'all',
      txFilterCategory: 'all',
      txSearch: '',
      duesMonth: 'Desember 2026',
      duesFilterStatus: 'all',
      duesSearch: '',
      lpjPeriod: 'Desember 2026',
      lpjCategory: 'all',
      nextTxId: 10,
      nextMemberId: 17,
    };

    let cashflowChartInstance = null;

    // =========================================================
    // 3. HELPER FUNCTIONS
    // =========================================================
    function formatRupiah(num) {
      const prefix = num < 0 ? '-Rp ' : 'Rp ';
      return prefix + Math.abs(Math.round(num)).toLocaleString('id-ID');
    }

    function formatDateID(dateStr) {
      if (!dateStr) return '-';
      const d = new Date(dateStr + 'T00:00:00');
      return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    function computeBalances() {
      let cashIn = 0, cashOut = 0, bankIn = 0, bankOut = 0;
      let monthIn = 0, monthOut = 0;
      state.transactions.forEach(tx => {
        if (tx.wallet === 'Kas Tunai') {
          if (tx.type === 'income') cashIn += tx.amount;
          else cashOut += tx.amount;
        } else {
          if (tx.type === 'income') bankIn += tx.amount;
          else bankOut += tx.amount;
        }
        if (tx.date.startsWith('2026-12')) {
          if (tx.type === 'income') monthIn += tx.amount;
          else monthOut += tx.amount;
        }
      });
      const cashBalance = OPENING_BALANCE_CASH + cashIn - cashOut;
      const bankBalance = OPENING_BALANCE_BANK + bankIn - bankOut;
      const totalBalance = cashBalance + bankBalance;
      return { cashBalance, bankBalance, totalBalance, monthIn, monthOut };
    }

    function showToast(msg, type = 'success') {
      const container = document.getElementById('toast-container');
      const colors = {
        success: 'bg-navy text-white border-sky-400/50',
        info: 'bg-sky-700 text-white border-sky-300/50',
        warning: 'bg-amber-600 text-white border-amber-300/50',
        danger: 'bg-rose-600 text-white border-rose-300/50',
      };
      const icons = {
        success: 'check-circle-2',
        info: 'info',
        warning: 'alert-triangle',
        danger: 'trash-2',
      };
      const el = document.createElement('div');
      el.className = `toast-anim pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-xl text-xs font-semibold ${colors[type] || colors.success}`;
      el.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0"></i><span>${msg}</span>`;
      container.appendChild(el);
      lucide.createIcons();
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s ease';
        setTimeout(() => el.remove(), 260);
      }, 2800);
    }

    function copyTextFallback(text, successMsg = 'Teks berhasil disalin ke clipboard!') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        showToast(successMsg, 'success');
      } catch (e) {
        showToast('Gagal menyalin otomatis, silakan blok & salin manual.', 'warning');
      }
      document.body.removeChild(textarea);
    }

    function getRadiusClass() {
      if (state.concept === 'A') return 'rounded-xl';
      if (state.concept === 'B') return 'rounded-2xl';
      return 'rounded-lg';
    }

    function getCardClass() {
      if (state.concept === 'A') return 'bg-white rounded-xl border border-[#DCE8F2] shadow-sm';
      if (state.concept === 'B') return 'bg-white rounded-2xl border border-sky-100 shadow-md shadow-sky-900/5';
      return 'bg-white rounded-lg border border-sky-200 shadow-none';
    }

    const NAV_ITEMS = [
      { id: 'dashboard', label: 'Ringkasan', icon: 'layout-dashboard' },
      { id: 'transactions', label: 'Transaksi & Scan', icon: 'receipt' },
      { id: 'dues', label: 'Iuran Kas', icon: 'users' },
      { id: 'lpj', label: 'Cetak LPJ & WA', icon: 'file-text' },
    ];

    // =========================================================
    // 4. CONTROLLER FUNCTIONS (SWITCHERS)
    // =========================================================
    function setConcept(c) {
      state.concept = c;
      renderAll();
      const names = { A: 'A. Kemudi Command', B: 'B. Horizon Pelabuhan', C: 'C. Manifesto Clean' };
      showToast(`Konsep aktif: ${names[c]}`, 'info');
    }

    function setRole(r) {
      state.role = r;
      renderAll();
      showToast(r === 'admin' ? 'Beralih ke Admin Bendahara (Akses Penuh)' : 'Beralih ke Anggota (Mode Transparansi Read-Only)', 'info');
    }

    function setViewport(v) {
      state.viewport = v;
      renderAll();
    }

    function setPage(p) {
      state.page = p;
      renderAll();
      const scrollTarget = state.viewport === 'mobile' ? document.querySelector('.mobile-sim-scroll') : window;
      if (scrollTarget && scrollTarget.scrollTo) {
        scrollTarget.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    function updatePrototypeBar() {
      document.querySelectorAll('.concept-btn').forEach(btn => {
        const active = btn.dataset.conceptBtn === state.concept;
        btn.className = `concept-btn px-2.5 py-1.5 rounded-md font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
          active ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-300 hover:text-white hover:bg-white/10'
        }`;
      });
      document.querySelectorAll('.role-btn').forEach(btn => {
        const active = btn.dataset.roleBtn === state.role;
        btn.className = `role-btn px-2 py-1 rounded-md font-medium transition-all flex items-center gap-1 whitespace-nowrap ${
          active ? (state.role === 'admin' ? 'bg-flame text-white' : 'bg-emerald-500 text-white') : 'text-slate-300 hover:text-white'
        }`;
      });
      document.querySelectorAll('.view-btn').forEach(btn => {
        const active = btn.dataset.viewBtn === state.viewport;
        btn.className = `view-btn px-2 py-1 rounded-md font-medium transition-all flex items-center gap-1 ${
          active ? 'bg-white text-navy font-semibold' : 'text-slate-300 hover:text-white'
        }`;
      });
    }

    // =========================================================
    // 5. RENDER LAYOUT SHELL (KONSEP A / B / C)
    // =========================================================
    function renderAll() {
      updatePrototypeBar();
      const root = document.getElementById('viewport-root');
      const isSimMobile = state.viewport === 'mobile';

      const innerContent = buildShellHTML(isSimMobile);

      if (isSimMobile) {
        root.innerHTML = `
          <div class="mobile-sim-wrapper">
            <div class="mobile-sim-frame">
              <div class="mobile-sim-notch"><div class="mobile-sim-pill"></div></div>
              <div class="mobile-sim-scroll flex flex-col">
                ${innerContent}
              </div>
            </div>
          </div>
        `;
      } else {
        root.innerHTML = innerContent;
      }

      lucide.createIcons();

      if (state.page === 'dashboard') {
        initCashflowChart();
      }
    }

    function buildReadOnlyBadge() {
      if (state.role === 'admin') return '';
      return `
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-100 text-navy border border-sky-200 text-[11px] font-semibold">
          <i data-lucide="eye" class="w-3.5 h-3.5 text-sky-600"></i>
          Mode Transparansi Publik • Hanya Lihat
        </span>
      `;
    }

    function buildShellHTML(isSimMobile) {
      const pageContent = buildPageContent(isSimMobile);
      const radius = getRadiusClass();

      // ---------------------------------------------------------
      // KONSEP A: KEMUDI COMMAND (Sidebar Kiri Deep Navy)
      // ---------------------------------------------------------
      if (state.concept === 'A') {
        const navDesktop = NAV_ITEMS.map(item => {
          const active = state.page === item.id;
          return `
            <button onclick="setPage('${item.id}')" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              active
                ? 'bg-sky-400/15 text-sky-300 border-l-4 border-[#38BDF8] shadow-inner'
                : 'text-slate-300 hover:bg-white/5 hover:text-white border-l-4 border-transparent'
            }">
              <i data-lucide="${item.icon}" class="w-4 h-4 shrink-0"></i>
              <span>${item.label}</span>
            </button>
          `;
        }).join('');

        const bottomNavMobile = `
          <nav id="mobile-bottom-nav" class="no-print sticky bottom-0 z-30 bg-[#071E3D] text-white border-t border-white/10 px-2 py-1.5 grid grid-cols-4 gap-1 ${isSimMobile ? '' : 'md:hidden'}">
            ${NAV_ITEMS.map(item => {
              const active = state.page === item.id;
              return `
                <button onclick="setPage('${item.id}')" class="flex flex-col items-center gap-0.5 py-1 rounded-lg text-[10px] font-semibold ${active ? 'text-[#38BDF8] bg-white/10' : 'text-slate-300'}">
                  <i data-lucide="${item.icon}" class="w-4 h-4"></i>
                  <span class="truncate max-w-full">${item.label.split(' ')[0]}</span>
                </button>
              `;
            }).join('')}
          </nav>
        `;

        return `
          <div class="min-h-[calc(100vh-52px)] flex ${isSimMobile ? 'flex-col' : 'flex-col md:flex-row'} bg-[#F4F8FC]">
            <!-- Sidebar Kiri Tetap Deep Navy -->
            <aside id="app-sidebar" class="no-print ${isSimMobile ? 'hidden' : 'hidden md:flex'} flex-col w-64 shrink-0 bg-[#071E3D] text-white border-r border-slate-800 sticky top-[52px] h-[calc(100vh-52px)]">
              <div class="p-5 flex items-center gap-3 border-b border-white/10">
                ${getLogoSVG(42, true)}
                <div class="min-w-0">
                  <div class="font-extrabold text-base tracking-tight leading-tight text-white">SIKEU Maritim</div>
                  <div class="text-[11px] font-medium text-sky-300 truncate">HMP MPLM • USG</div>
                </div>
              </div>
              <div class="p-3 flex-1 space-y-1.5 overflow-y-auto">
                <div class="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Menu Keuangan</div>
                ${navDesktop}
              </div>
              <div class="p-4 m-3 rounded-xl bg-white/5 border border-white/10 text-xs">
                <div class="flex items-center gap-2 text-sky-300 font-semibold mb-1">
                  <i data-lucide="anchor" class="w-3.5 h-3.5"></i>
                  <span>Periode 2026/2027</span>
                </div>
                <p class="text-slate-400 text-[11px] leading-relaxed">HMP Manajemen Pelabuhan &amp; Logistik Maritim — Univ. Sunan Gresik</p>
              </div>
            </aside>

            <!-- Main Column -->
            <div class="flex-1 flex flex-col min-w-0">
              <!-- Topbar Putih Bersih -->
              <header id="app-topbar" class="no-print bg-white border-b border-[#DCE8F2] px-4 ${isSimMobile ? 'py-2.5' : 'md:px-6 py-3'} flex items-center justify-between gap-2 sticky top-0 ${isSimMobile ? '' : 'md:top-[52px]'} z-20">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="${isSimMobile ? 'block' : 'md:hidden'}">${getLogoSVG(30, false)}</div>
                  <div class="min-w-0">
                    <h1 class="font-bold text-sm ${isSimMobile ? '' : 'md:text-base'} text-navy truncate">
                      ${NAV_ITEMS.find(i => i.id === state.page)?.label}
                    </h1>
                    <p class="text-[11px] text-muted truncate">Konsep A • Kemudi Command</p>
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <div class="${isSimMobile ? 'hidden' : 'hidden sm:block'}">${buildReadOnlyBadge()}</div>
                  <button onclick="openShareLinkModal()" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 ${radius} border border-[#DCE8F2] hover:bg-sky-50 text-xs font-semibold text-navy transition">
                    <i data-lucide="share-2" class="w-3.5 h-3.5 text-sky-600"></i>
                    <span class="${isSimMobile ? 'hidden' : 'hidden sm:inline'}">Bagikan Link</span>
                  </button>
                  ${state.role === 'admin' ? `
                    <button onclick="openScanModal()" class="inline-flex items-center gap-1.5 px-3 py-1.5 ${radius} bg-flame hover:bg-flame-hover text-white text-xs font-bold shadow-sm transition">
                      <i data-lucide="scan-line" class="w-3.5 h-3.5"></i>
                      <span>Scan Struk</span>
                    </button>
                  ` : ''}
                </div>
              </header>

              <main id="app-main-content" class="flex-1 p-3.5 ${isSimMobile ? '' : 'md:p-6'} max-w-[1320px] w-full mx-auto space-y-5">
                ${state.role === 'member' && isSimMobile ? `<div class="mb-1">${buildReadOnlyBadge()}</div>` : ''}
                ${pageContent}
              </main>

              ${bottomNavMobile}
            </div>
          </div>
        `;
      }

      // ---------------------------------------------------------
      // KONSEP B: HORIZON PELABUHAN (Top Nav Pill + Hero Gradasi Ombak)
      // ---------------------------------------------------------
      if (state.concept === 'B') {
        const pillNav = NAV_ITEMS.map(item => {
          const active = state.page === item.id;
          return `
            <button onclick="setPage('${item.id}')" class="px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              active
                ? 'bg-white text-[#071E3D] shadow-md'
                : 'bg-white/15 text-white hover:bg-white/25 backdrop-blur-sm'
            }">
              <i data-lucide="${item.icon}" class="w-3.5 h-3.5"></i>
              <span>${item.label}</span>
            </button>
          `;
        }).join('');

        return `
          <div class="min-h-[calc(100vh-52px)] flex flex-col bg-[#F0F7FD]">
            <!-- Hero Banner Gradasi Deep Navy -> Sky Blue + Gelombang SVG -->
            <div id="horizon-hero" class="no-print relative overflow-hidden bg-gradient-to-br from-[#071E3D] via-[#0B3B66] to-[#0284C7] text-white">
              <div class="max-w-[1320px] mx-auto px-4 ${isSimMobile ? 'pt-4 pb-10' : 'md:px-6 pt-5 pb-12'} relative z-10">
                <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div class="flex items-center gap-3">
                    <div class="p-1.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20">
                      ${getLogoSVG(isSimMobile ? 34 : 44, true)}
                    </div>
                    <div>
                      <div class="font-extrabold ${isSimMobile ? 'text-base' : 'text-xl'} tracking-tight leading-tight">SIKEU Maritim</div>
                      <div class="text-xs text-sky-200 font-medium">HMP MPLM • Universitas Sunan Gresik</div>
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <button onclick="openShareLinkModal()" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-semibold backdrop-blur-sm transition">
                      <i data-lucide="share-2" class="w-3.5 h-3.5"></i>
                      <span class="${isSimMobile ? 'hidden' : 'hidden sm:inline'}">Salin Link</span>
                    </button>
                    ${state.role === 'admin' ? `
                      <button onclick="openScanModal()" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-flame hover:bg-flame-hover text-white text-xs font-bold shadow-lg shadow-orange-900/30 transition">
                        <i data-lucide="scan-line" class="w-3.5 h-3.5"></i>
                        <span>Scan Struk</span>
                      </button>
                    ` : ''}
                  </div>
                </div>

                <!-- Navigasi Pill Horizontal -->
                <div class="flex items-center justify-between flex-wrap gap-3">
                  <div class="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
                    ${pillNav}
                  </div>
                  <div class="${isSimMobile ? 'hidden' : 'hidden lg:block'}">${buildReadOnlyBadge()}</div>
                </div>
              </div>

              <!-- Motif Gelombang SVG Halus -->
              <svg class="absolute bottom-0 left-0 w-full h-7 text-[#F0F7FD]" viewBox="0 0 1440 80" preserveAspectRatio="none" fill="currentColor">
                <path d="M0,32L60,37.3C120,43,240,53,360,53.3C480,53,600,43,720,34.7C840,27,960,21,1080,26.7C1200,32,1320,48,1380,56L1440,64L1440,80L1380,80C1320,80,1200,80,1080,80C960,80,840,80,720,80C600,80,480,80,360,80C240,80,120,80,60,80L0,80Z"></path>
              </svg>
            </div>

            <main id="app-main-content" class="flex-1 p-3.5 ${isSimMobile ? '' : 'md:p-6'} -mt-5 relative z-10 max-w-[1320px] w-full mx-auto space-y-5">
              ${state.role === 'member' && isSimMobile ? `<div>${buildReadOnlyBadge()}</div>` : ''}
              ${pageContent}
            </main>
          </div>
        `;
      }

      // ---------------------------------------------------------
      // KONSEP C: MANIFESTO CLEAN (Minimalis Terang + Garis Sky Blue + Bottom Nav Mobile)
      // ---------------------------------------------------------
      const tabNav = NAV_ITEMS.map(item => {
        const active = state.page === item.id;
        return `
          <button onclick="setPage('${item.id}')" class="px-3 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-all flex items-center gap-1.5 ${
            active
              ? 'border-[#0EA5E9] text-navy'
              : 'border-transparent text-muted hover:text-navy hover:border-sky-200'
          }">
            <i data-lucide="${item.icon}" class="w-4 h-4 ${active ? 'text-[#0EA5E9]' : ''}"></i>
            <span>${item.label}</span>
          </button>
        `;
      }).join('');

      return `
        <div class="min-h-[calc(100vh-52px)] flex flex-col bg-[#F8FBFF]">
          <!-- Header Terang Dominan Putih dengan Garis Aksen Sky Blue -->
          <header id="app-topbar" class="no-print bg-white border-t-[3px] border-t-[#0EA5E9] border-b border-sky-200 sticky top-0 ${isSimMobile ? '' : 'md:top-[52px]'} z-20">
            <div class="max-w-[1320px] mx-auto px-4 ${isSimMobile ? 'py-2.5' : 'md:px-6 pt-3'}">
              <div class="flex items-center justify-between gap-2 pb-2 ${isSimMobile ? '' : 'md:pb-3'}">
                <div class="flex items-center gap-2.5 min-w-0">
                  ${getLogoSVG(isSimMobile ? 30 : 36, false)}
                  <div class="min-w-0">
                    <div class="font-extrabold text-navy text-sm ${isSimMobile ? '' : 'md:text-base'} tracking-tight leading-tight">SIKEU Maritim</div>
                    <div class="text-[11px] text-sky-700 font-medium truncate">Manifesto Keuangan • HMP MPLM USG</div>
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <div class="${isSimMobile ? 'hidden' : 'hidden md:block'}">${buildReadOnlyBadge()}</div>
                  <button onclick="openShareLinkModal()" class="px-2.5 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-navy text-xs font-semibold flex items-center gap-1.5 transition">
                    <i data-lucide="link" class="w-3.5 h-3.5 text-sky-600"></i>
                    <span class="${isSimMobile ? 'hidden' : 'hidden sm:inline'}">Link Anggota</span>
                  </button>
                  ${state.role === 'admin' ? `
                    <button onclick="openScanModal()" class="px-3 py-1.5 rounded-lg bg-navy hover:bg-navy-hover text-white text-xs font-semibold flex items-center gap-1.5 transition border border-navy">
                      <i data-lucide="scan-line" class="w-3.5 h-3.5 text-flame-core"></i>
                      <span>Scan Struk</span>
                    </button>
                  ` : ''}
                </div>
              </div>
              <nav class="${isSimMobile ? 'hidden' : 'hidden md:flex'} items-center gap-2 overflow-x-auto">
                ${tabNav}
              </nav>
            </div>
          </header>

          <main id="app-main-content" class="flex-1 p-3.5 ${isSimMobile ? '' : 'md:p-6'} max-w-[1320px] w-full mx-auto space-y-4">
            ${state.role === 'member' && isSimMobile ? `<div>${buildReadOnlyBadge()}</div>` : ''}
            ${pageContent}
          </main>

          <!-- Bottom Navigation Bar Mobile (Otomatis di Konsep C Mobile) -->
          <nav id="mobile-bottom-nav" class="no-print sticky bottom-0 z-30 bg-white border-t border-sky-200 px-2 py-1.5 grid grid-cols-4 gap-1 ${isSimMobile ? '' : 'md:hidden'}">
            ${NAV_ITEMS.map(item => {
              const active = state.page === item.id;
              return `
                <button onclick="setPage('${item.id}')" class="flex flex-col items-center gap-0.5 py-1 rounded-lg text-[10px] font-bold transition ${
                  active ? 'text-[#0284C7] bg-sky-50' : 'text-muted'
                }">
                  <i data-lucide="${item.icon}" class="w-4 h-4"></i>
                  <span class="truncate max-w-full">${item.label.split(' ')[0]}</span>
                </button>
              `;
            }).join('')}
          </nav>
        </div>
      `;
    }

    // =========================================================
    // 6. KONTEN 4 HALAMAN UTAMA
    // =========================================================
    function buildPageContent(isSimMobile) {
      if (state.page === 'dashboard') return renderDashboardPage(isSimMobile);
      if (state.page === 'transactions') return renderTransactionsPage(isSimMobile);
      if (state.page === 'dues') return renderDuesPage(isSimMobile);
      if (state.page === 'lpj') return renderLpjPage(isSimMobile);
      return '';
    }

    // ---------------------------------------------------------
    // HALAMAN 1: RINGKASAN (DASHBOARD)
    // ---------------------------------------------------------
    function renderDashboardPage(isSimMobile) {
      const bal = computeBalances();
      const card = getCardClass();
      const radius = getRadiusClass();
      const decMembersPaid = state.members.filter(m => m.paid['Desember 2026']).length;
      const totalMembers = state.members.length;
      const duesPercent = Math.round((decMembersPaid / (totalMembers || 1)) * 100);
      const recentTx = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

      return `
        ${seaBanner()}
        <!-- 5 Kartu KPI -->
        <div class="grid ${isSimMobile ? 'grid-cols-1 gap-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'}">
          <!-- Total Saldo -->
          <div class="${card} p-4 relative overflow-hidden ${state.concept === 'A' ? 'bg-[#071E3D] text-white border-[#071E3D]' : ''}">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-semibold ${state.concept === 'A' ? 'text-sky-200' : 'text-muted'}">Total Saldo Kas</span>
              <span class="p-1.5 ${radius} ${state.concept === 'A' ? 'bg-white/10 text-sky-300' : 'bg-sky-50 text-sky-600'}">
                <i data-lucide="wallet" class="w-4 h-4"></i>
              </span>
            </div>
            <div class="money text-2xl font-extrabold tracking-tight ${state.concept === 'A' ? 'text-white' : 'text-navy'}">${formatRupiah(bal.totalBalance)}</div>
            <div class="mt-2 pt-2 border-t ${state.concept === 'A' ? 'border-white/10 text-sky-200' : 'border-slate-100 text-muted'} flex items-center justify-between text-[11px]">
              <span>Tunai: <strong class="money">${formatRupiah(bal.cashBalance)}</strong></span>
              <span>Bank: <strong class="money">${formatRupiah(bal.bankBalance)}</strong></span>
            </div>
          </div>

          <!-- Pemasukan Bulan Ini -->
          <div class="${card} p-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-semibold text-muted">Pemasukan Des 2026</span>
              <span class="p-1.5 ${radius} bg-emerald-50 text-emerald-600">
                <i data-lucide="trending-up" class="w-4 h-4"></i>
              </span>
            </div>
            <div class="money text-2xl font-extrabold text-emerald-600">${formatRupiah(bal.monthIn)}</div>
            <div class="mt-2 text-[11px] text-muted flex items-center gap-1">
              <i data-lucide="arrow-down-left" class="w-3.5 h-3.5 text-emerald-600"></i>
              <span>${state.transactions.filter(t => t.type === 'income').length} transaksi kas masuk</span>
            </div>
          </div>

          <!-- Pengeluaran Bulan Ini -->
          <div class="${card} p-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-semibold text-muted">Pengeluaran Des 2026</span>
              <span class="p-1.5 ${radius} bg-rose-50 text-rose-600">
                <i data-lucide="trending-down" class="w-4 h-4"></i>
              </span>
            </div>
            <div class="money text-2xl font-extrabold text-rose-600">${formatRupiah(bal.monthOut)}</div>
            <div class="mt-2 text-[11px] text-muted flex items-center gap-1">
              <i data-lucide="arrow-up-right" class="w-3.5 h-3.5 text-rose-600"></i>
              <span>${state.transactions.filter(t => t.type === 'expense').length} transaksi kas keluar</span>
            </div>
          </div>

          <!-- Progres Iuran Kas -->
          <div class="${card} p-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-xs font-semibold text-muted">Iuran Kas Desember</span>
              <span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-bold">${duesPercent}%</span>
            </div>
            <div class="text-2xl font-extrabold text-navy money">${decMembersPaid}<span class="text-sm font-semibold text-muted"> / ${totalMembers}</span></div>
            <div class="mt-2.5 w-full h-2 rounded-full bg-sky-100 overflow-hidden">
              <div class="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] transition-all duration-500" style="width: ${duesPercent}%"></div>
            </div>
            <div class="mt-1.5 text-[11px] text-muted">
              ${totalMembers - decMembersPaid} anggota belum melunasi
            </div>
          </div>
        </div>

        ${categoryPanel()}
        <!-- Chart.js + Akses Cepat -->
        <div class="grid ${isSimMobile ? 'grid-cols-1 gap-4' : 'grid-cols-1 lg:grid-cols-3 gap-5'}">
          <div class="${card} p-4 ${isSimMobile ? '' : 'sm:p-5 lg:col-span-2'}">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 class="font-bold text-sm text-navy">Arus Kas Semester Ganjil (Jul–Des 2026)</h3>
                <p class="text-[11px] text-muted">Perbandingan Pemasukan vs Pengeluaran HMP MPLM</p>
              </div>
              <span class="text-[10px] font-semibold px-2 py-1 rounded-md bg-sky-50 text-sky-700 border border-sky-100">
                ${state.concept === 'A' ? 'Bar: Navy & Sky' : state.concept === 'B' ? 'Line: Emerald & Coral' : 'Bar Minimalis'}
              </span>
            </div>
            <div class="relative w-full h-[250px]">
              <canvas id="cashflowChart"></canvas>
            </div>
          </div>

          <!-- Akses Cepat -->
          <div class="${card} p-4 ${isSimMobile ? '' : 'sm:p-5'} flex flex-col">
            <h3 class="font-bold text-sm text-navy mb-1">Akses Cepat</h3>
            <p class="text-[11px] text-muted mb-4">Pintasan operasional bendahara &amp; transparansi</p>
            <div class="grid grid-cols-2 gap-2.5 flex-1">
              <button onclick="${state.role === 'admin' ? 'openScanModal()' : "showToast('Terkunci di mode Anggota (Read-Only)','warning')"}" class="p-3 ${radius} border ${state.role === 'admin' ? 'border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-800' : 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'} flex flex-col items-start gap-2 text-left transition">
                <i data-lucide="scan-line" class="w-5 h-5 ${state.role === 'admin' ? 'text-flame' : 'text-slate-400'}"></i>
                <span class="text-xs font-bold leading-tight">Scan Struk (OCR)</span>
              </button>
              <button onclick="${state.role === 'admin' ? 'openTxModal()' : "showToast('Terkunci di mode Anggota (Read-Only)','warning')"}" class="p-3 ${radius} border ${state.role === 'admin' ? 'border-sky-200 bg-sky-50 hover:bg-sky-100 text-navy' : 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'} flex flex-col items-start gap-2 text-left transition">
                <i data-lucide="plus-circle" class="w-5 h-5 ${state.role === 'admin' ? 'text-sky-600' : 'text-slate-400'}"></i>
                <span class="text-xs font-bold leading-tight">Catat Manual</span>
              </button>
              <button onclick="setPage('lpj')" class="p-3 ${radius} border border-slate-200 bg-slate-50 hover:bg-slate-100 text-navy flex flex-col items-start gap-2 text-left transition">
                <i data-lucide="printer" class="w-5 h-5 text-navy"></i>
                <span class="text-xs font-bold leading-tight">Cetak LPJ Resmi</span>
              </button>
              <button onclick="openShareLinkModal()" class="p-3 ${radius} border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 flex flex-col items-start gap-2 text-left transition">
                <i data-lucide="share-2" class="w-5 h-5 text-emerald-600"></i>
                <span class="text-xs font-bold leading-tight">Salin Link Anggota</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 5 Transaksi Terbaru -->
        <div class="${card} overflow-hidden">
          <div class="p-4 flex items-center justify-between border-b border-slate-100">
            <div>
              <h3 class="font-bold text-sm text-navy">Arus Kas Terbaru</h3>
              <p class="text-[11px] text-muted">5 catatan transaksi terakhir yang masuk ke pembukuan</p>
            </div>
            <button onclick="setPage('transactions')" class="text-xs font-bold text-sky-600 hover:text-sky-800 flex items-center gap-1">
              Lihat Semua <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>
          <div class="divide-y divide-slate-100">
            ${recentTx.map(tx => `
              <div class="p-3.5 flex items-center justify-between gap-3 hover:bg-sky-50/40 transition">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-9 h-9 ${radius} shrink-0 flex items-center justify-center ${tx.type === 'income' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}">
                    <i data-lucide="${tx.type === 'income' ? 'arrow-down-left' : 'arrow-up-right'}" class="w-4 h-4"></i>
                  </div>
                  <div class="min-w-0">
                    <div class="text-xs sm:text-sm font-semibold text-navy truncate">${tx.desc}</div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-muted mt-0.5">
                      <span>${formatDateID(tx.date)}</span>
                      <span>•</span>
                      <span class="px-1.5 py-0.2 rounded bg-sky-50 text-sky-700 font-medium">${escapeHTML(tx.category)}</span>
                      <span class="hidden sm:inline">• ${tx.source}</span>
                    </div>
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <div class="money text-xs sm:text-sm font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}">
                    ${tx.type === 'income' ? '+' : '-'}${formatRupiah(tx.amount)}
                  </div>
                  <div class="text-[10px] text-muted">${tx.wallet}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    function initCashflowChart() {
      const ctx = document.getElementById('cashflowChart');
      if (!ctx) return;
      if (cashflowChartInstance) {
        cashflowChartInstance.destroy();
      }
      const bal = computeBalances();
      const labels = ['Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const incomeData = [1800000, 2100000, 1450000, 2600000, 1950000, bal.monthIn];
      const expenseData = [950000, 1200000, 1100000, 1800000, 1300000, bal.monthOut];

      let chartType = 'bar';
      let ds1 = {
        label: 'Pemasukan',
        data: incomeData,
        backgroundColor: '#071E3D',
        borderColor: '#071E3D',
        borderRadius: 6,
      };
      let ds2 = {
        label: 'Pengeluaran',
        data: expenseData,
        backgroundColor: '#0EA5E9',
        borderColor: '#0EA5E9',
        borderRadius: 6,
      };

      if (state.concept === 'B') {
        chartType = 'line';
        ds1 = {
          label: 'Pemasukan',
          data: incomeData,
          borderColor: '#059669',
          backgroundColor: 'rgba(5, 150, 105, 0.12)',
          fill: true,
          tension: 0.35,
          borderWidth: 2.5,
          pointRadius: 4,
        };
        ds2 = {
          label: 'Pengeluaran',
          data: expenseData,
          borderColor: '#F43F5E',
          backgroundColor: 'rgba(244, 63, 94, 0.08)',
          fill: true,
          tension: 0.35,
          borderWidth: 2.5,
          pointRadius: 4,
        };
      } else if (state.concept === 'C') {
        ds1 = { ...ds1, backgroundColor: '#0EA5E9', borderRadius: 4 };
        ds2 = { ...ds2, backgroundColor: '#CBD5E1', borderRadius: 4 };
      }

      cashflowChartInstance = new Chart(ctx, {
        type: chartType,
        data: { labels, datasets: [ds1, ds2] },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { usePointStyle: true, boxWidth: 8, font: { family: 'Plus Jakarta Sans', size: 11 } },
            },
            tooltip: {
              callbacks: {
                label: (c) => `${c.dataset.label}: ${formatRupiah(c.raw)}`,
              },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: '#E2E8F0' },
              ticks: {
                font: { family: 'Plus Jakarta Sans', size: 10 },
                callback: (v) => (v >= 1000000 ? `${v / 1000000}jt` : `${v / 1000}rb`),
              },
            },
            x: {
              grid: { display: false },
              ticks: { font: { family: 'Plus Jakarta Sans', size: 11 } },
            },
          },
        },
      });
    }

    // ---------------------------------------------------------
    // HALAMAN 2: TRANSAKSI & SCAN STRUK
    // ---------------------------------------------------------
    function getFilteredTransactions() {
      return state.transactions
        .filter(tx => {
          if (state.txFilterType !== 'all' && tx.type !== state.txFilterType) return false;
          if (state.txFilterCategory !== 'all' && tx.category !== state.txFilterCategory) return false;
          if (state.txSearch.trim()) {
            const q = state.txSearch.toLowerCase();
            if (!tx.desc.toLowerCase().includes(q) && !tx.source.toLowerCase().includes(q) && !tx.category.toLowerCase().includes(q)) return false;
          }
          return true;
        })
        .sort((a, b) => b.date.localeCompare(a.date));
    }

    function renderTransactionsPage(isSimMobile) {
      const card = getCardClass();
      const radius = getRadiusClass();
      const filtered = getFilteredTransactions();
      const subIn = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const subOut = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

      return `
        <!-- Header Aksi -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold text-navy">Buku Transaksi &amp; Scan Struk</h2>
            <p class="text-xs text-muted">Catat pemasukan &amp; pengeluaran lengkap dengan sumber/tujuan dana serta dompet.</p>
          </div>
          ${state.role === 'admin' ? `
            <div class="flex flex-wrap items-center gap-2">
              <button onclick="openScanModal()" class="inline-flex items-center gap-1.5 px-3 py-2 ${radius} bg-flame hover:bg-flame-hover text-white text-xs font-bold shadow-sm transition">
                <i data-lucide="scan-line" class="w-3.5 h-3.5"></i>
                Scan Struk (OCR)
              </button>
              <button onclick="openTxModal()" class="inline-flex items-center gap-1.5 px-3 py-2 ${radius} bg-navy hover:bg-navy-hover text-white text-xs font-semibold transition">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i>
                Catat Transaksi
              </button>
              <button onclick="openCategoryModal()" class="inline-flex items-center gap-1.5 px-3 py-2 ${radius} bg-white hover:bg-sky-50 text-navy border border-sky-200 text-xs font-semibold transition">
                <i data-lucide="folder-plus" class="w-3.5 h-3.5 text-sky-600"></i>
                Kelola Kategori
              </button>
            </div>
          ` : `<div>${buildReadOnlyBadge()}</div>`}
        </div>

        <!-- Filter Bar -->
        <div class="${card} p-3.5 flex flex-wrap items-center gap-2.5">
          <div class="relative flex-1 min-w-[180px]">
            <i data-lucide="search" class="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2"></i>
            <input type="text" value="${state.txSearch}" oninput="state.txSearch = this.value; renderAll();" placeholder="Cari deskripsi, vendor, kategori..." class="w-full pl-8 pr-3 py-1.5 ${radius} border border-[#DCE8F2] text-xs focus:outline-none focus:ring-2 focus:ring-sky-400" />
          </div>
          <div class="flex items-center gap-1 bg-slate-100 p-0.5 ${radius}">
            ${['all', 'income', 'expense'].map(t => `
              <button onclick="state.txFilterType='${t}'; renderAll();" class="px-2.5 py-1 rounded-md text-xs font-semibold transition ${state.txFilterType === t ? 'bg-white text-navy shadow-sm' : 'text-muted hover:text-navy'}">
                ${t === 'all' ? 'Semua' : t === 'income' ? 'Masuk' : 'Keluar'}
              </button>
            `).join('')}
          </div>
          <select onchange="state.txFilterCategory=this.value; renderAll();" class="px-2.5 py-1.5 ${radius} border border-[#DCE8F2] text-xs font-medium bg-white text-navy focus:outline-none focus:ring-2 focus:ring-sky-400">
            <option value="all" ${state.txFilterCategory === 'all' ? 'selected' : ''}>Semua Kategori</option>
            ${state.categories.map(c => `<option value="${c}" ${state.txFilterCategory === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>

        <!-- Ringkasan Subtotal Filter -->
        <div class="grid grid-cols-3 gap-2.5">
          <div class="${card} p-3">
            <div class="text-[10px] font-semibold text-muted uppercase">Kas Masuk</div>
            <div class="money text-sm sm:text-base font-extrabold text-emerald-600 mt-0.5">${formatRupiah(subIn)}</div>
          </div>
          <div class="${card} p-3">
            <div class="text-[10px] font-semibold text-muted uppercase">Kas Keluar</div>
            <div class="money text-sm sm:text-base font-extrabold text-rose-600 mt-0.5">${formatRupiah(subOut)}</div>
          </div>
          <div class="${card} p-3">
            <div class="text-[10px] font-semibold text-muted uppercase">Selisih Filter</div>
            <div class="money text-sm sm:text-base font-extrabold text-navy mt-0.5">${formatRupiah(subIn - subOut)}</div>
          </div>
        </div>

        <!-- Tabel Transaksi -->
        <div class="${card} overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr class="bg-sky-50/70 border-b border-[#DCE8F2] text-[11px] font-bold text-navy uppercase tracking-wider">
                  <th class="px-4 py-3">Tanggal</th>
                  <th class="px-4 py-3">Deskripsi &amp; Kategori</th>
                  <th class="px-4 py-3">Sumber / Tujuan Dana</th>
                  <th class="px-4 py-3">Dompet</th>
                  <th class="px-4 py-3 text-right">Nominal</th>
                  ${state.role === 'admin' ? '<th class="px-4 py-3 text-center">Aksi</th>' : ''}
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs">
                ${filtered.length === 0 ? `
                  <tr><td colspan="6" class="p-8 text-center text-muted">Tidak ada transaksi yang sesuai filter.</td></tr>
                ` : filtered.map(tx => `
                  <tr class="hover:bg-sky-50/40 transition">
                    <td class="px-4 py-3 whitespace-nowrap text-muted font-medium">${formatDateID(tx.date)}</td>
                    <td class="px-4 py-3">
                      <div class="font-bold text-navy">${escapeHTML(tx.desc)} ${tx.receiptScan ? '<span title="Dibaca dari kuitansi dengan OCR" class="inline-flex align-middle ml-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">OCR</span>' : ''}</div>
                      <span class="inline-block mt-1 px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-100 text-[10px] font-semibold">${tx.category}</span>
                    </td>
                    <td class="px-4 py-3 text-muted">${escapeHTML(tx.source)}</td>
                    <td class="px-4 py-3 whitespace-nowrap">
                      <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold">${escapeHTML(tx.wallet)}</span>
                    </td>
                    <td class="px-4 py-3 text-right whitespace-nowrap">
                      <span class="money font-extrabold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}">
                        ${tx.type === 'income' ? '+' : '-'}${formatRupiah(tx.amount)}
                      </span>
                    </td>
                    ${state.role === 'admin' ? `
                      <td class="px-4 py-3 text-center whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                          <button onclick="openTxModal(${tx.id})" title="Edit" class="p-1.5 rounded-lg hover:bg-sky-100 text-sky-700 transition">
                            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                          </button>
                          <button onclick="deleteTx(${tx.id})" title="Hapus" class="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                          </button>
                        </div>
                      </td>
                    ` : ''}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    function deleteTx(id) {
      state.transactions = state.transactions.filter(t => t.id !== id);
      renderAll();
      showToast('Transaksi berhasil dihapus.', 'danger');
    }

    // ---------------------------------------------------------
    // HALAMAN 3: IURAN KAS ANGGOTA
    // ---------------------------------------------------------
    function renderDuesPage(isSimMobile) {
      const card = getCardClass();
      const radius = getRadiusClass();
      const month = state.duesMonth;

      const paidCount = state.members.filter(m => m.paid[month]).length;
      const unpaidCount = state.members.length - paidCount;
      const collected = paidCount * DUES_NOMINAL;

      const filtered = state.members.filter(m => {
        const isPaid = !!m.paid[month];
        if (state.duesFilterStatus === 'paid' && !isPaid) return false;
        if (state.duesFilterStatus === 'unpaid' && isPaid) return false;
        if (state.duesSearch.trim()) {
          const q = state.duesSearch.toLowerCase();
          if (!m.name.toLowerCase().includes(q) && !m.nim.includes(q) && !m.divisi.toLowerCase().includes(q)) return false;
        }
        return true;
      });

      return `
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold text-navy">Iuran Kas Anggota</h2>
            <p class="text-xs text-muted">Nominal iuran tetap <strong class="text-navy">${formatRupiah(DUES_NOMINAL)} per anggota/bulan</strong>. Pantau pelunasan dan kirim pengingat WA.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select onchange="state.duesMonth=this.value; renderAll();" class="px-3 py-2 ${radius} border border-[#DCE8F2] bg-white text-xs font-bold text-navy focus:outline-none focus:ring-2 focus:ring-sky-400">
              <option ${month === 'Oktober 2026' ? 'selected' : ''}>Oktober 2026</option>
              <option ${month === 'November 2026' ? 'selected' : ''}>November 2026</option>
              <option ${month === 'Desember 2026' ? 'selected' : ''}>Desember 2026</option>
            </select>
            ${state.role === 'admin' ? `
              <button onclick="openBulkWAModal()" class="inline-flex items-center gap-1.5 px-3 py-2 ${radius} bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold shadow-sm transition">
                <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                Pengingat WA Massal (${unpaidCount})
              </button>
            ` : ''}
          </div>
        </div>

        <!-- Ringkasan Iuran -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div class="${card} p-3.5">
            <div class="text-[11px] font-semibold text-muted">Total Anggota</div>
            <div class="text-xl font-extrabold text-navy mt-1">${state.members.length} <span class="text-xs font-medium text-muted">mhs</span></div>
          </div>
          <div class="${card} p-3.5">
            <div class="text-[11px] font-semibold text-muted">Sudah Lunas</div>
            <div class="text-xl font-extrabold text-emerald-600 mt-1">${paidCount} <span class="text-xs font-medium text-muted">orang</span></div>
          </div>
          <div class="${card} p-3.5">
            <div class="text-[11px] font-semibold text-muted">Belum Bayar</div>
            <div class="text-xl font-extrabold text-amber-600 mt-1">${unpaidCount} <span class="text-xs font-medium text-muted">orang</span></div>
          </div>
          <div class="${card} p-3.5">
            <div class="text-[11px] font-semibold text-muted">Terkumpul (${month.split(' ')[0]})</div>
            <div class="money text-xl font-extrabold text-sky-700 mt-1">${formatRupiah(collected)}</div>
          </div>
        </div>

        <!-- Search & Filter -->
        <div class="${card} p-3.5 flex flex-wrap items-center gap-2.5">
          <div class="relative flex-1 min-w-[180px]">
            <i data-lucide="search" class="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2"></i>
            <input type="text" value="${state.duesSearch}" oninput="state.duesSearch=this.value; renderAll();" placeholder="Cari nama, NIM, atau divisi..." class="w-full pl-8 pr-3 py-1.5 ${radius} border border-[#DCE8F2] text-xs focus:outline-none focus:ring-2 focus:ring-sky-400" />
          </div>
          <div class="flex items-center gap-1 bg-slate-100 p-0.5 ${radius}">
            ${[['all', 'Semua'], ['paid', 'Lunas'], ['unpaid', 'Belum Lunas']].map(([k, lbl]) => `
              <button onclick="state.duesFilterStatus='${k}'; renderAll();" class="px-2.5 py-1 rounded-md text-xs font-semibold transition ${state.duesFilterStatus === k ? 'bg-white text-navy shadow-sm' : 'text-muted hover:text-navy'}">
                ${lbl}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Tabel Anggota -->
        <div class="${card} overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr class="bg-sky-50/70 border-b border-[#DCE8F2] text-[11px] font-bold text-navy uppercase tracking-wider">
                  <th class="px-4 py-3">NIM</th>
                  <th class="px-4 py-3">Nama Mahasiswa</th>
                  <th class="px-4 py-3">Divisi</th>
                  <th class="px-4 py-3">Status (${month.split(' ')[0]})</th>
                  <th class="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs">
                ${filtered.map(m => {
                  const isPaid = !!m.paid[month];
                  const waText = encodeURIComponent(`Assalamu'alaikum ${m.name}, mengingatkan dengan hormat untuk iuran kas HMP MPLM bulan ${month} sebesar ${formatRupiah(DUES_NOMINAL)}. Terima kasih atas partisipasinya. — Bendahara SIKEU Maritim`);
                  return `
                    <tr class="hover:bg-sky-50/40 transition">
                      <td class="px-4 py-3 money font-medium text-muted">${m.nim}</td>
                      <td class="px-4 py-3 font-bold text-navy">${m.name}</td>
                      <td class="px-4 py-3 text-muted">${m.divisi}</td>
                      <td class="px-4 py-3">
                        ${isPaid
                          ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold"><i data-lucide="check" class="w-3 h-3"></i> Lunas</span>`
                          : `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold"><i data-lucide="clock" class="w-3 h-3"></i> Belum Lunas</span>`
                        }
                      </td>
                      <td class="px-4 py-3 text-right whitespace-nowrap">
                        <div class="inline-flex items-center gap-1.5">
                          ${!isPaid ? `
                            <a href="https://wa.me/${m.phone}?text=${waText}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#25D366] hover:bg-[#16A34A] text-white text-[11px] font-bold transition">
                              <i data-lucide="send" class="w-3 h-3"></i>
                              Ingatkan WA
                            </a>
                          ` : ''}
                          ${state.role === 'admin' ? `
                            <button onclick="toggleMemberDues(${m.id})" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                              isPaid
                                ? 'border-slate-200 text-muted hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200'
                                : 'border-navy bg-navy text-white hover:bg-navy-hover'
                            }">
                              ${isPaid ? 'Batalkan' : 'Tandai Lunas'}
                            </button>
                          ` : '<span class="text-[10px] text-muted italic">Hanya Lihat</span>'}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    function toggleMemberDues(id) {
      const m = state.members.find(x => x.id === id);
      if (!m) return;
      const month = state.duesMonth;
      m.paid[month] = !m.paid[month];
      renderAll();
      showToast(`${m.name} ditandai ${m.paid[month] ? 'Lunas' : 'Belum Lunas'} untuk ${month}.`, m.paid[month] ? 'success' : 'info');
    }

    // ---------------------------------------------------------
    // HALAMAN 4: CETAK LPJ & KIRIM WA
    // ---------------------------------------------------------
    function renderLpjPage(isSimMobile) {
      const card = getCardClass();
      const radius = getRadiusClass();
      const txs = state.transactions.filter(t => {
        if (state.lpjPeriod === 'Desember 2026' && !t.date.startsWith('2026-12')) return false;
        if (state.lpjCategory !== 'all' && t.category !== state.lpjCategory) return false;
        return true;
      }).sort((a, b) => a.date.localeCompare(b.date));

      const totalIn = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const totalOut = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const opening = OPENING_BALANCE_CASH + OPENING_BALANCE_BANK;
      const closing = opening + totalIn - totalOut;
      const bal = computeBalances();

      return `
        <div class="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold text-navy">Cetak LPJ Resmi &amp; Kirim Ringkasan WA</h2>
            <p class="text-xs text-muted">Lembar laporan selalu berlatar putih bersih siap cetak kertas A4 atau simpan PDF.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select onchange="state.lpjPeriod=this.value; renderAll();" class="px-3 py-2 ${radius} border border-[#DCE8F2] bg-white text-xs font-bold text-navy">
              <option ${state.lpjPeriod === 'Desember 2026' ? 'selected' : ''}>Desember 2026</option>
              <option ${state.lpjPeriod === 'Semua Periode' ? 'selected' : ''}>Semua Periode</option>
            </select>
            <button onclick="openLpjWAModal()" class="inline-flex items-center gap-1.5 px-3.5 py-2 ${radius} bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold shadow-sm transition">
              <i data-lucide="message-circle" class="w-4 h-4"></i>
              Kirim Ringkasan ke Grup WA
            </button>
            <button onclick="window.print()" class="inline-flex items-center gap-1.5 px-3.5 py-2 ${radius} bg-navy hover:bg-navy-hover text-white text-xs font-bold shadow-sm transition">
              <i data-lucide="printer" class="w-4 h-4 text-sky-300"></i>
              Cetak / Simpan PDF
            </button>
          </div>
        </div>

        <!-- LEMBAR DOKUMEN LPJ RESMI (SELALU PUTIH BERSIH) -->
        <div id="lpj-document" class="bg-white rounded-xl border border-slate-300 shadow-sm p-5 sm:p-8 max-w-[920px] mx-auto text-slate-900">
          <!-- Kop Resmi -->
          <div class="flex items-center gap-4 border-b-[3px] border-double border-[#071E3D] pb-4 mb-5">
            ${getLogoSVG(64, false)}
            <div class="flex-1 text-center sm:text-left">
              <div class="text-[11px] font-bold uppercase tracking-widest text-sky-800">Universitas Sunan Gresik</div>
              <div class="text-base sm:text-xl font-extrabold text-[#071E3D] leading-tight">HMP MANAJEMEN PELABUHAN &amp; LOGISTIK MARITIM</div>
              <div class="text-xs text-slate-600 mt-0.5">Laporan Pertanggungjawaban Keuangan — Periode: <strong>${state.lpjPeriod}</strong> <span class="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold uppercase">Data Contoh</span></div>
            </div>
          </div>

          <!-- Ringkasan Eksekutif -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div class="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div class="text-[10px] font-semibold uppercase text-slate-500">Saldo Awal</div>
              <div class="money text-sm font-extrabold text-slate-900 mt-0.5">${formatRupiah(opening)}</div>
            </div>
            <div class="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <div class="text-[10px] font-semibold uppercase text-emerald-700">Total Kas Masuk</div>
              <div class="money text-sm font-extrabold text-emerald-700 mt-0.5">${formatRupiah(totalIn)}</div>
            </div>
            <div class="p-3 rounded-lg bg-rose-50 border border-rose-200">
              <div class="text-[10px] font-semibold uppercase text-rose-700">Total Kas Keluar</div>
              <div class="money text-sm font-extrabold text-rose-700 mt-0.5">${formatRupiah(totalOut)}</div>
            </div>
            <div class="p-3 rounded-lg bg-sky-50 border border-sky-300">
              <div class="text-[10px] font-semibold uppercase text-[#071E3D]">Saldo Akhir</div>
              <div class="money text-sm font-extrabold text-[#071E3D] mt-0.5">${formatRupiah(closing)}</div>
            </div>
          </div>

          <!-- Posisi Kas -->
          <div class="mb-5 text-xs flex flex-wrap gap-4 px-3 py-2 bg-slate-50 rounded-lg border border-slate-200">
            <span>Kas Tunai: <strong class="money">${formatRupiah(bal.cashBalance)}</strong></span>
            <span>Rekening SeaBank: <strong class="money">${formatRupiah(bal.bankBalance)}</strong></span>
          </div>

          <!-- Tabel Rincian -->
          <div class="overflow-x-auto mb-8">
            <table class="w-full text-left border-collapse text-xs border border-slate-300">
              <thead>
                <tr class="bg-[#071E3D] text-white">
                  <th class="p-2 border border-slate-300">No</th>
                  <th class="p-2 border border-slate-300">Tanggal</th>
                  <th class="p-2 border border-slate-300">Uraian Transaksi</th>
                  <th class="p-2 border border-slate-300">Sumber / Tujuan</th>
                  <th class="p-2 border border-slate-300 text-right">Masuk</th>
                  <th class="p-2 border border-slate-300 text-right">Keluar</th>
                </tr>
              </thead>
              <tbody>
                ${txs.map((t, i) => `
                  <tr class="even:bg-slate-50">
                    <td class="p-2 border border-slate-300 text-center">${i + 1}</td>
                    <td class="p-2 border border-slate-300 whitespace-nowrap">${formatDateID(t.date)}</td>
                    <td class="p-2 border border-slate-300 font-medium">${t.desc} <span class="text-[10px] text-slate-500">(${t.category})</span></td>
                    <td class="p-2 border border-slate-300 text-slate-600">${t.source}</td>
                    <td class="p-2 border border-slate-300 text-right money text-emerald-700 font-semibold">${t.type === 'income' ? formatRupiah(t.amount) : '-'}</td>
                    <td class="p-2 border border-slate-300 text-right money text-rose-700 font-semibold">${t.type === 'expense' ? formatRupiah(t.amount) : '-'}</td>
                  </tr>
                `).join('')}
              </tbody>
              <tfoot>
                <tr class="bg-slate-100 font-bold">
                  <td colspan="4" class="p-2 border border-slate-300 text-right">JUMLAH</td>
                  <td class="p-2 border border-slate-300 text-right money text-emerald-800">${formatRupiah(totalIn)}</td>
                  <td class="p-2 border border-slate-300 text-right money text-rose-800">${formatRupiah(totalOut)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Area Tanda Tangan -->
          <div class="grid grid-cols-2 gap-6 text-xs text-center pt-4">
            <div>
              <p class="text-slate-600">Mengetahui,</p>
              <p class="font-bold text-slate-900 mb-14">Ketua HMP MPLM</p>
              <p class="font-bold underline text-slate-900">Dimas Pratama</p>
              <p class="text-[11px] text-slate-500">NIM. 25140101</p>
            </div>
            <div>
              <p class="text-slate-600">Gresik, 24 Desember 2026</p>
              <p class="font-bold text-slate-900 mb-14">Bendahara Umum</p>
              <p class="font-bold underline text-slate-900">Siti Aisyah Rahma</p>
              <p class="text-[11px] text-slate-500">NIM. 25140102</p>
            </div>
          </div>
        </div>
      `;
    }

    function escapeHTML(value) {
      return String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[ch]));
    }

    function loadTesseract() {
      if (window.Tesseract) return Promise.resolve(window.Tesseract);
      if (!window.__sikeuTesseractPromise) {
        window.__sikeuTesseractPromise = new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
          script.async = true;
          script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error('Mesin OCR tidak dapat dimuat.'));
          script.onerror = () => {
            window.__sikeuTesseractPromise = null;
            reject(new Error('Gagal memuat mesin OCR. Periksa koneksi internet lalu coba lagi.'));
          };
          document.head.appendChild(script);
        });
      }
      return window.__sikeuTesseractPromise;
    }

    function todayISO() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function validISODate(year, month, day) {
      const y = Number(year), m = Number(month), d = Number(day);
      const test = new Date(y, m - 1, d);
      if (test.getFullYear() !== y || test.getMonth() !== m - 1 || test.getDate() !== d) return '';
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    function extractReceiptDate(text) {
      const source = String(text || '');
      let m = source.match(/\b(20\d{2})[./-](\d{1,2})[./-](\d{1,2})\b/);
      if (m) return validISODate(m[1], m[2], m[3]);
      m = source.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2}|\d{2})\b/);
      if (m) return validISODate(Number(m[3]) < 100 ? `20${m[3]}` : m[3], m[2], m[1]);

      const monthNames = {
        jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2,
        mar: 3, maret: 3, march: 3, apr: 4, april: 4, may: 5, mei: 5,
        jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7,
        agu: 8, agustus: 8, aug: 8, august: 8, sep: 9, september: 9,
        okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11,
        des: 12, desember: 12, dec: 12, december: 12
      };
      const namePattern = Object.keys(monthNames).sort((a, b) => b.length - a.length).join('|');
      m = source.toLowerCase().match(new RegExp(`\\b(\\d{1,2})\\s+(${namePattern})\\s+(20\\d{2})\\b`, 'i'));
      if (m) return validISODate(m[3], monthNames[m[2]], m[1]);
      m = source.toLowerCase().match(new RegExp(`\\b(${namePattern})\\s+(\\d{1,2}),?\\s+(20\\d{2})\\b`, 'i'));
      if (m) return validISODate(m[3], monthNames[m[1]], m[2]);
      return '';
    }

    function parseReceiptAmountToken(token) {
      let value = String(token || '').trim().replace(/[^0-9.,]/g, '');
      // Hilangkan dua digit desimal yang kadang muncul pada struk berformat 12.500,00.
      if (/[.,]\d{2}$/.test(value)) value = value.slice(0, -3);
      const digits = value.replace(/\D/g, '');
      const amount = Number(digits);
      return Number.isSafeInteger(amount) && amount > 0 ? amount : 0;
    }

    function extractReceiptAmount(text) {
      const lines = String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const totalPattern = /\b(grand\s*total|total\s*(bayar|belanja|tagihan|amount|due)?|jumlah\s*(bayar|total)?|amount\s*due|balance\s*due)\b/i;
      const tokenPattern = /(?:rp\.?\s*|idr\s*)?([0-9][0-9.,]{2,})/gi;
      const preferred = [];
      lines.forEach((line, index) => {
        if (!totalPattern.test(line)) return;
        for (const nearby of [line, lines[index + 1] || '', lines[index + 2] || '']) {
          let match;
          tokenPattern.lastIndex = 0;
          while ((match = tokenPattern.exec(nearby)) !== null) {
            const amount = parseReceiptAmountToken(match[1]);
            if (amount) preferred.push({ amount, score: /grand\s*total|total\s*bayar|total\s*tagihan/i.test(line) ? 3 : 2 });
          }
        }
      });
      if (preferred.length) return preferred.sort((a, b) => b.score - a.score)[0].amount;

      const candidates = [];
      for (const line of lines) {
        if (/\b\d{1,2}[./-]\d{1,2}[./-](?:20)?\d{2}\b/.test(line) || /\b\d{1,2}:\d{2}\b/.test(line)) continue;
        let match;
        tokenPattern.lastIndex = 0;
        while ((match = tokenPattern.exec(line)) !== null) {
          const amount = parseReceiptAmountToken(match[1]);
          if (amount >= 1000) candidates.push(amount);
        }
      }
      return candidates.length ? Math.max(...candidates) : 0;
    }

    function parseReceiptText(text) {
      const lines = String(text || '').split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
      const ignored = /^(nota|struk|receipt|invoice|faktur|cashier|kasir|tanggal|date|time|waktu|telp|telepon|alamat|npwp|pembayaran|payment|pembelian|deskripsi|description|item|barang|qty|kuitansi|terima kasih|thank you)\b/i;
      let source = '';
      for (const line of lines) {
        const labeled = line.match(/^(?:nama\s*toko|toko|merchant|vendor|penjual)\s*[:=-]?\s*(.+)$/i);
        if (labeled && labeled[1].trim().length >= 2) { source = labeled[1].trim(); break; }
      }
      if (!source) {
        source = lines.find(line => /[a-zA-ZÀ-ÿ]{3}/.test(line) && !ignored.test(line)
          && !/\b(grand\s*total|subtotal|total|jumlah|cash|tunai|debit|kredit|change|kembalian)\b/i.test(line)
          && !extractReceiptDate(line) && !/\d{1,2}[./-]\d{1,2}[./-]20?\d{2}/.test(line)) || '';
      }
      source = source.replace(/^(?:nama\s*toko|toko|merchant|vendor|penjual)\s*[:=-]?\s*/i, '').slice(0, 100);
      return {
        date: extractReceiptDate(text) || todayISO(),
        amount: extractReceiptAmount(text) || '',
        desc: 'Pembelian sesuai kuitansi',
        source,
        dateDetected: !!extractReceiptDate(text),
        amountDetected: !!extractReceiptAmount(text)
      };
    }

    function updateOCRProgress(message, progress) {
      const status = document.getElementById('ocr-status');
      const bar = document.getElementById('ocr-bar');
      if (status && message) status.textContent = message;
      if (bar && Number.isFinite(progress)) bar.style.width = `${Math.max(3, Math.min(100, Math.round(progress * 100)))}%`;
    }

    // =========================================================
    // 7. MODALS (SCAN OCR, TRANSAKSI, KATEGORI, WA, LINK)
    // =========================================================
    function closeModal() {
      document.getElementById('modal-root').innerHTML = '';
    }

    function openScanModal() {
      const root = document.getElementById('modal-root');
      root.innerHTML = `
        <div class="modal-overlay fixed inset-0 z-[80] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4" onclick="if(event.target===this) closeModal()">
          <div class="bg-white rounded-2xl shadow-2xl border border-[#DCE8F2] w-full max-w-md overflow-hidden">
            <div class="px-5 py-4 bg-gradient-to-r from-[#071E3D] to-[#0D2C56] text-white flex items-center justify-between">
              <div class="flex items-center gap-2 font-bold text-sm">
                <i data-lucide="scan-line" class="w-4 h-4 text-flame-core"></i>
                Scan Kuitansi Otomatis (OCR)
              </div>
              <button onclick="closeModal()" class="text-slate-300 hover:text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="p-5 space-y-4">
              <div id="ocr-dropzone" class="border-2 border-dashed border-sky-300 bg-sky-50/50 rounded-xl p-6 text-center space-y-2">
                <div class="w-12 h-12 mx-auto rounded-xl bg-orange-100 text-flame flex items-center justify-center">
                  <i data-lucide="camera" class="w-6 h-6"></i>
                </div>
                <p class="text-xs font-bold text-navy">Unggah atau foto kuitansi / struk</p>
                <p class="text-[11px] text-muted">Format JPG, PNG, atau WEBP. Sistem membaca nominal, tanggal, dan nama toko secara otomatis.</p>
                <input type="file" id="ocr-file" accept="image/*" capture="environment" class="hidden" onchange="runReceiptOCR(this.files && this.files[0])" />
                <div class="pt-2 flex flex-wrap justify-center gap-2">
                  <button type="button" onclick="document.getElementById('ocr-file').click()" class="px-4 py-2 rounded-lg bg-flame hover:bg-flame-hover text-white text-xs font-bold shadow-sm">
                    <i data-lucide="image-plus" class="inline w-3.5 h-3.5 mr-1"></i>Pilih Foto Kuitansi
                  </button>
                </div>
              </div>
              <div id="ocr-loading" class="hidden space-y-2 py-3">
                <div class="flex items-center justify-between text-xs font-semibold text-navy gap-3">
                  <span id="ocr-status">Menyiapkan mesin OCR...</span>
                  <span class="text-sky-600 whitespace-nowrap">Mohon tunggu</span>
                </div>
                <div class="w-full h-2 rounded-full bg-sky-100 overflow-hidden">
                  <div id="ocr-bar" class="h-full bg-gradient-to-r from-[#0EA5E9] to-[#F97316] transition-all duration-300" style="width: 3%"></div>
                </div>
                <p class="text-[10px] text-muted">Pemindaian dilakukan di browser. Foto tidak diunggah ke database.</p>
              </div>
              <p class="text-[10px] leading-relaxed text-muted">Catatan: koneksi internet diperlukan saat mesin OCR pertama kali dimuat. Periksa kembali hasil baca sebelum menyimpan transaksi.</p>
            </div>
          </div>
        </div>
      `;
      lucide.createIcons();
    }

    async function runReceiptOCR(file) {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('File harus berupa gambar kuitansi.', 'warning');
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        showToast('Ukuran foto maksimal 15 MB. Kompres foto lalu coba kembali.', 'warning');
        return;
      }

      const dropzone = document.getElementById('ocr-dropzone');
      const loading = document.getElementById('ocr-loading');
      if (!dropzone || !loading) return;
      dropzone.classList.add('hidden');
      loading.classList.remove('hidden');
      updateOCRProgress('Memuat mesin pembaca kuitansi...', 0.04);

      let worker = null;
      try {
        const TesseractLib = await loadTesseract();
        const logger = info => {
          const labels = {
            'loading tesseract core': 'Menyiapkan mesin OCR...',
            'initializing tesseract': 'Menginisialisasi pembaca teks...',
            'loading language traineddata': 'Mengunduh data bahasa Indonesia dan Inggris...',
            'initializing api': 'Menyiapkan pengenalan teks...',
            'recognizing text': 'Membaca teks pada kuitansi...'
          };
          updateOCRProgress(labels[info.status] || 'Memproses foto kuitansi...', info.progress || 0.08);
        };
        try {
          worker = await TesseractLib.createWorker(['ind', 'eng'], 1, { logger });
        } catch (languageError) {
          worker = await TesseractLib.createWorker('eng', 1, { logger });
        }
        const result = await worker.recognize(file);
        const recognizedText = (result?.data?.text || '').trim();
        if (!recognizedText) throw new Error('Teks pada foto belum terbaca. Coba foto yang lebih terang dan tidak buram.');

        const parsed = parseReceiptText(recognizedText);
        const receiptScan = {
          fileName: String(file.name || 'kuitansi').slice(0, 120),
          scannedAt: new Date().toISOString(),
          extractedText: recognizedText.slice(0, 3000),
          dateDetected: parsed.dateDetected,
          amountDetected: parsed.amountDetected
        };
        closeModal();
        openTxModal(null, {
          type: 'expense',
          date: parsed.date,
          amount: parsed.amount,
          desc: parsed.desc,
          source: parsed.source,
          wallet: 'Kas Tunai',
          category: state.categories.includes('Operasional') ? 'Operasional' : (state.categories[0] || 'Kas Rutin'),
          receiptScan
        });
        if (parsed.amountDetected && parsed.dateDetected) {
          showToast('Kuitansi terbaca. Periksa data lalu simpan transaksi.', 'success');
        } else {
          showToast('Hasil scan terbuka. Nominal atau tanggal perlu diperiksa dan dilengkapi.', 'warning');
        }
      } catch (error) {
        console.error('Receipt OCR error:', error);
        if (document.getElementById('ocr-dropzone')) {
          document.getElementById('ocr-dropzone').classList.remove('hidden');
          document.getElementById('ocr-loading')?.classList.add('hidden');
        }
        showToast(error.message || 'Scan kuitansi gagal. Coba gunakan foto yang lebih jelas.', 'danger');
      } finally {
        if (worker) {
          try { await worker.terminate(); } catch (e) { /* abaikan kegagalan menutup worker */ }
        }
      }
    }

    function openTxModal(editId = null, prefill = null) {
      const existing = editId ? state.transactions.find(t => t.id === editId) : null;
      const data = existing || prefill || {
        type: 'expense',
        date: '2026-12-24',
        amount: '',
        desc: '',
        source: '',
        wallet: 'Kas Tunai',
        category: state.categories[0] || 'Kas Rutin',
      };

      const root = document.getElementById('modal-root');
      root.innerHTML = `
        <div class="modal-overlay fixed inset-0 z-[80] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4" onclick="if(event.target===this) closeModal()">
          <form onsubmit="saveTxForm(event, ${editId ? editId : 'null'})" class="bg-white rounded-2xl shadow-2xl border border-[#DCE8F2] w-full max-w-md overflow-hidden">
            <div class="px-5 py-3.5 bg-navy text-white flex items-center justify-between">
              <div class="font-bold text-sm">${editId ? 'Edit Transaksi' : 'Catat Transaksi Baru'}</div>
              <button type="button" onclick="closeModal()" class="text-slate-300 hover:text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="p-5 space-y-3 text-xs">
              ${data.receiptScan ? `<div class="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px]"><strong>Hasil scan kuitansi tersimpan pada transaksi.</strong><div class="mt-0.5 text-emerald-700">Periksa lagi nominal dan tanggal sebelum menekan Simpan.</div><details class="mt-2"><summary class="cursor-pointer font-semibold">Lihat teks hasil pemindaian</summary><pre class="mt-2 max-h-28 overflow-auto whitespace-pre-wrap text-[10px]">${escapeHTML(data.receiptScan.extractedText || '')}</pre></details></div>` : ''}
              <input type="hidden" name="receiptScan" value="${encodeURIComponent(JSON.stringify(data.receiptScan || null))}" />
              <div class="grid grid-cols-2 gap-2.5">
                <div>
                  <label class="block font-semibold text-navy mb-1">Jenis Transaksi</label>
                  <select name="type" class="w-full px-3 py-2 rounded-lg border border-[#DCE8F2] bg-white font-semibold">
                    <option value="income" ${data.type === 'income' ? 'selected' : ''}>Pemasukan (+)</option>
                    <option value="expense" ${data.type === 'expense' ? 'selected' : ''}>Pengeluaran (-)</option>
                  </select>
                </div>
                <div>
                  <label class="block font-semibold text-navy mb-1">Tanggal</label>
                  <input type="date" name="date" required value="${escapeHTML(data.date)}" class="w-full px-3 py-2 rounded-lg border border-[#DCE8F2]" />
                </div>
              </div>
              <div>
                <label class="block font-semibold text-navy mb-1">Nominal (Rp)</label>
                <input type="number" name="amount" required min="1" value="${data.amount}" placeholder="Contoh: 250000" class="money w-full px-3 py-2 rounded-lg border border-[#DCE8F2] font-bold" />
              </div>
              <div>
                <label class="block font-semibold text-navy mb-1">Deskripsi Transaksi</label>
                <input type="text" name="desc" required value="${escapeHTML(data.desc)}" placeholder="Contoh: Konsumsi Rapat Koordinasi" class="w-full px-3 py-2 rounded-lg border border-[#DCE8F2]" />
              </div>
              <div>
                <label class="block font-semibold text-navy mb-1">Sumber / Tujuan Dana</label>
                <input type="text" name="source" required value="${escapeHTML(data.source)}" placeholder="Contoh: Vendor Percetakan / Iuran Anggota" class="w-full px-3 py-2 rounded-lg border border-[#DCE8F2]" />
              </div>
              <div class="grid grid-cols-2 gap-2.5">
                <div>
                  <label class="block font-semibold text-navy mb-1">Dompet</label>
                  <select name="wallet" class="w-full px-3 py-2 rounded-lg border border-[#DCE8F2] bg-white">
                    <option value="Kas Tunai" ${data.wallet === 'Kas Tunai' ? 'selected' : ''}>Kas Tunai</option>
                    <option value="Rekening SeaBank" ${data.wallet === 'Rekening SeaBank' ? 'selected' : ''}>Rekening SeaBank</option>
                  </select>
                </div>
                <div>
                  <label class="block font-semibold text-navy mb-1">Kategori</label>
                  <select name="category" class="w-full px-3 py-2 rounded-lg border border-[#DCE8F2] bg-white">
                    ${state.categories.map(c => `<option value="${c}" ${data.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                  </select>
                </div>
              </div>
            </div>
            <div class="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onclick="closeModal()" class="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-muted hover:bg-white">Batal</button>
              <button type="submit" class="px-4 py-1.5 rounded-lg bg-navy hover:bg-navy-hover text-white text-xs font-bold">Simpan Transaksi</button>
            </div>
          </form>
        </div>
      `;
      lucide.createIcons();
    }

    function saveTxForm(e, editId) {
      e.preventDefault();
      const f = e.target;
      let receiptScan = null;
      try { receiptScan = JSON.parse(decodeURIComponent(f.receiptScan?.value || 'null')); } catch (err) { receiptScan = null; }
      if (!receiptScan && editId) {
        const oldTx = state.transactions.find(t => t.id === editId);
        receiptScan = oldTx?.receiptScan || null;
      }
      const obj = {
        ...(receiptScan ? { receiptScan } : {}),
        type: f.type.value,
        date: f.date.value,
        amount: parseInt(f.amount.value, 10) || 0,
        desc: f.desc.value.trim(),
        source: f.source.value.trim(),
        wallet: f.wallet.value,
        category: f.category.value,
      };
      if (editId) {
        const idx = state.transactions.findIndex(t => t.id === editId);
        if (idx !== -1) state.transactions[idx] = { ...state.transactions[idx], ...obj };
        showToast('Transaksi berhasil diperbarui.', 'success');
      } else {
        state.transactions.push({ id: state.nextTxId++, ...obj });
        showToast('Transaksi baru berhasil ditambahkan!', 'success');
      }
      closeModal();
      renderAll();
    }

    function openCategoryModal() {
      const root = document.getElementById('modal-root');
      root.innerHTML = `
        <div class="modal-overlay fixed inset-0 z-[80] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4" onclick="if(event.target===this) closeModal()">
          <div class="bg-white rounded-2xl shadow-2xl border border-[#DCE8F2] w-full max-w-sm overflow-hidden">
            <div class="px-5 py-3.5 bg-navy text-white flex items-center justify-between">
              <div class="font-bold text-sm">Kelola Kategori Kegiatan</div>
              <button onclick="closeModal()" class="text-slate-300 hover:text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="p-5 space-y-3">
              <form onsubmit="addCategory(event)" class="flex gap-2">
                <input type="text" name="cat" required placeholder="Nama kategori baru..." class="flex-1 px-3 py-1.5 rounded-lg border border-[#DCE8F2] text-xs" />
                <button type="submit" class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold">Tambah</button>
              </form>
              <div class="flex flex-wrap gap-1.5 pt-2">
                ${state.categories.map(c => `<span class="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-navy text-[11px] font-semibold">${c}</span>`).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
      lucide.createIcons();
    }

    function addCategory(e) {
      e.preventDefault();
      const val = e.target.cat.value.trim();
      if (val && !state.categories.includes(val)) {
        state.categories.push(val);
        showToast(`Kategori "${val}" ditambahkan.`, 'success');
      }
      openCategoryModal();
    }

    function openBulkWAModal() {
      const month = state.duesMonth;
      const unpaid = state.members.filter(m => !m.paid[month]);
      const namesList = unpaid.map((m, i) => `${i + 1}. ${m.name} (${m.nim})`).join('\n');
      const msg = `Assalamu'alaikum rekan-rekan HMP MPLM USG,\n\nMengingatkan dengan hormat bagi anggota yang belum menyelesaikan iuran kas bulan *${month}* sebesar *${formatRupiah(DUES_NOMINAL)}*:\n\n${namesList || '(Semua anggota sudah lunas!)'}\n\nPembayaran dapat disetorkan via Kas Tunai Bendahara atau Transfer SeaBank.\nTerima kasih atas kerja samanya.\n\n— Bendahara Umum HMP MPLM\n*SIKEU Maritim*`;

      openTextActionModal('Pengingat WA Massal', msg, 'https://wa.me/?text=' + encodeURIComponent(msg));
    }

    function openLpjWAModal() {
      const bal = computeBalances();
      const unpaid = state.members.filter(m => !m.paid['Desember 2026']).length;
      const msg = `*RINGKASAN KEUANGAN HMP MPLM USG*\nPeriode: ${state.lpjPeriod}\n\n• Kas Masuk: ${formatRupiah(bal.monthIn)}\n• Kas Keluar: ${formatRupiah(bal.monthOut)}\n• Total Saldo Akhir: *${formatRupiah(bal.totalBalance)}*\n  - Kas Tunai: ${formatRupiah(bal.cashBalance)}\n  - SeaBank: ${formatRupiah(bal.bankBalance)}\n• Anggota Belum Bayar Iuran Des: ${unpaid} orang\n\nLink Transparansi Publik:\nhttps://sikeu-maritim.usg.ac.id/transparansi\n\n— Bendahara Umum HMP MPLM`;
      openTextActionModal('Kirim Ringkasan LPJ ke Grup WA', msg, 'https://wa.me/?text=' + encodeURIComponent(msg));
    }

    function openShareLinkModal() {
      const link = location.origin;
      openTextActionModal('Bagikan Link Transparansi (Read-Only)', link, 'https://wa.me/?text=' + encodeURIComponent('Cek transparansi keuangan HMP MPLM USG di SIKEU Maritim: ' + link));
    }

    function openTextActionModal(title, text, waUrl) {
      const root = document.getElementById('modal-root');
      root.innerHTML = `
        <div class="modal-overlay fixed inset-0 z-[80] bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4" onclick="if(event.target===this) closeModal()">
          <div class="bg-white rounded-2xl shadow-2xl border border-[#DCE8F2] w-full max-w-md overflow-hidden">
            <div class="px-5 py-3.5 bg-[#16A34A] text-white flex items-center justify-between">
              <div class="font-bold text-sm flex items-center gap-2"><i data-lucide="message-circle" class="w-4 h-4"></i>${title}</div>
              <button onclick="closeModal()" class="text-white/80 hover:text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="p-5 space-y-3">
              <textarea id="modal-copy-area" rows="8" readonly class="w-full p-3 rounded-xl border border-[#DCE8F2] bg-slate-50 text-xs font-mono text-navy focus:outline-none">${text}</textarea>
              <div class="flex flex-wrap justify-end gap-2">
                <button onclick="copyTextFallback(document.getElementById('modal-copy-area').value)" class="px-3.5 py-2 rounded-lg border border-[#DCE8F2] hover:bg-sky-50 text-navy text-xs font-bold flex items-center gap-1.5">
                  <i data-lucide="copy" class="w-3.5 h-3.5"></i> Salin Teks
                </button>
                <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-lg bg-[#25D366] hover:bg-[#16A34A] text-white text-xs font-bold flex items-center gap-1.5">
                  <i data-lucide="send" class="w-3.5 h-3.5"></i> Buka WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      `;
      lucide.createIcons();
    }

    // =========================================================
    // 8. INIT ON LOAD
    // =========================================================
    window.addEventListener('DOMContentLoaded', () => {
      renderAll();
    });
  
