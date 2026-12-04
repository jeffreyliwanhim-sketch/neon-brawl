/* =========================================================
   像素渲染層：角色、場地、特效
   ========================================================= */
NB.Draw = (function () {
  const W = NB.W, H = NB.H, G = NB.GROUND;

  function px(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function hash(i) {
    let x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function rot(x, y, deg) {
    const a = (deg * Math.PI) / 180;
    return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
  }

  /* ================= 姿態系統 ================= */
  const BASE = {
    hipY: -54, lean: 0, headX: 0, headY: 0,
    fhx: 17, fhy: -66, bhx: -15, bhy: -64,
    ffx: 16, ffy: 0, bfx: -15, bfy: 0,
    armBend: 1, legBend: 1, bodyRot: 0, scaleY: 1,
  };

  function p(o) { return Object.assign({}, BASE, o || {}); }

  /* 每個招式的關鍵影格： [進度, 覆寫值] */
  const POSE_LIB = {
    LP: [
      [0, p({})],
      [0.28, p({ fhx: 30, fhy: -78, lean: 4, bhx: -20 })],
      [0.48, p({ fhx: 64, fhy: -84, lean: 10, bhx: -24, ffx: 18 })],
      [0.68, p({ fhx: 58, fhy: -82, lean: 8 })],
      [1, p({})],
    ],
    LK: [
      [0, p({})],
      [0.34, p({ ffx: 26, ffy: -20, lean: -4, fhx: 12 })],
      [0.52, p({ ffx: 72, ffy: -58, lean: -12, fhx: 6, bhy: -80 })],
      [0.74, p({ ffx: 62, ffy: -46, lean: -8 })],
      [1, p({})],
    ],
    CR_LP: [
      [0, p({ hipY: -34, lean: 14, ffx: 22, bfx: -14, fhx: 16, fhy: -58 })],
      [0.3, p({ hipY: -34, lean: 16, ffx: 22, bfx: -14, fhx: 28, fhy: -62 })],
      [0.5, p({ hipY: -34, lean: 20, ffx: 24, bfx: -14, fhx: 62, fhy: -58 })],
      [1, p({ hipY: -34, lean: 14, ffx: 22, bfx: -14, fhx: 16, fhy: -58 })],
    ],
    SWEEP: [
      [0, p({ hipY: -40, lean: 16, ffx: 20, ffy: -8 })],
      [0.32, p({ hipY: -28, lean: 22, ffx: 34, ffy: -6, fhx: 10, fhy: -44 })],
      [0.52, p({ hipY: -22, lean: 30, ffx: 74, ffy: -4, bfx: -18, fhx: 6, fhy: -34 })],
      [0.78, p({ hipY: -26, lean: 26, ffx: 66, ffy: -6 })],
      [1, p({ hipY: -38, lean: 16, ffx: 24, ffy: -4 })],
    ],
    JP: [
      [0, p({ ffx: 8, ffy: -38, bfx: -10, bfy: -30, fhx: 24, fhy: -76, bhx: -18, bhy: -84 })],
      [0.4, p({ ffx: 26, ffy: -40, bfx: -4, bfy: -26, fhx: 46, fhy: -80, bhx: -22 })],
      [0.6, p({ ffx: 26, ffy: -40, fhx: 66, fhy: -74, bhx: -24 })],
      [1, p({ ffx: 8, ffy: -34, fhx: 26, fhy: -76 })],
    ],
    JK: [
      [0, p({ ffx: 8, ffy: -40, bfx: -12, bfy: -30, fhx: 20, fhy: -80 })],
      [0.35, p({ ffx: 34, ffy: -34, bfx: 8, bfy: -22, fhx: 10, fhy: -84, bhx: -22 })],
      [0.55, p({ ffx: 74, ffy: -30, bfx: 4, bfy: -20, fhx: 4, fhy: -82 })],
      [1, p({ ffx: 30, ffy: -30, bfx: -6, bfy: -26 })],
    ],
    SP: [
      [0, p({ fhx: 10, fhy: -60, bhx: -6, bhy: -58, lean: -8, hipY: -50 })],
      [0.3, p({ fhx: -10, fhy: -62, bhx: 6, bhy: -60, lean: -14, hipY: -48 })],
      [0.5, p({ fhx: 60, fhy: -84, bhx: 40, bhy: -80, lean: 14, ffx: 24 })],
      [0.7, p({ fhx: 62, fhy: -82, bhx: 44, bhy: -78, lean: 12 })],
      [1, p({})],
    ],
    THROW: [
      [0, p({ fhx: 30, fhy: -80, bhx: 16, bhy: -76, lean: 4 })],
      [0.4, p({ fhx: 46, fhy: -92, bhx: 26, bhy: -88, lean: -8, hipY: -58 })],
      [0.55, p({ fhx: 30, fhy: -60, bhx: 10, bhy: -58, lean: 22, hipY: -44 })],
      [1, p({})],
    ],
    HURT: [
      [0, p({ lean: -12, fhx: 8, fhy: -68, bhx: -26, bhy: -74, headY: 2 })],
      [0.4, p({ lean: -22, fhx: 0, fhy: -62, bhx: -30, bhy: -68, headY: 5, hipY: -50 })],
      [1, p({ lean: -14, fhx: 6, fhy: -66, bhx: -24, bhy: -70, headY: 3 })],
    ],
    BLOCK: [
      [0, p({ lean: -6, fhx: 16, fhy: -86, bhx: 6, bhy: -80, ffx: 12, bfx: -16, hipY: -52 })],
    ],
    CROUCHBLOCK: [
      [0, p({ hipY: -32, lean: 8, fhx: 14, fhy: -60, bhx: 4, bhy: -56, ffx: 24, bfx: -16 })],
    ],
    KNOCKDOWN: [
      [0, p({ bodyRot: -20, hipY: -26, lean: -20, fhx: -8, fhy: -46, bhx: -24, bhy: -40, ffx: 26, ffy: -8 })],
      [1, p({ bodyRot: -84, hipY: -12, lean: -10, fhx: -26, fhy: -26, bhx: -34, bhy: -18, ffx: 30, ffy: -2 })],
    ],
    WIN: [
      [0, p({ lean: -4, fhx: 10, fhy: -100, bhx: -14, bhy: -72 })],
    ],
  };

  function lerpPose(a, b, t) {
    const o = {};
    for (const k in BASE) o[k] = a[k] + (b[k] - a[k]) * t;
    return o;
  }

  function sampleLib(key, prog) {
    const frames = POSE_LIB[key] || POSE_LIB.LP;
    if (prog <= frames[0][0]) return frames[0][1];
    for (let i = 1; i < frames.length; i++) {
      if (prog <= frames[i][0]) {
        const a = frames[i - 1], b = frames[i];
        const span = b[0] - a[0] || 1;
        return lerpPose(a[1], b[1], (prog - a[0]) / span);
      }
    }
    return frames[frames.length - 1][1];
  }

  function poseFor(f) {
    const t = f.stateT;
    switch (f.state) {
      case 'idle':
      case 'walk':
      case 'crouch': {
        if (f.guard && !f.airborne) {
          return f.crouching ? sampleLib('CROUCHBLOCK', 0) : sampleLib('BLOCK', 0);
        }
      }
    }
    switch (f.state) {
      case 'idle': {
        const b = Math.sin(f.animTime * 3.2) * 1.6;
        return p({ hipY: -54 + b, lean: 4, fhy: -64 + b, bhy: -62 + b, fhx: 21 + b * 0.4, bhx: -16, ffx: 25, bfx: -21 });
      }
      case 'walk': {
        const s = Math.sin(f.animTime * 11);
        return p({
          ffx: 14 + s * 15, ffy: -Math.max(0, s) * 7,
          bfx: -14 + s * 15, bfy: -Math.max(0, -s) * 7,
          fhx: 20 - s * 6, fhy: -72, bhx: -16 + s * 6, bhy: -70,
          hipY: -54 + Math.abs(s) * 1.5,
        });
      }
      case 'crouch':
        return p({ hipY: -33, lean: 12, ffx: 22, bfx: -15, fhx: 16, fhy: -58, bhx: -12, bhy: -56 });
      case 'jump':
        return p({
          ffx: 12, ffy: -34, bfx: -10, bfy: -26,
          fhx: 16, fhy: -78, bhx: -18, bhy: -84,
          hipY: -56,
        });
      case 'attack': {
        const mv = f.move || NB.MOVES[f.moveKey] || NB.MOVES.LP;
        const total = mv.startup + mv.active + mv.recovery;
        const prog = Math.min(1, t / total);
        let po = sampleLib(f.moveKey, prog);
        if (f.moveKey === 'SP') {
          const sp = f.def.special;
          if (sp === 'uppercut') po = lerpPose(po, p({ fhx: 30, fhy: -108, bhx: 18, bhy: -96, hipY: -62, lean: -14 }), 0.55);
          if (sp === 'spin') po = lerpPose(po, p({ ffx: 60, ffy: -56, bfx: -10, bfy: -10, lean: -14 }), 0.5);
          if (sp === 'grab' || sp === 'crush') po = lerpPose(po, p({ fhx: 56, fhy: -74, bhx: 46, bhy: -70, lean: 12 }), 0.6);
          if (sp === 'teleport') po = lerpPose(po, p({ fhx: 54, fhy: -86, bhx: 30, bhy: -60, lean: 18, hipY: -46 }), 0.65);
          if (sp === 'dash' || sp === 'thunder') po = lerpPose(po, p({ fhx: 66, fhy: -80, lean: 20, ffx: 34, bfx: -18 }), 0.55);
        }
        return po;
      }
      case 'block':
        if (f.crouching) return sampleLib('CROUCHBLOCK', 0);
        return sampleLib('BLOCK', 0);
      case 'blockstun': {
        const b = sampleLib('BLOCK', 0);
        return lerpPose(b, p({ lean: -12, hipY: -50 }), Math.min(1, t / 8));
      }
      case 'hitstun':
        return sampleLib('HURT', Math.min(1, t / 10));
      case 'knockdown':
        return sampleLib('KNOCKDOWN', Math.min(1, t / 16));
      case 'getup': {
        const k = Math.min(1, t / 18);
        return lerpPose(POSE_LIB.KNOCKDOWN[1][1], p({}), k);
      }
      case 'throw':
        return sampleLib('THROW', Math.min(1, f.throwT / 26));
      case 'thrown':
        return p({ bodyRot: -40 + Math.sin(f.stateT * 0.8) * 10, lean: -20, hipY: -30, fhx: -10, fhy: -60, bhx: -26, bhy: -54 });
      case 'ko':
        return sampleLib('KNOCKDOWN', Math.min(1, t / 20));
      case 'win':
        return sampleLib('WIN', 0);
      case 'intro':
        return p({ hipY: -54, lean: 4, fhx: 21, fhy: -64, bhx: -16, bhy: -62, ffx: 25, bfx: -21 });
      default:
        return p({});
    }
  }

  /* ================= 角色繪製 ================= */
  function ik(root, target, l1, l2, pref) {
    const dx = target.x - root.x, dy = target.y - root.y;
    let d = Math.hypot(dx, dy);
    const max = l1 + l2 - 0.5;
    if (d > max) { target = { x: root.x + (dx / d) * max, y: root.y + (dy / d) * max }; d = max; }
    d = Math.max(2, d);
    const a = Math.atan2(dy, dx);
    const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const ang = Math.acos(cosA);
    const j1 = { x: root.x + Math.cos(a + ang) * l1, y: root.y + Math.sin(a + ang) * l1 };
    const j2 = { x: root.x + Math.cos(a - ang) * l1, y: root.y + Math.sin(a - ang) * l1 };
    let joint;
    if (pref === 'out') joint = j1.x >= j2.x ? j1 : j2;
    else if (pref === 'back') joint = j1.x <= j2.x ? j1 : j2;
    else joint = pref === -1 ? j2 : j1;
    return { joint, end: target };
  }

  function limb(ctx, a, b, thick, color, outline) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(len / 2));
    if (outline) {
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        px(ctx, a.x + dx * t - thick / 2 - 1, a.y + dy * t - thick / 2 - 1, thick + 2, thick + 2, outline);
      }
    }
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      px(ctx, a.x + dx * t - thick / 2, a.y + dy * t - thick / 2, thick, thick, color);
    }
  }

  function torsoShape(ctx, hip, shoulder, wTop, wBot, color, outline) {
    const yTop = shoulder.y, yBot = hip.y;
    if (outline) {
      for (let y = yTop - 2; y <= yBot + 2; y += 2) {
        const t = (y - yTop) / (yBot - yTop || 1);
        const w = wTop + (wBot - wTop) * t + 3;
        px(ctx, hip.x - w / 2 - 1, y, w + 2, 2, outline);
      }
    }
    for (let y = yTop; y <= yBot; y += 2) {
      const t = (y - yTop) / (yBot - yTop || 1);
      const w = wTop + (wBot - wTop) * t;
      px(ctx, hip.x - w / 2, y, w, 2, color);
    }
    // 胸前亮面
    px(ctx, hip.x - wTop / 2 + 2, yTop + 2, 4, Math.abs(yBot - yTop) * 0.5, shade(color, 18));
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
  }

  /* 簡化角色：大片純色、最少細節 */
  function drawHead(ctx, x, y, dir, pal, hair, accessory, scale) {
    const w = 20, h = 18;
    const o = '#15101c';
    const hairC = pal.hair;
    const hood = hair === 'ninja';
    const top = y - h / 2;

    // 後方髮量
    if (hair === 'afro') {
      px(ctx, x - w / 2 - 5, top - 8, w + 10, 14, o);
      px(ctx, x - w / 2 - 4, top - 7, w + 8, 12, hairC);
    }
    if (hair === 'ponytail' || hair === 'bun' || hair === 'topknot') {
      px(ctx, x - dir * (w / 2 + 4), y - 2, 6, 16, o);
      px(ctx, x - dir * (w / 2 + 3), y - 2, 4, 15, hairC);
    }
    if (hair === 'spiky') {
      px(ctx, x - 9, top - 9, 6, 9, o); px(ctx, x - 8, top - 8, 4, 7, hairC);
      px(ctx, x - 3, top - 13, 7, 13, o); px(ctx, x - 2, top - 12, 5, 11, hairC);
      px(ctx, x + 4, top - 9, 6, 9, o); px(ctx, x + 5, top - 8, 4, 7, hairC);
    }
    if (hair === 'long') {
      px(ctx, x - dir * (w / 2 + 5), y - 8, 9, 34, o);
      px(ctx, x - dir * (w / 2 + 4), y - 7, 7, 32, hairC);
    }
    if (hair === 'mohawk') {
      px(ctx, x - 4, top - 10, 9, 11, o);
      px(ctx, x - 3, top - 9, 7, 9, hairC);
    }
    if (hair === 'bun' || hair === 'topknot') {
      px(ctx, x - 5, top - 9, 11, 8, o);
      px(ctx, x - 4, top - 8, 9, 6, hairC);
    }
    if (hood) {
      px(ctx, x - w / 2 - 3, top - 5, w + 6, h + 10, o);
      px(ctx, x - w / 2 - 2, top - 4, w + 4, h + 8, hairC);
    }

    // 臉
    px(ctx, x - w / 2 - 1, top + 1, w + 2, h + 1, o);
    px(ctx, x - w / 2, top + 2, w, h - 2, hood ? '#141020' : pal.skin);

    if (hood) {
      px(ctx, x - 6, y - 2, 13, 4, '#f4efe6');
      px(ctx, x - 1, y - 2, 3, 4, '#1b1420');
    } else {
      px(ctx, x - 6, y - 2, 3, 4, '#1b1420');
      px(ctx, x + 3, y - 2, 3, 4, '#1b1420');
      px(ctx, x - 2, y + 5, 5, 2, shade(pal.skin, -60));
      if (hair === 'bald') px(ctx, x - w / 2, y + h / 2 - 3, w, 3, hairC);
      if (accessory === 'beard') px(ctx, x - 6, y + 4, 12, 6, hairC);
    }

    // 前額頭髮
    if (!hood) {
      px(ctx, x - w / 2 - 2, top - 3, w + 4, 7, o);
      px(ctx, x - w / 2 - 1, top - 2, w + 2, 5, hairC);
      px(ctx, x - dir * (w / 2), top + 1, 5, 7, hairC);
    }
    // 頭帶
    if (hair === 'band') {
      px(ctx, x - w / 2 - 2, top + 2, w + 4, 3, pal.accent);
      px(ctx, x - w / 2 - 9, y, 7, 3, pal.accent);
    }
    if (hood) px(ctx, x - w / 2 - 3, top + 1, w + 6, 3, pal.accent);
  }

  function drawFighter(ctx, f) {
    const def = f.def;
    const pal = def.pal;
    const s = def.scale;
    const dir = f.facing;
    const pose = f.pose || poseFor(f);
    const rotDeg = pose.bodyRot || 0;

    ctx.save();
    ctx.translate(Math.round(f.x), Math.round(f.y));

    // 影子
    const airH = Math.max(0, f.y - NB.GROUND);
    if (f.state !== 'knockdown' && f.state !== 'ko') {
      const sw = 44 * s - airH * 0.12;
      ctx.globalAlpha = 0.35 - Math.min(0.2, airH / 600);
      px(ctx, -sw / 2, -3, sw, 5, '#120c18');
      ctx.globalAlpha = 1;
    }

    if (rotDeg) ctx.rotate((rotDeg * Math.PI) / 180 * -dir);
    ctx.scale(dir * s, s);

    const hip = { x: 0, y: pose.hipY };
    const sh = rot(0, -32, pose.lean);
    const shoulder = { x: hip.x + sh.x, y: hip.y + sh.y };
    const head = { x: hip.x + pose.headX + pose.lean * 0.45, y: hip.y - 44 + pose.headY };

    const frontHip = { x: 6, y: hip.y - 2 };
    const backHip = { x: -6, y: hip.y - 2 };
    const fh = { x: pose.fhx, y: pose.fhy };
    const bh = { x: pose.bhx, y: pose.bhy };
    const ff = { x: pose.ffx, y: pose.ffy };
    const bf = { x: pose.bfx, y: pose.bfy };

    const fArm = ik(shoulder, fh, 19, 19, 'out');
    const bArm = ik(shoulder, bh, 19, 19, 'back');
    const fLeg = ik(frontHip, ff, 27, 27, 'out');
    const bLeg = ik(backHip, bf, 27, 27, 'back');

    const outline = shade(pal.outfit2, -34);
    const skin = pal.skin, skinD = pal.skinDark;
    const flash = f.hitFlash > 0;

    const c = (col) => (flash ? '#ffffff' : col);

    const pants = pal.outfit2;
    const pantsBack = shade(pal.outfit2, -22);
    const sleeve = pal.outfit;
    const sleeveBack = shade(pal.outfit, -26);

    // 後腿
    limb(ctx, backHip, bLeg.joint, 9, c(pantsBack), outline);
    limb(ctx, bLeg.joint, bLeg.end, 8, c(pantsBack), outline);
    px(ctx, bf.x - 7, bf.y - 5, 14, 6, c(shade(pal.shoe, -26)));

    // 後臂
    limb(ctx, shoulder, bArm.joint, 8, c(sleeveBack), outline);
    limb(ctx, bArm.joint, bArm.end, 7, c(sleeveBack), outline);
    px(ctx, bh.x - 4, bh.y - 4, 8, 8, c(skinD));

    // 身體
    torsoShape(ctx, hip, shoulder, 27 + (def.scale > 1.1 ? 5 : 0), 21, c(pal.outfit), outline);
    // 腰帶
    px(ctx, hip.x - 11, hip.y - 7, 22, 6, c(pal.outfit2));
    px(ctx, hip.x - 4, hip.y - 7, 8, 6, c(pal.accent));

    // 頭
    drawHead(ctx, head.x, head.y, 1, {
      skin: flash ? '#fff' : pal.skin,
      skinDark: flash ? '#fff' : pal.skinDark,
      hair: flash ? '#fff' : pal.hair,
      accent: flash ? '#fff' : pal.accent,
    }, def.hair, def.accessory, 1);

    // 前腿
    limb(ctx, frontHip, fLeg.joint, 10, c(pants), outline);
    limb(ctx, fLeg.joint, fLeg.end, 9, c(pants), outline);
    px(ctx, ff.x - 8, ff.y - 6, 16, 7, c(pal.shoe));

    // 前臂
    limb(ctx, shoulder, fArm.joint, 9, c(sleeve), outline);
    limb(ctx, fArm.joint, fArm.end, 8, c(sleeve), outline);
    px(ctx, fh.x - 5, fh.y - 5, 10, 10, c(skin));
    px(ctx, fh.x - 5, fh.y - 5, 10, 10, c(skin));
    px(ctx, fh.x - 5, fh.y + 3, 10, 2, c(skinD));

    ctx.restore();

    // 殘影
    if (f.afterimage > 0) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.translate(-dir * 16, 0);
      ctx.restore();
    }
  }

  /* ================= 防護球 ================= */
  function drawShield(ctx, f) {
    if (!(f.shieldT > 0)) return;
    const s = f.def.scale;
    const cx = Math.round(f.x);
    const cy = Math.round(f.y - 62 * s);
    const R = Math.round(68 * s);
    const left = f.shieldT;
    const blink = left < 75 && Math.floor(left / 6) % 2 === 0;   // 最後 1.25 秒閃爍提醒
    const flash = f.shieldFlash > 0;
    const k = blink ? 0.4 : 1;
    const rim = flash ? '#ffffff' : '#7af0ff';
    const R2 = R - 3;

    ctx.save();
    for (let dy = -R; dy <= R; dy += 2) {
      const hw = Math.floor(Math.sqrt(R * R - dy * dy));
      const hw2 = Math.abs(dy) >= R2 ? 0 : Math.floor(Math.sqrt(R2 * R2 - dy * dy));
      ctx.globalAlpha = k * (flash ? 0.36 : 0.15);
      ctx.fillStyle = '#4ac8ff';
      ctx.fillRect(cx - hw, cy + dy, hw * 2, 2);
      ctx.globalAlpha = k * 0.95;
      ctx.fillStyle = rim;
      ctx.fillRect(cx - hw, cy + dy, hw - hw2, 2);
      ctx.fillRect(cx + hw2, cy + dy, hw - hw2, 2);
    }
    // 高光
    ctx.globalAlpha = k * 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - Math.round(R * 0.58), cy - Math.round(R * 0.5), 8, 3);
    ctx.fillRect(cx - Math.round(R * 0.66), cy - Math.round(R * 0.38), 3, 6);
    // 繞圈的光點
    const ph = performance.now() / 420;
    for (let i = 0; i < 3; i++) {
      const a = ph + (i * Math.PI * 2) / 3;
      ctx.fillStyle = i === 0 ? '#ffffff' : '#bff8ff';
      ctx.fillRect(Math.round(cx + Math.cos(a) * (R - 1) - 1), Math.round(cy + Math.sin(a) * (R - 1) - 1), 3, 3);
    }
    ctx.restore();
  }

  /* ================= 特效 ================= */
  const FX = {
    parts: [],
    texts: [],
    shake: 0,
    flash: 0,
    slow: 0,
    ring: null,
    clear() { this.parts.length = 0; this.texts.length = 0; this.shake = 0; this.flash = 0; this.slow = 0; this.ring = null; },
    spark(x, y, color, n, power) {
      for (let i = 0; i < n; i++) {
        if (this.parts.length > 260) break;
        const a = Math.random() * Math.PI * 2;
        const sp = (0.6 + Math.random()) * (power || 2.4);
        this.parts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6,
          life: 14 + Math.random() * 14, max: 28, c: color, size: 2 + Math.random() * 2.5, g: 0.18,
        });
      }
    },
    dust(x, y, dir) {
      for (let i = 0; i < 7; i++) {
        this.parts.push({
          x: x + (Math.random() - 0.5) * 20, y: y - Math.random() * 4,
          vx: -dir * (0.4 + Math.random() * 1.2), vy: -Math.random() * 1.2,
          life: 16 + Math.random() * 10, max: 26, c: '#b9a8d8', size: 3 + Math.random() * 3, g: 0.02,
        });
      }
    },
    boom(x, y) {
      this.spark(x, y, '#ffe94d', 26, 4.2);
      this.spark(x, y, '#ff6ec7', 16, 3.2);
      this.ring = { x, y, r: 6, life: 22, max: 22 };
      this.shake = Math.max(this.shake, 9);
    },
    text(x, y, str, color, big) {
      this.texts.push({ x, y, str, color: color || '#ffe94d', life: 44, max: 44, big: !!big });
    },
    update(dt) {
      const k = dt * 60;
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.x += p.vx * k; p.y += p.vy * k;
        p.vy += p.g * k;
        p.life -= k;
        if (p.life <= 0) this.parts.splice(i, 1);
      }
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.y -= 0.55 * k; t.life -= k;
        if (t.life <= 0) this.texts.splice(i, 1);
      }
      if (this.ring) { this.ring.r += 4.5 * k; this.ring.life -= k; if (this.ring.life <= 0) this.ring = null; }
      this.shake *= Math.pow(0.86, k);
      this.flash = Math.max(0, this.flash - 0.08 * k);
      this.slow = Math.max(0, this.slow - dt);
    },
    draw(ctx) {
      for (const p of this.parts) {
        const a = Math.max(0, Math.min(1, p.life / p.max));
        ctx.globalAlpha = a;
        px(ctx, p.x, p.y, p.size, p.size, p.c);
      }
      ctx.globalAlpha = 1;
      if (this.ring) {
        ctx.globalAlpha = Math.max(0, this.ring.life / this.ring.max) * 0.7;
        ctx.strokeStyle = '#fff6c8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.ring.x, this.ring.y, this.ring.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (const t of this.texts) {
        ctx.globalAlpha = Math.max(0, Math.min(1, t.life / 18));
        ctx.font = `${t.big ? 20 : 12}px Silkscreen, monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#1a1420';
        ctx.fillText(t.str, t.x + 1.5, t.y + 1.5);
        ctx.fillStyle = t.color;
        ctx.fillText(t.str, t.x, t.y);
        ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
      }
    },
  };

  /* ================= 場地 ================= */
  function skyBands(ctx, colors) {
    const h = Math.ceil(G / colors.length);
    colors.forEach((c, i) => px(ctx, 0, i * h, W, h + 1, c));
  }

  function drawStage(ctx, stage, t) {
    const id = stage.id;
    if (id === 'alley') {
      skyBands(ctx, ['#120d20', '#1a1230', '#241838', '#2c1c40']);
      // 磚牆
      for (let y = 20; y < G - 10; y += 14) {
        for (let x = -10; x < W + 10; x += 26) {
          const off = (Math.floor(y / 14) % 2) * 13;
          px(ctx, x + off, y, 25, 13, (Math.floor(y / 14) % 3 === 0) ? '#2a1a3c' : '#241634');
          px(ctx, x + off, y + 12, 25, 2, '#1a1028');
        }
      }
      // 水管
      px(ctx, 84, 0, 8, G, '#3d2b52');
      px(ctx, 84, 60, 8, 4, '#4f3a66');
      // 霓虹招牌
      const signs = [
        { x: 40, y: 44, w: 76, h: 34, c: '#ff4d8d', txt: 'BAR' },
        { x: 330, y: 30, w: 96, h: 26, c: '#4af0c0', txt: 'HOTEL' },
        { x: 470, y: 96, w: 54, h: 54, c: '#ffd34d', txt: '24' },
        { x: 196, y: 22, w: 110, h: 20, c: '#7a6bff', txt: 'NOODLE' },
      ];
      signs.forEach((sg, i) => {
        const flick = 0.55 + 0.45 * Math.abs(Math.sin(t * (1.2 + i * 0.3) + i));
        ctx.globalAlpha = 0.22 * flick;
        px(ctx, sg.x - 10, sg.y - 8, sg.w + 20, sg.h + 16, sg.c);
        px(ctx, sg.x - 5, sg.y - 4, sg.w + 10, sg.h + 8, sg.c);
        ctx.globalAlpha = 1;
        px(ctx, sg.x, sg.y, sg.w, sg.h, '#120c1a');
        ctx.globalAlpha = flick;
        ctx.strokeStyle = sg.c; ctx.lineWidth = 2;
        ctx.strokeRect(sg.x + 1, sg.y + 1, sg.w - 2, sg.h - 2);
        ctx.fillStyle = sg.c;
        ctx.font = '8px Silkscreen, monospace';
        ctx.fillText(sg.txt, sg.x + 7, sg.y + sg.h / 2 + 3);
        ctx.globalAlpha = 1;
      });
      // 鐵皮屋頂 / 冷氣機
      px(ctx, 132, 120, 40, 30, '#33224a');
      px(ctx, 138, 126, 28, 18, '#4a3566');
      px(ctx, 540, 190, 52, 26, '#2c1e3e');
      // 地面
      px(ctx, 0, G, W, H - G, '#1c1626');
      for (let x = 0; x < W; x += 48) px(ctx, x, G, 1, 40, '#241c32');
      px(ctx, 0, G, W, 2, '#3a2a4e');
      // 水窪反射
      ctx.globalAlpha = 0.25;
      px(ctx, 90, G + 18, 60, 3, '#ff4d8d');
      px(ctx, 380, G + 26, 80, 3, '#4af0c0');
      ctx.globalAlpha = 1;
      // 雨
      ctx.strokeStyle = 'rgba(150,190,230,0.25)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 46; i++) {
        const x = (hash(i) * W + t * 60 * (0.6 + hash(i + 9) * 0.8)) % W;
        const y = (hash(i + 3) * H + t * 260) % H;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 12); ctx.stroke();
      }
      // 垃圾桶
      px(ctx, 560, G - 34, 26, 34, '#2a3a34');
      px(ctx, 558, G - 38, 30, 6, '#3e5248');
    } else if (id === 'roof') {
      skyBands(ctx, ['#1a1030', '#2a1640', '#3d1e4e', '#552a58', '#6e3a5c']);
      // 星星
      for (let i = 0; i < 40; i++) {
        const a = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
        ctx.globalAlpha = a * 0.8;
        px(ctx, hash(i) * W, hash(i + 40) * 150, 2, 2, '#ffeccf');
      }
      ctx.globalAlpha = 1;
      // 月亮
      px(ctx, 512, 40, 46, 46, '#ffe8b8');
      px(ctx, 522, 34, 46, 46, '#2a1640');
      // 城市天際線
      const bl = [
        { x: 0, w: 60, h: 96 }, { x: 58, w: 42, h: 140 }, { x: 100, w: 54, h: 110 },
        { x: 154, w: 34, h: 170 }, { x: 188, w: 62, h: 128 }, { x: 250, w: 44, h: 150 },
        { x: 296, w: 40, h: 118 }, { x: 336, w: 54, h: 176 }, { x: 390, w: 36, h: 132 },
        { x: 426, w: 58, h: 104 }, { x: 484, w: 44, h: 156 }, { x: 528, w: 50, h: 122 },
        { x: 578, w: 62, h: 168 },
      ];
      bl.forEach((b, bi) => {
        const y = G - b.h;
        px(ctx, b.x, y, b.w, b.h, '#1a1226');
        px(ctx, b.x + 2, y, 3, b.h, '#231834');
        for (let wy = y + 8; wy < G - 12; wy += 12) {
          for (let wx = b.x + 6; wx < b.x + b.w - 6; wx += 10) {
            const on = hash(bi * 31 + wx * 3 + wy) > 0.45;
            if (on) px(ctx, wx, wy, 4, 5, hash(wx + wy) > 0.85 ? '#ffd34d' : '#5a4a7a');
          }
        }
      });
      // 天線
      px(ctx, 350, 40, 3, 70, '#2c2038');
      px(ctx, 344, 50, 16, 2, '#e33b3b');
      // 天台地面
      px(ctx, 0, G, W, H - G, '#2a2030');
      px(ctx, 0, G, W, 3, '#4a3a52');
      for (let x = 0; x < W; x += 40) px(ctx, x, G, 2, 60, '#241a2a');
      // 水塔
      px(ctx, 500, G - 70, 58, 46, '#3a2a3e');
      px(ctx, 496, G - 74, 66, 8, '#4c3850');
      px(ctx, 508, G - 24, 6, 24, '#2c2030');
      px(ctx, 544, G - 24, 6, 24, '#2c2030');
      // 欄杆
      for (let x = 0; x < W; x += 26) px(ctx, x, G - 30, 2, 30, '#3f2f46');
      px(ctx, 0, G - 32, W, 3, '#4f3a56');
    } else if (id === 'subway') {
      skyBands(ctx, ['#0e1420', '#141c2a', '#1a2434', '#202c3e']);
      // 瓷磚牆
      for (let y = 30; y < G - 40; y += 22) {
        for (let x = 0; x < W; x += 22) {
          const dark = (Math.floor(x / 22) + Math.floor(y / 22)) % 2;
          px(ctx, x, y, 21, 21, dark ? '#233046' : '#1d2838');
          px(ctx, x, y, 21, 2, '#2c3b52');
        }
      }
      px(ctx, 0, 194, W, 10, '#3e5470');
      // 燈管
      [70, 250, 430, 590].forEach((lx) => {
        px(ctx, lx, 24, 60, 7, '#e8f4ff');
        ctx.globalAlpha = 0.12;
        px(ctx, lx - 10, 30, 80, 90, '#bfe6ff');
        ctx.globalAlpha = 1;
      });
      // 柱子
      [16, 300, 600].forEach((cx2) => {
        px(ctx, cx2, 40, 26, G - 80, '#2c3d55');
        px(ctx, cx2 + 4, 40, 6, G - 80, '#3b5070');
      });
      // 列車（週期性經過）
      const trainX = ((t * 90) % 900) - 260;
      px(ctx, trainX, 120, 240, 80, '#384a60');
      px(ctx, trainX, 120, 240, 8, '#4d6480');
      for (let i = 0; i < 5; i++) {
        px(ctx, trainX + 14 + i * 46, 136, 34, 34, '#8fd8e8');
        px(ctx, trainX + 14 + i * 46, 136, 34, 34, '#8fd8e8');
        ctx.globalAlpha = 0.35;
        px(ctx, trainX + 18 + i * 46, 140, 10, 26, '#d8f6ff');
        ctx.globalAlpha = 1;
      }
      px(ctx, trainX, 152, 240, 4, '#9fb4cc');
      // 地台
      px(ctx, 0, G, W, H - G, '#20262e');
      px(ctx, 0, G - 6, W, 6, '#3c4654');
      px(ctx, 0, G + 8, W, 5, '#d8b23a');
      for (let x = 0; x < W; x += 34) px(ctx, x, G + 8, 20, 5, '#d8b23a');
      px(ctx, 0, G + 13, W, H - G - 13, '#191e26');
      // 長椅
      px(ctx, 96, G - 22, 74, 6, '#4a5568');
      px(ctx, 100, G - 16, 6, 16, '#3a4454');
      px(ctx, 160, G - 16, 6, 16, '#3a4454');
    } else if (id === 'dock') {
      skyBands(ctx, ['#2a1a3a', '#552a44', '#8c4248', '#c9704a', '#e8a45e']);
      // 太陽
      px(ctx, 300, 96, 80, 70, '#ffd08a');
      ctx.globalAlpha = 0.25;
      px(ctx, 290, 88, 100, 86, '#ffb45e');
      ctx.globalAlpha = 1;
      // 海
      px(ctx, 0, 200, W, G - 200, '#3a2a52');
      for (let i = 0; i < 26; i++) {
        const y = 206 + hash(i) * 80;
        const w = 20 + hash(i + 7) * 60;
        const x = ((hash(i + 3) * W + t * (6 + hash(i) * 10)) % (W + 80)) - 40;
        ctx.globalAlpha = 0.35;
        px(ctx, x, y, w, 2, '#ffb877');
        ctx.globalAlpha = 1;
      }
      // 貨櫃
      const conts = [
        { x: 20, y: G - 68, w: 96, h: 68, c: '#c2453a' },
        { x: 120, y: G - 52, w: 80, h: 52, c: '#3a6e8c' },
        { x: 204, y: G - 76, w: 70, h: 76, c: '#d8a13a' },
        { x: 420, y: G - 60, w: 92, h: 60, c: '#3f7a56' },
        { x: 516, y: G - 84, w: 84, h: 84, c: '#8c4a7a' },
      ];
      conts.forEach((c, i) => {
        px(ctx, c.x, c.y, c.w, c.h, c.c);
        px(ctx, c.x, c.y, c.w, 5, shade(c.c, 26));
        for (let rx = c.x + 6; rx < c.x + c.w - 4; rx += 10) px(ctx, rx, c.y + 6, 3, c.h - 8, shade(c.c, -28));
      });
      // 起重機
      px(ctx, 320, 90, 8, G - 90, '#2a2030');
      px(ctx, 320, 88, 150, 7, '#33283c');
      px(ctx, 460, 96, 3, 60, '#33283c');
      px(ctx, 452, 150, 22, 12, '#4a3a52');
      // 碼頭地面
      px(ctx, 0, G, W, H - G, '#2a2530');
      px(ctx, 0, G, W, 4, '#4a4250');
      for (let x = 0; x < W; x += 56) px(ctx, x, G, 3, 60, '#221e28');
      // 海鷗
      for (let i = 0; i < 3; i++) {
        const gx = 60 + ((t * 14 + i * 150) % (W + 100));
        const gy = 40 + i * 22 + Math.sin(t * 2 + i) * 4;
        px(ctx, gx, gy, 6, 2, '#1e1626');
        px(ctx, gx - 4, gy - 2, 4, 2, '#1e1626');
        px(ctx, gx + 6, gy - 2, 4, 2, '#1e1626');
      }
    } else if (id === 'dojo') {
      skyBands(ctx, ['#2a2018', '#3a2a1c', '#4a3422', '#5a4028']);
      // 木牆
      for (let y = 0; y < G; y += 18) {
        px(ctx, 0, y, W, 17, y % 36 === 0 ? '#4a3220' : '#422c1c');
        px(ctx, 0, y + 16, W, 2, '#2e1e12');
      }
      // 障子門
      [70, 250, 430].forEach((x) => {
        px(ctx, x, 50, 140, 160, '#e8d8b0');
        for (let i = 1; i < 5; i++) px(ctx, x + i * 28, 50, 2, 160, '#8a7448');
        for (let j = 1; j < 6; j++) px(ctx, x, 50 + j * 26, 140, 2, '#8a7448');
        px(ctx, x, 50, 140, 3, '#3a2a1a');
        px(ctx, x, 208, 140, 3, '#3a2a1a');
        ctx.globalAlpha = 0.18;
        px(ctx, x + 4, 54, 132, 152, '#fff2c0');
        ctx.globalAlpha = 1;
      });
      // 燈籠
      [40, 218, 396, 574].forEach((x, i) => {
        const sw = Math.sin(t * 1.4 + i) * 2;
        px(ctx, x, 0, 2, 26, '#2a1a10');
        px(ctx, x - 12 + sw, 26, 26, 30, '#c8402e');
        px(ctx, x - 12 + sw, 30, 26, 3, '#e8c060');
        px(ctx, x - 12 + sw, 48, 26, 3, '#e8c060');
        px(ctx, x - 3 + sw, 56, 8, 6, '#e8c060');
      });
      // 木地板
      px(ctx, 0, G, W, H - G, '#6a4a2c');
      for (let x = 0; x < W; x += 32) px(ctx, x, G, 2, 60, '#523620');
      px(ctx, 0, G, W, 4, '#8a6238');
      px(ctx, 0, G + 30, W, 3, '#4a3018');
      // 練習木樁
      px(ctx, 552, G - 58, 16, 58, '#3a2a1a');
    } else if (id === 'market') {
      skyBands(ctx, ['#140e22', '#1c1430', '#241a3c', '#2c2046']);
      // 遠處大廈
      for (let i = 0; i < 10; i++) {
        const x = i * 68 - 10, h = 70 + hash(i) * 80;
        px(ctx, x, G - h, 62, h, '#1f1730');
        for (let wy = G - h + 8; wy < G - 20; wy += 14)
          for (let wx = x + 6; wx < x + 56; wx += 12)
            if (hash(wx * 2 + wy) > 0.5) px(ctx, wx, wy, 5, 6, '#5c4a7c');
      }
      // 燈串
      [40, 130, 220, 310, 400, 490, 580].forEach((x, i) => {
        px(ctx, x, 44 + (i % 2) * 10, 2, 2, '#ffe9a8');
        px(ctx, x - 1, 60 + (i % 2) * 10, 1, 18, '#4a3a2a');
        const g = 0.5 + 0.5 * Math.abs(Math.sin(t * 2.2 + i));
        ctx.globalAlpha = 0.55 * g;
        px(ctx, x - 4, 78 + (i % 2) * 10, 8, 8, '#ffcc66');
        ctx.globalAlpha = 1;
        px(ctx, x - 3, 79 + (i % 2) * 10, 6, 6, '#ffe7a8');
      });
      // 攤位
      const stalls = [
        { x: 10, w: 150, c: '#c8403a', aw: '#e8d8b0' },
        { x: 180, w: 130, c: '#3a6e8c', aw: '#f0e0c0' },
        { x: 330, w: 140, c: '#c8952e', aw: '#f4e8cc' },
        { x: 492, w: 140, c: '#3f7a56', aw: '#eadcc0' },
      ];
      stalls.forEach((s, si) => {
        // 棚
        for (let i = 0; i < Math.ceil(s.w / 16); i++) {
          px(ctx, s.x + i * 16, 150, 16, 20, i % 2 ? s.aw : s.c);
        }
        px(ctx, s.x, 170, s.w, 4, '#2a2030');
        // 攤身
        px(ctx, s.x + 8, 174, s.w - 16, G - 174, '#3a2a3e');
        // 貨物
        for (let i = 0; i < 6; i++) {
          px(ctx, s.x + 16 + i * 18, 214 + (i % 2) * 8, 14, 12, ['#e05a4a', '#e8b33a', '#6ac06a'][i % 3]);
        }
        // 燈泡
        px(ctx, s.x + 20, 176, 4, 4, '#ffe9a0');
        px(ctx, s.x + s.w - 26, 176, 4, 4, '#ffe9a0');
        // 蒸氣
        for (let i = 0; i < 4; i++) {
          const sy = 200 - ((t * 22 + i * 26 + si * 9) % 70);
          ctx.globalAlpha = 0.16 * (1 - (200 - sy) / 70);
          px(ctx, s.x + 28 + i * 14, sy, 10, 8, '#ffe9cc');
          ctx.globalAlpha = 1;
        }
      });
      // 地面
      px(ctx, 0, G, W, H - G, '#2a2030');
      px(ctx, 0, G, W, 3, '#4a3a4a');
      for (let x = 0; x < W; x += 44) px(ctx, x, G + 4, 2, 56, '#231a28');
      // 人潮剪影
      for (let i = 0; i < 9; i++) {
        const x = 24 + i * 70 + hash(i) * 20;
        const hh = 40 + hash(i + 5) * 16;
        const bob = Math.sin(t * 2 + i) * 1.5;
        px(ctx, x, G - hh + bob, 20, hh, '#160f22');
        px(ctx, x + 5, G - hh - 12 + bob, 11, 12, '#160f22');
      }
    }
    // 地面陰影漸層
    const grad = ctx.createLinearGradient(0, G - 20, 0, H);
    grad.addColorStop(0, 'rgba(10,6,16,0)');
    grad.addColorStop(1, 'rgba(10,6,16,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, G - 20, W, H - G + 20);
  }

  return { px, poseFor, drawFighter, drawShield, drawStage, FX, shade, hash };
})();
