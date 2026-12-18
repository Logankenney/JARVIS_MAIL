// Postman · the Jarvis Mail Mee agent (vMia). Rev 1, drawn in code on a canvas.
//
// An original talking paperclip with a postman's cap and a postal bag. Rev 1 (Logan 2026-12-18 09:06Z: "more 3d
// rendered, more humanistic in expessions and use thoght bubble for his ideas and a speak bubble for his repsonses,
// make him do cool moves too and apply additional mee actions"; 09:08Z: "give him a postal bag"):
//   - shaded like polished steel tube (rim shadow, body gradient, hot highlight), soft ground shadow, turns in depth
//   - a human face: lids, irises, brows, a mouth that talks, cheeks; nine moods
//   - a THOUGHT bubble (cloud with a trail) for his ideas and a SPEECH bubble (with a tail) for his replies
//   - wire arms with gloves, a small blue postal bag with letters, and moves: spin, jump, slide, juggle, salute
// No antenna (house standard). Shown with the label "Postman · AI agent".
//
// MeePostman.mount(canvas, { action }) -> { set(action, { say, think }), pause(), play(), paused, destroy() }
// MeePostman.ACTIONS lists every action with its cue.

(function (root) {
  const ACCENT = '#ff5a36', NAVY = '#22356b', NAVY_D = '#101a3a', BAG = '#2a55b8', BAG_D = '#12296b', OK = '#2fae5b';
  const W = 240, H = 300, CX = 110, FLOOR = 288;

  // action -> mood, arm pose [rightUpper, rightFore, leftUpper, leftFore], hand shapes, default bubble, one-shot length (ms)
  const ACTIONS = {
    down:    { cue: 'Rest', mood: 'calm', arms: [0.25, 0.15, 0.25, 0.15] },
    wave:    { cue: 'Hello', mood: 'happy', arms: [2.35, 2.9, 0.25, 0.15], say: 'Hello!', ms: 2600 },
    point:   { cue: 'Look here', mood: 'curious', arms: [0.3, 0.2, 1.55, 1.6], lh: 'point', say: 'Look here.' },
    thumb:   { cue: 'Done', mood: 'proud', arms: [1.9, 2.75, 0.25, 0.15], rh: 'thumb', say: 'Done.' },
    think:   { cue: 'Thinking it over', mood: 'thinking', arms: [0.8, 3.75, 0.5, -0.5], think: '...' },
    idea:    { cue: 'I have an idea', mood: 'surprised', arms: [2.2, 3.0, 0.25, 0.15], rh: 'point', think: 'bulb' },
    speak:   { cue: 'Here is my reply', mood: 'talking', arms: [1.1, 2.0, 0.25, 0.15], say: 'Here is a reply in your voice.' },
    deliver: { cue: 'Your draft', mood: 'happy', arms: [2.0, 2.95, 0.5, -0.4], rh: 'letter', say: 'Your draft is ready.' },
    alert:   { cue: 'Blocked a threat', mood: 'stern', arms: [0.3, 0.2, 1.75, 2.7], lh: 'palm', say: 'shield' },
    salute:  { cue: 'On it', mood: 'proud', arms: [1.6, 3.95, 0.25, 0.15], say: 'On it.', ms: 2200 },
    juggle:  { cue: 'Sorting your mail', mood: 'happy', arms: [1.2, 2.3, 1.2, 2.3], think: 'letter' },
    spin:    { cue: 'Spin', mood: 'happy', arms: [1.5, 1.6, 1.5, 1.6], ms: 1600 },
    jump:    { cue: 'Jump', mood: 'surprised', arms: [2.6, 2.95, 2.6, 2.95], ms: 1300 },
    slide:   { cue: 'Slide', mood: 'proud', arms: [0.7, 1.5, 0.7, -0.5], ms: 2600 },
    sad:     { cue: 'Could not find it', mood: 'sad', arms: [0.15, 0.05, 0.15, 0.05], say: 'I could not find that.' }
  };
  const ALIASES = { idle: 'down', done: 'thumb', card: 'deliver' };

  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---- steel tube -----------------------------------------------------------------------------
  function clipPath(ctx, o) {
    ctx.beginPath();
    ctx.moveTo(118 + o, 104); ctx.lineTo(118 + o, 208);
    ctx.arc(102 + o, 208, 16, 0, Math.PI, false);
    ctx.lineTo(86 + o, 96);
    ctx.arc(111 + o, 96, 25, Math.PI, Math.PI * 2, false);
    ctx.lineTo(136 + o, 226);
    ctx.arc(107 + o, 226, 29, 0, Math.PI, false);
    ctx.lineTo(78 + o, 140);
  }
  function tube(ctx, draw, width) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const g = ctx.createLinearGradient(70, 0, 150, 0);
    g.addColorStop(0, '#6f7883'); g.addColorStop(0.3, '#c9d1da'); g.addColorStop(0.5, '#f4f7fa'); g.addColorStop(0.72, '#aab3bd'); g.addColorStop(1, '#5d6570');
    ctx.strokeStyle = '#23272d'; ctx.lineWidth = width + 3; draw(0); ctx.stroke();          // rim shadow
    ctx.strokeStyle = g; ctx.lineWidth = width; draw(0); ctx.stroke();                         // body
    ctx.strokeStyle = 'rgba(40,48,60,.35)'; ctx.lineWidth = width * 0.3; draw(width * 0.28); ctx.stroke(); // core shadow
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(1.2, width * 0.18); draw(-width * 0.22); ctx.stroke(); // hot highlight
  }

  // ---- face -----------------------------------------------------------------------------------
  const MOODS = {
    calm:      { lid: 0.18, brow: 0, tilt: 0, mouth: 'smile', look: [0, 0] },
    happy:     { lid: 0.1, brow: 3, tilt: -0.1, mouth: 'grin', look: [0, 0], cheeks: 1 },
    curious:   { lid: 0.08, brow: 4, tilt: -0.35, mouth: 'small', look: [-3, 0], asym: 1 },
    thinking:  { lid: 0.28, brow: 2, tilt: -0.3, mouth: 'side', look: [2.5, -3.5], asym: 1 },
    surprised: { lid: 0, brow: 7, tilt: 0, mouth: 'o', look: [0, -1], big: 1 },
    talking:   { lid: 0.12, brow: 2, tilt: -0.1, mouth: 'talk', look: [0, 0] },
    proud:     { lid: 0.42, brow: 1, tilt: -0.15, mouth: 'smirk', look: [0, 0], cheeks: 1 },
    stern:     { lid: 0.3, brow: -2, tilt: 0.45, mouth: 'flat', look: [0, 0] },
    sad:       { lid: 0.35, brow: 1, tilt: -0.5, mouth: 'frown', look: [0, 3] }
  };
  function face(ctx, t, m, still) {
    const blink = !still && (t % 3800) > 3660;
    const wander = still ? 0 : Math.sin(t / 1500) * 1.6;
    const ey = 118;
    for (const [i, x] of [[0, 98], [1, 125]]) {
      const r = m.big ? 12.5 : 11.5;
      // socket shadow, then the eyeball as a lit sphere
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x + 1, ey + 2, r, r + 1, 0, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(x - 3, ey - 5, 1, x, ey, r + 2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#eef1f5'); g.addColorStop(1, '#b9c0ca');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, ey, r - 1, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.ellipse(x, ey, r - 1, r, 0, 0, Math.PI * 2); ctx.clip();
      const px = x + m.look[0] + wander, py = ey + 1 + m.look[1];
      const ig = ctx.createRadialGradient(px, py, 1, px, py, 6);
      ig.addColorStop(0, '#7a4a22'); ig.addColorStop(0.7, '#5a3214'); ig.addColorStop(1, '#2a1608');
      ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(px, py, 5.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b0b0b'; ctx.beginPath(); ctx.arc(px, py, m.big ? 2.2 : 2.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px + 2, py - 2.2, 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(px - 2.2, py + 2, 0.8, 0, Math.PI * 2); ctx.fill();
      // upper lid (steel-coloured), lower lid on a smile
      const lid = blink ? 1 : m.lid + (m.asym && i === 1 ? 0.12 : 0);
      const ly = ey - r - 1 + (r * 2 + 2) * lid;
      ctx.fillStyle = '#c3cad3'; ctx.fillRect(x - r, ey - r - 1, r * 2, (r * 2 + 2) * lid);
      if (lid > 0.02) { ctx.strokeStyle = '#3a4048'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - r, ly); ctx.lineTo(x + r, ly); ctx.stroke(); }
      if (m.cheeks && !blink) { ctx.fillStyle = '#c3cad3'; ctx.beginPath(); ctx.ellipse(x, ey + r + 3, r, 6, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = '#2b3037'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, ey, r - 1, r, 0, 0, Math.PI * 2); ctx.stroke();
      // brow
      const dir = i === 0 ? 1 : -1, up = m.brow + (m.asym && i === 1 ? 3 : 0);
      ctx.save(); ctx.translate(x, ey - r - 5 - up); ctx.rotate(m.tilt * dir);
      ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8, 1); ctx.quadraticCurveTo(0, -3.5, 8, 1); ctx.stroke(); ctx.restore();
    }
    if (m.cheeks) for (const x of [88, 135]) { ctx.fillStyle = 'rgba(255,90,54,.22)'; ctx.beginPath(); ctx.ellipse(x, 136, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); }
    // mouth
    const mx = 111.5, my = 143;
    ctx.strokeStyle = '#2a1a14'; ctx.fillStyle = '#5a1d14'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    const talk = still ? 0.6 : Math.abs(Math.sin(t / 110)) * 0.8 + 0.2;
    ctx.beginPath();
    switch (m.mouth) {
      case 'grin': ctx.moveTo(mx - 9, my - 2); ctx.quadraticCurveTo(mx, my + 10, mx + 9, my - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillRect(mx - 6, my - 1.5, 12, 2.6); break;
      case 'talk': ctx.ellipse(mx, my + 1, 6, 2 + 5 * talk, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e0685a'; ctx.beginPath(); ctx.ellipse(mx, my + 3 + 2 * talk, 3.5, 1.6 * talk + 0.5, 0, 0, Math.PI * 2); ctx.fill(); break;
      case 'o': ctx.ellipse(mx, my + 2, 4.5, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
      case 'side': ctx.moveTo(mx - 2, my + 1); ctx.quadraticCurveTo(mx + 5, my + 3, mx + 9, my - 2); ctx.stroke(); break;
      case 'smirk': ctx.moveTo(mx - 8, my + 1); ctx.quadraticCurveTo(mx + 2, my + 6, mx + 9, my - 3); ctx.stroke(); break;
      case 'flat': ctx.moveTo(mx - 7, my + 1); ctx.lineTo(mx + 7, my + 1); ctx.stroke(); break;
      case 'frown': ctx.moveTo(mx - 7, my + 4); ctx.quadraticCurveTo(mx, my - 3, mx + 7, my + 4); ctx.stroke(); break;
      case 'small': ctx.moveTo(mx - 4, my); ctx.quadraticCurveTo(mx, my + 4, mx + 4, my); ctx.stroke(); break;
      default: ctx.moveTo(mx - 8, my - 1); ctx.quadraticCurveTo(mx, my + 7, mx + 8, my - 1); ctx.stroke();
    }
  }

  // ---- cap, bag, letters ----------------------------------------------------------------------
  function letter(ctx, x, y, w, rot) {
    const h = w * 0.66;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-w / 2 + 1, -h / 2 + 1.5, w, h);
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ddd6cc');
    ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = ACCENT; ctx.lineWidth = Math.max(1, w / 16); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, h * 0.08); ctx.lineTo(w / 2, -h / 2); ctx.stroke();
    ctx.restore();
  }
  function cap(ctx, tilt, lift) {
    ctx.save(); ctx.translate(111, 72 - lift); ctx.rotate(tilt);
    const g = ctx.createLinearGradient(-30, -22, 30, 6);
    g.addColorStop(0, '#3a52a0'); g.addColorStop(0.5, NAVY); g.addColorStop(1, NAVY_D);
    ctx.fillStyle = g; ctx.strokeStyle = '#080d20'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-29, 4); ctx.bezierCurveTo(-34, -20, -14, -25, 2, -25); ctx.bezierCurveTo(22, -25, 33, -16, 29, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.ellipse(-10, -16, 12, 4.5, -0.2, 0, Math.PI * 2); ctx.fill(); // crown sheen
    const b = ctx.createLinearGradient(0, -3, 0, 5); b.addColorStop(0, '#ff7a5a'); b.addColorStop(1, '#c93a1c');
    ctx.fillStyle = b; ctx.fillRect(-29, -3, 58, 7);
    const v = ctx.createLinearGradient(0, 3, 0, 14); v.addColorStop(0, '#1a2040'); v.addColorStop(1, '#04060e');
    ctx.fillStyle = v; ctx.beginPath(); ctx.moveTo(-22, 4); ctx.quadraticCurveTo(8, 2, 34, 6); ctx.quadraticCurveTo(26, 15, 6, 14); ctx.quadraticCurveTo(-14, 13, -22, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, 7); ctx.quadraticCurveTo(10, 5, 28, 8); ctx.stroke();
    // brass badge with an envelope
    const br = ctx.createRadialGradient(-1, -14, 1, 0, -12, 8); br.addColorStop(0, '#fff3c4'); br.addColorStop(1, '#c9972c');
    ctx.fillStyle = br; ctx.beginPath(); ctx.arc(0, -12, 7, 0, Math.PI * 2); ctx.fill();
    letter(ctx, 0, -12, 8, 0);
    ctx.restore();
  }
  function bag(ctx, t, s, still) {
    const sw = still ? 0 : Math.sin(t / 700) * 0.04;
    // strap, over the far shoulder and across the body
    const strap = () => { ctx.beginPath(); ctx.moveTo(84, 150); ctx.quadraticCurveTo(112, 172, 146, 198); };
    ctx.lineCap = 'round';
    ctx.strokeStyle = BAG_D; ctx.lineWidth = 5; strap(); ctx.stroke();
    ctx.strokeStyle = BAG; ctx.lineWidth = 3.2; strap(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(85, 148.5); ctx.quadraticCurveTo(112, 170, 146, 196); ctx.stroke();
    // Rev 1.1 (Logan 09:20Z: "make his postbag smaller, blue and like the usps bags"): a smaller blue canvas
    // carrier satchel. No postal service's name, eagle or logo is drawn.
    ctx.save(); ctx.translate(146, 198); ctx.rotate(sw); ctx.scale(0.74, 0.74);
    // letters sticking out of the top
    const rise = s.name === 'deliver' && !still ? Math.abs(Math.sin(t / 300)) * 4 : 0;
    letter(ctx, 4, -8 - rise, 22, -0.18); letter(ctx, 18, -6, 22, 0.14); letter(ctx, 30, -3, 18, 0.3);
    // body of the bag
    const g = ctx.createLinearGradient(-6, 0, 46, 44); g.addColorStop(0, '#4f7fd6'); g.addColorStop(0.5, BAG); g.addColorStop(1, BAG_D);
    ctx.fillStyle = g; ctx.strokeStyle = '#06123a'; ctx.lineWidth = 1.6;
    rr(ctx, -6, -2, 50, 44, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.22)'; rr(ctx, -6, 30, 50, 12, 6); ctx.fill();          // underside shade
    // flap
    const f = ctx.createLinearGradient(0, -2, 0, 22); f.addColorStop(0, '#5b8be0'); f.addColorStop(1, '#1b3f96');
    ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(-6, 4); ctx.arcTo(-6, -2, 2, -2, 6); ctx.lineTo(38, -2); ctx.arcTo(44, -2, 44, 4, 6); ctx.lineTo(44, 14); ctx.quadraticCurveTo(19, 30, -6, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.setLineDash([2.5, 2.5]); ctx.strokeStyle = 'rgba(220,232,255,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-3, 13); ctx.quadraticCurveTo(19, 26, 41, 13); ctx.stroke(); ctx.setLineDash([]);
    // brass buckle and the red postal patch
    // white patch with a red stripe and a small envelope, and a silver snap on the flap
    ctx.fillStyle = '#f4f6fb'; rr(ctx, 4, 26, 30, 12, 2); ctx.fill();
    ctx.fillStyle = ACCENT; ctx.fillRect(4, 35, 30, 3);
    letter(ctx, 12, 31, 9, 0);
    ctx.fillStyle = BAG_D; ctx.fillRect(20, 29, 11, 1.6); ctx.fillRect(20, 32, 8, 1.6);
    const br = ctx.createRadialGradient(18, 17, 0.5, 19, 18, 4); br.addColorStop(0, '#ffffff'); br.addColorStop(1, '#8f98a6');
    ctx.fillStyle = br; ctx.beginPath(); ctx.arc(19, 18, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(8, 3, 12, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---- arms -----------------------------------------------------------------------------------
  function arm(ctx, side, a1, a2, hand) {
    const sx = side > 0 ? 138 : 80, sy = 172, L1 = 24, L2 = 22;
    const ex = sx + side * Math.sin(a1) * L1, ey = sy + Math.cos(a1) * L1;
    const hx = ex + side * Math.sin(a2) * L2, hy = ey + Math.cos(a2) * L2;
    tube(ctx, (o) => { ctx.beginPath(); ctx.moveTo(sx + o * 0.5, sy); ctx.lineTo(ex + o * 0.5, ey); ctx.lineTo(hx + o * 0.5, hy); }, 5);
    if (hand === 'letter') letter(ctx, hx + side * 4, hy - 12, 30, side * 0.15);
    const g = ctx.createRadialGradient(hx - 2, hy - 3, 1, hx, hy, 9); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#ebe6de'); g.addColorStop(1, '#aaa39a');
    ctx.fillStyle = g; ctx.strokeStyle = '#3a3630'; ctx.lineWidth = 1.3;
    if (hand === 'palm') {
      for (let i = -1.5; i <= 1.5; i++) { ctx.beginPath(); ctx.ellipse(hx + i * 3.6, hy - 11, 1.9, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(hx, hy, 8.5, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return;
    }
    if (hand === 'thumb') { ctx.beginPath(); ctx.ellipse(hx - side, hy - 10, 3, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    if (hand === 'point') { const dx = side * Math.sin(a2), dy = Math.cos(a2); ctx.save(); ctx.translate(hx + dx * 9, hy + dy * 9); ctx.rotate(Math.atan2(dy, dx)); ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 2.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
    ctx.beginPath(); ctx.arc(hx, hy, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!hand) { ctx.beginPath(); ctx.arc(hx - side * 5, hy - 4, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  }

  // ---- bubbles --------------------------------------------------------------------------------
  function wrap(ctx, text, max) {
    const out = []; let line = '';
    for (const w of String(text).split(/\s+/)) { const next = line ? line + ' ' + w : w; if (ctx.measureText(next).width > max && line) { out.push(line); line = w; } else line = next; }
    if (line) out.push(line);
    return out.slice(0, 3);
  }
  function icon(ctx, kind, x, y, t) {
    if (kind === 'bulb') {
      const glow = 0.6 + 0.4 * Math.sin(t / 180);
      ctx.fillStyle = `rgba(255,205,60,${0.25 * glow})`; ctx.beginPath(); ctx.arc(x, y - 2, 15, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(x - 2, y - 5, 1, x, y - 2, 9); g.addColorStop(0, '#fffbe0'); g.addColorStop(1, '#ffc531');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 3, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a8f98'; ctx.fillRect(x - 3.5, y + 4, 7, 5);
    } else if (kind === 'shield') {
      ctx.fillStyle = ACCENT; ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + 10, y - 8); ctx.lineTo(x + 9, y + 3); ctx.quadraticCurveTo(x + 5, y + 10, x, y + 13); ctx.quadraticCurveTo(x - 5, y + 10, x - 9, y + 3); ctx.lineTo(x - 10, y - 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 1.4, y - 7, 2.8, 10); ctx.fillRect(x - 1.4, y + 5, 2.8, 2.8);
    } else if (kind === 'tick') {
      ctx.strokeStyle = OK; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x - 2, y + 7); ctx.lineTo(x + 10, y - 7); ctx.stroke();
    } else if (kind === 'letter') { letter(ctx, x, y, 24, Math.sin(t / 400) * 0.1);
    } else { for (let i = 0; i < 3; i++) { ctx.fillStyle = i === Math.floor(t / 300) % 3 ? ACCENT : '#c7c0b8'; ctx.beginPath(); ctx.arc(x - 10 + i * 10, y, 3.2, 0, Math.PI * 2); ctx.fill(); } }
  }
  const ICONS = { '...': 'dots', bulb: 'bulb', shield: 'shield', tick: 'tick', letter: 'letter' };
  function bubble(ctx, kind, content, t, pop) {
    if (!content) return;
    ctx.save();
    ctx.font = '600 13.5px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ic = ICONS[content];
    const lines = ic ? [] : wrap(ctx, content, 136);
    const w = ic ? 56 : Math.max(52, Math.max(...lines.map(l => ctx.measureText(l).width)) + 24);
    const h = ic ? 40 : lines.length * 16 + 16;
    const cx = kind === 'think' ? 64 : 170, cy = 6 + h / 2;
    const x = Math.max(4, Math.min(W - w - 4, cx - w / 2));
    ctx.translate(x + w / 2, cy); ctx.scale(pop, pop); ctx.translate(-(x + w / 2), -cy);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e9e4dc');
    ctx.fillStyle = g;
    if (kind === 'think') {
      // a cloud, and a trail of small bubbles down to his head: this is an idea, not something said
      ctx.beginPath();
      const n = Math.max(6, Math.round(w / 14));
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, px = x + w / 2 + Math.cos(a) * (w / 2 - 6), py = cy + Math.sin(a) * (h / 2 - 6); ctx.moveTo(px + 11, py); ctx.arc(px, py, 11, 0, Math.PI * 2); }
      ctx.rect(x + 8, cy - h / 2 + 6, w - 16, h - 12); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w / 2 + 8, cy + h / 2 + 12, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w / 2 + 17, cy + h / 2 + 23, 3.2, 0, Math.PI * 2); ctx.fill();
    } else {
      // a rounded box with a pointed tail toward his mouth: this is his reply
      rr(ctx, x, cy - h / 2, w, h, 11); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + w * 0.3, cy + h / 2 - 2); ctx.lineTo(x + w * 0.2 - 12, cy + h / 2 + 16); ctx.lineTo(x + w * 0.5, cy + h / 2 - 2); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.5; rr(ctx, x, cy - h / 2, w, h, 11); ctx.stroke();
      ctx.fillStyle = '#eee9e1'; ctx.fillRect(x + w * 0.3 + 1, cy + h / 2 - 2.6, w * 0.2 - 2, 3.2);
    }
    ctx.shadowColor = 'transparent';
    if (ic) icon(ctx, ic, x + w / 2, cy, t);
    else { ctx.fillStyle = '#1b1b1f'; lines.forEach((l, i) => ctx.fillText(l, x + w / 2, cy - (lines.length - 1) * 8 + i * 16)); }
    ctx.restore();
  }

  // ---- one frame ------------------------------------------------------------------------------
  function draw(ctx, now, s) {
    const a = ACTIONS[s.name];
    const still = s.paused;
    const t = still ? 900 : now;
    const at = still ? 700 : Math.max(0, now - s.t0);
    ctx.clearRect(0, 0, W, H);

    // body motion
    let dy = still ? 0 : Math.sin(t / 620) * 1.6, dx = 0, lean = still ? 0 : Math.sin(t / 1400) * 0.02, sx = 1;
    let sy = 1 + (still ? 0 : Math.sin(t / 620) * 0.008), capLift = 0, capTilt = -0.07;
    if (s.name === 'wave') { lean = still ? 0.04 : Math.sin(t / 170) * 0.05; capTilt = -0.12; }
    if (s.name === 'jump') { const p = still ? 0.5 : Math.min(1, at / 1300); const up = Math.sin(p * Math.PI); dy = -up * 46; sy = 1 + up * 0.08 - (p < 0.12 || p > 0.9 ? 0.1 : 0); sx = 2 - sy; capLift = up * 12; }
    if (s.name === 'spin') { const p = still ? 0.07 : Math.min(1, at / 1600); sx = Math.cos(ease(p) * Math.PI * 4); dy = -Math.sin(p * Math.PI) * 8; }
    if (s.name === 'slide') { const p = still ? 0.2 : Math.min(1, at / 2600); dx = Math.sin(p * Math.PI * 2) * 34; lean = -Math.cos(p * Math.PI * 2) * 0.1; capTilt = -0.2; }
    if (s.name === 'juggle' && !still) dy = Math.sin(t / 150) * 1.5;
    if (s.name === 'idea' && !still) dy = -Math.abs(Math.sin(at / 160)) * Math.max(0, 8 - at / 150);
    if (s.name === 'sad') { lean = 0.05; dy = 3; }
    if (s.name === 'alert') lean = -0.03;

    // ground shadow shrinks as he leaves the floor
    const air = Math.max(0.45, 1 + dy / 90);
    const sh = ctx.createRadialGradient(CX + dx, FLOOR, 2, CX + dx, FLOOR, 46 * air);
    sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(0.6, 'rgba(255,90,54,.14)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(CX + dx, FLOOR, 50 * air, 8 * air, 0, 0, Math.PI * 2); ctx.fill();

    // arms ease toward the pose
    const target = a.arms.slice();
    if (s.name === 'wave' && !still) target[1] = 2.9 + Math.sin(t / 130) * 0.45;
    if (s.name === 'speak' && !still) { target[0] = 1.1 + Math.sin(t / 500) * 0.15; target[1] = 2.0 + Math.sin(t / 330) * 0.25; }
    if (s.name === 'juggle' && !still) { target[1] = 2.3 + Math.sin(t / 150) * 0.3; target[3] = 2.3 - Math.sin(t / 150) * 0.3; }
    for (let i = 0; i < 4; i++) s.arms[i] = still ? target[i] : lerp(s.arms[i], target[i], 0.2);

    ctx.save();
    ctx.translate(CX + dx, FLOOR + dy); ctx.rotate(lean); ctx.scale(sx || 0.001, sy); ctx.translate(-CX, -FLOOR + 30);
    const back = sx < 0; // turned away mid-spin: no face
    arm(ctx, -1, s.arms[2], s.arms[3], a.lh);
    tube(ctx, (o) => clipPath(ctx, o), 10);
    bag(ctx, t, s, still);
    if (!back) face(ctx, t, MOODS[a.mood] || MOODS.calm, still);
    cap(ctx, capTilt + (s.name === 'wave' && !still ? Math.sin(t / 170) * 0.06 : 0), capLift);
    arm(ctx, 1, s.arms[0], s.arms[1], a.rh);
    if (s.name === 'juggle') for (let i = 0; i < 3; i++) { const p = ((still ? 0.2 : t / 900) + i / 3) % 1; letter(ctx, 76 + p * 72, 150 - Math.sin(p * Math.PI) * 66, 18, p * 6.28); }
    ctx.restore();

    const pop = still ? 1 : Math.max(0.6, Math.min(1, 0.6 + (now - s.t0) / 400));
    bubble(ctx, 'think', s.think, t, pop);
    bubble(ctx, 'say', s.say, t, pop);
  }

  function mount(canvas, opts = {}) {
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
    const reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const s = { name: 'down', paused: reduce || !!opts.still, arms: ACTIONS.down.arms.slice(), t0: 0, say: '', think: '' };
    let raf = 0, timer = 0;
    const loop = (now) => { if (s.t0 === null) s.t0 = now; draw(ctx, now, s); if (!s.paused) raf = requestAnimationFrame(loop); };
    function set(name, words = {}) {
      name = ALIASES[name] || name;
      if (!ACTIONS[name]) name = 'down';
      const a = ACTIONS[name];
      s.name = name; s.t0 = null;
      // Thought bubble = his ideas; speech bubble = his replies. One at a time.
      s.think = words.think != null ? words.think : (words.say != null ? '' : a.think || '');
      s.say = words.say != null ? words.say : (words.think != null ? '' : a.say || '');
      clearTimeout(timer);
      if (a.ms && !s.paused && !opts.hold) timer = setTimeout(() => set('down'), a.ms);
      if (s.paused) { s.arms = a.arms.slice(); draw(ctx, 0, s); }
    }
    set(opts.action || 'wave', opts.words || {});
    if (!s.paused) raf = requestAnimationFrame(loop);
    return {
      set,
      pause() { s.paused = true; cancelAnimationFrame(raf); clearTimeout(timer); draw(ctx, 0, s); },
      play() { if (!s.paused) return; s.paused = false; s.t0 = null; raf = requestAnimationFrame(loop); },
      get paused() { return s.paused; },
      destroy() { cancelAnimationFrame(raf); clearTimeout(timer); }
    };
  }

  root.MeePostman = { mount, ACTIONS, accent: ACCENT, label: 'Postman · AI agent', rev: 1, antennaTip: null };
})(typeof window !== 'undefined' ? window : globalThis);
