// Fond animé « Minecraft » : blocs en pixel art qui flottent, orbes d'expérience et étoiles.
// Tout est dessiné ici (aucune texture du jeu). S'arrête quand l'onglet est caché, figé si l'appareil demande moins d'animations.
(() => {
  const script = document.currentScript || document.querySelector('script[src^="bg.js"]');
  const soft = script && script.dataset.mode === "soft";        // « soft » : plus discret (page du configurateur)
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Mouvement : activé par défaut sauf si l'appareil demande moins d'animations ; le bouton « Fond animé » permet de choisir (choix retenu).
  let saved = null; try { saved = localStorage.getItem("mcbg"); } catch (e) {}
  let motion = saved === "on" ? true : saved === "off" ? false : !reduce;

  const cv = document.createElement("canvas");
  cv.id = "mcbg";
  cv.setAttribute("aria-hidden", "true");
  Object.assign(cv.style, { position: "fixed", inset: "0", width: "100%", height: "100%", zIndex: "-1", pointerEvents: "none" });
  document.body.prepend(cv);
  const ctx = cv.getContext("2d");

  const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- sprites : cube isométrique 16x16 dessiné pixel par pixel ----------
  const GRASS = ["#5fbf2e", "#6fd13a", "#4ea824", "#79dc45"];
  const DIRT = ["#8a5a2b", "#7a4d22", "#96662f", "#6d4420"];
  const STONE = ["#8a8f98", "#7d828b", "#969ba3", "#70757d"];
  const PLANK = ["#b8854a", "#a8763c", "#c4935a", "#9a6b34"];
  const OBSID = ["#2a1b3d", "#1f1430", "#34244a", "#171021"];
  const TYPES = {
    grass: { top: GRASS, side: DIRT, strip: GRASS },
    dirt: { top: DIRT, side: DIRT },
    stone: { top: STONE, side: STONE },
    diamond: { top: STONE, side: STONE, speck: ["#2de2e6", "#a6fbff"], chance: 0.13 },
    planks: { top: PLANK, side: PLANK, lines: true },
    obsidian: { top: OBSID, side: OBSID, speck: ["#7a4bd6", "#a67bff"], chance: 0.07 },
  };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  const inside = (poly, x, y) => {
    let s = 0;
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
      const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (c !== 0) { if (s && Math.sign(c) !== s) return false; s = Math.sign(c); }
    }
    return true;
  };
  const TOP = [[8, 0], [16, 4], [8, 8], [0, 4]], LEFT = [[0, 4], [8, 8], [8, 16], [0, 12]], RIGHT = [[8, 8], [16, 4], [16, 12], [8, 16]];

  function makeSprite(name, seed) {
    const t = TYPES[name], rnd = seeded(seed), S = 16;
    const c = document.createElement("canvas"); c.width = c.height = S;
    const g = c.getContext("2d"), img = g.createImageData(S, S);
    const face = (x, y) => inside(TOP, x, y) ? 0 : inside(LEFT, x, y) ? 1 : inside(RIGHT, x, y) ? 2 : -1;
    const shade = [1, 0.8, 0.6];
    const mask = [];
    for (let y = 0; y < S; y++) { mask[y] = []; for (let x = 0; x < S; x++) mask[y][x] = face(x + 0.5, y + 0.5); }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const f = mask[y][x]; if (f < 0) continue;
      let pal = f === 0 ? t.top : t.side;
      if (t.strip && f > 0) {                                   // herbe qui déborde sur les côtés
        const edge = f === 1 ? 4 + x * 0.5 : 8 - (x - 8) * 0.5;
        if (y - edge < 3) pal = t.strip;
      }
      let col = hex(pal[Math.floor(rnd() * pal.length)]);
      if (t.speck && rnd() < t.chance) col = hex(t.speck[Math.floor(rnd() * t.speck.length)]);
      if (t.lines && y % 4 === 3) col = col.map(v => v * 0.78);
      let k = shade[f];
      const edgePx = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !(mask[y + dy] && mask[y + dy][x + dx] >= 0));
      if (edgePx) k *= 0.62;                                     // contour sombre
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, col[0] * k); img.data[i + 1] = Math.min(255, col[1] * k); img.data[i + 2] = Math.min(255, col[2] * k); img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  const names = Object.keys(TYPES);
  const sprites = names.map((n, i) => makeSprite(n, 11 + i * 97));

  // ---------- pioches et épées en pixel art (dessinées à la main, 16x16, avec contour sombre) ----------
  const MATS = {
    diamond: ["#0b6f78", "#2de2e6", "#bffcff"], iron: ["#6b7380", "#c5ccd6", "#f2f5f8"], gold: ["#9a6a12", "#f2c13a", "#fff2a8"], stone: ["#5d626b", "#9aa0a9", "#c8ccd2"],
  };
  const WOOD = ["#5b3a1a", "#8a5a2b"];
  function line(plot, x0, y0, x1, y1) {                                   // tracé de Bresenham
    let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
    for (;;) { plot(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  function makeTool(kind, mat) {
    const S = 16, m = MATS[mat], grid = Array.from({ length: S }, () => Array(S).fill(null));
    const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) grid[y][x] = c; };
    if (kind === "pick") {
      line((x, y) => { put(x, y, WOOD[1]); put(x + 1, y, WOOD[0]); }, 1, 14, 10, 5);                     // manche
      let px = -1, py = -1;
      for (let i = 0; i <= 28; i++) {                                                                    // tête : arc au sommet du manche
        const t = i / 28, x = Math.round((1 - t) * (1 - t) * 2 + 2 * t * (1 - t) * 12 + t * t * 15), y = Math.round((1 - t) * (1 - t) * 5 + 2 * t * (1 - t) * 0 + t * t * 10);
        if (x === px && y === py) continue; px = x; py = y;
        put(x, y, m[1]); put(x, y + 1, m[0]); put(x - 1, y, m[2] && i < 14 ? m[2] : m[1]);
      }
    } else {
      line((x, y) => { put(x, y, m[1]); put(x + 1, y, m[0]); put(x, y - 1, m[2]); }, 5, 10, 14, 1);       // lame
      line((x, y) => put(x, y, "#d9a441"), 2, 9, 6, 13);                                                 // garde
      line((x, y) => put(x, y, WOOD[1]), 4, 11, 1, 14);                                                  // poignée
      put(0, 15, "#d9a441");                                                                             // pommeau
    }
    const c = document.createElement("canvas"); c.width = c.height = S;
    const g = c.getContext("2d");
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (grid[y][x]) { g.fillStyle = grid[y][x]; g.fillRect(x, y, 1, 1); }
      else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy] && grid[y + dy][x + dx])) { g.fillStyle = "#16151f"; g.fillRect(x, y, 1, 1); }
    }
    return c;
  }
  const toolSprites = [];
  for (const mat of ["diamond", "iron", "gold", "stone"]) { toolSprites.push(makeTool("pick", mat)); toolSprites.push(makeTool("sword", mat)); }

  // ---------- serveurs dédiés : unités de baie 1U / 2U et baies complètes, dessinées au pixel près ----------
  const SRV = { body: "#3b4252", hi: "#5a6479", sh: "#222733", vent: "#1b1f2a", bay: "#2b3140", bayHi: "#4a5368", leds: ["#35e06b", "#33aaff", "#ffb02e"] };
  const KINDS = {
    u1: { w: 28, h: 6, units: [6] },
    u2: { w: 28, h: 10, units: [10] },
    rack: { w: 16, h: 30, units: [6, 6, 6, 6, 6] },       // une baie : 5 serveurs 1U empilés
  };
  // une unité : face avant, aération à gauche, baies de disques, voyants à droite qui clignotent
  function unit(c, x, y, s, w, h, t, ph, wide) {
    const R = (rx, ry, rw, rh, col) => { c.fillStyle = col; c.fillRect(x + rx * s, y + ry * s, rw * s, rh * s); };
    R(0, 0, w, h, SRV.body);
    R(0, 0, w, 1, SRV.hi);                                   // arête haute éclairée
    R(0, h - 1, w, 1, SRV.sh);                               // ombre du bas
    R(0, 0, 1, h, SRV.sh);
    if (wide) {
      for (let i = 0; i < 6; i++) R(2 + i * 2, 2, 1, h - 4, SRV.vent);            // grille d'aération
      for (let i = 0; i < 3; i++) { R(15 + i * 3, 1, 2, h - 2, SRV.bay); R(15 + i * 3, 1, 2, 1, SRV.bayHi); }  // baies de disques
      for (let i = 0; i < 3; i++) {                                                // 3 voyants
        const on = Math.sin(t * (0.003 + i * 0.0011) + ph * (i + 1)) > -0.25;
        R(w - 4 + i, Math.floor(h / 2) - 1, 1, 1, on ? SRV.leds[i] : SRV.vent);
      }
    } else {
      for (let i = 0; i < 3; i++) R(2 + i * 2, 1, 1, h - 2, SRV.vent);
      const on = Math.sin(t * 0.004 + ph) > -0.2;
      R(w - 3, Math.floor(h / 2), 1, 1, on ? SRV.leds[ph > 3 ? 0 : 1] : SRV.vent);
    }
  }
  function drawServer(c, sv, x, y, t, a) {
    const k = KINDS[sv.kind], s = sv.s;
    c.globalAlpha = a;
    if (sv.kind === "rack") {
      c.fillStyle = SRV.sh; c.fillRect(x - s, y - s, (k.w + 2) * s, (k.h + 2) * s);          // châssis de la baie
      let yy = y;
      k.units.forEach((h, i) => { unit(c, x, yy, s, k.w, h, t, sv.ph + i * 1.7, false); yy += h * s; });
    } else {
      unit(c, x, y, s, k.w, k.h, t, sv.ph, true);
    }
    // lueur discrète des voyants
    c.globalAlpha = a * 0.18; c.fillStyle = "#35e06b"; c.fillRect(x + (k.w - 5) * s, y + s, 4 * s, 2 * s);
    c.globalAlpha = 1;
  }

  // ---------- scène ----------
  let W = 0, H = 0, dpr = 1, blocks = [], orbs = [], stars = [], servers = [];
  const rand = (a, b) => a + Math.random() * (b - a);
  const density = soft ? 0.6 : 1;

  function spawnBlock(first, pool) {
    pool = pool || sprites;
    const s = [2, 2, 3, 3, 4][Math.floor(Math.random() * 5)];   // taille du pixel : plus gros = plus « proche »
    return {
      pool, sp: pool[Math.floor(Math.random() * pool.length)], s,
      bx: rand(-20, W + 20), y: first ? rand(0, H) : H + 16 * s + rand(0, 80),
      vy: 0.12 + s * 0.07 + Math.random() * 0.12, amp: rand(10, 36), freq: rand(0.0004, 0.0011), ph: rand(0, 6.28),
      a: (0.1 + s * 0.045) * (soft ? 0.7 : 1),
    };
  }
  function spawnOrb(first) {
    return { x: rand(0, W), y: first ? rand(0, H) : H + 20, vy: rand(0.25, 0.7), ph: rand(0, 6.28), s: Math.random() < 0.5 ? 3 : 4, sw: rand(0.0006, 0.0014), amp: rand(6, 22), bx: 0 };
  }
  function spawnServer(first) {
    const kind = ["u1", "u1", "u2", "rack"][Math.floor(Math.random() * 4)], s = [2, 3, 3, 4][Math.floor(Math.random() * 4)], k = KINDS[kind];
    return {
      kind, s, ph: rand(0, 6.28),
      bx: rand(10, Math.max(20, W - k.w * s - 10)), amp: rand(6, 20), freq: rand(0.0004, 0.0009),
      y: first ? rand(0, H) : H + rand(10, 200),                 // ils entrent par le bas
      vy: 0.2 + s * 0.09 + Math.random() * 0.15,                 // et montent, comme tout le reste du fond
      a: (0.16 + s * 0.04) * (soft ? 0.7 : 1),
    };
  }
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const area = W * H;
    const nb = Math.max(6, Math.min(34, Math.round(area / 52000 * density)));
    const no = Math.max(4, Math.min(18, Math.round(area / 90000 * density)));
    const ns = Math.max(24, Math.min(150, Math.round(area / 9000 * density)));
    blocks = Array.from({ length: nb }, () => spawnBlock(true));
    const nt = Math.max(4, Math.min(14, Math.round(area / 100000 * density)));      // pioches et épées
    for (let i = 0; i < nt; i++) blocks.push(spawnBlock(true, toolSprites));
    orbs = Array.from({ length: no }, () => { const o = spawnOrb(true); o.bx = o.x; return o; });
    const nv = Math.max(3, Math.min(9, Math.round(area / 150000 * density)));
    servers = Array.from({ length: nv }, () => spawnServer(true));
    stars = Array.from({ length: ns }, () => ({ x: rand(0, W), y: rand(0, H), s: Math.random() < 0.8 ? 1 : 2, ph: rand(0, 6.28), f: rand(0.0008, 0.0024) }));
  }

  function frame(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;

    // étoiles qui scintillent
    for (const s of stars) {
      const a = (0.18 + 0.32 * (0.5 + 0.5 * Math.sin(t * s.f + s.ph))) * (soft ? 0.6 : 1);
      ctx.fillStyle = `rgba(200,210,255,${a})`;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s);
    }
    // serveurs dédiés : ils montent derrière les blocs
    for (const sv of servers.slice().sort((p, q) => p.s - q.s)) {
      drawServer(ctx, sv, Math.round(sv.bx + Math.sin(t * sv.freq + sv.ph) * sv.amp), Math.round(sv.y), t, sv.a);
      if (motion) { sv.y -= sv.vy; if (sv.y < -KINDS[sv.kind].h * sv.s - 20) Object.assign(sv, spawnServer(false)); }
    }
    // orbes d'expérience : halo + noyau en 3 teintes
    for (const o of orbs) {
      const pulse = 0.55 + 0.45 * Math.sin(t * 0.004 + o.ph), x = Math.round(o.bx + Math.sin(t * o.sw + o.ph) * o.amp), y = Math.round(o.y), s = o.s;
      ctx.fillStyle = `rgba(126,224,43,${0.1 * pulse * (soft ? 0.7 : 1)})`;
      ctx.fillRect(x - s * 2, y - s * 2, s * 5, s * 5);
      ctx.fillStyle = `rgba(126,224,43,${0.7 * pulse + 0.15})`; ctx.fillRect(x - s, y - s, s * 3, s * 3);
      ctx.fillStyle = `rgba(217,255,138,${0.9 * pulse})`; ctx.fillRect(x - s, y - s, s, s);
      if (motion) { o.y -= o.vy; if (o.y < -20) { Object.assign(o, spawnOrb(false)); o.bx = o.x; } }
    }
    // blocs en pixel art, du plus lointain au plus proche
    for (const b of blocks.slice().sort((p, q) => p.s - q.s)) {
      const size = 16 * b.s, x = Math.round(b.bx + Math.sin(t * b.freq + b.ph) * b.amp - size / 2), y = Math.round(b.y - size / 2);
      ctx.globalAlpha = b.a;
      ctx.drawImage(b.sp, x, y, size, size);
      if (motion) { b.y -= b.vy; if (b.y < -size) Object.assign(b, spawnBlock(false, b.pool)); }
    }
    ctx.globalAlpha = 1;
  }

  let raf = 0, running = false;
  function loop(t) { frame(t); raf = requestAnimationFrame(loop); }
  function start() { if (running || !motion) return; running = true; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  resize();
  frame(0);                                                       // une image fixe suffit si l'animation est réduite
  start();
  addEventListener("resize", () => { resize(); frame(performance.now()); });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  // bouton discret pour activer / couper le mouvement
  const btn = document.createElement("button");
  btn.type = "button"; btn.id = "mcbg-toggle";
  const paint = () => { btn.setAttribute("aria-pressed", String(motion)); btn.textContent = (motion ? "⏸" : "▶") + " Fond animé"; btn.title = motion ? "Mettre le fond en pause" : "Animer le fond"; };
  Object.assign(btn.style, { position: "fixed", right: "14px", bottom: "14px", zIndex: "40", font: "600 12px system-ui, sans-serif", color: "#cfcbe6", cursor: "pointer",
    background: "rgba(20,18,29,.82)", border: "1px solid rgba(255,255,255,.14)", borderRadius: "99px", padding: "6px 12px", backdropFilter: "blur(6px)" });
  btn.addEventListener("click", () => {
    motion = !motion; try { localStorage.setItem("mcbg", motion ? "on" : "off"); } catch (e) {}
    if (motion) start(); else stop();
    paint();
  });
  paint(); document.body.appendChild(btn);
})();
