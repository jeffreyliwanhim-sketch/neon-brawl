/* =========================================================
   主程式：輸入、畫面流程、HUD、遊戲迴圈
   ========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  /* ---------------- 輸入 ---------------- */
  const KEYMAP = [
    { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], LP: ['KeyJ'], LK: ['KeyK'], SP: ['KeyL'], SUPER: ['KeyI'], SHIELD: ['KeyU'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], LP: ['Digit1', 'Numpad1'], LK: ['Digit2', 'Numpad2'], SP: ['Digit3', 'Numpad3'], SUPER: ['Digit4', 'Numpad4'], SHIELD: ['Digit5', 'Numpad5'] },
  ];
  const keys = {};
  const touchState = [{}, {}];
  const touchLatch = [{}, {}];
  const netPulse = {};   // 連線用：兩次傳送之間「按下過」的鍵，避免快速點按在傳送間隔裡漏掉

  const Input = {
    get(p) {
      const o = { left: false, right: false, up: false, down: false, LP: false, LK: false, SP: false, SUPER: false, SHIELD: false };
      if (App.paused) return o;   // 暫停選單開著時（連線對戰不會真的停）不接受操作
      const map = KEYMAP[p];
      for (const k in map) {
        if (map[k].some((code) => keys[code])) o[k] = true;
        if (touchState[p][k] || touchLatch[p][k] > 0) o[k] = true;
      }
      return o;
    },
    /* 連線客端專用：目前狀態 + 上次傳送後按下過的鍵 */
    getNet() {
      const o = Input.get(0);
      for (const k in netPulse) { if (netPulse[k]) o[k] = true; netPulse[k] = false; }
      return o;
    },
    tick() {
      for (const p of [0, 1]) for (const k in touchLatch[p]) if (touchLatch[p][k] > 0) touchLatch[p][k]--;
    },
    clear() {
      for (const k in keys) keys[k] = false;
      touchState.forEach((t) => { for (const k in t) t[k] = false; });
      touchLatch.forEach((t) => { for (const k in t) t[k] = 0; });
      document.querySelectorAll('.abtn.active,.stick.active').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.stick-knob').forEach((k) => { k.style.transform = 'translate(0px, 0px)'; });
    },
  };
  NB.Input = Input;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys[e.code]) {
      if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
      if (e.code === 'KeyM') toggleSound();
      for (const k in KEYMAP[0]) if (KEYMAP[0][k].includes(e.code)) netPulse[k] = true;
    }
    keys[e.code] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { Input.clear(); });

  /* ---------------- 音效 ---------------- */
  let soundOn = true;
  function unlockAudio() {
    NB.Audio.resume();
  }
  function toggleSound() {
    soundOn = !soundOn;
    NB.Audio.setMuted(!soundOn);
    $('soundBtn').textContent = `音效：${soundOn ? '開' : '關'}`;
    $('muteBtn').textContent = soundOn ? '♪' : '✕';
  }
  $('soundBtn').addEventListener('click', () => { unlockAudio(); toggleSound(); });
  $('muteBtn').addEventListener('click', () => { toggleSound(); });

  /* ---------------- 版面 ---------------- */
  function layout() {
    const body = document.body;
    const isTouch = body.classList.contains('touch-on');
    const landscape = window.innerWidth > window.innerHeight;
    body.classList.toggle('landscape-touch', isTouch && landscape && window.innerHeight < 600);

    const frame = $('frame');
    const overlay = body.classList.contains('landscape-touch');
    const availW = window.innerWidth - (isTouch && !overlay ? 12 : 4);
    const availH = window.innerHeight - (isTouch && !overlay ? 200 : 8);
    let w = Math.min(availW, (availH * 16) / 9);
    w = Math.max(240, w);
    frame.style.width = w + 'px';
    frame.style.height = ((w * 9) / 16) + 'px';
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 120));

  /* ---------------- 觸控 ---------------- */
  const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  if (isTouchDevice) document.body.classList.add('touch-on');

  document.querySelectorAll('.abtn').forEach((btn) => {
    const p = Number(btn.dataset.player || 0);
    const k = btn.dataset.k;
    const on = (e) => {
      e.preventDefault();
      touchState[p][k] = true;
      touchLatch[p][k] = 9;
      if (p === 0) netPulse[k] = true;
      btn.classList.add('active');
      unlockAudio();
    };
    const off = (e) => {
      e.preventDefault();
      touchState[p][k] = false;
      btn.classList.remove('active');
    };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // 圓形搖桿
  document.querySelectorAll('.stick').forEach((stick) => {
    const p = Number(stick.dataset.player || 0);
    const knob = stick.querySelector('.stick-knob');
    const R = 40;
    let id = null;
    const clear = () => {
      ['left', 'right', 'up', 'down'].forEach((k) => { touchState[p][k] = false; });
      knob.style.transform = 'translate(0px, 0px)';
      stick.classList.remove('active');
    };
    const move = (e) => {
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      const max = r.width * 0.32;
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const th = r.width * 0.13;
      touchState[p].left = dx < -th;
      touchState[p].right = dx > th;
      touchState[p].up = dy < -th * 1.15;
      touchState[p].down = dy > th * 1.15;
      if (touchState[p].left || touchState[p].right || touchState[p].up || touchState[p].down) {
        touchLatch[p][touchState[p].left ? 'left' : touchState[p].right ? 'right' : touchState[p].up ? 'up' : 'down'] = 4;
      }
    };
    stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      id = e.pointerId;
      stick.setPointerCapture(id);
      stick.classList.add('active');
      unlockAudio();
      move(e);
    });
    stick.addEventListener('pointermove', (e) => { if (id === e.pointerId) { e.preventDefault(); move(e); } });
    const end = (e) => { if (id === e.pointerId) { id = null; clear(); } };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    stick.addEventListener('lostpointercapture', clear);
  });

  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.touch')) e.preventDefault();
  });

  /* ---------------- 應用狀態 ---------------- */
  const App = {
    screen: 'title',
    mode: 'arcade',
    difficulty: 'normal',
    sel: [null, null],
    selStep: 0,
    stage: NB.STAGES[0],
    paused: false,
    sceneTime: 0,
    bgStage: NB.STAGES[0],
    resultShown: false,
    arcadeList: [],
    arcadeIndex: 0,
    maxCombo: 0,
    primaryAction: null,
  };
  NB.App = App;

  /* ---------------- 進度與解鎖 ---------------- */
  // 進度儲存：用 cookie；若瀏覽器封鎖 cookie，就只存在這次的記憶體裡
  const Save = {
    key: 'nb_progress',
    read() {
      try {
        const all = document.cookie ? document.cookie.split('; ') : [];
        for (const kv of all) {
          const i = kv.indexOf('=');
          if (i > 0 && kv.slice(0, i) === this.key) return decodeURIComponent(kv.slice(i + 1));
        }
      } catch (e) { /* 忽略 */ }
      try {
        if (typeof window.name === 'string' && window.name.indexOf('nbprog:') === 0) return window.name.slice(7);
      } catch (e) { /* 忽略 */ }
      return null;
    },
    write(val) {
      let ok = false;
      try {
        document.cookie = this.key + '=' + encodeURIComponent(val) + '; max-age=31536000; path=/; SameSite=Lax';
        ok = true;
      } catch (e) { ok = false; }
      try { window.name = 'nbprog:' + val; } catch (e) { /* 忽略 */ }
      return ok;
    },
  };

  const Progress = {
    data: { best: 0, unlocked: {}, coins: 0 },
    load() {
      const raw = Save.read();
      if (!raw) return;
      try {
        const d = JSON.parse(raw);
        this.data.best = Math.max(0, d.best | 0);
        this.data.unlocked = d.unlocked || {};
        this.data.coins = Math.max(0, d.coins | 0);
      } catch (e) { /* 壞資料就當作沒存過 */ }
    },
    save() { Save.write(JSON.stringify(this.data)); },
    has(id) {
      const def = NB.chars[id];
      if (!def) return false;
      if (def.level <= 1) return true;   // 只有 LV1 免費，其餘靠金幣兌換或生存波數解鎖
      return !!this.data.unlocked[id];
    },
    unlockedCount() { return NB.CHARS.filter((c) => this.has(c.id)).length; },
    price(id) { return NB.coinPrice(NB.chars[id]); },
    addCoins(n) { this.data.coins += n; this.save(); updateProgressLine(); },
    /* 用金幣兌換角色；回傳 true 代表成功 */
    buy(id) {
      const def = NB.chars[id];
      if (!def || this.has(id)) return false;
      const cost = NB.coinPrice(def);
      if (this.data.coins < cost) return false;
      this.data.coins -= cost;
      this.data.unlocked[id] = true;
      this.save();
      return true;
    },
    onWave(cleared) {
      const owned = new Set(NB.CHARS.filter((c) => this.has(c.id)).map((c) => c.id));
      this.data.best = Math.max(this.data.best, cleared);
      NB.CHARS.forEach((c) => {
        if (c.unlockWave && cleared >= c.unlockWave) this.data.unlocked[c.id] = true;
      });
      this.save();
      const gained = NB.CHARS.filter((c) => this.has(c.id) && !owned.has(c.id));
      if (gained.length) {
        buildCharGrid();
        const names = gained.map((c) => `${c.name} LV${c.level}`).join('、');
        toast('解鎖新拳手', names);
        NB.Audio.sfx('confirm');
        App.newUnlocks = (App.newUnlocks || []).concat(gained.map((c) => c.id));
        updateProgressLine();
      }
      return gained;
    },
    reset() { this.data = { best: 0, unlocked: {}, coins: 0 }; this.save(); buildCharGrid(); updateProgressLine(); },
  };
  NB.Progress = Progress;
  Progress.load();

  let toastTimer = 0;
  function toast(title, sub) {
    const el = $('toast');
    if (!el) return;
    el.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function updateProgressLine() {
    const el = $('progressLine');
    if (!el) return;
    el.textContent = `生存最高 ${Progress.data.best} 波 · 已解鎖 ${Progress.unlockedCount()} / ${NB.CHARS.length} 名拳手 · 金幣 ${Progress.data.coins}`;
  }

  const screens = ['title', 'mode', 'select', 'stage', 'result', 'pause', 'how', 'online'];
  function show(name) {
    screens.forEach((s) => $(`screen-${s}`).classList.toggle('active', s === name));
    $('hud').classList.toggle('hidden', name !== 'fight');
    document.body.classList.toggle('in-fight', name === 'fight');
  }


  /* ---------------- 連線對戰 (房間代碼) ---------------- */
  const Net = {
    role: null, code: null, peer: null, conn: null, connected: false,
    oppChar: null, remoteInput: {}, guest: false, frame: 0,
    inQueue: [],      // 房主收到的客端輸入（逐幀消化，避免同一幀收到兩筆時漏掉按鍵）
    lastRecv: 0,      // 最後一次收到對方資料的時間
    icePromise: null, seq: 0,
  };
  NB.Net = Net;

  Net.nextInput = function () {
    if (Net.inQueue.length) Net.remoteInput = Net.inQueue.shift();
    return Net.remoteInput;
  };

  /* WebRTC：STUN 負責探測公網位址；TURN 負責在擋直連的網絡（手機流動網絡、對稱 NAT）下轉發。
     舊的公共 TURN 帳號 openrelayproject 已失效，改成從 NB.NET.turnApiUrl 取得憑證（見 config.js）。 */
  const STUN = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  function loadIce() {
    if (Net.icePromise) return Net.icePromise;
    const cfg = NB.NET || {};
    const base = { iceServers: STUN.concat(cfg.iceServers || []), iceCandidatePoolSize: 4 };
    if (!cfg.turnApiUrl) {
      console.warn('[連線] 還沒設定 TURN（config.js 的 NB.NET）：同一個 Wi-Fi 可以連，跨網絡／手機流動網絡可能連不上。');
      Net.icePromise = Promise.resolve(base);
      return Net.icePromise;
    }
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctl) ctl.abort(); }, 5000);
    Net.icePromise = fetch(cfg.turnApiUrl, ctl ? { signal: ctl.signal } : undefined)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((list) => {
        clearTimeout(timer);
        if (!Array.isArray(list)) throw new Error('格式不對');
        return { iceServers: base.iceServers.concat(list), iceCandidatePoolSize: 4 };
      })
      .catch((e) => {
        clearTimeout(timer);
        console.warn('[連線] 取得 TURN 憑證失敗，這次只用 STUN：', e);
        Net.icePromise = null;   // 下次再試
        return base;
      });
    return Net.icePromise;
  }

  /* 信令伺服器斷線（閒置太久常見）時自動重連，否則房間代碼會變成「找不到房間」 */
  function keepSignaling(peer) {
    peer.on('disconnected', () => {
      if (peer.destroyed || Net.peer !== peer) return;
      try { peer.reconnect(); } catch (e) { /* 忽略 */ }
    });
  }

  function netStatus(id, text, cls) {
    const el = $(id);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'online-status' + (cls ? ' ' + cls : '');
  }

  function netSend(msg) {
    if (Net.conn && Net.conn.open) { try { Net.conn.send(msg); } catch (e) { /* 忽略 */ } }
  }

  function netReset() {
    Net.seq++;
    clearTimeout(Net.joinTimer);
    clearTimeout(Net.hostTimer);
    Net.joinTimer = null; Net.hostTimer = null;
    Net.inQueue.length = 0;
    if (Net.conn) { try { Net.conn.close(); } catch (e) {} }
    if (Net.peer) { try { Net.peer.destroy(); } catch (e) {} }
    Net.conn = null; Net.peer = null; Net.code = null; Net.role = null;
    Net.connected = false; Net.oppChar = null; Net.remoteInput = {}; Net.guest = false;
  }

  function openOnline() {
    App.screen = 'online';
    App.mode = 'online';
    App.bgStage = NB.STAGES[2];
    Net.guest = false;
    Net.remoteInput = {};
    $('roomCode').hidden = !Net.code;
    if (Net.code) $('roomCode').textContent = Net.code;
    netStatus('onlineStatus', Net.connected ? '對手已加入' : '建立自己的房間，或輸入朋友的代碼', Net.connected ? 'ok' : '');
    show('online');
  }

  function startHosting() {
    if (typeof Peer === 'undefined') {
      netStatus('onlineStatus', '連線模組載入失敗，請檢查網絡', 'err');
      return;
    }
    Net.role = 'host';
    netStatus('onlineStatus', '建立房間中…');
    const seq = ++Net.seq;
    if (Net.peer) { try { Net.peer.destroy(); } catch (e) { /* 忽略 */ } Net.peer = null; }   // 重按時先收掉舊房間
    Net.code = null;
    $('roomCode').hidden = true;
    clearTimeout(Net.hostTimer);
    Net.hostTimer = setTimeout(() => {
      if (seq === Net.seq && !Net.code) netStatus('onlineStatus', '配對伺服器沒有回應，請重試或換個網絡', 'err');
    }, 12000);
    loadIce().then((ice) => {
      if (seq !== Net.seq || Net.role !== 'host') return;
      hostWith(ice);
    });
  }

  function hostWith(ice) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const peer = new Peer('nbx-' + code, { debug: 0, config: ice });
    Net.peer = peer;
    keepSignaling(peer);
    peer.on('open', () => {
      clearTimeout(Net.hostTimer);
      Net.code = code;
      $('roomCode').hidden = false;
      $('roomCode').textContent = code;
      netStatus('onlineStatus', '房間已開，等待對手輸入代碼', 'ok');
    });
    peer.on('error', (err) => {
      if (Net.peer !== peer) return;
      if (err.type === 'unavailable-id') { try { peer.destroy(); } catch (e) {} Net.peer = null; setTimeout(startHosting, 400); return; }
      if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
        netStatus('onlineStatus', '連不上配對伺服器，請重試或換個網絡', 'err');
        return;
      }
      netStatus('onlineStatus', '連線錯誤：' + err.type, 'err');
    });
    peer.on('connection', (conn) => {
      if (Net.conn && Net.conn.open) { try { conn.close(); } catch (e) {} return; }
      Net.conn = conn;
      bindConn(conn, 'onlineStatus');
      conn.on('open', () => {
        Net.connected = true;
        Net.lastRecv = performance.now();
        netStatus('onlineStatus', '對手已加入，開始選角', 'ok');
        if (App.screen === 'online') { App.selStep = 0; openSelect(); }
      });
    });
  }

  function joinRoom() {
    if (typeof Peer === 'undefined') {
      netStatus('joinStatus', '連線模組載入失敗，請檢查網絡', 'err');
      return;
    }
    const code = ($('codeInput').value || '').replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) { netStatus('joinStatus', '請輸入 4 位數字代碼', 'err'); return; }
    if (Net.connected) return;
    Net.role = 'guest';
    Net.code = code;
    netStatus('joinStatus', '連線中…');
    const seq = ++Net.seq;
    clearTimeout(Net.joinTimer);
    Net.joinTimer = setTimeout(() => {
      if (seq === Net.seq && !Net.connected) netStatus('joinStatus', '連線超時：手機網絡常會擋直連。再按「加入房間」重試，或兩部機改用同一個 Wi-Fi。', 'err');
    }, 20000);

    loadIce().then((ice) => {
      if (seq !== Net.seq) return;
      // 每次嘗試都用全新的連線物件，重試才不會被上一次的殘局拖累
      if (Net.conn) { try { Net.conn.close(); } catch (e) { /* 忽略 */ } Net.conn = null; }
      if (Net.peer) { try { Net.peer.destroy(); } catch (e) { /* 忽略 */ } }
      const peer = new Peer({ debug: 0, config: ice });
      Net.peer = peer;
      keepSignaling(peer);
      peer.on('error', (e) => {
        if (Net.peer !== peer) return;
        if (e.type === 'peer-unavailable') netStatus('joinStatus', '找不到房間 ' + code + '（對方可能已離開，重新開房會換新代碼）', 'err');
        else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') netStatus('joinStatus', '連不上配對伺服器，請重試或換個網絡', 'err');
        else if (e.type === 'unavailable-id') netStatus('joinStatus', '連線衝突，請重試', 'err');
        else netStatus('joinStatus', '連線錯誤：' + e.type, 'err');
      });
      const connect = () => {
        if (Net.peer !== peer || peer.destroyed) return;
        const conn = peer.connect('nbx-' + code, { reliable: true });
        Net.conn = conn;
        bindConn(conn, 'joinStatus');
        conn.on('open', () => {
          clearTimeout(Net.joinTimer);
          Net.connected = true;
          Net.lastRecv = performance.now();
          netStatus('joinStatus', '已連線，選角色', 'ok');
          App.selStep = 0;
          openSelect();
        });
      };
      if (peer.open) connect(); else peer.once('open', connect);
    });
  }

  function bindConn(conn, statusId) {
    conn.on('data', onNetData);
    const pc = conn.peerConnection;
    if (pc && pc.addEventListener) {
      pc.addEventListener('iceconnectionstatechange', () => {
        const s = pc.iceConnectionState;
        if (s !== 'failed' && s !== 'disconnected') return;
        if (!Net.connected) {
          netStatus(statusId || 'joinStatus', '網絡擋住了直連。請重試，或兩部機連同一個 Wi-Fi。', 'err');
        } else {
          netStatus('onlineStatus', '連線中斷，請重新建立房間', 'err');
        }
      });
    }
    conn.on('close', () => {
      Net.connected = false;
      if (App.screen === 'fight') {
        App.paused = false;
        App.screen = 'online';
        show('online');
        netStatus('onlineStatus', '對手已離線或連線中斷', 'err');
      } else if (App.screen === 'stage') {
        netStatus('joinStatus', '對手已離線', 'err');
        refreshStartBtn();
      }
    });
  }

  function onNetData(msg) {
    if (!msg || !msg.t) return;
    Net.lastRecv = performance.now();
    if (msg.t === 'char') {
      Net.oppChar = msg.id;
      refreshStartBtn();
    } else if (msg.t === 'start') {
      beginAsGuest(msg);
    } else if (msg.t === 'input') {
      Net.inQueue.push(msg.c || {});
      if (Net.inQueue.length > 6) Net.inQueue.splice(0, Net.inQueue.length - 6);
    } else if (msg.t === 'state') {
      applyNetState(msg);
    } else if (msg.t === 'result') {
      App.remoteResult = !msg.hostWin;
      handleResult();
    }
  }

  function refreshStartBtn() {
    const btn = $('startFight');
    if (!btn || App.mode !== 'online') return;
    const ready = !!Net.oppChar;
    btn.disabled = !ready;
    btn.textContent = ready ? '開 打' : '等待對手選角…';
  }

  function beginAsGuest(msg) {
    Net.guest = true;
    App.mode = 'online';
    App.sel = [msg.p1, msg.p2];
    const st = NB.STAGES.filter((x) => x.id === msg.stage)[0] || NB.STAGES[0];
    App.stage = st;
    NB.Fight.init({ mode: 'online', p1: NB.chars[msg.p1], p2: NB.chars[msg.p2], stage: st, difficulty: App.difficulty });
    document.body.classList.remove('two-touch');
    enterFight();
    netStatus('onlineStatus', '', '');
  }

  function packFighter(x) {
    return [Math.round(x.x), Math.round(x.y), x.facing, x.state, Math.round(x.stateT * 10) / 10,
      Math.round(x.hp), x.hitCount, x.combo || 0, x.guard ? 1 : 0, x.roundWins || 0,
      Math.round(x.shieldT), Math.round(x.shieldCd), Math.round(Math.max(0, x.specialCd)), Math.round(x.specialCdMax || 90),
      x.shieldFlash > 0 ? 1 : 0];
  }

  function hostFrame() {
    Net.frame++;
    if (Net.frame % 2 !== 0) return;   // 每秒 30 次快照
    const f = NB.Fight;
    if (!f.fighters || f.fighters.length < 2) return;
    netSend({
      t: 'state',
      a: packFighter(f.fighters[0]),
      b: packFighter(f.fighters[1]),
      ph: f.phase,
      tm: Math.round(f.timer),
      rd: f.round,
      pr: f.projectiles.map((p) => [Math.round(p.x), Math.round(p.y), p.w, p.h, p.color, p.color2, Math.round(p.vx), p.kind || '']),
    });
  }

  function guestFrame() {
    Net.frame++;
    if (Net.frame % 2 === 0) netSend({ t: 'input', c: NB.Input.getNet() });   // 每秒 30 次，短按也不會漏
    const f = NB.Fight;
    if (!f.fighters || !f.fighters.length) return;
    for (const ft of f.fighters) {
      // 兩次快照之間，冷卻／護盾倒數在本地先走，按鈕上的秒數才不會一格一格跳
      if (ft.shieldT > 0) ft.shieldT -= 1;
      else if (ft.shieldCd > 0) ft.shieldCd -= 1;
      if (ft.specialCd > 0) ft.specialCd -= 1;
      if (ft.nx === undefined) continue;
      ft.x += (ft.nx - ft.x) * 0.42;
      ft.y += (ft.ny - ft.y) * 0.42;
    }
    NB.Draw.FX.update(1 / 60);
    updateHUD();
  }

  function applyNetState(m) {
    const f = NB.Fight;
    if (!f.fighters || f.fighters.length < 2) return;
    const put = (ft, d) => {
      if (!d) return;
      ft.nx = d[0]; ft.ny = d[1];
      if (ft.x === undefined || Math.abs(ft.x - d[0]) > 120) { ft.x = d[0]; ft.y = d[1]; }
      ft.facing = d[2]; ft.state = d[3]; ft.stateT = d[4];
      ft.hp = d[5]; ft.hitCount = d[6] | 0; ft.combo = d[7]; ft.guard = !!d[8]; ft.roundWins = d[9];
      ft.shieldT = d[10] || 0; ft.shieldCd = d[11] || 0;
      ft.specialCd = d[12] || 0; ft.specialCdMax = d[13] || 90;
      ft.shieldFlash = d[14] ? 6 : 0;
    };
    put(f.fighters[0], m.a);
    put(f.fighters[1], m.b);
    f.phase = m.ph;
    f.timer = m.tm;
    f.round = m.rd;
    f.projectiles = (m.pr || []).map((p) => ({
      x: p[0], y: p[1], w: p[2], h: p[3], color: p[4], color2: p[5], vx: p[6], kind: p[7], t: 0, life: 60,
    }));
    if (m.ph === 'result' && !App.resultShown) {
      App.remoteResult = (f.fighters[1].roundWins || 0) > (f.fighters[0].roundWins || 0);
      handleResult();
    }
  }

  $('hostBtn').addEventListener('click', () => {
    NB.Audio.sfx('ui');
    unlockAudio();
    if (!Net.connected) startHosting();
  });
  $('joinBtn').addEventListener('click', () => {
    NB.Audio.sfx('ui');
    unlockAudio();
    joinRoom();
  });
  $('codeInput').addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
  });
  $('codeInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); joinRoom(); }
  });
  $('onlineFoot').textContent = '兩部裝置要同時上網。不同網絡也可以，但手機流動網絡有時會擋直連；連不上就先試同一個 Wi-Fi。';

  /* ---------------- 角色卡 / 場地卡 ---------------- */
  function portraitCanvas(def, size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = Math.round(size * 1.15);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const s = size / 128;
    g.setTransform(s, 0, 0, s, size / 2, c.height - 6 - NB.GROUND * s);
    const fake = {
      def, x: 0, y: NB.GROUND, facing: 1, state: 'idle', stateT: 0,
      animTime: 1.2, hitFlash: 0, moveKey: null, crouching: false, guard: false,
    };
    NB.Draw.drawFighter(g, fake);
    return c;
  }

  function buildCharGrid() {
    const grid = $('charGrid');
    grid.innerHTML = '';
    NB.CHARS.forEach((def) => {
      const locked = !Progress.has(def.id);
      const card = document.createElement('button');
      card.className = 'char-card' + (locked ? ' locked' : '');
      card.dataset.id = def.id;
      card.innerHTML = `<span class="cc-badge">LV${def.level}</span>`
        + `<div class="cc-name">${def.name}</div>`
        + `<div class="cc-en">${locked ? 'LOCKED' : def.en}</div>`;
      card.prepend(portraitCanvas(def, 110));
      if (locked) {
        const lock = document.createElement('div');
        lock.className = 'cc-lock';
        const how = def.unlockWave ? `${NB.coinPrice(def)} 金幣<br>或 ${def.unlockWave} 波` : `${NB.coinPrice(def)} 金幣`;
        lock.innerHTML = `<i class="cc-lock-icon"></i><span>${how}</span>`;
        card.appendChild(lock);
      }
      card.addEventListener('click', () => pickChar(def.id));
      grid.appendChild(card);
    });
  }

  function buildStageGrid() {
    const grid = $('stageGrid');
    grid.innerHTML = '';
    NB.STAGES.forEach((st) => {
      const card = document.createElement('button');
      card.className = 'stage-card';
      card.dataset.id = st.id;
      const c = document.createElement('canvas');
      c.width = 320; c.height = 180;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.setTransform(0.5, 0, 0, 0.5, 0, 0);
      NB.Draw.drawStage(g, st, 0);
      card.appendChild(c);
      const label = document.createElement('div');
      label.className = 'stage-label';
      label.innerHTML = `<b>${st.name}</b><span>${st.en}</span>`;
      card.appendChild(label);
      card.addEventListener('click', () => pickStage(st));
      grid.appendChild(card);
    });
  }

  /* ---------------- 選角 ---------------- */
  function pickChar(id) {
    const def = NB.chars[id];
    NB.Audio.sfx(Progress.has(id) ? 'ui' : 'whiff');
    App.sel[App.selStep] = id;    // 未解鎖的也可以點開看，但「確定」會被鎖住
    renderCharSelection();
  }

  function renderCharSelection() {
    const chosen = App.sel[App.selStep];
    document.querySelectorAll('.char-card').forEach((card) => {
      card.classList.toggle('sel', card.dataset.id === chosen);
      card.classList.toggle('p2sel', App.mode === 'versus' && App.selStep === 1 && card.dataset.id === App.sel[0]);
    });
    const def = chosen ? NB.chars[chosen] : NB.chars[App.sel[App.selStep] || 'lung'];
    const locked = !Progress.has(def.id);
    $('ciName').textContent = def.name;
    $('ciTitle').textContent = locked ? '尚未解鎖' : def.en;
    $('ciStyle').textContent = def.style;
    $('ciLevel').textContent = `LV${def.level}`;
    $('ciSpecial').textContent = def.specialName;
    $('ciSuper').textContent = `${def.super.name}（${NB.superNeed(def)} 擊）`;
    const price = NB.coinPrice(def);
    const coins = Progress.data.coins;
    $('ciCoins').textContent = String(coins);
    $('ciTip').textContent = locked
      ? (def.unlockWave ? `用 ${price} 金幣兌換，或在生存挑戰通過 ${def.unlockWave} 波。` : `用 ${price} 金幣兌換。生存模式每打贏一波 +${NB.COIN_PER_WAVE} 金幣。`)
      : def.tips;
    $('ciTip').classList.toggle('locked-tip', locked);
    const buy = $('buyBtn');
    buy.hidden = !locked;
    if (locked) {
      const enough = coins >= price;
      buy.disabled = !enough;
      buy.textContent = enough ? `用 ${price} 金幣兌換` : `${price} 金幣（還差 ${price - coins}）`;
    }
    $('confirmChar').disabled = !chosen || locked;
    $('selectTitle').textContent = App.mode === 'versus' && App.selStep === 1 ? 'P2 選擇角色' : '選擇角色';
    $('selectSide').textContent = App.mode === 'versus' ? (App.selStep === 1 ? 'P2' : 'P1') : 'P1';
    $('selHint').textContent = App.mode === 'versus'
      ? (App.selStep === 1 ? '第二位玩家選角' : '先由 P1 選角')
      : '選擇你的拳手';
  }

  $('buyBtn').addEventListener('click', () => {
    const id = App.sel[App.selStep];
    if (!id) return;
    const def = NB.chars[id];
    if (Progress.buy(id)) {
      NB.Audio.sfx('confirm');
      toast('兌換成功', `${def.name} LV${def.level} 加入你的拳手`);
      buildCharGrid();
      renderCharSelection();
      updateProgressLine();
    } else {
      NB.Audio.sfx('whiff');
    }
  });

  function openSelect() {
    App.screen = 'select';
    App.selStep = 0;
    App.sel = [null, null];
    renderCharSelection();
    App.bgStage = NB.STAGES[4];
    show('select');
  }

  $('confirmChar').addEventListener('click', () => {
    if (!App.sel[App.selStep]) return;
    NB.Audio.sfx('confirm');
    if (App.mode === 'versus' && App.selStep === 0) {
      App.selStep = 1;
      renderCharSelection();
      return;
    }
    if (App.mode === 'online') {
      netSend({ t: 'char', id: App.sel[0] });
      if (Net.role === 'guest') {
        netStatus('joinStatus', '已選角，等待房主開打…', 'ok');
        show('online');
        return;
      }
      openStage();
      refreshStartBtn();
      return;
    }
    openStage();
  });

  /* ---------------- 場地 ---------------- */
  function randomStage() { return NB.STAGES[Math.floor(Math.random() * NB.STAGES.length)]; }

  function openStage() {
    App.screen = 'stage';
    App.stage = randomStage();
    document.querySelectorAll('.stage-card').forEach((c) => c.classList.toggle('sel', c.dataset.id === App.stage.id));
    $('startFight').disabled = false;
    App.bgStage = NB.STAGES[5];
    show('stage');
  }

  function pickStage(st) {
    NB.Audio.sfx('ui');
    App.stage = st;
    document.querySelectorAll('.stage-card').forEach((c) => c.classList.toggle('sel', c.dataset.id === st.id));
  }

  $('startFight').addEventListener('click', () => {
    NB.Audio.sfx('confirm');
    startFight();
  });

  /* ---------------- 對戰流程 ---------------- */
  function startFight() {
    unlockAudio();
    let p2def;
    let mode = App.mode;
    if (mode === 'arcade') {
      if (!App.arcadeList.length) {
        const pool = NB.CHARS.filter((c) => c.id !== App.sel[0]).map((c) => c);
        // 洗牌
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        App.arcadeList = pool.slice(0, 7);   // 街機固定 7 連戰
        App.arcadeIndex = 0;
      }
      p2def = App.arcadeList[App.arcadeIndex];
      if (App.arcadeIndex > 0 || !App.stage) App.stage = NB.STAGES[App.arcadeIndex % NB.STAGES.length];
      const d = App.arcadeIndex >= 5 ? 'hard' : App.arcadeIndex >= 3 ? (App.difficulty === 'easy' ? 'normal' : App.difficulty) : App.difficulty;
      NB.Fight.init({ mode: 'arcade', p1: NB.chars[App.sel[0]], p2: p2def, stage: App.stage, difficulty: d });
    } else if (mode === 'online') {
      const p2id = Net.oppChar || NB.CHARS[Math.floor(Math.random() * NB.CHARS.length)].id;
      Net.guest = false;
      Net.remoteInput = {};
      Net.inQueue.length = 0;
      netSend({ t: 'start', p1: App.sel[0], p2: p2id, stage: App.stage.id });
      NB.Fight.init({ mode: 'online', p1: NB.chars[App.sel[0]], p2: NB.chars[p2id], stage: App.stage, difficulty: App.difficulty });
    } else if (mode === 'versus') {
      p2def = NB.chars[App.sel[1]];
      document.body.classList.add('two-touch');
      NB.Fight.init({ mode: 'versus', p1: NB.chars[App.sel[0]], p2: p2def, stage: App.stage, difficulty: App.difficulty });
    } else {
      p2def = NB.CHARS[Math.floor(Math.random() * NB.CHARS.length)];
      if (NB.Fight && NB.Fight.mode === 'survival' && NB.Fight.survivalWave > 1) App.stage = randomStage();
      if (!App.stage) App.stage = randomStage();
      App.newUnlocks = [];
      NB.Fight.init({ mode: 'survival', p1: NB.chars[App.sel[0]], p2: p2def, stage: App.stage, difficulty: App.difficulty });
    }
    if (mode !== 'versus') document.body.classList.remove('two-touch');
    enterFight();
  }

  function enterFight() {
    App.screen = 'fight';
    App.paused = false;
    Net.lastRecv = performance.now();
    App.resultShown = false;
    App.maxCombo = 0;
    App.bgStage = App.stage;
    NB.Draw.FX.clear();
    show('fight');
    $('hud').classList.remove('hidden');
    setupHUD();
    NB.Audio.startMusic(App.stage.music);
    layout();
  updateProgressLine();
  }

  function setupHUD() {
    const [a, b] = NB.Fight.fighters;
    $('name1').textContent = a.def.name;
    $('sub1').textContent = a.def.en;
    $('name2').textContent = b.def.name;
    $('sub2').textContent = b.def.en;
    $('pips1').style.display = NB.Fight.mode === 'survival' ? 'none' : 'flex';
    $('pips2').style.display = NB.Fight.mode === 'survival' ? 'none' : 'flex';
    if (NB.Fight.mode === 'survival') {
      $('name2').textContent = `第 ${NB.Fight.survivalWave} 波 · ${b.def.name}`;
    }
    hudCache = {};
  }

  /* ---------------- 結果 ---------------- */
  function handleResult() {
    if (App.resultShown) return;
    App.resultShown = true;
    const f = NB.Fight;
    const win = f.result ? f.result.win : false;
    const stats = [];
    let kicker = 'MATCH';
    let title = win ? '勝利' : '敗北';
    let sub = '';
    App.primaryAction = null;

    stats.push({ k: '最大連段', v: `${App.maxCombo} HIT` });

    if (f.mode === 'arcade') {
      kicker = 'ARCADE';
      if (win) {
        if (App.arcadeIndex < App.arcadeList.length - 1) {
          sub = `擊敗 ${f.fighters[1].def.name} — 第 ${App.arcadeIndex + 1} / ${App.arcadeList.length} 位`;
          stats.push({ k: '剩餘體力', v: `${Math.round((f.fighters[0].hp / f.fighters[0].maxHp) * 100)}%` });
          App.primaryAction = {
            label: '下一位對手',
            fn: () => { App.arcadeIndex++; startFight(); },
          };
        } else {
          kicker = 'ALL CLEAR';
          title = '制霸街頭';
          sub = '你打穿了整條霓虹街區';
          stats.push({ k: '剩餘體力', v: `${Math.round((f.fighters[0].hp / f.fighters[0].maxHp) * 100)}%` });
          App.primaryAction = {
            label: '再挑戰一次',
            fn: () => { App.arcadeList = []; App.arcadeIndex = 0; startFight(); },
          };
        }
      } else {
        sub = `在第 ${App.arcadeIndex + 1} 位對手面前倒下`;
        App.primaryAction = {
          label: '重新挑戰',
          fn: () => { App.arcadeList = []; App.arcadeIndex = 0; startFight(); },
        };
      }
    } else if (f.mode === 'survival') {
      kicker = 'SURVIVAL';
      title = '挑戰結束';
      sub = `撐過 ${f.result.wave} 波對手`;
      stats.push({ k: '得分', v: String(f.result.score) });
      stats.push({ k: '本次金幣', v: `+${f.coinsEarned || 0}` });
      stats.push({ k: '金幣總數', v: String(Progress.data.coins) });
      if (App.newUnlocks && App.newUnlocks.length) {
        stats.push({ k: '新解鎖', v: App.newUnlocks.map((id) => `${NB.chars[id].name} LV${NB.chars[id].level}`).join('、') });
      }
      App.primaryAction = { label: '再挑戰一次', fn: () => startFight() };
    } else if (f.mode === 'online') {
      kicker = 'ONLINE PK';
      const winOn = Net.guest ? !!App.remoteResult : win;
      title = winOn ? '勝利' : '敗北';
      const [a, b] = f.fighters;
      sub = `房間 ${Net.code || '----'}　${a.def.name} ${a.roundWins || 0} - ${b.roundWins || 0} ${b.def.name}`;
      stats.push({ k: '回合數', v: `${a.roundWins || 0} - ${b.roundWins || 0}` });
      App.primaryAction = Net.role === 'host'
        ? { label: '再打一場', fn: () => startFight() }
        : { label: '回到房間', fn: () => openOnline() };
      App.onlineWin = winOn;
    } else {
      kicker = 'VERSUS';
      sub = `${f.fighters[win ? 0 : 1].def.name} 拿下這一場`;
      const [a, b] = f.fighters;
      stats.push({ k: '回合數', v: `${a.roundWins} - ${b.roundWins}` });
      App.primaryAction = { label: '再打一場', fn: () => startFight() };
    }

    $('resKicker').textContent = kicker;
    $('resTitle').textContent = title;
    $('resTitle').classList.toggle('lose', !(f.mode === 'online' ? App.onlineWin : win) && f.mode !== 'survival');
    $('resSub').textContent = sub;
    $('resStats').innerHTML = stats.map((s) => `<div>${s.k}<b>${s.v}</b></div>`).join('');
    $('againBtn').textContent = App.primaryAction.label;
    if (f.mode === 'online' && Net.role === 'host') netSend({ t: 'result', hostWin: !!win });
    App.screen = 'result';
    show('result');
    NB.Audio.stopMusic();
  }

  $('againBtn').addEventListener('click', () => {
    NB.Audio.sfx('confirm');
    if (App.primaryAction) App.primaryAction.fn();
  });
  $('toSelectBtn').addEventListener('click', () => {
    NB.Audio.sfx('ui');
    NB.Audio.stopMusic();
    openSelect();
  });
  $('toHomeBtn').addEventListener('click', () => {
    NB.Audio.sfx('ui');
    NB.Audio.stopMusic();
    goHome();
  });

  /* ---------------- 選單 ---------------- */
  function goHome() {
    if (Net.peer || Net.conn) netReset();   // 離開時把連線一併收掉，對手才會立刻知道
    App.screen = 'title';
    App.arcadeList = [];
    document.body.classList.remove('two-touch');
    App.bgStage = NB.STAGES[0];
    show('title');
    NB.Fight.fighters = [];
  }

  $('startBtn').addEventListener('click', () => {
    unlockAudio();
    NB.Audio.sfx('confirm');
    if (!NB.Audio.ready) NB.Audio.startMusic('A');
    App.screen = 'mode';
    App.bgStage = NB.STAGES[1];
    show('mode');
  });

  document.querySelectorAll('[data-back]').forEach((btn) => {
    btn.addEventListener('click', () => {
      NB.Audio.sfx('ui');
      const to = btn.dataset.back;
      if (App.screen === 'online') { netReset(); App.mode = null; }
      if (to === 'title') goHome();
      else if (to === 'mode') { App.screen = 'mode'; App.bgStage = NB.STAGES[1]; show('mode'); }
      else if (to === 'select') { openSelect(); }
    });
  });

  document.querySelectorAll('.mode-card').forEach((card) => {
    card.addEventListener('click', () => {
      NB.Audio.sfx('confirm');
      App.mode = card.dataset.mode;
      App.arcadeList = [];
      if (App.mode === 'online') { openOnline(); return; }
      openSelect();
    });
  });

  document.querySelectorAll('#diffSeg button').forEach((b) => {
    b.addEventListener('click', () => {
      NB.Audio.sfx('ui');
      App.difficulty = b.dataset.diff;
      document.querySelectorAll('#diffSeg button').forEach((x) => x.classList.toggle('on', x === b));
    });
  });

  function togglePause() {
    if (App.screen !== 'fight') return;
    App.paused = !App.paused;
    if (App.paused) {
      show('pause');
      $('hud').classList.add('hidden');
      Input.clear();
    } else {
      show('fight');
      $('hud').classList.remove('hidden');
    }
  }
  $('pauseBtn').addEventListener('click', togglePause);
  $('resumeBtn').addEventListener('click', togglePause);

  $('quitBtn').addEventListener('click', () => {
    NB.Audio.sfx('ui');
    NB.Audio.stopMusic();
    App.paused = false;
    goHome();
  });

  let howReturn = 'pause';
  $('howBtn').addEventListener('click', () => { howReturn = 'pause'; show('how'); });
  $('pauseHow').addEventListener('click', () => { howReturn = 'pause'; show('how'); });
  $('howClose').addEventListener('click', () => {
    NB.Audio.sfx('ui');
    if (howReturn === 'pause' && App.screen === 'fight') { show('pause'); }
    else show(App.paused && App.screen === 'fight' ? 'pause' : App.screen);
    if (howReturn === 'pause' && App.screen === 'fight' && !App.paused) show('fight');
  });

  document.addEventListener('visibilitychange', () => {
    // 連線對戰不能因為切換視窗而暫停：對手會跟著卡住
    if (document.hidden && App.screen === 'fight' && !App.paused && NB.Fight.mode !== 'online') togglePause();
  });

  /* ---------------- HUD ---------------- */
  let hudCache = {};
  function setWidth(el, pct) {
    el.style.width = Math.max(0, Math.min(100, pct)) + '%';
  }

  function updateHUD() {
    const f = NB.Fight;
    if (!f.fighters.length) return;
    const [a, b] = f.fighters;
    setWidth($('hp1'), (a.hp / a.maxHp) * 100);
    setWidth($('trail1'), (a.hpShow / a.maxHp) * 100);
    setWidth($('hp2'), (b.hp / b.maxHp) * 100);
    setWidth($('trail2'), (b.hpShow / b.maxHp) * 100);
    setWidth($('meter1'), a.meter);
    setWidth($('meter2'), b.meter);
    $('meter1').parentElement.parentElement.classList.toggle('full', a.superReady);
    $('meter2').parentElement.parentElement.classList.toggle('full', b.superReady);
    $('mlabel1').textContent = a.superReady ? 'MAX · 必殺' : `HIT ${a.hitCount}/${a.superNeed}`;
    $('mlabel2').textContent = b.superReady ? 'MAX · 必殺' : `HIT ${b.hitCount}/${b.superNeed}`;

    // 防護球狀態（鍵盤玩家沒有按鈕，靠這行看秒數）
    const shieldTag = (el, ft) => {
      let txt, cls;
      if (ft.shieldT > 0) { txt = `盾 ${(ft.shieldT / 60).toFixed(1)}`; cls = 'on'; }
      else if (ft.shieldCd > 0) { txt = `盾 ${(ft.shieldCd / 60).toFixed(1)}`; cls = 'cool'; }
      else { txt = '盾 OK'; cls = 'ready'; }
      if (el.dataset.v !== txt) { el.dataset.v = txt; el.textContent = txt; }
      el.className = 'shield-tag ' + cls;
    };
    shieldTag($('shield1'), a);
    shieldTag($('shield2'), b);

    const mine = NB.Fight.mode === 'online' && Net.guest ? b : a;
    const pick = (btn) => (NB.Fight.mode === 'versus' ? NB.Fight.fighters[Number(btn.dataset.player || 0)] : mine);

    // 殺：圓環隨打擊數補滿，補滿後才能放必殺
    document.querySelectorAll('.abtn.u').forEach((btn) => {
      const ft = pick(btn);
      const pct = ft ? Math.min(100, (ft.hitCount / ft.superNeed) * 100) : 0;
      btn.style.setProperty('--p', pct.toFixed(1));
      btn.classList.toggle('ready', !!ft && ft.superReady);
    });

    // 盾：使用中顯示剩餘秒數，冷卻中顯示倒數
    document.querySelectorAll('.abtn.g').forEach((btn) => {
      const ft = pick(btn);
      if (!ft) return;
      const S = NB.SHIELD;
      const active = ft.shieldT > 0;
      const cd = !active && ft.shieldCd > 0 ? ft.shieldCd : 0;
      const pct = active ? (ft.shieldT / S.duration) * 100 : (cd / S.cooldown) * 100;
      btn.style.setProperty('--cd', Math.max(0, Math.min(100, pct)).toFixed(0) + '%');
      btn.classList.toggle('on', active);
      btn.classList.toggle('cooling', cd > 0);
      btn.classList.toggle('deny', ft.shieldDeny > 0);
      const label = active ? (ft.shieldT / 60).toFixed(1) : cd > 0 ? (cd / 60).toFixed(1) : '盾';
      if (btn.dataset.lbl !== label) { btn.dataset.lbl = label; btn.textContent = label; }
    });

    const sBtns = document.querySelectorAll('.abtn.s');
    if (sBtns.length) {
      sBtns.forEach((btn) => {
        const ft = pick(btn);
        const cd = ft ? Math.max(0, ft.specialCd) : 0;
        const max = (ft && ft.specialCdMax) || 90;
        const pct = Math.max(0, Math.min(100, (cd / max) * 100));
        btn.style.setProperty('--cd', pct.toFixed(0) + '%');
        const cooling = cd > 0;
        btn.classList.toggle('cooling', cooling);
        btn.classList.toggle('deny', !!ft && ft.cdDeny > 0);
        const label = cooling ? (cd / 60).toFixed(1) : '技';
        if (btn.dataset.lbl !== label) { btn.dataset.lbl = label; btn.textContent = label; }
      });
    }

    const secs = Math.ceil(f.timer / 60);
    if (hudCache.timer !== secs) {
      hudCache.timer = secs;
      $('timer').textContent = String(secs).padStart(2, '0');
      $('timer').classList.toggle('low', secs <= 10);
    }

    if (hudCache.w1 !== a.roundWins) {
      hudCache.w1 = a.roundWins;
      [...$('pips1').children].forEach((el, i) => el.classList.toggle('on', i < a.roundWins));
    }
    if (hudCache.w2 !== b.roundWins) {
      hudCache.w2 = b.roundWins;
      [...$('pips2').children].forEach((el, i) => el.classList.toggle('on', i < b.roundWins));
    }

    // combo
    const setCombo = (el, fighter, side) => {
      const showCombo = fighter.comboShow > 0 && fighter.combo > 1;
      if (showCombo) {
        const val = `${fighter.combo} <small>HIT COMBO</small>`;
        if (el.dataset.v !== String(fighter.combo)) {
          el.dataset.v = String(fighter.combo);
          el.innerHTML = val;
          el.classList.remove('show');
          void el.offsetWidth;
          el.classList.add('show');
        }
      } else if (el.classList.contains('show')) {
        el.classList.remove('show');
        el.dataset.v = '';
      }
    };
    setCombo($('combo1'), a, 0);
    setCombo($('combo2'), b, 1);
    App.maxCombo = Math.max(App.maxCombo, a.combo);

    // banner
    let text = '', sub = '';
    if (f.phase === 'intro') { text = `ROUND ${f.round}`; sub = f.round === 1 ? '準備' : '再戰'; }
    else if (f.phase === 'fight' && f.phaseT < 46) { text = 'FIGHT!'; }
    else if (f.phase === 'ko') { text = f.banner; }
    else if (f.phase === 'result') { text = ''; }
    if (hudCache.banner !== text) {
      hudCache.banner = text;
      const el = $('banner');
      el.textContent = text;
      el.classList.remove('show');
      if (text) { void el.offsetWidth; el.classList.add('show'); }
    }
    if (hudCache.bannerSub !== sub) {
      hudCache.bannerSub = sub;
      $('bannerSub').textContent = sub;
      $('bannerSub').classList.toggle('show', !!sub);
    }

    const coinEl = $('coinTag');
    const coinTxt = f.mode === 'survival' ? `COIN ${Progress.data.coins}  (+${f.coinsEarned || 0})` : '';
    if (hudCache.coin !== coinTxt) {
      hudCache.coin = coinTxt;
      coinEl.textContent = coinTxt;
      coinEl.hidden = !coinTxt;
    }

    if (f.mode === 'survival' && hudCache.wave !== f.survivalWave) {
      hudCache.wave = f.survivalWave;
      $('name2').textContent = `第 ${f.survivalWave} 波 · ${b.def.name}`;
      $('sub2').textContent = b.def.en;
    }
  }

  /* ---------------- 遊戲迴圈 ---------------- */
  const STEP = 1 / 60;
  let acc = 0;
  let last = 0;
  let fpsFrames = 0, fpsLast = performance.now(), fpsVal = 60;

  function update(dt) {
    App.sceneTime += dt;
    Input.tick();
    const online = NB.Fight.mode === 'online';
    // 連線對戰時，暫停選單只是蓋在畫面上，遊戲照跑（否則對手會被卡住）
    if (App.screen === 'fight' && (!App.paused || online)) {
      if (NB.Fight.fighters.length) {
        // 超過 7 秒收不到對方資料就當作斷線，不要讓畫面一直卡著
        if (online && Net.connected && !document.hidden && performance.now() - Net.lastRecv > 7000) {
          Net.lastRecv = performance.now();
          if (Net.conn) { try { Net.conn.close(); } catch (e) { /* 忽略 */ } }
        }
        if (online && Net.guest) {
          guestFrame();
        } else {
          NB.Fight.update(dt);
          if (NB.Fight.mode === 'online') hostFrame();
          if (NB.Fight.phase === 'result' && !App.resultShown) handleResult();
          updateHUD();
        }
      }
    }
    NB.Draw.FX.update(dt);
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, NB.W, NB.H);

    const shake = NB.Draw.FX.shake;
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6);
    }

    NB.Draw.drawStage(ctx, App.bgStage, App.sceneTime);

    const inFight = App.screen === 'fight' && NB.Fight.fighters.length > 0;
    if (inFight) {
      const fs = NB.Fight.fighters;
      const order = fs.slice().sort((p, q) => p.y - q.y);
      order.forEach((f) => {
        f.pose = NB.Draw.poseFor(f);
        NB.Draw.drawFighter(ctx, f);
        NB.Draw.drawShield(ctx, f);
      });
      // 氣功波
      for (const p of NB.Fight.projectiles) {
        const t = p.t;
        ctx.globalAlpha = 0.35;
        NB.Draw.px(ctx, p.x - p.w / 2 - p.vx * 0.04, p.y - p.h / 2, p.w, p.h, p.color);
        ctx.globalAlpha = 1;
        NB.Draw.px(ctx, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, p.color);
        NB.Draw.px(ctx, p.x - p.w / 2 + 3, p.y - p.h / 2 + 3, p.w - 6, p.h - 6, p.color2);
        NB.Draw.px(ctx, p.x - p.w / 2 + 6 + Math.sin(t * 0.4) * 2, p.y - p.h / 2 + 6, 4, 4, '#ffffff');
      }
      NB.Draw.FX.draw(ctx);

      // 必殺技白閃
      if (NB.Draw.FX.flash > 0) {
        ctx.globalAlpha = Math.min(0.85, NB.Draw.FX.flash);
        ctx.fillStyle = '#fff8d8';
        ctx.fillRect(-20, -20, NB.W + 40, NB.H + 40);
        ctx.globalAlpha = 1;
      }
    } else {
      // 選單背景：緩慢掃描光
      const g = App.bgStage;
      ctx.globalAlpha = 0.09;
      ctx.fillStyle = '#7a6bff';
      ctx.fillRect(0, 0, NB.W, ((App.sceneTime * 30) % (NB.H + 60)) - 30);
      ctx.globalAlpha = 1;
      NB.Draw.FX.draw(ctx);
    }

    // 暗角
    const vig = ctx.createRadialGradient(NB.W / 2, NB.H / 2, NB.H * 0.35, NB.W / 2, NB.H / 2, NB.W * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, NB.W, NB.H);
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.15) dt = 0.15;

    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 4) {
      update(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 4) acc = 0;

    render();

    fpsFrames++;
    const n = performance.now();
    if (n - fpsLast > 500) {
      fpsVal = (fpsFrames * 1000) / (n - fpsLast);
      fpsFrames = 0;
      fpsLast = n;
      $('fps').textContent = `FPS ${fpsVal.toFixed(0)}`;
      $('fps').style.color = fpsVal < 40 ? '#ff6b8a' : '#4a3560';
    }
  }

  /* ---------------- 測試掛鉤 ---------------- */
  window.advanceTime = (ms) => {
    const steps = Math.max(1, Math.round(ms / (1000 / 60)));
    for (let i = 0; i < steps; i++) update(STEP);
    render();
  };

  window.render_game_to_text = () => {
    const f = NB.Fight;
    const payload = {
      screen: App.screen,
      mode: f.mode,
      phase: f.phase,
      paused: App.paused,
      timer: Math.ceil(f.timer / 60),
      round: f.round,
      stage: (App.bgStage || {}).id,
      note: 'origin top-left, x right, y down, ground y=300',
      fighters: f.fighters.map((x) => ({
        name: x.def.name,
        x: Math.round(x.x),
        y: Math.round(x.y),
        facing: x.facing,
        state: x.state,
        hp: Math.round(x.hp),
        meter: Math.round(x.meter),
        hits: x.hitCount,
        hitsNeeded: x.superNeed,
        shield: Math.round(x.shieldT),
        shieldCd: Math.round(x.shieldCd),
        combo: x.combo,
        wins: x.roundWins,
        ai: x.isAI,
      })),
      projectiles: f.projectiles.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), owner: p.owner })),
    };
    return JSON.stringify(payload);
  };

  /* ---------------- 啟動 ---------------- */
  buildCharGrid();
  buildStageGrid();
  renderCharSelection();
  updateProgressLine();
  layout();

  // 預設背景舞台
  App.bgStage = NB.STAGES[0];
  show('title');

  document.fonts.ready.then(() => {
    layout();
  });

  requestAnimationFrame(frame);

  // iOS 首次觸碰解鎖音效
  const once = () => { unlockAudio(); window.removeEventListener('pointerdown', once); };
  window.addEventListener('pointerdown', once);
})();
