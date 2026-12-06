// Aperçu animé : le launcher change de thème, de couleur et de boutons toutes les 3,5 s.
const DEMOS = [
  { theme: "nuit",  accent: "#7c5cff", buttons: [["Discord", "#5865f2"], ["Boutique", "#7c5cff"], ["Règlement", "#3a3652"], ["Vote", "#2fb67c"]] },
  { theme: "foret", accent: "#3ecf7a", buttons: [["Discord", "#5865f2"], ["Site web", "#3ecf7a"], ["Wiki", "#2a4a37"]] },
  { theme: "ocean", accent: "#33aaff", buttons: [["Discord", "#5865f2"], ["Boutique", "#33aaff"], ["Carte", "#1d4163"], ["Vote", "#f0b44c"]] },
  { theme: "lave",  accent: "#ff6a3d", buttons: [["Discord", "#5865f2"], ["Boutique", "#ff6a3d"]] },
  { theme: "clair", accent: "#4f6bff", buttons: [["Discord", "#5865f2"], ["Site web", "#4f6bff"], ["Règlement", "#d5d8e6"], ["Vote", "#2fb67c"]] },
];
const preview = document.getElementById("preview");
const hero = document.getElementById("hero");
const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;

function textOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 160 ? "#14131c" : "#fff";
}

// Applique un thème du launcher (couleurs + fond) à une fenêtre d'aperçu.
function paint(pv, themeId, accent) {
  const t = THEMES[themeId], s = pv.style;
  s.setProperty("--p-bg", t.bg); s.setProperty("--p-panel", t.panel);
  s.setProperty("--p-text", t.text); s.setProperty("--p-muted", t.muted);
  s.setProperty("--p-accent", accent);
  s.backgroundImage = pv.classList.contains("is-modern")
    ? `radial-gradient(520px 420px at 78% 28%, ${accent}78, transparent), radial-gradient(420px 360px at 18% 100%, ${accent}46, transparent), linear-gradient(135deg, ${t.bg}, ${accent}6b)`
    : `linear-gradient(135deg, ${t.bg}, ${accent}46)`;
  return t;
}

// Aperçu du héros : seule la couleur d'accent du héros suit le thème (le reste du site garde sa couleur).
const swatches = document.getElementById("swatches");
let cur = 0;
function show(n) {
  cur = n;
  const d = DEMOS[n], t = paint(preview, d.theme, d.accent);
  hero.style.setProperty("--demo", d.accent);
  document.getElementById("mockCaption").textContent = `Thème ${t.label}`;
  const links = document.getElementById("pvLinks");
  links.innerHTML = "";
  for (const [label, color] of d.buttons) {
    const el = document.createElement("div");
    el.className = "pv-link";
    el.textContent = label;
    el.style.background = color;
    el.style.color = textOn(color);
    links.appendChild(el);
  }
  [...swatches.children].forEach((b, k) => b.setAttribute("aria-pressed", String(k === n)));
}
DEMOS.forEach((d, k) => {
  const b = document.createElement("button");
  b.type = "button";
  b.style.setProperty("--c", d.accent);
  b.title = `Thème ${THEMES[d.theme].label}`;
  b.setAttribute("aria-label", `Thème ${THEMES[d.theme].label}`);
  b.addEventListener("click", () => { stopAuto(); show(k); });
  swatches.appendChild(b);
});

// Défilement automatique des thèmes : s'arrête dès qu'on choisit un thème, en pause au survol.
let timer = 0, paused = false;
function stopAuto() { clearInterval(timer); timer = 0; }
if (!REDUCE) {
  timer = setInterval(() => { if (!paused && !document.hidden) show((cur + 1) % DEMOS.length); }, 3500);
  const mock = document.querySelector(".mock");
  mock.addEventListener("mouseenter", () => (paused = true));
  mock.addEventListener("mouseleave", () => (paused = false));
}
show(0);

// Fenêtres d'aperçu (960x580) mises à l'échelle de leur cadre.
document.querySelectorAll(".pv-frame").forEach(frame => {
  const pv = frame.querySelector(".preview");
  if (!pv) return;
  if (pv.dataset.theme) paint(pv, pv.dataset.theme, pv.dataset.accent);
  const fit = () => { pv.style.transform = `scale(${frame.clientWidth / 960})`; };
  new ResizeObserver(fit).observe(frame);
  fit();
});

// En-tête : fond flouté dès qu'on défile.
(function () {
  const head = document.getElementById("siteHead");
  if (!head) return;
  const on = () => head.classList.toggle("stuck", scrollY > 40);
  addEventListener("scroll", on, { passive: true });
  on();
})();

// Si on est déjà connecté, les boutons mènent directement au configurateur.
fetch("/api/me", { credentials: "same-origin" }).then(r => r.ok ? r.json() : null).then(me => {
  if (!me) return;
  document.getElementById("cta").innerHTML =
    `<a class="btn primary" href="/app.html">Ouvrir le configurateur</a>`;
  const [main, second] = document.getElementById("heroCta").children;
  main.firstChild.textContent = "Ouvrir mon configurateur";
  main.href = "/app.html";
  if (second) { second.textContent = "Mon profil"; second.href = "/profile.html"; }
  const band = document.getElementById("bandCta");
  band.firstChild.textContent = "Ouvrir le configurateur";
  band.href = "/app.html";
}).catch(() => {});

// ---------- Offres : apparition en cascade, barres qui se remplissent, prix qui défilent ----------
(function () {
  const plans = document.querySelectorAll(".plan, .zpanel");
  if (!plans.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fmt = n => n.toFixed(2).replace(".", ",");

  function countUp(el) {
    const target = parseFloat(el.dataset.count);
    if (reduce || isNaN(target)) { el.textContent = fmt(target); return; }
    const start = performance.now(), dur = 1100 + 150 * Number(el.closest(".plan").style.getPropertyValue("--d") || 0);
    (function tick(now) {
      const t = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(target * e);
      if (t < 1) requestAnimationFrame(tick);
    })(start);
  }

  function show(plan) {
    plan.classList.add("in");
    const n = plan.querySelector("[data-count]"); if (n) countUp(n);
  }

  if (!("IntersectionObserver" in window)) { plans.forEach(show); return; }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
  }, { threshold: 0.25 });
  plans.forEach(p => { const n = p.querySelector("[data-count]"); if (n) n.textContent = fmt(0); io.observe(p); });
})();
// ---------- Éléments Minecraft dessinés en pixel art (originaux, sans texture du jeu) ----------
(function () {
  const PIX = {
    diamond: { pal: { d: "#0b6f78", l: "#c8fbff", c: "#2de2e6", m: "#17b6c4" }, map: [
      "..dddd..", ".dllccd.", "dlcccmmd", "dcccmmmd", ".dcmmmd.", "..dmmd..", "...dd...", "........"] },
    xp: { pal: { d: "#3d9a14", L: "#e4ff9a", g: "#7ee02b" }, map: [
      "..dddd..", ".dLLggd.", "dLLggggd", "dLgggggd", "dgggggdd", "dggggggd", ".dggggd.", "..dddd.."] },
    chest: { pal: { d: "#4a2a0e", b: "#a8692a", y: "#f2c94c", h: "#c98a45" }, map: [
      ".dddddd.", "dhhhhhhd", "dbbbbbbd", "dddyyddd", "dbbyybbd", "dbbbbbbd", "dbbbbbbd", ".dddddd."] },
    flag: { pal: { d: "#1b1f2a", b: "#2a52be", w: "#f3f3f3", r: "#e23b3b" }, map: [
      "dddddddd", "dbbwwrrd", "dbbwwrrd", "dbbwwrrd", "dbbwwrrd", "dddddddd", "........", "........"] },
    cloud: { pal: { w: "#ffffff" }, map: [
      "...ww.....", ".wwwwwww..", "wwwwwwwwww", ".wwwwwwww."] },
  };
  function svg(name) {
    const d = PIX[name]; if (!d) return null;
    const h = d.map.length, w = d.map[0].length;
    let rects = "";
    d.map.forEach((row, y) => [...row].forEach((ch, x) => { if (d.pal[ch]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${d.pal[ch]}"/>`; }));
    return `<svg class="pix" viewBox="0 0 ${w} ${h}" aria-hidden="true">${rects}</svg>`;
  }
  document.querySelectorAll("[data-pix]").forEach(el => { const s = svg(el.dataset.pix); if (s) el.innerHTML = s; });

  // sol : herbe sur terre, avec un peu de bruit (même dessin à chaque chargement)
  const cv = document.getElementById("ground");
  if (cv) {
    const g = cv.getContext("2d"), W = cv.width, H = cv.height;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const grass = ["#5fbf2e", "#6fd13a", "#4ea824", "#79dc45"], dirt = ["#8a5a2b", "#7a4d22", "#96662f", "#6d4420"], stone = "#8a8f98";
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      let col;
      if (y === 0) col = grass[Math.floor(rnd() * grass.length)];
      else if (y === 1) col = rnd() < .45 ? grass[Math.floor(rnd() * 3)] : dirt[Math.floor(rnd() * dirt.length)];
      else col = rnd() < .07 ? stone : dirt[Math.floor(rnd() * dirt.length)];
      g.fillStyle = col; g.fillRect(x, y, 1, 1);
    }
  }

  // adresse du serveur : un clic la copie
  const zip = document.getElementById("zip"), state = document.getElementById("zipState");
  if (zip) zip.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText("play.zyranex.fr"); state.textContent = "Copié !"; }
    catch { state.textContent = "play.zyranex.fr"; }
    setTimeout(() => { state.textContent = "Copier"; }, 1800);
  });
})();
// ---------- Cartes, étapes, designs : apparition douce quand on arrive dessus ----------
(function () {
  const els = document.querySelectorAll(".rise");
  if (!els.length) return;
  if (REDUCE || !("IntersectionObserver" in window)) { els.forEach(s => s.classList.add("in")); return; }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  els.forEach(s => io.observe(s));
})();
