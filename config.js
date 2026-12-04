/* =========================================================
   霓虹街鬥 NEON BRAWL — 資料設定
   ========================================================= */
window.NB = window.NB || {};

NB.W = 640;
NB.H = 360;
NB.GROUND = 300;
NB.FPS = 60;
NB.ROUND_TIME = 99;

/* ---------- 必殺技（殺）：靠「打中對手的次數」累積 ----------
   所需打擊數 = 基礎值 + (角色等級 - 1) × 每級增加量
   LV1 = 6 擊、LV2 = 8 擊 … LV12 = 28 擊。要調整難度只改這兩個數字。 */
NB.SUPER_BASE_HITS = 6;
NB.SUPER_HITS_PER_LEVEL = 2;
NB.superNeed = function (def) {
  return NB.SUPER_BASE_HITS + ((def && def.level ? def.level : 1) - 1) * NB.SUPER_HITS_PER_LEVEL;
};

/* ---------- 倒地 ----------
   false：被打飛、掃腿、投摔、必殺收尾都不會趴在地上，落地後很快就能動（只有 KO 會倒）。
   true：回到原本的倒地起身流程。 */
NB.KNOCKDOWN = false;

/* ---------- 人機難度 ----------
   AI 傷害倍率（只影響電腦對手）。1 = 跟玩家一樣。 */
NB.AI_DAMAGE = 0.9;
/* AI 強度係數：越大越會防禦、越主動。生存模式 = base + 波數 × perWave，最高 max。 */
NB.AI_LEVEL = { easy: 0.6, normal: 0.95, hard: 1.2, survivalBase: 0.75, survivalPerWave: 0.07, survivalMax: 1.5 };

/* ---------- 金幣 ----------
   生存模式每打贏一波 +COIN_PER_WAVE；兌換角色的價格 = 等級 × COIN_PRICE_PER_LEVEL（LV1 免費）。
   LV2 = 200、LV3 = 300 … LV12 = 1200。 */
NB.COIN_PER_WAVE = 100;
NB.COIN_PRICE_PER_LEVEL = 100;
NB.coinPrice = function (def) {
  return def.level <= 1 ? 0 : def.level * NB.COIN_PRICE_PER_LEVEL;
};

/* ---------- 防護球 ----------
   持續 duration 幀（60 幀 = 1 秒）內擋下一切攻擊，結束後冷卻 cooldown 幀。
   allowAttack = false：防護球開著時只能移動／跳，不能出招（再按一次可提前收起）。 */
NB.SHIELD = { duration: 300, cooldown: 300, allowAttack: false };

/* ---------- 連線設定 ----------
   跨網絡（尤其手機流動網絡）需要 TURN 中繼伺服器，沒有的話只能同一個 Wi-Fi 連。
   舊的公共帳號 openrelayproject 已經不可靠；Metered 現在要先註冊免費帳號（每月 20GB）。
   註冊後把 Dashboard 裡的「TURN Credentials API」網址貼到 turnApiUrl，例如：
     'https://你的名稱.metered.live/api/v1/turn/credentials?apiKey=你的KEY'
   也可以直接在 iceServers 放自己的 { urls, username, credential }。 */
NB.NET = {
  turnApiUrl: '',
  iceServers: [],
};

/* ---------- 招式表（frame data 以 60fps 計算） ---------- */
NB.MOVES = {
  LP: {
    name: '刺拳', startup: 4, active: 3, recovery: 8,
    dmg: 28, hitstun: 13, blockstun: 9, meter: 6,
    box: { x: 16, y: -98, w: 52, h: 28 }, kb: 2.2, kind: 'mid',
    hitstop: 5, chain: ['LP', 'LK', 'SP'], sfx: 'punch', cancel: 6,
  },
  LK: {
    name: '中踢', startup: 8, active: 4, recovery: 14,
    dmg: 46, hitstun: 17, blockstun: 12, meter: 9,
    box: { x: 14, y: -82, w: 68, h: 36 }, kb: 3.4, kind: 'mid',
    hitstop: 7, chain: ['SP'], sfx: 'kick', cancel: 0,
  },
  CR_LP: {
    name: '蹲拳', startup: 4, active: 3, recovery: 9,
    dmg: 22, hitstun: 12, blockstun: 8, meter: 5,
    box: { x: 12, y: -58, w: 54, h: 26 }, kb: 1.6, kind: 'low',
    hitstop: 4, chain: ['SWEEP'], sfx: 'punch',
  },
  SWEEP: {
    name: '掃腿', startup: 10, active: 4, recovery: 22,
    dmg: 58, hitstun: 26, blockstun: 14, meter: 12,
    box: { x: 10, y: -24, w: 82, h: 24 }, kb: 2.4, kind: 'low',
    hitstop: 9, knockdown: true, sfx: 'sweep',
  },
  JP: {
    name: '空中拳', startup: 5, active: 8, recovery: 6,
    dmg: 44, hitstun: 16, blockstun: 10, meter: 7,
    box: { x: 6, y: -62, w: 54, h: 34 }, kb: 2.2, kind: 'high',
    hitstop: 6, sfx: 'punch',
  },
  JK: {
    name: '空中踢', startup: 6, active: 10, recovery: 6,
    dmg: 56, hitstun: 18, blockstun: 11, meter: 8,
    box: { x: 6, y: -48, w: 64, h: 40 }, kb: 3.0, kind: 'high',
    hitstop: 7, sfx: 'kick',
  },
  SP: {
    name: '特殊技', startup: 14, active: 6, recovery: 22,
    dmg: 80, hitstun: 22, blockstun: 14, meter: 0,
    box: { x: 20, y: -96, w: 78, h: 54 }, kb: 4.0, kind: 'mid',
    hitstop: 9, sfx: 'special',
  },
};

/* ---------- 角色 ---------- */
NB.CHARS = [
  {
    id: 'lung', level: 1, name: '阿龍', en: 'LUNG', title: '九龍拳王',
    style: '均衡型 · 火球壓制',
    hp: 1000, speed: 182, jump: 470, scale: 1.0, weight: 1.0,
    special: 'fireball', specialName: '氣功波',
    super: { type: 'beam', hits: 4, dmg: 58, name: '龍魂烈波' },
    pal: { skin: '#f0b98a', skinDark: '#c98a5e', hair: '#241a16', outfit: '#d63b2f', outfit2: '#2b3f8c', accent: '#ffd34d', shoe: '#1b1b24' },
    hair: 'band', accessory: 'band',
    tips: '中距離用氣功波逼對手跳，再用昇拳迎擊。',
  },
  {
    id: 'mei', level: 2, name: '美', en: 'MEI', title: '霓虹舞姬',
    style: '速度型 · 連段壓制',
    hp: 950, speed: 212, jump: 500, scale: 0.94, weight: 0.9,
    special: 'spin', specialName: '旋風連腿',
    super: { type: 'rush', hits: 6, dmg: 44, name: '蝶影亂舞' },
    pal: { skin: '#f7c9a3', skinDark: '#d0996f', hair: '#3a1d2e', outfit: '#b64bd6', outfit2: '#2a2f4a', accent: '#ff6ec7', shoe: '#f7f2ff' },
    hair: 'ponytail', accessory: null,
    tips: '刺拳接旋風腿是她的核心連段，貼身時最強。',
  },
  {
    id: 'tank', unlockWave: 10, level: 7, name: '鐵山', en: 'TANK', title: '碼頭巨獸',
    style: '力量型 · 投摔與霸體',
    hp: 1150, speed: 150, jump: 420, scale: 1.16, weight: 1.35,
    special: 'grab', specialName: '鋼鐵擒抱',
    super: { type: 'slam', hits: 2, dmg: 150, name: '崩山重擊' },
    pal: { skin: '#c98b5e', skinDark: '#a06840', hair: '#241a12', outfit: '#e0a526', outfit2: '#3d5a3d', accent: '#ff8a3d', shoe: '#2b2118' },
    hair: 'bald', accessory: null,
    tips: '特殊技是霸體投摔，對手防禦時也能硬吃。',
  },
  {
    id: 'kage', unlockWave: 5, level: 6, name: '影', en: 'KAGE', title: '暗巷忍者',
    style: '奇襲型 · 瞬移斬擊',
    hp: 950, speed: 205, jump: 490, scale: 0.96, weight: 0.92,
    special: 'teleport', specialName: '瞬影斬',
    super: { type: 'rush', hits: 7, dmg: 40, name: '百裂影刃' },
    pal: { skin: '#d9a37a', skinDark: '#a97a55', hair: '#14121a', outfit: '#1d2433', outfit2: '#101018', accent: '#e33b3b', shoe: '#0c0c12' },
    hair: 'ninja', accessory: 'mask',
    tips: '瞬影斬會穿到對手背後，是破防的關鍵。',
  },
  {
    id: 'sora', unlockWave: 3, level: 3, name: '空', en: 'SORA', title: '白道場繼承人',
    style: '對空型 · 昇龍反擊',
    hp: 1000, speed: 190, jump: 495, scale: 0.97, weight: 0.95,
    special: 'uppercut', specialName: '昇龍腳',
    super: { type: 'rush', hits: 5, dmg: 52, name: '天翔連腳' },
    pal: { skin: '#f6cdaa', skinDark: '#cf9c72', hair: '#1e1a2e', outfit: '#eef2f7', outfit2: '#c9d4e2', accent: '#3c6fd1', shoe: '#e8e8f0' },
    hair: 'bun', accessory: null,
    tips: '昇龍腳起手無敵，專治愛跳的對手。',
  },
  {
    id: 'bolt', unlockWave: 5, level: 5, name: '電', en: 'BOLT', title: '街舞電流',
    style: '突進型 · 高速貼身',
    hp: 980, speed: 208, jump: 480, scale: 0.95, weight: 0.9,
    special: 'dash', specialName: '電光突進',
    super: { type: 'rush', hits: 8, dmg: 36, name: '十萬伏特連打' },
    pal: { skin: '#a8693f', skinDark: '#7d4a2a', hair: '#1b2a2a', outfit: '#17c9a0', outfit2: '#22303f', accent: '#ffe94d', shoe: '#f2f2f2' },
    hair: 'afro', accessory: 'phones',
    tips: '電光突進能穿過氣功波，用來貼近對手。',
  },
  {
    id: 'razor', unlockWave: 3, level: 4, name: '刃', en: 'RAZOR', title: '龐克剃刀',
    style: '牽制型 · 低空刃波',
    special: 'lowwave', specialName: '剃刀波',
    hp: 960, speed: 196, jump: 470, scale: 0.98, weight: 0.94,
    super: { type: 'rush', hits: 6, dmg: 46, name: '剃刀風暴' },
    pal: { skin: '#f2c6a0', skinDark: '#c99572', hair: '#ff4d8d', outfit: '#2a2430', outfit2: '#14121a', accent: '#ff4d8d', shoe: '#3a2a3a' },
    hair: 'mohawk', accessory: 'studs',
    tips: '剃刀波貼地飛行，對手必須蹲下防禦。',
  },
  {
    id: 'xuan', unlockWave: 10, level: 8, name: '玄', en: 'XUAN', title: '太極宗師',
    style: '反擊型 · 氣勁掌',
    special: 'palm', specialName: '氣勁掌',
    super: { type: 'beam', hits: 3, dmg: 76, name: '太極崩氣' },
    hp: 1050, speed: 162, jump: 430, scale: 1.05, weight: 1.15,
    pal: { skin: '#d9b184', skinDark: '#a98259', hair: '#d5dbe3', outfit: '#6b7f6a', outfit2: '#4b5a4c', accent: '#e0c060', shoe: '#3d3a2f' },
    hair: 'topknot', accessory: 'beard',
    tips: '氣勁掌慢但判定大，適合封鎖對手前進。',
  },
  {
    id: 'hono', unlockWave: 15, level: 9, name: '焰', en: 'HONO', title: '烈火拳聖',
    style: '壓制型 · 高速火球',
    special: 'flame', specialName: '爆炎彈',
    super: { type: 'beam', hits: 5, dmg: 60, name: '炎龍滅世' },
    hp: 1020, speed: 186, jump: 480, scale: 1.0, weight: 1.0,
    pal: { skin: '#e7a577', skinDark: '#b97a50', hair: '#ff6a2d', outfit: '#e8452c', outfit2: '#2a1a1a', accent: '#ffd34d', shoe: '#2a1a1a' },
    hair: 'spiky', accessory: null,
    tips: '爆炎彈速度快、傷害高，逼近後用連段收尾。',
  },
  {
    id: 'shimo', unlockWave: 15, level: 10, name: '霜', en: 'SHIMO', title: '冰雪舞姬',
    style: '控場型 · 冰晶牽制',
    special: 'frost', specialName: '冰晶彈',
    super: { type: 'beam', hits: 4, dmg: 70, name: '絕對零度' },
    hp: 980, speed: 200, jump: 495, scale: 0.95, weight: 0.9,
    pal: { skin: '#f4d9c4', skinDark: '#cba68c', hair: '#bfe6ff', outfit: '#4a8fd6', outfit2: '#e8f4ff', accent: '#9af0ff', shoe: '#e8f4ff' },
    hair: 'long', accessory: null,
    tips: '冰晶彈又大又重，適合封住對手的走位。',
  },
  {
    id: 'raiga', unlockWave: 20, level: 11, name: '雷牙', en: 'RAIGA', title: '雷霆狂犬',
    style: '突襲型 · 閃電連打',
    special: 'thunder', specialName: '落雷衝',
    super: { type: 'rush', hits: 9, dmg: 36, name: '千雷亂舞' },
    hp: 1000, speed: 216, jump: 500, scale: 0.97, weight: 0.95,
    pal: { skin: '#d9a37a', skinDark: '#a97a55', hair: '#f6e04a', outfit: '#6a3fc8', outfit2: '#1e1638', accent: '#f6e04a', shoe: '#1e1638' },
    hair: 'spiky', accessory: 'studs',
    tips: '落雷衝衝得最遠，衝完直接接連段。',
  },
  {
    id: 'oni', unlockWave: 20, level: 12, name: '鬼丸', en: 'ONIMARU', title: '修羅霸王',
    style: '力量型 · 破防擒抱',
    special: 'crush', specialName: '修羅碎',
    super: { type: 'slam', hits: 3, dmg: 130, name: '鬼神滅殺' },
    hp: 1180, speed: 158, jump: 430, scale: 1.14, weight: 1.4,
    pal: { skin: '#b9774f', skinDark: '#8c5233', hair: '#1a0f14', outfit: '#5b1f6e', outfit2: '#24122c', accent: '#ff4d4d', shoe: '#1a0f14' },
    hair: 'topknot', accessory: 'beard',
    tips: '修羅碎是霸體擒抱，傷害全場最高，但出手很慢。',
  },
];

// 依等級排序，選角畫面由低到高
NB.CHARS.sort((a, b) => a.level - b.level);

NB.chars = {};
NB.CHARS.forEach((c) => (NB.chars[c.id] = c));

/* ---------- 場地 ---------- */
NB.STAGES = [
  { id: 'alley', name: '霓虹後巷', en: 'NEON ALLEY', music: 'A' },
  { id: 'roof', name: '九龍天台', en: 'KOWLOON ROOFTOP', music: 'B' },
  { id: 'subway', name: '地鐵月台', en: 'MIDNIGHT PLATFORM', music: 'C' },
  { id: 'dock', name: '貨櫃碼頭', en: 'CONTAINER DOCKS', music: 'D' },
  { id: 'dojo', name: '白鶴道場', en: 'CRANE DOJO', music: 'E' },
  { id: 'market', name: '廟街夜市', en: 'NIGHT MARKET', music: 'F' },
];

/* ---------- 音階（chiptune） ---------- */
NB.SCALES = {
  A: [0, 3, 5, 7, 10, 12, 15],
  B: [0, 2, 3, 7, 9, 12, 14],
  C: [0, 2, 5, 7, 9, 10, 12],
  D: [0, 3, 5, 6, 7, 10, 12],
  E: [0, 2, 4, 5, 7, 9, 11],
  F: [0, 1, 5, 7, 8, 10, 12],
};

NB.DIFFICULTY = {
  easy: { react: 26, block: 0.16, aggro: 0.22, combo: 0.08, label: '新手' },
  normal: { react: 12, block: 0.5, aggro: 0.55, combo: 0.4, label: '普通' },
  hard: { react: 8, block: 0.72, aggro: 0.76, combo: 0.7, label: '高手' },
};
