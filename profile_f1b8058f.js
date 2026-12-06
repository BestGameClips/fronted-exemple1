"use strict";
const $ = id => document.getElementById(id);

// ---------- Utilitaires ----------
async function api(path, method = "GET", body) {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401 && path === "/api/me") { location.href = "/login.html"; throw new Error("Non connecté"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Une erreur est survenue.");
  return data;
}

/** Crée un élément sans jamais passer par innerHTML : le texte des comptes reste du texte. */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
}

/** Petite icône SVG (tracés fixes écrits ici, jamais de texte venant des comptes). */
const ICONS = {
  shield: '<path d="M12 3.5l7 3v5.2c0 4.3-3 7.6-7 8.8-4-1.2-7-4.5-7-8.8V6.5z"/>',
  shieldOk: '<path d="M12 3.5l7 3v5.2c0 4.3-3 7.6-7 8.8-4-1.2-7-4.5-7-8.8V6.5z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  download: '<path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8M6.4 6.9C3.9 8.5 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
};
function icon(name, cls = "bi") {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", cls);
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = ICONS[name];
  return s;
}

// Notifications empilées en bas à droite
function notify(text, kind = "ok") {
  const close = h("button", { type: "button", "aria-label": "Fermer", text: "×" });
  const t = h("div", { class: "toast " + kind, role: kind === "err" ? "alert" : "status" }, h("span", { text }), close);
  const box = $("toast");
  while (box.children.length >= 3) box.firstChild.remove();
  box.append(t);
  const remove = () => { t.classList.add("out"); setTimeout(() => t.remove(), 220); };
  close.onclick = remove;
  setTimeout(remove, kind === "err" ? 6500 : 3800);
}

function setMsg(el, text, kind = "") {
  el.textContent = text || "";
  el.className = "msg " + (text ? kind : "");
  clearTimeout(el._t);
  if (text && kind === "ok") el._t = setTimeout(() => { if (el.textContent === text) setMsg(el, ""); }, 6000);   // un succès s'efface tout seul
}
function fieldError(input, errEl, text) {
  errEl.textContent = text || "";
  if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
}

async function busy(btn, fn) {
  btn.disabled = true;
  btn.classList.add("is-loading");
  btn.setAttribute("aria-busy", "true");
  try { return await fn(); } finally { btn.disabled = false; btn.classList.remove("is-loading"); btn.setAttribute("aria-busy", "false"); }
}

/** Bouton œil : affiche / masque le mot de passe du même champ. */
function wireEye(btn) {
  const input = btn.parentElement.querySelector("input");
  btn.replaceChildren(icon("eye", "i-show"), icon("eyeOff", "i-hide"));
  btn.addEventListener("click", () => {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.setAttribute("aria-pressed", show);
    btn.setAttribute("aria-label", show ? "Masquer le mot de passe" : "Afficher le mot de passe");
  });
}
function eyeField(id, label, autocomplete) {
  const input = h("input", { id, type: "password", autocomplete, required: true, maxlength: 128 });
  const eye = h("button", { type: "button", class: "eye", "aria-label": "Afficher le mot de passe", "aria-pressed": "false" });
  const wrap = h("div", { class: "field" }, h("label", { for: id, text: label }), h("div", { class: "ctl has-eye" }, input, eye));
  wireEye(eye);
  return { wrap, input };
}

/** Robustesse indicative d'un mot de passe : 0 (vide) à 4. */
function strength(pw) {
  if (!pw) return { score: 0, label: "8 caractères min." };
  if (pw.length < 8) return { score: 1, label: "Trop court" };
  let kinds = 0;
  if (/[a-z]/.test(pw)) kinds++;
  if (/[A-Z]/.test(pw)) kinds++;
  if (/\d/.test(pw)) kinds++;
  if (/[^A-Za-z0-9]/.test(pw)) kinds++;
  let s = 1 + (pw.length >= 12 ? 1 : 0) + (pw.length >= 16 ? 1 : 0) + (kinds >= 3 ? 1 : 0) + (kinds >= 2 ? 0.5 : 0);
  if (/^(.)\1+$/.test(pw) || /^(?:12345678|password|motdepasse|azerty|qwerty)/i.test(pw)) s = 1;
  const score = Math.max(1, Math.min(4, Math.floor(s)));
  return { score, label: ["", "Faible", "Moyen", "Bon", "Excellent"][score] };
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_ACCENT = "#7c5cff";
const fmtDate = ms => new Date(ms).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
const fmtMonth = ms => new Date(ms).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

let me = null;

// ---------- En-tête et photo ----------
function applyAccent(c) {
  if (HEX.test(c || "")) document.documentElement.style.setProperty("--accent", c);
  else document.documentElement.style.removeProperty("--accent");
}

function initial(name) { return (name || "?").trim().charAt(0).toUpperCase() || "?"; }

function fillAvatar(box, src, name) {
  box.replaceChildren();
  if (src) {
    const img = h("img", { src, alt: "", width: 96, height: 96 });
    img.addEventListener("error", () => box.replaceChildren(initial(name)));
    box.append(img);
  } else box.append(initial(name));
}

function renderAvatar(previewSrc) {
  const name = currentName();
  const src = previewSrc || (me.avatar ? "/api/avatar?v=" + me.avatar : "");
  fillAvatar($("avatar"), src, name);
  fillAvatar($("heroAvatar"), src, name);
  $("avatarRemove").hidden = !me.avatar;
  $("avatarPick").textContent = me.avatar ? "Changer la photo" : "Choisir une image";
}

function currentName() {
  const v = $("profileForm").elements.displayName.value.trim();
  return v || me.user;
}

function renderHero() {
  const f = $("profileForm").elements;
  const name = currentName();
  $("heroName").textContent = name;
  const handle = "@" + me.user + (me.created ? " · Membre depuis " + fmtMonth(me.created) : "");
  $("heroHandle").textContent = handle;
  const bio = f.bio.value.trim();
  $("heroBio").textContent = bio;
  $("heroBio").hidden = !bio;
  const badges = [];
  badges.push(me.totp
    ? h("span", { class: "chip ok" }, h("i", { class: "dot" }), "A2F activée")
    : h("span", { class: "chip warn" }, h("i", { class: "dot" }), "A2F désactivée"));
  if (me.launcher) badges.push(h("span", { class: "chip" }, "Launcher v" + me.launcher.version));
  $("heroBadges").replaceChildren(...badges);
  // l'initiale suit le nom tapé quand il n'y a pas de photo
  if (!me.avatar) for (const id of ["avatar", "heroAvatar"]) { const b = $(id); if (!b.querySelector("img")) b.textContent = initial(name); }
}

// ---------- Profil ----------
const pf = $("profileForm");
const SWATCHES = ["#3b82f6", "#06b6d4", "#22c55e", "#eab308", "#f97316", "#ef4444", "#ec4899"];
for (const c of SWATCHES) {
  $("swatches").append(h("button", { type: "button", style: "--c:" + c, "data-color": c, title: c, "aria-label": "Couleur " + c, "aria-pressed": "false" }));
}

function chosenAccent() { return pf.elements.accent.dataset.reset ? "" : pf.elements.accent.value.toLowerCase(); }
function formState() {
  const f = pf.elements;
  return JSON.stringify([f.displayName.value.trim(), f.bio.value.trim(), chosenAccent(), f.email.value.trim()]);
}
let savedState = "";

function markSwatches() {
  const c = chosenAccent();
  let matched = false;
  for (const b of $("swatches").children) {
    const on = b.id === "accentReset" ? !c : b.dataset.color === c;
    matched = matched || on;
    b.setAttribute("aria-pressed", on);
  }
  $("customColor").classList.toggle("on", !matched);
}

function counters() {
  const f = pf.elements;
  const set = (el, n, max) => { el.textContent = n + " / " + max; el.classList.toggle("warn", n >= max - 10); };
  set($("cntName"), f.displayName.value.length, 30);
  set($("cntBio"), f.bio.value.length, 200);
}

function refreshDirty() {
  const dirty = formState() !== savedState;
  const msg = $("profileMsg");
  if (dirty) { msg.textContent = "Modifications non enregistrées"; msg.className = "msg dirty"; }
  else if (msg.classList.contains("dirty")) setMsg(msg, "");
  return dirty;
}

function onProfileEdit() {
  applyAccent(chosenAccent());
  markSwatches();
  counters();
  renderHero();
  refreshDirty();
}

function fillProfile() {
  const f = pf.elements;
  f.displayName.value = me.displayName === me.user ? "" : me.displayName;
  f.displayName.placeholder = me.user;
  f.bio.value = me.bio;
  f.accent.value = HEX.test(me.accent) ? me.accent.toLowerCase() : DEFAULT_ACCENT;
  if (me.accent) delete f.accent.dataset.reset; else f.accent.dataset.reset = "1";   // pas de couleur choisie = couleur par défaut
  f.email.value = me.email;
  fieldError(f.email, $("emailErr"), "");
  savedState = formState();
  renderAvatar();
  onProfileEdit();
}

$("accentReset").onclick = () => { pf.elements.accent.value = DEFAULT_ACCENT; pf.elements.accent.dataset.reset = "1"; onProfileEdit(); };
$("swatches").addEventListener("click", e => {
  const b = e.target.closest("button[data-color]");
  if (!b) return;
  pf.elements.accent.value = b.dataset.color;
  delete pf.elements.accent.dataset.reset;
  onProfileEdit();
});
pf.elements.accent.addEventListener("input", e => { delete e.target.dataset.reset; onProfileEdit(); });
for (const n of ["displayName", "bio", "email"]) pf.elements[n].addEventListener("input", onProfileEdit);
pf.elements.email.addEventListener("blur", () => {
  const e = pf.elements.email;
  if (e.value.trim() && !e.checkValidity()) fieldError(e, $("emailErr"), "Cette adresse e-mail ne semble pas valide.");
  else fieldError(e, $("emailErr"), "");
});

pf.addEventListener("submit", async e => {
  e.preventDefault();
  const f = pf.elements;
  if (f.email.value.trim() && !f.email.checkValidity()) {
    fieldError(f.email, $("emailErr"), "Cette adresse e-mail ne semble pas valide.");
    return f.email.focus();
  }
  await busy($("saveProfile"), async () => {
    try {
      me = { ...me, ...(await api("/api/profile", "PUT", { displayName: f.displayName.value, bio: f.bio.value, accent: chosenAccent(), email: f.email.value.trim() })) };
      fillProfile();
      setMsg($("profileMsg"), "Profil enregistré.", "ok");
      notify("Profil enregistré.");
    } catch (err) {
      if (/e-mail/i.test(err.message)) { fieldError(f.email, $("emailErr"), err.message); f.email.focus(); setMsg($("profileMsg"), ""); }
      else setMsg($("profileMsg"), err.message, "err");
    }
  });
});
addEventListener("beforeunload", e => { if (me && formState() !== savedState) { e.preventDefault(); e.returnValue = ""; } });

// Photo : recadrée et réduite ici (le serveur la recadre aussi) pour envoyer peu de données.
async function uploadAvatar(file) {
  if (!file) return;
  const label = document.querySelector(".avatar");
  try {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Format non pris en charge : choisis une image PNG, JPG ou WebP.");
    if (file.size > 8 * 1024 * 1024) throw new Error("Image trop lourde (8 Mo maximum).");
    const bmp = await createImageBitmap(file);
    const side = Math.min(bmp.width, bmp.height);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
    const data = c.toDataURL("image/png");
    renderAvatar(data);                                    // aperçu immédiat pendant l'envoi
    label.classList.add("busy");
    $("avatarPick").disabled = true;
    me = { ...me, ...(await api("/api/avatar", "POST", { image: data })) };
    renderAvatar();
    notify("Photo mise à jour.");
  } catch (err) {
    renderAvatar();
    notify(err.name === "InvalidStateError" ? "Image illisible." : err.message, "err");
  } finally {
    label.classList.remove("busy");
    $("avatarPick").disabled = false;
  }
}
$("avatarPick").onclick = () => $("avatarFile").click();
$("avatarFile").addEventListener("change", e => { const file = e.target.files[0]; e.target.value = ""; uploadAvatar(file); });
const drop = $("avatarDrop");
drop.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); drop.classList.add("drag"); } });
drop.addEventListener("dragleave", e => { if (!drop.contains(e.relatedTarget)) drop.classList.remove("drag"); });
drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("drag"); uploadAvatar(e.dataTransfer.files[0]); });
$("avatarRemove").onclick = async () => {
  await busy($("avatarRemove"), async () => {
    try { me = { ...me, ...(await api("/api/avatar", "DELETE", {})) }; renderAvatar(); renderHero(); notify("Photo retirée."); }
    catch (err) { notify(err.message, "err"); }
  });
};

// ---------- Mon launcher ----------
const THEMES = { nuit: "Nuit", foret: "Forêt", ocean: "Océan", lave: "Lave", clair: "Clair" };
const LOADERS = { vanilla: "Vanilla", fabric: "Fabric", spigot: "Spigot" };

async function renderLauncher() {
  const box = $("launcherBox");
  let saved = {};
  try { saved = await api("/api/config"); } catch {}
  const cfg = saved.config;
  const pub = me.launcher;
  if (!cfg && !pub) {
    const tile = h("div", { class: "ltile" });
    tile.append(icon("plus", ""));
    box.replaceChildren(h("div", { class: "empty" }, tile,
      h("p", { text: "Tu n'as pas encore créé de launcher. Choisis un thème, ta version de Minecraft et ton serveur : ça prend deux minutes." }),
      h("div", { class: "lactions" }, h("a", { class: "btn primary", href: "/app.html", text: "Créer mon launcher" }))));
    return;
  }
  const name = (cfg && cfg.name) || (pub && pub.name) || "Mon launcher";
  const accent = cfg && HEX.test(cfg.accent) ? cfg.accent : DEFAULT_ACCENT;
  const chips = h("div", { class: "chips" });
  if (cfg) {
    chips.append(
      h("span", { class: "chip acc" }, h("i", { class: "swatch", style: "background:" + accent }), "Thème " + (THEMES[cfg.theme] || "Nuit")),
      h("span", { class: "chip", text: "Minecraft " + (cfg.mcVersion || "?") }),
      h("span", { class: "chip", text: LOADERS[cfg.loader] || "Vanilla" }),
    );
    if (cfg.serverIp) chips.append(h("span", { class: "chip", text: cfg.serverIp }));
    if (cfg.usePack) chips.append(h("span", { class: "chip", text: "Modpack" }));
  }
  const status = pub
    ? h("span", { class: "chip ok" }, h("i", { class: "dot" }), "Version " + pub.version + " publiée")
    : h("span", { class: "chip warn" }, h("i", { class: "dot" }), "Pas encore publié");
  const info = pub
    ? h("p", { class: "linfo" }, "Dernière publication le ", h("b", { text: fmtDate(pub.published) }), ". Tes joueurs voient un bouton « Mise à jour » en bas à gauche de leur launcher dès que tu publies une nouvelle version.")
    : h("p", { class: "linfo", text: "Ta configuration est enregistrée. Publie ton launcher depuis le configurateur pour que tes joueurs puissent le mettre à jour d'un clic." });
  const edit = h("a", { class: "btn primary", href: "/app.html" });
  edit.append(icon("edit"), "Modifier mon launcher");
  const actions = h("div", { class: "lactions" }, edit);
  if (pub) {
    const jar = h("a", { class: "btn", href: pub.jar.url });
    jar.append(icon("download"), "Télécharger le .jar");
    actions.append(jar);
    if (pub.exe) { const exe = h("a", { class: "btn", href: pub.exe.url }); exe.append(icon("download"), "Télécharger le .exe"); actions.append(exe); }
  }
  box.replaceChildren(h("div", { class: "lcard" },
    h("div", { class: "ltile", style: "--lc:" + accent, "aria-hidden": "true", text: initial(name) }),
    h("div", { class: "lbody" }, h("div", { class: "lhead" }, h("strong", { text: name }), status), chips, info, actions)));
}

// ---------- Mot de passe ----------
document.querySelectorAll("#pwForm .eye").forEach(wireEye);
const pwf = $("pwForm").elements;
function pwStrength() {
  const s = strength(pwf.next.value);
  $("pwStrength").dataset.score = s.score;
  $("pwStrengthLabel").textContent = s.label;
}
pwf.next.addEventListener("input", () => {
  pwStrength();
  if (pwf.next.value.length >= 8) fieldError(pwf.next, $("pwNextErr"), "");
  if (pwf.again.value && pwf.again.value === pwf.next.value) fieldError(pwf.again, $("pwAgainErr"), "");
});
pwf.again.addEventListener("input", () => { if (pwf.again.value === pwf.next.value) fieldError(pwf.again, $("pwAgainErr"), ""); });
pwf.again.addEventListener("blur", () => {
  if (pwf.again.value && pwf.again.value !== pwf.next.value) fieldError(pwf.again, $("pwAgainErr"), "Les deux mots de passe sont différents.");
});
pwf.current.addEventListener("input", () => fieldError(pwf.current, $("pwCurrentErr"), ""));

$("pwForm").addEventListener("submit", async e => {
  e.preventDefault();
  const msg = $("pwMsg");
  setMsg(msg, "");
  let first = null;
  if (!pwf.current.value) { fieldError(pwf.current, $("pwCurrentErr"), "Saisis ton mot de passe actuel."); first = pwf.current; }
  if (pwf.next.value.length < 8) { fieldError(pwf.next, $("pwNextErr"), "8 caractères minimum."); first = first || pwf.next; }
  if (pwf.next.value !== pwf.again.value) { fieldError(pwf.again, $("pwAgainErr"), "Les deux mots de passe sont différents."); first = first || pwf.again; }
  if (first) return first.focus();
  await busy($("savePw"), async () => {
    try {
      await api("/api/password", "POST", { current: pwf.current.value, next: pwf.next.value });
      e.target.reset();
      pwf.username.value = me.user;
      pwStrength();
      setMsg(msg, "Mot de passe changé. Tes autres appareils ont été déconnectés.", "ok");
      notify("Mot de passe changé.");
    } catch (err) {
      if (/^Mot de passe incorrect/i.test(err.message)) { fieldError(pwf.current, $("pwCurrentErr"), err.message); pwf.current.select(); pwf.current.focus(); }
      else if (/nouveau mot de passe|doit faire/i.test(err.message)) { fieldError(pwf.next, $("pwNextErr"), err.message); pwf.next.focus(); }
      else setMsg(msg, err.message, "err");
    }
  });
});

// ---------- Double authentification ----------
function drawQr(canvas, text) {
  const { QrCode } = window.qrcodegen;
  const qr = QrCode.encodeText(text, QrCode.Ecc.MEDIUM);
  const scale = 8, border = 2, n = qr.size + border * 2;
  canvas.width = canvas.height = n * scale;
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#000";
  for (let y = 0; y < qr.size; y++)
    for (let x = 0; x < qr.size; x++)
      if (qr.getModule(x, y)) g.fillRect((x + border) * scale, (y + border) * scale, scale, scale);
}

function groups(secret) { return secret.match(/.{1,4}/g).join(" "); }

async function copyText(text, btn, okText) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const old = [...btn.childNodes];
      btn.replaceChildren(icon("check"), "Copié");
      setTimeout(() => btn.replaceChildren(...old), 1800);
    }
    notify(okText);
  } catch { notify("Copie impossible : sélectionne le texte et copie-le à la main.", "err"); }
}
function iconBtn(name, text, onclick, cls = "btn small") {
  const b = h("button", { class: cls, type: "button", onclick });
  b.append(icon(name), text);
  return b;
}

function stepper(cur) {
  const names = ["Mot de passe", "Application", "Codes de secours"];
  return h("ol", { class: "stepper", "aria-label": "Étape " + (cur + 1) + " sur 3" },
    names.map((n, i) => h("li", { class: i < cur ? "done" : i === cur ? "cur" : "", "aria-current": i === cur ? "step" : null, text: n })));
}

function recoveryPanel(codes, onDone) {
  const list = h("ol", { class: "codes" }, codes.map(c => h("li", {}, h("code", { text: c }))));
  const stamp = new Date().toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  const txt = "Codes de secours AutoLauncher (" + me.user + ")\nGénérés le " + stamp + "\nChaque code ne sert qu'une fois.\n\n" + codes.join("\n") + "\n";
  const ok = h("input", { type: "checkbox", id: "savedCodes" });
  const done = h("button", { class: "btn primary", type: "button", disabled: true, text: "Terminer", onclick: onDone });
  ok.addEventListener("change", () => { done.disabled = !ok.checked; });
  return h("div", { class: "notice" },
    h("p", {}, h("strong", { text: "Garde ces 10 codes de secours en lieu sûr." }),
      " Si tu perds ton téléphone, ils sont le seul moyen de te connecter : il n'y a pas de récupération par e-mail. Chaque code ne sert qu'une fois et ils ne seront plus affichés."),
    list,
    h("div", { class: "btnrow" },
      iconBtn("copy", "Copier", e => copyText(codes.join("\n"), e.currentTarget, "Codes copiés.")),
      iconBtn("download", "Télécharger (.txt)", () => {
        const a = h("a", { href: URL.createObjectURL(new Blob([txt], { type: "text/plain" })), download: "autolauncher-codes-de-secours.txt" });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      })),
    h("label", { class: "check" }, ok, "J'ai enregistré mes codes dans un endroit sûr."),
    done);
}

function renderTfa(view = {}) {
  const box = $("tfaBox");
  const on = me.totp;
  const stateIcon = h("span", { class: "ic" });
  stateIcon.append(icon(on ? "shieldOk" : "shield", ""));
  const stateActions = h("div", { class: "lactions" });
  const busyView = view.ask || view.setup || view.codes || view.mode;
  if (!busyView) {
    if (on) stateActions.append(
      h("button", { class: "btn small", type: "button", text: "Nouveaux codes de secours", onclick: () => renderTfa({ mode: "recovery" }) }),
      h("button", { class: "btn small danger", type: "button", text: "Désactiver", onclick: () => renderTfa({ mode: "disable" }) }));
    else stateActions.append(h("button", { class: "btn primary", type: "button", text: "Activer l'A2F", onclick: () => renderTfa({ ask: true }) }));
  }
  const left = me.recoveryLeft;
  const status = h("div", { class: "tfa-state" + (on ? " on" : "") }, stateIcon,
    h("div", { class: "txt" },
      h("b", { text: on ? "Activée" : "Désactivée" }),
      h("span", { text: on
        ? (left === 0 ? "Plus aucun code de secours : génères-en de nouveaux." : left + " code" + (left > 1 ? "s" : "") + " de secours restant" + (left > 1 ? "s" : "") + ".")
        : "Ton compte n'est protégé que par ton mot de passe." })),
    stateActions.children.length ? stateActions : null);
  renderHero();

  const panel = h("div", { class: "tfa-panel" });
  const show = (...kids) => { panel.append(...kids.filter(Boolean)); box.replaceChildren(status, panel); };

  if (view.codes) {                                      // codes à montrer une seule fois
    return show(view.fromEnable ? stepper(2) : null, recoveryPanel(view.codes, () => { renderTfa(); $("sTfa").scrollIntoView({ block: "nearest" }); }));
  }

  if (!on && view.setup) {                               // étape 2 : QR code + code de vérification
    const canvas = h("canvas", { width: 100, height: 100, role: "img", "aria-label": "QR code à scanner avec ton application d'authentification" });
    drawQr(canvas, view.setup.uri);
    const msg = h("p", { class: "msg", role: "status" });
    const code = h("input", { id: "tfaCode", name: "code", class: "codein", inputmode: "numeric", autocomplete: "one-time-code", maxlength: 7, placeholder: "000000", required: true });
    const go = h("button", { class: "btn primary", text: "Activer" });
    const form = h("form", { class: "tfa-form", novalidate: true, onsubmit: async e => {
      e.preventDefault();
      const v = code.value.replace(/\s/g, "");
      if (!/^\d{6}$/.test(v)) { setMsg(msg, "Saisis les 6 chiffres affichés par l'application.", "err"); return code.focus(); }
      await busy(go, async () => {
        try {
          const r = await api("/api/2fa/enable", "POST", { code: v });
          me.totp = true; me.recoveryLeft = r.recovery.length;
          renderTfa({ codes: r.recovery, fromEnable: true });
          notify("Double authentification activée.");
        } catch (err) { setMsg(msg, err.message, "err"); code.select(); code.focus(); }
      });
    } },
      h("div", { class: "field" }, h("label", { for: "tfaCode", text: "Code à 6 chiffres" }), h("div", { class: "ctl" }, code)),
      msg,
      h("div", { class: "row-actions" }, go, h("button", { class: "btn ghost", type: "button", text: "Annuler", onclick: () => renderTfa() })));
    code.addEventListener("input", () => {
      code.value = code.value.replace(/[^\d ]/g, "");
      if (/^\d{6}$/.test(code.value.replace(/\s/g, "")) && !go.disabled) form.requestSubmit();
    });
    const secret = h("code", { text: groups(view.setup.secret) });
    show(stepper(1), h("div", { class: "tfa-setup" },
      h("div", { class: "qrwrap" }, h("div", { class: "qr" }, canvas),
        h("p", { class: "fhint", text: "Google Authenticator, Aegis, Authy, Microsoft Authenticator…" })),
      h("div", {},
        h("div", { class: "stepblock" },
          h("h3", { text: "1. Scanne le QR code" }),
          h("p", { text: "Ouvre ton application d'authentification, ajoute un compte et scanne ce code." }),
          h("details", { class: "manual" }, h("summary", { text: "Impossible de scanner ? Saisis la clé à la main" }),
            h("div", { class: "secret" }, secret, iconBtn("copy", "Copier", e => copyText(view.setup.secret, e.currentTarget, "Clé copiée."))))),
        h("div", { class: "stepblock" },
          h("h3", { text: "2. Confirme avec un code" }),
          h("p", { text: "Saisis le code à 6 chiffres que l'application affiche maintenant." }),
          form))));
    return code.focus({ preventScroll: true });
  }

  if (!on && view.ask) {                                 // étape 1 : confirmer le mot de passe
    const msg = h("p", { class: "msg", role: "status" });
    const { wrap, input: pw } = eyeField("tfaPw", "Confirme ton mot de passe", "current-password");
    const go = h("button", { class: "btn primary", text: "Continuer" });
    show(stepper(0), h("form", { class: "tfa-form", novalidate: true, onsubmit: async e => {
      e.preventDefault();
      if (!pw.value) { setMsg(msg, "Saisis ton mot de passe.", "err"); return pw.focus(); }
      await busy(go, async () => {
        try { renderTfa({ setup: await api("/api/2fa/setup", "POST", { password: pw.value }) }); }
        catch (err) { setMsg(msg, err.message, "err"); pw.select(); pw.focus(); }
      });
    } }, wrap, msg, h("div", { class: "row-actions" }, go, h("button", { class: "btn ghost", type: "button", text: "Annuler", onclick: () => renderTfa() }))));
    return pw.focus();
  }

  if (on && view.mode) {                                 // régénérer les codes ou désactiver (mot de passe + code)
    const mode = view.mode;
    const msg = h("p", { class: "msg", role: "status" });
    const { wrap, input: pw } = eyeField("tfaPw", "Mot de passe", "current-password");
    const code = h("input", { id: "tfaCode2", autocomplete: "one-time-code", autocapitalize: "none", spellcheck: "false", required: true, maxlength: 11, placeholder: "123456 ou a1b2c-3d4e5", class: "mono" });
    const go = h("button", { class: "btn " + (mode === "disable" ? "danger solid" : "primary"), text: mode === "disable" ? "Désactiver l'A2F" : "Générer de nouveaux codes" });
    const intro = mode === "disable"
      ? "Ton compte ne sera plus protégé que par ton mot de passe. Confirme avec ton mot de passe et un code."
      : "Les anciens codes de secours ne fonctionneront plus. Confirme avec ton mot de passe et un code.";
    show(h("p", { class: "fhint", style: "margin:0 0 16px", text: intro }), h("form", { class: "tfa-form", novalidate: true, onsubmit: async e => {
      e.preventDefault();
      if (!pw.value) { setMsg(msg, "Saisis ton mot de passe.", "err"); return pw.focus(); }
      if (!code.value.trim()) { setMsg(msg, "Saisis un code de ton application ou un code de secours.", "err"); return code.focus(); }
      await busy(go, async () => {
        try {
          if (mode === "disable") {
            await api("/api/2fa/disable", "POST", { password: pw.value, code: code.value.trim() });
            me.totp = false; me.recoveryLeft = 0;
            renderTfa();
            notify("Double authentification désactivée.");
          } else {
            const r = await api("/api/2fa/recovery", "POST", { password: pw.value, code: code.value.trim() });
            me.recoveryLeft = r.recovery.length;
            renderTfa({ codes: r.recovery });
            notify("Nouveaux codes de secours générés.");
          }
        } catch (err) { setMsg(msg, err.message, "err"); }
      });
    } },
      wrap,
      h("div", { class: "field" }, h("label", { for: "tfaCode2", text: "Code de ton application (ou code de secours)" }), h("div", { class: "ctl" }, code)),
      msg,
      h("div", { class: "row-actions" }, go, h("button", { class: "btn ghost", type: "button", text: "Annuler", onclick: () => renderTfa() }))));
    return pw.focus();
  }

  box.replaceChildren(status);
}

// ---------- Menu latéral : section visible ----------
function initSpy() {
  const links = [...document.querySelectorAll('.pf-side a[href^="#"]')];
  const byId = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
  const setOn = id => links.forEach(a => {
    const on = a === byId.get(id);
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  });
  const visible = new Map();
  const io = new IntersectionObserver(entries => {
    for (const en of entries) visible.set(en.target.id, en.isIntersecting ? en.intersectionRatio : 0);
    // la première section (dans l'ordre de la page) suffisamment visible
    const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 8;
    const first = atBottom ? [...byId.keys()].pop() : [...byId.keys()].find(id => (visible.get(id) || 0) > 0);
    if (first) setOn(first);
  }, { rootMargin: "-15% 0px -55% 0px", threshold: [0, 0.01] });
  for (const id of byId.keys()) io.observe($(id));
  addEventListener("scroll", () => {               // tout en bas, la dernière section ne passe jamais dans la zone observée
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 8) setOn([...byId.keys()].pop());
  }, { passive: true });
  links.forEach(a => a.addEventListener("click", () => setOn(a.getAttribute("href").slice(1))));
}

// ---------- Démarrage ----------
$("logoutBtn").onclick = async () => {
  await busy($("logoutBtn"), async () => {
    try { await api("/api/logout", "POST", {}); } catch {}
    savedState = formState();
    location.href = "/";
  });
};

(async () => {
  try {
    me = await api("/api/me");
  } catch { return; }
  pwf.username.value = me.user;
  fillProfile();
  renderTfa();
  renderLauncher();
  initSpy();
})();
