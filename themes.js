// Doit rester aligné avec Main.theme() côté launcher.
const THEMES = {
  nuit:  { label: "Nuit",  bg: "#0e0d17", panel: "#191726", text: "#ecebf7", muted: "#9792b3" },
  foret: { label: "Forêt", bg: "#0f1a14", panel: "#17271e", text: "#e8f5ec", muted: "#8fb39b" },
  ocean: { label: "Océan", bg: "#0a1622", panel: "#122436", text: "#e6f1fb", muted: "#86a7c4" },
  lave:  { label: "Lave",  bg: "#1a0d0a", panel: "#2a1612", text: "#fbeee8", muted: "#c49686" },
  clair: { label: "Clair", bg: "#f3f4f8", panel: "#ffffff", text: "#1b1d24", muted: "#666b7a" },
};

// Polices du système (Windows pour la plupart) + polices génériques Java.
// Si le joueur ne l'a pas, Java retombe sur la police par défaut : pour être sûr, téléverse un .ttf.
const FONTS = [
  { id: "SansSerif",        label: "Par défaut (sans empattement)", css: "system-ui, 'Segoe UI', sans-serif" },
  { id: "Serif",            label: "Serif (avec empattement)",      css: "Georgia, 'Times New Roman', serif" },
  { id: "Monospaced",       label: "Monospace",                     css: "Consolas, 'Courier New', monospace" },
  { id: "Segoe UI",         label: "Segoe UI" },
  { id: "Arial",            label: "Arial" },
  { id: "Verdana",          label: "Verdana" },
  { id: "Tahoma",           label: "Tahoma" },
  { id: "Trebuchet MS",     label: "Trebuchet MS" },
  { id: "Georgia",          label: "Georgia" },
  { id: "Times New Roman",  label: "Times New Roman" },
  { id: "Palatino Linotype",label: "Palatino Linotype" },
  { id: "Consolas",         label: "Consolas" },
  { id: "Courier New",      label: "Courier New" },
  { id: "Comic Sans MS",    label: "Comic Sans MS" },
  { id: "Impact",           label: "Impact" },
];

/** Valeur CSS font-family pour l'aperçu. */
function fontCss(id, custom) {
  if (custom) return "'ALCustom', system-ui, sans-serif";
  const f = FONTS.find(x => x.id === id);
  return f && f.css ? f.css : `'${id}', system-ui, sans-serif`;
}
