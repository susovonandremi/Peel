/**
 * Peel — sidepanel/panel.js
 * Manages panel state, messaging, log rendering, and data visualization.
 */

// ── State ─────────────────────────────────────────────────────────
let summary = null;
let interpretedData = null;

const STATES = ['state-empty', 'state-fetching', 'state-raw', 'state-peeling', 'state-interpreted', 'state-error'];
const panelRoot = document.getElementById('panel-root');

function setState(newState) {
  panelRoot.classList.remove(...STATES);
  panelRoot.classList.add(newState);
}

// ── DOM Refs ──────────────────────────────────────────────────────
const btnFetch  = document.getElementById('btn-fetch');
const btnPeel   = document.getElementById('btn-peel');
const btnRetry  = document.getElementById('btn-retry');
const log       = document.getElementById('log');
const logScroll = document.getElementById('log-scroll');

// ── Copy Toast ────────────────────────────────────────────────────
let copyToastEl = null;
let copyToastTimer = null;

function showCopyToast() {
  if (!copyToastEl) {
    copyToastEl = document.createElement('div');
    copyToastEl.className = 'copy-toast';
    copyToastEl.textContent = 'Copied!';
    document.body.appendChild(copyToastEl);
  }
  copyToastEl.classList.add('show');
  clearTimeout(copyToastTimer);
  copyToastTimer = setTimeout(() => copyToastEl.classList.remove('show'), 1200);
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => showCopyToast()).catch(() => {});
}

// ── Init ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Show current tab URL
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const siteEl = document.getElementById('current-site');
    const logSite = document.getElementById('log-site');
    if (tab && tab.url) {
      const hostname = new URL(tab.url).hostname;
      if (siteEl) siteEl.textContent = hostname;
      if (logSite) logSite.textContent = hostname;
    }
  } catch (_) {
    // No active tab or extension page — leave blank
  }

  // Check for API key — add class so CSS rule activates the warning
  try {
    const { apiKey } = await chrome.storage.sync.get('apiKey');
    if (!apiKey) {
      panelRoot.classList.add('has-no-key');
    }
  } catch (_) {}

  // ── Export Buttons Wiring ─────────────────────────────────────────
  const mdBtn = document.getElementById('btn-export-md');
  const htmlBtn = document.getElementById('btn-export-html');

  if (mdBtn) {
    mdBtn.addEventListener('click', async () => {
      if (!interpretedData) return;
      mdBtn.disabled = true;
      mdBtn.textContent = 'Generating…';
      try {
        const { generateMarkdown } = await import('../exporter/markdown.js');
        const content = generateMarkdown(interpretedData);
        downloadFile(content, 'design-system.md', 'text/markdown;charset=utf-8');
      } finally {
        mdBtn.disabled = false;
        mdBtn.textContent = 'Download .md';
      }
    });
  }

  if (htmlBtn) {
    htmlBtn.addEventListener('click', async () => {
      if (!interpretedData) return;
      htmlBtn.disabled = true;
      htmlBtn.textContent = 'Generating…';
      try {
        const { generateHTML } = await import('../exporter/html.js');
        const content = generateHTML(interpretedData);
        downloadFile(content, 'design-system.html', 'text/html;charset=utf-8');
      } finally {
        htmlBtn.disabled = false;
        htmlBtn.textContent = 'Download .html';
      }
    });
  }

  // Restore previous analysis if available
  try {
    const stored = await chrome.storage.local.get(['peel_interpretedData']);
    if (stored.peel_interpretedData) {
      interpretedData = stored.peel_interpretedData;
      setState('state-interpreted');
      renderInterpretedData(interpretedData);
      return;
    }
  } catch (_) {}

  setState('state-empty');
});

// ── Button: New Analysis ──────────────────────────────────────────
const btnNew = document.getElementById('btn-new-analysis');
if (btnNew) {
  btnNew.addEventListener('click', async () => {
    await chrome.storage.local.remove(['peel_rawData', 'peel_interpretedData']);
    interpretedData = null;
    summary = null;
    clearLog();
    btnFetch.disabled = false;
    btnPeel.disabled = false;
    setState('state-empty');
  });
}

// ── Log Helper ────────────────────────────────────────────────────
function appendLog(step) {
  const li = document.createElement('li');
  li.className = 'log-line';
  li.textContent = step; // ✦ prefix is added by CSS ::before pseudo-element
  log.appendChild(li);
  // Auto-scroll to bottom
  if (logScroll) {
    logScroll.scrollTop = logScroll.scrollHeight;
  }
}

function clearLog() {
  log.innerHTML = '';
}

// ── Button: Fetch Design Tokens ───────────────────────────────────
btnFetch.addEventListener('click', async () => {
  clearLog();
  setState('state-fetching');
  btnFetch.disabled = true;
  chrome.runtime.sendMessage({ type: 'START_EXTRACTION' });
});

// ── Button: Peel with AI ──────────────────────────────────────────
btnPeel.addEventListener('click', async () => {
  setState('state-peeling');
  btnPeel.disabled = true;
  chrome.runtime.sendMessage({ type: 'START_INTERPRETATION' });
});

// ── Button: Retry ─────────────────────────────────────────────────
btnRetry.addEventListener('click', () => {
  clearLog();
  setState('state-empty');
  btnFetch.disabled = false;
  btnPeel.disabled = false;
  document.getElementById('error-message').textContent = '';
});

// ── Incoming Messages from background.js ──────────────────────────
chrome.runtime.onMessage.addListener((message) => {
  switch (message.type) {

    case 'EXTRACTION_PROGRESS':
      appendLog(message.step);
      break;

    case 'FETCH_COMPLETE':
      summary = message.summary;
      appendLog('Done. Ready to Peel.');
      setState('state-raw');
      btnPeel.disabled = false;
      break;

    case 'PEEL_PROGRESS':
      appendLog(message.step);
      break;

    case 'PEEL_COMPLETE':
      interpretedData = message.payload;
      appendLog('Design system ready ✦');
      setState('state-interpreted');
      renderInterpretedData(interpretedData);
      break;

    case 'PEEL_ERROR':
    case 'EXTRACTION_ERROR':
      setState('state-error');
      renderError(message.message || 'Something went wrong. Please try again.');
      btnFetch.disabled = false;
      btnPeel.disabled = false;
      break;
  }
  return true;
});

// ── Error Rendering ───────────────────────────────────────────────
function renderError(msg) {
  const el = document.getElementById('error-message');
  if (el) el.textContent = msg;
}

// ── Tab Switching ─────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    const panel = document.getElementById('tab-' + target);
    if (panel) panel.classList.add('active');
  });
});

// ── Helper: Create Copyable Element ───────────────────────────────
function makeCopyable(tag, className, text, copyValue) {
  const el = document.createElement(tag);
  el.className = className + ' copyable';
  el.textContent = text;
  el.title = 'Click to copy';
  el.addEventListener('click', () => copyToClipboard(copyValue || text));
  return el;
}

// ── Render Interpreted Data ───────────────────────────────────────
function renderInterpretedData(data) {
  renderColors(data.colors);
  renderTypography(data.typography);
  renderSpacing(data.spacing);
  renderEffects(data.effects);
  renderComponents(data.components);

  // Display personality in bar
  const personalityEl = document.getElementById('personality-text');
  if (personalityEl && data.site) {
    personalityEl.textContent = data.site.designPersonality || '—';
  }
}

// ── Colors Tab ────────────────────────────────────────────────────
function renderColors(colors) {
  const container = document.getElementById('tab-colors');
  if (!container) return;
  container.innerHTML = '';

  if (!colors) return;

  const groups = [
    { label: 'Brand', key: 'brand' },
    { label: 'Backgrounds', key: 'backgrounds' },
    { label: 'Text', key: 'text' },
    { label: 'Borders', key: 'borders' },
    { label: 'Semantic', key: 'semantic' }
  ];

  for (const { label, key } of groups) {
    const items = colors[key];
    if (!items || items.length === 0) continue;

    const section = document.createElement('div');
    section.className = 'tab-section';

    const heading = document.createElement('h3');
    heading.className = 'tab-section-title';
    heading.textContent = label;
    section.appendChild(heading);

    const grid = document.createElement('div');
    grid.className = 'color-grid';

    for (const swatch of items) {
      const card = document.createElement('div');
      card.className = 'color-card';

      const dot = document.createElement('div');
      dot.className = 'color-swatch';
      dot.style.background = swatch.hex;

      const info = document.createElement('div');
      info.className = 'color-info';

      const token = document.createElement('span');
      token.className = 'color-token';
      token.textContent = swatch.token;

      const hex = makeCopyable('span', 'color-hex', swatch.hex);

      const usage = document.createElement('span');
      usage.className = 'color-usage';
      usage.textContent = swatch.usage;

      info.append(token, hex, usage);
      card.append(dot, info);
      grid.appendChild(card);
    }

    section.appendChild(grid);
    container.appendChild(section);
  }

  // ── Gradient Swatches ──────────────────────────────────────────
  const grads = colors.gradients;
  if (grads && grads.length > 0) {
    const section = document.createElement('div');
    section.className = 'tab-section';

    const heading = document.createElement('h3');
    heading.className = 'tab-section-title';
    heading.textContent = 'Gradients';
    section.appendChild(heading);

    const grid = document.createElement('div');
    grid.className = 'gradient-grid';

    for (const grad of grads) {
      const card = document.createElement('div');
      card.className = 'gradient-card';

      const bar = document.createElement('div');
      bar.className = 'gradient-bar';
      bar.style.background = grad.value;

      const token = document.createElement('span');
      token.className = 'gradient-token';
      token.textContent = grad.token;

      const value = makeCopyable('span', 'gradient-value', grad.value);

      const usage = document.createElement('span');
      usage.className = 'gradient-usage';
      usage.textContent = grad.usage || '';

      card.append(bar, token, value, usage);
      grid.appendChild(card);
    }

    section.appendChild(grid);
    container.appendChild(section);
  }
}

// ── Typography Tab ────────────────────────────────────────────────
function renderTypography(typography) {
  const container = document.getElementById('tab-typography');
  if (!container) return;
  container.innerHTML = '';

  if (!typography) return;

  // Fonts
  const fonts = document.createElement('div');
  fonts.className = 'tab-section';

  const primaryName = typography.primaryFont?.name || '—';
  const secondaryName = typography.secondaryFont?.name || '';

  const fontsTitle = document.createElement('h3');
  fontsTitle.className = 'tab-section-title';
  fontsTitle.textContent = 'Fonts';
  fonts.appendChild(fontsTitle);

  function makeFontRow(label, name) {
    const row = document.createElement('div');
    row.className = 'font-row';
    const labelEl = document.createElement('span');
    labelEl.className = 'font-label';
    labelEl.textContent = label;
    const valueEl = document.createElement('span');
    valueEl.className = 'font-value copyable';
    valueEl.title = 'Click to copy';
    valueEl.textContent = name;
    valueEl.addEventListener('click', () => copyToClipboard(name));
    row.append(labelEl, valueEl);
    return row;
  }

  fonts.appendChild(makeFontRow('Primary', primaryName));
  if (secondaryName) {
    fonts.appendChild(makeFontRow('Secondary', secondaryName));
  }

  container.appendChild(fonts);

  // Scale
  const scaleSection = document.createElement('div');
  scaleSection.className = 'tab-section';
  const scaleTitle = document.createElement('h3');
  scaleTitle.className = 'tab-section-title';
  scaleTitle.textContent = 'Type Scale';
  scaleSection.appendChild(scaleTitle);

  const specimenSentences = [
    'The quick brown fox jumps over the lazy dog',
    'Building the future, one pixel at a time',
    'Typography is the craft of endowing language with visual form',
    'Good design is as little design as possible',
    'Clarity is the ultimate sophistication',
    'Form follows function',
    'Simplicity is the ultimate sophistication',
    'Design is intelligence made visible'
  ];

  const scaleItems = typography.scale || [];
  for (let i = 0; i < scaleItems.length; i++) {
    const step = scaleItems[i];
    const row = document.createElement('div');
    row.className = 'type-row';

    const tokenEl = document.createElement('span');
    tokenEl.className = 'type-token';
    tokenEl.textContent = step.token;

    const specimenEl = document.createElement('span');
    specimenEl.className = 'type-specimen';
    specimenEl.textContent = specimenSentences[i % specimenSentences.length];
    specimenEl.style.fontSize = step.size || '16px';
    specimenEl.style.fontWeight = step.weight || '400';
    if (step.lineHeight) {
      const lhNum = parseFloat(step.lineHeight);
      specimenEl.style.lineHeight = (!isNaN(lhNum) && lhNum < 1.2) ? '1.4' : step.lineHeight;
    }

    const detailsEl = makeCopyable('span', 'type-details', `${step.size} / ${step.weight} / lh ${step.lineHeight}`);

    const usageEl = document.createElement('span');
    usageEl.className = 'type-usage';
    usageEl.textContent = step.usage;

    row.append(tokenEl, specimenEl, detailsEl, usageEl);
    scaleSection.appendChild(row);
  }
  container.appendChild(scaleSection);
}

// ── Spacing Tab ───────────────────────────────────────────────────
function renderSpacing(spacing) {
  const container = document.getElementById('tab-spacing');
  if (!container) return;
  container.innerHTML = '';

  if (!spacing) return;

  const section = document.createElement('div');
  section.className = 'tab-section';
  section.innerHTML = `
    <h3 class="tab-section-title">Base Unit: ${spacing.unitLabel}</h3>
  `;

  for (const step of (spacing.scale || [])) {
    const row = document.createElement('div');
    row.className = 'token-row';

    const nameEl = makeCopyable('span', 'token-name', step.token);
    const valueEl = makeCopyable('span', 'token-value', step.value);

    const usageEl = document.createElement('span');
    usageEl.className = 'token-usage';
    usageEl.textContent = step.usage;

    row.append(nameEl, valueEl, usageEl);
    section.appendChild(row);
  }
  container.appendChild(section);
}

// ── Effects Tab ───────────────────────────────────────────────────
function renderEffects(effects) {
  const container = document.getElementById('tab-effects');
  if (!container) return;
  container.innerHTML = '';

  if (!effects) return;

  // Border Radius
  const radiiSection = document.createElement('div');
  radiiSection.className = 'tab-section';
  radiiSection.innerHTML = '<h3 class="tab-section-title">Border Radius</h3>';
  for (const item of (effects.borderRadius || [])) {
    const row = document.createElement('div');
    row.className = 'token-row';

    const nameEl = document.createElement('span');
    nameEl.className = 'token-name';
    nameEl.textContent = item.token;

    const valueEl = makeCopyable('span', 'token-value', item.value);

    const usageEl = document.createElement('span');
    usageEl.className = 'token-usage';
    usageEl.textContent = item.usage;

    row.append(nameEl, valueEl, usageEl);
    radiiSection.appendChild(row);
  }
  container.appendChild(radiiSection);

  // Shadows — use white background preview
  const shadowSection = document.createElement('div');
  shadowSection.className = 'tab-section';
  shadowSection.innerHTML = '<h3 class="tab-section-title">Shadows</h3>';
  for (const item of (effects.shadows || [])) {
    const wrapper = document.createElement('div');
    wrapper.style.marginBottom = '12px';

    // White preview card to show shadow visibility
    const preview = document.createElement('div');
    preview.className = 'shadow-preview';
    preview.style.boxShadow = item.value;

    const row = document.createElement('div');
    row.className = 'token-row token-row--wrap';
    row.style.borderBottom = 'none';

    const nameEl = document.createElement('span');
    nameEl.className = 'token-name';
    nameEl.textContent = item.token;

    const codeEl = makeCopyable('code', 'token-code', item.value);

    const usageEl = document.createElement('span');
    usageEl.className = 'token-usage';
    usageEl.textContent = item.usage;

    row.append(nameEl, codeEl, usageEl);
    wrapper.append(preview, row);
    shadowSection.appendChild(wrapper);
  }
  container.appendChild(shadowSection);
}

// ── Components Tab ────────────────────────────────────────────────
function renderComponents(components) {
  const container = document.getElementById('tab-components');
  if (!container) return;
  container.innerHTML = '';

  if (!components) return;

  if (components.detected && components.detected.length > 0) {
    const det = document.createElement('div');
    det.className = 'tab-section';
    det.innerHTML = '<h3 class="tab-section-title">Detected Components</h3>';
    const pills = document.createElement('div');
    pills.className = 'pill-group';
    for (const name of components.detected) {
      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.textContent = name;
      pills.appendChild(pill);
    }
    det.appendChild(pills);
    container.appendChild(det);
  }

  if (components.patterns && components.patterns.length > 0) {
    const pat = document.createElement('div');
    pat.className = 'tab-section';
    pat.innerHTML = '<h3 class="tab-section-title">Patterns</h3>';
    const list = document.createElement('ul');
    list.className = 'pattern-list';
    for (const p of components.patterns) {
      const li = document.createElement('li');
      li.textContent = p;
      list.appendChild(li);
    }
    pat.appendChild(list);
    container.appendChild(pat);
  }
}

// ── Download Helper ───────────────────────────────────────────────
function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
