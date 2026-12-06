const form = document.getElementById("form");
const preview = document.getElementById("preview");
const msg = document.getElementById("msg");
let theme = "nuit";
let layout = "modern";                   // design complet de la fenêtre : "classic" ou "modern" (nouveaux comptes : moderne)
let ready = false;                       // true une fois la config serveur chargée
const images = { logo: "", background: "" };
let customFont = "";                     // data:URL de la police .ttf téléversée
let buttons = [];                        // [{label, url, color}]
const MAX_BUTTONS = 8;

async function api(path, opts = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  if (res.status === 401) { location.href = "/login.html"; throw new Error("Non connecté"); }
  return res;
}

// ---------- Thèmes ----------
const themesBox = document.getElementById("themes");
for (const [id, t] of Object.entries(THEMES)) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "theme";
  b.dataset.id = id;
  b.setAttribute("role", "radio");
  b.innerHTML = `<span class="sw" style="background:linear-gradient(135deg,${t.bg} 55%,${t.panel})"><i style="background:${t.muted}"></i></span><span class="tn">${t.label}</span>`;
  b.onclick = () => { theme = id; update(); };
  themesBox.appendChild(b);
}

// ---------- Polices ----------
const fontSel = document.getElementById("fontSel");
fontSel.innerHTML = FONTS.map(f => `<option value="${f.id}">${f.label}</option>`).join("");
const dropFont = document.getElementById("dropFont");
const fontClear = document.getElementById("fontClear");

function setCustomFont(dataUrl, name) {
  customFont = dataUrl;
  dropFont.classList.toggle("has", !!dataUrl);
  dropFont.querySelector(".nm").textContent = dataUrl ? (name || "Police personnalisée") : "Ou téléverser ta police (.ttf)";
  fontClear.hidden = !dataUrl;
  fontSel.disabled = !!dataUrl;
  if (!dataUrl) { update(); return; }
  new FontFace("ALCustom", `url(${dataUrl})`).load()
    .then(f => { document.fonts.add(f); update(); })
    .catch(() => { setMsg("Police illisible : utilise un fichier .ttf valide.", "err"); setCustomFont("", ""); });
}
document.getElementById("fontFile").addEventListener("change", e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  if (!/\.ttf$/i.test(f.name)) return setMsg("Seules les polices .ttf sont acceptées.", "err");
  if (f.size > 2 * 1024 * 1024) return setMsg("Police trop lourde (2 Mo max).", "err");
  const r = new FileReader();
  r.onload = () => setCustomFont(r.result, f.name);
  r.readAsDataURL(f);
});
fontClear.onclick = () => setCustomFont("", "");

// ---------- Boutons personnalisés ----------
const btnList = document.getElementById("btnList");
const btnAdd = document.getElementById("btnAdd");
const PRESETS = ["Discord", "Site web", "Boutique", "Règlement", "Vote", "Wiki"];

function field(type, placeholder, value, max, onInput) {
  const i = document.createElement("input");
  i.type = type; i.placeholder = placeholder; i.value = value;
  if (max) i.maxLength = max;
  i.addEventListener("input", () => onInput(i.value));
  return i;
}

const okUrl = u => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u);
const X_ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

function renderButtons() {
  btnList.innerHTML = "";
  buttons.forEach((b, i) => {
    const row = document.createElement("div");
    row.className = "btn-row";
    const n = i + 1;
    const pick = document.createElement("label");
    pick.className = "swatch-pick sm";
    pick.title = "Couleur du bouton";
    const color = field("color", "", b.color, 0, v => { b.color = v; update(); });
    color.setAttribute("aria-label", `Couleur du bouton ${n}`);
    pick.append(color);
    const label = field("text", "Texte du bouton", b.label, 24, v => { b.label = v; update(); });
    label.className = "b-label";
    label.setAttribute("aria-label", `Texte du bouton ${n}`);
    const url = field("url", "https://…", b.url, 500, v => { b.url = v; update(); });
    url.className = "b-url";
    url.spellcheck = false;
    url.setAttribute("aria-label", `Lien du bouton ${n}`);
    // « discord.gg/abc » → « https://discord.gg/abc » : on complète le protocole oublié.
    url.addEventListener("blur", () => {
      const v = url.value.trim();
      if (v && !/^[a-z]+:/i.test(v) && /^[^\s/]+\.[^\s]+/.test(v)) { url.value = b.url = "https://" + v; update(); }
    });
    const del = document.createElement("button");
    del.type = "button"; del.className = "icon-btn"; del.innerHTML = X_ICON;
    del.title = "Supprimer ce bouton"; del.setAttribute("aria-label", `Supprimer le bouton ${n}`);
    del.onclick = () => {
      buttons.splice(i, 1); renderButtons(); update();
      (btnList.children[Math.min(i, buttons.length - 1)]?.querySelector(".b-label") || btnAdd).focus();
    };
    row.append(pick, label, url, del);
    btnList.appendChild(row);
  });
  const full = buttons.length >= MAX_BUTTONS;
  btnAdd.disabled = full;
  btnAdd.textContent = full ? "8 boutons maximum" : "+ Bouton personnalisé";
  const used = new Set(buttons.map(b => b.label.trim().toLowerCase()));
  chips.forEach((c, i) => { c.hidden = full || used.has(PRESETS[i].toLowerCase()); });
}

function addButton(label = "") {
  if (buttons.length >= MAX_BUTTONS) return;
  buttons.push({ label, url: "", color: form.elements.accent.value });
  renderButtons();
  update();
  const row = btnList.lastElementChild;
  row.querySelector(label ? ".b-url" : ".b-label").focus();
}
btnAdd.onclick = () => addButton();
document.getElementById("btnChips").innerHTML = PRESETS.map(p => `<button type="button" class="chip">+ ${p}</button>`).join("");
const chips = [...document.querySelectorAll("#btnChips .chip")];
chips.forEach((c, i) => c.onclick = () => addButton(PRESETS[i]));

// ---------- Versions et formats ----------
const verSel = document.getElementById("mcVersion");
let allVersions = ["1.20.1"];
let fabricVersions = ["1.20.1"];
let wantedVersion = "1.20.1";
// Spigot (BuildTools) couvre 1.8 et plus ; la numérotation "26.x" est plus récente que "1.x".
const spigotOk = v => { const [a, b] = v.split(".").map(n => parseInt(n, 10)); return a > 1 || (a === 1 && b >= 8); };

function refreshVersions() {
  const kind = form.elements.loader.value;
  const list = kind === "spigot" ? allVersions.filter(spigotOk) : kind === "fabric" ? fabricVersions : allVersions;
  verSel.innerHTML = list.map(v => `<option>${v}</option>`).join("");
  verSel.value = list.includes(wantedVersion) ? wantedVersion : list[0];
}
verSel.addEventListener("change", () => { wantedVersion = verSel.value; });
form.elements.loader.addEventListener("change", () => { refreshVersions(); update(); });

fetch("/api/versions").then(r => r.json()).then(res => {
  allVersions = res.all;
  fabricVersions = res.fabric;
  refreshVersions();
  update();
}).catch(() => {});

let exeAvailable = true;
fetch("/api/status").then(r => r.json()).then(s => {
  if (!s.exe) {
    exeAvailable = false;
    document.getElementById("exeBtn").title = "Le .exe n'est pas disponible sur ce serveur pour le moment : utilise le .jar.";
    refreshActions();
  }
}).catch(() => {});

// ---------- Modpack : envoi, adaptation des réglages, avertissements ----------
const packEls = {
  drop: document.getElementById("dropPack"), file: document.getElementById("packFile"), prog: document.getElementById("packProg"),
  bar: document.getElementById("packBar"), txt: document.getElementById("packProgTxt"), info: document.getElementById("packInfo"),
  name: document.getElementById("packName"), meta: document.getElementById("packMeta"), del: document.getElementById("packDel"),
  use: document.getElementById("packUseRow"), warn: document.getElementById("packWarn"),
};
let pack = null;                                    // modpack du compte, tel que le serveur le décrit
const fmtSize = b => (b >= 1048576 ? (b / 1048576).toFixed(1) + " Mo" : Math.max(1, Math.round(b / 1024)) + " Ko");

/** Ce qui ne va pas entre le modpack et les réglages actuels (vide = tout est cohérent). */
function packProblems() {
  if (!pack) return [];
  const p = [], c = { loader: form.elements.loader.value, version: verSel.value };
  if (pack.mods > 0 && c.loader !== "fabric") p.push("Les mods du modpack ne marchent qu'avec le type Fabric : choisis « Fabric (mods) ».");
  if (pack.mc && c.version !== pack.mc) p.push(`Ce modpack est fait pour Minecraft ${pack.mc} (version choisie : ${c.version}).`);
  if (c.loader === "fabric" && !fabricVersions.includes(c.version)) p.push(`Fabric n'est pas encore testé sur Minecraft ${c.version}.`);
  return p;
}

function renderPack() {
  packEls.info.hidden = !pack;
  packEls.use.hidden = !pack;
  packEls.drop.classList.toggle("has", !!pack);
  packEls.drop.querySelector(".nm").textContent = pack ? "Remplacer par une autre version" : "Téléverser un modpack (.zip ou .mrpack)";
  if (pack) {
    packEls.name.textContent = pack.name;
    packEls.meta.textContent = `${pack.type === "mrpack" ? "Modrinth" : "zip"} · ${pack.mods} mod${pack.mods > 1 ? "s" : ""} · ${pack.files} fichiers · ${fmtSize(pack.size)}` + (pack.mc ? ` · Minecraft ${pack.mc}` : "");
  }
  const probs = packProblems();
  packEls.warn.hidden = !probs.length || !(pack && form.elements.usePack.checked);
  packEls.warn.innerHTML = "";
  if (probs.length) {
    const t = document.createElement("b");
    t.textContent = "Le modpack ne correspond pas à tes réglages (téléchargement bloqué)";
    const ul = document.createElement("ul");
    for (const p of probs) ul.appendChild(Object.assign(document.createElement("li"), { textContent: p }));
    packEls.warn.append(t, ul);
    if (pack && pack.mods > 0 && form.elements.loader.value !== "fabric" || pack && pack.mc && verSel.value !== pack.mc && fabricVersions.includes(pack.mc)) {
      const fix = Object.assign(document.createElement("button"), { type: "button", className: "ghost sm", textContent: "Adapter les réglages au modpack" });
      fix.onclick = () => { adaptToPack(); renderPack(); update(); setMsg("Réglages adaptés au modpack.", "ok"); };
      packEls.warn.append(fix);
    }
  }
}

/** Après un nouvel envoi : on aligne le type de serveur et la version sur le modpack quand c'est possible. */
function adaptToPack() {
  if (!pack) return;
  if (pack.mods > 0 && form.elements.loader.value !== "fabric") form.elements.loader.value = "fabric";
  refreshVersions();
  if (pack.mc && fabricVersions.includes(pack.mc)) { wantedVersion = pack.mc; refreshVersions(); }
}

function showPack(p, fresh) {
  pack = p && p.name ? p : null;
  if (fresh) { form.elements.usePack.checked = true; adaptToPack(); }
  renderPack();
  update();
}

function uploadPack(f) {
  packEls.prog.hidden = false; packEls.bar.style.width = "0"; packEls.txt.textContent = "Envoi de " + f.name + "…";
  packEls.prog.setAttribute("aria-valuenow", "0");
  packEls.drop.classList.add("busy");
  packEls.file.disabled = true;
  const done = () => { packEls.prog.hidden = true; packEls.drop.classList.remove("busy"); packEls.file.disabled = false; };
  const x = new XMLHttpRequest();
  x.open("POST", "/api/modpack");
  x.setRequestHeader("Content-Type", "application/zip");
  x.setRequestHeader("X-Pack-Name", encodeURIComponent(f.name));
  x.upload.onprogress = ev => {
    if (!ev.lengthComputable) return;
    const pct = Math.round(ev.loaded * 100 / ev.total);
    packEls.bar.style.width = pct + "%";
    packEls.prog.setAttribute("aria-valuenow", String(pct));
    packEls.prog.classList.toggle("checking", pct >= 100);
    packEls.txt.textContent = pct < 100 ? `Envoi… ${pct} % (${fmtSize(ev.loaded)} / ${fmtSize(ev.total)})` : "Vérification du modpack…";
  };
  x.onload = () => {
    done();
    packEls.prog.classList.remove("checking");
    let j = {}; try { j = JSON.parse(x.responseText); } catch {}
    if (x.status === 401) { location.href = "/login.html"; return; }
    if (x.status === 200) { showPack(j, true); setMsg(`Modpack « ${j.name} » envoyé.`, "ok"); }
    else setMsg(j.error || `Échec de l'envoi du modpack (erreur ${x.status}).`, "err");
  };
  x.onerror = () => { done(); setMsg("Envoi interrompu : vérifie ta connexion et réessaie.", "err"); };
  x.send(f);
}

packEls.file.addEventListener("change", e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  if (!/\.(zip|mrpack)$/i.test(f.name)) return setMsg("Format accepté : .zip ou .mrpack.", "err");
  if (f.size > 200 * 1024 * 1024) return setMsg("Modpack trop lourd : 200 Mo maximum.", "err");
  uploadPack(f);
});
packEls.del.addEventListener("click", async () => {
  if (!confirm("Retirer ce modpack ? Les launchers déjà partagés garderont ce qu'ils ont installé, mais ne le mettront plus à jour.")) return;
  await fetch("/api/modpack", { method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
  showPack(null, false);
  setMsg("Modpack retiré.", "ok");
});
form.addEventListener("change", () => renderPack());

// ---------- Images ----------
const LIMITS = { logo: 2, background: 4 };
const dropOf = key => document.getElementById("drop" + key[0].toUpperCase() + key.slice(1));
/** Affiche l'image choisie (vignette + nom) dans sa zone, ou remet la zone à vide. */
function setImage(key, dataUrl, name) {
  images[key] = dataUrl;
  const drop = dropOf(key);
  drop.classList.toggle("has", !!dataUrl);
  drop.querySelector(".nm").textContent = dataUrl ? name : key === "logo" ? "Choisir un logo" : "Choisir un fond";
  const ic = drop.querySelector(".drop-ic");
  ic.style.backgroundImage = dataUrl ? `url("${dataUrl}")` : "";
  ic.classList.toggle("thumb", !!dataUrl);
  document.querySelector(`[data-clear="${key}"]`).hidden = !dataUrl;
}
for (const key of ["logo", "background"]) {
  document.getElementById(key).addEventListener("change", e => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\/(png|jpeg)$/.test(f.type)) return setMsg("Formats acceptés : PNG ou JPG.", "err");
    if (f.size > LIMITS[key] * 1024 * 1024) return setMsg(`Image trop lourde (${LIMITS[key]} Mo max).`, "err");
    const r = new FileReader();
    r.onload = () => { setImage(key, r.result, f.name); update(); };
    r.readAsDataURL(f);
  });
  document.querySelector(`[data-clear="${key}"]`).addEventListener("click", () => {
    setImage(key, "", "");
    update();
    document.getElementById(key).focus();
  });
}

// Glisser-déposer : le fichier tombe sur l'<input type=file> invisible qui couvre la zone ; on ne fait que la mettre en évidence.
document.querySelectorAll(".drop").forEach(drop => {
  let depth = 0;
  drop.addEventListener("dragenter", () => { depth++; drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; drop.classList.remove("over"); } });
  drop.addEventListener("drop", () => { depth = 0; drop.classList.remove("over"); });
});

// ---------- Config ----------
function readConfig() {
  const d = new FormData(form);
  return {
    name: d.get("name").trim(),
    welcome: d.get("welcome"),
    layout,
    theme,
    accent: d.get("accent"),
    font: fontSel.value,
    mcVersion: d.get("mcVersion"),
    loader: d.get("loader"),
    gameLang: d.get("gameLang"),
    usePack: !!pack && d.has("usePack"),
    mods: d.get("mods").split("\n").map(s => s.trim()).filter(Boolean).map(url => ({ url })),
    ramMin: +d.get("ramMin"),
    ramMax: +d.get("ramMax"),
    serverIp: d.get("serverIp").trim(),
    serverPort: +d.get("serverPort") || 25565,
    autoConnect: d.has("autoConnect"),
    msClientId: d.get("msClientId").trim(),
    offlineAllowed: d.has("offlineAllowed"),
    buttons: buttons.map(b => ({ label: b.label.trim(), url: b.url.trim(), color: b.color })),
  };
}

function applyConfig(c) {
  for (const el of form.elements) {
    if (!el.name || !(el.name in c)) continue;
    if (el.type === "checkbox") el.checked = !!c[el.name];
    else if (el.name === "mods") el.value = (c.mods || []).map(m => m.url).join("\n");
    else el.value = c[el.name];
  }
  if (THEMES[c.theme]) theme = c.theme;
  layout = c.layout === "modern" ? "modern" : "classic";   // une config enregistrée sans design garde le design classique
  if (c.mcVersion) wantedVersion = c.mcVersion;
  refreshVersions();
  buttons = (c.buttons || []).slice(0, MAX_BUTTONS).map(b => ({ label: b.label || "", url: b.url || "", color: b.color || c.accent || "#7c5cff" }));
  renderButtons();
  update();
}

// ---------- Aperçu ----------
function textOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 160 ? "#14131c" : "#fff";
}

function update() {
  const c = readConfig();
  const t = THEMES[theme];

  syncRadios(".theme", b => b.dataset.id === theme);
  syncRadios(".design", b => b.dataset.layout === layout);
  preview.classList.toggle("is-modern", layout === "modern");
  preview.classList.toggle("is-light", theme === "clair");
  const s = preview.style;
  s.setProperty("--p-bg", t.bg); s.setProperty("--p-panel", t.panel);
  s.setProperty("--p-text", t.text); s.setProperty("--p-muted", t.muted);
  s.setProperty("--p-accent", c.accent);
  s.setProperty("--p-on-accent", textOn(c.accent));
  s.fontFamily = fontCss(c.font, !!customFont);
  document.documentElement.style.setProperty("--accent", c.accent);
  const modern = layout === "modern";
  s.backgroundImage = images.background
    ? (modern ? `url(${images.background})` : `linear-gradient(90deg, ${t.bg}eb, ${t.bg}82), url(${images.background})`)
    : (modern ? `radial-gradient(577px circle at 80% 22%, ${c.accent}${theme === "clair" ? "3c" : "69"}, transparent), linear-gradient(135deg, ${t.bg}, ${c.accent}${theme === "clair" ? "38" : "57"})`
              : `linear-gradient(135deg, ${t.bg}, ${c.accent}${theme === "clair" ? "29" : "4c"})`);

  const logo = document.getElementById("pvLogo");
  logo.hidden = !images.logo;
  if (images.logo) logo.src = images.logo;
  document.getElementById("pvTitle").textContent = c.name || "Mon Launcher";
  preview.querySelector(".pv-tname").textContent = c.name || "Mon Launcher";
  document.getElementById("pvWelcome").textContent = c.welcome;
  document.getElementById("pvVer").textContent = `Minecraft ${c.mcVersion}`;
  const lo = document.getElementById("pvLoader");
  lo.hidden = c.loader === "vanilla";
  lo.textContent = c.loader === "fabric" ? "Fabric" : "Spigot";
  document.getElementById("pvStatus").hidden = !c.serverIp;
  document.getElementById("pvInfo").textContent = c.serverIp ? c.serverIp + (c.serverPort !== 25565 ? ":" + c.serverPort : "") : "";
  document.getElementById("spigotHint").hidden = c.loader !== "spigot";

  // aperçu du design moderne
  const pmLogo = document.getElementById("pmLogo");
  pmLogo.hidden = !images.logo;
  if (images.logo) pmLogo.src = images.logo;
  const pmName = (c.name || "Mon Launcher").toUpperCase();
  const pmTitle = document.getElementById("pmTitle");
  pmTitle.textContent = pmName;
  pmTitle.style.fontSize = Math.max(26, Math.min(58, Math.floor(540 / (pmName.length * 0.66)))) + "px";
  document.getElementById("pmWelcome").textContent = c.welcome;
  document.getElementById("pmTag").textContent = `SERVEUR MINECRAFT  ·  ${c.mcVersion}` + (c.loader === "vanilla" ? "" : "  ·  " + (c.loader === "fabric" ? "FABRIC" : "SPIGOT"));
  document.getElementById("pmPill").hidden = !c.serverIp;
  document.getElementById("pmPillIp").textContent = c.serverIp + (c.serverPort !== 25565 ? ":" + c.serverPort : "");
  document.getElementById("pmPillTxt").textContent = "En ligne · 12/100 joueurs · 38 ms";
  document.querySelectorAll(".pv-hint").forEach(h => (h.textContent = c.serverIp ? `Connexion à ${c.serverIp} uniquement` : "3 à 16 caractères : lettres, chiffres ou _"));
  document.querySelectorAll(".pv-idle").forEach(h => (h.textContent = c.offlineAllowed ? "Connecte-toi ou choisis un pseudo pour jouer." : "Connecte-toi pour jouer."));
  document.getElementById("pmOffline").hidden = !c.offlineAllowed;
  const pmLinks = document.getElementById("pmLinks");
  pmLinks.innerHTML = "";
  const shown = c.buttons.filter(b => b.label);
  document.getElementById("pmLinksBox").hidden = !shown.length;
  for (const b of shown) {
    const el = document.createElement("div");
    el.className = "pv-link";
    el.textContent = b.label;
    el.style.background = b.color;
    el.style.color = textOn(b.color);
    pmLinks.appendChild(el);
  }

  const links = document.getElementById("pvLinks");
  links.innerHTML = "";
  for (const b of c.buttons.filter(b => b.label)) {
    const el = document.createElement("div");
    el.className = "pv-link";
    el.textContent = b.label;
    el.style.background = b.color;
    el.style.color = textOn(b.color);
    links.appendChild(el);
  }

  document.getElementById("pvOffline").hidden = !c.offlineAllowed;
  document.getElementById("pvRam").textContent = `${Math.round(c.ramMax / 1024)} Go`;
  document.getElementById("pvRamBar").style.width = Math.max(4, Math.min(100, (c.ramMax - 1024) / (16384 - 1024) * 100)) + "%";
  document.getElementById("modsBox").hidden = c.loader !== "fabric";
  document.getElementById("offlineWarn").hidden = !c.offlineAllowed;
  refreshIssues(c);
  scheduleSave();
}

document.querySelectorAll(".design").forEach(b => b.addEventListener("click", () => { layout = b.dataset.layout; update(); }));

// L'aperçu est une vraie fenêtre 960x580 réduite pour tenir dans son cadre.
const frame = document.getElementById("pvFrame");
function fit() { preview.style.transform = `scale(${frame.clientWidth / 960})`; }
new ResizeObserver(fit).observe(frame);
fit();

form.addEventListener("input", update);
form.addEventListener("change", update);

// ---------- Sauvegarde sur le compte ----------
const saveState = document.getElementById("saveState");
let saveTimer = 0;
function scheduleSave() {
  if (!ready) return;
  const show = (text, kind) => { saveState.textContent = text; saveState.dataset.state = kind; };
  show("Enregistrement…", "saving");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      const res = await api("/api/config", {
        method: "PUT",
        body: JSON.stringify({ config: readConfig(), logo: images.logo, background: images.background, font: customFont }),
      });
      res.ok ? show("Enregistré", "ok") : show("Non enregistré", "err");
    } catch { show("Non enregistré", "err"); }
  }, 900);
}

async function boot() {
  const me = await (await api("/api/me")).json();
  document.getElementById("userName").textContent = me.displayName || me.user;
  const av = document.getElementById("meAvatar");
  if (me.avatar) {
    const img = Object.assign(document.createElement("img"), { src: "/api/avatar?v=" + me.avatar, alt: "", width: 30, height: 30 });
    img.onerror = () => { av.textContent = (me.displayName || me.user)[0].toUpperCase(); };
    av.append(img);
  } else av.textContent = (me.displayName || me.user)[0].toUpperCase();
  showPublished(me.launcher);
  try {
    const saved = await (await api("/api/config")).json();
    if (saved.config) {
      applyConfig(saved.config);
      for (const key of ["logo", "background"]) {
        if (saved[key]) setImage(key, saved[key], key === "logo" ? "Logo enregistré" : "Fond enregistré");
      }
      if (saved.font) setCustomFont(saved.font, "Police enregistrée");
    }
  } catch {}
  try { const p = await (await api("/api/modpack")).json(); showPack(p, false); } catch {}
  ready = true;
  update();
}

document.getElementById("logoutBtn").onclick = async () => {
  await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  location.href = "/";
};

// ---------- Génération ----------
const toast = Object.assign(document.createElement("div"), { className: "toast", role: "status" });
document.body.appendChild(toast);
let toastTimer = 0;
function setMsg(text, kind = "") {
  msg.textContent = text;
  msg.className = "msg " + kind;
  toast.textContent = text;
  toast.className = "toast show " + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), kind === "err" ? 6000 : 3500);
}

/** Vérifie la configuration avant de générer ou de publier ; renvoie la config, ou null après avoir affiché l'erreur. */
function validConfig() {
  const config = readConfig();
  const first = findIssues(config).find(i => i.block);
  if (first) { setMsg(first.text, "err"); goToIssue(first); return null; }
  return config;
}

/**
 * Tout ce qui empêche (block) ou mérite un coup d'œil (warn) avant de télécharger.
 * Chaque point indique l'étape et le champ à corriger.
 */
function findIssues(c) {
  const out = [];
  const add = (block, step, el, text) => out.push({ block, step, el, text });
  if (!c.name) add(true, "s-identite", form.elements.name, "Donne un nom à ton launcher.");
  if (c.usePack) for (const p of packProblems()) add(true, "s-jeu", form.elements.loader, p);
  if (c.ramMin > c.ramMax) add(true, "s-jeu", form.elements.ramMin, "La RAM minimale dépasse la RAM maximale.");
  if (c.ramMax < 1024) add(true, "s-jeu", form.elements.ramMax, "Mets au moins 1024 Mo de RAM maximale.");
  if (c.loader === "spigot" && !c.serverIp) add(true, "s-serveur", form.elements.serverIp, "Un launcher Spigot a besoin de l'adresse de ton serveur.");
  if (c.serverPort < 1 || c.serverPort > 65535) add(true, "s-serveur", form.elements.serverPort, "Le port doit être entre 1 et 65535.");
  if (c.autoConnect && !c.serverIp) add(false, "s-serveur", form.elements.serverIp, "La connexion automatique demande l'adresse du serveur.");
  c.buttons.forEach((b, i) => {
    const row = btnList.children[i];
    if (!row) return;
    if (!b.label && !b.url) return;                               // ligne vide : ignorée par le launcher
    if (!b.label) add(true, "s-boutons", row.querySelector(".b-label"), `Le bouton ${i + 1} n'a pas de texte.`);
    else if (!b.url) add(true, "s-boutons", row.querySelector(".b-url"), `Le bouton « ${b.label} » n'a pas de lien.`);
    else if (!okUrl(b.url)) add(true, "s-boutons", row.querySelector(".b-url"), `Le lien du bouton « ${b.label} » doit commencer par https://`);
  });
  if (!c.msClientId && !c.offlineAllowed) add(true, "s-connexion", form.elements.msClientId, "Ajoute un Client ID Microsoft ou autorise le mode hors-ligne.");
  else if (c.msClientId && !GUID.test(c.msClientId)) add(false, "s-connexion", form.elements.msClientId, "Le Client ID Microsoft n'a pas le format habituel.");
  return out;
}
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function goToIssue(i) {
  const sec = document.getElementById(i.step);
  if (window.matchMedia("(max-width: 760px)").matches) collapsePreviewFor(sec);
  if (i.el && !i.el.closest("[hidden]")) {
    i.el.focus({ preventScroll: true });
    i.el.scrollIntoView({ block: "center", behavior: reduceMotion() ? "auto" : "smooth" });
  } else sec.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" });
}
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let issues = [];
let busy = false;
const issuesEl = document.getElementById("issues");
const readyEl = document.getElementById("readyState");

function refreshIssues(c) {
  syncAccent();
  issues = findIssues(c);
  // Champs en erreur
  form.querySelectorAll("[aria-invalid], .is-warn").forEach(el => { el.removeAttribute("aria-invalid"); el.classList.remove("is-warn"); });
  for (const i of issues) if (i.el) i.block ? i.el.setAttribute("aria-invalid", "true") : i.el.classList.add("is-warn");
  document.getElementById("nameErr").hidden = !!c.name;
  document.getElementById("ramErr").hidden = !(c.ramMin > c.ramMax);
  document.getElementById("msErr").hidden = !(c.msClientId && !GUID.test(c.msClientId));
  // Pastilles dans la navigation
  document.querySelectorAll("#steps a").forEach(a => {
    const mine = issues.filter(i => i.step === a.dataset.step);
    a.dataset.state = mine.some(i => i.block) ? "err" : mine.length ? "warn" : "";
    a.title = mine.map(i => i.text).join("\n");
  });
  // Liste dans le panneau de téléchargement
  issuesEl.innerHTML = "";
  for (const i of issues) {
    const li = document.createElement("li");
    li.className = i.block ? "err" : "warn";
    const b = Object.assign(document.createElement("button"), { type: "button", className: "issue" });
    b.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${i.block ? '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.5"/>' : '<path d="M12 3.5 2.5 20h19zM12 10v4.5M12 17.5v.5"/>'}</svg><span></span>`;
    b.querySelector("span").textContent = i.text;
    b.onclick = () => goToIssue(i);
    li.appendChild(b);
    issuesEl.appendChild(li);
  }
  const blocking = issues.filter(i => i.block).length;
  readyEl.dataset.state = blocking ? "err" : "ok";
  readyEl.textContent = blocking ? `${blocking} point${blocking > 1 ? "s" : ""} à corriger` : "Prêt";
  document.getElementById("actions").classList.toggle("has-issues", issues.length > 0);
  refreshActions();
}

/** Boutons de téléchargement / publication : bloqués tant qu'il reste un point à corriger. */
function refreshActions() {
  const blocked = issues.some(i => i.block);
  const why = blocked ? "Corrige d'abord : " + issues.find(i => i.block).text : "";
  document.querySelectorAll("[data-format], #publishBtn").forEach(b => {
    const exeOff = b.id === "exeBtn" && !exeAvailable;
    b.disabled = busy || blocked || exeOff;
    if (!exeOff) b.title = why || (b.id === "publishBtn" ? "Tes joueurs voient un bouton « Mise à jour » en bas à gauche de leur launcher" : "");
  });
}

function showPublished(p) {
  const el = document.getElementById("pubState");
  el.textContent = p ? `Version ${p.version} publiée le ${new Date(p.published).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}.` : "Pas encore publié : publie pour que tes joueurs puissent mettre à jour leur launcher.";
}

document.getElementById("publishBtn").addEventListener("click", async e => {
  const config = validConfig();
  if (!config) return;
  const btn = e.currentTarget;
  busy = true; refreshActions();
  btn.classList.add("loading");
  setMsg("Publication en cours…");
  try {
    const res = await api("/api/launcher/publish", {
      method: "POST",
      body: JSON.stringify({ config, logo: images.logo, background: images.background, font: customFont }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Échec de la publication");
    showPublished(data);
    setMsg(`Version ${data.version} publiée : tes joueurs verront le bouton « Mise à jour » dans leur launcher.`, "ok");
  } catch (err) {
    setMsg(err.message, "err");
  } finally {
    busy = false; btn.classList.remove("loading"); refreshActions();
  }
});

document.querySelectorAll("[data-format]").forEach(btn => btn.addEventListener("click", async () => {
  const config = validConfig();
  if (!config) return;
  busy = true; refreshActions();
  btn.classList.add("loading");
  setMsg("Génération en cours…");
  try {
    const res = await api("/api/build", {
      method: "POST",
      body: JSON.stringify({ format: btn.dataset.format, config, logo: images.logo, background: images.background, font: customFont }),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Échec de la génération");
    const blob = await res.blob();
    const name = (res.headers.get("Content-Disposition") || "").match(/filename="(.+)"/)?.[1] || "launcher." + btn.dataset.format;
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg(`${name} téléchargé.`, "ok");
  } catch (e) {
    setMsg(e.message, "err");
  } finally {
    busy = false; btn.classList.remove("loading"); refreshActions();
  }
}));

// ---------- Import / export ----------
document.getElementById("exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(readConfig(), null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "autolauncher-config.json" });
  a.click();
  URL.revokeObjectURL(a.href);
};
document.getElementById("importFile").onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  f.text().then(t => { applyConfig(JSON.parse(t)); setMsg("Configuration importée.", "ok"); })
    .catch(() => setMsg("Fichier de configuration invalide.", "err"));
  e.target.value = "";
};

const dlg = document.getElementById("azureDialog");
document.getElementById("helpAzure").onclick = e => { e.preventDefault(); dlg.showModal(); };
document.getElementById("azureClose").onclick = () => dlg.close();

// ---------- Ergonomie du configurateur ----------
/** Groupe de choix (design, thème) : un seul sélectionné, une seule tabulation, flèches pour changer. */
function syncRadios(sel, isOn) {
  document.querySelectorAll(sel).forEach(b => {
    const on = isOn(b);
    b.setAttribute("aria-checked", on);
    b.tabIndex = on ? 0 : -1;
  });
}
document.querySelectorAll("[role=radiogroup]").forEach(g => g.addEventListener("keydown", e => {
  const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  if (!(e.key in keys) && e.key !== "Home" && e.key !== "End") return;
  const items = [...g.querySelectorAll("[role=radio]")];
  const cur = items.indexOf(document.activeElement);
  if (cur < 0) return;
  e.preventDefault();
  const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (cur + keys[e.key] + items.length) % items.length;
  items[next].click();
  items[next].focus();
}));

// Couleur d'accent : sélecteur, code hexadécimal et couleurs suggérées restent synchronisés.
const accentIn = form.elements.accent;
const accentHex = document.getElementById("accentHex");
const ACCENTS = ["#7c5cff", "#3b82f6", "#06b6d4", "#22c55e", "#eab308", "#f97316", "#ef4444", "#ec4899"];
const accPresets = document.getElementById("accPresets");
for (const c of ACCENTS) {
  const b = Object.assign(document.createElement("button"), { type: "button", className: "acc" });
  b.style.background = c;
  b.dataset.c = c;
  b.title = c;
  b.setAttribute("aria-label", "Accent " + c);
  b.onclick = () => { accentIn.value = c; update(); };
  accPresets.appendChild(b);
}
function syncAccent() {
  const v = accentIn.value.toLowerCase();
  document.documentElement.style.setProperty("--on-accent", textOn(v));   // texte lisible sur les boutons colorés
  if (document.activeElement !== accentHex) { accentHex.value = v; accentHex.removeAttribute("aria-invalid"); }
  accPresets.querySelectorAll(".acc").forEach(b => b.setAttribute("aria-pressed", b.dataset.c === v));
}
accentHex.addEventListener("input", e => {
  e.stopPropagation();
  let v = accentHex.value.trim();
  if (v && v[0] !== "#") v = "#" + v;
  const ok = /^#[0-9a-f]{6}$/i.test(v);
  accentHex.setAttribute("aria-invalid", String(!ok && v.length >= 7));
  if (ok) { accentIn.value = v.toLowerCase(); update(); }
});
accentHex.addEventListener("change", e => { e.stopPropagation(); accentHex.blur(); syncAccent(); });
accentHex.addEventListener("blur", syncAccent);

// Navigation par étapes : met en évidence l'étape visible.
const stepLinks = [...document.querySelectorAll("#steps a")];
const stepNav = document.querySelector("#steps ol");
function markStep(id) {
  for (const a of stepLinks) {
    const on = a.dataset.step === id;
    if (on) {
      if (a.getAttribute("aria-current") !== "step") {
        a.setAttribute("aria-current", "step");
        // garde l'étape active visible dans la barre défilante (téléphone)
        const l = a.offsetLeft - stepNav.offsetLeft, r = l + a.offsetWidth;
        if (l < stepNav.scrollLeft || r > stepNav.scrollLeft + stepNav.clientWidth) stepNav.scrollTo({ left: l - 12, behavior: reduceMotion() ? "auto" : "smooth" });
      }
    } else a.removeAttribute("aria-current");
  }
}
function spy() {
  // sur téléphone, l'aperçu collé sous la navigation masque aussi le haut de la page
  const pv = getComputedStyle(pvWrap).position === "sticky" && window.matchMedia("(max-width: 760px)").matches ? pvWrap.getBoundingClientRect().bottom : 0;
  const line = Math.max(document.getElementById("steps").getBoundingClientRect().bottom || 0, pv) + 80;
  let cur = stepLinks[0].dataset.step;
  for (const a of stepLinks) {
    const s = document.getElementById(a.dataset.step);
    if (s && s.getBoundingClientRect().top <= line) cur = a.dataset.step;
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = stepLinks[stepLinks.length - 1].dataset.step;
  markStep(cur);
}
let spyQueued = false;
addEventListener("scroll", () => { if (!spyQueued) { spyQueued = true; requestAnimationFrame(() => { spyQueued = false; spy(); }); } }, { passive: true });
stepLinks.forEach(a => a.addEventListener("click", e => {
  e.preventDefault();
  const s = document.getElementById(a.dataset.step);
  // tout ce qui est collé en haut (navigation, aperçu sur téléphone) ne doit pas recouvrir le titre de l'étape
  const covered = document.getElementById("steps").offsetHeight +
    (window.matchMedia("(max-width: 760px)").matches ? pvWrap.offsetHeight : 0);
  window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - covered - 12, behavior: reduceMotion() ? "auto" : "smooth" });
  history.replaceState(null, "", "#" + a.dataset.step);
  const first = s.querySelector("[role=radio][tabindex='0'], input:not([type=file]):not([hidden]), select, textarea, button");
  if (first) first.focus({ preventScroll: true });
  markStep(a.dataset.step);
}));

// Aperçu repliable (téléphone) ; le choix est retenu sur cet appareil.
const pvToggle = document.getElementById("pvToggle");
const pvWrap = document.querySelector(".preview-wrap");
function setPreviewOpen(open, remember) {
  pvWrap.classList.toggle("pv-closed", !open);
  pvToggle.setAttribute("aria-expanded", open);
  pvToggle.textContent = open ? "Masquer" : "Afficher";
  if (remember) try { localStorage.setItem("al-pv", open ? "1" : "0"); } catch {}
  if (open) requestAnimationFrame(fit);
}
pvToggle.addEventListener("click", () => setPreviewOpen(pvWrap.classList.contains("pv-closed"), true));
try { if (localStorage.getItem("al-pv") === "0") setPreviewOpen(false, false); } catch {}
/** Sur téléphone, l'aperçu collé en haut peut cacher le champ visé : on le replie le temps d'y aller. */
function collapsePreviewFor() { if (!pvWrap.classList.contains("pv-closed")) setPreviewOpen(false, false); }

renderButtons();
update();
syncAccent();
spy();
boot();
