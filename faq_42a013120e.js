// FAQ : recherche en direct (mots surlignés), rubriques, « tout déplier », lien direct vers une question (#q3).
(function () {
  const items = [...document.querySelectorAll(".faq-item")];
  const groups = [...document.querySelectorAll(".faq-group")];
  const navLinks = [...document.querySelectorAll("#faqNav a")];
  const search = document.getElementById("faqSearch");
  const toggle = document.getElementById("faqToggle");
  const none = document.getElementById("faqNone");
  const count = document.getElementById("faqCount");
  const normCh = c => c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const norm = s => normCh(s).replace(/\s/g, " ");                     // sans accents ni majuscules

  const index = items.map(el => {
    const label = el.querySelector("summary span");
    const raw = label.textContent;
    // version normalisée caractère par caractère : mêmes positions que le texte d'origine (pour surligner)
    const flat = [...raw].map(c => (normCh(c) || c)[0]).join("").replace(/\s/g, " ");
    return { el, label, raw, flat, text: norm(el.textContent) };
  });

  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function highlight(it, words) {
    if (!words.length) { it.label.textContent = it.raw; return; }
    const chars = [...it.raw], on = new Array(chars.length).fill(false);
    for (const w of words) {
      let i = it.flat.indexOf(w);
      while (i !== -1) { for (let k = i; k < i + w.length; k++) on[k] = true; i = it.flat.indexOf(w, i + w.length); }
    }
    let html = "", open = false;
    chars.forEach((c, k) => {
      if (on[k] && !open) { html += "<mark>"; open = true; }
      if (!on[k] && open) { html += "</mark>"; open = false; }
      html += esc(c);
    });
    it.label.innerHTML = html + (open ? "</mark>" : "");
  }

  function filter() {
    const q = norm(search.value.trim());
    const words = q ? q.split(/\s+/).filter(Boolean) : [];
    let shown = 0;
    for (const it of index) {
      const ok = words.every(w => it.text.includes(w));
      it.el.hidden = !ok;
      if (ok) shown++;
      if (words.length && ok) it.el.open = true;
      if (!words.length) it.el.open = it.el.dataset.keep === "1";
      highlight(it, ok ? words : []);
    }
    groups.forEach(g => (g.hidden = !g.querySelector(".faq-item:not([hidden])")));
    navLinks.forEach(a => {
      const g = document.getElementById(a.dataset.nav);
      const n = g ? g.querySelectorAll(".faq-item:not([hidden])").length : 0;
      a.hidden = n === 0;
      a.querySelector("span").textContent = n;
    });
    none.hidden = shown > 0;
    count.textContent = words.length ? (shown ? `${shown} réponse${shown > 1 ? "s" : ""} pour « ${search.value.trim()} »` : "") : "";
    sync();
  }
  function sync() {
    const visible = items.filter(i => !i.hidden);
    toggle.textContent = visible.length && visible.every(i => i.open) ? "Tout replier" : "Tout déplier";
  }

  search.addEventListener("input", filter);
  search.addEventListener("keydown", e => { if (e.key === "Escape" && search.value) { search.value = ""; filter(); } });
  toggle.addEventListener("click", () => {
    const visible = items.filter(i => !i.hidden), open = !visible.every(i => i.open);
    visible.forEach(i => { i.open = open; i.dataset.keep = open ? "1" : ""; });
    sync();
  });
  items.forEach(i => i.addEventListener("toggle", () => { i.dataset.keep = i.open ? "1" : ""; sync(); }));

  // bouton « Copier le lien » sous chaque réponse
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
  items.forEach(i => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "faq-link"; b.innerHTML = ICON + "<span>Copier le lien</span>";
    b.addEventListener("click", async () => {
      const url = location.origin + location.pathname + "#" + i.id;
      history.replaceState(null, "", "#" + i.id);
      try { await navigator.clipboard.writeText(url); b.lastChild.textContent = "Lien copié"; }
      catch { b.lastChild.textContent = "Lien dans la barre d'adresse"; }
      setTimeout(() => { b.lastChild.textContent = "Copier le lien"; }, 1800);
    });
    i.querySelector(".faq-a").appendChild(b);
  });

  // rubrique en cours de lecture surlignée dans la colonne
  if ("IntersectionObserver" in window && navLinks.length) {
    const seen = new Map();
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => seen.set(e.target.id, e.isIntersecting));
      const first = groups.find(g => seen.get(g.id));
      if (first) navLinks.forEach(a => a.classList.toggle("on", a.dataset.nav === first.id));
    }, { rootMargin: "-90px 0px -55% 0px" });
    groups.forEach(g => io.observe(g));
  }

  // en-tête : fond flouté dès qu'on défile
  const head = document.getElementById("siteHead");
  if (head) { const on = () => head.classList.toggle("stuck", scrollY > 40); addEventListener("scroll", on, { passive: true }); on(); }
  // téléphone : la ligne de liens défile pour montrer « FAQ »
  const row = document.querySelector(".site-head .links"), cur = row && row.querySelector("a.on");
  if (row && cur && row.scrollWidth > row.clientWidth) row.scrollLeft = cur.offsetLeft - row.clientWidth / 2 + cur.offsetWidth / 2;

  if (location.hash && /^#q\d+$/.test(location.hash)) {
    const t = document.querySelector(location.hash);
    if (t) { t.open = true; t.dataset.keep = "1"; setTimeout(() => t.scrollIntoView({ block: "center" }), 150); }
  }
  sync();

  // si on est déjà connecté, les boutons mènent au configurateur
  fetch("/api/me", { credentials: "same-origin" }).then(r => (r.ok ? r.json() : null)).then(me => {
    if (!me) return;
    document.getElementById("cta").innerHTML = '<a class="btn primary" href="/app.html">Ouvrir le configurateur</a>';
    const b = document.getElementById("bandCta"); if (b) { b.firstChild.textContent = "Ouvrir le configurateur"; b.href = "/app.html"; }
  }).catch(() => {});
})();
