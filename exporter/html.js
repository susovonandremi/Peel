/**
 * Peel — exporter/html.js
 * Generates a fully self-contained, offline HTML design system document.
 */

export function generateHTML(data) {
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const siteName = data.site?.name || 'Untitled Site';
  const siteUrl  = data.site?.url  || '';
  const isLight = data._meta?.isLightTheme === true;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(siteName)} — Design System</title>
<style>
/* ── Tokens — Dark Theme (default) ─────── */
:root {
  --bg:          #0f0f0f;
  --surface:     #1a1a1a;
  --surface-2:   #222222;
  --border:      #2a2a2a;
  --text:        #f0f0f0;
  --text-muted:  #888888;
  --accent:      #6c63ff;
  --font: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --mono: ui-monospace, "Cascadia Code", "Fira Code", Menlo, Monaco, Consolas, monospace;
  --radius: 10px;
}

/* ── Light Theme ───────────────────────── */
.theme-light {
  --bg:          #f8f8fa;
  --surface:     #ffffff;
  --surface-2:   #f3f3f6;
  --border:      #e2e2e8;
  --text:        #1a1a2e;
  --text-muted:  #6b6b80;
  --accent:      #6c63ff;
}

/* ── Reset ──────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: var(--font);
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
  padding: 48px 24px;
}

a { color: var(--accent); }

/* ── Layout ─────────────────────────────── */
.page { max-width: 900px; margin: 0 auto; }

/* ── Header ─────────────────────────────── */
.header {
  margin-bottom: 48px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--border);
}
.header-badge {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
  background: rgba(108,99,255,0.12);
  border: 1px solid rgba(108,99,255,0.25);
  padding: 4px 10px;
  border-radius: 20px;
  margin-bottom: 16px;
}
.site-name {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -0.5px;
  margin-bottom: 4px;
}
.site-meta {
  font-size: 13px;
  color: var(--text-muted);
}

/* ── Section ────────────────────────────── */
.section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 28px;
  margin-bottom: 24px;
}
.section-title {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 20px;
}
.sub-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  margin: 20px 0 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

/* ── Personality ────────────────────────── */
.personality {
  font-size: 16px;
  font-style: italic;
  color: var(--text);
  border-left: 3px solid var(--accent);
  padding-left: 16px;
  line-height: 1.7;
}

/* ── Color Swatches ─────────────────────── */
.color-group { margin-bottom: 24px; }
.color-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}
.color-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  width: 110px;
}
.color-swatch {
  width: 100%;
  height: 60px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.06);
}
.color-token { font-size: 11px; font-weight: 600; color: var(--text); }
.color-hex   { font-size: 11px; font-family: var(--mono); color: var(--text-muted); }
.color-usage { font-size: 10px; color: var(--text-muted); line-height: 1.4; }

/* ── Typography ─────────────────────────── */
.font-meta { margin-bottom: 16px; }
.font-name { font-size: 18px; font-weight: 600; margin-bottom: 2px; }
.font-role { font-size: 12px; color: var(--text-muted); }
.font-reasoning { font-size: 12px; color: var(--text-muted); font-style: italic; margin-top: 4px; }

.type-row {
  display: grid;
  grid-template-columns: 140px 1fr auto;
  align-items: baseline;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
}
.type-row:last-child { border-bottom: none; }
.type-meta { display: flex; flex-direction: column; gap: 2px; }
.type-token { font-size: 11px; font-weight: 600; color: var(--text-muted); }
.type-usage-label { font-size: 10px; color: var(--text-muted); }
.type-specimen { color: var(--text); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.type-details { font-size: 11px; color: var(--text-muted); font-family: var(--mono); white-space: nowrap; }

/* ── Spacing ────────────────────────────── */
.spacing-base {
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.5px;
  margin-bottom: 20px;
}
.spacing-unit { font-size: 14px; color: var(--text-muted); font-weight: 400; margin-left: 8px; }
.spacing-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 10px;
}
.spacing-token { font-size: 11px; font-family: var(--mono); color: var(--text-muted); width: 80px; flex-shrink: 0; }
.spacing-bar-wrap { flex: 1; }
.spacing-bar {
  height: 20px;
  background: var(--accent);
  border-radius: 3px;
  opacity: 0.7;
  min-width: 2px;
}
.spacing-value { font-size: 11px; font-family: var(--mono); color: var(--text-muted); width: 56px; flex-shrink: 0; text-align: right; }

/* ── Effects ────────────────────────────── */
.effects-grid { display: flex; flex-wrap: wrap; gap: 16px; }
.radius-swatch {
  width: 80px;
  height: 80px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding-bottom: 8px;
  gap: 2px;
}
.shadow-card {
  width: 120px;
  height: 80px;
  background: #f0f0f0;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding-bottom: 8px;
  gap: 2px;
}
.shadow-card .effect-label { color: #666666; }

/* ── Gradients ─────────────────────────── */
.gradient-grid { display: flex; flex-direction: column; gap: 16px; }
.gradient-card { display: flex; flex-direction: column; gap: 6px; }
.gradient-bar {
  width: 100%;
  height: 48px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.06);
}
.gradient-token { font-size: 11px; font-weight: 600; color: var(--text); }
.gradient-value { font-size: 10px; font-family: var(--mono); color: var(--text-muted); word-break: break-all; }
.gradient-usage { font-size: 10px; color: var(--text-muted); }

/* ── Copy-to-clipboard ─────────────────── */
.copyable {
  cursor: pointer;
  position: relative;
  transition: opacity 0.15s ease;
}
.copyable:hover { opacity: 0.7; }
.copy-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--text);
  color: var(--bg);
  font-size: 12px;
  font-weight: 600;
  padding: 6px 14px;
  border-radius: 20px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
  z-index: 999;
}
.copy-toast.show { opacity: 1; }
.effect-label { font-size: 10px; color: var(--text-muted); text-align: center; }

/* ── Decisions ──────────────────────────── */
.decision-list { list-style: none; display: flex; flex-direction: column; gap: 8px; }
.decision-list li {
  padding-left: 16px;
  position: relative;
  font-size: 14px;
  color: var(--text-muted);
  line-height: 1.6;
}
.decision-list li::before {
  content: "—";
  position: absolute;
  left: 0;
  color: var(--accent);
}

/* ── Theme Toggle ──────────────────────── */
.theme-toggle {
  position: fixed;
  top: 20px;
  right: 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-muted);
  border-radius: 20px;
  padding: 6px 12px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  z-index: 100;
}

/* ── Footer ─────────────────────────────── */
.footer {
  margin-top: 48px;
  padding-top: 24px;
  border-top: 1px solid var(--border);
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

/* ── Print ──────────────────────────────── */
@media print {
  :root {
    --bg: #ffffff;
    --surface: #f9f9f9;
    --surface-2: #f3f3f3;
    --border: #e0e0e0;
    --text: #111111;
    --text-muted: #666666;
  }
  body { padding: 0; }
  .section { page-break-inside: avoid; }
  .color-card { page-break-inside: avoid; }
  .type-row { page-break-inside: avoid; }
  .theme-toggle { display: none; }
}
</style>
${renderFontLinks(data)}
</head>
<body class="${isLight ? 'theme-light' : ''}">
<div class="page">

  <!-- Header -->
  <div class="header">
    <div class="header-badge">Design System</div>
    <div class="site-name">${esc(siteName)}</div>
    <div class="site-meta">
      <a href="${esc(siteUrl)}" target="_blank">${esc(siteUrl)}</a> &nbsp;·&nbsp; Generated by Peel &nbsp;·&nbsp; ${esc(today)}
    </div>
  </div>

  ${renderPersonality(data.site)}
  ${renderColors(data.colors)}
  ${renderTypography(data.typography, data.site)}
  ${renderSpacing(data.spacing)}
  ${renderEffects(data.effects)}
  ${renderDecisions(data.designDecisions)}

  <div id="copy-toast" class="copy-toast">Copied!</div>

  <!-- Footer -->
  <div class="footer">Generated by <strong>Peel</strong></div>

</div>
<button id="theme-toggle" class="theme-toggle">${isLight ? 'Dark' : 'Light'}</button>
${renderCopyScript()}
</body>
</html>`;
}

// ── Sections ──────────────────────────────────────────────────────

function renderPersonality(site) {
  if (!site?.designPersonality) return '';
  return `
  <div class="section">
    <div class="section-title">Design Personality</div>
    <p class="personality">${esc(site.designPersonality)}</p>
  </div>`;
}

function renderColors(colors) {
  if (!colors) return '';
  const groups = [
    { key: 'brand',       label: 'Brand' },
    { key: 'backgrounds', label: 'Backgrounds' },
    { key: 'text',        label: 'Text' },
    { key: 'borders',     label: 'Borders' },
    { key: 'semantic',    label: 'Semantic' }
  ];
  const hasAny = groups.some(g => colors[g.key]?.length > 0);
  if (!hasAny) return '';

  let html = '<div class="section"><div class="section-title">Colors</div>';
  for (const { key, label } of groups) {
    const items = colors[key];
    if (!items?.length) continue;
    html += `<div class="color-group"><div class="sub-title">${esc(label)}</div><div class="color-grid">`;
    for (const s of items) {
      html += `
      <div class="color-card">
        <div class="color-swatch" style="background:${cssVal(s.hex)}"></div>
        <span class="color-token">${esc(s.token)}</span>
        <span class="color-hex copyable" data-copy="${esc(s.hex)}">${esc(s.hex)}</span>
        <span class="color-usage">${esc(s.usage)}</span>
      </div>`;
    }
    html += '</div></div>';
  }

  // Gradients
  const grads = colors.gradients;
  if (grads?.length > 0) {
    html += '<div class="color-group"><div class="sub-title">Gradients</div><div class="gradient-grid">';
    for (const g of grads) {
      html += `
      <div class="gradient-card">
        <div class="gradient-bar" style="background:${cssVal(g.value)}"></div>
        <span class="gradient-token">${esc(g.token)}</span>
        <span class="gradient-value copyable" data-copy="${esc(g.value)}">${esc(g.value)}</span>
        <span class="gradient-usage">${esc(g.usage)}</span>
      </div>`;
    }
    html += '</div></div>';
  }

  html += '</div>';
  return html;
}

function renderFontLinks(data) {
  const fontUrls = data._meta?.fontUrls || [];
  if (fontUrls.length === 0) return '';
  const cssDomains = [
    'fonts.googleapis.com',
    'use.typekit.net',
    'cloud.typography.com',
    'fonts.shopify.com',
    'fast.fonts.net',
    'rsms.me/inter'
  ];
  const cssUrls = fontUrls.filter(url => cssDomains.some(domain => url.includes(domain)));
  if (cssUrls.length === 0) return '';
  return cssUrls.map(url => `<link rel="stylesheet" href="${esc(url)}">`).join('\n');
}

function renderTypography(typo, site) {
  if (!typo) return '';
  let html = '<div class="section"><div class="section-title">Typography</div>';

  if (typo.primaryFont?.name) {
    html += `
    <div class="font-meta">
      <div class="font-role">Primary Font</div>
      <div class="font-name">${esc(typo.primaryFont.name)}</div>
      <div class="font-reasoning">${esc(typo.primaryFont.reasoning || '')}</div>
    </div>`;
  }
  if (typo.secondaryFont?.name) {
    html += `
    <div class="font-meta">
      <div class="font-role">Secondary Font</div>
      <div class="font-name">${esc(typo.secondaryFont.name)}</div>
      <div class="font-reasoning">${esc(typo.secondaryFont.reasoning || '')}</div>
    </div>`;
  }

  if (typo.scale?.length > 0) {
    html += '<div class="sub-title">Type Scale</div>';
    const specimenSentences = [
      site?.name ? `${site.name} — where design meets precision` : 'The quick brown fox jumps over the lazy dog',
      'Building the future, one pixel at a time',
      'Typography is the craft of endowing human language with visual form',
      'Good design is as little design as possible',
      'Clarity is the ultimate sophistication',
      'Form follows function — that has been misunderstood',
      'Simplicity is the ultimate form of sophistication',
      'Design is intelligence made visible'
    ];
    for (let i = 0; i < typo.scale.length; i++) {
      const step = typo.scale[i];
      const size   = step.size   || '16px';
      const weight = step.weight || '400';
      const specimenText = specimenSentences[i % specimenSentences.length];
      const fontFamily = typo.primaryFont?.name ? `font-family:'${cssVal(typo.primaryFont.name)}',var(--font);` : '';
      html += `
      <div class="type-row">
        <div class="type-meta">
          <span class="type-token">${esc(step.token)}</span>
          <span class="type-usage-label">${esc(step.usage)}</span>
        </div>
        <span class="type-specimen" style="${fontFamily}font-size:${cssVal(size)};font-weight:${cssVal(weight)};line-height:${cssVal(sanitizeLineHeight(step.lineHeight))}">${esc(specimenText)}</span>
        <span class="type-details copyable" data-copy="${esc(size)} / ${esc(weight)}">${esc(size)} / ${esc(weight)}</span>
      </div>`;
    }
  }

  html += '</div>';
  return html;
}

function renderSpacing(spacing) {
  if (!spacing) return '';
  let html = `<div class="section"><div class="section-title">Spacing</div>
  <div class="spacing-base">${esc(spacing.baseUnit)}<span class="spacing-unit">px base unit</span></div>`;

  if (spacing.scale?.length > 0) {
    const maxPx = Math.max(...spacing.scale.map(s => parseFloat(s.value) || 0), 1);
    for (const step of spacing.scale) {
      const px = parseFloat(step.value) || 0;
      const widthPct = Math.min(Math.round((px / maxPx) * 100), 100);
      html += `
      <div class="spacing-row">
        <span class="spacing-token">${esc(step.token)}</span>
        <div class="spacing-bar-wrap"><div class="spacing-bar" style="width:${widthPct}%"></div></div>
        <span class="spacing-value">${esc(step.value)}</span>
      </div>`;
    }
  }

  html += '</div>';
  return html;
}

function renderEffects(effects) {
  if (!effects) return '';
  const hasRadii   = effects.borderRadius?.length > 0;
  const hasShadows = effects.shadows?.length > 0;
  if (!hasRadii && !hasShadows) return '';

  let html = '<div class="section"><div class="section-title">Effects</div>';

  if (hasRadii) {
    html += '<div class="sub-title">Border Radius</div><div class="effects-grid">';
    for (const item of effects.borderRadius) {
      html += `
      <div>
        <div class="radius-swatch" style="${getRadiusSwatchStyle(item.value)}">
          <span class="effect-label">${esc(item.token)}</span>
          <span class="effect-label">${esc(item.value)}</span>
        </div>
      </div>`;
    }
    html += '</div>';
  }

  if (hasShadows) {
    html += '<div class="sub-title">Shadows</div><div class="effects-grid">';
    for (const item of effects.shadows) {
      html += `
      <div>
        <div class="shadow-card" style="box-shadow:${cssVal(item.value)}">
          <span class="effect-label">${esc(item.token)}</span>
        </div>
      </div>`;
    }
    html += '</div>';
  }

  html += '</div>';
  return html;
}

function renderDecisions(decisions) {
  if (!decisions?.length) return '';
  let html = '<div class="section"><div class="section-title">Design Decisions</div><ul class="decision-list">';
  for (const d of decisions) {
    html += `<li>${esc(d)}</li>`;
  }
  html += '</ul></div>';
  return html;
}

// ── Interactive Scripts ───────────────────────────────────────────
function renderCopyScript() {
  return `
<script>
// Copy-to-clipboard
document.addEventListener('click', function(e) {
  var el = e.target.closest('.copyable');
  if (!el) return;
  var text = el.getAttribute('data-copy') || el.textContent;
  navigator.clipboard.writeText(text).then(function() {
    var toast = document.getElementById('copy-toast');
    toast.classList.add('show');
    setTimeout(function() { toast.classList.remove('show'); }, 1200);
  });
});

// Theme toggle
document.getElementById('theme-toggle').addEventListener('click', function() {
  var body = document.body;
  var isLight = body.classList.toggle('theme-light');
  this.textContent = isLight ? 'Dark' : 'Light';
});
</script>`;
}

// ── Helpers ───────────────────────────────────────────────────────

function getRadiusSwatchStyle(value) {
  const v = value.toLowerCase().trim();
  if (v === '50%' || parseFloat(v) >= 999) {
    // Circle: use round shape
    return 'width:60px;height:60px;border-radius:' + cssVal(value);
  } else {
    // Pill: use wide rectangle to show partial radius meaningfully
    return 'width:100px;height:50px;border-radius:' + cssVal(value);
  }
}

function sanitizeLineHeight(lh) {
  if (!lh) return '1.4';
  const num = parseFloat(lh);
  if (isNaN(num)) return lh; // pass through string values like 'normal'
  return num < 1.2 ? '1.4' : lh;
}

/**
 * Escapes HTML special characters to prevent XSS in the exported document.
 * Use for all text content and attribute values that are NOT CSS properties.
 * @param {string|number|undefined} val
 */
function esc(val) {
  if (val === undefined || val === null) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitizes a value for use inside a CSS style attribute.
 * Strips characters that could break out of a CSS value context:
 * semicolons, curly braces, backslashes, and angle brackets.
 * Use ONLY for inline style attribute values (font-size, box-shadow, etc.).
 * @param {string|number|undefined} val
 */
function cssVal(val) {
  if (val === undefined || val === null) return '';
  return String(val).replace(/[;{}\\<>]/g, '');
}
