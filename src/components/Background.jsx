// components/ParticleBackground.js
import { useEffect, useRef, useState} from 'react';

const CFG = {
  spacing: 17,
  dotSize: 1.6,
  spring: 0.012,
  damping: 0.88,
  radius: 130,
  pushForce: 0.55,
  swirlForce: 0.42,
  maxSpeed: 28,
  baseHue: 215,
  hueRange: 130,
  mobileBreakpoint: 768,
};

export default function ParticleBackground() {
  const canvasRef = useRef(null);

  // ---------- Mobile state ----------
  const [isMobile, setIsMobile] = useState(
    window.innerWidth < CFG.mobileBreakpoint
  );

  // Keep a ref in sync so the animation loop can read it without re-running the effect
  const isMobileRef = useRef(isMobile);

  useEffect(() => {
    isMobileRef.current = isMobile;
  }, [isMobile]);

  // Listen for viewport changes (resize / rotation) to update the state
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${CFG.mobileBreakpoint - 1}px)`);

    const update = () => setIsMobile(mq.matches);
    mq.addEventListener('change', update);

    // Also handle orientation change on some browsers
    window.addEventListener('resize', update);

    return () => {
      mq.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  // Listen for viewport changes (resize / rotation) to update the state
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${CFG.mobileBreakpoint - 1}px)`);

    const update = () => setIsMobile(mq.matches);
    mq.addEventListener('change', update);

    return () => {
      mq.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    let W = 0, H = 0, DPR = 1, count = 0;
    let ox, oy, px, py, vx, vy;
    let rafId = null;

    const mouse = { x: -9999, y: -9999, px: -9999, py: -9999, active: false };

    // ---------- Setup ----------
    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * DPR;
      canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.fillStyle = '#05060a';
      ctx.fillRect(0, 0, W, H);
      buildGrid();
    }

    function buildGrid() {
      const cols = Math.ceil(W / CFG.spacing) + 1;
      const rows = Math.ceil(H / CFG.spacing) + 1;
      count = cols * rows;

      ox = new Float32Array(count);
      oy = new Float32Array(count);
      px = new Float32Array(count);
      py = new Float32Array(count);
      vx = new Float32Array(count);
      vy = new Float32Array(count);

      let i = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ox[i] = c * CFG.spacing;
          oy[i] = r * CFG.spacing;
          px[i] = ox[i];
          py[i] = oy[i];
          i++;
        }
      }
    }

    // ---------- Input ----------
    function setPointer(x, y) {
      mouse.x = x;
      mouse.y = y;
      mouse.active = true;
    }

    const onMouseMove = (e) => {
      if (isMobileRef.current) return;
      if (mouse.active) {
        mouse.px = mouse.x;
        mouse.py = mouse.y;
      }
      mouse.px = mouse.x;
      mouse.py = mouse.y;
      setPointer(e.clientX, e.clientY);
    };

    const onTouchMove = (e) => {
    if (isMobileRef.current) return;
    const t = e.touches[0];
    mouse.px = mouse.x;
    mouse.py = mouse.y;
    setPointer(t.clientX, t.clientY);
    // no e.preventDefault()
  };

    const onTouchStart = (e) => {
      if (isMobileRef.current) return;
      const t = e.touches[0];
      mouse.px = t.clientX;
      mouse.py = t.clientY;
      setPointer(t.clientX, t.clientY);
    };

    const endPointer = () => {
      mouse.active = false;
      mouse.x = mouse.y = -9999;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('mouseleave', endPointer);
    window.addEventListener('touchend', endPointer);
    window.addEventListener('blur', endPointer);

    // ---------- Physics + Render ----------
    function step() {
      const {
        spring, damping, radius, pushForce, swirlForce,
        maxSpeed, baseHue, hueRange, dotSize,
      } = CFG;
      const r2 = radius * radius;

      const mxv = mouse.x - mouse.px;
      const myv = mouse.y - mouse.py;
      const hasCursor = mouse.active && !isMobileRef.current;

      for (let i = 0; i < count; i++) {
        let fx = (ox[i] - px[i]) * spring;
        let fy = (oy[i] - py[i]) * spring;

        if (hasCursor) {
          const dx = px[i] - mouse.x;
          const dy = py[i] - mouse.y;
          const d2 = dx * dx + dy * dy;

          if (d2 < r2 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const falloff = 1 - d / radius;
            const f = falloff * falloff;
            const nx = dx / d;
            const ny = dy / d;

            fx += nx * f * pushForce * 8;
            fy += ny * f * pushForce * 8;

            const speed = Math.hypot(mxv, myv);
            const swirl = Math.min(speed * 0.06, 1) * f * swirlForce * 8;
            fx += -ny * swirl;
            fy += nx * swirl;
          }
        }

        vx[i] = (vx[i] + fx) * damping;
        vy[i] = (vy[i] + fy) * damping;

        const sp2 = vx[i] * vx[i] + vy[i] * vy[i];
        if (sp2 > maxSpeed * maxSpeed) {
          const s = maxSpeed / Math.sqrt(sp2);
          vx[i] *= s;
          vy[i] *= s;
        }

        px[i] += vx[i];
        py[i] += vy[i];
      }

      render();
      rafId = requestAnimationFrame(step);
    }

    function render() {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(5, 6, 10, 0.45)';
      ctx.fillRect(0, 0, W, H);

      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < count; i++) {
        const spd = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
        const t = Math.min(spd / 10, 1);          // 0 = resting, 1 = hot
        const r = CFG.dotSize + t * 2.6;          // size still grows with speed

        ctx.beginPath();
        ctx.arc(px[i], py[i], r, 0, 6.2832);
        ctx.fillStyle = 'rgba(130, 24, 26, 0.35)';    
        ctx.fill();
      }
    }

    // ---------- Boot ----------
    window.addEventListener('resize', resize);
    resize();

    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, W, H);

    rafId = requestAnimationFrame(step);

    // ---------- Cleanup (critical!) ----------
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('mouseleave', endPointer);
      window.removeEventListener('touchend', endPointer);
      window.removeEventListener('blur', endPointer);
    };
  }, []); // empty deps → runs once on mount

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full -z-10"
      style={{ pointerEvents: 'none',
               willChange: 'transform',
               transform: 'translateZ(0)',
               backfaceVisibility: 'hidden'
            }}
    />
  );
}
