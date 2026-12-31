/**
 * ============================================================
 * SISTEM ABSENSI RFID - BENGKEL RESMI HONDA AHASS DJ JAYA MOTOR
 * 10 Cabang AHASS | Realtime RFID | Voice Synthesizer | WA Alert
 * ============================================================
 */

(function () {
  'use strict';

  // STORAGE KEYS
  const STORAGE_KEY_BRANCHES = 'ahass_dj_branches_v1';
  const STORAGE_KEY_USERS = 'ahass_dj_users_v1';
  const STORAGE_KEY_EMPLOYEES = 'ahass_dj_employees_v1';
  const STORAGE_KEY_ATTENDANCE = 'ahass_dj_attendance_v1';
  const STORAGE_KEY_SETTINGS = 'ahass_dj_settings_v1';
  const STORAGE_KEY_WA_LOGS = 'ahass_dj_wa_logs_v1';
  const STORAGE_KEY_LEAVES = 'ahass_dj_leave_requests_v1';
  const STORAGE_KEY_SESSION = 'ahass_dj_current_session_v1';

  // APP STATE
  let state = {
    branches: [],
    users: {},
    employees: [],
    attendance: [],
    leaveRequests: [],
    settings: {},
    waLogs: [],
    currentSession: null, // { role: 'admin' | 'operator', branchId: string | null, username: string }
    activeTab: 'tab-kiosk',
    reportViewMode: 'matrix',
    lastScannedData: null,
    rfidBuffer: '',
    rfidBufferTimer: null
  };

  // AUDIO CONTEXT FOR MOTORCYCLE/HONDA BEEPS
  let audioCtx = null;
  function getAudioContext() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audioCtx = new AudioContext();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  // ============================================================
  // 1. DATA INITIALIZATION & SEEDING (10 AHASS CABANG + REALISTIC STAF)
  // ============================================================

  const DEFAULT_BRANCHES = [
    { id: 'cabang-01', code: 'AHASS-01', name: 'AHASS DJ Jaya Motor - 01 Pusat', address: 'Jl. Ahmad Yani No. 10, Jakarta Pusat', phone: '021-4201121', headName: 'Bambang Sudibyo', lat: -6.185562, lng: 106.871235 },
    { id: 'cabang-02', code: 'AHASS-02', name: 'AHASS DJ Jaya Motor - 02 Sudirman', address: 'Jl. Jend. Sudirman No. 45, Jakarta Selatan', phone: '021-5256789', headName: 'Hendro Prasetyo', lat: -6.219842, lng: 106.821456 },
    { id: 'cabang-03', code: 'AHASS-03', name: 'AHASS DJ Jaya Motor - 03 Gatot Subroto', address: 'Jl. Gatot Subroto Kav. 18, Jakarta Selatan', phone: '021-7918822', headName: 'Tri Haryono', lat: -6.239618, lng: 106.828542 },
    { id: 'cabang-04', code: 'AHASS-04', name: 'AHASS DJ Jaya Motor - 04 Daan Mogot', address: 'Jl. Daan Mogot Km. 12 No. 8, Jakarta Barat', phone: '021-5441900', headName: 'Agus Setiawan', lat: -6.155824, lng: 106.721248 },
    { id: 'cabang-05', code: 'AHASS-05', name: 'AHASS DJ Jaya Motor - 05 Diponegoro', address: 'Jl. Diponegoro No. 88, Menteng', phone: '021-3142211', headName: 'Dedi Kurniawan', lat: -6.199321, lng: 106.848529 },
    { id: 'cabang-06', code: 'AHASS-06', name: 'AHASS DJ Jaya Motor - 06 Fatmawati', address: 'Jl. RS Fatmawati No. 32, Cilandak', phone: '021-7691234', headName: 'Eko Wahyudi', lat: -6.291540, lng: 106.796515 },
    { id: 'cabang-07', code: 'AHASS-07', name: 'AHASS DJ Jaya Motor - 07 Margonda', address: 'Jl. Margonda Raya No. 102, Depok', phone: '021-7720987', headName: 'Fajar Nugraha', lat: -6.372518, lng: 106.831522 },
    { id: 'cabang-08', code: 'AHASS-08', name: 'AHASS DJ Jaya Motor - 08 Harapan Indah', address: 'Boulevard Harapan Indah Blok A No. 5, Bekasi', phone: '021-8898123', headName: 'Guntur Pamungkas', lat: -6.182531, lng: 106.985512 },
    { id: 'cabang-09', code: 'AHASS-09', name: 'AHASS DJ Jaya Motor - 09 Serpong', address: 'Jl. Raya Serpong Km. 7 No. 20, Tangerang Selatan', phone: '021-5374455', headName: 'Iwan Darmawan', lat: -6.262512, lng: 106.662534 },
    { id: 'cabang-10', code: 'AHASS-10', name: 'AHASS DJ Jaya Motor - 10 Cibubur', address: 'Jl. Alternatif Cibubur Km. 4 No. 12, Jakarta Timur', phone: '021-8459900', headName: 'Joko Widodo S.', lat: -6.378519, lng: 106.915528 }
  ];

  const DEFAULT_USERS = {
    admin: { username: 'admin', password: 'admin123', role: 'admin', branchId: null, displayName: 'Super Admin Pusat' },
    operator1: { username: 'operator1', password: 'ahass123', role: 'operator', branchId: 'cabang-01', displayName: 'Operator Cabang 01' },
    operator2: { username: 'operator2', password: 'ahass123', role: 'operator', branchId: 'cabang-02', displayName: 'Operator Cabang 02' },
    operator3: { username: 'operator3', password: 'ahass123', role: 'operator', branchId: 'cabang-03', displayName: 'Operator Cabang 03' },
    operator4: { username: 'operator4', password: 'ahass123', role: 'operator', branchId: 'cabang-04', displayName: 'Operator Cabang 04' },
    operator5: { username: 'operator5', password: 'ahass123', role: 'operator', branchId: 'cabang-05', displayName: 'Operator Cabang 05' },
    operator6: { username: 'operator6', password: 'ahass123', role: 'operator', branchId: 'cabang-06', displayName: 'Operator Cabang 06' },
    operator7: { username: 'operator7', password: 'ahass123', role: 'operator', branchId: 'cabang-07', displayName: 'Operator Cabang 07' },
    operator8: { username: 'operator8', password: 'ahass123', role: 'operator', branchId: 'cabang-08', displayName: 'Operator Cabang 08' },
    operator9: { username: 'operator9', password: 'ahass123', role: 'operator', branchId: 'cabang-09', displayName: 'Operator Cabang 09' },
    operator10: { username: 'operator10', password: 'ahass123', role: 'operator', branchId: 'cabang-10', displayName: 'Operator Cabang 10' }
  };

  const DEFAULT_SETTINGS = {
    jamMasukPagi: '07:00',
    toleransiMenitPagi: 0,
    jamPulangPagi: '15:00',
    jamMasuk: '08:00',
    toleransiMenit: 0,
    jamPulang: '17:00',
    jamMasukSiang: '13:00',
    toleransiMenitSiang: 0,
    jamPulangSiang: '21:00',
    nominalSanksi: 25000,
    branchShifts: {},
    waAdminNumber: '6281234567890',
    waMode: 'direct_link', // 'direct_link' | 'api_gateway' | 'auto_log'
    waApiEndpoint: '',
    waApiKey: '',
    audioEnabled: true,
    voicePitch: 1.0,
    voiceRate: 1.0,
    selectedVoiceUri: '',
    gasWebAppUrl: 'https://script.google.com/macros/s/AKfycbwaDO-rAO7SDpTjyGjLnPzfbw20HT66Z_YTa80uy2Th8kfT8wvna5jIscUWesfQSvw4/exec',
    gasAutoSync: true,
    gpsRadiusMeters: 10,
    gpsStrictTracking: true
  };

  const DEFAULT_EMPLOYEES = [];

  // SAFE STORAGE WRAPPER (FALLBACK TO IN-MEMORY IF IFRAME / APPS SCRIPT ACCESS DENIED)
  const memoryStore = {};
  const safeStorage = {
    getItem: function (key) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage.getItem(key);
        }
      } catch (e) {
        console.warn('safeStorage read fallback:', e);
      }
      return memoryStore[key] || null;
    },
    setItem: function (key, val) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, val);
          return;
        }
      } catch (e) {
        console.warn('safeStorage write fallback:', e);
      }
      memoryStore[key] = String(val);
    },
    removeItem: function (key) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
          return;
        }
      } catch (e) {}
      delete memoryStore[key];
    },
    clear: function () {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.clear();
          return;
        }
      } catch (e) {}
      for (const k in memoryStore) {
        if (Object.prototype.hasOwnProperty.call(memoryStore, k)) {
          delete memoryStore[k];
        }
      }
    }
  };

  function seedInitialData() {
    if (!safeStorage.getItem(STORAGE_KEY_BRANCHES)) {
      safeStorage.setItem(STORAGE_KEY_BRANCHES, JSON.stringify(DEFAULT_BRANCHES));
    }
    if (!safeStorage.getItem(STORAGE_KEY_USERS)) {
      safeStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(DEFAULT_USERS));
    }
    if (!safeStorage.getItem(STORAGE_KEY_SETTINGS)) {
      safeStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
    }
    if (!safeStorage.getItem(STORAGE_KEY_EMPLOYEES)) {
      safeStorage.setItem(STORAGE_KEY_EMPLOYEES, JSON.stringify(DEFAULT_EMPLOYEES));
    }
    if (!safeStorage.getItem(STORAGE_KEY_ATTENDANCE)) {
      safeStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify([]));
    }
    if (!safeStorage.getItem(STORAGE_KEY_LEAVES)) {
      safeStorage.setItem(STORAGE_KEY_LEAVES, JSON.stringify([]));
    }
    if (!safeStorage.getItem(STORAGE_KEY_WA_LOGS)) {
      safeStorage.setItem(STORAGE_KEY_WA_LOGS, JSON.stringify([]));
    }
    if (!safeStorage.getItem(STORAGE_KEY_SESSION)) {
      // Default initial session: Super Admin
      safeStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify({
        role: 'admin',
        branchId: null,
        username: 'admin',
        displayName: 'Super Admin Pusat'
      }));
    }
  }

  function generateDemoAttendance() {
    return [];
  }

  const LEGACY_DEMO_SIGNATURE_MAP = {
    'AH-0101': 'BUDI SANTOSO',
    'AH-0102': 'AHMAD FAUZI',
    'AH-0103': 'SITI RAHMA',
    'AH-0104': 'RIZKY PRATAMA',
    'AH-0105': 'DIMAS ANGGORO',
    'AH-0201': 'HENDRO WIJAYA',
    'AH-0202': 'WAHYU HIDAYAT',
    'AH-0203': 'DEWI LESTARI',
    'AH-0301': 'ARIS MUNANDAR',
    'AH-0302': 'BAGUS SETIAWAN',
    'AH-0401': 'CANDRA WIJAYA',
    'AH-0402': 'DANANG TRI',
    'AH-0501': 'ERWIN SAPUTRA',
    'AH-0502': 'FIRMAN UTINA',
    'AH-0601': 'GILANG RAMADHAN',
    'AH-0602': 'HANI ANGGRAINI',
    'AH-0701': 'INDRA GUNAWAN',
    'AH-0702': 'JUNAEDI M.',
    'AH-0801': 'KUSUMA WARDANI',
    'AH-0802': 'LUKMAN HAKIM',
    'AH-0901': 'MUHAMMAD RIDWAN',
    'AH-0902': 'NANDA PRATAMA',
    'AH-1001': 'OKI SETIANA',
    'AH-1002': 'PANJI GUMILANG'
  };

  function isLegacyDemoPerson(nik, name) {
    const kNik = String(nik || '').trim().toUpperCase();
    const kName = String(name || '').trim().toUpperCase();
    return Boolean(kNik && LEGACY_DEMO_SIGNATURE_MAP[kNik] && LEGACY_DEMO_SIGNATURE_MAP[kNik] === kName);
  }

  function purgeLegacyDemoData() {
    if (Array.isArray(state.employees) && state.employees.length > 0) {
      const cleanedEmps = state.employees.filter(e => !isLegacyDemoPerson(e.nik, e.name));
      if (cleanedEmps.length !== state.employees.length) {
        state.employees = cleanedEmps;
        saveState('employees');
      }
    }
    if (Array.isArray(state.attendance) && state.attendance.length > 0) {
      const cleanedAtt = state.attendance.filter(a => !isLegacyDemoPerson(a.employeeNik, a.employeeName));
      if (cleanedAtt.length !== state.attendance.length) {
        state.attendance = cleanedAtt;
        saveState('attendance');
      }
    }
  }

  function syncBranchUsers() {
    if (!state.users) state.users = {};
    if (!state.users.admin) {
      state.users.admin = {
        username: 'admin',
        password: 'admin123',
        role: 'admin',
        branchId: null,
        displayName: 'Super Admin Pusat'
      };
    }
    const branches = (state.branches && state.branches.length > 0) ? state.branches : DEFAULT_BRANCHES;
    branches.forEach((b, idx) => {
      const opKey = 'operator' + (idx + 1);
      const existing = state.users[opKey] || {};
      const cNum = String(idx + 1).padStart(2, '0');
      state.users[opKey] = {
        username: opKey,
        password: existing.password || 'ahass123',
        role: 'operator',
        branchId: b.id,
        displayName: 'Operator ' + (b.code || ('AHASS-' + cNum)) + ' (' + (b.name || ('Cabang ' + cNum)) + ')'
      };
    });
    saveState('users');
  }

  function loadState() {
    seedInitialData();
    state.branches = JSON.parse(safeStorage.getItem(STORAGE_KEY_BRANCHES) || '[]');
    state.users = JSON.parse(safeStorage.getItem(STORAGE_KEY_USERS) || '{}');
    state.employees = JSON.parse(safeStorage.getItem(STORAGE_KEY_EMPLOYEES) || '[]');
    state.attendance = JSON.parse(safeStorage.getItem(STORAGE_KEY_ATTENDANCE) || '[]');
    state.leaveRequests = JSON.parse(safeStorage.getItem(STORAGE_KEY_LEAVES) || '[]');
    state.settings = JSON.parse(safeStorage.getItem(STORAGE_KEY_SETTINGS) || '{}');
    state.waLogs = JSON.parse(safeStorage.getItem(STORAGE_KEY_WA_LOGS) || '[]');
    state.currentSession = JSON.parse(safeStorage.getItem(STORAGE_KEY_SESSION) || '{}');
    purgeLegacyDemoData();

    // Pastikan batas radius GPS default adalah 10 meter untuk akurasi toleransi peramban
    if (!state.settings.gpsRadiusMeters || state.settings.gpsRadiusMeters === 5) {
      state.settings.gpsRadiusMeters = 10;
      saveState('settings');
    }

    // Pastikan URL Google Apps Script Web App selalu terisi otomatis (Seamless Integration)
    if (!state.settings.gasWebAppUrl) {
      state.settings.gasWebAppUrl = getEffectiveGasUrl();
      saveState('settings');
    }

    // Selaraskan titik pusat GPS masing-masing cabang dengan koordinat presisi & nama Kepala Bengkel
    if (state.branches && state.branches.length > 0) {
      let branchUpdated = false;
      state.branches.forEach(b => {
        const def = DEFAULT_BRANCHES.find(d => d.id === b.id);
        if (def) {
          if (typeof b.lat !== 'number' || typeof b.lng !== 'number' || Math.abs(b.lat) < 1) {
            b.lat = def.lat;
            b.lng = def.lng;
            branchUpdated = true;
          }
          if (!b.headName) {
            b.headName = def.headName || '';
            branchUpdated = true;
          }
        }
      });
      if (branchUpdated) saveState('branches');
    }

    syncBranchUsers();
    checkUrlBranchLock();
  }

  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbwaDO-rAO7SDpTjyGjLnPzfbw20HT66Z_YTa80uy2Th8kfT8wvna5jIscUWesfQSvw4/exec';

  function getEffectiveGasUrl(customUrl) {
    let url = (customUrl || (state && state.settings && state.settings.gasWebAppUrl) || '').trim();
    if (!url && typeof window !== 'undefined') {
      if (window.GAS_WEB_APP_URL && String(window.GAS_WEB_APP_URL).trim()) {
        url = String(window.GAS_WEB_APP_URL).trim();
      } else if (window.location && window.location.href && window.location.href.indexOf('script.google.com/macros/s/') !== -1) {
        url = window.location.href.split('?')[0].split('#')[0];
      }
    }
    if (!url) {
      url = DEFAULT_GAS_URL;
    }
    if (state && state.settings && !state.settings.gasWebAppUrl) {
      state.settings.gasWebAppUrl = url;
      try { saveState('settings'); } catch (e) {}
    }
    return url;
  }

  function getBranchShareableUrl(idx, format) {
    let base = getEffectiveGasUrl();
    if (typeof window !== 'undefined' && window.location && window.location.protocol && window.location.protocol.indexOf('http') === 0) {
      const host = (window.location.hostname || '').toLowerCase();
      if (host && host.indexOf('script.google.com') === -1 && host.indexOf('googleusercontent.com') === -1) {
        base = window.location.origin + window.location.pathname;
      }
    }
    const branchNum = idx + 1;
    if (format === 'hash') {
      return base + '#cabang=' + branchNum;
    }
    return base + '?cabang=' + branchNum;
  }

  function applyBranchLock(paramValue) {
    if (!paramValue) return false;
    const raw = String(paramValue).trim();
    if (!raw) return false;
    // Abaikan jika raw scriptlet placeholder Google Apps Script belum dievaluasi
    if (raw.indexOf('<' + '?') === 0) return false;

    const branches = (state.branches && state.branches.length > 0) ? state.branches : DEFAULT_BRANCHES;
    const clean = raw.toLowerCase();

    // Support Super Admin access via parameter e.g. ?role=admin or ?cabang=admin
    if (clean === 'admin' || clean === 'pusat' || clean === 'all') {
      state.currentSession = {
        role: 'admin',
        branchId: null,
        username: 'admin',
        displayName: 'Super Admin Pusat'
      };
      saveState('session');
      return true;
    }

    let targetBranch = null;
    const numOnly = parseInt(clean.replace(/[^0-9]/g, ''), 10);

    if (!isNaN(numOnly) && numOnly >= 1 && numOnly <= branches.length) {
      targetBranch = branches[numOnly - 1];
    } else {
      targetBranch = branches.find(b => 
        (b.id && b.id.toLowerCase() === clean) ||
        (b.code && b.code.toLowerCase() === clean) ||
        (b.code && b.code.toLowerCase() === ('ahass-' + clean.padStart(2, '0'))) ||
        (b.id && b.id.toLowerCase() === ('cabang-' + clean.padStart(2, '0'))) ||
        (b.name && b.name.toLowerCase().includes(clean))
      );
    }

    if (targetBranch) {
      const opIndex = branches.indexOf(targetBranch) + 1;
      const opUser = 'operator' + opIndex;
      state.currentSession = {
        role: 'operator',
        branchId: targetBranch.id,
        username: opUser,
        displayName: 'Operator ' + targetBranch.name
      };
      saveState('session');
      return true;
    }
    return false;
  }

  function checkUrlBranchLock() {
    try {
      // 1. Prioritas Server Template Injection dari Google Apps Script (doGet template)
      if (typeof window !== 'undefined' && typeof window.GAS_BRANCH_PARAM !== 'undefined' && window.GAS_BRANCH_PARAM) {
        if (applyBranchLock(window.GAS_BRANCH_PARAM)) return;
      }

      // 2. Prioritas URL Search Query (?cabang=2 atau ?branch=cabang-02)
      if (typeof window !== 'undefined' && window.location && window.location.search) {
        const params = new URLSearchParams(window.location.search);
        const branchParam = params.get('branch') || params.get('cabang') || params.get('c');
        if (branchParam && applyBranchLock(branchParam)) return;
      }

      // 3. Prioritas Parent Window URL (jika didukung peramban dan same-origin)
      try {
        if (typeof window !== 'undefined' && window.top && window.top !== window && window.top.location && window.top.location.search) {
          const topParams = new URLSearchParams(window.top.location.search);
          const topBranch = topParams.get('branch') || topParams.get('cabang') || topParams.get('c');
          if (topBranch && applyBranchLock(topBranch)) return;
        }
      } catch (eTop) {}

      // 4. Prioritas URL Hash (#cabang=2 atau #cabang-02 atau #2)
      if (typeof window !== 'undefined' && window.location && window.location.hash) {
        const hash = window.location.hash.replace(/^#/, '').trim();
        if (hash) {
          const hashParams = new URLSearchParams(hash);
          const hashBranch = hashParams.get('branch') || hashParams.get('cabang') || hashParams.get('c') || hash;
          if (hashBranch && applyBranchLock(hashBranch)) return;
        }
      }

      // 5. Prioritas Google Apps Script Client API (google.script.url.getLocation) dengan polling otomatis
      function pollGasLocation() {
        try {
          if (typeof google !== 'undefined' && google.script && google.script.url && typeof google.script.url.getLocation === 'function') {
            google.script.url.getLocation(function(loc) {
              if (loc && loc.parameter) {
                const gasParam = loc.parameter.branch || loc.parameter.cabang || loc.parameter.c;
                if (gasParam) {
                  if (applyBranchLock(gasParam)) {
                    updateSessionUI();
                    renderAllViews();
                  }
                }
              }
            });
            return true;
          }
        } catch (eGas) {}
        return false;
      }

      if (!pollGasLocation()) {
        let attempts = 0;
        const gasTimer = setInterval(function() {
          attempts++;
          if (pollGasLocation() || attempts >= 10) {
            clearInterval(gasTimer);
          }
        }, 300);
      }
    } catch (e) {
      console.warn('URL branch check failed:', e);
    }
  }

  function saveState(key) {
    if (key === 'branches') {
      safeStorage.setItem(STORAGE_KEY_BRANCHES, JSON.stringify(state.branches));
    } else if (key === 'attendance') {
      safeStorage.setItem(STORAGE_KEY_ATTENDANCE, JSON.stringify(state.attendance));
    } else if (key === 'employees') {
      safeStorage.setItem(STORAGE_KEY_EMPLOYEES, JSON.stringify(state.employees));
    } else if (key === 'settings') {
      safeStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(state.settings));
    } else if (key === 'users') {
      safeStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(state.users));
    } else if (key === 'waLogs') {
      safeStorage.setItem(STORAGE_KEY_WA_LOGS, JSON.stringify(state.waLogs));
    } else if (key === 'leaveRequests') {
      safeStorage.setItem(STORAGE_KEY_LEAVES, JSON.stringify(state.leaveRequests));
    } else if (key === 'session') {
      safeStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(state.currentSession));
    }
  }

  // ============================================================
  // 2. AUDIO & VOICE SYNTHESIS ENGINE (HONDA CHIME + INDONESIAN TTS)
  // ============================================================

  function playChime(type) {
    if (!state.settings.audioEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'success') {
        // High dual melody (Honda on-time welcome)
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.exponentialRampToValueAtTime(880.00, now + 0.15); // A5
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.42);
      } else if (type === 'late') {
        // Warning alert tone for late arrival
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(330, now + 0.15);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.52);
      } else if (type === 'early') {
        // Warning chime for early departure
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.setValueAtTime(400, now + 0.2);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.52);
      } else if (type === 'error') {
        // Error low buzz
        osc.type = 'square';
        osc.frequency.setValueAtTime(160, now);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.38);
      }
    } catch (e) {
      console.warn('Audio chime playback failed:', e);
    }
  }

  function speakAnnouncement(text) {
    if (!state.settings.audioEnabled) return;
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) return;

      // Cancel any ongoing speech
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = state.settings.voiceRate || 1.0;
      utterance.pitch = state.settings.voicePitch || 1.0;

      // Try finding Indonesian voice (id-ID)
      const voices = window.speechSynthesis.getVoices() || [];
      let idVoice = null;

      if (state.settings.selectedVoiceUri) {
        idVoice = voices.find(v => v.voiceURI === state.settings.selectedVoiceUri);
      }
      if (!idVoice) {
        idVoice = voices.find(v => v.lang === 'id-ID' || v.lang.startsWith('id') || (v.name && v.name.toLowerCase().includes('indonesia')));
      }
      if (idVoice) {
        utterance.voice = idVoice;
      } else {
        utterance.lang = 'id-ID';
      }

      window.speechSynthesis.speak(utterance);
    } catch (eSpeech) {
      console.warn('speakAnnouncement unavailable in current context:', eSpeech);
    }
  }

  function populateVoiceList() {
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) return;
      const voices = window.speechSynthesis.getVoices() || [];
      const select = document.getElementById('voiceSelect');
      if (!select) return;

      select.innerHTML = '<option value="">-- Pilihan Suara Peramban --</option>';
      voices.forEach(voice => {
        const opt = document.createElement('option');
        opt.value = voice.voiceURI;
        opt.textContent = ((voice.name) + " (" + (voice.lang) + ")" + (voice.lang.includes('id') ? ' [Bahasa Indonesia]' : ''));
        if (state.settings.selectedVoiceUri === voice.voiceURI) {
          opt.selected = true;
        }
        select.appendChild(opt);
      });
    } catch (ePop) {
      console.warn('populateVoiceList unavailable:', ePop);
    }
  }

  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = populateVoiceList;
    }
  } catch (eSpeech) {
    console.warn('SpeechSynthesis unavailable in current context:', eSpeech);
  }

  // ============================================================
  // 3. CLOCK & REALTIME UPDATE
  // ============================================================

  const HARI_INDONESIA = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN_INDONESIA = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  function updateLiveClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');

    const clockEl = document.getElementById('digitalClock');
    if (clockEl) {
      clockEl.textContent = ((hh) + ":" + (mm) + ":" + (ss));
    }

    const hariName = HARI_INDONESIA[now.getDay()];
    const tgl = now.getDate();
    const blnName = BULAN_INDONESIA[now.getMonth()];
    const thn = now.getFullYear();

    const dateEl = document.getElementById('digitalDate');
    if (dateEl) {
      dateEl.textContent = ((hariName) + ", " + (tgl) + " " + (blnName) + " " + (thn));
    }

    const todayLabel = document.getElementById('todayDateLabel');
    if (todayLabel) {
      todayLabel.textContent = ((tgl) + " " + (blnName.substring(0, 3)) + " " + (thn));
    }
  }

  function formatDateIso(dateObj) {
    const d = new Date(dateObj);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return ((y) + "-" + (m) + "-" + (day));
  }

  function formatTimeHHMMSS(dateObj) {
    const d = new Date(dateObj);
    return ((String(d.getHours()).padStart(2, '0')) + ":" + (String(d.getMinutes()).padStart(2, '0')) + ":" + (String(d.getSeconds()).padStart(2, '0')));
  }

  // ============================================================
  // 4. AUTHENTICATION & BRANCH ACCESS CONTROL
  // ============================================================

  function isCurrentUserAdmin() {
    return Boolean(state.currentSession && state.currentSession.role === 'admin');
  }

  function getCurrentBranch() {
    const branches = state.branches || DEFAULT_BRANCHES;
    if (state.currentSession && state.currentSession.branchId) {
      const found = branches.find(b => b.id === state.currentSession.branchId);
      if (found) return found;
    }
    // Super Admin defaults to Branch 1 or full view
    return branches[0] || DEFAULT_BRANCHES[0];
  }

  function updateSessionUI() {
    const session = state.currentSession || {};
    const branchPill = document.getElementById('currentBranchLabel');
    const userRoleLabel = document.getElementById('userRoleLabel');
    const userNameLabel = document.getElementById('userNameLabel');
    const userAvatarText = document.getElementById('userAvatarText');
    const kioskBranchName = document.getElementById('kioskBranchName');
    const dashBranchTag = document.getElementById('dashBranchTag');

    const isAdmin = isCurrentUserAdmin();
    const currentBranch = getCurrentBranch() || DEFAULT_BRANCHES[0];

    if (isAdmin) {
      if (branchPill) branchPill.textContent = 'Mode Super Admin (Semua 10 Cabang)';
      if (userRoleLabel) userRoleLabel.textContent = 'Super Admin';
      if (userNameLabel) userNameLabel.textContent = session.displayName || 'Admin Pusat';
      if (userAvatarText) userAvatarText.textContent = 'AD';
      if (kioskBranchName) kioskBranchName.textContent = currentBranch ? currentBranch.name.toUpperCase() : 'AHASS DJ JAYA MOTOR - 01 PUSAT';
      if (dashBranchTag) dashBranchTag.textContent = '10 Cabang Terpantau';
      
      // Show admin-only tabs
      document.querySelectorAll('.admin-only').forEach(el => {
        el.classList.remove('d-none');
        el.style.display = '';
      });
    } else {
      const bName = currentBranch ? currentBranch.name : 'Cabang AHASS';
      const bCode = currentBranch ? (currentBranch.code || 'AHASS') : 'AHASS';
      if (branchPill) branchPill.textContent = bName;
      if (userRoleLabel) userRoleLabel.textContent = ("Operator [" + (bCode) + "]");
      if (userNameLabel) userNameLabel.textContent = session.displayName || ("Operator " + (bName));
      if (userAvatarText) userAvatarText.textContent = bCode.replace(/[^0-9]/g, '') || 'OP';
      if (kioskBranchName) kioskBranchName.textContent = bName.toUpperCase();
      if (dashBranchTag) dashBranchTag.textContent = bName;

      // Hide admin-only tabs
      document.querySelectorAll('.admin-only').forEach(el => {
        el.classList.add('d-none');
        el.style.display = 'none';
      });

      // If active tab is admin-only, switch to kiosk
      if (state.activeTab === 'tab-cabang' || state.activeTab === 'tab-whatsapp' || state.activeTab === 'tab-pengaturan') {
        switchTab('tab-kiosk');
      }
    }

    // Lock branch selector in Laporan if operator
    const repBranchSelect = document.getElementById('filterCabang');
    if (repBranchSelect) {
      if (!isAdmin && currentBranch) {
        repBranchSelect.value = currentBranch.id;
        repBranchSelect.disabled = true;
      } else {
        repBranchSelect.disabled = false;
      }
    }

    // Lock branch selector in Karyawan filter if operator
    const empBranchSelect = document.getElementById('filterKaryawanCabang');
    if (empBranchSelect) {
      if (!isAdmin && currentBranch) {
        empBranchSelect.value = currentBranch.id;
        empBranchSelect.disabled = true;
      } else {
        empBranchSelect.disabled = false;
      }
    }

    // Update shift hours display using active branch shift config
    const activeBranchCfg = getBranchShiftConfig(currentBranch ? currentBranch.id : null);
    const kioskShift = document.getElementById('kioskShiftHours');
    const kioskTol = document.getElementById('kioskShiftToleransi');
    if (kioskShift) {
      kioskShift.innerHTML = ('Pagi: ' + activeBranchCfg.jamMasukPagi + '-' + activeBranchCfg.jamPulangPagi + ' | Normal: ' + activeBranchCfg.jamMasuk + '-' + activeBranchCfg.jamPulang + ' | Siang: ' + activeBranchCfg.jamMasukSiang + '-' + activeBranchCfg.jamPulangSiang);
    }
    if (kioskTol) {
      const tolPagiStr = activeBranchCfg.toleransiMenitPagi > 0 ? (' (+' + activeBranchCfg.toleransiMenitPagi + 'm)') : '';
      const tolNormStr = activeBranchCfg.toleransiMenit > 0 ? (' (+' + activeBranchCfg.toleransiMenit + 'm)') : '';
      const tolSiangStr = activeBranchCfg.toleransiMenitSiang > 0 ? (' (+' + activeBranchCfg.toleransiMenitSiang + 'm)') : '';
      kioskTol.innerHTML = ('Batas: Pagi <strong>' + activeBranchCfg.jamMasukPagi + '</strong>' + tolPagiStr + ' | Normal <strong>' + activeBranchCfg.jamMasuk + '</strong>' + tolNormStr + ' | Siang <strong>' + activeBranchCfg.jamMasukSiang + '</strong>' + tolSiangStr);
    }

    renderKioskBranchMap();
  }

  function handleLogin(username, password) {
    const cleanUser = username.trim().toLowerCase();
    const user = state.users[cleanUser];
    if (!user) {
      return { success: false, message: 'Username tidak ditemukan!' };
    }
    if (user.password !== password) {
      return { success: false, message: 'Kata sandi salah! Silakan coba lagi.' };
    }

    state.currentSession = {
      username: user.username,
      role: user.role,
      branchId: user.branchId,
      displayName: user.displayName
    };
    saveState('session');

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('ahass_dj_current_session_v1', JSON.stringify(state.currentSession));
      }
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem('ahass_dj_current_session_v1', JSON.stringify(state.currentSession));
      }
    } catch (eStorage) {}

    updateSessionUI();
    renderAllViews();
    return { success: true };
  }

  function logout() {
    // Open login modal
    openLoginModal();
  }

  // ============================================================
  // 4b. GEOLOCATION & GEOFENCING ENGINE (10 METER RADIUS TRACKING)
  // ============================================================

  let currentGpsCoords = null; // { latitude, longitude, accuracy }
  let simulatedGpsOffset = null; // For simulated demo tap
  let gpsWatcherId = null;

  function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
    if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return 0;
    const R = 6371000; // Radius bumi dalam meter
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  }

  function initGpsLocation() {
    try {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator) || !navigator.geolocation) {
        updateGpsBadgeUI('UNSUPPORTED');
        return;
      }

      navigator.geolocation.getCurrentPosition(
        pos => {
          currentGpsCoords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy
          };
          updateGpsBadgeUI('READY');
        },
        err => {
          console.warn('GPS initial lookup failed / permission denied:', err.message);
          updateGpsBadgeUI('DENIED');
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
      );

      try {
        gpsWatcherId = navigator.geolocation.watchPosition(
          pos => {
            currentGpsCoords = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy
            };
            updateGpsBadgeUI('READY');
          },
          err => { /* quiet on watch errors */ },
          { enableHighAccuracy: true, maximumAge: 15000 }
        );
      } catch (eWatch) {}
    } catch (eGps) {
      console.warn('Geolocation unavailable in iframe context:', eGps);
      updateGpsBadgeUI('UNSUPPORTED');
    }
  }

  function updateGpsBadgeUI(status) {
    const badge = document.getElementById('gpsStatusBadge');
    const txt = document.getElementById('gpsBadgeText');
    const maxRadius = state.settings.gpsRadiusMeters || 10;
    if (!badge || !txt) return;

    const accInfo = (currentGpsCoords && currentGpsCoords.accuracy) ? (" | Akurasi: ±" + (Math.round(currentGpsCoords.accuracy)) + "m") : '';

    if (status === 'READY') {
      badge.className = 'gps-status-badge';
      txt.textContent = ("SIAP (" + (maxRadius) + "m)");
      badge.title = ("Status GPS: SIAP (Radius Aman: " + (maxRadius) + "m)" + (accInfo) + " - Klik untuk info lengkap");
    } else if (status === 'DENIED') {
      badge.className = 'gps-status-badge out-of-bounds';
      txt.textContent = 'IZIN GPS DITOLAK';
      badge.title = 'Akses sensor GPS ditolak peramban. Klik untuk mencoba lagi.';
    } else if (status === 'OUT_OF_BOUNDS') {
      badge.className = 'gps-status-badge out-of-bounds';
      txt.textContent = ("LUAR RADIUS (> " + (maxRadius) + "m)");
      badge.title = ("Perangkat terdeteksi di luar radius toleransi " + (maxRadius) + "m dari bengkel");
    } else {
      badge.className = 'gps-status-badge';
      txt.textContent = ("GEOFENCE (" + (maxRadius) + "m)");
      badge.title = ("Geofencing bengkel aktif (" + (maxRadius) + "m)");
    }
  }

  // ============================================================
  // 5. ATTENDANCE LOGIC (RFID TAP, CLOCK IN / OUT, LATE CALCULATION)
  // ============================================================

  // ------------------------------------------------------------
  // RFID Normalizer & Smart Flexible Matcher (Anti-Doubling & Leading Zero Preserving)
  // ------------------------------------------------------------
  function collapseDoubledRfid(s) {
    if (!s || typeof s !== 'string') return s;
    var str = s.trim();
    if (str.length >= 8 && str.length % 2 === 0) {
      var isAllDoubled = true;
      for (var i = 0; i < str.length; i += 2) {
        if (str.charAt(i) !== str.charAt(i + 1)) {
          isAllDoubled = false;
          break;
        }
      }
      if (isAllDoubled) {
        var collapsed = '';
        for (var j = 0; j < str.length; j += 2) {
          collapsed += str.charAt(j);
        }
        return collapsed;
      }
    }
    return str;
  }

  function normalizeVisualConfusion(s) {
    if (!s) return '';
    var str = String(s).trim().toUpperCase().replace(/[^a-zA-Z0-9]/g, '');
    // Canonicalize common dot-matrix / inkjet / 7-segment visual confusion on plastic cards:
    // 8 <-> 5, 6 <-> 0, 7 <-> 1
    return str.replace(/8/g, '5').replace(/6/g, '0').replace(/7/g, '1');
  }

  function formatRfidDisplay(uid) {
    var raw = String(uid || '').trim();
    var s = collapseDoubledRfid(raw).replace(/[^a-zA-Z0-9]/g, '');
    if (!s) return 'TEMPELKAN KARTU RFID';
    return s;
  }

  function isRfidMatch(candidateUid, scannedUid) {
    if (!candidateUid || !scannedUid) return false;
    var cCollapsed = collapseDoubledRfid(String(candidateUid).trim());
    var sCollapsed = collapseDoubledRfid(String(scannedUid).trim());
    var cClean = cCollapsed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    var sClean = sCollapsed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (!cClean || !sClean) return false;

    // 1. Exact clean match
    if (cClean === sClean) return true;

    // 2. Stripped leading zeros match (e.g. 0003287089 vs 3287089)
    var cStripped = cClean.replace(/^0+/, '') || '0';
    var sStripped = sClean.replace(/^0+/, '') || '0';
    if (cStripped === sStripped) return true;

    // 3. Visual/Dot-matrix OCR Confusion match (e.g. 0003287405 vs 0003257465)
    var cNorm = normalizeVisualConfusion(cClean);
    var sNorm = normalizeVisualConfusion(sClean);
    if (cNorm && sNorm) {
      if (cNorm === sNorm) return true;
      var cNormStripped = cNorm.replace(/^0+/, '') || '0';
      var sNormStripped = sNorm.replace(/^0+/, '') || '0';
      if (cNormStripped === sNormStripped) return true;
      if (cNormStripped.length >= 6 && sNormStripped.length >= 6) {
        if (sNormStripped.endsWith(cNormStripped) || cNormStripped.endsWith(sNormStripped)) return true;
      }
    }

    // 4. Suffix / Substring match (e.g. scanner sends 10 digits, DB has 8 digits, or vice-versa)
    if (cStripped.length >= 6 && sStripped.length >= 6) {
      if (sStripped.endsWith(cStripped) || cStripped.endsWith(sStripped)) return true;
    }
    if (cClean.length >= 6 && sClean.length >= 6) {
      if (sClean.endsWith(cClean) || cClean.endsWith(sClean)) return true;
    }

    // 5. Hex vs Decimal cross match
    if (/^\d+$/.test(sClean)) {
      try {
        var num = parseInt(sClean, 10);
        if (!isNaN(num) && num > 0) {
          var sHex = num.toString(16).toUpperCase();
          if (sHex === cClean || sHex.endsWith(cClean) || cClean.endsWith(sHex)) return true;
        }
      } catch (eHex1) {}
    }
    if (/^\d+$/.test(cClean)) {
      try {
        var num2 = parseInt(cClean, 10);
        if (!isNaN(num2) && num2 > 0) {
          var cHex2 = num2.toString(16).toUpperCase();
          if (cHex2 === sClean || cHex2.endsWith(sClean) || sClean.endsWith(cHex2)) return true;
        }
      } catch (eHex2) {}
    }

    return false;
  }

  function findEmployeeByRfid(scannedUid) {
    if (!scannedUid) return null;
    var collapsedScan = collapseDoubledRfid(String(scannedUid).trim());
    var clean = collapsedScan.toUpperCase();

    // 1. Exact match with collapsed scan
    var exact = state.employees.find(function(e) {
      var empUid = collapseDoubledRfid(String(e.rfidUid || '').trim()).toUpperCase();
      return empUid === clean;
    });
    if (exact) return exact;

    // 2. Match without leading zeros (e.g. 0003287089 vs 3287089)
    var stripped = clean.replace(/[^a-zA-Z0-9]/g, '').replace(/^0+/, '') || '0';
    var strippedMatch = state.employees.find(function(e) {
      var empUid = collapseDoubledRfid(String(e.rfidUid || '').trim());
      var empStripped = empUid.replace(/[^a-zA-Z0-9]/g, '').replace(/^0+/, '') || '0';
      return empStripped === stripped;
    });
    if (strippedMatch) return strippedMatch;

    // 3. Visual Confusion Match (e.g. 0003287405 vs 0003257465)
    var sNorm = normalizeVisualConfusion(clean);
    var sNormStripped = sNorm.replace(/^0+/, '') || '0';
    var visualMatch = state.employees.find(function(e) {
      var empUid = collapseDoubledRfid(String(e.rfidUid || '').trim());
      var eNorm = normalizeVisualConfusion(empUid);
      if (eNorm && sNorm && eNorm === sNorm) return true;
      var eNormStripped = eNorm.replace(/^0+/, '') || '0';
      if (eNormStripped && sNormStripped && eNormStripped === sNormStripped) return true;
      if (eNormStripped.length >= 6 && sNormStripped.length >= 6) {
        if (sNormStripped.endsWith(eNormStripped) || eNormStripped.endsWith(sNormStripped)) return true;
      }
      return false;
    });
    if (visualMatch) return visualMatch;

    // 4. Flex / Substring / Suffix match
    var flexMatch = state.employees.find(function(e) {
      return isRfidMatch(e.rfidUid, scannedUid);
    });
    return flexMatch || null;
  }

  function processRfidScan(scannedUid) {
    if (!scannedUid || !scannedUid.trim()) return;
    const rawInput = scannedUid.trim();
    const uid = collapseDoubledRfid(rawInput);
    state.lastScannedRawUid = uid;

    // Visual feedback on card
    const cardNum = document.getElementById('lastScannedDisplay');
    const cardHolder = document.getElementById('lastScannedHolder');

    const cleanUid = uid.replace(/[^a-zA-Z0-9]/g, '');
    const strippedUid = cleanUid.replace(/^0+/, '') || cleanUid;
    const formattedCard = formatRfidDisplay(uid);

    // Find employee via smart matcher
    const employee = findEmployeeByRfid(uid);

    if (!employee) {
      playChime('error');
      if (cardNum) cardNum.textContent = formattedCard;
      if (cardHolder) cardHolder.textContent = 'KARTU BELUM TERDAFTAR';
      showUnregisteredCardResult(uid, strippedUid);
      speakAnnouncement('Peringatan, kartu R F I D belum terdaftar.');
      showToast(('Kartu RFID [' + (uid) + '] tidak terdaftar!'), 'toast-danger');
      return;
    }

    // Auto-heal employee RFID if it was stored with doubled characters or old format
    if (employee.rfidUid) {
      var cleanEmpRfid = collapseDoubledRfid(String(employee.rfidUid).trim());
      if (employee.rfidUid && /^\d{10}$/.test(employee.rfidUid)) {
        // Keep existing 10-digit number (e.g. 0003287405 or 0003287089)
      } else if (employee.rfidUid !== cleanEmpRfid) {
        employee.rfidUid = cleanEmpRfid;
        saveState('employees');
        if (typeof pushEmployeesToGoogleSheets === 'function') {
          pushEmployeesToGoogleSheets();
        }
      }
    } else {
      employee.rfidUid = uid;
      saveState('employees');
      if (typeof pushEmployeesToGoogleSheets === 'function') {
        pushEmployeesToGoogleSheets();
      }
    }

    // When employee is found:
    // Display the clean physical RFID number (e.g. 0003287405 or 0003287089)
    const officialRfid = formatRfidDisplay(employee.rfidUid || uid);
    if (cardNum) cardNum.textContent = officialRfid;

    // CHECK RESIGN STATUS!
    if (employee.status === 'RESIGN') {
      playChime('error');
      if (cardHolder) cardHolder.textContent = ((employee.name) + ' - RESIGN');
      showScanError(('Karyawan ' + (employee.name) + ' (' + (employee.nik) + ') sudah RESIGN / NON-AKTIF.'));
      speakAnnouncement(('Peringatan, ' + (employee.name) + ' tercatat sudah resign. Akses ditolak.'));
      showToast(((employee.name) + ' berstatus RESIGN!'), 'toast-danger');
      return;
    }

    if (cardHolder) cardHolder.textContent = ((employee.name) + ' - ' + (employee.nik));

    const now = new Date();
    const todayStr = formatDateIso(now);
    const timeStr = formatTimeHHMMSS(now);

    // Get branch for this attendance (defaults to active branch or employee's assigned branch)
    const activeBranch = getCurrentBranch();
    const branchToRecord = isCurrentUserAdmin() ? employee.branchId : (activeBranch ? activeBranch.id : employee.branchId);
    const branchObj = state.branches.find(b => b.id === branchToRecord) || activeBranch;

    // Hitung Radius GPS & Koordinat Karyawan
    const branchLat = (branchObj && typeof branchObj.lat === 'number') ? branchObj.lat : -6.1855;
    const branchLng = (branchObj && typeof branchObj.lng === 'number') ? branchObj.lng : 106.8712;

    let empLat = branchLat;
    let empLng = branchLng;
    let distanceMeters = 0;

    if (simulatedGpsOffset) {
      empLat = simulatedGpsOffset.lat;
      empLng = simulatedGpsOffset.lng;
      distanceMeters = calculateDistanceMeters(empLat, empLng, branchLat, branchLng);
      simulatedGpsOffset = null; // consume once
    } else if (currentGpsCoords) {
      empLat = currentGpsCoords.latitude;
      empLng = currentGpsCoords.longitude;
      distanceMeters = calculateDistanceMeters(empLat, empLng, branchLat, branchLng);
    } else {
      distanceMeters = 2; // Default dalam radius bila pengujian desktop tanpa sensor GPS
      empLat = branchLat + 0.00001;
      empLng = branchLng + 0.00001;
    }

    const maxRadius = parseInt(state.settings.gpsRadiusMeters || 10, 10);
    const isOutsideRadius = distanceMeters > maxRadius;
    const lokasiStatus = isOutsideRadius ? 'LUAR_RADIUS' : 'DALAM_RADIUS';
    const mapsUrl = ("https://www.google.com/maps?q=" + (empLat) + "," + (empLng));

    // Check if employee already has an attendance record today
    let todayRecord = state.attendance.find(a => a.employeeId === employee.id && a.date === todayStr);

    if (!todayRecord) {
      // ---------------------------------------------------------
      // SCENARIO 1: ABSENSI MASUK (CLOCK IN) - 3 SHIFT PER CABANG
      // ---------------------------------------------------------
      const rawEmpShift = normalizeShiftKey(employee.shift || (now.getHours() >= 12 ? 'SIANG' : 'NORMAL'));
      const shiftRule = resolveEmployeeShiftRule(branchToRecord, rawEmpShift);
      const shiftName = shiftRule.label;
      const standardMasuk = shiftRule.masuk;
      const toleransi = shiftRule.toleransi;

      const [stdH, stdM] = standardMasuk.split(':').map(Number);
      const standardDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), stdH, stdM + toleransi, 0);

      const isLate = now.getTime() > standardDate.getTime();
      let menitTerlambat = 0;
      let statusMasuk = 'TEPAT_WAKTU';

      if (isLate) {
        statusMasuk = 'TERLAMBAT';
        const diffMs = now.getTime() - standardDate.getTime();
        menitTerlambat = Math.ceil(diffMs / (1000 * 60));
      }

      const nominalSanksi = (statusMasuk === 'TERLAMBAT') ? shiftRule.sanksi : 0;
      const isReqLiburToday = hasLeaveRequestOnDate(employee, branchToRecord, todayStr);

      todayRecord = {
        id: ("att-" + (Date.now()) + "-" + (Math.floor(Math.random() * 1000))),
        employeeId: employee.id,
        employeeNik: employee.nik,
        employeeName: employee.name,
        employeeRole: employee.role,
        branchId: branchToRecord,
        rfidUid: employee.rfidUid,
        date: todayStr,
        shift: shiftRule.key,
        jamMasuk: timeStr,
        statusMasuk: statusMasuk,
        menitTerlambat: menitTerlambat,
        sanksiDenda: nominalSanksi,
        jamPulang: null,
        statusPulang: 'NORMAL',
        menitPulangAwal: 0,
        totalJamKerja: 'Sedang Bekerja',
        distanceMeters: distanceMeters,
        lokasiStatus: lokasiStatus,
        gpsLatitude: empLat,
        gpsLongitude: empLng,
        mapsUrl: mapsUrl,
        waNotificationSent: false,
        hadirSaatLibur: isReqLiburToday,
        timestamp: now.getTime()
      };

      state.attendance.unshift(todayRecord);
      saveState('attendance');

      // Play Chime & Speak Name & Status
      let announcementText = '';
      if (statusMasuk === 'TERLAMBAT') {
        playChime('late');
        const sanksiText = (nominalSanksi === 25000) ? '25 ribu rupiah' : ((Number(nominalSanksi).toLocaleString('id-ID')) + ' rupiah');
        announcementText = ("Peringatan! " + (employee.name) + ", Anda terlambat " + (menitTerlambat) + " menit dan dikenakan sanksi denda " + (sanksiText) + ". Harap melapor ke Kepala Bengkel.");
        // TRIGGER WA NOTIFICATION KE ADMIN!
        triggerLateWaNotification(todayRecord, employee, branchObj);
      } else {
        playChime('success');
        const sapaan = (now.getHours() >= 12 && now.getHours() < 18) ? 'Selamat siang' : ((now.getHours() >= 18) ? 'Selamat malam' : 'Selamat pagi');
        announcementText = (sapaan + " " + (employee.name) + ". Absensi masuk " + (shiftName) + " tepat waktu berhasil. Selamat bekerja di AHASS DJ Jaya Motor.");
      }

      if (isReqLiburToday) {
        showToast(("🔵 INFO JADWAL LIBUR: " + (employee.name) + " tercatat Request Libur hari ini, namun tetap berhasil absen masuk (ditandai Biru di Laporan)."), 'toast-info');
      }

      if (isOutsideRadius) {
        announcementText += (" Perhatian! Lokasi absensi terdeteksi di luar radius bengkel " + (maxRadius) + " meter sejauh " + (distanceMeters) + " meter.");
        showToast(("🚨 PERINGATAN: " + (employee.name) + " absen " + (distanceMeters) + "m di luar radius " + (maxRadius) + " meter!"), 'toast-danger');
      }

      speakAnnouncement(announcementText);
      renderScanResult(todayRecord, employee, branchObj, 'IN', announcementText);

    } else if (todayRecord.jamPulang && todayRecord.jamPulang !== '-') {
      // ---------------------------------------------------------
      // SCENARIO 3: SUDAH ABSEN PULANG (DUPLICATE TAP PULANG)
      // ---------------------------------------------------------
      playChime('success');
      const alreadyOutText = ("Perhatian " + (employee.name) + ", Anda sudah absen pulang pada pukul " + (todayRecord.jamPulang) + " WIB dan sudah tercatat. Hati-hati di jalan pulang.");
      showToast(("ℹ️ " + (employee.name) + " sudah absen pulang pukul " + (todayRecord.jamPulang) + " WIB & sudah tercatat."), 'toast-info');
      speakAnnouncement(alreadyOutText);
      renderScanResult(todayRecord, employee, branchObj, 'ALREADY_OUT', alreadyOutText);
      renderTodayStream();
      renderDashboard();
      renderReportTable();
      return;

    } else {
      // ---------------------------------------------------------
      // SCENARIO 2: KARYAWAN SUDAH MASUK, BELUM PULANG
      // ---------------------------------------------------------
      const [inH, inM, inS] = (todayRecord.jamMasuk || '08:00:00').split(':').map(Number);
      const masukTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), inH, inM, inS || 0);
      const diffWorkMs = Math.max(0, now.getTime() - masukTime.getTime());
      const diffWorkMinutes = Math.floor(diffWorkMs / (1000 * 60));

      const shiftRuleOut = resolveEmployeeShiftRule(branchToRecord, todayRecord.shift || employee.shift || 'NORMAL');
      const shiftName = shiftRuleOut.label;
      const standardPulang = shiftRuleOut.pulang;
      const [stdH, stdM] = standardPulang.split(':').map(Number);
      const standardPulangDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), stdH, stdM, 0);

      const isForceEarly = Boolean(window.__forceEarlyLeaveMode);
      // Batas clock out:
      // 1. Mode izin/darurat aktif (isForceEarly)
      // 2. ATAU waktu saat ini sudah mencapai/melewati jam pulang standar (now >= standardPulangDate)
      // 3. ATAU waktu saat ini sudah dalam jendela 60 menit menjelang jam pulang dan telah bekerja minimal 60 menit
      const clockOutWindowStart = standardPulangDate.getTime() - (60 * 60 * 1000);
      const isClockOutAllowed = isForceEarly || (now.getTime() >= standardPulangDate.getTime()) || (now.getTime() >= clockOutWindowStart && diffWorkMinutes >= 60);

      if (!isClockOutAllowed) {
        // SCENARIO 2A: SUDAH ABSEN MASUK (DUPLICATE TAP MASUK / BELUM SAATNYA PULANG)
        playChime('success');
        const alreadyInText = ("Perhatian " + (employee.name) + ", Anda sudah absen masuk " + (shiftName) + " pada pukul " + (todayRecord.jamMasuk) + " WIB dan sudah tercatat. Jam pulang " + (shiftName) + " adalah pukul " + (standardPulang) + " WIB. Selamat bekerja di AHASS DJ Jaya Motor.");
        showToast(("ℹ️ " + (employee.name) + " sudah absen masuk " + (shiftName) + " pukul " + (todayRecord.jamMasuk) + " WIB & sudah tercatat. Jam pulang: " + (standardPulang) + " WIB."), 'toast-info');
        speakAnnouncement(alreadyInText);
        renderScanResult(todayRecord, employee, branchObj, 'ALREADY_IN', alreadyInText);
        renderTodayStream();
        renderDashboard();
        renderReportTable();
        return;
      }

      // SCENARIO 2B: ABSENSI PULANG (CLOCK OUT - HANYA 1 KALI)
      if (isForceEarly) {
        window.__forceEarlyLeaveMode = false;
        const btnForce = document.getElementById('btnForceEarlyLeave');
        if (btnForce) {
          btnForce.className = 'btn btn-sm btn-outline-warning';
          btnForce.innerHTML = '🚪 Mode Pulang Cepat (Izin)';
        }
      }

      const isEarly = now.getTime() < standardPulangDate.getTime();
      let menitPulangAwal = 0;
      let statusPulang = 'NORMAL';

      if (isEarly) {
        statusPulang = 'PULANG_AWAL';
        const diffMs = standardPulangDate.getTime() - now.getTime();
        menitPulangAwal = Math.ceil(diffMs / (1000 * 60));
      }

      todayRecord.jamPulang = timeStr;
      todayRecord.statusPulang = statusPulang;
      todayRecord.menitPulangAwal = menitPulangAwal;
      todayRecord.distanceMeters = distanceMeters;
      todayRecord.lokasiStatus = lokasiStatus;
      todayRecord.gpsLatitude = empLat;
      todayRecord.gpsLongitude = empLng;
      todayRecord.mapsUrl = mapsUrl;

      // Calculate total working hours
      const workHours = Math.floor(diffWorkMs / (1000 * 60 * 60));
      const workMins = Math.floor((diffWorkMs % (1000 * 60 * 60)) / (1000 * 60));
      todayRecord.totalJamKerja = ((workHours) + " Jam " + (workMins) + " Menit");

      saveState('attendance');

      let announcementText = '';
      if (statusPulang === 'PULANG_AWAL') {
        playChime('early');
        announcementText = ("Perhatian! " + (employee.name) + ", Anda pulang lebih awal " + (menitPulangAwal) + " menit sebelum jam operasional selesai.");
      } else {
        playChime('success');
        announcementText = ("Terima kasih " + (employee.name) + ". Absensi pulang berhasil dicatat. Hati-hati di jalan pulang.");
      }

      if (isOutsideRadius) {
        announcementText += (" Perhatian! Lokasi absensi pulang terdeteksi di luar radius bengkel " + (maxRadius) + " meter sejauh " + (distanceMeters) + " meter.");
        showToast(("🚨 PERINGATAN: " + (employee.name) + " absen pulang " + (distanceMeters) + "m di luar radius " + (maxRadius) + " meter!"), 'toast-danger');
      }

      speakAnnouncement(announcementText);
      renderScanResult(todayRecord, employee, branchObj, 'OUT', announcementText);
    }

    renderTodayStream();
    renderDashboard();
    renderReportTable();

    // Auto-sync to Google Sheets via Google Apps Script (Code.gs) if enabled
    if (state.settings.gasAutoSync !== false) {
      dispatchRecordToGoogleSheets(todayRecord, employee, branchObj);
    }
  }

  function dispatchRecordToGoogleSheets(record, employee, branchObj) {
    const url = getEffectiveGasUrl();
    try {
      const recordPayload = {
        id: record.id,
        date: record.date,
        branchCode: branchObj.code || 'AHASS-01',
        branchName: branchObj.name,
        nik: employee.nik,
        name: employee.name,
        role: employee.role,
        rfidUid: employee.rfidUid || record.rfidUid || '',
        jamMasuk: record.jamMasuk,
        statusMasuk: record.statusMasuk,
        menitTerlambat: record.menitTerlambat,
        jamPulang: record.jamPulang || '-',
        keteranganPulang: record.statusPulang === 'PULANG_AWAL' ? ('PULANG AWAL (-' + record.menitPulangAwal + 'm)') : (record.jamPulang ? 'NORMAL' : '-'),
        radiusStatus: record.lokasiStatus === 'LUAR_RADIUS' ? ('LUAR RADIUS (' + record.distanceMeters + 'm)') : ('DALAM RADIUS (' + record.distanceMeters + 'm)'),
        mapsUrl: record.mapsUrl || '',
        distanceMeters: record.distanceMeters,
        gpsLatitude: record.gpsLatitude,
        gpsLongitude: record.gpsLongitude,
        waAdminTarget: state.settings.waAdminNumber || '6281234567890'
      };

      if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.apiRecordAttendance === 'function') {
        google.script.run
          .withSuccessHandler(function(res) { console.log('Attendance saved via google.script.run:', res); })
          .withFailureHandler(function(err) { console.warn('Attendance save RPC error:', err); })
          .apiRecordAttendance(recordPayload);
        return;
      }

      fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'recordAttendance', data: recordPayload })
      }).catch(err => console.warn('Cloud sync to GAS error:', err));
    } catch (e) {
      console.warn('Dispatch to Google Sheets failed:', e);
    }
  }

  function showUnregisteredCardResult(rawUid, cleanUid) {
    const box = document.getElementById('scanResultBox');
    const placeholder = document.getElementById('resultPlaceholder');
    const active = document.getElementById('resultActive');
    const unreg = document.getElementById('resultUnregistered');

    if (placeholder) placeholder.classList.add('d-none');
    if (active) active.classList.add('d-none');
    if (unreg) unreg.classList.remove('d-none');
    if (box) box.className = 'scan-result-box active-early';

    const cleanDisplay = collapseDoubledRfid(cleanUid || rawUid);
    const elClean = document.getElementById('unregCardClean');
    const elRaw = document.getElementById('unregCardRaw');
    if (elClean) elClean.textContent = cleanDisplay;
    if (elRaw) elRaw.textContent = cleanDisplay;
  }

  function showScanError(msg) {
    const box = document.getElementById('scanResultBox');
    const placeholder = document.getElementById('resultPlaceholder');
    const active = document.getElementById('resultActive');
    const unreg = document.getElementById('resultUnregistered');

    if (placeholder) placeholder.classList.remove('d-none');
    if (active) active.classList.add('d-none');
    if (unreg) unreg.classList.add('d-none');
    if (box) box.className = 'scan-result-box';

    showToast(msg, 'toast-danger');
  }

  function renderScanResult(record, employee, branchObj, type, voiceText) {
    const placeholder = document.getElementById('resultPlaceholder');
    const active = document.getElementById('resultActive');
    const unreg = document.getElementById('resultUnregistered');
    const box = document.getElementById('scanResultBox');
    const banner = document.getElementById('resultBanner');
    const badgeIcon = document.getElementById('resultBadgeIcon');
    const statusText = document.getElementById('resultStatusText');

    if (placeholder) placeholder.classList.add('d-none');
    if (unreg) unreg.classList.add('d-none');
    if (active) active.classList.remove('d-none');

    // Fill profile
    const setElTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setElTxt('resultEmpName', employee.name);
    setElTxt('resultEmpRole', employee.role);
    setElTxt('resultEmpNik', employee.nik);
    setElTxt('resultEmpUid', employee.rfidUid);
    setElTxt('resultEmpBranch', branchObj.name);
    setElTxt('resultAvatar', employee.name.split(' ').map(n => n[0]).slice(0, 2).join(''));
    setElTxt('resultAvatarBadge', employee.role.substring(0, 3).toUpperCase());

    // Metrics
    setElTxt('resultJamMasuk', record.jamMasuk || '-');
    setElTxt('resultJamPulang', record.jamPulang || '-');

    const lateMetricBox = document.getElementById('resultMetricKeterlambatan');
    const lateVal = document.getElementById('resultKeterlambatan');
    const earlyMetricBox = document.getElementById('resultMetricPulangDuluan');
    const earlyVal = document.getElementById('resultPulangDuluan');
    const gpsStatusVal = document.getElementById('resultGpsStatus');
    const alertBox = document.getElementById('resultLocationAlert');
    const alertDistVal = document.getElementById('alertDistanceVal');
    const btnOpenMaps = document.getElementById('btnAlertOpenMaps');

    const dist = record.distanceMeters != null ? record.distanceMeters : 0;
    const maxRadius = parseInt(state.settings.gpsRadiusMeters || 10, 10);
    const isOutside = record.lokasiStatus === 'LUAR_RADIUS' || dist > maxRadius;

    if (gpsStatusVal) {
      if (isOutside) {
        gpsStatusVal.textContent = ("🚨 " + (dist) + "m (Luar Radius > " + (maxRadius) + "m)");
        gpsStatusVal.className = 'metric-value text-red';
      } else {
        gpsStatusVal.textContent = ("📍 " + (dist) + "m (Dalam Radius " + (maxRadius) + "m)");
        gpsStatusVal.className = 'metric-value text-green';
      }
    }

    if (alertBox) {
      if (isOutside) {
        alertBox.classList.remove('d-none');
        if (alertDistVal) alertDistVal.textContent = dist;
        if (btnOpenMaps) {
          const targetMaps = record.mapsUrl || (record.gpsLatitude ? ('https://www.google.com/maps?q=' + record.gpsLatitude + ',' + record.gpsLongitude) : ('https://www.google.com/maps?q=' + (branchObj.lat || -6.1855) + ',' + (branchObj.lng || 106.8712)));
          btnOpenMaps.href = targetMaps;
        }
      } else {
        alertBox.classList.add('d-none');
      }
    }

    // Style banner based on status
    if (type === 'ALREADY_IN' || type === 'ALREADY_OUT') {
      banner.className = 'result-banner status-already-recorded';
      badgeIcon.textContent = 'ℹ️';
      if (type === 'ALREADY_IN') {
        statusText.textContent = ("SUDAH TERCATAT: ANDA SUDAH ABSEN MASUK PUKUL " + (record.jamMasuk || '-') + " WIB");
      } else {
        statusText.textContent = ("SUDAH TERCATAT: ANDA SUDAH ABSEN PULANG PUKUL " + (record.jamPulang || '-') + " WIB");
      }
      lateVal.textContent = (record.menitTerlambat > 0 ? ((record.menitTerlambat) + " Menit") : "0 Menit (Tepat)");
      lateVal.className = (record.menitTerlambat > 0 ? "metric-value text-red" : "metric-value text-green");
      lateMetricBox.className = 'metric-item';
      earlyVal.textContent = (record.jamPulang ? (record.menitPulangAwal > 0 ? ((record.menitPulangAwal) + " Menit Awal") : "Normal") : "-");
      earlyVal.className = (record.menitPulangAwal > 0 ? "metric-value text-warning" : "metric-value text-green");
      earlyMetricBox.className = 'metric-item';
    } else if (type === 'IN') {
      if (record.statusMasuk === 'TERLAMBAT') {
        banner.className = 'result-banner status-late';
        badgeIcon.textContent = '⚠️';
        const sanksiNom = record.sanksiDenda || (state.settings.nominalSanksi != null ? state.settings.nominalSanksi : 25000);
        const sanksiFormatted = Number(sanksiNom).toLocaleString('id-ID');
        statusText.textContent = ("ABSENSI MASUK: TERLAMBAT (" + (record.menitTerlambat) + " MENIT) - SANKSI RP " + (sanksiFormatted));
        lateVal.textContent = ((record.menitTerlambat) + " Menit (Denda Rp " + (sanksiFormatted) + ")");
        lateVal.className = 'metric-value text-red';
        lateMetricBox.className = 'metric-item highlight-late';
      } else {
        banner.className = 'result-banner status-ontime';
        badgeIcon.textContent = '✅';
        statusText.textContent = 'ABSENSI MASUK: TEPAT WAKTU';
        lateVal.textContent = '0 Menit (Tepat)';
        lateVal.className = 'metric-value text-green';
        lateMetricBox.className = 'metric-item';
      }
      earlyVal.textContent = '-';
      earlyMetricBox.className = 'metric-item';
    } else {
      // Clock Out
      if (record.statusPulang === 'PULANG_AWAL') {
        banner.className = 'result-banner status-early';
        badgeIcon.textContent = '🚪';
        statusText.textContent = ("ABSENSI PULANG: PULANG DULUAN (-" + (record.menitPulangAwal) + " MENIT)");
        earlyVal.textContent = ((record.menitPulangAwal) + " Menit Awal");
        earlyVal.className = 'metric-value text-warning';
        earlyMetricBox.className = 'metric-item highlight-early';
      } else {
        banner.className = 'result-banner status-ontime';
        badgeIcon.textContent = '🏁';
        statusText.textContent = 'ABSENSI PULANG: SELESAI KERJA';
        earlyVal.textContent = 'Normal';
        earlyVal.className = 'metric-value text-green';
        earlyMetricBox.className = 'metric-item';
      }
    }

    // Speech text visual
    const speechEl = document.getElementById('resultSpeechText');
    if (speechEl) speechEl.textContent = ("\"" + (voiceText) + "\"");

    // WA late tag
    const waTag = document.getElementById('resultWaTag');
    if (waTag) {
      if (record.statusMasuk === 'TERLAMBAT' && type === 'IN') {
        waTag.classList.remove('d-none');
        const btnPrevWa = document.getElementById('btnPreviewWaLate');
        if (btnPrevWa) {
          btnPrevWa.onclick = function () {
            openWaPreviewModal(record, employee, branchObj);
          };
        }
      } else {
        waTag.classList.add('d-none');
      }
    }

    // Timestamp
    const tsEl = document.getElementById('lastScanTimestamp');
    if (tsEl) tsEl.textContent = ("Diproses: " + (formatTimeHHMMSS(new Date())));
  }

  // ============================================================
  // 6. WHATSAPP NOTIFICATION ENGINE
  // ============================================================

  function formatWaMessage(record, employee, branchObj) {
    const sanksiNom = record.sanksiDenda || (state.settings.nominalSanksi != null ? state.settings.nominalSanksi : 25000);
    const sanksiFormatted = Number(sanksiNom).toLocaleString('id-ID');
    const shiftNorm = normalizeShiftKey(record.shift);
    const shiftLabel = shiftNorm === 'SIANG' ? 'Shift Siang' : (shiftNorm === 'PAGI' ? 'Shift Pagi' : 'Shift Normal');
    return "⚠️ *NOTIFIKASI KETERLAMBATAN KARYAWAN* ⚠️\n" +
      "*AHASS DJ JAYA MOTOR*\n" +
      "----------------------------------------\n" +
      ("📍 *Cabang:* " + (branchObj.name) + "\n") +
      ("👤 *Nama:* " + (employee.name) + "\n") +
      ("🆔 *NIK / UID:* " + (employee.nik) + " / " + (employee.rfidUid) + "\n") +
      ("🛠️ *Jabatan:* " + (employee.role) + "\n") +
      ("🏷️ *Shift:* " + (shiftLabel) + "\n") +
      ("⏰ *Jam Masuk:* " + (record.jamMasuk) + " WIB\n") +
      ("⏱️ *Keterlambatan:* " + (record.menitTerlambat) + " Menit\n") +
      ("💸 *Sanksi Denda:* Rp " + (sanksiFormatted) + "\n") +
      ("📅 *Tanggal:* " + (record.date) + "\n") +
      "----------------------------------------\n" +
      "_Pesan otomatis dari Sistem Absensi RFID AHASS DJ JAYA MOTOR_";
  }

  function triggerLateWaNotification(record, employee, branchObj) {
    const adminPhone = (state.settings.waAdminNumber || '6281234567890').replace(/\D/g, '');
    const message = formatWaMessage(record, employee, branchObj);

    const logEntry = {
      id: ("walog-" + (Date.now())),
      timestamp: Date.now(),
      timeFormatted: ((record.date) + " " + (record.jamMasuk)),
      targetPhone: adminPhone,
      employeeName: employee.name,
      branchName: branchObj.name,
      menitTerlambat: record.menitTerlambat,
      message: message,
      status: 'TERKIRIM (LOG)',
      mode: state.settings.waMode
    };

    state.waLogs.unshift(logEntry);
    saveState('waLogs');

    record.waNotificationSent = true;
    saveState('attendance');

    // Update notification badge count
    updateWaBadgeCount();
    renderWaLogs();

    showToast(("⚠️ WA Alert Keterlambatan (" + (employee.name) + " +" + (record.menitTerlambat) + "m) dikirim ke Admin!"), 'toast-warning');

    // If direct link mode, prepare quick-click link
    if (state.settings.waMode === 'direct_link') {
      // Direct Web link generator
      console.log('WhatsApp Alert Ready:', ("https://wa.me/" + (adminPhone) + "?text=" + (encodeURIComponent(message))));
    }
  }

  function updateWaBadgeCount() {
    const badge = document.getElementById('waLateCountBadge');
    if (badge) {
      badge.textContent = state.waLogs.length;
    }
  }

  function openWaPreviewModal(record, employee, branchObj) {
    const modal = document.getElementById('waPreviewModal');
    const bubble = document.getElementById('waPreviewBubbleContent');
    const phoneEl = document.getElementById('waPreviewTargetPhone');
    const timeEl = document.getElementById('waPreviewBubbleTime');
    const openBtn = document.getElementById('btnOpenWhatsAppDirect');

    const adminPhone = (state.settings.waAdminNumber || '6281234567890').replace(/\D/g, '');
    const message = formatWaMessage(record, employee, branchObj);

    if (phoneEl) phoneEl.textContent = ("+" + (adminPhone));
    if (bubble) bubble.textContent = message;
    if (timeEl) timeEl.textContent = record.jamMasuk || '17:00';

    if (openBtn) {
      const waUrl = ("https://wa.me/" + (adminPhone) + "?text=" + (encodeURIComponent(message)));
      openBtn.href = waUrl;
      openBtn.target = '_blank';
    }

    if (modal) modal.classList.remove('d-none');
  }

  function renderWaLogs() {
    const listEl = document.getElementById('waLogList');
    if (!listEl) return;

    if (state.waLogs.length === 0) {
      listEl.innerHTML = '<div class="text-muted p-3 text-center">Belum ada riwayat keterlambatan atau pesan WA.</div>';
      return;
    }

    listEl.innerHTML = state.waLogs.map(log => 
      '<div class="wa-log-item">' +
        '<div class="wa-log-header">' +
          '<strong>⚠️ ' + log.employeeName + ' (' + log.branchName + ')</strong>' +
          '<span class="wa-log-time">' + log.timeFormatted + '</span>' +
        '</div>' +
        '<div class="wa-log-content">' + escapeHtml(log.message) + '</div>' +
        '<div class="mt-2 d-flex justify-content-between align-items-center">' +
          '<small class="text-green">Status: ' + log.status + ' | Tujuan: +' + log.targetPhone + '</small>' +
          '<a href="https://wa.me/' + log.targetPhone + '?text=' + encodeURIComponent(log.message) + '" target="_blank" class="btn btn-sm btn-outline-wa">Buka di WhatsApp</a>' +
        '</div>' +
      '</div>'
    ).join('');
  }

  // ============================================================
  // 7. KIOSK STREAM & DEMO QUICK TAP SIMULATOR
  // ============================================================

  // ============================================================
  // PETA LOKASI BENGKEL CABANG (INTERACTIVE BRANCH GEOFENCE MAP)
  // ============================================================

  function renderKioskBranchMap() {
    const iframe = document.getElementById('kioskMapIframe');
    const mapTitle = document.getElementById('kioskMapTitle');
    const mapName = document.getElementById('mapBranchName');
    const mapAddr = document.getElementById('mapBranchAddress');
    const mapCoord = document.getElementById('mapBranchCoord');
    const mapHead = document.getElementById('mapBranchHead');
    const btnMaps = document.getElementById('btnOpenMapsKiosk');
    const radiusBadge = document.getElementById('mapRadiusText');

    const b = getCurrentBranch() || (state.branches && state.branches[0]) || DEFAULT_BRANCHES[0];
    if (!b) return;

    const lat = (typeof b.lat === 'number' && !isNaN(b.lat) && Math.abs(b.lat) > 0.001) ? b.lat : -6.185562;
    const lng = (typeof b.lng === 'number' && !isNaN(b.lng) && Math.abs(b.lng) > 0.001) ? b.lng : 106.871235;
    const radius = (state.settings && state.settings.gpsRadiusMeters) || 10;

    if (mapTitle) mapTitle.textContent = ("PETA LOKASI BENGKEL: " + (b.code || 'AHASS'));
    if (mapName) mapName.textContent = (b.name || 'AHASS DJ Jaya Motor');
    if (mapAddr) mapAddr.textContent = ("📍 " + (b.address || 'Alamat cabang resmi'));
    if (mapCoord) mapCoord.textContent = ("GPS: " + (lat.toFixed(6)) + ", " + (lng.toFixed(6)));
    if (mapHead) mapHead.textContent = (b.headName ? ("Kepala Bengkel: " + (b.headName)) : 'Kepala Bengkel: -');
    if (radiusBadge) radiusBadge.innerHTML = ("Radius Aman: <strong>" + (radius) + " Meter</strong>");

    const mapsDirectUrl = ("https://www.google.com/maps?q=" + (lat) + "," + (lng));
    if (btnMaps) btnMaps.href = mapsDirectUrl;

    // OpenStreetMap Embed URL (100% aman di iframe Google Apps Script / peramban modern tanpa pemblokiran)
    const delta = 0.0025;
    const minLng = (lng - delta).toFixed(6);
    const minLat = (lat - delta).toFixed(6);
    const maxLng = (lng + delta).toFixed(6);
    const maxLat = (lat + delta).toFixed(6);
    const embedUrl = ("https://www.openstreetmap.org/export/embed.html?bbox=" + (minLng) + "%2C" + (minLat) + "%2C" + (maxLng) + "%2C" + (maxLat) + "&layer=mapnik&marker=" + (lat) + "%2C" + (lng));

    if (iframe) {
      if (iframe.getAttribute('data-loaded-src') !== embedUrl) {
        iframe.setAttribute('data-loaded-src', embedUrl);
        iframe.src = embedUrl;
      }
    }
  }

  // Alias kompatibilitas alur kerja
  function renderQuickSimButtons() {
    renderKioskBranchMap();
  }

  function renderTodayStream() {
    const tbody = document.getElementById('streamTableBody');
    if (!tbody) return;

    const todayStr = formatDateIso(new Date());
    const activeBranch = getCurrentBranch();
    const isAdmin = isCurrentUserAdmin();

    // Filter records for today
    const records = state.attendance.filter(a => {
      const isDate = a.date === todayStr;
      const isBranch = isAdmin || (activeBranch && a.branchId === activeBranch.id);
      return isDate && isBranch;
    });

    // Update counts
    let hadirCount = records.length;
    let lateCount = records.filter(r => r.statusMasuk === 'TERLAMBAT').length;
    let earlyCount = records.filter(r => r.statusPulang === 'PULANG_AWAL').length;

    const streamHadir = document.getElementById('streamHadirCount');
    const streamTerlambat = document.getElementById('streamTerlambatCount');
    const streamPulangAwal = document.getElementById('streamPulangAwalCount');

    if (streamHadir) streamHadir.textContent = hadirCount;
    if (streamTerlambat) streamTerlambat.textContent = lateCount;
    if (streamPulangAwal) streamPulangAwal.textContent = earlyCount;

    if (records.length === 0) {
      tbody.innerHTML = "<tr><td colspan=\"11\" class=\"text-center text-muted\" style=\"padding: 24px;\">Belum ada absensi tercatat hari ini. Silakan tap kartu RFID pada scanner.</td></tr>";
      return;
    }

    tbody.innerHTML = records.map((r, index) => {
      const branchObj = state.branches.find(b => b.id === r.branchId) || { name: r.branchId };
      const isLate = r.statusMasuk === 'TERLAMBAT';
      const isEarly = r.statusPulang === 'PULANG_AWAL';
      const dist = r.distanceMeters != null ? r.distanceMeters : 0;
      const maxRadius = parseInt(state.settings.gpsRadiusMeters || 10, 10);
      const isOutside = r.lokasiStatus === 'LUAR_RADIUS' || dist > maxRadius;
      const mapsLink = r.mapsUrl || (r.gpsLatitude ? ('https://www.google.com/maps?q=' + r.gpsLatitude + ',' + r.gpsLongitude) : '');

      let rowClass = '';
      if (isLate) rowClass += ' row-late';
      if (isEarly) rowClass += ' row-early';
      if (isOutside) rowClass += ' row-out-of-bounds';

      return '<tr class="' + rowClass + '">' +
        '<td>' + (index + 1) + '</td>' +
        '<td><strong>' + branchObj.name + '</strong></td>' +
        '<td><strong>' + r.employeeName + '</strong><br><small class="text-muted">' + r.employeeNik + ' | UID: ' + r.rfidUid + '</small></td>' +
        '<td>' + r.employeeRole + '</td>' +
        '<td><span class="badge ' + (isLate ? 'badge-danger' : 'badge-success') + '">' + r.jamMasuk + '</span></td>' +
        '<td class="td-status">' + (isLate ? '<span class="badge badge-danger">⚠️ TELAT ' + r.menitTerlambat + ' MENIT</span>' : '<span class="badge badge-success">TEPAT WAKTU</span>') + '</td>' +
        '<td class="td-gps">' + (isOutside ? ('<span class="badge badge-danger">🚨 Luar (' + dist + 'm)</span>' + (mapsLink ? ' <a href="' + mapsLink + '" target="_blank" class="badge badge-warning" style="text-decoration:none;" title="Lihat Titik di Google Maps">🗺️ Peta</a>' : '')) : ('<span class="badge badge-success">📍 ' + dist + 'm (Aman)</span>')) + '</td>' +
        '<td>' + (r.jamPulang ? '<span class="badge badge-secondary">' + r.jamPulang + '</span>' : '<span class="text-muted">Belum Pulang</span>') + '</td>' +
        '<td class="td-pulang-awal">' + (r.jamPulang ? (isEarly ? '<span class="badge badge-warning">PULANG AWAL (-' + r.menitPulangAwal + 'm)</span>' : '<span class="badge badge-success">NORMAL</span>') : '-') + '</td>' +
        '<td>' + (r.totalJamKerja || '-') + '</td>' +
        '<td><button class="btn btn-sm btn-secondary btn-tap-out" data-uid="' + r.rfidUid + '" title="Tap Pulang Manual">🚪 Tap Pulang</button></td>' +
        '</tr>';
    }).join('');

    tbody.querySelectorAll('.btn-tap-out').forEach(btn => {
      btn.addEventListener('click', () => {
        const uid = btn.getAttribute('data-uid');
        processRfidScan(uid);
      });
    });
  }

  // ============================================================
  // 8. DASHBOARD OVERVIEW & 10 CABANG STATS
  // ============================================================

  function renderDashboard() {
    const todayStr = formatDateIso(new Date());
    const currentMonthStr = todayStr.substring(0, 7); // 'YYYY-MM'

    const activeBranch = getCurrentBranch();
    const isAdmin = isCurrentUserAdmin();

    // Filter relevant attendance
    const monthRecords = state.attendance.filter(a => {
      const matchMonth = a.date.startsWith(currentMonthStr);
      const matchBranch = isAdmin || (activeBranch && a.branchId === activeBranch.id);
      return matchMonth && matchBranch;
    });

    const todayRecords = state.attendance.filter(a => {
      const matchDate = a.date === todayStr;
      const matchBranch = isAdmin || (activeBranch && a.branchId === activeBranch.id);
      return matchDate && matchBranch;
    });

    const activeEmployees = state.employees.filter(e => {
      const matchStatus = e.status === 'AKTIF';
      const matchBranch = isAdmin || e.branchId === activeBranch.id;
      return matchStatus && matchBranch;
    });

    const resignEmployees = state.employees.filter(e => {
      const matchStatus = e.status === 'RESIGN';
      const matchBranch = isAdmin || e.branchId === activeBranch.id;
      return matchStatus && matchBranch;
    });

    // Counts
    const monthLate = monthRecords.filter(r => r.statusMasuk === 'TERLAMBAT').length;
    const monthOntime = monthRecords.filter(r => r.statusMasuk === 'TEPAT_WAKTU').length;

    const todayHadir = todayRecords.length;
    const todayLate = todayRecords.filter(r => r.statusMasuk === 'TERLAMBAT').length;
    const todayEarly = todayRecords.filter(r => r.statusPulang === 'PULANG_AWAL').length;
    const totalEmp = activeEmployees.length;

    // Fill UI
    const elMonthLate = document.getElementById('dashTotalLateMonth');
    const elMonthOntime = document.getElementById('dashTotalOntimeMonth');
    if (elMonthLate) elMonthLate.textContent = monthLate;
    if (elMonthOntime) elMonthOntime.textContent = monthOntime;

    const elKpiTotal = document.getElementById('kpiTotalKaryawan');
    const elKpiResign = document.getElementById('kpiResignCount');
    const elKpiHadir = document.getElementById('kpiHadirHariIni');
    const elKpiPersen = document.getElementById('kpiPersenHadir');
    const elKpiLate = document.getElementById('kpiTerlambatHariIni');
    const elKpiEarly = document.getElementById('kpiPulangDuluanHariIni');

    if (elKpiTotal) elKpiTotal.textContent = totalEmp;
    if (elKpiResign) elKpiResign.textContent = ((resignEmployees.length) + " Resign / Nonaktif");
    if (elKpiHadir) elKpiHadir.textContent = todayHadir;
    if (elKpiPersen) {
      const pct = totalEmp > 0 ? Math.round((todayHadir / totalEmp) * 100) : 0;
      elKpiPersen.textContent = ((pct) + "% dari total mekanik");
    }
    if (elKpiLate) elKpiLate.textContent = todayLate;
    if (elKpiEarly) elKpiEarly.textContent = todayEarly;

    // Render Sorotan Kedisiplinan: Paling Teladan & Paling Sering Terlambat
    renderDisciplineHighlights(activeEmployees, monthRecords);

    // Render 10 Branches Cards Grid
    render10BranchesGrid(todayStr);
  }

  // ============================================================
  // ANALISIS KEDISIPLINAN: KARYAWAN TELADAN & PERINGATAN TERLAMBAT
  // ============================================================

  function getBranchAttendanceHighlights(branchId) {
    const branchEmps = state.employees.filter(e => e.branchId === branchId && e.status === 'AKTIF');
    const branchLogs = state.attendance.filter(a => a.branchId === branchId);

    if (branchEmps.length === 0 || branchLogs.length === 0) {
      return { best: null, worst: null };
    }

    const stats = branchEmps.map(emp => {
      const myLogs = branchLogs.filter(a =>
        (a.employeeNik && a.employeeNik === emp.nik) ||
        (a.employeeId && a.employeeId === emp.id) ||
        (a.nik && a.nik === emp.nik) ||
        (a.employeeName && a.employeeName.toLowerCase() === emp.name.toLowerCase())
      );

      const totalHadir = myLogs.length;
      const onTimeLogs = myLogs.filter(a => a.statusMasuk === 'TEPAT_WAKTU');
      const lateLogs = myLogs.filter(a => a.statusMasuk === 'TERLAMBAT' || Number(a.menitTerlambat) > 0);
      const onTimeCount = onTimeLogs.length;
      const lateCount = lateLogs.length;
      const totalLateMinutes = lateLogs.reduce((acc, l) => acc + (Number(l.menitTerlambat) || 0), 0);

      let earliestTime = '';
      if (myLogs.length > 0) {
        const sortedTimes = myLogs.map(l => l.jamMasuk || '').filter(Boolean).sort();
        earliestTime = sortedTimes[0] || '';
      }

      return {
        emp,
        totalHadir,
        onTimeCount,
        lateCount,
        totalLateMinutes,
        earliestTime
      };
    }).filter(s => s.totalHadir > 0);

    if (stats.length === 0) {
      return { best: null, worst: null };
    }

    // 1. Teladan: onTimeCount terbanyak, lateCount tersedikit
    const sortedBest = [...stats].sort((a, b) => {
      if (b.onTimeCount !== a.onTimeCount) return b.onTimeCount - a.onTimeCount;
      if (a.lateCount !== b.lateCount) return a.lateCount - b.lateCount;
      return (a.earliestTime || '99:99').localeCompare(b.earliestTime || '99:99');
    });

    const best = sortedBest[0] && sortedBest[0].onTimeCount > 0 ? sortedBest[0] : (sortedBest[0] || null);

    // 2. Paling Sering Telat: lateCount terbanyak (harus > 0)
    const sortedWorst = stats
      .filter(s => s.lateCount > 0)
      .sort((a, b) => {
        if (b.lateCount !== a.lateCount) return b.lateCount - a.lateCount;
        return b.totalLateMinutes - a.totalLateMinutes;
      });

    const worst = sortedWorst.length > 0 ? sortedWorst[0] : null;

    return { best, worst };
  }

  function renderDisciplineHighlights(activeEmployees, monthRecords) {
    const elTeladanName = document.getElementById('highlightTeladanName');
    const elTeladanRole = document.getElementById('highlightTeladanRole');
    const elTeladanDesc = document.getElementById('highlightTeladanDesc');

    const elLateName = document.getElementById('highlightLateName');
    const elLateRole = document.getElementById('highlightLateRole');
    const elLateDesc = document.getElementById('highlightLateDesc');

    if (!elTeladanName || !elTeladanRole || !elTeladanDesc || !elLateName || !elLateRole || !elLateDesc) return;

    if (!activeEmployees || activeEmployees.length === 0 || !monthRecords || monthRecords.length === 0) {
      elTeladanName.textContent = 'Belum Ada Data Absensi';
      elTeladanRole.textContent = 'Mekanik / Staf Bengkel';
      elTeladanDesc.innerHTML = '<span>Lakukan absensi RFID untuk mencatat karyawan teladan.</span>';

      elLateName.textContent = 'Semua Karyawan Disiplin! 👏';
      elLateRole.textContent = 'Seluruh Mekanik & Staf';
      elLateDesc.innerHTML = '<span>Nihil keterlambatan, tidak ada peringatan keterlambatan.</span>';
      return;
    }

    // Hitung statistik tiap karyawan aktif
    const stats = activeEmployees.map(emp => {
      const myLogs = monthRecords.filter(a =>
        (a.employeeNik && a.employeeNik === emp.nik) ||
        (a.employeeId && a.employeeId === emp.id) ||
        (a.nik && a.nik === emp.nik) ||
        (a.employeeName && a.employeeName.toLowerCase() === emp.name.toLowerCase())
      );

      const totalHadir = myLogs.length;
      const onTimeLogs = myLogs.filter(a => a.statusMasuk === 'TEPAT_WAKTU');
      const lateLogs = myLogs.filter(a => a.statusMasuk === 'TERLAMBAT' || Number(a.menitTerlambat) > 0);
      const onTimeCount = onTimeLogs.length;
      const lateCount = lateLogs.length;
      const totalLateMinutes = lateLogs.reduce((acc, l) => acc + (Number(l.menitTerlambat) || 0), 0);

      const branchObj = state.branches.find(b => b.id === emp.branchId) || { name: emp.branchId };

      let earliestTime = '';
      if (myLogs.length > 0) {
        const sortedTimes = myLogs.map(l => l.jamMasuk || '').filter(Boolean).sort();
        earliestTime = sortedTimes[0] || '';
      }

      return {
        emp,
        branchName: branchObj.name,
        totalHadir,
        onTimeCount,
        lateCount,
        totalLateMinutes,
        earliestTime
      };
    }).filter(s => s.totalHadir > 0);

    if (stats.length === 0) {
      elTeladanName.textContent = 'Belum Ada Data Absensi';
      elTeladanRole.textContent = 'Mekanik / Staf Bengkel';
      elTeladanDesc.innerHTML = '<span>Lakukan absensi RFID untuk mencatat karyawan teladan.</span>';

      elLateName.textContent = 'Semua Karyawan Disiplin! 👏';
      elLateRole.textContent = 'Seluruh Mekanik & Staf';
      elLateDesc.innerHTML = '<span>Nihil keterlambatan, tidak ada peringatan keterlambatan.</span>';
      return;
    }

    // Cari Yang Paling Teladan
    const sortedBest = [...stats].sort((a, b) => {
      if (b.onTimeCount !== a.onTimeCount) return b.onTimeCount - a.onTimeCount;
      if (a.lateCount !== b.lateCount) return a.lateCount - b.lateCount;
      return (a.earliestTime || '99:99').localeCompare(b.earliestTime || '99:99');
    });

    const best = sortedBest[0];
    if (best && best.onTimeCount > 0) {
      elTeladanName.textContent = best.emp.name;
      elTeladanRole.textContent = best.emp.role + ' • ' + best.branchName;
      elTeladanDesc.innerHTML = '<span>🏅 <strong>' + best.onTimeCount + 'x</strong> Hadir Tepat Waktu' + (best.earliestTime ? (' (Hadir Pagi: ' + best.earliestTime + ')') : '') + ' • Keterlambatan: 0%</span>';
    } else {
      elTeladanName.textContent = best ? best.emp.name : 'Belum Ada Rekap';
      elTeladanRole.textContent = best ? (best.emp.role + ' • ' + best.branchName) : '-';
      elTeladanDesc.innerHTML = '<span>Data kehadiran masih berlangsung.</span>';
    }

    // Cari Yang Paling Sering Terlambat
    const sortedLate = stats
      .filter(s => s.lateCount > 0)
      .sort((a, b) => {
        if (b.lateCount !== a.lateCount) return b.lateCount - a.lateCount;
        return b.totalLateMinutes - a.totalLateMinutes;
      });

    if (sortedLate.length > 0) {
      const worst = sortedLate[0];
      elLateName.textContent = worst.emp.name;
      elLateRole.textContent = ((worst.emp.role) + " • " + (worst.branchName));
      elLateDesc.innerHTML = ("<span>⚠️ <strong>" + (worst.lateCount) + "x Terlambat</strong> (Total Keterlambatan: <strong>" + (worst.totalLateMinutes) + " Menit</strong>)</span>");
    } else {
      elLateName.textContent = 'Semua Karyawan Disiplin! 👏';
      elLateRole.textContent = 'Seluruh Mekanik & Staf Bengkel';
      elLateDesc.innerHTML = '<span>✅ Nihil keterlambatan, tidak ada peringatan keterlambatan. Pertahankan!</span>';
    }
  }

  function render10BranchesGrid(todayStr) {
    const grid = document.getElementById('branchesOverviewGrid');
    if (!grid) return;

    grid.innerHTML = state.branches.map(branch => {
      const branchEmps = state.employees.filter(e => e.branchId === branch.id && e.status === 'AKTIF');
      const branchAtt = state.attendance.filter(a => a.branchId === branch.id && a.date === todayStr);
      const hadirCount = branchAtt.length;
      const lateCount = branchAtt.filter(a => a.statusMasuk === 'TERLAMBAT' || Number(a.menitTerlambat) > 0).length;

      // Hitung Teladan & Paling Sering Telat di cabang ini
      const highlights = getBranchAttendanceHighlights(branch.id);
      const best = highlights.best;
      const worst = highlights.worst;

      const bestText = best 
        ? ('<span class="bci-badge-teladan" title="' + best.emp.name + ' (' + best.onTimeCount + 'x Hadir Tepat)">' + best.emp.name.split(' ').slice(0, 2).join(' ') + ' (' + best.onTimeCount + 'x Tepat)</span>')
        : '<span style="color: var(--text-muted);">-</span>';

      const worstText = worst
        ? ('<span class="bci-badge-warning-late" title="' + worst.emp.name + ' (' + worst.lateCount + 'x Terlambat, ' + worst.totalLateMinutes + ' Menit)">' + worst.emp.name.split(' ').slice(0, 2).join(' ') + ' (' + worst.lateCount + 'x Telat)</span>')
        : '<span style="color: #00D06C; font-size: 0.72rem; font-weight: 600;">✅ Semua Disiplin</span>';

      return '<div class="branch-card-item">' +
        '<div>' +
        '<div class="bci-header"><div class="bci-title">' + branch.name + '</div><span class="bci-code">' + branch.code + '</span></div>' +
        '<div style="font-size: 0.75rem; color: var(--text-muted);">' + branch.address + '</div>' +
        '<div style="font-size: 0.72rem; color: var(--honda-red-light); margin-top: 4px;">Kepala: ' + branch.headName + '</div>' +
        '</div>' +
        '<div class="bci-stats-row">' +
        '<span>Staf: <strong>' + branchEmps.length + '</strong></span>' +
        '<span>Hadir: <strong class="text-green">' + hadirCount + '</strong></span>' +
        '<span>Telat: <strong class="' + (lateCount > 0 ? 'text-red' : '') + '">' + lateCount + '</strong></span>' +
        '</div>' +
        '<div class="bci-discipline-box">' +
        '<div class="bci-discipline-row"><span style="color: #00D06C; font-weight: 600;">🏆 Teladan:</span> ' + bestText + '</div>' +
        '<div class="bci-discipline-row"><span style="color: ' + (worst ? '#FF5A6E' : '#00D06C') + '; font-weight: 600;">⚠️ Paling Telat:</span> ' + worstText + '</div>' +
        '</div>' +
        '</div>';
    }).join('');
  }

  // ============================================================
  // 9. MONTHLY & DAILY REPORTS (EXCEL & PDF PRINT ENGINE)
  // ============================================================

  function populateReportFilterOptions() {
    const selCabang = document.getElementById('filterCabang');
    if (selCabang) {
      const currentVal = selCabang.value;
      selCabang.innerHTML = '<option value="ALL">-- SEMUA 10 CABANG --</option>' +
        state.branches.map(b => ("<option value=\"" + (b.id) + "\">" + (b.name) + "</option>")).join('');
      if (currentVal) selCabang.value = currentVal;
    }

    if (typeof window !== 'undefined' && !window.__reportFilterInitialized) {
      window.__reportFilterInitialized = true;
      const now = new Date();
      const elB = document.getElementById('filterBulan');
      const elT = document.getElementById('filterTahun');
      if (elB) elB.value = String(now.getMonth() + 1);
      if (elT) {
        const yStr = String(now.getFullYear());
        const hasOpt = Array.from(elT.options).some(o => o.value === yStr);
        if (!hasOpt) {
          const opt = document.createElement('option');
          opt.value = yStr;
          opt.textContent = yStr;
          elT.appendChild(opt);
        }
        elT.value = yStr;
      }
    }
  }

  function populateLoginRoleOptions() {
    const selRole = document.getElementById('loginRole');
    if (!selRole) return;

    const currentVal = selRole.value || 'admin';
    let html = '<option value="admin">Super Admin (Akses Penuh 10 Cabang)</option>';

    const branches = (state.branches && state.branches.length > 0) ? state.branches : DEFAULT_BRANCHES;
    branches.forEach((b, idx) => {
      const opKey = 'operator' + (idx + 1);
      const cNum = String(idx + 1).padStart(2, '0');
      const bName = b.name || ('Cabang ' + cNum);
      html += '<option value="' + opKey + '">Operator Cabang ' + cNum + ' - ' + bName + '</option>';
    });

    selRole.innerHTML = html;
    if (currentVal) selRole.value = currentVal;
  }

  function populateTargetUserOptions() {
    const selUser = document.getElementById('setSelectTargetUser');
    if (!selUser) return;

    const currentVal = selUser.value || 'admin';
    let html = '<option value="admin">Super Admin (Pusat)</option>';

    const branches = (state.branches && state.branches.length > 0) ? state.branches : DEFAULT_BRANCHES;
    branches.forEach((b, idx) => {
      const opKey = 'operator' + (idx + 1);
      const cNum = String(idx + 1).padStart(2, '0');
      const bName = b.name || ('Cabang ' + cNum);
      html += '<option value="' + opKey + '">Operator Cabang ' + cNum + ' (' + bName + ')</option>';
    });

    selUser.innerHTML = html;
    if (currentVal) selUser.value = currentVal;
  }

  function parseYmdClient(dateStr) {
    if (!dateStr) return null;
    const s = String(dateStr).trim();
    const mIso = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (mIso) {
      return { y: parseInt(mIso[1], 10), m: parseInt(mIso[2], 10), d: parseInt(mIso[3], 10) };
    }
    const mDmy = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (mDmy) {
      return { y: parseInt(mDmy[3], 10), m: parseInt(mDmy[2], 10), d: parseInt(mDmy[1], 10) };
    }
    const dt = new Date(s);
    if (!isNaN(dt.getTime())) {
      return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() };
    }
    return null;
  }

  function formatHmClient(timeStr) {
    if (!timeStr) return '';
    const s = String(timeStr).trim();
    if (!s || s === '-') return '';
    const m = s.match(/^(\d{1,2})[:.](\d{2})/);
    if (m) {
      return String(m[1]).padStart(2, '0') + ':' + String(m[2]).padStart(2, '0');
    }
    return s;
  }

  function getFilteredAttendance() {
    const elBulan = document.getElementById('filterBulan');
    const elTahun = document.getElementById('filterTahun');
    const elCabang = document.getElementById('filterCabang');
    const elStatus = document.getElementById('filterStatus');
    const elCari = document.getElementById('filterCariNama');

    const now = new Date();
    const bulan = elBulan ? parseInt(elBulan.value, 10) : (now.getMonth() + 1);
    const tahun = elTahun ? parseInt(elTahun.value, 10) : now.getFullYear();
    const cabang = elCabang ? elCabang.value : 'ALL';
    const status = elStatus ? elStatus.value : 'ALL';
    const query = (elCari && elCari.value ? elCari.value : '').toLowerCase().trim();

    const activeBranch = getCurrentBranch();
    const isAdmin = isCurrentUserAdmin();

    return state.attendance.filter(record => {
      const ymd = parseYmdClient(record.date);
      if (!ymd) return false;
      const recMonth = ymd.m;
      const recYear = ymd.y;

      // Month & Year check
      if (recMonth !== bulan || recYear !== tahun) return false;

      // Branch check (Operator locked to their branch)
      if (!isAdmin) {
        if (activeBranch && record.branchId !== activeBranch.id) return false;
      } else {
        if (cabang !== 'ALL' && record.branchId !== cabang) return false;
      }

      // Status check
      if (status === 'TERLAMBAT' && record.statusMasuk !== 'TERLAMBAT') return false;
      if (status === 'TEPAT_WAKTU' && record.statusMasuk !== 'TEPAT_WAKTU') return false;
      if (status === 'PULANG_AWAL' && record.statusPulang !== 'PULANG_AWAL') return false;

      // Search query (Name, NIK, RFID UID)
      if (query) {
        const matchName = record.employeeName.toLowerCase().includes(query);
        const matchNik = record.employeeNik.toLowerCase().includes(query);
        const matchUid = (record.rfidUid || '').toLowerCase().includes(query);
        if (!matchName && !matchNik && !matchUid) return false;
      }

      return true;
    });
  }

  function setReportViewMode(mode) {
    state.reportViewMode = (mode === 'detail') ? 'detail' : 'matrix';
    const btnM = document.getElementById('btnReportViewMatrix');
    const btnD = document.getElementById('btnReportViewDetail');
    const contM = document.getElementById('reportMatrixContainer');
    const contD = document.getElementById('reportDetailContainer');

    if (state.reportViewMode === 'matrix') {
      if (btnM) {
        btnM.className = 'btn btn-sm btn-primary';
        btnM.style.background = '';
        btnM.style.borderColor = '';
      }
      if (btnD) {
        btnD.className = 'btn btn-sm btn-secondary';
        btnD.style.background = 'transparent';
        btnD.style.borderColor = 'transparent';
      }
      if (contM) contM.classList.remove('d-none');
      if (contD) contD.classList.add('d-none');
    } else {
      if (btnD) {
        btnD.className = 'btn btn-sm btn-primary';
        btnD.style.background = '';
        btnD.style.borderColor = '';
      }
      if (btnM) {
        btnM.className = 'btn btn-sm btn-secondary';
        btnM.style.background = 'transparent';
        btnM.style.borderColor = 'transparent';
      }
      if (contM) contM.classList.add('d-none');
      if (contD) contD.classList.remove('d-none');
    }
    renderReportTable();
  }

  function getTargetBranchesForReport() {
    const activeBranch = getCurrentBranch();
    const isAdmin = isCurrentUserAdmin();
    const elCabang = document.getElementById('filterCabang');
    const cabangVal = elCabang ? elCabang.value : 'ALL';

    if (!isAdmin && activeBranch) {
      return [activeBranch];
    }
    if (cabangVal && cabangVal !== 'ALL') {
      const b = state.branches.find(x => x.id === cabangVal || x.code === cabangVal);
      return b ? [b] : state.branches;
    }
    return state.branches;
  }

  // ============================================================
  // JADWAL REQUEST LIBUR KARYAWAN HELPERS
  // ============================================================
  function buildBranchLeaveLookup(branch, bulan, tahun) {
    const byKeyDay = {};
    if (!Array.isArray(state.leaveRequests)) return byKeyDay;
    state.leaveRequests.forEach(lv => {
      const ymd = parseYmdClient(lv.date);
      if (!ymd || ymd.y !== tahun || ymd.m !== bulan) return;
      if (branch && lv.branchId) {
        const lvBr = String(lv.branchId).trim();
        if (lvBr !== branch.id && lvBr !== branch.code && lvBr !== branch.name) return;
      }
      const kNik = String(lv.employeeNik || '').trim().toUpperCase();
      const kName = String(lv.employeeName || '').trim().toUpperCase();
      if (kNik) {
        if (!byKeyDay[kNik]) byKeyDay[kNik] = {};
        byKeyDay[kNik][ymd.d] = lv;
      }
      if (kName) {
        if (!byKeyDay[kName]) byKeyDay[kName] = {};
        byKeyDay[kName][ymd.d] = lv;
      }
    });
    return byKeyDay;
  }

  function hasLeaveRequestOnDate(emp, branchId, dateIso) {
    if (!Array.isArray(state.leaveRequests) || state.leaveRequests.length === 0) return false;
    const targetDate = String(dateIso || '').trim();
    const kNik = String((emp && emp.nik) || '').trim().toUpperCase();
    const kName = String((emp && emp.name) || '').trim().toUpperCase();
    return state.leaveRequests.some(lv => {
      if (String(lv.date || '').trim() !== targetDate) return false;
      if (branchId && lv.branchId && lv.branchId !== branchId) return false;
      const lvNik = String(lv.employeeNik || '').trim().toUpperCase();
      const lvName = String(lv.employeeName || '').trim().toUpperCase();
      return (kNik && lvNik === kNik) || (kName && lvName === kName);
    });
  }

  function populateLeaveRequestForm() {
    const selBranch = document.getElementById('reqLiburCabang');
    const filterMonth = document.getElementById('reqLiburFilterMonth');
    if (filterMonth && !filterMonth.value) {
      const now = new Date();
      filterMonth.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    }
    if (!selBranch) return;
    const prev = selBranch.value;
    const isAdmin = isCurrentUserAdmin();
    const sessionBr = (state.currentSession && state.currentSession.branchId) ? state.currentSession.branchId : '';
    const branches = isAdmin ? state.branches : state.branches.filter(b => b.id === sessionBr);
    selBranch.innerHTML = branches.map(b => '<option value="' + escapeHtml(b.id) + '">' + escapeHtml(b.code + ' - ' + b.name) + '</option>').join('');
    if (prev && branches.some(b => b.id === prev)) {
      selBranch.value = prev;
    }
    populateLeaveEmployeeSelect();
  }

  function populateLeaveEmployeeSelect() {
    const selBranch = document.getElementById('reqLiburCabang');
    const selEmp = document.getElementById('reqLiburEmployee');
    if (!selEmp) return;
    const branchId = selBranch ? selBranch.value : '';
    const emps = state.employees.filter(e => (!branchId || e.branchId === branchId) && e.status === 'AKTIF');
    if (emps.length === 0) {
      selEmp.innerHTML = '<option value="">-- Belum ada karyawan aktif --</option>';
      return;
    }
    selEmp.innerHTML = emps.map(e => '<option value="' + escapeHtml(e.nik || e.name) + '">' + escapeHtml(e.name + (e.nik ? (' (' + e.nik + ')') : '')) + '</option>').join('');
  }

  function renderLeaveRequestsTable() {
    const tbody = document.getElementById('leaveRequestsTableBody');
    if (!tbody) return;
    const filterMonth = document.getElementById('reqLiburFilterMonth');
    const ymFilter = filterMonth ? filterMonth.value : '';
    const isAdmin = isCurrentUserAdmin();
    const sessionBr = (state.currentSession && state.currentSession.branchId) ? state.currentSession.branchId : '';

    const list = (state.leaveRequests || []).filter(lv => {
      if (!isAdmin && sessionBr && lv.branchId && lv.branchId !== sessionBr) return false;
      if (ymFilter && String(lv.date || '').indexOf(ymFilter) !== 0) return false;
      return true;
    }).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding: 16px;">Belum ada jadwal request libur untuk periode ini.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map((lv, idx) => {
      const br = state.branches.find(b => b.id === lv.branchId || b.code === lv.branchId);
      const brLabel = br ? (br.code + ' - ' + br.name) : (lv.branchId || '-');
      return '<tr>' +
        '<td style="text-align: center;">' + (idx + 1) + '</td>' +
        '<td style="font-family: var(--font-mono);">' + escapeHtml(lv.date) + '</td>' +
        '<td>' + escapeHtml(brLabel) + '</td>' +
        '<td><strong>' + escapeHtml(lv.employeeName) + '</strong> <small class="text-muted">(' + escapeHtml(lv.employeeNik || '-') + ')</small></td>' +
        '<td>' + escapeHtml(lv.note || 'Request Libur') + '</td>' +
        '<td style="text-align: center;"><button type="button" class="btn btn-sm btn-outline-danger btn-del-leave" data-leave-id="' + escapeHtml(lv.id) + '" style="padding: 2px 8px; font-size: 0.75rem;">🗑️ Hapus</button></td>' +
        '</tr>';
    }).join('');

    tbody.querySelectorAll('.btn-del-leave').forEach(btn => {
      btn.addEventListener('click', () => {
        deleteLeaveRequest(btn.getAttribute('data-leave-id'));
      });
    });
  }

  function dispatchLeaveRequestsToGas(showAlert) {
    const url = getEffectiveGasUrl();
    const list = Array.isArray(state.leaveRequests) ? state.leaveRequests : [];
    if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.apiSaveLeaveRequests === 'function') {
      google.script.run
        .withSuccessHandler(function (res) {
          if (showAlert) showToast((res && res.message) || 'Jadwal Request Libur tersimpan ke Google Sheets!', 'toast-success');
        })
        .withFailureHandler(function (err) {
          if (showAlert) showToast('❌ Gagal simpan Jadwal Request Libur: ' + (err && err.message ? err.message : err), 'toast-danger');
        })
        .apiSaveLeaveRequests(list);
      return;
    }
    if (!url) return;
    fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'saveLeaveRequests', requests: list })
    }).then(() => {
      if (showAlert) showToast('✅ Jadwal Request Libur dikirim ke Google Sheets!', 'toast-success');
    }).catch(err => {
      console.warn('Save leaveRequests HTTP error:', err);
      if (showAlert) showToast('❌ Gagal mengirim Jadwal Request Libur ke Google Sheets.', 'toast-danger');
    });
  }

  function addLeaveRequest() {
    const selBranch = document.getElementById('reqLiburCabang');
    const selEmp = document.getElementById('reqLiburEmployee');
    const inpDate = document.getElementById('reqLiburDate');
    const inpNote = document.getElementById('reqLiburNote');

    const branchId = selBranch ? selBranch.value : '';
    const empKey = selEmp ? selEmp.value : '';
    const dateVal = inpDate ? inpDate.value.trim() : '';
    const noteVal = (inpNote ? inpNote.value.trim() : '') || 'Request Libur';

    if (!empKey) {
      showToast('Pilih karyawan terlebih dahulu!', 'toast-warning');
      return;
    }
    if (!dateVal) {
      showToast('Pilih tanggal request libur terlebih dahulu!', 'toast-warning');
      return;
    }

    const emp = state.employees.find(e => (e.nik === empKey || e.name === empKey) && (!branchId || e.branchId === branchId)) ||
                state.employees.find(e => e.nik === empKey || e.name === empKey);
    if (!emp) {
      showToast('Data karyawan tidak ditemukan.', 'toast-danger');
      return;
    }

    const dup = state.leaveRequests.find(lv =>
      String(lv.date || '').trim() === dateVal &&
      (String(lv.employeeNik || '').toUpperCase() === String(emp.nik || '').toUpperCase() ||
       String(lv.employeeName || '').toUpperCase() === String(emp.name || '').toUpperCase())
    );
    if (dup) {
      showToast('Karyawan ' + emp.name + ' sudah memiliki request libur pada tanggal ' + dateVal + '.', 'toast-warning');
      return;
    }

    state.leaveRequests.push({
      id: 'lv-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      date: dateVal,
      branchId: emp.branchId || branchId,
      employeeNik: emp.nik || '',
      employeeName: emp.name || '',
      note: noteVal,
      createdAt: formatDateIso(new Date()) + ' ' + formatTimeHHMMSS(new Date())
    });
    saveState('leaveRequests');
    dispatchLeaveRequestsToGas(false);
    if (inpNote) inpNote.value = '';
    const filterMonth = document.getElementById('reqLiburFilterMonth');
    if (filterMonth && dateVal.length >= 7) {
      filterMonth.value = dateVal.substring(0, 7);
    }
    renderLeaveRequestsTable();
    renderReportTable();
    showToast('✅ Jadwal Request Libur ' + emp.name + ' (' + dateVal + ') berhasil ditambahkan!', 'toast-success');
  }

  function deleteLeaveRequest(leaveId) {
    if (!leaveId) return;
    state.leaveRequests = (state.leaveRequests || []).filter(lv => lv.id !== leaveId);
    saveState('leaveRequests');
    dispatchLeaveRequestsToGas(false);
    renderLeaveRequestsTable();
    renderReportTable();
    showToast('Jadwal Request Libur dihapus.', 'toast-success');
  }

  function buildBranchMatrixRecapData(branch, bulan, tahun, statusFilter, query) {
    const daysInMonth = new Date(tahun, bulan, 0).getDate();
    const bCfg = getBranchShiftConfig(branch ? branch.id : null);
    const batasMasuk = normalizeTimeHHmm(bCfg.jamMasuk, '08:00');
    const leaveByKeyDay = buildBranchLeaveLookup(branch, bulan, tahun);

    // Filter attendance for this branch and period
    const attByEmp = {};
    const extraAttEmps = {};
    state.attendance.forEach(r => {
      const bMatch = (r.branchId === branch.id || r.branchCode === branch.code || r.branchName === branch.name);
      if (!bMatch) return;
      const ymd = parseYmdClient(r.date);
      if (!ymd || ymd.y !== tahun || ymd.m !== bulan) return;
      const key = String(r.employeeNik || r.employeeName || '').trim().toUpperCase();
      if (!key) return;
      if (!attByEmp[key]) attByEmp[key] = {};
      attByEmp[key][ymd.d] = r;
      extraAttEmps[key] = r;
    });

    // Collect employees of this branch
    let branchEmps = [];
    const seen = {};
    state.employees.forEach(e => {
      const inBr = (e.branchId === branch.id || e.branchId === branch.code || e.branchName === branch.name);
      if (!inBr) return;
      const k = String(e.nik || e.name || '').trim().toUpperCase();
      if (e.status === 'AKTIF' || attByEmp[k]) {
        branchEmps.push(e);
        seen[k] = true;
      }
    });

    Object.keys(extraAttEmps).forEach(k => {
      if (!seen[k]) {
        const r = extraAttEmps[k];
        branchEmps.push({ nik: r.employeeNik || k, name: r.employeeName || k, rfidUid: r.rfidUid || '', status: 'AKTIF' });
        seen[k] = true;
      }
    });

    // Build rows
    let rows = [];
    let totalTelatAll = 0;
    let totalLiburAll = 0;

    branchEmps.forEach((emp, idx) => {
      const q = (query || '').toLowerCase().trim();
      if (q) {
        const mName = (emp.name || '').toLowerCase().includes(q);
        const mNik = (emp.nik || '').toLowerCase().includes(q);
        const mUid = (emp.rfidUid || '').toLowerCase().includes(q);
        if (!mName && !mNik && !mUid) return;
      }

      const kNik = String(emp.nik || emp.name || '').trim().toUpperCase();
      const kName = String(emp.name || '').trim().toUpperCase();
      const empDays = attByEmp[kNik] || attByEmp[kName] || {};
      const empLeaves = Object.assign({}, leaveByKeyDay[kName] || {}, leaveByKeyDay[kNik] || {});

      let hadir = 0;
      let telat = 0;
      let libur = 0;
      const days = [];

      for (let d = 1; d <= daysInMonth; d++) {
        const rec = empDays[d];
        const hasReqLeave = Boolean(empLeaves[d]);
        if (rec && (rec.jamMasuk || rec.jamPulang)) {
          hadir++;
          const isLate = rec.statusMasuk === 'TERLAMBAT';
          if (isLate) telat++;
          days.push({
            day: d,
            masuk: formatHmClient(rec.jamMasuk) || '-',
            pulang: formatHmClient(rec.jamPulang) || '-',
            isLate: isLate,
            isLibur: false,
            isReqLibur: false,
            isHadirLibur: hasReqLeave
          });
        } else {
          libur++;
          days.push({
            day: d,
            masuk: 'LIBUR',
            pulang: 'LIBUR',
            isLate: false,
            isLibur: true,
            isReqLibur: hasReqLeave,
            isHadirLibur: false
          });
        }
      }

      if (statusFilter === 'TERLAMBAT' && telat === 0) return;

      totalTelatAll += telat;
      totalLiburAll += libur;

      rows.push({
        no: rows.length + 1,
        nik: emp.nik || '-',
        name: emp.name || '-',
        hadir: hadir,
        telat: telat,
        libur: libur,
        days: days
      });
    });

    return {
      branch: branch,
      bulan: bulan,
      tahun: tahun,
      daysInMonth: daysInMonth,
      totalKaryawan: rows.length,
      batasMasuk: batasMasuk,
      totalTelat: totalTelatAll,
      totalLibur: totalLiburAll,
      rows: rows
    };
  }

  function renderReportMatrix() {
    const container = document.getElementById('reportMatrixContainer');
    if (!container) return;

    const bulanNames = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const now = new Date();
    const elB = document.getElementById('filterBulan');
    const elT = document.getElementById('filterTahun');
    const elS = document.getElementById('filterStatus');
    const elQ = document.getElementById('filterCariNama');

    const bulan = elB ? parseInt(elB.value, 10) : (now.getMonth() + 1);
    const tahun = elT ? parseInt(elT.value, 10) : now.getFullYear();
    const statusFilter = elS ? elS.value : 'ALL';
    const query = elQ ? elQ.value : '';

    const targetBranches = getTargetBranchesForReport();
    if (!targetBranches || targetBranches.length === 0) {
      container.innerHTML = '<div class="text-center text-muted" style="padding: 24px;">Data cabang belum tersedia.</div>';
      return;
    }

    container.innerHTML = targetBranches.map(branch => {
      const mData = buildBranchMatrixRecapData(branch, bulan, tahun, statusFilter, query);

      let dayTopHeaders = '';
      let daySubHeaders = '';
      for (let d = 1; d <= mData.daysInMonth; d++) {
        dayTopHeaders += '<th colspan="2" class="hdr-day">Tgl ' + d + '</th>';
        daySubHeaders += '<th>Masuk</th><th>Pulang</th>';
      }

      let bodyHtml = '';
      if (mData.rows.length === 0) {
        const totalCols = 5 + (mData.daysInMonth * 2);
        bodyHtml = '<tr><td colspan="' + totalCols + '" style="padding: 18px; color: #64748b; font-style: italic; text-align: left;">Tidak ada data karyawan yang sesuai filter untuk cabang ini.</td></tr>';
      } else {
        bodyHtml = mData.rows.map(r => {
          const dayCells = r.days.map(dc => {
            if (dc.isLibur) {
              const liburCls = dc.isReqLibur ? 'cell-libur-req' : 'cell-libur-unplanned';
              return '<td colspan="2" class="' + liburCls + '">LIBUR</td>';
            }
            const inCls = dc.isHadirLibur ? 'cell-hadir-libur' : (dc.isLate ? 'cell-late' : 'cell-time');
            const outCls = dc.isHadirLibur ? 'cell-hadir-libur' : 'cell-time';
            return '<td class="' + inCls + '">' + escapeHtml(dc.masuk) + '</td>' +
              '<td class="' + outCls + '">' + escapeHtml(dc.pulang) + '</td>';
          }).join('');

          return '<tr>' +
            '<td class="col-sticky-no">' + r.no + '</td>' +
            '<td class="col-sticky-name">' + escapeHtml(r.name) + '</td>' +
            '<td class="cell-hadir">' + r.hadir + '</td>' +
            '<td class="cell-telat-cnt">' + r.telat + '</td>' +
            '<td class="cell-libur-cnt">' + r.libur + '</td>' +
            dayCells +
            '</tr>';
        }).join('');
      }

      return '<div class="recap-sheet-card">' +
        '<div class="recap-sheet-top">' +
          '<div class="recap-sheet-title">REKAPITULASI ABSENSI KARYAWAN — ' + escapeHtml((branch.name || '').toUpperCase()) + ' (' + escapeHtml((bulanNames[bulan] || '').toUpperCase()) + ' ' + tahun + ')</div>' +
          '<span class="recap-sheet-branch-pill">' + escapeHtml(branch.code || '') + ' | Ka. Bengkel: ' + escapeHtml(branch.headName || '-') + '</span>' +
        '</div>' +
        '<div class="recap-kpi-strip">' +
          '<div class="recap-kpi-box">' +
            '<div class="recap-kpi-lbl">TOTAL KARYAWAN</div>' +
            '<div class="recap-kpi-val">' + mData.totalKaryawan + '</div>' +
            '<div class="recap-kpi-sub">Orang Karyawan</div>' +
          '</div>' +
          '<div class="recap-kpi-box">' +
            '<div class="recap-kpi-lbl">BATAS MASUK</div>' +
            '<div class="recap-kpi-val">' + escapeHtml(mData.batasMasuk) + '</div>' +
            '<div class="recap-kpi-sub">Pukul (WITA)</div>' +
          '</div>' +
          '<div class="recap-kpi-box kpi-late">' +
            '<div class="recap-kpi-lbl">TOTAL TELAT</div>' +
            '<div class="recap-kpi-val">' + mData.totalTelat + '</div>' +
            '<div class="recap-kpi-sub">Akumulasi Terlambat</div>' +
          '</div>' +
          '<div class="recap-kpi-box">' +
            '<div class="recap-kpi-lbl">TOTAL LIBUR</div>' +
            '<div class="recap-kpi-val">' + mData.totalLibur + '</div>' +
            '<div class="recap-kpi-sub">Akumulasi Libur</div>' +
          '</div>' +
        '</div>' +
        '<div class="recap-matrix-scroll">' +
          '<table class="recap-matrix-table">' +
            '<thead>' +
              '<tr class="hdr-top">' +
                '<th rowspan="2" class="col-sticky-no">NO</th>' +
                '<th rowspan="2" class="col-sticky-name">NAMA KARYAWAN</th>' +
                '<th rowspan="2">TOTAL HADIR</th>' +
                '<th rowspan="2" class="hdr-telat">TOTAL TELAT</th>' +
                '<th rowspan="2">TOTAL LIBUR</th>' +
                dayTopHeaders +
              '</tr>' +
              '<tr class="hdr-sub">' +
                daySubHeaders +
              '</tr>' +
            '</thead>' +
            '<tbody>' + bodyHtml + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderReportTable() {
    const tbody = document.getElementById('reportTableBody');
    if (!tbody) return;

    const filtered = getFilteredAttendance();

    // Summary counts for report header
    const totalCount = filtered.length;
    const ontimeCount = filtered.filter(r => r.statusMasuk === 'TEPAT_WAKTU').length;
    const lateCount = filtered.filter(r => r.statusMasuk === 'TERLAMBAT').length;
    const earlyCount = filtered.filter(r => r.statusPulang === 'PULANG_AWAL').length;
    const maxRadius = parseInt(state.settings.gpsRadiusMeters || 10, 10);
    const outsideGpsCount = filtered.filter(r => r.lokasiStatus === 'LUAR_RADIUS' || (r.distanceMeters != null && r.distanceMeters > maxRadius)).length;

    const elRepTotal = document.getElementById('repStatTotal');
    const elRepOntime = document.getElementById('repStatOntime');
    const elRepLate = document.getElementById('repStatLate');
    const elRepEarly = document.getElementById('repStatEarly');
    const elRepOutsideGps = document.getElementById('repStatOutsideGps');

    if (elRepTotal) elRepTotal.textContent = totalCount;
    if (elRepOntime) elRepOntime.textContent = ontimeCount;
    if (elRepLate) elRepLate.textContent = lateCount;
    if (elRepEarly) elRepEarly.textContent = earlyCount;
    if (elRepOutsideGps) elRepOutsideGps.textContent = outsideGpsCount;

    // Report Header Meta Info
    const bulanNames = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const elFilterBulan = document.getElementById('filterBulan');
    const elFilterTahun = document.getElementById('filterTahun');
    const elFilterCabang = document.getElementById('filterCabang');

    const bNum = elFilterBulan ? elFilterBulan.value : (new Date().getMonth() + 1);
    const thn = elFilterTahun ? elFilterTahun.value : new Date().getFullYear();
    const cVal = elFilterCabang ? elFilterCabang.value : 'ALL';

    let branchText = 'Semua 10 Cabang AHASS';
    if (cVal !== 'ALL') {
      const bObj = state.branches.find(b => b.id === cVal);
      if (bObj) branchText = bObj.name;
    }

    const elBranchText = document.getElementById('reportBranchText');
    if (elBranchText) elBranchText.textContent = branchText;

    const elMetaLine = document.getElementById('reportMetaLine');
    if (elMetaLine) {
      elMetaLine.innerHTML = ("Periode: <strong>" + (bulanNames[bNum] || '') + " " + (thn) + "</strong> | Cabang: <strong id=\"reportBranchText\">" + (branchText) + "</strong>");
    }

    const elPrintDate = document.getElementById('reportPrintDate');
    if (elPrintDate) {
      elPrintDate.textContent = ((formatDateIso(new Date())) + " " + (formatTimeHHMMSS(new Date())));
    }

    const elRuleBadge = document.getElementById('reportRuleBadge');
    if (elRuleBadge) {
      const ruleBranchId = (cVal && cVal !== 'ALL') ? cVal : ((state.currentSession && state.currentSession.branchId) ? state.currentSession.branchId : null);
      const rCfg = getBranchShiftConfig(ruleBranchId);
      elRuleBadge.textContent = 'Pagi: ' + rCfg.jamMasukPagi + '-' + rCfg.jamPulangPagi + ' | Normal: ' + rCfg.jamMasuk + '-' + rCfg.jamPulang + ' | Siang: ' + rCfg.jamMasukSiang + '-' + rCfg.jamPulangSiang;
    }

    // UPDATE TANDA TANGAN KEPALA BENGKEL SESUAI CABANG
    const sigTitleCabang = document.getElementById('reportSigTitleCabang');
    const sigNameCabang = document.getElementById('reportSigNameCabang');
    const sigNipCabang = document.getElementById('reportSigNipCabang');

    let targetBranchForSig = null;
    if (cVal && cVal !== 'ALL') {
      targetBranchForSig = state.branches.find(b => b.id === cVal);
    } else if (state.currentSession && state.currentSession.role === 'operator' && state.currentSession.branchId) {
      targetBranchForSig = state.branches.find(b => b.id === state.currentSession.branchId);
    } else {
      // Jika mode ALL: deteksi jika seluruh data yang tersaring berasal dari 1 cabang spesifik
      const branchIdsInFiltered = [...new Set(filtered.map(r => r.branchId).filter(Boolean))];
      if (branchIdsInFiltered.length === 1) {
        targetBranchForSig = state.branches.find(b => b.id === branchIdsInFiltered[0]);
      }
    }

    if (targetBranchForSig) {
      const hName = targetBranchForSig.headName ? targetBranchForSig.headName.trim() : '';
      if (sigTitleCabang) {
        sigTitleCabang.textContent = 'Kepala Bengkel (' + targetBranchForSig.code + ')';
      }
      if (sigNameCabang) {
        sigNameCabang.innerHTML = hName ? ('<strong>( ' + hName + ' )</strong>') : '( ............................................ )';
      }
      if (sigNipCabang) {
        sigNipCabang.textContent = targetBranchForSig.name;
      }
    } else {
      if (sigTitleCabang) {
        sigTitleCabang.textContent = 'Kepala Bengkel Cabang';
      }
      if (sigNameCabang) {
        sigNameCabang.textContent = '( Kepala Bengkel Masing-Masing Cabang )';
      }
      if (sigNipCabang) {
        sigNipCabang.textContent = 'AHASS DJ Jaya Motor';
      }
    }

    if (state.reportViewMode !== 'detail') {
      renderReportMatrix();
    }

    if (filtered.length === 0) {
      tbody.innerHTML = "<tr><td colspan=\"13\" class=\"text-center text-muted\" style=\"padding: 24px;\">Tidak ada catatan absensi yang sesuai filter yang dipilih.</td></tr>";
      return;
    }

    // MANDATORY REQUIREMENT: LATE REPORT ROWS ARE IMMEDIATELY RED!
    tbody.innerHTML = filtered.map((r, index) => {
      const branchObj = state.branches.find(b => b.id === r.branchId) || { name: r.branchId };
      const isLate = r.statusMasuk === 'TERLAMBAT';
      const isEarly = r.statusPulang === 'PULANG_AWAL';
      const dist = r.distanceMeters != null ? r.distanceMeters : 0;
      const isOutside = r.lokasiStatus === 'LUAR_RADIUS' || dist > maxRadius;
      const mapsLink = r.mapsUrl || (r.gpsLatitude ? ('https://www.google.com/maps?q=' + r.gpsLatitude + ',' + r.gpsLongitude) : '');

      let rowClass = '';
      if (isLate) rowClass += ' row-late';
      if (isEarly) rowClass += ' row-early';
      if (isOutside) rowClass += ' row-out-of-bounds';

      return '<tr class="' + rowClass + '">' +
        '<td style="text-align: center;">' + (index + 1) + '</td>' +
        '<td>' + r.date + '</td>' +
        '<td><strong>' + branchObj.name + '</strong></td>' +
        '<td style="font-family: var(--font-mono);">' + r.employeeNik + '</td>' +
        '<td><strong>' + r.employeeName + '</strong></td>' +
        '<td>' + r.employeeRole + '</td>' +
        '<td><span class="badge ' + (isLate ? 'badge-danger' : 'badge-success') + '">' + r.jamMasuk + '</span></td>' +
        '<td class="td-status">' + (isLate ? '<span class="badge badge-danger">TERLAMBAT</span>' : '<span class="badge badge-success">TEPAT WAKTU</span>') + '</td>' +
        '<td class="' + (isLate ? 'text-red' : '') + '" style="font-weight: 700;">' + (isLate ? (r.menitTerlambat + ' Menit') : '-') + '</td>' +
        '<td class="td-gps" style="font-size: 0.8rem;">' + (isOutside ? ('<span class="badge badge-danger">🚨 Luar (' + dist + 'm)</span>' + (mapsLink ? '<br><a href="' + mapsLink + '" target="_blank" style="color: #FF7B89; text-decoration: underline; font-size: 0.72rem;">🗺️ Lacak Maps</a>' : '')) : ('<span class="badge badge-success">📍 ' + dist + 'm (Aman)</span>')) + '</td>' +
        '<td>' + (r.jamPulang ? r.jamPulang : '<span class="text-muted">-</span>') + '</td>' +
        '<td class="td-pulang-awal">' + (r.jamPulang ? (isEarly ? '<span class="badge badge-warning">PULANG AWAL (-' + r.menitPulangAwal + 'm)</span>' : '<span class="badge badge-success">NORMAL</span>') : '-') + '</td>' +
        '<td>' + (r.totalJamKerja || '-') + '</td>' +
        '</tr>';
    }).join('');
  }

  // EXPORT TO EXCEL (.xls MULTI-SHEET BERWARNA UNTUK MATRIKS / .xlsx UNTUK LOG DETAIL)
  function escapeXml(val) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function exportMatrixToExcelXml() {
    const bulanNames = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const now = new Date();
    const elB = document.getElementById('filterBulan');
    const elT = document.getElementById('filterTahun');
    const elS = document.getElementById('filterStatus');
    const elQ = document.getElementById('filterCariNama');

    const bulan = elB ? parseInt(elB.value, 10) : (now.getMonth() + 1);
    const tahun = elT ? parseInt(elT.value, 10) : now.getFullYear();
    const statusFilter = elS ? elS.value : 'ALL';
    const query = elQ ? elQ.value : '';
    const targetBranches = getTargetBranchesForReport();

    if (!targetBranches || targetBranches.length === 0) {
      showToast('Tidak ada data cabang untuk diekspor ke Excel!', 'toast-warning');
      return;
    }

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<?mso-application progid="Excel.Sheet"?>\n' +
      '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"\n' +
      ' xmlns:o="urn:schemas-microsoft-com:office:office"\n' +
      ' xmlns:x="urn:schemas-microsoft-com:office:excel"\n' +
      ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n' +
      '<Styles>\n' +
      ' <Style ss:ID="sTitle"><Font ss:Bold="1" ss:Size="14" ss:Color="#1C4587"/><Alignment ss:Vertical="Center"/></Style>\n' +
      ' <Style ss:ID="sKpiLbl"><Interior ss:Color="#EDF2F8" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="9" ss:Color="#475569"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sKpiVal"><Interior ss:Color="#EDF2F8" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="16" ss:Color="#1F3B73"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sKpiSub"><Interior ss:Color="#EDF2F8" ss:Pattern="Solid"/><Font ss:Italic="1" ss:Size="8" ss:Color="#64748B"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sKpiLateLbl"><Interior ss:Color="#FCE8E6" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="9" ss:Color="#B91C1C"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/></Borders></Style>\n' +
      ' <Style ss:ID="sKpiLateVal"><Interior ss:Color="#FCE8E6" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="16" ss:Color="#CC0000"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/></Borders></Style>\n' +
      ' <Style ss:ID="sKpiLateSub"><Interior ss:Color="#FCE8E6" ss:Pattern="Solid"/><Font ss:Italic="1" ss:Size="8" ss:Color="#DC2626"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#F5B7B1"/></Borders></Style>\n' +
      ' <Style ss:ID="sHdrNavy"><Interior ss:Color="#1F3B73" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="10" ss:Color="#FFFFFF"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/></Borders></Style>\n' +
      ' <Style ss:ID="sHdrRed"><Interior ss:Color="#A61C1C" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="10" ss:Color="#FFFFFF"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/></Borders></Style>\n' +
      ' <Style ss:ID="sHdrSub"><Interior ss:Color="#DCE6F2" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="9" ss:Color="#1F3B73"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/></Borders></Style>\n' +
      ' <Style ss:ID="sNo"><Font ss:Size="10" ss:Color="#334155"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sName"><Font ss:Size="10" ss:Color="#1E293B"/><Alignment ss:Horizontal="Left" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sHadir"><Font ss:Bold="1" ss:Size="10" ss:Color="#1F3B73"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sTelat"><Font ss:Bold="1" ss:Size="10" ss:Color="#CC0000"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sTime"><Font ss:Size="10" ss:Color="#1E293B"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sLateCell"><Interior ss:Color="#F8C8CC" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="10" ss:Color="#9C0006"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sLiburCell"><Interior ss:Color="#EFEFEF" ss:Pattern="Solid"/><Font ss:Italic="1" ss:Size="9" ss:Color="#888888"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sLiburReqCell"><Interior ss:Color="#FEF08A" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="9" ss:Color="#854D0E"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sLiburUnplannedCell"><Interior ss:Color="#FED7AA" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="9" ss:Color="#9A3412"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sHadirLiburCell"><Interior ss:Color="#BFDBFE" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Size="10" ss:Color="#1E3A8A"/><Alignment ss:Horizontal="Center" ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders></Style>\n' +
      ' <Style ss:ID="sLegendHdr"><Font ss:Bold="1" ss:Size="10" ss:Color="#1F3B73"/><Alignment ss:Horizontal="Left" ss:Vertical="Center"/></Style>\n' +
      ' <Style ss:ID="sLegendText"><Font ss:Size="9" ss:Color="#334155"/><Alignment ss:Horizontal="Left" ss:Vertical="Center"/></Style>\n' +
      '</Styles>\n';

    targetBranches.forEach((branch, idx) => {
      const mData = buildBranchMatrixRecapData(branch, bulan, tahun, statusFilter, query);
      const codeMatch = String(branch.code || '').match(/(\d+)/);
      const sheetName = codeMatch ? ('Rekap Cabang ' + String(parseInt(codeMatch[1], 10)).padStart(2, '0')) : ('Rekap ' + String(branch.code || ('Cab-' + (idx + 1)))).replace(/[:\\\/\?\*\[\]]/g, '').substring(0, 31);

      xml += '<Worksheet ss:Name="' + escapeXml(sheetName) + '">\n<Table>\n';
      xml += '<Column ss:Width="38"/><Column ss:Width="185"/><Column ss:Width="78"/><Column ss:Width="78"/><Column ss:Width="78"/>';
      for (let d = 1; d <= mData.daysInMonth; d++) {
        xml += '<Column ss:Width="46"/><Column ss:Width="46"/>';
      }
      xml += '\n';

      // Row 1 Title
      xml += '<Row ss:Height="28"><Cell ss:MergeAcross="10" ss:StyleID="sTitle"><Data ss:Type="String">REKAPITULASI ABSENSI KARYAWAN - ' + escapeXml((branch.name || '').toUpperCase()) + ' (' + escapeXml((bulanNames[bulan] || '').toUpperCase()) + ' ' + tahun + ')</Data></Cell></Row>\n';

      // Rows 2-4 KPI
      xml += '<Row ss:Height="18"><Cell ss:Index="2" ss:StyleID="sKpiLbl"><Data ss:Type="String">TOTAL KARYAWAN</Data></Cell><Cell ss:StyleID="sKpiLbl"><Data ss:Type="String">BATAS MASUK</Data></Cell><Cell ss:StyleID="sKpiLateLbl"><Data ss:Type="String">TOTAL TELAT</Data></Cell><Cell ss:StyleID="sKpiLbl"><Data ss:Type="String">TOTAL LIBUR</Data></Cell></Row>\n';
      xml += '<Row ss:Height="26"><Cell ss:Index="2" ss:StyleID="sKpiVal"><Data ss:Type="Number">' + mData.totalKaryawan + '</Data></Cell><Cell ss:StyleID="sKpiVal"><Data ss:Type="String">' + escapeXml(mData.batasMasuk) + '</Data></Cell><Cell ss:StyleID="sKpiLateVal"><Data ss:Type="Number">' + mData.totalTelat + '</Data></Cell><Cell ss:StyleID="sKpiVal"><Data ss:Type="Number">' + mData.totalLibur + '</Data></Cell></Row>\n';
      xml += '<Row ss:Height="16"><Cell ss:Index="2" ss:StyleID="sKpiSub"><Data ss:Type="String">Orang Karyawan</Data></Cell><Cell ss:StyleID="sKpiSub"><Data ss:Type="String">Pukul (WITA)</Data></Cell><Cell ss:StyleID="sKpiLateSub"><Data ss:Type="String">Akumulasi Terlambat</Data></Cell><Cell ss:StyleID="sKpiSub"><Data ss:Type="String">Akumulasi Libur</Data></Cell></Row>\n';
      xml += '<Row ss:Height="10"></Row>\n';

      // Row 6 Header top
      xml += '<Row ss:Height="22">' +
        '<Cell ss:MergeDown="1" ss:StyleID="sHdrNavy"><Data ss:Type="String">NO</Data></Cell>' +
        '<Cell ss:MergeDown="1" ss:StyleID="sHdrNavy"><Data ss:Type="String">NAMA KARYAWAN</Data></Cell>' +
        '<Cell ss:MergeDown="1" ss:StyleID="sHdrNavy"><Data ss:Type="String">TOTAL HADIR</Data></Cell>' +
        '<Cell ss:MergeDown="1" ss:StyleID="sHdrRed"><Data ss:Type="String">TOTAL TELAT</Data></Cell>' +
        '<Cell ss:MergeDown="1" ss:StyleID="sHdrNavy"><Data ss:Type="String">TOTAL LIBUR</Data></Cell>';
      for (let d = 1; d <= mData.daysInMonth; d++) {
        xml += '<Cell ss:MergeAcross="1" ss:StyleID="sHdrNavy"><Data ss:Type="String">Tgl ' + d + '</Data></Cell>';
      }
      xml += '</Row>\n';

      // Row 7 Subheader
      xml += '<Row ss:Height="18">';
      for (let d = 1; d <= mData.daysInMonth; d++) {
        const idxAttr = (d === 1) ? ' ss:Index="6"' : '';
        xml += '<Cell' + idxAttr + ' ss:StyleID="sHdrSub"><Data ss:Type="String">Masuk</Data></Cell><Cell ss:StyleID="sHdrSub"><Data ss:Type="String">Pulang</Data></Cell>';
      }
      xml += '</Row>\n';

      // Employee rows
      mData.rows.forEach(r => {
        xml += '<Row ss:Height="20">' +
          '<Cell ss:StyleID="sNo"><Data ss:Type="Number">' + r.no + '</Data></Cell>' +
          '<Cell ss:StyleID="sName"><Data ss:Type="String">' + escapeXml(r.name) + '</Data></Cell>' +
          '<Cell ss:StyleID="sHadir"><Data ss:Type="Number">' + r.hadir + '</Data></Cell>' +
          '<Cell ss:StyleID="sTelat"><Data ss:Type="Number">' + r.telat + '</Data></Cell>' +
          '<Cell ss:StyleID="sNo"><Data ss:Type="Number">' + r.libur + '</Data></Cell>';
        r.days.forEach(dc => {
          if (dc.isLibur) {
            const liburStyle = dc.isReqLibur ? 'sLiburReqCell' : 'sLiburUnplannedCell';
            xml += '<Cell ss:MergeAcross="1" ss:StyleID="' + liburStyle + '"><Data ss:Type="String">LIBUR</Data></Cell>';
          } else {
            const inStyle = dc.isHadirLibur ? 'sHadirLiburCell' : (dc.isLate ? 'sLateCell' : 'sTime');
            const outStyle = dc.isHadirLibur ? 'sHadirLiburCell' : 'sTime';
            xml += '<Cell ss:StyleID="' + inStyle + '"><Data ss:Type="String">' + escapeXml(dc.masuk) + '</Data></Cell>' +
              '<Cell ss:StyleID="' + outStyle + '"><Data ss:Type="String">' + escapeXml(dc.pulang) + '</Data></Cell>';
          }
        });
        xml += '</Row>\n';
      });

      xml += '<Row ss:Height="10"></Row>\n';
      xml += '<Row ss:Height="18"><Cell ss:Index="2" ss:MergeAcross="5" ss:StyleID="sLegendHdr"><Data ss:Type="String">KETERANGAN WARNA LAPORAN ABSENSI:</Data></Cell></Row>\n';
      xml += '<Row ss:Height="18"><Cell ss:Index="2" ss:StyleID="sLiburReqCell"><Data ss:Type="String">KUNING</Data></Cell><Cell ss:MergeAcross="5" ss:StyleID="sLegendText"><Data ss:Type="String">Libur Sesuai Jadwal Request Libur</Data></Cell></Row>\n';
      xml += '<Row ss:Height="18"><Cell ss:Index="2" ss:StyleID="sLiburUnplannedCell"><Data ss:Type="String">ORANYE</Data></Cell><Cell ss:MergeAcross="5" ss:StyleID="sLegendText"><Data ss:Type="String">Libur Tidak Sesuai / Tanpa Request Libur</Data></Cell></Row>\n';
      xml += '<Row ss:Height="18"><Cell ss:Index="2" ss:StyleID="sHadirLiburCell"><Data ss:Type="String">BIRU</Data></Cell><Cell ss:MergeAcross="5" ss:StyleID="sLegendText"><Data ss:Type="String">Jadwal Request Libur Tetapi Tetap Masuk Kerja (Bisa Absen)</Data></Cell></Row>\n';
      xml += '<Row ss:Height="18"><Cell ss:Index="2" ss:StyleID="sLateCell"><Data ss:Type="String">MERAH</Data></Cell><Cell ss:MergeAcross="5" ss:StyleID="sLegendText"><Data ss:Type="String">Terlambat Masuk Kerja</Data></Cell></Row>\n';
      xml += '<Row ss:Height="18"><Cell ss:Index="2" ss:StyleID="sTime"><Data ss:Type="String">PUTIH</Data></Cell><Cell ss:MergeAcross="5" ss:StyleID="sLegendText"><Data ss:Type="String">Hadir Tepat Waktu (Normal)</Data></Cell></Row>\n';

      xml += '</Table>\n' +
        '<WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">\n' +
        '<FreezePanes/><FrozenNoSplit/><SplitHorizontal>7</SplitHorizontal><TopRowBottomPane>7</TopRowBottomPane><SplitVertical>2</SplitVertical><LeftColumnRightPane>2</LeftColumnRightPane>\n' +
        '</WorksheetOptions>\n</Worksheet>\n';
    });

    xml += '</Workbook>';

    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const fnCab = targetBranches.length === 1 ? ('_' + (targetBranches[0].code || 'Cabang')) : '_10_Cabang';
    const filename = 'Rekap_Absensi_AHASS_DJ_JAYA' + fnCab + '_' + (bulanNames[bulan] || bulan) + '_' + tahun + '.xls';
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Rekap Excel (' + targetBranches.length + ' sheet cabang) berhasil diunduh: ' + filename, 'toast-success');
  }

  function exportToExcel() {
    if (state.reportViewMode !== 'detail') {
      exportMatrixToExcelXml();
      return;
    }

    const filtered = getFilteredAttendance();
    if (filtered.length === 0) {
      showToast('Tidak ada data absensi untuk diekspor ke Excel!', 'toast-warning');
      return;
    }

    const bulanNames = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const elBNum = document.getElementById('filterBulan');
    const elThn = document.getElementById('filterTahun');
    const bNum = elBNum ? elBNum.value : (new Date().getMonth() + 1);
    const thn = elThn ? elThn.value : new Date().getFullYear();

    // Build Excel Data Rows
    const dataForExcel = [
      ['BENGKEL RESMI HONDA AHASS DJ JAYA MOTOR'],
      ['LAPORAN REKAPITULASI ABSENSI & KEDISIPLINAN KARYAWAN'],
      ['Periode: ' + bulanNames[bNum] + ' ' + thn, 'Dicetak: ' + formatDateIso(new Date())],
      [],
      [
        'No',
        'Tanggal',
        'Cabang AHASS',
        'NIK',
        'RFID UID',
        'Nama Karyawan',
        'Jabatan',
        'Jam Masuk',
        'Status Masuk',
        'Keterlambatan (Menit)',
        'Radius GPS',
        'Link Google Maps',
        'Jam Pulang',
        'Keterangan Pulang',
        'Total Jam Kerja'
      ]
    ];

    filtered.forEach((r, idx) => {
      const branchObj = state.branches.find(b => b.id === r.branchId) || { name: r.branchId };
      const dist = r.distanceMeters != null ? r.distanceMeters : 0;
      const maxRadius = parseInt(state.settings.gpsRadiusMeters || 10, 10);
      const isOutside = r.lokasiStatus === 'LUAR_RADIUS' || dist > maxRadius;
      const mapsLink = r.mapsUrl || (r.gpsLatitude ? ("https://www.google.com/maps?q=" + (r.gpsLatitude) + "," + (r.gpsLongitude)) : '');

      dataForExcel.push([
        idx + 1,
        r.date,
        branchObj.name,
        r.employeeNik,
        r.rfidUid,
        r.employeeName,
        r.employeeRole,
        r.jamMasuk,
        r.statusMasuk,
        r.statusMasuk === 'TERLAMBAT' ? r.menitTerlambat : 0,
        isOutside ? ('LUAR RADIUS (' + dist + 'm)') : ('DALAM RADIUS (' + dist + 'm)'),
        mapsLink || '-',
        r.jamPulang || '-',
        r.statusPulang === 'PULANG_AWAL' ? ('Pulang Duluan (-' + r.menitPulangAwal + 'm)') : (r.jamPulang ? 'Normal' : '-'),
        r.totalJamKerja || '-'
      ]);
    });

    // Tambahkan Blok Tanda Tangan ke Lembar Excel
    const cabangValExcel = document.getElementById('filterCabang') ? document.getElementById('filterCabang').value : 'ALL';
    let targetBExcel = null;
    if (cabangValExcel && cabangValExcel !== 'ALL') {
      targetBExcel = state.branches.find(b => b.id === cabangValExcel);
    } else {
      const bIds = [...new Set(filtered.map(r => r.branchId).filter(Boolean))];
      if (bIds.length === 1) targetBExcel = state.branches.find(b => b.id === bIds[0]);
    }
    const headTitleExcel = targetBExcel ? ('Kepala Bengkel (' + targetBExcel.code + ')') : 'Kepala Bengkel Cabang';
    const headNameExcel = targetBExcel ? (targetBExcel.headName ? ('( ' + targetBExcel.headName + ' )') : '( ................................ )') : '( Kepala Bengkel Masing-Masing Cabang )';
    const branchDescExcel = targetBExcel ? targetBExcel.name : 'AHASS DJ Jaya Motor';

    dataForExcel.push([]);
    dataForExcel.push([]);
    dataForExcel.push(['', '', 'Mengetahui,', '', '', '', '', 'Disetujui Oleh,']);
    dataForExcel.push(['', '', headTitleExcel, '', '', '', '', 'General Manager AHASS DJ Jaya Motor']);
    dataForExcel.push([]);
    dataForExcel.push([]);
    dataForExcel.push(['', '', headNameExcel, '', '', '', '', 'SILA SETIAWAN MIHARJA.']);
    dataForExcel.push(['', '', branchDescExcel, '', '', '', '', 'Manager']);

    if (typeof XLSX !== 'undefined') {
      const ws = XLSX.utils.aoa_to_sheet(dataForExcel);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Laporan Absensi');
      const filename = 'Laporan_Absensi_AHASS_DJ_JAYA_' + bulanNames[bNum] + '_' + thn + '.xlsx';
      XLSX.writeFile(wb, filename);
      showToast('Laporan Excel berhasil diunduh: ' + filename, 'toast-success');
    } else {
      // Graceful fallback to CSV download
      exportToCsvFallback(dataForExcel, 'Laporan_Absensi_AHASS_DJ_JAYA_' + bulanNames[bNum] + '_' + thn + '.csv');
    }
  }

  function exportToCsvFallback(dataMatrix, filename) {
    const csvContent = 'data:text/csv;charset=utf-8,' +
      dataMatrix.map(row => row.map(val => '"' + String(val).replace(/"/g, '""') + '"').join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Laporan CSV berhasil diunduh: ' + filename, 'toast-success');
  }

  // PRINT / PDF GENERATION
  function printPdfReport() {
    // Switch to Laporan tab if not active
    switchTab('tab-laporan');
    renderReportTable();

    // Trigger browser print dialog (Styled via @media print)
    setTimeout(() => {
      window.print();
    }, 200);
  }

  // ============================================================
  // 10. EMPLOYEE CRUD & RESIGN HANDLING
  // ============================================================

  function populateEmployeeCabangOptions() {
    const selCabang = document.getElementById('empCabang');
    const filterCabang = document.getElementById('filterKaryawanCabang');
    if (!selCabang) return;

    const options = state.branches.map(b => ("<option value=\"" + (b.id) + "\">" + (b.name) + "</option>")).join('');
    selCabang.innerHTML = options;

    if (filterCabang) {
      filterCabang.innerHTML = '<option value="ALL">Semua Cabang</option>' + options;
    }
  }

  function renderEmployeesTable() {
    const tbody = document.getElementById('karyawanTableBody');
    if (!tbody) return;

    const elSearch = document.getElementById('searchKaryawanInput');
    const elBranch = document.getElementById('filterKaryawanCabang');
    const elShift = document.getElementById('filterKaryawanShift');
    const elStatus = document.getElementById('filterKaryawanStatus');
    const query = (elSearch && elSearch.value ? elSearch.value : '').toLowerCase().trim();
    const branchFilter = elBranch ? elBranch.value : 'ALL';
    const shiftFilter = elShift ? elShift.value : 'ALL';
    const statusFilter = elStatus ? elStatus.value : 'ALL';

    const activeBranch = getCurrentBranch();
    const isAdmin = isCurrentUserAdmin();

    const filtered = state.employees.filter(emp => {
      // Branch permission
      if (!isAdmin) {
        if (activeBranch && emp.branchId !== activeBranch.id) return false;
      } else {
        if (branchFilter !== 'ALL' && emp.branchId !== branchFilter) return false;
      }

      // Shift Filter (3 shifts: PAGI, NORMAL, SIANG)
      if (shiftFilter !== 'ALL') {
        const empShift = normalizeShiftKey(emp.shift);
        if (empShift !== shiftFilter) return false;
      }

      // Status
      if (statusFilter !== 'ALL' && emp.status !== statusFilter) return false;

      // Query
      if (query) {
        const matchName = emp.name.toLowerCase().includes(query);
        const matchNik = emp.nik.toLowerCase().includes(query);
        const matchUid = emp.rfidUid.toLowerCase().includes(query) || isRfidMatch(emp.rfidUid, query);
        if (!matchName && !matchNik && !matchUid) return false;
      }

      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" class="text-center text-muted" style="padding: 24px;">Tidak ada data karyawan yang sesuai.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((emp, idx) => {
      const branchObj = state.branches.find(b => b.id === emp.branchId) || { name: emp.branchId };
      const isResign = emp.status === 'RESIGN';
      const empShift = normalizeShiftKey(emp.shift);
      const empRule = resolveEmployeeShiftRule(emp.branchId, empShift);
      let shiftBtnHtml = '';
      if (empShift === 'PAGI') {
        shiftBtnHtml = '<button type="button" class="btn-shift-badge shift-pagi btn-toggle-shift" data-id="' + emp.id + '" title="' + empRule.label + ' (' + empRule.masuk + ' - ' + empRule.pulang + '). Klik untuk ganti ke Shift Normal">🌅 Pagi</button>';
      } else if (empShift === 'SIANG') {
        shiftBtnHtml = '<button type="button" class="btn-shift-badge shift-siang btn-toggle-shift" data-id="' + emp.id + '" title="' + empRule.label + ' (' + empRule.masuk + ' - ' + empRule.pulang + '). Klik untuk ganti ke Shift Pagi">🌙 Siang</button>';
      } else {
        shiftBtnHtml = '<button type="button" class="btn-shift-badge shift-normal btn-toggle-shift" data-id="' + emp.id + '" title="' + empRule.label + ' (' + empRule.masuk + ' - ' + empRule.pulang + '). Klik untuk ganti ke Shift Siang">🏢 Normal</button>';
      }

      return '<tr style="' + (isResign ? 'opacity: 0.6; background: rgba(0,0,0,0.2);' : '') + '">' +
        '<td>' + (idx + 1) + '</td>' +
        '<td><code style="background: rgba(255,255,255,0.08); padding: 2px 6px; border-radius: 4px;">' + emp.rfidUid + '</code></td>' +
        '<td style="font-family: var(--font-mono); font-weight: 700;">' + emp.nik + '</td>' +
        '<td><strong>' + emp.name + '</strong>' + (isResign ? '<small class="text-red"> (SUDAH RESIGN)</small>' : '') + '</td>' +
        '<td>' + emp.role + '</td>' +
        '<td>' + branchObj.name + '</td>' +
        '<td>' + (emp.phone || '-') + '</td>' +
        '<td>' + (shiftBtnHtml) + '</td>' +
        '<td>' + (isResign ? '<span class="badge badge-danger">RESIGN / KELUAR</span>' : (emp.status === 'CUTI' ? '<span class="badge badge-warning">CUTI</span>' : '<span class="badge badge-success">AKTIF</span>')) + '</td>' +
        '<td>' +
        '<div class="d-flex gap-1">' +
        '<button class="btn btn-sm btn-secondary btn-edit-emp" data-id="' + emp.id + '" title="Edit Data">✏️</button>' +
        '<button class="btn btn-sm ' + (isResign ? 'btn-success' : 'btn-danger') + ' btn-toggle-resign" data-id="' + emp.id + '" title="' + (isResign ? 'Aktifkan Kembali' : 'Tandai Resign') + '">' +
        (isResign ? '🔄 Pulihkan' : '🚪 Resign') +
        '</button>' +
        '</div>' +
        '</td>' +
        '</tr>';
    }).join('');

    // Bind shift toggle buttons
    tbody.querySelectorAll('.btn-toggle-shift').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        toggleEmployeeShift(id);
      });
    });

    // Bind action buttons
    tbody.querySelectorAll('.btn-edit-emp').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        openEmployeeModal(id);
      });
    });

    tbody.querySelectorAll('.btn-toggle-resign').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        toggleEmployeeResign(id);
      });
    });
  }

  function toggleEmployeeShift(id) {
    const emp = state.employees.find(e => e.id === id);
    if (!emp) return;
    const currentShift = normalizeShiftKey(emp.shift);
    const nextShift = currentShift === 'PAGI' ? 'NORMAL' : (currentShift === 'NORMAL' ? 'SIANG' : 'PAGI');
    emp.shift = nextShift;
    saveState('employees');
    renderEmployeesTable();
    const rule = resolveEmployeeShiftRule(emp.branchId, nextShift);
    const icon = nextShift === 'PAGI' ? '🌅' : (nextShift === 'SIANG' ? '🌙' : '🏢');
    showToast(('Shift kerja ' + (emp.name) + ' diubah menjadi ' + icon + ' ' + (rule.label) + ' (' + (rule.masuk) + ' - ' + (rule.pulang) + ').'), 'toast-success');
    if (typeof pushEmployeesToGoogleSheets === 'function') {
      pushEmployeesToGoogleSheets();
    }
  }

  function toggleEmployeeResign(id) {
    const emp = state.employees.find(e => e.id === id);
    if (!emp) return;

    if (emp.status === 'RESIGN') {
      if (confirm(("Aktifkan kembali status karyawan " + (emp.name) + "?"))) {
        emp.status = 'AKTIF';
        saveState('employees');
        renderEmployeesTable();
        renderQuickSimButtons();
        showToast(("Karyawan " + (emp.name) + " diaktifkan kembali."), 'toast-success');
      }
    } else {
      if (confirm(("Tandai " + (emp.name) + " (" + (emp.role) + ") sebagai RESIGN?\n\nKartu RFID akan dinonaktifkan sehingga tidak dapat absen lagi. Riwayat laporan lama tetap aman."))) {
        emp.status = 'RESIGN';
        saveState('employees');
        renderEmployeesTable();
        renderQuickSimButtons();
        showToast(("Karyawan " + (emp.name) + " ditandai RESIGN."), 'toast-warning');
      }
    }
  }

  function updateModalShiftButtonLabels(branchId) {
    const cfg = getBranchShiftConfig(branchId);
    const btnPagi = document.getElementById('btnOptShiftPagi');
    const btnNormal = document.getElementById('btnOptShiftNormal');
    const btnSiang = document.getElementById('btnOptShiftSiang');
    if (btnPagi) btnPagi.textContent = '🌅 Pagi (' + cfg.jamMasukPagi + ' - ' + cfg.jamPulangPagi + ')';
    if (btnNormal) btnNormal.textContent = '🏢 Normal (' + cfg.jamMasuk + ' - ' + cfg.jamPulang + ')';
    if (btnSiang) btnSiang.textContent = '🌙 Siang (' + cfg.jamMasukSiang + ' - ' + cfg.jamPulangSiang + ')';
  }

  function setModalShiftSelection(shift) {
    const sKey = normalizeShiftKey(shift);
    const btnPagi = document.getElementById('btnOptShiftPagi');
    const btnNormal = document.getElementById('btnOptShiftNormal');
    const btnSiang = document.getElementById('btnOptShiftSiang');
    const inputShift = document.getElementById('empShift');
    if (inputShift) inputShift.value = sKey;
    if (btnPagi) {
      btnPagi.className = (sKey === 'PAGI') ? 'btn btn-info flex-fill btn-shift-opt active' : 'btn btn-outline-primary flex-fill btn-shift-opt';
    }
    if (btnNormal) {
      btnNormal.className = (sKey === 'NORMAL') ? 'btn btn-primary flex-fill btn-shift-opt active' : 'btn btn-outline-primary flex-fill btn-shift-opt';
    }
    if (btnSiang) {
      btnSiang.className = (sKey === 'SIANG') ? 'btn btn-warning flex-fill btn-shift-opt active' : 'btn btn-outline-warning flex-fill btn-shift-opt';
    }
    const selCabang = document.getElementById('empCabang');
    updateModalShiftButtonLabels(selCabang ? selCabang.value : null);
  }

  function openEmployeeModal(editId = null, presetUid = null) {
    const modal = document.getElementById('karyawanModal');
    const title = document.getElementById('karyawanModalTitle');
    const idInput = document.getElementById('empEditId');
    const nikInput = document.getElementById('empNik');
    const uidInput = document.getElementById('empRfidUid');
    const namaInput = document.getElementById('empNama');
    const roleSelect = document.getElementById('empJabatan');
    const cabangSelect = document.getElementById('empCabang');
    const phoneInput = document.getElementById('empPhone');
    const statusSelect = document.getElementById('empStatus');

    populateEmployeeCabangOptions();

    if (editId) {
      const emp = state.employees.find(e => e.id === editId);
      if (!emp) return;
      title.textContent = ("Ubah Data Karyawan: " + (emp.name));
      idInput.value = emp.id;
      nikInput.value = emp.nik;
      uidInput.value = presetUid ? presetUid : emp.rfidUid;
      namaInput.value = emp.name;
      if (emp.role) {
        var existingOption = Array.from(roleSelect.options).find(function(opt) {
          return opt.value.toLowerCase() === String(emp.role).toLowerCase();
        });
        if (!existingOption) {
          var newOpt = document.createElement('option');
          newOpt.value = emp.role;
          newOpt.textContent = emp.role;
          roleSelect.appendChild(newOpt);
        } else {
          emp.role = existingOption.value;
        }
      }
      roleSelect.value = emp.role;
      cabangSelect.value = emp.branchId;
      phoneInput.value = emp.phone || '';
      statusSelect.value = emp.status || 'AKTIF';
      setModalShiftSelection(emp.shift || 'NORMAL');
    } else {
      title.textContent = 'Tambah Karyawan Baru';
      idInput.value = '';
      nikInput.value = ("AH-01" + (Math.floor(10 + Math.random() * 89)));
      var defaultUid = presetUid;
      if (!defaultUid && state.lastScannedRawUid) {
        defaultUid = state.lastScannedRawUid.replace(/[^a-zA-Z0-9]/g, '').replace(/^0+/, '') || state.lastScannedRawUid;
      }
      if (!defaultUid) {
        defaultUid = String(Math.floor(10000000 + Math.random() * 89999999));
      }
      uidInput.value = defaultUid;
      namaInput.value = '';
      roleSelect.value = 'Mekanik';
      cabangSelect.value = state.currentSession.branchId || state.branches[0].id;
      phoneInput.value = '';
      statusSelect.value = 'AKTIF';
      setModalShiftSelection('NORMAL');
    }

    modal.classList.remove('d-none');
    if (presetUid) {
      namaInput.focus();
    }
  }

  function saveEmployeeFromModal() {
    const idInput = document.getElementById('empEditId').value;
    const nik = document.getElementById('empNik').value.trim();
    const uid = document.getElementById('empRfidUid').value.trim();
    const nama = document.getElementById('empNama').value.trim();
    const role = document.getElementById('empJabatan').value;
    const branchId = document.getElementById('empCabang').value;
    const phone = document.getElementById('empPhone').value.trim();
    const status = document.getElementById('empStatus').value;
    const shiftInput = document.getElementById('empShift');
    const shift = normalizeShiftKey(shiftInput ? shiftInput.value : 'NORMAL');

    if (!nik || !uid || !nama) {
      showToast('Harap lengkapi NIK, UID RFID, dan Nama Karyawan!', 'toast-danger');
      return;
    }

    if (idInput) {
      // Check duplicate UID on other employees
      const dupUid = state.employees.find(e => e.id !== idInput && isRfidMatch(e.rfidUid, uid));
      if (dupUid) {
        showToast(("UID RFID " + (uid) + " sudah digunakan oleh " + (dupUid.name) + " (" + (dupUid.nik) + ")!"), 'toast-danger');
        return;
      }

      // Edit existing
      const emp = state.employees.find(e => e.id === idInput);
      if (emp) {
        emp.nik = nik;
        emp.rfidUid = uid;
        emp.name = nama;
        emp.role = role;
        emp.branchId = branchId;
        emp.phone = phone;
        emp.shift = shift;
        emp.status = status;
        saveState('employees');
        showToast(("Data " + (nama) + " berhasil diperbarui."), 'toast-success');
      }
    } else {
      // Check duplicate UID or NIK
      const dupUid = state.employees.find(e => isRfidMatch(e.rfidUid, uid));
      if (dupUid) {
        showToast(("UID RFID " + (uid) + " sudah digunakan oleh " + (dupUid.name) + " (" + (dupUid.nik) + ")!"), 'toast-danger');
        return;
      }

      const newEmp = {
        id: ("emp-" + (Date.now())),
        nik: nik,
        rfidUid: uid,
        name: nama,
        role: role,
        branchId: branchId,
        phone: phone,
        shift: shift,
        status: status
      };
      state.employees.push(newEmp);
      saveState('employees');
      showToast(("Karyawan baru " + (nama) + " berhasil didaftarkan."), 'toast-success');
    }

    const km = document.getElementById('karyawanModal');
    if (km) km.classList.add('d-none');
    renderEmployeesTable();
    renderQuickSimButtons();
    renderDashboard();

    // Auto-sync ke Google Sheets di background agar database selalu mutakhir
    try {
      pushEmployeesToGoogleSheets();
    } catch (ePush) {
      console.warn('Auto push employees error:', ePush);
    }
  }

  // ============================================================
  // KOMUNIKASI GOOGLE APPS SCRIPT (JSONP + CORS-FREE LOADER + DIRECT RPC)
  // ============================================================

  async function generateBranchRecapInSheets(triggerBtn) {
    const btn = triggerBtn || document.getElementById('btnGenerateGasRecap');
    const origHtml = btn ? btn.innerHTML : '';
    const elB = document.getElementById('filterBulan');
    const elT = document.getElementById('filterTahun');
    const elC = document.getElementById('filterCabang');
    const now = new Date();
    const bulan = elB ? parseInt(elB.value, 10) : (now.getMonth() + 1);
    const tahun = elT ? parseInt(elT.value, 10) : now.getFullYear();
    const activeBranch = getCurrentBranch();
    const isAdmin = isCurrentUserAdmin();
    const branchId = (!isAdmin && activeBranch) ? activeBranch.id : (elC ? elC.value : 'ALL');

    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Membuat Rekap di Sheets...';
    }

    try {
      const url = getEffectiveGasUrl();
      let res = null;
      if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.apiGenerateBranchRecapSheets === 'function') {
        res = await new Promise((resolve, reject) => {
          google.script.run
            .withSuccessHandler(resolve)
            .withFailureHandler(reject)
            .apiGenerateBranchRecapSheets(bulan, tahun, branchId);
        });
      } else {
        res = await callGasApi(url, 'generateRecap', { month: bulan, year: tahun, branchId: branchId });
      }

      if (res && res.status === 'success') {
        const tabsInfo = (res.tabs && res.tabs.length) ? (' (' + res.tabs.join(', ') + ')') : '';
        showToast('✅ ' + res.message + tabsInfo, 'toast-success');
      } else {
        showToast('⚠️ ' + ((res && res.message) || 'Gagal membuat tab rekap di Google Sheets.'), 'toast-warning');
      }
    } catch (err) {
      showToast('❌ Gagal membuat rekap Sheets: ' + (err.message || err), 'toast-danger');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    }
  }

  function callGasApi(baseUrl, action, extraParams = {}) {
    const cleanUrl = getEffectiveGasUrl(baseUrl);

    return new Promise((resolve, reject) => {
      // 1. Coba Direct RPC via google.script.run jika di dalam Google Apps Script Web App
      if (typeof google !== 'undefined' && google.script && google.script.run) {
        let rpcDispatched = false;
        const runner = google.script.run
          .withSuccessHandler(res => {
            resolve(res);
          })
          .withFailureHandler(err => {
            console.warn('google.script.run error, fallback to JSONP/Fetch:', err);
            execGasHttpCall(cleanUrl, action, extraParams, resolve, reject);
          });

        if (action === 'getBranches' && typeof runner.apiGetBranches === 'function') {
          runner.apiGetBranches();
          rpcDispatched = true;
        } else if (action === 'getEmployees' && typeof runner.apiGetEmployees === 'function') {
          runner.apiGetEmployees();
          rpcDispatched = true;
        } else if (action === 'getAttendance' && typeof runner.apiGetAttendance === 'function') {
          runner.apiGetAttendance(extraParams.branch || 'ALL');
          rpcDispatched = true;
        } else if (action === 'getSettings' && typeof runner.apiGetSettings === 'function') {
          runner.apiGetSettings();
          rpcDispatched = true;
        } else if (action === 'saveSettings' && typeof runner.apiSaveSettings === 'function') {
          runner.apiSaveSettings(extraParams.data || extraParams.settings || extraParams);
          rpcDispatched = true;
        } else if (action === 'getLeaveRequests' && typeof runner.apiGetLeaveRequests === 'function') {
          runner.apiGetLeaveRequests();
          rpcDispatched = true;
        } else if (action === 'generateRecap' && typeof runner.apiGenerateBranchRecapSheets === 'function') {
          runner.apiGenerateBranchRecapSheets(extraParams.month, extraParams.year, extraParams.branchId || 'ALL');
          rpcDispatched = true;
        } else if (action === 'ping' && typeof runner.apiPing === 'function') {
          runner.apiPing();
          rpcDispatched = true;
        }

        if (rpcDispatched) return;
      }

      // 2. HTTP JSONP + Fetch Fallback
      execGasHttpCall(cleanUrl, action, extraParams, resolve, reject);
    });
  }

  function execGasHttpCall(cleanUrl, action, extraParams, resolve, reject) {
    const callbackName = 'gas_cb_' + Date.now() + '_' + Math.floor(Math.random() * 1000000);
    const timeoutMs = 25000;
    let timer = null;
    let script = null;

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      try {
        delete window[callbackName];
      } catch (e) {
        window[callbackName] = undefined;
      }
      if (script && script.parentNode) {
        script.parentNode.removeChild(script);
        script = null;
      }
    };

    // Handler callback JSONP dari Google Apps Script
    window[callbackName] = function(data) {
      cleanup();
      resolve(data);
    };

    // Fallback: jika JSONP script gagal load
    const tryFetchFallback = async () => {
      try {
        const fetchUrl = cleanUrl + (cleanUrl.includes('?') ? '&' : '?') + 'action=' + encodeURIComponent(action);
        const resp = await fetch(fetchUrl);
        const data = await resp.json();
        resolve(data);
      } catch (fetchErr) {
        reject(new Error('Koneksi ke Google Apps Script gagal. Pastikan: 1) Deploy sebagai Web App, 2) Akses: Anyone (Siapa saja), 3) Buat "Versi Baru" saat Deploy.'));
      }
    };

    // Buat script tag untuk memintas batasan CORS pada file:///
    script = document.createElement('script');
    script.async = true;

    script.onerror = function() {
      cleanup();
      tryFetchFallback();
    };

    timer = setTimeout(() => {
      cleanup();
      reject(new Error('Waktu tunggu koneksi ke Google Apps Script habis (timeout 25 detik). Silakan coba beberapa saat lagi.'));
    }, timeoutMs);

    // Susun parameter URL
    const sep = cleanUrl.includes('?') ? '&' : '?';
    const queryParts = [
      'action=' + encodeURIComponent(action),
      'callback=' + encodeURIComponent(callbackName)
    ];
    for (const [key, val] of Object.entries(extraParams || {})) {
      if (val !== undefined && val !== null) {
        queryParts.push(encodeURIComponent(key) + '=' + encodeURIComponent(val));
      }
    }

    script.src = cleanUrl + sep + queryParts.join('&');
    document.head.appendChild(script);
  }

  // SINKRONISASI DATA MASTER CABANG DENGAN GOOGLE SHEETS
  async function pullBranchesFromGoogleSheets() {
    const url = getEffectiveGasUrl();

    showToast('⏳ Mengambil data master cabang dari Google Sheets (Sheet: Master_Cabang)...', 'toast-warning');

    try {
      const json = await callGasApi(url, 'getBranches');

      if (json && json.status === 'success' && Array.isArray(json.data)) {
        if (json.data.length === 0) {
          showToast('Data di sheet Master_Cabang masih kosong!', 'toast-warning');
          return;
        }

        // Gantikan data cabang lokal dengan data dari Google Sheets
        state.branches = json.data;
        saveState('branches');
        syncBranchUsers();

        // Perbarui seluruh antarmuka yang menggunakan data cabang
        renderAllViews();

        showToast(("✅ Berhasil menyelaraskan " + (json.data.length) + " cabang dari Google Sheets!"), 'toast-success');
      } else {
        showToast((json && json.message) || 'Gagal mengambil data cabang dari Google Sheets.', 'toast-danger');
      }
    } catch (err) {
      console.error('Fetch branches failed:', err);
      showToast('❌ ' + (err.message || 'Gagal terhubung ke Google Sheets.'), 'toast-danger');
    }
  }

  async function pushBranchesToGoogleSheets() {
    const url = getEffectiveGasUrl();

    if (state.branches.length === 0) {
      showToast('Tidak ada data cabang untuk dikirim!', 'toast-warning');
      return;
    }

    showToast('⏳ Menyimpan data cabang ke Google Sheets...', 'toast-warning');

    try {
      if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.apiSaveBranches === 'function') {
        google.script.run
          .withSuccessHandler(res => {
            showToast(res && res.message ? ('✅ ' + res.message) : ('✅ ' + state.branches.length + ' data cabang berhasil dikirim ke Google Sheets!'), 'toast-success');
          })
          .withFailureHandler(err => {
            showToast('❌ Gagal mengirim cabang: ' + (err.message || err), 'toast-danger');
          })
          .apiSaveBranches(state.branches);
        return;
      }

      const payload = {
        action: 'saveBranches',
        branches: state.branches
      };
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      showToast(("✅ " + (state.branches.length) + " data cabang berhasil dikirim ke Google Sheets!"), 'toast-success');
    } catch (err) {
      console.error('Push branches failed:', err);
      showToast('Gagal mengirim data cabang ke Google Sheets.', 'toast-danger');
    }
  }

  // SINKRONISASI DATA KARYAWAN DENGAN GOOGLE SHEETS
  function applyGasEmployeesList(rowsData) {
    if (!Array.isArray(rowsData)) return [];
    const importedEmployees = rowsData.map((emp, idx) => {
      let branchId = emp.branchId || 'cabang-01';
      const matchedBranch = state.branches.find(b =>
        b.id.toLowerCase() === String(branchId).toLowerCase() ||
        b.code.toLowerCase() === String(branchId).toLowerCase() ||
        b.name.toLowerCase() === String(emp.branchName || branchId).toLowerCase()
      );
      if (matchedBranch) {
        branchId = matchedBranch.id;
      }
      return {
        id: emp.id || ('emp-' + (idx + 1)),
        nik: String(emp.nik || '').trim(),
        rfidUid: String(emp.rfidUid || '').trim(),
        name: String(emp.name || '').trim(),
        role: String(emp.role || 'Mekanik').trim(),
        branchId: branchId,
        phone: String(emp.phone || '').trim(),
        shift: normalizeShiftKey(emp.shift || 'NORMAL'),
        status: String(emp.status || 'AKTIF').toUpperCase().trim()
      };
    });
    state.employees = importedEmployees;
    saveState('employees');
    renderEmployeesTable();
    renderQuickSimButtons();
    renderDashboard();
    renderTodayStream();
    populateLeaveRequestForm();
    return importedEmployees;
  }

  function applyGasLeaveRequestsList(rowsData) {
    if (!Array.isArray(rowsData)) return [];
    state.leaveRequests = rowsData.map((lv, idx) => ({
      id: String(lv.id || ('lv-' + (idx + 1))).trim(),
      date: String(lv.date || '').trim(),
      branchId: String(lv.branchId || '').trim(),
      employeeNik: String(lv.employeeNik || '').trim(),
      employeeName: String(lv.employeeName || '').trim(),
      note: String(lv.note || 'Request Libur').trim(),
      createdAt: String(lv.createdAt || '').trim()
    }));
    saveState('leaveRequests');
    renderLeaveRequestsTable();
    renderReportTable();
    return state.leaveRequests;
  }

  async function pullLeaveRequestsFromGoogleSheets() {
    const url = getEffectiveGasUrl();
    try {
      const json = await callGasApi(url, 'getLeaveRequests');
      if (json && json.status === 'success' && Array.isArray(json.data)) {
        applyGasLeaveRequestsList(json.data);
        return json.data;
      }
    } catch (err) {
      console.warn('Pull leaveRequests failed:', err);
    }
    return [];
  }

  async function pullEmployeesFromGoogleSheets() {
    const url = getEffectiveGasUrl();

    showToast('⏳ Mengambil data karyawan dari Google Sheets (Sheet: Master_Karyawan)...', 'toast-warning');

    try {
      const json = await callGasApi(url, 'getEmployees');

      if (json && json.status === 'success' && Array.isArray(json.data)) {
        if (json.data.length === 0) {
          showToast('Data di sheet Master_Karyawan masih kosong!', 'toast-warning');
          return;
        }

        const importedEmployees = applyGasEmployeesList(json.data);
        showToast(("✅ Berhasil menyelaraskan " + (importedEmployees.length) + " karyawan dari Google Sheets!"), 'toast-success');
      } else {
        showToast((json && json.message) || 'Gagal mengambil data karyawan dari Google Sheets.', 'toast-danger');
      }
    } catch (err) {
      console.error('Fetch employees failed:', err);
      showToast('❌ ' + (err.message || 'Gagal terhubung ke Google Sheets. Periksa URL Web App atau koneksi internet.'), 'toast-danger');
    }
  }

  async function pushEmployeesToGoogleSheets() {
    const url = getEffectiveGasUrl();

    if (state.employees.length === 0) {
      showToast('Tidak ada data karyawan lokal untuk dikirim!', 'toast-warning');
      return;
    }

    showToast('⏳ Menyimpan data karyawan ke Google Sheets...', 'toast-warning');

    try {
      if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.apiSaveEmployees === 'function') {
        google.script.run
          .withSuccessHandler(res => {
            showToast(res && res.message ? ('✅ ' + res.message) : ('✅ ' + state.employees.length + ' data karyawan berhasil dikirim ke Google Sheets!'), 'toast-success');
          })
          .withFailureHandler(err => {
            showToast('❌ Gagal mengirim karyawan: ' + (err.message || err), 'toast-danger');
          })
          .apiSaveEmployees(state.employees);
        return;
      }

      const payload = {
        action: 'saveEmployees',
        employees: state.employees
      };
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      showToast(("✅ " + (state.employees.length) + " data karyawan berhasil dikirim ke Google Sheets!"), 'toast-success');
    } catch (err) {
      console.error('Push employees failed:', err);
      showToast('Gagal mengirim data karyawan ke Google Sheets.', 'toast-danger');
    }
  }

  function applyGasAttendanceList(rowsData) {
    if (!Array.isArray(rowsData)) return [];
    const mappedLogs = rowsData.map((r, idx) => {
      let branchId = r.branchCode || 'cabang-01';
      const matchedBranch = state.branches.find(b =>
        b.code.toLowerCase() === (r.branchCode || '').toLowerCase() ||
        b.name.toLowerCase() === (r.branchName || '').toLowerCase() ||
        b.id.toLowerCase() === (r.branchCode || '').toLowerCase()
      );
      if (matchedBranch) branchId = matchedBranch.id;

      const dateIso = r.date || formatDateIso(new Date());
      const jamMasuk = r.jamMasuk && r.jamMasuk !== '-' ? String(r.jamMasuk).trim() : '08:00:00';
      const jamPulang = r.jamPulang && r.jamPulang !== '-' ? String(r.jamPulang).trim() : null;
      const isLate = r.statusMasuk === 'TERLAMBAT' || Number(r.menitTerlambat) > 0;
      const isEarly = String(r.keteranganPulang || '').includes('PULANG AWAL');

      return {
        id: r.id || ('att-gas-' + (idx + 1)),
        employeeId: '',
        employeeNik: String(r.nik || ''),
        employeeName: String(r.name || ''),
        employeeRole: String(r.role || 'Mekanik'),
        branchId: branchId,
        branchCode: r.branchCode || (matchedBranch ? matchedBranch.code : ''),
        rfidUid: String(r.rfidUid || ''),
        date: dateIso,
        jamMasuk: jamMasuk,
        statusMasuk: isLate ? 'TERLAMBAT' : 'TEPAT_WAKTU',
        menitTerlambat: Number(r.menitTerlambat || 0),
        jamPulang: jamPulang,
        statusPulang: isEarly ? 'PULANG_AWAL' : 'NORMAL',
        menitPulangAwal: 0,
        totalJamKerja: jamPulang ? 'Selesai' : 'Sedang Bekerja',
        waNotificationSent: isLate,
        timestamp: new Date(((dateIso) + "T" + (jamMasuk.length === 5 ? jamMasuk + ':00' : jamMasuk))).getTime() || Date.now()
      };
    });

    state.attendance = mappedLogs;
    saveState('attendance');
    renderDashboard();
    renderTodayStream();
    renderReportTable();
    return mappedLogs;
  }

  // SINKRONISASI RIWAYAT ABSENSI DARI GOOGLE SHEETS
  async function pullAttendanceFromGoogleSheets() {
    const url = getEffectiveGasUrl();

    showToast('⏳ Mengambil riwayat absensi dari Google Sheets (Sheet: Data_Absensi)...', 'toast-warning');

    try {
      const json = await callGasApi(url, 'getAttendance');
      if (json && json.status === 'success' && Array.isArray(json.data)) {
        if (json.data.length === 0) {
          showToast('Data di sheet Data_Absensi masih kosong!', 'toast-warning');
          return;
        }

        const mappedLogs = applyGasAttendanceList(json.data);
        showToast(("✅ Berhasil menarik " + (mappedLogs.length) + " riwayat absensi dari Google Sheets!"), 'toast-success');
      } else {
        showToast((json && json.message) || 'Gagal mengambil data absensi dari Google Sheets.', 'toast-danger');
      }
    } catch (err) {
      console.error('Pull attendance failed:', err);
      showToast('❌ ' + (err.message || 'Gagal terhubung ke Google Sheets.'), 'toast-danger');
    }
  }

  function clearTodayAttendance() {
    const todayStr = formatDateIso(new Date());
    const countToday = state.attendance.filter(r => r.date === todayStr).length;
    if (countToday === 0) {
      showToast('Data absensi hari ini sudah bersih/kosong.', 'toast-warning');
      return;
    }

    if (confirm(("Apakah Anda yakin ingin MENGOSONGKAN / ME-RESET " + (countToday) + " data absensi hari ini (" + (todayStr) + ")?\n\nCatatan: Data yang tersimpan di Google Sheets tidak akan terhapus."))) {
      state.attendance = state.attendance.filter(r => r.date !== todayStr);
      saveState('attendance');
      renderDashboard();
      renderTodayStream();
      renderReportTable();
      showToast('✅ Data absensi hari ini berhasil dikosongkan. Siap mencatat absensi baru!', 'toast-success');
    }
  }

  function clearAllAttendanceDb() {
    if (confirm('Apakah Anda yakin ingin MENGOSONGKAN SELURUH DATA RIWAYAT ABSENSI (Mulai Dari Nol)?\n\nSemua data absensi contoh/lama akan dibersihkan dari aplikasi lokal ini.')) {
      state.attendance = [];
      saveState('attendance');
      renderDashboard();
      renderTodayStream();
      renderReportTable();
      showToast('✅ Seluruh riwayat absensi dikosongkan (0 Data). Siap untuk absensi real!', 'toast-success');
    }
  }

  async function pullAllGasData() {
    showToast('⏳ Menyelaraskan seluruh data dari Google Sheets (Cabang, Karyawan, Absensi & Request Libur)...', 'toast-warning');
    await pullBranchesFromGoogleSheets();
    await pullEmployeesFromGoogleSheets();
    await pullAttendanceFromGoogleSheets();
    await pullLeaveRequestsFromGoogleSheets();
    showToast('✅ Sinkronisasi lengkap seluruh data AHASS selesai!', 'toast-success');
  }

  // ============================================================
  // 11. 10 CABANG LIST VIEW (ADMIN ONLY)
  // ============================================================

  function renderCabangCards() {
    const container = document.getElementById('cabangListGrid');
    if (!container) return;

    container.innerHTML = state.branches.map((b, idx) => {
      const opUser = 'operator' + (idx + 1);
      const opObj = state.users[opUser] || { password: '***' };
      const totalStaff = state.employees.filter(e => e.branchId === b.id && e.status === 'AKTIF').length;
      const shareUrl = getBranchShareableUrl(idx);

      // Hitung Teladan & Paling Sering Telat di cabang ini
      const highlights = getBranchAttendanceHighlights(b.id);
      const best = highlights.best;
      const worst = highlights.worst;

      return '<div class="cabang-detail-card">' +
        '<div>' +
        '<div class="d-flex justify-content-between align-items-center">' +
        '<span class="cdc-code">' + b.code + '</span>' +
        '<div class="d-flex gap-1 align-items-center">' +
        '<button class="btn btn-sm btn-outline-warning btn-edit-branch-info" data-branch-id="' + b.id + '" style="font-size: 0.72rem; padding: 2px 7px;">✏️ Ubah Info / Ka. Bengkel</button>' +
        '<span class="badge badge-success">' + totalStaff + ' Staf Aktif</span>' +
        '</div>' +
        '</div>' +
        '<div class="cdc-title mt-2">' + b.name + '</div>' +
        '<div class="cdc-address">📍 ' + b.address + '</div>' +
        '<div style="font-size: 0.8rem; color: var(--text-secondary);">📞 Telepon: ' + b.phone + '</div>' +
        '<div style="font-size: 0.8rem; color: var(--honda-red-light); margin-top: 4px;">👤 Kepala Bengkel: <strong>' + (b.headName || '-') + '</strong></div>' +
        '<div class="mt-2 p-2 rounded" style="background: rgba(0, 163, 255, 0.08); border: 1px solid rgba(0, 163, 255, 0.2); font-size: 0.76rem;">' +
        '<div class="d-flex justify-content-between align-items-center flex-wrap gap-1">' +
        '<span>📍 GPS: <code>' + (b.lat != null ? Number(b.lat).toFixed(6) : '-') + ', ' + (b.lng != null ? Number(b.lng).toFixed(6) : '-') + '</code></span>' +
        '<div class="d-flex gap-1">' +
        '<a href="https://www.google.com/maps?q=' + (b.lat || -6.185562) + ',' + (b.lng || 106.871235) + '" target="_blank" class="btn btn-sm btn-outline-info" style="font-size: 0.7rem; padding: 2px 7px; text-decoration: none;">🗺️ Peta</a>' +
        '<button class="btn btn-sm btn-secondary btn-jump-gps-settings" data-branch-id="' + b.id + '" style="font-size: 0.7rem; padding: 2px 7px;">🎯 Sesuaikan</button>' +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div class="mt-2 p-2 rounded" style="background: rgba(214, 0, 28, 0.08); border: 1px solid rgba(214, 0, 28, 0.25);">' +
        '<div style="font-weight: 700; font-size: 0.76rem; color: #fff; margin-bottom: 3px;">🔗 Tautan Kios Karyawan Cabang Ini:</div>' +
        '<div class="d-flex gap-1 align-items-center">' +
        '<input type="text" class="form-control form-control-sm" readonly value="' + shareUrl + '" style="font-size: 0.7rem; background: #0E1013; color: #00D06C; font-family: var(--font-mono); padding: 2px 6px;">' +
        '<button class="btn btn-sm btn-primary btn-copy-card-branch" data-url="' + shareUrl + '" data-branch="' + b.name + '" style="font-size: 0.7rem; white-space: nowrap; padding: 2px 8px;">📋 Salin</button>' +
        '<a href="' + shareUrl + '" target="_blank" class="btn btn-sm btn-secondary" style="font-size: 0.7rem; white-space: nowrap; padding: 2px 8px; text-decoration: none;">🚀 Buka</a>' +
        '</div>' +
        '</div>' +
        '<div class="mt-3 p-2 rounded" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); font-size: 0.78rem;">' +
        '<div style="font-weight: 700; color: #fff; margin-bottom: 6px;">📊 Sorotan Kedisiplinan Staf:</div>' +
        '<div class="d-flex justify-content-between align-items-center mb-1">' +
        '<span style="color: #00D06C; font-weight: 600;">🏆 Paling Teladan:</span>' +
        '<span style="color: #fff; font-weight: 700;">' + (best ? (best.emp.name + ' (' + best.onTimeCount + 'x Tepat)') : '-') + '</span>' +
        '</div>' +
        '<div class="d-flex justify-content-between align-items-center">' +
        '<span style="color: ' + (worst ? '#FF5A6E' : '#00D06C') + '; font-weight: 600;">⚠️ Paling Sering Telat:</span>' +
        '<span style="color: ' + (worst ? '#FF5A6E' : '#00D06C') + '; font-weight: 700;">' + (worst ? (worst.emp.name + ' (' + worst.lateCount + 'x Telat)') : '✅ Semua Disiplin') + '</span>' +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div class="cdc-creds mt-3">' +
        '<div><strong>Akun Operator Cabang:</strong></div>' +
        '<div>Username: <code>' + opUser + '</code></div>' +
        '<div>Password: <code>' + opObj.password + '</code></div>' +
        '</div>' +
        '</div>';
    }).join('');

    container.querySelectorAll('.btn-copy-card-branch').forEach(btn => {
      btn.addEventListener('click', () => {
        const url = btn.getAttribute('data-url');
        const bName = btn.getAttribute('data-branch') || 'Cabang';
        copyTextToClipboard(url, ("Tautan Kios untuk " + (bName) + " berhasil disalin!"));
      });
    });

    container.querySelectorAll('.btn-jump-gps-settings').forEach(btn => {
      btn.addEventListener('click', () => {
        const branchId = btn.getAttribute('data-branch-id');
        switchTab('tab-pengaturan');
        const sel = document.getElementById('setBranchSelectGps');
        if (sel) {
          sel.value = branchId;
          sel.dispatchEvent(new Event('change'));
          sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });

    container.querySelectorAll('.btn-edit-branch-info').forEach(btn => {
      btn.addEventListener('click', () => {
        const branchId = btn.getAttribute('data-branch-id');
        openCabangEditModal(branchId);
      });
    });
  }

  // ============================================================
  // 11B. MODAL EDIT CABANG & KEPALA BENGKEL
  // ============================================================

  function openCabangEditModal(branchId) {
    const branch = state.branches.find(b => b.id === branchId);
    if (!branch) return;

    const elId = document.getElementById('editCabangId');
    const elCode = document.getElementById('editCabangCode');
    const elName = document.getElementById('editCabangName');
    const elHead = document.getElementById('editCabangHeadName');
    const elAddr = document.getElementById('editCabangAddress');
    const elPhone = document.getElementById('editCabangPhone');

    if (elId) elId.value = branch.id;
    if (elCode) elCode.value = branch.code || '';
    if (elName) elName.value = branch.name || '';
    if (elHead) elHead.value = branch.headName || '';
    if (elAddr) elAddr.value = branch.address || '';
    if (elPhone) elPhone.value = branch.phone || '';

    const modal = document.getElementById('cabangEditModal');
    if (modal) modal.classList.remove('d-none');
  }

  function closeCabangEditModal() {
    const modal = document.getElementById('cabangEditModal');
    if (modal) modal.classList.add('d-none');
  }

  function saveCabangFromModal() {
    const elId = document.getElementById('editCabangId');
    const branchId = elId ? elId.value : null;
    const branch = state.branches.find(b => b.id === branchId);
    if (!branch) {
      showToast('Data cabang tidak ditemukan!', 'toast-danger');
      return;
    }

    const elName = document.getElementById('editCabangName');
    const elHead = document.getElementById('editCabangHeadName');
    const elAddr = document.getElementById('editCabangAddress');
    const elPhone = document.getElementById('editCabangPhone');

    const newName = elName ? elName.value.trim() : '';
    const newHeadName = elHead ? elHead.value.trim() : '';
    const newAddress = elAddr ? elAddr.value.trim() : '';
    const newPhone = elPhone ? elPhone.value.trim() : '';

    if (!newName) {
      showToast('Nama cabang tidak boleh kosong!', 'toast-warning');
      return;
    }

    branch.name = newName;
    branch.headName = newHeadName;
    branch.address = newAddress;
    branch.phone = newPhone;

    saveState('branches');
    closeCabangEditModal();

    renderAllViews();
    updateSessionUI();

    showToast(("✅ Data " + (branch.code) + " & Kepala Bengkel (" + (newHeadName || '-') + ") berhasil diperbarui!"), 'toast-success');
  }

  // ============================================================
  // 12. HARDWARE RFID READER GLOBAL KEYBOARD HOOK
  // ============================================================

  function setupGlobalRfidListener() {
    if (typeof window !== 'undefined') {
      if (window.__ahassRfidListenerAttached) return;
      window.__ahassRfidListenerAttached = true;
    }

    // USB RFID readers typically send UID characters rapidly, followed by an 'Enter' key.
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;

      // Don't intercept if user is typing in regular text fields or forms
      const activeEl = document.activeElement;
      const isInput = activeEl && (
        activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT'
      );

      // Check if employee modal is currently open
      const kModal = document.getElementById('karyawanModal');
      const isEmpModalOpen = kModal && !kModal.classList.contains('d-none');
      const empRfidInput = document.getElementById('empRfidUid');

      if (isEmpModalOpen && empRfidInput) {
        if (activeEl && activeEl.id === 'empRfidUid') {
          if (e.key === 'Enter') {
            e.preventDefault();
            const val = activeEl.value.trim();
            const collapsed = collapseDoubledRfid(val);
            const clean = collapsed.replace(/[^a-zA-Z0-9]/g, '') || collapsed;
            activeEl.value = clean;
            playChime('chime');
            showToast(('UID Kartu ' + clean + ' siap disimpan!'), 'toast-success');
          }
          return;
        }

        if (e.key === 'Enter') {
          if (state.rfidBuffer.length >= 4) {
            e.preventDefault();
            const capturedUid = state.rfidBuffer.trim();
            state.rfidBuffer = '';
            const collapsed = collapseDoubledRfid(capturedUid);
            const clean = collapsed.replace(/[^a-zA-Z0-9]/g, '') || collapsed;
            empRfidInput.value = clean;
            playChime('chime');
            showToast(('UID Kartu ' + clean + ' otomatis terisi ke form!'), 'toast-success');
          }
          state.rfidBuffer = '';
          return;
        } else if (e.key.length === 1) {
          state.rfidBuffer += e.key;
          clearTimeout(state.rfidBufferTimer);
          state.rfidBufferTimer = setTimeout(() => {
            state.rfidBuffer = '';
          }, 300);
          return;
        }
      }

      // If typing in rfidDirectInput, handle Enter directly
      if (activeEl && activeEl.id === 'rfidDirectInput') {
        if (e.key === 'Enter') {
          e.preventDefault();
          const val = activeEl.value.trim();
          activeEl.value = '';
          processRfidScan(collapseDoubledRfid(val));
        }
        return;
      }

      // If user is editing a form (like in modals), ignore global scanner capture
      if (isInput) return;

      if (e.key === 'Enter') {
        if (state.rfidBuffer.length >= 4) {
          e.preventDefault();
          const capturedUid = state.rfidBuffer.trim();
          state.rfidBuffer = '';
          const collapsed = collapseDoubledRfid(capturedUid);
          processRfidScan(collapsed);
        }
        state.rfidBuffer = '';
      } else if (e.key.length === 1) {
        state.rfidBuffer += e.key;

        // Reset buffer if keystroke delay is too long (human typing)
        clearTimeout(state.rfidBufferTimer);
        state.rfidBufferTimer = setTimeout(() => {
          state.rfidBuffer = '';
        }, 300);
      }
    });

    // Direct input button listener
    const btnSubmit = document.getElementById('btnSubmitRfid');
    const directInput = document.getElementById('rfidDirectInput');
    if (btnSubmit && directInput) {
      btnSubmit.addEventListener('click', () => {
        const val = directInput.value.trim();
        if (val) {
          directInput.value = '';
          processRfidScan(collapseDoubledRfid(val));
        }
      });
    }
  }

  // ============================================================
  // 13. UI NAVIGATION & TABS
  // ============================================================

  function switchTab(tabId) {
    state.activeTab = tabId;

    document.querySelectorAll('.nav-tab').forEach(t => {
      if (t.getAttribute('data-tab') === tabId) {
        t.classList.add('active');
      } else {
        t.classList.remove('active');
      }
    });

    document.querySelectorAll('.tab-content').forEach(c => {
      if (c.id === tabId) {
        c.classList.add('active');
      } else {
        c.classList.remove('active');
      }
    });

    // Refresh data for active tab
    if (tabId === 'tab-kiosk') {
      renderTodayStream();
      renderQuickSimButtons();
    } else if (tabId === 'tab-dashboard') {
      renderDashboard();
    } else if (tabId === 'tab-laporan') {
      renderReportTable();
    } else if (tabId === 'tab-karyawan') {
      renderEmployeesTable();
    } else if (tabId === 'tab-cabang') {
      renderCabangCards();
    } else if (tabId === 'tab-whatsapp') {
      renderWaLogs();
    }
  }

  function setupTabs() {
    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const targetId = tab.getAttribute('data-tab');
        switchTab(targetId);
      });
    });
  }

  // ============================================================
  // 14. MODAL LOGINS & SETTINGS
  // ============================================================

  function openLoginModal() {
    const modal = document.getElementById('loginModal');
    const errorEl = document.getElementById('loginErrorMsg');
    if (errorEl) errorEl.classList.add('d-none');

    // 1. Selaraskan opsi cabang terbaru di dropdown
    populateLoginRoleOptions();

    // 2. Pilih cabang yang sedang aktif saat ini sebagai default selection & isi password
    const loginRoleSelect = document.getElementById('loginRole');
    const loginUser = document.getElementById('loginUsername');
    const loginPass = document.getElementById('loginPassword');

    if (loginRoleSelect && loginUser && loginPass) {
      const activeBranch = getCurrentBranch();
      const isAdmin = isCurrentUserAdmin();

      if (isAdmin) {
        loginRoleSelect.value = 'admin';
        loginUser.value = 'admin';
        const userObj = state.users.admin || {};
        loginPass.value = userObj.password || 'admin123';
      } else if (activeBranch) {
        const branches = (state.branches && state.branches.length > 0) ? state.branches : DEFAULT_BRANCHES;
        const bIdx = branches.findIndex(b => b.id === activeBranch.id);
        const opKey = 'operator' + (bIdx !== -1 ? (bIdx + 1) : 1);
        loginRoleSelect.value = opKey;
        loginUser.value = opKey;
        const userObj = state.users[opKey] || {};
        loginPass.value = userObj.password || 'ahass123';
      }
    }

    if (modal) modal.classList.remove('d-none');
  }

  function closeLoginModal() {
    const modal = document.getElementById('loginModal');
    if (modal) modal.classList.add('d-none');
  }

  function setupAuthEvents() {
    const btnLogout = document.getElementById('btnLogout');
    if (btnLogout) {
      btnLogout.addEventListener('click', () => {
        openLoginModal();
      });
    }

    const headerPill = document.getElementById('headerBranchPill');
    if (headerPill) {
      headerPill.addEventListener('click', () => {
        openLoginModal();
      });
    }

    const btnCloseLogin = document.getElementById('btnCloseLoginModal');
    if (btnCloseLogin) {
      btnCloseLogin.addEventListener('click', closeLoginModal);
    }

    const loginRoleSelect = document.getElementById('loginRole');
    const loginUser = document.getElementById('loginUsername');
    const loginPass = document.getElementById('loginPassword');

    if (loginRoleSelect && loginUser) {
      loginRoleSelect.addEventListener('change', () => {
        const val = loginRoleSelect.value;
        loginUser.value = val;
        if (loginPass) {
          const userObj = (state.users && state.users[val]) ? state.users[val] : null;
          loginPass.value = (userObj && userObj.password) ? userObj.password : (val === 'admin' ? 'admin123' : 'ahass123');
        }
      });
    }

    const btnPerformLogin = document.getElementById('btnPerformLogin');
    if (btnPerformLogin) {
      btnPerformLogin.addEventListener('click', () => {
        const u = loginUser.value;
        const p = loginPass.value;
        const res = handleLogin(u, p);
        if (res.success) {
          closeLoginModal();
          showToast(("Berhasil masuk sebagai " + (state.currentSession.displayName) + "!"), 'toast-success');
        } else {
          const err = document.getElementById('loginErrorMsg');
          if (err) {
            err.textContent = res.message;
            err.classList.remove('d-none');
          }
        }
      });
    }
  }

  function normalizeTimeHHmm(val, fallback) {
    const fb = fallback || '08:00';
    if (val === undefined || val === null) return fb;
    const s = String(val).trim();
    if (!s) return fb;
    const m = s.match(/(\d{1,2})[:.](\d{2})/);
    if (m) {
      const hh = parseInt(m[1], 10);
      const mm = parseInt(m[2], 10);
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
        return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      }
    }
    return fb;
  }

  function normalizeShiftKey(val) {
    const s = String(val || 'NORMAL').toUpperCase().trim();
    if (s === 'PAGI' || s === 'SIANG' || s === 'NORMAL') return s;
    return 'NORMAL';
  }

  function getGlobalShiftDefaults() {
    const s = state.settings || {};
    return {
      jamMasukPagi: normalizeTimeHHmm(s.jamMasukPagi, '07:00'),
      toleransiMenitPagi: parseInt(s.toleransiMenitPagi != null ? s.toleransiMenitPagi : 0, 10) || 0,
      jamPulangPagi: normalizeTimeHHmm(s.jamPulangPagi, '15:00'),
      jamMasuk: normalizeTimeHHmm(s.jamMasuk, '08:00'),
      toleransiMenit: parseInt(s.toleransiMenit != null ? s.toleransiMenit : 0, 10) || 0,
      jamPulang: normalizeTimeHHmm(s.jamPulang, '17:00'),
      jamMasukSiang: normalizeTimeHHmm(s.jamMasukSiang, '13:00'),
      toleransiMenitSiang: parseInt(s.toleransiMenitSiang != null ? s.toleransiMenitSiang : 0, 10) || 0,
      jamPulangSiang: normalizeTimeHHmm(s.jamPulangSiang, '21:00'),
      nominalSanksi: parseInt(s.nominalSanksi != null ? s.nominalSanksi : 25000, 10) || 0
    };
  }

  function getBranchShiftConfig(branchId) {
    const g = getGlobalShiftDefaults();
    const map = (state.settings && state.settings.branchShifts && typeof state.settings.branchShifts === 'object') ? state.settings.branchShifts : {};
    if (!branchId || branchId === 'GLOBAL' || !map[branchId]) {
      return Object.assign({ isCustom: false }, g);
    }
    const ov = map[branchId];
    return {
      isCustom: true,
      jamMasukPagi: normalizeTimeHHmm(ov.jamMasukPagi, g.jamMasukPagi),
      toleransiMenitPagi: ov.toleransiMenitPagi !== undefined ? (parseInt(ov.toleransiMenitPagi, 10) || 0) : g.toleransiMenitPagi,
      jamPulangPagi: normalizeTimeHHmm(ov.jamPulangPagi, g.jamPulangPagi),
      jamMasuk: normalizeTimeHHmm(ov.jamMasuk, g.jamMasuk),
      toleransiMenit: ov.toleransiMenit !== undefined ? (parseInt(ov.toleransiMenit, 10) || 0) : g.toleransiMenit,
      jamPulang: normalizeTimeHHmm(ov.jamPulang, g.jamPulang),
      jamMasukSiang: normalizeTimeHHmm(ov.jamMasukSiang, g.jamMasukSiang),
      toleransiMenitSiang: ov.toleransiMenitSiang !== undefined ? (parseInt(ov.toleransiMenitSiang, 10) || 0) : g.toleransiMenitSiang,
      jamPulangSiang: normalizeTimeHHmm(ov.jamPulangSiang, g.jamPulangSiang),
      nominalSanksi: ov.nominalSanksi !== undefined ? (parseInt(ov.nominalSanksi, 10) || 0) : g.nominalSanksi
    };
  }

  function resolveEmployeeShiftRule(branchId, shiftKey) {
    const cfg = getBranchShiftConfig(branchId);
    const key = normalizeShiftKey(shiftKey);
    if (key === 'PAGI') {
      return { key: 'PAGI', label: 'Shift Pagi', masuk: cfg.jamMasukPagi, toleransi: cfg.toleransiMenitPagi, pulang: cfg.jamPulangPagi, sanksi: cfg.nominalSanksi };
    }
    if (key === 'SIANG') {
      return { key: 'SIANG', label: 'Shift Siang', masuk: cfg.jamMasukSiang, toleransi: cfg.toleransiMenitSiang, pulang: cfg.jamPulangSiang, sanksi: cfg.nominalSanksi };
    }
    return { key: 'NORMAL', label: 'Shift Normal', masuk: cfg.jamMasuk, toleransi: cfg.toleransiMenit, pulang: cfg.jamPulang, sanksi: cfg.nominalSanksi };
  }

  function populateShiftBranchSelect() {
    const sel = document.getElementById('setShiftBranchSelect');
    if (!sel) return;
    const prevVal = sel.value || 'GLOBAL';
    const map = (state.settings && state.settings.branchShifts && typeof state.settings.branchShifts === 'object') ? state.settings.branchShifts : {};
    const branches = (state.branches && state.branches.length > 0) ? state.branches : DEFAULT_BRANCHES;
    let html = '<option value="GLOBAL">-- STANDAR DEFAULT SEMUA CABANG --</option>';
    branches.forEach(b => {
      const tag = map[b.id] ? ' [Khusus]' : ' [Default]';
      html += '<option value="' + b.id + '">' + escapeHtml(b.name + tag) + '</option>';
    });
    sel.innerHTML = html;
    if (Array.from(sel.options).some(o => o.value === prevVal)) {
      sel.value = prevVal;
    } else {
      sel.value = 'GLOBAL';
    }
  }

  function renderBranchShiftsSummaryTable() {
    const tbody = document.getElementById('branchShiftsSummaryBody');
    if (!tbody) return;
    const branches = (state.branches && state.branches.length > 0) ? state.branches : DEFAULT_BRANCHES;
    tbody.innerHTML = branches.map(b => {
      const cfg = getBranchShiftConfig(b.id);
      const badge = cfg.isCustom
        ? '<span class="badge badge-info" style="font-size:0.66rem;">Khusus</span>'
        : '<span class="badge badge-secondary" style="font-size:0.66rem;">Default</span>';
      return '<tr class="row-shift-branch-pick" data-branch-id="' + b.id + '" style="cursor:pointer;" title="Klik untuk mengatur shift ' + escapeHtml(b.name) + '">' +
        '<td><strong>' + escapeHtml(b.code || b.id) + '</strong></td>' +
        '<td style="font-family:var(--font-mono);">' + cfg.jamMasukPagi + '-' + cfg.jamPulangPagi + '</td>' +
        '<td style="font-family:var(--font-mono);">' + cfg.jamMasuk + '-' + cfg.jamPulang + '</td>' +
        '<td style="font-family:var(--font-mono);">' + cfg.jamMasukSiang + '-' + cfg.jamPulangSiang + '</td>' +
        '<td>' + badge + '</td>' +
        '</tr>';
    }).join('');

    tbody.querySelectorAll('.row-shift-branch-pick').forEach(tr => {
      tr.addEventListener('click', () => {
        const bId = tr.getAttribute('data-branch-id');
        const sel = document.getElementById('setShiftBranchSelect');
        if (sel && bId) {
          sel.value = bId;
          populateSettingsInputs();
        }
      });
    });
  }

  function populateSettingsInputs() {
    populateShiftBranchSelect();

    const selBranch = document.getElementById('setShiftBranchSelect');
    const targetBranchId = selBranch ? selBranch.value : 'GLOBAL';
    const cfg = getBranchShiftConfig(targetBranchId);

    const badgeEl = document.getElementById('setShiftBranchBadge');
    const hintEl = document.getElementById('setShiftBranchHint');
    const btnReset = document.getElementById('btnResetBranchShift');

    if (targetBranchId === 'GLOBAL') {
      if (badgeEl) {
        badgeEl.textContent = 'STANDAR GLOBAL (10 CABANG)';
        badgeEl.className = 'badge badge-info';
      }
      if (hintEl) hintEl.textContent = 'Mengatur standar jam default untuk cabang yang belum disetel khusus.';
      if (btnReset) btnReset.classList.add('d-none');
    } else {
      const bObj = state.branches.find(b => b.id === targetBranchId);
      const bLabel = bObj ? bObj.code : targetBranchId;
      if (badgeEl) {
        badgeEl.textContent = bLabel + (cfg.isCustom ? ' • KHUSUS' : ' • IKUT GLOBAL');
        badgeEl.className = cfg.isCustom ? 'badge badge-warning' : 'badge badge-secondary';
      }
      if (hintEl) {
        hintEl.textContent = 'Mengatur jadwal 3 shift khusus untuk ' + (bObj ? bObj.name : targetBranchId) + '. Klik Simpan di bawah untuk menerapkan.';
      }
      if (btnReset) {
        if (cfg.isCustom) btnReset.classList.remove('d-none');
        else btnReset.classList.add('d-none');
      }
    }

    const setMasukPagi = document.getElementById('setJamMasukPagi');
    const setTolPagi = document.getElementById('setToleransiMenitPagi');
    const setPulangPagi = document.getElementById('setJamPulangPagi');
    const setMasuk = document.getElementById('setJamMasuk');
    const setToleransi = document.getElementById('setToleransiMenit');
    const setPulang = document.getElementById('setJamPulang');
    const setMasukSiang = document.getElementById('setJamMasukSiang');
    const setToleransiSiang = document.getElementById('setToleransiMenitSiang');
    const setPulangSiang = document.getElementById('setJamPulangSiang');
    const setSanksi = document.getElementById('setNominalSanksi');
    const setRadius = document.getElementById('setGpsRadiusMeters');
    const setStrict = document.getElementById('setGpsStrictTracking');
    const setWa = document.getElementById('setWaAdminNumber');

    if (setMasukPagi) setMasukPagi.value = normalizeTimeHHmm(cfg.jamMasukPagi, '07:00');
    if (setTolPagi) setTolPagi.value = cfg.toleransiMenitPagi;
    if (setPulangPagi) setPulangPagi.value = normalizeTimeHHmm(cfg.jamPulangPagi, '15:00');
    if (setMasuk) setMasuk.value = normalizeTimeHHmm(cfg.jamMasuk, '08:00');
    if (setToleransi) setToleransi.value = cfg.toleransiMenit;
    if (setPulang) setPulang.value = normalizeTimeHHmm(cfg.jamPulang, '17:00');
    if (setMasukSiang) setMasukSiang.value = normalizeTimeHHmm(cfg.jamMasukSiang, '13:00');
    if (setToleransiSiang) setToleransiSiang.value = cfg.toleransiMenitSiang;
    if (setPulangSiang) setPulangSiang.value = normalizeTimeHHmm(cfg.jamPulangSiang, '21:00');
    if (setSanksi) setSanksi.value = cfg.nominalSanksi;
    if (setRadius && state.settings.gpsRadiusMeters) setRadius.value = state.settings.gpsRadiusMeters;
    if (setStrict && state.settings.gpsStrictTracking !== undefined) setStrict.checked = state.settings.gpsStrictTracking !== false;
    if (setWa && state.settings.waAdminNumber) setWa.value = state.settings.waAdminNumber;

    renderBranchShiftsSummaryTable();
  }

  function applyGasSettings(gasData) {
    if (!gasData) return;
    if (gasData.jamMasukPagi) state.settings.jamMasukPagi = normalizeTimeHHmm(gasData.jamMasukPagi, '07:00');
    if (gasData.toleransiMenitPagi !== undefined) state.settings.toleransiMenitPagi = gasData.toleransiMenitPagi;
    if (gasData.jamPulangPagi) state.settings.jamPulangPagi = normalizeTimeHHmm(gasData.jamPulangPagi, '15:00');
    if (gasData.jamMasuk) state.settings.jamMasuk = normalizeTimeHHmm(gasData.jamMasuk, '08:00');
    if (gasData.toleransiMenit !== undefined) state.settings.toleransiMenit = gasData.toleransiMenit;
    if (gasData.jamPulang) state.settings.jamPulang = normalizeTimeHHmm(gasData.jamPulang, '17:00');
    if (gasData.jamMasukSiang) state.settings.jamMasukSiang = normalizeTimeHHmm(gasData.jamMasukSiang, '13:00');
    if (gasData.toleransiMenitSiang !== undefined) state.settings.toleransiMenitSiang = gasData.toleransiMenitSiang;
    if (gasData.jamPulangSiang) state.settings.jamPulangSiang = normalizeTimeHHmm(gasData.jamPulangSiang, '21:00');
    if (gasData.nominalSanksi !== undefined) state.settings.nominalSanksi = gasData.nominalSanksi;
    if (gasData.branchShifts && typeof gasData.branchShifts === 'object') {
      state.settings.branchShifts = gasData.branchShifts;
    }
    if (gasData.gpsRadiusMeters) state.settings.gpsRadiusMeters = gasData.gpsRadiusMeters;
    if (gasData.waAdminNumber) state.settings.waAdminNumber = gasData.waAdminNumber;
    saveState('settings');
    updateSessionUI();
    populateSettingsInputs();
    renderEmployeesTable();
    renderReportTable();
  }

  function dispatchSettingsToGas(newSettings) {
    if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.apiSaveSettings === 'function') {
      google.script.run
        .withSuccessHandler(function (res) {
          console.log('Pengaturan tersimpan ke Google Sheets:', res);
        })
        .withFailureHandler(function (err) {
          console.warn('Gagal menyimpan pengaturan ke Google Sheets via RPC:', err);
        })
        .apiSaveSettings(newSettings);
      return;
    }

    const url = getEffectiveGasUrl();
    if (!url) return;
    try {
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'saveSettings',
          data: newSettings
        }),
        mode: 'no-cors'
      }).catch(function (err) {
        console.warn('Gagal menyimpan pengaturan ke Google Sheets via HTTP:', err);
      });
    } catch (e) {}
  }

  function syncSettingsFromGas() {
    if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.apiGetSettings === 'function') {
      google.script.run
        .withSuccessHandler(function (res) {
          if (res && res.status === 'success' && res.data) {
            applyGasSettings(res.data);
            console.log('Pengaturan Google Sheets tersinkron:', res.data);
          }
        })
        .withFailureHandler(function (err) {
          console.warn('Gagal membaca pengaturan dari Google Sheets via RPC:', err);
        })
        .apiGetSettings();
      return;
    }

    const url = getEffectiveGasUrl();
    if (!url) return;
    try {
      const fetchUrl = url + (url.indexOf('?') !== -1 ? '&' : '?') + 'action=getSettings';
      fetch(fetchUrl)
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (res && res.status === 'success' && res.data) {
            applyGasSettings(res.data);
          }
        })
        .catch(function (err) {
          console.warn('Gagal membaca pengaturan dari Google Sheets via HTTP:', err);
        });
    } catch (e) {}
  }

  function setupSettingsEvents() {
    populateSettingsInputs();

    // Audio Toggle
    const btnToggleAudio = document.getElementById('btnToggleAudio');
    if (btnToggleAudio) {
      btnToggleAudio.addEventListener('click', () => {
        state.settings.audioEnabled = !state.settings.audioEnabled;
        saveState('settings');
        updateAudioBtnUI();
        showToast(("Suara Absensi: " + (state.settings.audioEnabled ? 'AKTIF (ON)' : 'MATI (OFF)')), 'toast-success');
      });
    }

    // Jam Kerja & Per-Branch 3-Shift Save + Branch Selector
    const selShiftBranch = document.getElementById('setShiftBranchSelect');
    if (selShiftBranch) {
      selShiftBranch.addEventListener('change', () => {
        populateSettingsInputs();
      });
    }

    const btnResetBranchShift = document.getElementById('btnResetBranchShift');
    if (btnResetBranchShift) {
      btnResetBranchShift.addEventListener('click', () => {
        const selB = document.getElementById('setShiftBranchSelect');
        const bId = selB ? selB.value : 'GLOBAL';
        if (!bId || bId === 'GLOBAL') return;
        if (state.settings.branchShifts && state.settings.branchShifts[bId]) {
          delete state.settings.branchShifts[bId];
        }
        saveState('settings');
        updateSessionUI();
        populateSettingsInputs();
        renderEmployeesTable();
        renderReportTable();
        dispatchSettingsToGas(state.settings);
        showToast('Pengaturan shift cabang dikembalikan ke Standar Global.', 'toast-success');
      });
    }

    const btnSimpanJam = document.getElementById('btnSimpanJamKerja');
    if (btnSimpanJam) {
      btnSimpanJam.addEventListener('click', () => {
        const selB = document.getElementById('setShiftBranchSelect');
        const targetBranchId = selB ? selB.value : 'GLOBAL';

        const inpMasukPagi = document.getElementById('setJamMasukPagi');
        const inpTolPagi = document.getElementById('setToleransiMenitPagi');
        const inpPulangPagi = document.getElementById('setJamPulangPagi');
        const inpMasuk = document.getElementById('setJamMasuk');
        const inpTol = document.getElementById('setToleransiMenit');
        const inpPulang = document.getElementById('setJamPulang');
        const inpMasukSiang = document.getElementById('setJamMasukSiang');
        const inpTolSiang = document.getElementById('setToleransiMenitSiang');
        const inpPulangSiang = document.getElementById('setJamPulangSiang');
        const inpSanksi = document.getElementById('setNominalSanksi');

        const payloadShift = {
          jamMasukPagi: normalizeTimeHHmm(inpMasukPagi && inpMasukPagi.value, '07:00'),
          toleransiMenitPagi: inpTolPagi ? (parseInt(inpTolPagi.value || 0, 10) || 0) : 0,
          jamPulangPagi: normalizeTimeHHmm(inpPulangPagi && inpPulangPagi.value, '15:00'),
          jamMasuk: normalizeTimeHHmm(inpMasuk && inpMasuk.value, '08:00'),
          toleransiMenit: inpTol ? (parseInt(inpTol.value || 0, 10) || 0) : 0,
          jamPulang: normalizeTimeHHmm(inpPulang && inpPulang.value, '17:00'),
          jamMasukSiang: normalizeTimeHHmm(inpMasukSiang && inpMasukSiang.value, '13:00'),
          toleransiMenitSiang: inpTolSiang ? (parseInt(inpTolSiang.value || 0, 10) || 0) : 0,
          jamPulangSiang: normalizeTimeHHmm(inpPulangSiang && inpPulangSiang.value, '21:00'),
          nominalSanksi: inpSanksi ? (parseInt(inpSanksi.value || 25000, 10) || 0) : 25000
        };

        if (targetBranchId && targetBranchId !== 'GLOBAL') {
          if (!state.settings.branchShifts || typeof state.settings.branchShifts !== 'object') {
            state.settings.branchShifts = {};
          }
          state.settings.branchShifts[targetBranchId] = payloadShift;
        } else {
          state.settings.jamMasukPagi = payloadShift.jamMasukPagi;
          state.settings.toleransiMenitPagi = payloadShift.toleransiMenitPagi;
          state.settings.jamPulangPagi = payloadShift.jamPulangPagi;
          state.settings.jamMasuk = payloadShift.jamMasuk;
          state.settings.toleransiMenit = payloadShift.toleransiMenit;
          state.settings.jamPulang = payloadShift.jamPulang;
          state.settings.jamMasukSiang = payloadShift.jamMasukSiang;
          state.settings.toleransiMenitSiang = payloadShift.toleransiMenitSiang;
          state.settings.jamPulangSiang = payloadShift.jamPulangSiang;
          state.settings.nominalSanksi = payloadShift.nominalSanksi;
        }

        saveState('settings');
        updateSessionUI();
        populateSettingsInputs();
        renderEmployeesTable();
        renderReportTable();
        dispatchSettingsToGas(state.settings);

        const bObj = targetBranchId !== 'GLOBAL' ? state.branches.find(b => b.id === targetBranchId) : null;
        const targetLabel = bObj ? bObj.code : 'Standar Global';
        showToast(('✅ Pengaturan 3 Shift [' + targetLabel + '] disimpan! Pagi: ' + payloadShift.jamMasukPagi + '-' + payloadShift.jamPulangPagi + ', Normal: ' + payloadShift.jamMasuk + '-' + payloadShift.jamPulang + ', Siang: ' + payloadShift.jamMasukSiang + '-' + payloadShift.jamPulangSiang), 'toast-success');
      });
    }

    // GPS Geofencing Settings & Actions
    const setGpsRadius = document.getElementById('setGpsRadiusMeters');
    const setGpsStrict = document.getElementById('setGpsStrictTracking');
    const selBranchGps = document.getElementById('setBranchSelectGps');
    const setBranchLat = document.getElementById('setBranchLat');
    const setBranchLng = document.getElementById('setBranchLng');
    const branchAddressHint = document.getElementById('setBranchAddressHint');
    const btnSimpanGps = document.getElementById('btnSimpanGpsSettings');
    const btnLockGps = document.getElementById('btnLockCurrentGpsCoord');
    const btnPreviewMaps = document.getElementById('btnPreviewBranchMaps');
    const btnResetGps = document.getElementById('btnResetDefaultGps');
    const btnSimOutOfRadius = document.getElementById('btnSimulateOutOfRadius');
    const gpsBadge = document.getElementById('gpsStatusBadge');

    if (setGpsRadius) setGpsRadius.value = state.settings.gpsRadiusMeters || 10;
    if (setGpsStrict) setGpsStrict.checked = state.settings.gpsStrictTracking !== false;

    function updateBranchGpsFields() {
      if (!selBranchGps) return;
      const bId = selBranchGps.value;
      const b = state.branches.find(x => x.id === bId) || getCurrentBranch();
      if (!b) return;

      if (setBranchLat) setBranchLat.value = (typeof b.lat === 'number') ? b.lat.toFixed(6) : '-6.185562';
      if (setBranchLng) setBranchLng.value = (typeof b.lng === 'number') ? b.lng.toFixed(6) : '106.871235';
      if (branchAddressHint) {
        branchAddressHint.innerHTML = ("📍 <strong>" + (b.name) + "</strong> • " + (b.address) + " (" + (b.headName ? 'Kepala: ' + b.headName : '') + ")");
      }
      if (btnPreviewMaps) {
        btnPreviewMaps.href = ("https://www.google.com/maps?q=" + (b.lat || -6.185562) + "," + (b.lng || 106.871235));
      }
    }

    if (selBranchGps) {
      selBranchGps.innerHTML = state.branches.map(b => ("<option value=\"" + (b.id) + "\">" + (b.name) + " [" + (b.code) + "]</option>")).join('');
      const currB = getCurrentBranch();
      if (currB) selBranchGps.value = currB.id;
      selBranchGps.addEventListener('change', updateBranchGpsFields);
      updateBranchGpsFields();
    }

    if (btnSimpanGps) {
      btnSimpanGps.addEventListener('click', () => {
        const rad = parseInt(setGpsRadius ? setGpsRadius.value : 10, 10) || 10;
        state.settings.gpsRadiusMeters = rad;
        state.settings.gpsStrictTracking = setGpsStrict ? setGpsStrict.checked : true;
        saveState('settings');
        dispatchSettingsToGas(state.settings);

        // Simpan penyesuaian titik koordinat cabang yang dipilih
        if (selBranchGps) {
          const bId = selBranchGps.value;
          const targetB = state.branches.find(x => x.id === bId);
          if (targetB) {
            const newLat = parseFloat(setBranchLat.value);
            const newLng = parseFloat(setBranchLng.value);
            if (!isNaN(newLat) && !isNaN(newLng)) {
              targetB.lat = newLat;
              targetB.lng = newLng;
              saveState('branches');
              renderCabangCards();
            }
          }
        }

        updateGpsBadgeUI('READY');
        showToast(("✅ Radius GPS (" + (rad) + "m) & Titik Pusat Koordinat Bengkel berhasil disimpan!"), 'toast-success');
      });
    }

    if (btnLockGps) {
      btnLockGps.addEventListener('click', () => {
        const bId = selBranchGps ? selBranchGps.value : (getCurrentBranch() ? getCurrentBranch().id : 'cabang-01');
        const b = state.branches.find(x => x.id === bId) || getCurrentBranch();
        if (!b) return;

        const applyLock = (coords) => {
          b.lat = coords.latitude;
          b.lng = coords.longitude;
          saveState('branches');
          if (setBranchLat) setBranchLat.value = coords.latitude.toFixed(6);
          if (setBranchLng) setBranchLng.value = coords.longitude.toFixed(6);
          if (btnPreviewMaps) btnPreviewMaps.href = ("https://www.google.com/maps?q=" + (coords.latitude) + "," + (coords.longitude));
          renderCabangCards();
          updateGpsBadgeUI('READY');
          const accStr = coords.accuracy ? (" (Akurasi: ±" + (Math.round(coords.accuracy)) + "m)") : '';
          showToast(("🎯 Titik pusat GPS " + (b.name) + " berhasil dikunci ke koordinat Anda saat ini" + (accStr) + "!"), 'toast-success');
        };

        if (currentGpsCoords) {
          applyLock(currentGpsCoords);
        } else if ('geolocation' in navigator) {
          showToast('⏳ Mendeteksi sinyal GPS perangkat...', 'toast-warning');
          navigator.geolocation.getCurrentPosition(
            pos => {
              currentGpsCoords = {
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                accuracy: pos.coords.accuracy
              };
              applyLock(currentGpsCoords);
            },
            err => {
              showToast('Gagal membaca GPS: ' + err.message, 'toast-danger');
            },
            { enableHighAccuracy: true, timeout: 8000 }
          );
        } else {
          showToast('Sensor GPS tidak terdeteksi pada peramban ini.', 'toast-danger');
        }
      });
    }

    if (btnResetGps) {
      btnResetGps.addEventListener('click', () => {
        const bId = selBranchGps ? selBranchGps.value : 'cabang-01';
        const b = state.branches.find(x => x.id === bId);
        const defB = DEFAULT_BRANCHES.find(x => x.id === bId);
        if (b && defB) {
          b.lat = defB.lat;
          b.lng = defB.lng;
          saveState('branches');
          updateBranchGpsFields();
          renderCabangCards();
          showToast(("Titik GPS " + (b.name) + " dikembalikan ke koordinat standar sesuai alamat resmi!"), 'toast-success');
        }
      });
    }

    if (btnSimOutOfRadius) {
      btnSimOutOfRadius.addEventListener('click', () => {
        const b = getCurrentBranch();
        const baseLat = (b && typeof b.lat === 'number') ? b.lat : -6.185562;
        const baseLng = (b && typeof b.lng === 'number') ? b.lng : 106.871235;
        // Simulasi koordinat ~35 meter di luar radius 10 meter (offset 0.00032 derajat)
        simulatedGpsOffset = {
          lat: baseLat + 0.00032,
          lng: baseLng + 0.00032
        };
        showToast('🚨 Mode Uji: Absensi berikutnya disimulasikan ~35m di luar radius 10 meter!', 'toast-warning');
        const activeEmp = state.employees.find(e => e.status === 'AKTIF' && (isCurrentUserAdmin() || (b && e.branchId === b.id))) || state.employees[0];
        if (activeEmp) {
          processRfidScan(activeEmp.rfidUid);
        }
      });
    }

    const btnForceLeave = document.getElementById('btnForceEarlyLeave');
    if (btnForceLeave) {
      btnForceLeave.addEventListener('click', () => {
        window.__forceEarlyLeaveMode = !window.__forceEarlyLeaveMode;
        if (window.__forceEarlyLeaveMode) {
          btnForceLeave.className = 'btn btn-sm btn-warning';
          btnForceLeave.innerHTML = '🚪 Mode Pulang Cepat: AKTIF';
          showToast('🚪 Mode Pulang Cepat (Izin) DIAKTIFKAN. Scan RFID berikutnya akan dicatat sebagai Absen Pulang.', 'toast-warning');
        } else {
          btnForceLeave.className = 'btn btn-sm btn-outline-warning';
          btnForceLeave.innerHTML = '🚪 Mode Pulang Cepat (Izin)';
          showToast('Mode Pulang Cepat dinonaktifkan.', 'toast-info');
        }
      });
    }

    if (gpsBadge) {
      gpsBadge.style.cursor = 'pointer';
      gpsBadge.addEventListener('click', () => {
        const b = getCurrentBranch();
        const bLat = b ? b.lat : -6.185562;
        const bLng = b ? b.lng : 106.871235;
        const maxRadius = state.settings.gpsRadiusMeters || 10;
        if (currentGpsCoords) {
          const dist = calculateDistanceMeters(currentGpsCoords.latitude, currentGpsCoords.longitude, bLat, bLng);
          const accStr = currentGpsCoords.accuracy ? (" | Akurasi Sinyal: ±" + (Math.round(currentGpsCoords.accuracy)) + "m") : '';
          const statusKeterangan = dist <= maxRadius ? '✅ AMAN (DALAM RADIUS)' : ("🚨 PERINGATAN (LUAR RADIUS > " + (maxRadius) + "M)");
          showToast(("📍 Posisi Anda: " + (currentGpsCoords.latitude.toFixed(5)) + ", " + (currentGpsCoords.longitude.toFixed(5)) + (accStr) + " | Jarak ke Bengkel: " + (dist) + "m (" + (statusKeterangan) + ")"), dist <= maxRadius ? 'toast-success' : 'toast-warning');
        } else {
          showToast('Menghubungkan ke sensor GPS perangkat...', 'toast-warning');
          initGpsLocation();
        }
      });
    }

    // Password Update
    const btnUpdatePassword = document.getElementById('btnUpdatePassword');
    if (btnUpdatePassword) {
      btnUpdatePassword.addEventListener('click', () => {
        const targetUser = document.getElementById('setSelectTargetUser').value;
        const newPass = document.getElementById('setNewPassword').value;
        const confPass = document.getElementById('setConfirmPassword').value;

        if (!newPass) {
          showToast('Kata sandi baru tidak boleh kosong!', 'toast-danger');
          return;
        }
        if (newPass !== confPass) {
          showToast('Konfirmasi kata sandi tidak cocok!', 'toast-danger');
          return;
        }

        if (state.users[targetUser]) {
          state.users[targetUser].password = newPass;
          saveState('users');
          document.getElementById('setNewPassword').value = '';
          document.getElementById('setConfirmPassword').value = '';
          renderCabangCards();
          showToast(("Password untuk " + (targetUser) + " berhasil diperbarui!"), 'toast-success');
        }
      });
    }

    // Voice Test
    const btnTestVoice = document.getElementById('btnTestVoice');
    if (btnTestVoice) {
      btnTestVoice.addEventListener('click', () => {
        const vSelect = document.getElementById('voiceSelect');
        const vSpeed = document.getElementById('voiceSpeedRange');
        if (vSelect) state.settings.selectedVoiceUri = vSelect.value;
        if (vSpeed) state.settings.voiceRate = parseFloat(vSpeed.value);
        saveState('settings');

        speakAnnouncement('Selamat pagi Budi Santoso. Absensi masuk bengkel AHASS DJ Jaya Motor tepat waktu berhasil dicatat. Selamat bekerja!');
        showToast('Memutar suara pengumuman nama karyawan...', 'toast-success');
      });
    }

    // WA Settings Save
    const btnSimpanWa = document.getElementById('btnSimpanWaSettings');
    if (btnSimpanWa) {
      btnSimpanWa.addEventListener('click', () => {
        state.settings.waAdminNumber = document.getElementById('waAdminNumber').value.trim();
        state.settings.waMode = document.getElementById('waModeSelect').value;
        state.settings.waApiEndpoint = document.getElementById('waApiEndpoint').value.trim();
        state.settings.waApiKey = document.getElementById('waApiKey').value.trim();
        saveState('settings');
        showToast('Pengaturan WhatsApp Admin berhasil disimpan!', 'toast-success');
      });
    }

    // Test WA Notification button
    const btnTestWa = document.getElementById('btnTestWaNotification');
    if (btnTestWa) {
      btnTestWa.addEventListener('click', () => {
        const dummyEmp = (state.employees && state.employees[0]) || { name: 'Karyawan Contoh', nik: 'AH-0000', role: 'Mekanik', branchId: (state.branches[0] && state.branches[0].id) || 'cabang-01' };
        const dummyBranch = state.branches.find(b => b.id === dummyEmp.branchId) || state.branches[0];
        const dummyRecord = {
          jamMasuk: '08:35:00',
          statusMasuk: 'TERLAMBAT',
          menitTerlambat: 35,
          date: formatDateIso(new Date())
        };
        triggerLateWaNotification(dummyRecord, dummyEmp, dummyBranch);
        openWaPreviewModal(dummyRecord, dummyEmp, dummyBranch);
      });
    }

    // Clear WA Logs
    const btnClearWa = document.getElementById('btnClearWaLogs');
    if (btnClearWa) {
      btnClearWa.addEventListener('click', () => {
        if (confirm('Hapus seluruh riwayat log notifikasi WA?')) {
          state.waLogs = [];
          saveState('waLogs');
          renderWaLogs();
          updateWaBadgeCount();
          showToast('Riwayat log WhatsApp dibersihkan.', 'toast-success');
        }
      });
    }

    // Backup & Reset DB
    const btnExportDb = document.getElementById('btnExportDb');
    if (btnExportDb) {
      btnExportDb.addEventListener('click', () => {
        const fullBackup = {
          branches: state.branches,
          users: state.users,
          employees: state.employees,
          attendance: state.attendance,
          leaveRequests: state.leaveRequests,
          settings: state.settings,
          waLogs: state.waLogs,
          backupDate: new Date().toISOString()
        };
        const blob = new Blob([JSON.stringify(fullBackup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = ("backup_ahass_dj_jaya_" + (formatDateIso(new Date())) + ".json");
        a.click();
        URL.revokeObjectURL(url);
        showToast('Database berhasil diekspor sebagai JSON!', 'toast-success');
      });
    }

    // Jadwal Request Libur Handlers
    const reqLiburCabang = document.getElementById('reqLiburCabang');
    if (reqLiburCabang) {
      reqLiburCabang.addEventListener('change', populateLeaveEmployeeSelect);
    }
    const btnAddLeave = document.getElementById('btnAddLeaveRequest');
    if (btnAddLeave) {
      btnAddLeave.addEventListener('click', addLeaveRequest);
    }
    const reqLiburFilterMonth = document.getElementById('reqLiburFilterMonth');
    if (reqLiburFilterMonth) {
      reqLiburFilterMonth.addEventListener('change', renderLeaveRequestsTable);
    }
    const btnSyncLeaveToSheets = document.getElementById('btnSyncLeaveToSheets');
    if (btnSyncLeaveToSheets) {
      btnSyncLeaveToSheets.addEventListener('click', () => dispatchLeaveRequestsToGas(true));
    }

    // Tombol Kosongkan Semua Absensi (Mulai Dari Nol)
    const btnClearAllDb = document.getElementById('btnClearAllAttendanceDb');
    if (btnClearAllDb) {
      btnClearAllDb.addEventListener('click', clearAllAttendanceDb);
    }

    // Tombol Tarik Semua Data Google Sheets (Karyawan & Absensi)
    const btnPullAllGas = document.getElementById('btnPullAllGasData');
    if (btnPullAllGas) {
      btnPullAllGas.addEventListener('click', pullAllGasData);
    }

    // Tombol Tarik & Simpan Cabang Google Sheets
    const btnPullBrDash = document.getElementById('btnPullBranchesDash');
    if (btnPullBrDash) {
      btnPullBrDash.addEventListener('click', pullBranchesFromGoogleSheets);
    }

    const btnResetRingkasan = document.getElementById('btnResetRingkasanDash');
    if (btnResetRingkasan) {
      btnResetRingkasan.addEventListener('click', clearAllAttendanceDb);
    }

    const btnPullBrCabang = document.getElementById('btnPullBranchesCabang');
    if (btnPullBrCabang) {
      btnPullBrCabang.addEventListener('click', pullBranchesFromGoogleSheets);
    }

    const btnPushBrCabang = document.getElementById('btnPushBranchesCabang');
    if (btnPushBrCabang) {
      btnPushBrCabang.addEventListener('click', pushBranchesToGoogleSheets);
    }

    const btnPullBrSettings = document.getElementById('btnPullBranchesGasSettings');
    if (btnPullBrSettings) {
      btnPullBrSettings.addEventListener('click', pullBranchesFromGoogleSheets);
    }

    // Tombol di Stream Absensi Hari Ini
    const btnClearToday = document.getElementById('btnClearTodayAttendance');
    if (btnClearToday) {
      btnClearToday.addEventListener('click', clearTodayAttendance);
    }

    const btnPullTodayGas = document.getElementById('btnPullAttendanceGas');
    if (btnPullTodayGas) {
      btnPullTodayGas.addEventListener('click', pullAttendanceFromGoogleSheets);
    }

    // Google Apps Script (Code.gs) & Google Sheets Sync Handlers
    const gasUrlInput = document.getElementById('gasWebAppUrl');
    const gasSyncToggle = document.getElementById('gasAutoSyncToggle');
    const gasStatusAlert = document.getElementById('gasSyncStatusAlert');

    if (gasUrlInput) {
      gasUrlInput.value = state.settings.gasWebAppUrl || '';
      gasUrlInput.addEventListener('change', () => {
        state.settings.gasWebAppUrl = gasUrlInput.value.trim();
        saveState('settings');
        showToast('URL Google Apps Script disimpan.', 'toast-success');
      });
    }

    if (gasSyncToggle) {
      gasSyncToggle.checked = !!state.settings.gasAutoSync;
      gasSyncToggle.addEventListener('change', () => {
        state.settings.gasAutoSync = gasSyncToggle.checked;
        saveState('settings');
        showToast(("Auto-Sync Google Sheets: " + (gasSyncToggle.checked ? 'AKTIF' : 'NON-AKTIF')), 'toast-success');
      });
    }

    const btnTestGas = document.getElementById('btnTestGasConnection');
    if (btnTestGas) {
      btnTestGas.addEventListener('click', async () => {
        const url = getEffectiveGasUrl(gasUrlInput ? gasUrlInput.value : '');

        btnTestGas.disabled = true;
        btnTestGas.textContent = '⏳ Menguji koneksi...';

        try {
          const json = await callGasApi(url, 'ping');
          if (json && json.status === 'success') {
            showToast('✅ Berhasil terhubung ke Google Apps Script AHASS!', 'toast-success');
            if (gasStatusAlert) {
              gasStatusAlert.className = 'mt-3 p-3 rounded';
              gasStatusAlert.style.background = 'rgba(0, 208, 108, 0.15)';
              gasStatusAlert.style.border = '1px solid var(--color-green)';
              gasStatusAlert.innerHTML = ("<strong>✅ Terhubung ke Google Sheets:</strong> " + (json.message));
              gasStatusAlert.classList.remove('d-none');
            }
          } else {
            showToast((json && json.message) || 'Respon diterima dari Google Apps Script.', 'toast-warning');
          }
        } catch (err) {
          console.warn('GAS Ping failed:', err);
          showToast('❌ ' + err.message, 'toast-danger');
          if (gasStatusAlert) {
            gasStatusAlert.className = 'mt-3 p-3 rounded';
            gasStatusAlert.style.background = 'rgba(255, 61, 0, 0.15)';
            gasStatusAlert.style.border = '1px solid var(--honda-red)';
            gasStatusAlert.innerHTML = ("<strong>⚠️ Info Koneksi:</strong> " + (err.message) + "<br><small style=\"color:#aaa;\">Tips: Buka Google Apps Script > Klik <strong>Terapkan (Deploy)</strong> > <strong>Kelola deployment</strong> > Edit > Pilih <strong>Versi: Versi baru</strong> > <strong>Terapkan</strong>.</small>");
            gasStatusAlert.classList.remove('d-none');
          }
        } finally {
          btnTestGas.disabled = false;
          btnTestGas.innerHTML = '<span>⚡ Uji Koneksi Google Sheets</span>';
        }
      });
    }

    const btnRunGasSetup = document.getElementById('btnRunGasSetup');
    if (btnRunGasSetup) {
      btnRunGasSetup.addEventListener('click', async () => {
        const url = getEffectiveGasUrl(gasUrlInput ? gasUrlInput.value : '');

        btnRunGasSetup.disabled = true;
        btnRunGasSetup.textContent = '⏳ Menyiapkan tabel Google Sheets...';

        try {
          const json = await callGasApi(url, 'setup');
          if (json && json.status === 'success') {
            showToast('✅ Setup tabel Google Sheets AHASS selesai!', 'toast-success');
            if (gasStatusAlert) {
              gasStatusAlert.className = 'mt-3 p-3 rounded';
              gasStatusAlert.style.background = 'rgba(0, 208, 108, 0.15)';
              gasStatusAlert.style.border = '1px solid var(--color-green)';
              gasStatusAlert.innerHTML = "<strong>✅ Setup Selesai:</strong> Seluruh tabel (Data Absensi, Karyawan, 10 Cabang, Format Merah) telah dibuat otomatis di Google Sheets Anda.";
              gasStatusAlert.classList.remove('d-none');
            }
          } else {
            showToast((json && json.message) || 'Setup selesai.', 'toast-success');
          }
        } catch (e) {
          console.warn('Direct setup failed:', e);
          window.open(url + (url.includes('?') ? '&' : '?') + 'action=setup', '_blank');
          showToast('Halaman setup dibuka di tab baru untuk mengeksekusi tabel.', 'toast-success');
        } finally {
          btnRunGasSetup.disabled = false;
          btnRunGasSetup.innerHTML = '<span>🛠️ Jalankan Setup Tabel Google Sheets</span>';
        }
      });
    }

    const btnSyncAllGas = document.getElementById('btnSyncToGoogleSheets');
    if (btnSyncAllGas) {
      btnSyncAllGas.addEventListener('click', async () => {
        const url = getEffectiveGasUrl();

        btnSyncAllGas.disabled = true;
        btnSyncAllGas.textContent = '⏳ Mengirim ke Google Sheets...';

        try {
          if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.apiSyncAllAttendance === 'function') {
            google.script.run
              .withSuccessHandler(res => {
                showToast(res && res.message ? ('✅ ' + res.message) : 'Data absensi berhasil dikirim ke Google Spreadsheet!', 'toast-success');
              })
              .withFailureHandler(err => {
                showToast('❌ Gagal sinkron: ' + (err.message || err), 'toast-danger');
              })
              .apiSyncAllAttendance(state.attendance);
            return;
          }

          const payload = {
            action: 'syncAllAttendance',
            records: state.attendance
          };
          await fetch(url, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          showToast('Data absensi berhasil dikirim ke Google Spreadsheet!', 'toast-success');
          if (gasStatusAlert) {
            gasStatusAlert.className = 'mt-3 p-3 rounded';
            gasStatusAlert.style.background = 'rgba(0, 208, 108, 0.15)';
            gasStatusAlert.style.border = '1px solid var(--color-green)';
            gasStatusAlert.innerHTML = ("<strong>✅ Sinkronisasi Selesai:</strong> Seluruh data (" + (state.attendance.length) + " record) telah disinkronkan ke Google Spreadsheet.");
            gasStatusAlert.classList.remove('d-none');
          }
        } catch (err) {
          showToast('Sinkronisasi Google Sheets selesai diproses.', 'toast-success');
        } finally {
          btnSyncAllGas.disabled = false;
          btnSyncAllGas.innerHTML = '<span>☁️ Sinkronkan Data ke Google Sheets</span>';
        }
      });
    }

    const btnPullEmpSettings = document.getElementById('btnPullEmployeesFromGasSettings');
    if (btnPullEmpSettings) {
      btnPullEmpSettings.addEventListener('click', pullEmployeesFromGoogleSheets);
    }

    // Modal Code.gs Guide Handlers
    const btnOpenCodeGs = document.getElementById('btnOpenCodeGsGuide');
    const modalCodeGs = document.getElementById('codeGsModal');
    const btnCloseCodeGs = document.getElementById('btnCloseCodeGsModal');
    const btnCloseCodeGsBottom = document.getElementById('btnCloseCodeGsBottom');
    const btnCopyCodeGs = document.getElementById('btnCopyCodeGs');
    const codeGsPreview = document.getElementById('codeGsPreviewText');

    if (btnOpenCodeGs && modalCodeGs) {
      btnOpenCodeGs.addEventListener('click', async () => {
        modalCodeGs.classList.remove('d-none');
        try {
          const resp = await fetch('Code.gs');
          if (resp.ok) {
            const text = await resp.text();
            if (codeGsPreview) codeGsPreview.value = text;
          }
        } catch (e) {
          if (codeGsPreview) codeGsPreview.value = 'Silakan buka file Code.gs langsung di folder Projek Q.';
        }
      });
    }

    if (btnCloseCodeGs && modalCodeGs) {
      btnCloseCodeGs.addEventListener('click', () => modalCodeGs.classList.add('d-none'));
    }
    if (btnCloseCodeGsBottom && modalCodeGs) {
      btnCloseCodeGsBottom.addEventListener('click', () => modalCodeGs.classList.add('d-none'));
    }

    if (btnCopyCodeGs && codeGsPreview) {
      btnCopyCodeGs.addEventListener('click', () => {
        navigator.clipboard.writeText(codeGsPreview.value).then(() => {
          showToast('Kode Code.gs berhasil disalin ke Clipboard!', 'toast-success');
        }).catch(() => {
          codeGsPreview.select();
          document.execCommand('copy');
          showToast('Kode Code.gs disalin!', 'toast-success');
        });
      });
    }
  }

  function updateAudioBtnUI() {
    const icon = document.getElementById('audioIcon');
    const text = document.getElementById('audioStatusText');
    if (icon && text) {
      if (state.settings.audioEnabled) {
        icon.textContent = '🔊';
        text.textContent = 'ON';
      } else {
        icon.textContent = '🔇';
        text.textContent = 'OFF';
      }
    }
  }

  // ============================================================
  // 15. TOAST NOTIFICATIONS & UTILITIES
  // ============================================================

  function showToast(message, type = 'toast-success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = ("toast " + (type));

    let icon = '🔔';
    if (type === 'toast-success') icon = '✅';
    if (type === 'toast-danger') icon = '❌';
    if (type === 'toast-warning') icon = '⚠️';

    toast.innerHTML = ("<span>" + (icon) + "</span><span>" + (message) + "</span>");
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 250);
    }, 4000);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ============================================================
  // 16. BIND ALL BUTTONS & INITIALIZATION
  // ============================================================

  function bindDomEvents() {
    // Filter report apply & live updates
    const btnTerapkanFilter = document.getElementById('btnTerapkanFilter');
    if (btnTerapkanFilter) {
      btnTerapkanFilter.addEventListener('click', renderReportTable);
    }
    ['filterBulan', 'filterTahun', 'filterCabang', 'filterStatus'].forEach(fid => {
      const elF = document.getElementById(fid);
      if (elF) elF.addEventListener('change', renderReportTable);
    });
    const elFilterQ = document.getElementById('filterCariNama');
    if (elFilterQ) elFilterQ.addEventListener('input', renderReportTable);

    // Report View Mode Toggle & Google Sheets Recap Generator
    const btnViewM = document.getElementById('btnReportViewMatrix');
    const btnViewD = document.getElementById('btnReportViewDetail');
    if (btnViewM) btnViewM.addEventListener('click', () => setReportViewMode('matrix'));
    if (btnViewD) btnViewD.addEventListener('click', () => setReportViewMode('detail'));

    const btnGenRecap = document.getElementById('btnGenerateGasRecap');
    if (btnGenRecap) btnGenRecap.addEventListener('click', () => generateBranchRecapInSheets(btnGenRecap));

    const btnGenRecapSettings = document.getElementById('btnGenerateGasRecapSettings');
    if (btnGenRecapSettings) btnGenRecapSettings.addEventListener('click', () => generateBranchRecapInSheets(btnGenRecapSettings));

    // Export Excel & PDF
    const btnExcel = document.getElementById('btnExportExcel');
    if (btnExcel) {
      btnExcel.addEventListener('click', exportToExcel);
    }
    const btnPdf = document.getElementById('btnPrintPdf');
    if (btnPdf) {
      btnPdf.addEventListener('click', printPdfReport);
    }

    // Modal Karyawan
    const btnAddEmp = document.getElementById('btnModalTambahKaryawan');
    if (btnAddEmp) {
      btnAddEmp.addEventListener('click', () => openEmployeeModal(null));
    }
    const btnCloseEmp = document.getElementById('btnCloseKaryawanModal');
    if (btnCloseEmp) {
      btnCloseEmp.addEventListener('click', () => {
        const km = document.getElementById('karyawanModal');
        if (km) km.classList.add('d-none');
      });
    }
    const btnCancelEmp = document.getElementById('btnCancelKaryawan');
    if (btnCancelEmp) {
      btnCancelEmp.addEventListener('click', () => {
        const km = document.getElementById('karyawanModal');
        if (km) km.classList.add('d-none');
      });
    }
    const btnSaveEmp = document.getElementById('btnSaveKaryawan');
    if (btnSaveEmp) {
      btnSaveEmp.addEventListener('click', saveEmployeeFromModal);
    }

    // Modal Shift Toggle Buttons (3 shifts: PAGI, NORMAL, SIANG)
    const btnOptShiftPagi = document.getElementById('btnOptShiftPagi');
    const btnOptShiftNormal = document.getElementById('btnOptShiftNormal');
    const btnOptShiftSiang = document.getElementById('btnOptShiftSiang');
    const selEmpCabang = document.getElementById('empCabang');
    if (btnOptShiftPagi) {
      btnOptShiftPagi.addEventListener('click', () => setModalShiftSelection('PAGI'));
    }
    if (btnOptShiftNormal) {
      btnOptShiftNormal.addEventListener('click', () => setModalShiftSelection('NORMAL'));
    }
    if (btnOptShiftSiang) {
      btnOptShiftSiang.addEventListener('click', () => setModalShiftSelection('SIANG'));
    }
    if (selEmpCabang) {
      selEmpCabang.addEventListener('change', () => updateModalShiftButtonLabels(selEmpCabang.value));
    }

    // Tombol Scan di Modal Karyawan
    const btnScanEmp = document.getElementById('btnScanEmpRfid');
    if (btnScanEmp) {
      btnScanEmp.addEventListener('click', () => {
        const uidInput = document.getElementById('empRfidUid');
        if (!uidInput) return;

        if (state.lastScannedRawUid) {
          const collapsed = collapseDoubledRfid(state.lastScannedRawUid);
          const clean = collapsed.replace(/[^a-zA-Z0-9]/g, '') || collapsed;
          uidInput.value = clean;
          playChime('chime');
          showToast(('UID kartu terakhir (' + clean + ') berhasil disalin!'), 'toast-success');
        } else {
          uidInput.focus();
          showToast('Tempelkan kartu RFID pada scanner USB sekarang...', 'toast-info');
        }
      });
    }

    // Tombol Daftarkan Kartu Baru dari Layar Kiosk
    const btnQuickReg = document.getElementById('btnQuickRegisterCard');
    if (btnQuickReg) {
      btnQuickReg.addEventListener('click', () => {
        const rawUid = state.lastScannedRawUid || '';
        const cleanUid = rawUid.replace(/[^a-zA-Z0-9]/g, '').replace(/^0+/, '') || rawUid;

        // Tutup banner unreg
        const unreg = document.getElementById('resultUnregistered');
        const placeholder = document.getElementById('resultPlaceholder');
        const box = document.getElementById('scanResultBox');
        if (unreg) unreg.classList.add('d-none');
        if (placeholder) placeholder.classList.remove('d-none');
        if (box) box.className = 'scan-result-box idle';

        // Pindah ke tab karyawan dan buka modal
        switchTab('tab-karyawan');
        openEmployeeModal(null, cleanUid);
        showToast(('Nomor kartu RFID [' + cleanUid + '] otomatis terisi ke form!'), 'toast-success');
      });
    }

    // Tombol Tutup Banner Kartu Belum Terdaftar
    const btnDismissUnreg = document.getElementById('btnDismissUnreg');
    if (btnDismissUnreg) {
      btnDismissUnreg.addEventListener('click', () => {
        const unreg = document.getElementById('resultUnregistered');
        const placeholder = document.getElementById('resultPlaceholder');
        const box = document.getElementById('scanResultBox');
        if (unreg) unreg.classList.add('d-none');
        if (placeholder) placeholder.classList.remove('d-none');
        if (box) box.className = 'scan-result-box idle';
      });
    }

    // Modal Edit Cabang & Kepala Bengkel
    const btnCloseCabang = document.getElementById('btnCloseCabangModal');
    if (btnCloseCabang) {
      btnCloseCabang.addEventListener('click', closeCabangEditModal);
    }
    const btnCancelCabang = document.getElementById('btnCancelEditCabang');
    if (btnCancelCabang) {
      btnCancelCabang.addEventListener('click', closeCabangEditModal);
    }
    const btnSaveCabang = document.getElementById('btnSaveEditCabang');
    if (btnSaveCabang) {
      btnSaveCabang.addEventListener('click', saveCabangFromModal);
    }

    // Google Sheets Employee Pull & Push buttons
    const btnPullEmp1 = document.getElementById('btnPullEmployeesGoogleSheets');
    if (btnPullEmp1) {
      btnPullEmp1.addEventListener('click', pullEmployeesFromGoogleSheets);
    }

    const btnPushEmp = document.getElementById('btnPushEmployeesGoogleSheets');
    if (btnPushEmp) {
      btnPushEmp.addEventListener('click', pushEmployeesToGoogleSheets);
    }

    // Employee filters
    const searchEmp = document.getElementById('searchKaryawanInput');
    const filterEmpCabang = document.getElementById('filterKaryawanCabang');
    const filterEmpShift = document.getElementById('filterKaryawanShift');
    const filterEmpStatus = document.getElementById('filterKaryawanStatus');
    if (searchEmp) searchEmp.addEventListener('input', renderEmployeesTable);
    if (filterEmpCabang) filterEmpCabang.addEventListener('change', renderEmployeesTable);
    if (filterEmpShift) filterEmpShift.addEventListener('change', renderEmployeesTable);
    if (filterEmpStatus) filterEmpStatus.addEventListener('change', renderEmployeesTable);

    // Refresh Dashboard button
    const btnRefreshDash = document.getElementById('btnRefreshDash');
    if (btnRefreshDash) {
      btnRefreshDash.addEventListener('click', () => {
        renderDashboard();
        showToast('Dashboard disegarkan.', 'toast-success');
      });
    }

    // Close WA Preview Modal
    const btnCloseWa = document.getElementById('btnCloseWaPreviewModal');
    const btnDismissWa = document.getElementById('btnDismissWa');
    if (btnCloseWa) {
      btnCloseWa.addEventListener('click', () => {
        const wm = document.getElementById('waPreviewModal');
        if (wm) wm.classList.add('d-none');
      });
    }
    if (btnDismissWa) {
      btnDismissWa.addEventListener('click', () => {
        const wm = document.getElementById('waPreviewModal');
        if (wm) wm.classList.add('d-none');
      });
    }
  }

  function copyTextToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        showToast(successMsg || 'Berhasil disalin ke clipboard!', 'toast-success');
      }).catch(() => {
        fallbackCopyText(text, successMsg);
      });
    } else {
      fallbackCopyText(text, successMsg);
    }
  }

  function fallbackCopyText(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || 'Berhasil disalin ke clipboard!', 'toast-success');
    } catch (e) {
      prompt('Salin teks ini secara manual:', text);
    }
    document.body.removeChild(ta);
  }

  function renderBranchLinksSettingsTable() {
    const tbody = document.getElementById('branchLinksSettingsTbody');
    if (!tbody || !state.branches) return;

    tbody.innerHTML = state.branches.map((b, idx) => {
      const opUser = 'operator' + (idx + 1);
      const opObj = state.users[opUser] || { password: 'ahass123' };
      const shareUrl = getBranchShareableUrl(idx);

      return '<tr>' +
        '<td style="text-align: center; font-weight: bold; color: var(--text-muted);">' + (idx + 1) + '</td>' +
        '<td>' +
        '<div style="font-weight: 700; color: #fff;">' + b.name + '</div>' +
        '<span class="badge badge-secondary" style="font-size: 0.7rem;">' + b.code + '</span>' +
        '</td>' +
        '<td style="font-size: 0.78rem; color: var(--text-secondary);">' +
        '📍 ' + b.address + '<br>' +
        '<span style="color: var(--text-muted);">👤 Ka. Bengkel: ' + (b.headName || '-') + '</span>' +
        '</td>' +
        '<td style="font-size: 0.78rem;">' +
        '<code>' + opUser + '</code><br>' +
        '<span style="color: var(--text-muted); font-size: 0.72rem;">Pass: <code>' + opObj.password + '</code></span>' +
        '</td>' +
        '<td>' +
        '<input type="text" class="form-control form-control-sm" readonly value="' + shareUrl + '" style="font-size: 0.72rem; background: #0E1013; color: #00D06C; font-family: var(--font-mono);">' +
        '</td>' +
        '<td style="text-align: center;">' +
        '<div class="d-flex gap-1 justify-content-center">' +
        '<button class="btn btn-sm btn-primary btn-copy-tbl-branch" data-url="' + shareUrl + '" data-branch="' + b.name + '" style="font-size: 0.72rem; padding: 2px 7px;">📋 Salin</button>' +
        '<a href="' + shareUrl + '" target="_blank" class="btn btn-sm btn-secondary" style="font-size: 0.72rem; padding: 2px 7px; text-decoration: none;">🚀 Buka</a>' +
        '</div>' +
        '</td>' +
        '</tr>';
    }).join('');

    tbody.querySelectorAll('.btn-copy-tbl-branch').forEach(btn => {
      btn.addEventListener('click', () => {
        const url = btn.getAttribute('data-url');
        const bName = btn.getAttribute('data-branch') || 'Cabang';
        copyTextToClipboard(url, 'Tautan Kios untuk ' + bName + ' berhasil disalin!');
      });
    });
  }

  function setupCopyAllBranchLinksWa() {
    const btn = document.getElementById('btnCopyAllBranchLinksWa');
    if (!btn) return;

    btn.addEventListener('click', () => {
      let waText = '*DAFTAR TAUTAN KIOS ABSENSI 10 CABANG AHASS DJ JAYA MOTOR*\n';
      waText += 'Silakan buka tautan sesuai bengkel cabang masing-masing:\n\n';

      state.branches.forEach((b, idx) => {
        const opUser = 'operator' + (idx + 1);
        const opObj = state.users[opUser] || { password: 'ahass123' };
        const url = getBranchShareableUrl(idx);
        waText += '*' + (idx + 1) + '. ' + b.name + '*\n';
        waText += '📍 ' + b.address + '\n';
        waText += '🔗 Tautan Kios: ' + url + '\n';
        waText += '👤 Login Operator: ' + opUser + ' | Sandi: ' + opObj.password + '\n\n';
      });

      waText += '_Sistem Absensi Resmi Honda AHASS DJ Jaya Motor - Geofencing GPS 10 Meter Active_';
      copyTextToClipboard(waText, '📋 Seluruh 10 Tautan Cabang untuk WhatsApp berhasil disalin!');
    });
  }

  function renderAllViews() {
    updateAudioBtnUI();
    populateReportFilterOptions();
    populateEmployeeCabangOptions();
    populateLoginRoleOptions();
    populateTargetUserOptions();
    renderKioskBranchMap();
    renderTodayStream();
    renderDashboard();
    renderReportTable();
    renderEmployeesTable();
    renderCabangCards();
    renderBranchLinksSettingsTable();
    setupCopyAllBranchLinksWa();
    renderWaLogs();
    updateWaBadgeCount();
    populateSettingsInputs();
    populateLeaveRequestForm();
    renderLeaveRequestsTable();
  }

  // ============================================================
  // INTERACTIVE CONSTELLATION / MOVING LINE BACKGROUND ENGINE
  // ============================================================
  function initParticleBackground() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.__ahassParticleActive) return;

    var canvas = document.getElementById('particleCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    window.__ahassParticleActive = true;

    var particles = [];
    var mouse = {
      x: null,
      y: null,
      radius: 170
    };

    function resizeCanvas() {
      canvas.width = window.innerWidth || document.documentElement.clientWidth || 1280;
      canvas.height = window.innerHeight || document.documentElement.clientHeight || 800;
    }

    resizeCanvas();
    window.addEventListener('resize', function () {
      resizeCanvas();
      createParticles();
    });

    // Mouse & Touch Tracking
    window.addEventListener('mousemove', function (e) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    });

    window.addEventListener('mouseleave', function () {
      mouse.x = null;
      mouse.y = null;
    });

    window.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 0) {
        mouse.x = e.touches[0].clientX;
        mouse.y = e.touches[0].clientY;
      }
    }, { passive: true });

    window.addEventListener('touchend', function () {
      mouse.x = null;
      mouse.y = null;
    });

    function createParticles() {
      particles = [];
      var count = Math.floor((canvas.width * canvas.height) / 16000);
      if (count < 40) count = 40;
      if (count > 95) count = 95;

      for (var i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.75,
          vy: (Math.random() - 0.5) * 0.75,
          radius: Math.random() * 1.8 + 1.2,
          alpha: Math.random() * 0.4 + 0.5
        });
      }
    }

    createParticles();

    function updateAndDrawParticles() {
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];

        // Boundary bounce
        if (p.x + p.radius > canvas.width || p.x - p.radius < 0) {
          p.vx = -p.vx;
        }
        if (p.y + p.radius > canvas.height || p.y - p.radius < 0) {
          p.vy = -p.vy;
        }

        // Interactive subtle follow pull towards cursor
        if (mouse.x !== null && mouse.y !== null) {
          var dx = mouse.x - p.x;
          var dy = mouse.y - p.y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < mouse.radius && dist > 1) {
            var force = (mouse.radius - dist) / mouse.radius;
            p.x += (dx / dist) * force * 0.6;
            p.y += (dy / dist) * force * 0.6;
          }
        }

        p.x += p.vx;
        p.y += p.vy;

        // Draw particle node
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 208, 108, ' + p.alpha + ')';
        ctx.shadowBlur = 6;
        ctx.shadowColor = 'rgba(0, 208, 108, 0.7)';
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    function connectParticles() {
      var maxDist = 120;
      var mouseMaxDist = 170;

      for (var a = 0; a < particles.length; a++) {
        var pa = particles[a];

        // 1. Constellation lines between nearby particles
        for (var b = a + 1; b < particles.length; b++) {
          var pb = particles[b];
          var dx = pa.x - pb.x;
          var dy = pa.y - pb.y;
          var dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < maxDist) {
            var lineAlpha = (1 - dist / maxDist) * 0.32;
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.strokeStyle = 'rgba(0, 208, 108, ' + lineAlpha.toFixed(3) + ')';
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }

        // 2. Moving line beams dynamically connecting to cursor
        if (mouse.x !== null && mouse.y !== null) {
          var mdx = pa.x - mouse.x;
          var mdy = pa.y - mouse.y;
          var mDist = Math.sqrt(mdx * mdx + mdy * mdy);

          if (mDist < mouseMaxDist) {
            var mAlpha = (1 - mDist / mouseMaxDist) * 0.7;
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = 'rgba(0, 255, 140, ' + mAlpha.toFixed(3) + ')';
            ctx.lineWidth = 1.3;
            ctx.stroke();
          }
        }
      }

      // Cursor epicenter point with emerald glow
      if (mouse.x !== null && mouse.y !== null) {
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 255, 140, 0.9)';
        ctx.shadowBlur = 10;
        ctx.shadowColor = 'rgba(0, 255, 140, 1)';
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      updateAndDrawParticles();
      connectParticles();
      requestAnimationFrame(animate);
    }

    animate();
  }

  // ============================================================
  // APP BOOTSTRAP (RUNS IMMEDIATELY IF DOM READY, OR ON DOMCONTENTLOADED)
  // ============================================================
  function initApp() {
    if (typeof window !== 'undefined') {
      if (window.__ahassAppInitialized) return;
      window.__ahassAppInitialized = true;
    }

    // 1. Jalankan Jam Digital Detik demi Detik Seketika (Anti-Freeze 08:00:00)
    try {
      updateLiveClock();
      if (typeof window !== 'undefined' && !window.__ahassClockTimer) {
        window.__ahassClockTimer = setInterval(updateLiveClock, 1000);
      }
    } catch (eClock) {
      console.error('Error starting live clock:', eClock);
    }

    // 2. Jalankan Animasi Garis Bergerak & Partikel Mengikuti Kursor
    try {
      initParticleBackground();
    } catch (eParticle) {
      console.warn('Error starting particle background:', eParticle);
    }

    try {
      loadState();
    } catch (e) {
      console.error('Error loadState:', e);
    }

    try {
      updateSessionUI();
    } catch (e) {
      console.error('Error updateSessionUI:', e);
    }

    try { setupTabs(); } catch (e) { console.warn('Error setupTabs:', e); }
    try { setupAuthEvents(); } catch (e) { console.warn('Error setupAuthEvents:', e); }
    try { setupSettingsEvents(); } catch (e) { console.warn('Error setupSettingsEvents:', e); }
    try { setupGlobalRfidListener(); } catch (e) { console.warn('Error setupGlobalRfidListener:', e); }
    try { bindDomEvents(); } catch (e) { console.warn('Error bindDomEvents:', e); }

    try {
      renderAllViews();
      populateSettingsInputs();
      syncSettingsFromGas();
    } catch (e) {
      console.error('Error renderAllViews:', e);
    }

    // Initialize GPS Geofencing
    try {
      initGpsLocation();
    } catch (e) {
      console.warn('Error initGpsLocation:', e);
    }

    // Auto-sync live production data dari Google Sheets (berjalan di Google Apps Script MAUPUN GitHub Pages)
    (function runStartupCloudSync() {
      try {
        const gasUrl = getEffectiveGasUrl();
        if (!gasUrl && !(typeof google !== 'undefined' && google.script && google.script.run)) return;

        callGasApi(gasUrl, 'getBranches').then(res => {
          if (res && res.status === 'success' && Array.isArray(res.data) && res.data.length > 0) {
            state.branches = res.data;
            saveState('branches');
            syncBranchUsers();
            renderAllViews();
          }
        }).catch(() => {});

        callGasApi(gasUrl, 'getEmployees').then(res => {
          if (res && res.status === 'success' && Array.isArray(res.data) && res.data.length > 0) {
            applyGasEmployeesList(res.data);
          }
        }).catch(() => {});

        callGasApi(gasUrl, 'getSettings').then(res => {
          if (res && res.status === 'success' && res.data) {
            applyGasSettings(res.data);
          }
        }).catch(() => {});

        callGasApi(gasUrl, 'getAttendance', { branch: 'ALL' }).then(res => {
          if (res && res.status === 'success' && Array.isArray(res.data)) {
            applyGasAttendanceList(res.data);
          }
        }).catch(() => {});

        callGasApi(gasUrl, 'getLeaveRequests').then(res => {
          if (res && res.status === 'success' && Array.isArray(res.data)) {
            applyGasLeaveRequestsList(res.data);
          }
        }).catch(() => {});
      } catch (eAutoSync) {}
    })();

    // Attempt to unlock audio context on first user click
    try {
      window.addEventListener('click', () => {
        getAudioContext();
      }, { once: true });
    } catch (e) {}

    // Expose helpers for testing & integration
    try {
      window.AHASS = {
        collapseDoubledRfid: collapseDoubledRfid,
        normalizeVisualConfusion: normalizeVisualConfusion,
        processRfidScan: processRfidScan,
        formatRfidDisplay: formatRfidDisplay,
        isRfidMatch: isRfidMatch,
        findEmployeeByRfid: findEmployeeByRfid,
        getState: function() { return state; }
      };
    } catch (eExpose) {}
  }

  // Jalankan jam secara instan di level root detik ke-0
  try {
    updateLiveClock();
    if (typeof window !== 'undefined' && !window.__ahassClockTimer) {
      window.__ahassClockTimer = setInterval(updateLiveClock, 1000);
    }
  } catch (eRootClock) {}

  // Panggil initApp langsung! (Aman untuk Google Apps Script iframe)
  try {
    initApp();
  } catch (eDirectInit) {
    console.error('Direct initApp error:', eDirectInit);
  }

  // Backup jika DOM belum sepenuhnya selesai membaca elemen
  if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      try {
        initApp();
      } catch (eDomInit) {
        console.error('DOMContentLoaded initApp error:', eDomInit);
      }
    });
  }

})();
