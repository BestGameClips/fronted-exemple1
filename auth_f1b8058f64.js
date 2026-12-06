"use strict";
const $ = id => document.getElementById(id);
let signup = new URLSearchParams(location.search).get("mode") === "signup";

const USER_RE = /^[A-Za-z0-9_]{3,20}$/;

// ---------- Petits outils ----------
function setLoading(btn, on) {
  btn.disabled = on;
  btn.classList.toggle("is-loading", on);
  btn.setAttribute("aria-busy", on ? "true" : "false");
}
function fieldError(input, errEl, text) {
  errEl.textContent = text || "";
  if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
}
function setMsg(el, text, kind = "err") { el.textContent = text || ""; el.className = "msg " + (text ? kind : ""); }

/** Robustesse indicative d'un mot de passe : 0 (vide) à 4. */
function strength(pw) {
  if (!pw) return { score: 0, label: "" };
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

// ---------- Onglets Connexion / Création ----------
const form = $("form");
const user = $("username");
const pw = $("password");

function render() {
  $("tabLogin").setAttribute("aria-selected", !signup);
  $("tabSignup").setAttribute("aria-selected", signup);
  $("tabLogin").tabIndex = signup ? -1 : 0;
  $("tabSignup").tabIndex = signup ? 0 : -1;
  $("title").textContent = signup ? "Crée ton compte" : "Content de te revoir";
  $("sub").textContent = signup ? "Gratuit. Ta configuration est sauvegardée sur ton compte." : "Connecte-toi pour retrouver ton launcher.";
  $("submit").textContent = signup ? "Créer mon compte" : "Se connecter";
  document.title = (signup ? "Créer un compte" : "Connexion") + " · AutoLauncher";
  pw.autocomplete = signup ? "new-password" : "current-password";
  $("hint").hidden = !signup;
  $("strength").hidden = !signup;
  updateStrength();
  setMsg($("msg"), "");
  fieldError(user, $("userErr"), "");
  fieldError(pw, $("pwErr"), "");
}
function selectTab(isSignup, focus) {
  if (signup === isSignup) return;
  signup = isSignup;
  const url = new URL(location.href);
  if (signup) url.searchParams.set("mode", "signup"); else url.searchParams.delete("mode");
  history.replaceState(null, "", url);
  render();
  if (focus) (signup ? $("tabSignup") : $("tabLogin")).focus();
}
$("tabLogin").onclick = () => selectTab(false);
$("tabSignup").onclick = () => selectTab(true);
for (const id of ["tabLogin", "tabSignup"]) {
  $(id).addEventListener("keydown", e => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      selectTab(e.key === "End" ? true : e.key === "Home" ? false : !signup, true);
    }
  });
}

// ---------- Mot de passe : afficher, verr. maj, jauge ----------
$("pwEye").onclick = () => {
  const show = pw.type === "password";
  pw.type = show ? "text" : "password";
  $("pwEye").setAttribute("aria-pressed", show);
  $("pwEye").setAttribute("aria-label", show ? "Masquer le mot de passe" : "Afficher le mot de passe");
  pw.focus({ preventScroll: true });
};
for (const ev of ["keydown", "keyup"]) pw.addEventListener(ev, e => {
  if (e.getModifierState) $("caps").hidden = !e.getModifierState("CapsLock");
});
pw.addEventListener("blur", () => { $("caps").hidden = true; });

function updateStrength() {
  const m = $("strength");
  if (!signup) return;
  const s = strength(pw.value);
  m.dataset.score = s.score;
  $("strengthLabel").textContent = s.label;
}
pw.addEventListener("input", () => {
  updateStrength();
  if ($("pwErr").textContent && pw.value.length >= 8) fieldError(pw, $("pwErr"), "");
});
user.addEventListener("input", () => {
  if ($("userErr").textContent && USER_RE.test(user.value.trim())) fieldError(user, $("userErr"), "");
});
user.addEventListener("blur", () => {
  const v = user.value.trim();
  if (signup && v && !USER_RE.test(v)) fieldError(user, $("userErr"), "3 à 20 caractères : lettres, chiffres ou _ (sans espace ni accent).");
});

// ---------- Envoi ----------
function validate() {
  const v = user.value.trim();
  let first = null;
  if (!v) { fieldError(user, $("userErr"), "Saisis ton nom d'utilisateur."); first = user; }
  else if (!USER_RE.test(v)) { fieldError(user, $("userErr"), "3 à 20 caractères : lettres, chiffres ou _ (sans espace ni accent)."); first = user; }
  else fieldError(user, $("userErr"), "");
  if (!pw.value) { fieldError(pw, $("pwErr"), "Saisis ton mot de passe."); first = first || pw; }
  else if (signup && pw.value.length < 8) { fieldError(pw, $("pwErr"), "8 caractères minimum."); first = first || pw; }
  else fieldError(pw, $("pwErr"), "");
  if (first) first.focus();
  return !first;
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  setMsg($("msg"), "");
  if (!validate()) return;
  const btn = $("submit");
  setLoading(btn, true);
  try {
    const res = await fetch(signup ? "/api/register" : "/api/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: user.value.trim(), password: pw.value }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Une erreur est survenue.");
    if (data.twofa) { setLoading(btn, false); showSecondStep(data.ticket); return; }
    location.href = "/app.html";
  } catch (err) {
    setLoading(btn, false);
    const m = err instanceof TypeError ? "Connexion au serveur impossible. Vérifie ta connexion et réessaie." : err.message;
    // Les erreurs qui concernent un champ précis s'affichent sous ce champ.
    if (/nom d'utilisateur/i.test(m)) { fieldError(user, $("userErr"), m); user.focus(); }
    else if (/mot de passe doit/i.test(m)) { fieldError(pw, $("pwErr"), m); pw.focus(); }
    else {
      setMsg($("msg"), m);
      if (/incorrect/i.test(m)) { pw.select(); pw.focus(); }
    }
  }
});

// ---------- Deuxième étape : code de l'application ou code de secours ----------
let ticket = "";
let backup = false;
const otp = [...document.querySelectorAll("#otp input")];
const code = $("code");

function otpValue() { return otp.map(i => i.value).join(""); }
function setOtp(digits) {
  otp.forEach((inp, i) => { inp.value = digits[i] || ""; inp.classList.toggle("filled", !!inp.value); });
  code.value = otpValue();
}
function setBackup(on) {
  backup = on;
  $("otp").hidden = on;
  $("backupField").hidden = !on;
  $("useBackup").textContent = on ? "Utiliser le code de l'application" : "Utiliser un code de secours";
  $("sub2fa").textContent = on
    ? "Saisis l'un de tes codes de secours (10 caractères). Chaque code ne sert qu'une fois."
    : "Saisis le code à 6 chiffres affiché par ton application d'authentification.";
  setMsg($("msg2fa"), "");
  $("otp").removeAttribute("aria-invalid");
  if (on) { code.value = ""; code.focus(); } else { setOtp(""); otp[0].focus(); }
}

function showSecondStep(t) {
  ticket = t;
  for (const el of document.querySelectorAll(".tabs, #title, #sub, #form")) el.hidden = true;
  $("form2fa").hidden = false;
  setMsg($("msg2fa"), "");
  setBackup(false);
}
$("cancel2fa").onclick = () => {
  ticket = "";
  for (const el of document.querySelectorAll(".tabs, #title, #sub, #form")) el.hidden = false;
  $("form2fa").hidden = true;
  pw.value = "";
  updateStrength();
  pw.focus();
};
$("useBackup").onclick = () => setBackup(!backup);

/** Colle ou tape plusieurs caractères : les chiffres se répartissent dans les cases ; un code de secours bascule sur le bon champ. */
function spread(text, from) {
  const raw = String(text).trim();
  if (/[a-f]/i.test(raw.replace(/[\s-]/g, "")) && /^[0-9a-f\s-]{10,13}$/i.test(raw)) {
    setBackup(true);
    code.value = raw.replace(/\s/g, "").slice(0, 11);
    return;
  }
  const digits = raw.replace(/\D/g, "");
  if (!digits) return;
  const cur = otpValue().padEnd(6, " ").split("");
  for (let i = 0; i < digits.length && from + i < 6; i++) cur[from + i] = digits[i];
  setOtp(cur.join("").replace(/ /g, ""));
  const next = Math.min(from + digits.length, 5);
  otp[next].focus();
  maybeSubmit();
}
function maybeSubmit() {
  if (/^\d{6}$/.test(otpValue()) && !$("submit2fa").disabled) $("form2fa").requestSubmit();
}
otp.forEach((inp, i) => {
  inp.addEventListener("input", () => {
    const v = inp.value;
    $("otp").removeAttribute("aria-invalid");
    if (v.length > 1) { inp.value = ""; spread(v, i); return; }    // remplissage automatique du code par le téléphone
    if (v && !/\d/.test(v)) { inp.value = ""; return; }
    inp.classList.toggle("filled", !!v);
    code.value = otpValue();
    if (v && i < 5) otp[i + 1].focus();
    maybeSubmit();
  });
  inp.addEventListener("keydown", e => {
    if (e.key === "Backspace" && !inp.value && i > 0) { e.preventDefault(); otp[i - 1].value = ""; otp[i - 1].classList.remove("filled"); otp[i - 1].focus(); }
    else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); otp[i - 1].focus(); }
    else if (e.key === "ArrowRight" && i < 5) { e.preventDefault(); otp[i + 1].focus(); }
  });
  inp.addEventListener("focus", () => inp.select());
  inp.addEventListener("paste", e => {
    e.preventDefault();
    spread((e.clipboardData || window.clipboardData).getData("text"), i);
  });
});
code.addEventListener("paste", () => setTimeout(() => { code.value = code.value.trim(); }, 0));

$("form2fa").addEventListener("submit", async e => {
  e.preventDefault();
  const value = backup ? code.value.trim() : otpValue();
  if (backup ? !/^[0-9a-f]{5}-?[0-9a-f]{5}$/i.test(value) : !/^\d{6}$/.test(value)) {
    setMsg($("msg2fa"), backup ? "Un code de secours fait 10 caractères (par ex. a1b2c-3d4e5)." : "Saisis les 6 chiffres du code.");
    (backup ? code : otp[Math.min(otpValue().length, 5)]).focus();
    return;
  }
  const btn = $("submit2fa");
  setLoading(btn, true);
  setMsg($("msg2fa"), "");
  try {
    const res = await fetch("/api/login/2fa", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket, code: value }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Une erreur est survenue.");
    location.href = "/app.html";
  } catch (err) {
    setLoading(btn, false);
    const m = err instanceof TypeError ? "Connexion au serveur impossible. Réessaie." : err.message;
    setMsg($("msg2fa"), m);
    if (/expiré/.test(m)) { setTimeout(() => $("cancel2fa").click(), 1800); return; }
    if (backup) { code.select(); code.focus(); return; }
    $("otp").setAttribute("aria-invalid", "true");
    $("otp").classList.remove("shake"); void $("otp").offsetWidth; $("otp").classList.add("shake");
    setOtp("");
    otp[0].focus();
  }
});

// Déjà connecté : direction le configurateur.
fetch("/api/me", { credentials: "same-origin" }).then(r => { if (r.ok) location.href = "/app.html"; }).catch(() => {});
render();
if (!user.value && matchMedia("(min-width: 641px)").matches) user.focus({ preventScroll: true });
