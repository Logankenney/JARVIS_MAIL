// Postman · the Jarvis Mail Mee agent (vMia). Rev 0, drawn in code on a canvas.
//
// An original talking paperclip with a postman's cap and a mail satchel. Silver wire body, big expressive eyes,
// postal-red accent. No antenna (house standard). Shown with the label "Postman · AI agent".
// Master copy: docs/mee/Postman/ in this repo until Jarvis registers him in docs/Mee Agents/Postman/.
//
// MeePostman.mount(canvas, { action }) returns { set(action), pause(), play(), destroy() }.
// Actions: idle, wave, deliver (an envelope rises from the satchel), think (dots), alert (red shield), done (tick).

(function (root) {
  const ACCENT = '#ff5a36';   // postal red
  const NAVY = '#1d2a4a';
  const INK = '#f4efe9';
  const SATCHEL = '#8a4b2a';

  function wire(ctx, t) {
    // The paperclip: three nested loops drawn as one continuous wire.
    const g = ctx.createLinearGradient(40, 0, 120, 0);
    g.addColorStop(0, '#9aa3ad'); g.addColorStop(0.45, '#eef2f6'); g.addColorStop(0.55, '#ffffff'); g.addColorStop(1, '#8c949e');
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 9;
    path(ctx, 2); ctx.stroke();
    ctx.strokeStyle = g; ctx.lineWidth = 7;
    path(ctx, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5;
    path(ctx, -1.5); ctx.stroke();
    ctx.restore();
  }
  function path(ctx, o) {
    ctx.beginPath();
    ctx.moveTo(88 + o, 62);
    ctx.lineTo(88 + o, 150);
    ctx.arc(74 + o, 150, 14, 0, Math.PI, false);
    ctx.lineTo(60 + o, 52);
    ctx.arc(82 + o, 52, 22, Math.PI, Math.PI * 2, false);
    ctx.lineTo(104 + o, 165);
    ctx.arc(78 + o, 165, 26, 0, Math.PI, false);
    ctx.lineTo(52 + o, 98);
  }

  function eyes(ctx, t, s) {
    const blink = (t % 3600) > 3440;
    const look = s.action === 'alert' ? 0 : Math.sin(t / 1400) * 2.2;
    for (const x of [72, 95]) {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(x, 74, 9.5, blink ? 1.2 : 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!blink) {
        ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(x + look, 77, 4.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + look + 1.6, 75.2, 1.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Brows: raised when he has something to say, angled down on an alert.
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    const up = s.action === 'alert' ? 0 : (s.action === 'think' ? 4 : 2 + Math.sin(t / 700) * 0.8);
    ctx.beginPath(); ctx.moveTo(64, 60 - up); ctx.quadraticCurveTo(72, 55 - up, 80, s.action === 'alert' ? 62 : 59 - up); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(88, s.action === 'alert' ? 62 : 59 - up); ctx.quadraticCurveTo(96, 55 - up, 104, 60 - up); ctx.stroke();
  }

  function cap(ctx, tilt) {
    ctx.save();
    ctx.translate(82, 30); ctx.rotate(tilt);
    // Crown
    ctx.fillStyle = NAVY; ctx.strokeStyle = '#0c1224'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-25, 4); ctx.quadraticCurveTo(-26, -14, 0, -16); ctx.quadraticCurveTo(26, -14, 25, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Red band
    ctx.fillStyle = ACCENT; ctx.fillRect(-25, -2, 50, 6);
    // Visor
    ctx.fillStyle = '#0c1224'; ctx.beginPath(); ctx.ellipse(8, 6, 24, 5, 0.08, 0, Math.PI); ctx.fill();
    // Badge: a tiny envelope
    ctx.fillStyle = INK; ctx.fillRect(-6, -12, 12, 8);
    ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(0, -7); ctx.lineTo(6, -12); ctx.stroke();
    ctx.restore();
  }

  function satchel(ctx, t, s) {
    ctx.strokeStyle = SATCHEL; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(62, 96); ctx.lineTo(108, 128); ctx.stroke();
    ctx.fillStyle = SATCHEL; ctx.strokeStyle = '#4a2512'; ctx.lineWidth = 1.5;
    roundRect(ctx, 100, 124, 34, 26, 5); ctx.fill(); ctx.stroke();
    // Envelope peeking out, rises on deliver
    const rise = s.action === 'deliver' ? 6 + Math.abs(Math.sin(t / 260)) * 14 : 0;
    ctx.fillStyle = INK; ctx.fillRect(105, 118 - rise, 24, 15);
    ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(105, 118 - rise); ctx.lineTo(117, 126 - rise); ctx.lineTo(129, 118 - rise); ctx.stroke();
    // Flap
    ctx.fillStyle = '#a65a33'; roundRect(ctx, 100, 124, 34, 10, 4); ctx.fill();
    ctx.fillStyle = ACCENT; ctx.beginPath(); ctx.arc(117, 132, 2.6, 0, Math.PI * 2); ctx.fill();
  }

  function bubble(ctx, t, s) {
    if (s.action === 'idle') return;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.6;
    roundRect(ctx, 112, 18, 42, 30, 9); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(118, 46); ctx.lineTo(110, 56); ctx.lineTo(126, 47); ctx.fill();
    const cx = 133, cy = 33;
    if (s.action === 'think' || s.action === 'deliver') {
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i === Math.floor(t / 300) % 3 ? ACCENT : '#c7c0b8'; ctx.beginPath(); ctx.arc(cx - 9 + i * 9, cy, 3, 0, Math.PI * 2); ctx.fill(); }
    } else if (s.action === 'alert') {
      ctx.fillStyle = ACCENT; ctx.beginPath(); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 9, cy - 7); ctx.lineTo(cx + 8, cy + 3); ctx.quadraticCurveTo(cx, cy + 12, cx, cy + 12); ctx.quadraticCurveTo(cx, cy + 12, cx - 8, cy + 3); ctx.lineTo(cx - 9, cy - 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 1.3, cy - 6, 2.6, 9); ctx.fillRect(cx - 1.3, cy + 5, 2.6, 2.6);
    } else if (s.action === 'done' || s.action === 'wave') {
      ctx.strokeStyle = '#2fae5b'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 9, cy); ctx.lineTo(cx - 2, cy + 7); ctx.lineTo(cx + 10, cy - 7); ctx.stroke();
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function draw(ctx, t, s) {
    const W = 160, H = 200;
    ctx.clearRect(0, 0, W, H);
    // Ground shadow
    ctx.fillStyle = 'rgba(255,90,54,.18)'; ctx.beginPath(); ctx.ellipse(80, 194, 40, 5, 0, 0, Math.PI * 2); ctx.fill();
    const bob = s.paused ? 0 : Math.sin(t / 600) * 2;
    const sway = s.action === 'wave' ? Math.sin(t / 160) * 0.12 : (s.paused ? 0 : Math.sin(t / 1300) * 0.025);
    ctx.save();
    ctx.translate(80, 190 + bob); ctx.rotate(sway); ctx.translate(-80, -190);
    wire(ctx, t);
    satchel(ctx, t, s);
    eyes(ctx, t, s);
    cap(ctx, s.action === 'wave' ? -0.18 + Math.sin(t / 160) * 0.08 : -0.06);
    ctx.restore();
    bubble(ctx, t, s);
  }

  function mount(canvas, opts = {}) {
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = 160 * dpr; canvas.height = 200 * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const s = { action: opts.action || 'wave', paused: reduce };
    let raf = 0, start = performance.now();
    const loop = (now) => { draw(ctx, now - start, s); if (!s.paused) raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    if (s.action === 'wave') setTimeout(() => { if (s.action === 'wave') s.action = 'idle'; }, 2400);
    return {
      set(action) { s.action = action; if (s.paused) draw(ctx, 0, s); },
      pause() { s.paused = true; cancelAnimationFrame(raf); draw(ctx, 0, s); },
      play() { if (!s.paused) return; s.paused = false; start = performance.now(); raf = requestAnimationFrame(loop); },
      get paused() { return s.paused; },
      destroy() { cancelAnimationFrame(raf); }
    };
  }

  root.MeePostman = { mount, accent: ACCENT, label: 'Postman · AI agent', antennaTip: null };
})(typeof window !== 'undefined' ? window : globalThis);
