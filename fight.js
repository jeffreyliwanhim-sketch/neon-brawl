/* =========================================================
   戰鬥系統：角色狀態機、判定、AI、回合流程
   ========================================================= */
NB.GRAVITY = 1850;

/* 特殊技參數 */
NB.SPECIALS = {
  fireball: { startup: 15, active: 4, recovery: 24, cooldown: 96, dmg: 70, kind: 'mid', projectile: { vx: 250, w: 22, h: 22, color: '#ffd34d', color2: '#ff6ec7', y: -74 } },
  lowwave: { startup: 13, active: 4, recovery: 26, cooldown: 92, dmg: 62, kind: 'low', projectile: { vx: 300, w: 26, h: 14, color: '#ff4d8d', color2: '#ffe0f0', y: -16 } },
  palm: { startup: 18, active: 5, recovery: 28, cooldown: 108, dmg: 88, kind: 'mid', projectile: { vx: 165, w: 34, h: 30, color: '#7af0d0', color2: '#ffffff', y: -70 } },
  spin: {
    startup: 9, active: 24, recovery: 14, cooldown: 84, dmg: 34, kind: 'mid', multi: 3,
    box: { x: 8, y: -92, w: 74, h: 76 }, kb: 2.4,
    projectile: { vx: 240, w: 18, h: 18, dmg: 30, color: '#ff6ec7', color2: '#ffe0f0', y: -72, spin: 0.5 },
  },
  uppercut: {
    startup: 6, active: 8, recovery: 26, cooldown: 80, dmg: 84, kind: 'mid', launch: true, invuln: 9,
    box: { x: 4, y: -118, w: 56, h: 92 }, kb: 3.2,
    projectile: { vx: 210, w: 26, h: 26, dmg: 34, color: '#ffffff', color2: '#7af0d0', y: -58 },
  },
  dash: {
    startup: 10, active: 12, recovery: 20, cooldown: 86, dmg: 74, kind: 'mid', advance: 330,
    box: { x: 10, y: -96, w: 66, h: 50 }, kb: 3.6,
    projectile: { vx: 350, w: 16, h: 16, dmg: 26, color: '#ffe14d', color2: '#8affff', y: -70 },
  },
  teleport: {
    startup: 8, active: 10, recovery: 22, cooldown: 74, dmg: 76, kind: 'mid', teleport: 200,
    box: { x: 6, y: -100, w: 64, h: 56 }, kb: 3.4,
    projectile: { vx: 330, w: 14, h: 14, dmg: 28, color: '#9b6bff', color2: '#ffffff', y: -64 },
  },
  flame: { startup: 12, active: 4, recovery: 22, cooldown: 84, dmg: 78, kind: 'mid', projectile: { vx: 330, w: 26, h: 24, color: '#ff7a2d', color2: '#ffe08a', y: -74 } },
  frost: { startup: 16, active: 5, recovery: 26, cooldown: 100, dmg: 92, kind: 'mid', projectile: { vx: 200, w: 36, h: 32, color: '#8fd8ff', color2: '#ffffff', y: -70 } },
  thunder: {
    startup: 8, active: 12, recovery: 18, cooldown: 82, dmg: 80, kind: 'mid', advance: 380,
    box: { x: 10, y: -96, w: 70, h: 50 }, kb: 3.8,
    projectile: { vx: 380, w: 16, h: 16, dmg: 28, color: '#c18cff', color2: '#fff7a8', y: -70 },
  },
  crush: {
    startup: 14, active: 5, recovery: 30, cooldown: 116, dmg: 130, kind: 'grab',
    box: { x: 6, y: -96, w: 58, h: 80 }, kb: 3.2, armor: true,
    projectile: { vx: 150, w: 34, h: 28, dmg: 34, kind: 'low', color: '#ff4d4d', color2: '#ffd34d', y: -18 },
  },
  grab: {
    startup: 14, active: 5, recovery: 30, cooldown: 120, dmg: 110, kind: 'grab',
    box: { x: 6, y: -96, w: 54, h: 76 }, kb: 3.0, armor: true,
    projectile: { vx: 150, w: 32, h: 26, dmg: 30, kind: 'low', color: '#ff8a3d', color2: '#ffd34d', y: -18 },
  },
};

NB.Fighter = class {
  constructor(def, side, isAI, x, facing) {
    this.def = def;
    this.side = side;
    this.isAI = isAI;
    this.x = x;
    this.y = NB.GROUND;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.maxHp = def.hp;
    this.hp = def.hp;
    this.hpShow = def.hp;
    this.hitCount = 0;                 // 已累積的打擊數（必殺技能量）
    this.superNeed = NB.superNeed(def); // 依角色等級決定需要幾擊
    this.shieldT = 0;                  // 防護球剩餘幀
    this.shieldCd = 0;                 // 防護球冷卻剩餘幀
    this.shieldBuf = 0;                // 按鍵緩衝（避開 hitstop 吃掉輸入）
    this.shieldFlash = 0;              // 被打中時的閃光
    this.shieldDeny = 0;               // 冷卻中硬按的提示
    this.state = 'idle';
    this.stateT = 0;
    this.animTime = Math.random() * 10;
    this.moveKey = null;
    this.move = null;
    this.hitDone = false;
    this.moveConnected = false;
    this.combo = 0;
    this.comboShow = 0;
    this.guard = false;
    this.crouching = false;
    this.airborne = false;
    this.hitFlash = 0;
    this.hitstop = 0;
    this.stun = 0;
    this.invuln = 0;
    this.parryT = 0;
    this.throwT = 0;
    this.specialCd = 0;
    this.specialCdMax = 90;
    this.cdDeny = 0;
    this.superHits = 0;
    this.superTimer = 0;
    this.landLag = 0;
    this.ctrl = { left: false, right: false, up: false, down: false, LP: false, LK: false, SP: false, SUPER: false, SHIELD: false };
    this.hold = {};
    this.edge = {};
    this.buffer = null;
    this.bufferT = 0;
    this.afterimage = 0;
    this.ai = { mode: 'wait', timer: 0, block: 0, level: 'normal' };
    this.hurtCombo = 0;
    this.roundWins = 0;
  }

  setControl(c) {
    const prev = this.ctrl;
    this.edge = {};
    for (const k in this.ctrl) {
      this.edge[k] = !!c[k] && !prev[k];
    }
    this.ctrl = { left: !!c.left, right: !!c.right, up: !!c.up, down: !!c.down, LP: !!c.LP, LK: !!c.LK, SP: !!c.SP, SUPER: !!c.SUPER, SHIELD: !!c.SHIELD };
    if (this.edge.SHIELD) this.shieldBuf = 8;
  }

  /* 0–100 的百分比（相容舊的 HUD / AI 寫法），實際由 hitCount 換算 */
  get meter() { return Math.min(100, (this.hitCount / this.superNeed) * 100); }
  set meter(v) { this.hitCount = Math.max(0, Math.min(this.superNeed, Math.round((v / 100) * this.superNeed))); }
  get superReady() { return this.hitCount >= this.superNeed; }

  canAct() {
    return !this.airborne && ['idle', 'walk', 'crouch', 'block'].includes(this.state) && this.stun <= 0;
  }

  resetRound(x, facing) {
    this.x = x;
    this.y = NB.GROUND;
    this.vx = this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.hpShow = this.maxHp;
    this.state = 'idle';
    this.stateT = 0;
    this.combo = 0;
    this.stun = 0;
    this.hitstop = 0;
    this.hitFlash = 0;
    this.invuln = 0;
    this.parryT = 0;
    this.specialCd = 0;
    this.specialCdMax = 90;
    this.cdDeny = 0;
    this.shieldT = 0;
    this.shieldCd = 0;
    this.shieldBuf = 0;
    this.shieldFlash = 0;
    this.shieldDeny = 0;
    this.guard = false;
    this.crouching = false;
    this.airborne = false;
    this.superHits = 0;
    this.startSuperFlag = false;
  }

  /* 被打飛／被摔：預設（NB.KNOCKDOWN=false）只飛起來、落地後很快就能動，不會趴在地上 */
  knock(vx, vy, stun) {
    this.airborne = true;
    this.vx = vx;
    this.vy = vy;
    this.stateT = 0;
    if (NB.KNOCKDOWN) {
      this.state = 'knockdown';
      this.stun = stun;
    } else {
      this.state = 'hitstun';
      this.stun = Math.ceil((2 * Math.abs(vy)) / NB.GRAVITY * 60) + 4;   // 剛好蓋過滯空時間
    }
  }

  /* 打中對手一次 → 必殺技累積 1 擊（被擋、被防護球擋下不算） */
  registerHit() {
    if (this.hitCount >= this.superNeed) return;
    this.hitCount++;
    if (this.hitCount >= this.superNeed) {
      NB.Audio.sfx('ready');
      NB.Draw.FX.spark(this.x, this.y - 70 * this.def.scale, '#ffd34d', 16, 3);
    }
  }

  /* ---------- 防護球 ---------- */
  canShield() {
    if (this.state === 'blockstun') return true;   // 被壓著防禦時可以直接撐開，擺脫壓制
    return ['idle', 'walk', 'crouch', 'block', 'jump'].includes(this.state) && this.stun <= 0;
  }

  startShield() {
    this.shieldT = NB.SHIELD.duration;
    this.shieldFlash = 0;
    NB.Audio.sfx('shield');
    NB.Draw.FX.spark(this.x, this.y - 60 * this.def.scale, '#7af0ff', 12, 2.6);
  }

  endShield() {
    this.shieldT = 0;
    this.shieldCd = NB.SHIELD.cooldown;
    NB.Audio.sfx('shieldoff');
  }

  /* 處理一次防護球按鍵；回傳 true 代表這次按鍵已用掉（成功或被冷卻擋下） */
  trySetShield() {
    if (this.shieldT > 0) { this.endShield(); return true; }       // 開著時再按＝提前收起
    if (!this.canShield()) return false;                           // 狀態不允許，留在緩衝裡等一下
    if (this.shieldCd > 0) {
      if (this.shieldDeny <= 0) { this.shieldDeny = 10; NB.Audio.sfx('ui'); }
      return true;
    }
    this.startShield();
    return true;
  }

  startMove(key, move) {
    this.state = 'attack';
    this.stateT = 0;
    this.moveKey = key;
    this.move = move;
    this.hitDone = false;
    this.moveConnected = false;
    this.animTime = 0;
    this.afterimage = 0;
    this.lastMulti = -1;
  }

  startSpecial() {
    const sp = NB.SPECIALS[this.def.special];
    this.startMove('SP', Object.assign({}, NB.MOVES.SP, sp, { name: this.def.specialName }));
    this.specialCd = sp.cooldown || 90;
    this.specialCdMax = this.specialCd;
    this.invuln = sp.invuln || 0;
    this.afterimage = 10;
    NB.Audio.sfx('special');
    if (sp.projectile) this.spawnProjectile(sp);
    if (sp.teleport) this.teleportT = 0;
    if (sp.grab) this.grabT = 0;
  }

  spawnProjectile(sp) {
    const p = sp.projectile;
    NB.Fight.projectiles.push({
      x: this.x + this.facing * 40 * this.def.scale,
      y: this.y + p.y * this.def.scale,
      vx: this.facing * p.vx,
      w: p.w, h: p.h, dmg: p.dmg || sp.dmg, kind: p.kind || sp.kind,
      owner: this.side, life: 170, t: 0,
      color: p.color, color2: p.color2,
    });
  }

  startSuper() {
    this.meter = 0;
    this.state = 'super';
    this.stateT = 0;
    this.superHits = this.def.super.hits;
    this.superTimer = 0;
    this.nextSuperHit = 26;
    this.invuln = 26;
    this.hitDone = false;
    NB.Draw.FX.flash = 1;
    NB.Draw.FX.slow = 0.5;
    NB.Draw.FX.shake = 7;
    NB.Audio.sfx('super');
  }

  /* ------------ 每幀更新 ------------ */
  update(dt, opp) {
    const fr = dt * 60;

    if (this.hitFlash > 0) this.hitFlash -= fr;

    // 防護球計時：放在 hitstop 之前，打擊停頓不會把 5 秒拖長
    if (this.shieldFlash > 0) this.shieldFlash -= fr;
    if (this.shieldDeny > 0) this.shieldDeny -= fr;
    if (this.shieldT > 0) {
      this.shieldT -= fr;
      if (this.shieldT <= 0) this.endShield();
    } else if (this.shieldCd > 0) {
      this.shieldCd -= fr;
    }
    if (this.shieldBuf > 0) {
      this.shieldBuf -= fr;
      if (this.trySetShield()) this.shieldBuf = 0;
    }

    if (this.hitstop > 0) {
      this.hitstop -= fr;
      return;
    }

    this.animTime += dt;
    this.stateT += fr;
    if (this.stun > 0) this.stun -= fr;
    if (this.invuln > 0) this.invuln -= fr;
    if (this.parryT > 0) this.parryT -= fr;
    if (this.specialCd > 0) this.specialCd -= fr;
    if (this.cdDeny > 0) this.cdDeny -= fr;
    if (this.bufferT > 0) this.bufferT -= fr;
    if (this.afterimage > 0) this.afterimage -= fr;
    if (this.comboShow > 0) this.comboShow -= fr;

    // 面向
    if (!this.airborne && this.state !== 'attack' && this.state !== 'super' && this.state !== 'hitstun' && this.state !== 'knockdown' && this.state !== 'ko' && this.state !== 'throw' && this.state !== 'thrown') {
      this.facing = opp.x >= this.x ? 1 : -1;
    }

    // 重力
    if (this.airborne) {
      this.vy += NB.GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= NB.GROUND) {
        this.y = NB.GROUND;
        this.airborne = false;
        this.vy = 0;
        if (this.state === 'hitstun') {
          this.vx *= 0.3;
          NB.Draw.FX.dust(this.x, NB.GROUND, this.facing);
          if (NB.KNOCKDOWN) {
            this.state = 'knockdown';
            this.stateT = 0;
          } else {
            this.stun = Math.min(this.stun, 6);   // 落地只留一點點硬直就能動
          }
        } else if (this.state === 'attack') {
          this.state = 'idle';
          this.stateT = 0;
          this.move = null;
        } else if (this.state === 'ko') {
          this.state = 'ko';
          this.stateT = 0;
        } else {
          this.state = 'idle';
          this.stateT = 0;
          NB.Audio.sfx('land');
          NB.Draw.FX.dust(this.x, NB.GROUND, this.facing);
        }
      }
    }

    // 水平移動（摩擦）
    this.x += this.vx * dt;
    if (!this.airborne) this.vx *= Math.pow(0.82, fr);
    else this.vx *= Math.pow(0.985, fr);

    // 邊界
    const minX = 34, maxX = NB.W - 34;
    if (this.x < minX) { this.x = minX; this.vx = Math.max(0, this.vx); }
    if (this.x > maxX) { this.x = maxX; this.vx = Math.min(0, this.vx); }

    // 推擠
    const dx = this.x - opp.x;
    const minDist = 46 * ((this.def.scale + opp.def.scale) / 2);
    if (Math.abs(dx) < minDist && this.state !== 'thrown' && opp.state !== 'thrown') {
      const push = (minDist - Math.abs(dx)) / 2;
      const dir = dx >= 0 ? 1 : -1;
      this.x += dir * push;
      opp.x -= dir * push;
    }

    this.tickState(dt, fr, opp);
  }

  tickState(dt, fr, opp) {
    const c = this.ctrl;
    switch (this.state) {
      case 'idle':
      case 'walk':
      case 'crouch':
      case 'block': {
        // 防禦姿態
        const back = this.facing > 0 ? c.left : c.right;
        this.crouching = !!c.down;
        this.guard = back && !this.airborne;
        if (this.guard && this.parryT <= 0 && !this.prevGuard) this.parryT = 9;
        this.prevGuard = this.guard;

        if (this.landLag > 0) { this.landLag -= fr; break; }

        // 招式輸入
        if (this.tryAttack(opp)) break;

        // 跳
        if (c.up && !this.airborne) {
          this.airborne = true;
          this.vy = -this.def.jump * 1.32;
          this.vx = (c.right ? 1 : c.left ? -1 : 0) * this.def.speed * 0.92;
          this.state = 'jump';
          this.stateT = 0;
          NB.Audio.sfx('jump');
          NB.Draw.FX.dust(this.x, NB.GROUND, this.facing);
          break;
        }

        // 移動
        let mv = 0;
        if (!this.crouching) {
          if (c.left) mv -= 1;
          if (c.right) mv += 1;
        }
        if (mv !== 0) {
          const sp = this.def.speed * (this.guard ? 0.62 : 1) * (this.crouching ? 0 : 1);
          this.vx = mv * sp;
          this.state = 'walk';
        } else {
          this.state = this.crouching ? 'crouch' : 'idle';
        }
        break;
      }

      case 'jump': {
        // 空中攻擊
        if (this.shieldT > 0 && !NB.SHIELD.allowAttack) break;
        if (this.edge.LP) this.startMove('JP', NB.MOVES.JP);
        else if (this.edge.LK) this.startMove('JK', NB.MOVES.JK);
        break;
      }

      case 'attack': {
        const mv = this.move;
        if (!mv) { this.state = 'idle'; break; }
        const t = this.stateT;
        const activeStart = mv.startup;
        const activeEnd = mv.startup + mv.active;

        // 位移型
        if (mv.advance && t === activeStart) this.vx = this.facing * mv.advance;
        if (mv.teleport && t === activeStart && Math.abs(opp.x - this.x) < 240) {
          const behind = opp.x - this.facing * 46;
          this.x = Math.max(40, Math.min(NB.W - 40, behind));
          this.facing = opp.x >= this.x ? 1 : -1;
          NB.Draw.FX.dust(this.x, this.y, -this.facing);
          this.afterimage = 8;
        }

        // 連段取消：命中／被擋後可接下一招
        if (this.moveConnected && t >= mv.startup + mv.active - 1 && mv.chain) {
          if (mv.chain.includes('SP') && this.edge.SP && this.specialCd <= 0) {
            this.startSpecial();
            return;
          }
          if (mv.chain.includes('LK') && this.edge.LK) {
            this.startMove('LK', NB.MOVES.LK);
            return;
          }
          if (mv.chain.includes('LP') && this.edge.LP) {
            this.startMove(this.crouching ? 'CR_LP' : 'LP', this.crouching ? NB.MOVES.CR_LP : NB.MOVES.LP);
            return;
          }
        }

        if (mv.multi) {
          const span = (activeEnd - activeStart) / mv.multi;
          const idx = Math.floor((t - activeStart) / span);
          if (t >= activeStart && idx >= 0 && idx < mv.multi) {
            if (this.lastMulti !== idx) { this.hitDone = false; this.lastMulti = idx; }
          }
        }

        const total = mv.startup + mv.active + mv.recovery;
        if (t >= total) {
          this.state = this.airborne ? 'jump' : 'idle';
          this.move = null;
          this.stateT = 0;
        }
        break;
      }

      case 'blockstun':
        if (this.stun <= 0) { this.state = 'idle'; this.stateT = 0; }
        break;

      case 'hitstun':
        if (this.stun <= 0) {
          this.state = 'idle';
          this.stateT = 0;
          this.hurtCombo = 0;
        }
        break;

      case 'knockdown':
        if (this.stateT > 52) {
          this.state = 'getup';
          this.stateT = 0;
          this.invuln = 14;
        }
        break;

      case 'getup':
        if (this.stateT > 18) { this.state = 'idle'; this.stateT = 0; }
        break;

      case 'throw': {
        this.throwT += fr;
        if (this.throwT > 10 && this.throwT < 22) {
          if (opp.state === 'thrown' && !this.throwDone) {
            this.throwDone = true;
            const dmg = 120;
            opp.hp = Math.max(0, opp.hp - dmg);
            opp.knock(this.facing * 250, -320, 40);
            opp.hitFlash = 8;
            this.registerHit();
            NB.Draw.FX.spark(opp.x, opp.y - 60, '#ffe94d', 14, 3);
            NB.Draw.FX.text(opp.x, opp.y - 110, String(dmg), '#ffd34d');
            NB.Audio.sfx('hitheavy');
            NB.Draw.FX.shake = 8;
            this.combo = 1;
            this.comboShow = 90;
          }
        }
        if (this.throwT > 30) { this.state = 'idle'; this.stateT = 0; this.throwT = 0; this.throwDone = false; }
        break;
      }

      case 'thrown':
        if (!this.airborne) { this.state = NB.KNOCKDOWN ? 'knockdown' : 'idle'; this.stateT = 0; }
        break;

      case 'super': {
        this.tickSuper(fr, opp);
        break;
      }

      case 'ko':
        if (!this.airborne && this.stateT < 200) this.stateT += 0;
        break;
    }

    // 緩衝輸入
    if (this.bufferT <= 0) this.buffer = null;
  }

  tickSuper(fr, opp) {
    this.superTimer += fr;
    const t = this.superTimer;
    const sup = this.def.super;
    const inRange = Math.abs(opp.x - this.x) < 160 && Math.abs(opp.y - this.y) < 130;

    if (t < 26) {
      // 集氣：對手被吸引
      if (inRange && opp.state !== 'ko') {
        opp.x += (this.x + this.facing * 44 - opp.x) * 0.06 * fr;
      }
      NB.Draw.FX.spark(this.x + this.facing * 20, this.y - 60, '#ffe94d', 3, 1.6);
    } else if (this.superHits > 0 && inRange && opp.state !== 'ko') {
      // 每 7 幀一下
      if (t > this.nextSuperHit) {
        this.nextSuperHit = (this.nextSuperHit || 26) + 7;
        this.superHits--;
        if (opp.shieldT > 0) {
          // 防護球吃下必殺技：不扣血、不倒地
          opp.shieldFlash = 8;
          this.hitstop = 2;
          NB.Draw.FX.spark(opp.x + (Math.random() - 0.5) * 30, opp.y - 60 * opp.def.scale - Math.random() * 30, '#7af0ff', 10, 3);
          NB.Audio.sfx('shieldhit');
        } else {
          const blocked = opp.guard;
          const dmg = Math.round(sup.dmg * (blocked ? 0.32 : 1) * (this.isAI ? NB.AI_DAMAGE : 1));
          opp.hp = Math.max(0, opp.hp - dmg);
          opp.hitFlash = 6;
          opp.hitstop = 4;
          this.hitstop = 4;
          opp.stun = 12;
          if (!blocked) {
            opp.state = 'hitstun';
            opp.stateT = 0;
            opp.vx = this.facing * 60;
          }
          NB.Draw.FX.spark(opp.x + (Math.random() - 0.5) * 30, opp.y - 60 - Math.random() * 40, sup.type === 'beam' ? '#7af0d0' : '#ffd34d', 12, 3.4);
          NB.Draw.FX.text(opp.x, opp.y - 100, String(dmg), '#ffe94d');
          NB.Audio.sfx('hitheavy');
          if (this.superHits === 0) {
            opp.knock(this.facing * 300, -380, 40);
            NB.Draw.FX.boom(opp.x, opp.y - 60);
          }
        }
      }
    }

    if (t > 26 + 7 * this.def.super.hits + 26) {
      this.state = 'idle';
      this.stateT = 0;
      this.nextSuperHit = 0;
    }
  }

  tryAttack(opp) {
    const c = this.ctrl, e = this.edge;
    // 防護球開著時不能出招（NB.SHIELD.allowAttack 可改）
    if (this.shieldT > 0 && !NB.SHIELD.allowAttack) return false;
    const both = (c.LP && c.LK) && (this.edge.LP || this.edge.LK || this.edge.throw);

    if (both && Math.abs(opp.x - this.x) < 70 && !this.airborne && opp.shieldT <= 0) {
      this.tryThrow(opp);
      return true;
    }
    if (e.SUPER && this.superReady && !this.airborne) {
      this.startSuper();
      return true;
    }
    if (e.SP && !this.airborne) {
      if (this.specialCd <= 0) {
        this.startSpecial();
      } else if (this.cdDeny <= 0) {
        this.cdDeny = 10;   // 技仍在冷卻，給一點提示
        NB.Audio.sfx('ui');
      }
      return true;
    }
    if (e.LP) {
      if (this.crouching) this.startMove('CR_LP', NB.MOVES.CR_LP);
      else this.startMove('LP', NB.MOVES.LP);
      return true;
    }
    if (e.LK) {
      if (this.crouching) this.startMove('SWEEP', NB.MOVES.SWEEP);
      else this.startMove('LK', NB.MOVES.LK);
      return true;
    }
    return false;
  }

  tryThrow(opp) {
    this.state = 'throw';
    this.stateT = 0;
    this.throwT = 0;
    this.throwDone = false;
    opp.state = 'thrown';
    opp.stateT = 0;
    opp.vx = 0;
    opp.vy = 0;
    opp.airborne = false;
    opp.hitstop = 0;
    NB.Audio.sfx('block');
    NB.Draw.FX.dust(this.x, this.y, this.facing);
  }

  tryCancel(nextKey) {
    if (this.state !== 'attack' || !this.moveConnected) return false;
    const mv = this.move;
    if (!mv || !mv.chain || !mv.chain.includes(nextKey)) return false;
    if (this.stateT < mv.startup + mv.active - 2) return false;
    return true;
  }

  isHittable() {
    return this.state !== 'ko' && this.invuln <= 0;
  }
};

/* ================= 戰鬥管理器 ================= */
NB.Fight = {
  fighters: [],
  projectiles: [],
  mode: 'arcade',
  difficulty: 'normal',
  stage: NB.STAGES[0],
  round: 1,
  phase: 'intro',
  phaseT: 0,
  timer: NB.ROUND_TIME * 60,
  winner: null,
  matchOver: false,
  survivalWave: 1,
  score: 0,
  banner: '',
  bannerSub: '',

  init(opts) {
    this.mode = opts.mode || 'arcade';
    this.difficulty = opts.difficulty || 'normal';
    this.stage = opts.stage || NB.STAGES[0];
    this.round = 1;
    this.phase = 'intro';
    this.phaseT = 0;
    this.timer = NB.ROUND_TIME * 60;
    this.matchOver = false;
    this.winner = null;
    this.projectiles = [];
    this.survivalWave = 1;
    this.score = 0;
    this.coinsEarned = 0;
    NB.Draw.FX.clear();

    const p1def = opts.p1;
    const p2def = opts.p2;
    this.fighters = [
      new NB.Fighter(p1def, 0, false, 220, 1),
      new NB.Fighter(p2def, 1, true, 420, -1),
    ];
    this.fighters[0].roundWins = 0;
    this.fighters[1].roundWins = 0;
    this.fighters[0].meter = opts.p1Meter || 0;
    this.startRound(true);
  },

  startRound(first) {
    const [a, b] = this.fighters;
    a.resetRound(200, 1);
    b.resetRound(440, -1);
    this.projectiles = [];
    this.timer = NB.ROUND_TIME * 60;
    this.phase = 'intro';
    this.phaseT = 0;
    this.winner = null;
    this.banner = `ROUND ${this.round}`;
    this.bannerSub = this.round === 1 ? '準備' : '再戰';
    NB.Draw.FX.clear();
    NB.Audio.sfx('round');
  },

  /* ---------- 主更新 ---------- */
  update(dt) {
    const [a, b] = this.fighters;
    if (!a || !b) return;
    const fr = dt * 60;

    // 血條追趕
    for (const f of this.fighters) {
      if (f.hpShow > f.hp) f.hpShow = Math.max(f.hp, f.hpShow - 2.2 * fr);
      if (f.hpShow < f.hp) f.hpShow = f.hp;
    }

    if (this.phase === 'intro') {
      this.phaseT += fr;
      a.state = 'intro'; b.state = 'intro';
      this.banner = `ROUND ${this.round}`;
      if (this.phaseT > 100) {
        this.phase = 'fight';
        this.phaseT = 0;
        this.banner = 'FIGHT!';
        this.bannerSub = '';
        NB.Audio.sfx('bell');
        a.state = 'idle'; b.state = 'idle';
      }
      return;
    }

    if (this.phase === 'ko') {
      this.phaseT += fr;
      b.update(dt, a);
      a.update(dt, b);
      if (this.phaseT > 130) this.afterKO();
      return;
    }

    if (this.phase !== 'fight') return;

    this.phaseT += fr;
    this.timer -= fr;
    if (this.timer <= 0) {
      this.timer = 0;
      const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp;
      this.endRound(ra === rb ? null : ra > rb ? a : b, 'time');
      return;
    }

    // 輸入 / AI
    a.setControl(NB.Input.get(0));
    if (this.mode === 'versus') b.setControl(NB.Input.get(1));
    else if (this.mode === 'online') b.setControl(NB.Net && NB.Net.nextInput ? NB.Net.nextInput() : {});
    else b.setControl(this.aiControl(b, a, dt));

    a.update(dt, b);
    b.update(dt, a);

    this.resolveAttacks(a, b);
    this.resolveAttacks(b, a);
    this.updateProjectiles(dt);

    // 空振音
    if (a.state === 'attack' && a.stateT === a.move.startup + a.move.active && !a.moveConnected && !a.move.projectile) NB.Audio.sfx('whiff');
    if (b.state === 'attack' && b.stateT === b.move.startup + b.move.active && !b.moveConnected && !b.move.projectile) NB.Audio.sfx('whiff');

    // 體力歸零
    if (a.hp <= 0 || b.hp <= 0) {
      this.endRound(a.hp <= 0 ? b : a, 'ko');
    }
  },

  endRound(winner, reason) {
    if (this.phase === 'ko') return;
    const [a, b] = this.fighters;
    this.phase = 'ko';
    this.phaseT = 0;
    this.banner = winner ? 'K.O.' : 'TIME UP';
    const loser = winner === a ? b : a;
    const w = winner === a ? a : b;
    a.shieldT = 0; b.shieldT = 0;
    if (winner) {
      winner.roundWins++;
      if (loser.state !== 'ko') {
        loser.state = 'ko';
        loser.airborne = true;
        loser.vy = -260;
        loser.vx = winner.facing * 180;
        loser.stateT = 0;
        loser.hitFlash = 6;
      }
      w.state = 'win';
      w.stateT = 0;
      NB.Audio.sfx('ko');
      NB.Draw.FX.slow = 1.1;
      NB.Draw.FX.shake = 12;
    } else {
      NB.Audio.sfx('ko');
    }
    this.lastWinner = winner;
    this.lastReason = reason;
    NB.Draw.FX.text(NB.W / 2, 140, this.banner, '#ffe94d', true);
  },

  afterKO() {
    const [a, b] = this.fighters;
    if (this.mode === 'survival') {
      if (this.lastWinner === a) {
        this.survivalWave++;
        this.score += 1000 * this.survivalWave;
        if (NB.Progress) {
          NB.Progress.onWave(this.survivalWave - 1);
          NB.Progress.addCoins(NB.COIN_PER_WAVE);
        }
        this.coinsEarned += NB.COIN_PER_WAVE;
        a.roundWins = 0;
        this.round = this.survivalWave;
        // 補血 + 換對手
        const oldHp = a.hp;
        a.hp = Math.min(a.maxHp, a.hp + 320);
        const nextDef = NB.CHARS[Math.floor(Math.random() * NB.CHARS.length)];
        const keepMeter = a.meter;
        this.fighters[1] = new NB.Fighter(nextDef, 1, true, 440, -1);
        this.fighters[1].meter = Math.min(40, this.survivalWave * 5);
        this.startRound(false);
        a.hp = Math.min(a.maxHp, oldHp + 320);
        a.meter = keepMeter;
        this.banner = `第 ${this.survivalWave} 波`;
        this.bannerSub = nextDef.name;
        NB.Draw.FX.text(NB.W / 2, 110, `+${NB.COIN_PER_WAVE} COIN`, '#ffd34d', true);
        NB.Audio.sfx('coin');
        // 隨機換場地
        this.stage = NB.STAGES[Math.floor(Math.random() * NB.STAGES.length)];
        NB.Audio.startMusic(this.stage.music);
        return;
      }
      this.matchOver = true;
      this.phase = 'result';
      this.result = { win: false, score: this.score, wave: this.survivalWave };
      return;
    }

    if (a.roundWins >= 2 || b.roundWins >= 2) {
      this.matchOver = true;
      this.phase = 'result';
      this.result = { win: a.roundWins >= 2, score: 0 };
      return;
    }
    this.round++;
    // 換邊
    const ax = a.x;
    this.startRound(false);
    return;
  },

  /* ---------- 判定 ---------- */
  attackBox(f) {
    const mv = f.move;
    if (!mv || !mv.box) return null;
    const s = f.def.scale;
    const b = mv.box;
    const w = b.w * s, h = b.h * s;
    const x = f.facing > 0 ? f.x + b.x * s : f.x - (b.x + b.w) * s;
    return { x, y: f.y + b.y * s, w, h };
  },

  hurtBox(f) {
    const s = f.def.scale;
    const crouch = f.state === 'crouch' || f.crouching || f.state === 'knockdown' || f.state === 'ko';
    const h = (crouch ? 76 : 120) * s;
    return { x: f.x - 20 * s, y: f.y - h, w: 40 * s, h };
  },

  overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  },

  resolveAttacks(att, def) {
    if (att.state !== 'attack' || !att.move || att.hitDone) return;
    const mv = att.move;
    const t = att.stateT;
    if (t < mv.startup || t >= mv.startup + mv.active) return;

    if (mv.kind === 'grab') {
      if (Math.abs(att.x - def.x) < 66 && def.state !== 'ko') {
        att.hitDone = true;
        att.moveConnected = true;
        if (def.shieldT > 0) this.shieldBlock(att, def);
        else this.commandThrow(att, def, mv);
      }
      return;
    }

    const box = this.attackBox(att);
    if (!box) return;
    const hb = this.hurtBox(def);
    if (!this.overlap(box, hb)) return;

    att.hitDone = true;
    att.moveConnected = true;
    this.landHit(att, def, mv, false);
  },

  commandThrow(att, def, mv) {
    const dmg = Math.round(mv.dmg * (att.isAI ? NB.AI_DAMAGE : 1));
    def.hp = Math.max(0, def.hp - dmg);
    def.knock(att.facing * 280, -330, 40);
    def.hitFlash = 8;
    att.registerHit();
    att.combo = 1;
    att.comboShow = 90;
    NB.Audio.sfx('hitheavy');
    NB.Draw.FX.shake = 10;
    NB.Draw.FX.spark(def.x, def.y - 60, '#ff8a3d', 18, 3.6);
    NB.Draw.FX.text(def.x, def.y - 110, String(dmg), '#ff8a3d');
  },

  /* 防護球擋下攻擊：不扣血、不進硬直，攻擊方被輕輕彈開 */
  shieldBlock(att, def) {
    def.shieldFlash = 8;
    def.hitstop = Math.max(def.hitstop, 3);
    att.hitstop = Math.max(att.hitstop, 4);
    att.vx = -att.facing * 70;
    const dir = def.x >= att.x ? -1 : 1;   // 火花出現在球面朝向攻擊方的一側
    NB.Audio.sfx('shieldhit');
    NB.Draw.FX.spark(def.x + dir * 34 * def.def.scale, def.y - 62 * def.def.scale + (Math.random() - 0.5) * 30, '#7af0ff', 9, 2.8);
    NB.Draw.FX.shake = Math.max(NB.Draw.FX.shake, 2);
  },

  landHit(att, def, mv, isProj) {
    if (def.state === 'ko') return;
    if (def.shieldT > 0) { this.shieldBlock(att, def); return; }

    // 完美格擋
    if (def.parryT > 0 && def.guard && !isProj) {
      def.parryT = 0;
      def.hp = Math.max(0, def.hp - 2);
      att.stun = 26;
      att.state = 'hitstun';
      att.stateT = 0;
      att.hitFlash = 4;
      att.hitstop = 10;
      att.vx = -att.facing * 90;
      def.hitstop = 10;
      NB.Audio.sfx('parry');
      NB.Draw.FX.spark(def.x, def.y - 70, '#7af0d0', 20, 4);
      NB.Draw.FX.text(def.x, def.y - 120, 'PARRY!', '#7af0d0', true);
      NB.Draw.FX.flash = 0.45;
      NB.Draw.FX.shake = 6;
      return;
    }

    const lowOk = mv.kind !== 'low' || def.crouching;
    const highOk = mv.kind !== 'high' || !def.crouching;
    const blocked = def.guard && lowOk && highOk;

    if (blocked) {
      const chip = Math.max(1, Math.round(mv.dmg * 0.12));
      def.hp = Math.max(0, def.hp - chip);
      def.state = 'blockstun';
      def.stateT = 0;
      def.stun = mv.blockstun;
      def.vx = att.facing * 1.4 * 20;
      att.hitstop = 5;
      def.hitstop = 5;
      NB.Audio.sfx('block');
      NB.Draw.FX.spark(def.x - att.facing * 20, def.y - 70, '#9ad8ff', 7, 1.8);
      NB.Draw.FX.shake = Math.max(NB.Draw.FX.shake, 2.5);
      return;
    }

    // 命中
    att.combo = def.state === 'hitstun' || def.state === 'knockdown' ? att.combo + 1 : 1;
    att.comboShow = 100;
    const scale = Math.max(0.35, Math.pow(0.9, att.combo - 1));
    const dmg = Math.max(1, Math.round(mv.dmg * scale * (att.isAI ? NB.AI_DAMAGE : 1)));
    def.hp = Math.max(0, def.hp - dmg);
    def.hurtCombo = att.combo;

    att.registerHit();

    def.hitFlash = 4;
    def.hitstop = mv.hitstop || 6;
    att.hitstop = mv.hitstop || 6;
    def.invuln = 0;

    const dir = att.facing;
    if (mv.launch) {
      def.state = 'hitstun';
      def.airborne = true;
      def.vy = -430;
      def.vx = dir * 120;
      def.stun = mv.hitstun + 16;
      def.stateT = 0;
    } else if (mv.knockdown) {
      def.knock(dir * 190, -230, 40);
    } else if (def.airborne) {
      def.state = 'hitstun';
      def.stateT = 0;
      def.stun = mv.hitstun;
      def.vx = dir * (mv.kb || 3) * 26;
      def.vy = Math.min(def.vy, -60);
    } else {
      def.state = 'hitstun';
      def.stateT = 0;
      def.stun = mv.hitstun;
      def.vx = dir * (mv.kb || 3) * 40;
    }

    const heavy = mv.dmg >= 70;
    NB.Audio.sfx(heavy ? 'hitheavy' : mv.sfx || 'punch');
    NB.Draw.FX.spark(def.x + (Math.random() - 0.5) * 14, def.y - 66 - Math.random() * 26, heavy ? '#ffe94d' : '#fff2c0', heavy ? 16 : 10, heavy ? 3.6 : 2.6);
    NB.Draw.FX.shake = Math.max(NB.Draw.FX.shake, heavy ? 8 : 3.5);
    NB.Draw.FX.text(def.x + dir * 10, def.y - 110, String(dmg), heavy ? '#ff8a3d' : '#ffe94d');
    if (att.combo > 1) NB.Draw.FX.text(def.x - dir * 6, def.y - 136, `${att.combo} HIT`, '#ff6ec7');
  },

  updateProjectiles(dt) {
    const fr = dt * 60;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p) continue;   // 兩顆砲彈對撞時會一次移除兩個，下標可能已經超出範圍
      p.x += p.vx * dt;
      p.t += fr;
      p.life -= fr;
      if (p.life <= 0 || p.x < -30 || p.x > NB.W + 30) { this.projectiles.splice(i, 1); continue; }
      const target = this.fighters[1 - p.owner];
      const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
      const hb = this.hurtBox(target);
      if (this.overlap(box, hb) && target.state !== 'ko') {
        const att = this.fighters[p.owner];
        const mv = { dmg: p.dmg, kind: p.kind, hitstun: 18, blockstun: 12, kb: 3.4, meter: 6, hitstop: 7, sfx: 'special' };
        this.landHit(att, target, mv, true);
        NB.Draw.FX.spark(p.x, p.y, p.color, 12, 3);
        this.projectiles.splice(i, 1);
        continue;
      }
      // 互撞
      for (let j = i - 1; j >= 0; j--) {
        const q = this.projectiles[j];
        if (q.owner === p.owner) continue;
        if (Math.abs(q.x - p.x) < (p.w + q.w) * 0.6 && Math.abs(q.y - p.y) < (p.h + q.h) * 0.6) {
          NB.Draw.FX.spark((p.x + q.x) / 2, (p.y + q.y) / 2, '#ffffff', 16, 3.4);
          this.projectiles.splice(i, 1);
          this.projectiles.splice(j, 1);
          break;
        }
      }
    }
  },

  /* ---------- AI ---------- */
  aiControl(f, opp, dt) {
    const diff = NB.DIFFICULTY[this.difficulty] || NB.DIFFICULTY.normal;
    const c = { left: false, right: false, up: false, down: false, LP: false, LK: false, SP: false, SUPER: false, SHIELD: false };
    const dist = Math.abs(opp.x - f.x);
    const toward = opp.x > f.x ? 'right' : 'left';
    const away = opp.x > f.x ? 'left' : 'right';
    const L = NB.AI_LEVEL;
    const lvl = this.mode === 'survival' ? Math.min(L.survivalMax, L.survivalBase + this.survivalWave * L.survivalPerWave) : (L[this.difficulty] || L.normal);

    f.ai.timer -= dt * 60;
    if (f.ai.timer <= 0) {
      f.ai.timer = (diff.react * 3) * (0.7 + Math.random() * 0.8);
      const r = Math.random();
      const danger = opp.state === 'attack' && opp.stateT < opp.move.startup + opp.move.active + 4;
      if (danger && dist < 120 && f.shieldT <= 0 && f.shieldCd <= 0 && Math.random() < 0.12 * lvl) {
        f.ai.mode = 'shield';
      } else if (danger && dist < 120 && Math.random() < diff.block * lvl) {
        f.ai.mode = 'block';
      } else if (opp.airborne && dist < 110 && Math.random() < 0.55 * lvl) {
        f.ai.mode = 'antiair';
      } else if (f.meter >= 100 && dist < 110 && Math.random() < 0.5 * lvl) {
        f.ai.mode = 'super';
      } else if (dist > 230) {
        f.ai.mode = r < 0.4 ? 'special' : r < 0.8 ? 'approach' : 'wait';
      } else if (dist > 110) {
        f.ai.mode = r < 0.55 ? 'approach' : r < 0.75 ? 'special' : r < 0.9 ? 'dash' : 'wait';
      } else {
        f.ai.mode = r < 0.35 ? 'attack' : r < 0.55 ? 'throw' : r < 0.72 ? 'block' : r < 0.86 ? 'retreat' : 'attack';
      }
      if (Math.random() > diff.aggro * lvl) f.ai.mode = Math.random() < 0.5 ? 'wait' : 'block';
    }

    const m = f.ai.mode;
    if (m === 'approach') c[toward] = true;
    else if (m === 'retreat') c[away] = true;
    else if (m === 'wait') {
      if (Math.random() < 0.02) c[toward] = true;
    } else if (m === 'block') {
      c[away] = true;
      if (opp.state === 'attack' && opp.move && opp.move.kind === 'low') c.down = true;
    } else if (m === 'antiair') {
      if (dist > 80) c[toward] = true;
      if (dist < 100 && Math.random() < 0.2) c.SP = true;
    } else if (m === 'special') {
      if (Math.random() < 0.3) c.SP = true;
      if (f.state === 'idle' && dist > 160) c[toward] = true;
    } else if (m === 'dash') {
      c[toward] = true;
      if (dist < 140 && Math.random() < 0.12) c.SP = true;
    } else if (m === 'super') {
      if (dist > 90) c[toward] = true;
      if (Math.random() < 0.35) c.SUPER = true;
    } else if (m === 'attack') {
      if (dist > 62) c[toward] = true;
      if (dist < 78) {
        const r = Math.random();
        if (r < 0.4) c.LP = true;
        else if (r < 0.68) c.LK = true;
        else if (r < 0.8) c.down = true, c.LK = true;
        else if (r < 0.9) c.SP = true;
      }
    } else if (m === 'throw') {
      if (dist > 52) c[toward] = true;
      else if (Math.random() < 0.2) { c.LP = true; c.LK = true; }
    } else if (m === 'shield') {
      c.SHIELD = true;
    }

    // 防護球開著卻沒有威脅時，AI 會提前收起，不會傻傻撐滿 5 秒
    if (f.shieldT > 0 && f.shieldT < NB.SHIELD.duration - 90) {
      const threat = opp.state === 'attack' || this.projectiles.some((q) => q.owner !== f.side && Math.abs(q.x - f.x) < 150);
      if (!threat && Math.random() < 0.05) c.SHIELD = true;
    }

    if (f.state === 'jump' && dist < 90 && Math.random() < 0.08) c.LK = true;
    if (m === 'approach' && dist < 70 && Math.random() < 0.1) c.LP = true;
    return c;
  },
};
