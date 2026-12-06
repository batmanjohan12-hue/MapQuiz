// ============================================================
//  MAP QUIZ — Confeti local (sin CDN ni dependencias externas)
//  Expone window.confetti({ particleCount, spread, origin })
// ============================================================
(function () {
  function confetti(opts) {
    opts = opts || {};
    const count = Math.max(1, Math.min(400, Number(opts.particleCount) || 150));
    const spread = ((Number(opts.spread) || 80) * Math.PI) / 180;
    const originY = opts.origin && typeof opts.origin.y === 'number' ? opts.origin.y : 0.6;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';
    document.body.appendChild(canvas);

    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    ctx.scale(dpr, dpr);

    const colors = ['#6366f1', '#22d3ee', '#f59e0b', '#ef4444', '#10b981', '#ec4899', '#8b5cf6'];
    const originX = width / 2;
    const originYpx = height * originY;
    const parts = [];

    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      const speed = 6 + Math.random() * 9;
      parts.push({
        x: originX,
        y: originYpx,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4 + Math.random() * 6,
        color: colors[(Math.random() * colors.length) | 0],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.35,
        life: 1,
      });
    }

    let raf = 0;
    let detenido = false;
    const inicio = performance.now();

    function frame(now) {
      if (detenido) return;
      const t = Math.min((now - inicio) / 1000, 3);
      ctx.clearRect(0, 0, width, height);
      let vivos = 0;

      for (const p of parts) {
        p.vy += 0.28;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life = Math.max(0, 1 - t / 2.2);

        if (p.life > 0 && p.y < height + 60) {
          vivos++;
          ctx.save();
          ctx.globalAlpha = p.life;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          ctx.restore();
        }
      }

      if (vivos > 0) raf = requestAnimationFrame(frame);
      else { detenido = true; canvas.remove(); }
    }

    raf = requestAnimationFrame(frame);

    setTimeout(() => {
      if (!detenido) {
        detenido = true;
        cancelAnimationFrame(raf);
        canvas.remove();
      }
    }, 3200);
  }

  window.confetti = confetti;
})();
