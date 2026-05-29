# AGENT.md — Peel Chrome Extension v1.1.0

> **READ THIS ENTIRE FILE BEFORE WRITING A SINGLE LINE OF CODE.**
> Every architectural decision documented here has a reason. Do not improvise.
> Where v1.0.0 differed, this file supersedes it entirely.

---

## What Is Peel?

Peel is a Chrome Extension (Manifest V3) that reverse-engineers the design system of any website.
The user clicks two buttons. That is all they do.

- **Fetch** — Injects a content script, walks the live DOM, and extracts raw design tokens: colors, typography, spacing, shadows, border radii, component patterns. Shows the user what was found with a transparent live log.
- **Peel** — Sends the extracted data through an internal AI pipeline. The user sees every step as it happens. The output is a clean, human-readable design system document, exported as `.md` and styled `.html`.

**The user never writes a prompt. The user never configures extraction. The user clicks two buttons.**

All AI prompting is internal, hardcoded, and invisible to the user.
The only user configuration is: which AI provider, and their API key. Done in Settings, once.

**Target user:** Designers studying real-world design systems. Not developers copying CSS.

**Core differentiator:** Every other tool dumps raw tokens. Peel interprets them into a
designer-readable document with semantic naming and design rationale — structured to be fed
directly into AI tools like Claude, Gemini, or GPT.

---

## Locked Decisions

| Decision | Choice | Reason |
|---|---|---|
| Manifest Version | V3 | Required. V2 is deprecated by Chrome. |
| Background Script | Service Worker | MV3 standard. No persistent background page. |
| UI Surface | Side Panel | Popup closes on click. Side panel stays open during extraction. |
| Frontend Framework | Vanilla JS + CSS | No build step. No bundler. No node_modules. |
| AI Providers | Claude, OpenAI, Gemini, Groq | User brings their own key. No backend server. |
| Output Formats | `.md` + styled `.html` | Both. User chooses at export. |
| DOM Reading | `window.getComputedStyle()` only | Works on SPAs, Tailwind, CSS Modules, Shadow DOM. |
| Shadow DOM | Handled with visited WeakSet | Prevents stack overflow on circular roots. |
| API calls | `background.js` service worker only | Never call external APIs from content scripts or panel. |
| Persistent state | `chrome.storage.local` only | Service workers terminate. Never use in-memory variables. |
| API key storage | `chrome.storage.sync` | Synced across devices. Never hardcode. Never log. |
| Service worker keepalive | `chrome.alarms` during AI calls | Prevents 30-second termination on slow API responses. |
| Large data transfer | Via `chrome.storage.local`, not message bus | Avoids serialization bottleneck on heavy sites. |
| Color clustering | Delta-E in CIE Lab color space | Perceptually accurate. HSL distance is not. |
| Spacing detection | Frequency histogram + candidate divisors | GCD breaks on Tailwind. Histogram finds real base unit. |
| rawData sent to AI | Summarized subset, not full dump | Full dump exceeds token limits on complex sites. |

---

## File Structure — Exact. Do Not Add, Remove, or Rename.

```
peel-extension/
│
├── manifest.json
├── background.js                  # Service worker. AI API calls + keepalive only.
│
├── content/
│   ├── extractor.js               # Injected into page. Reads DOM. Sends rawData. Nothing else.
│   └── helpers/
│       ├── colors.js              # Color extraction + CIE Lab clustering
│       ├── typography.js          # Font extraction + framework-aware scale detection
│       ├── spacing.js             # Spacing extraction + histogram base unit detection
│       ├── shadows.js             # Box shadows + border radius extraction
│       └── components.js         # Component pattern detection
│
├── sidepanel/
│   ├── panel.html                 # Side panel markup
│   ├── panel.js                   # Panel state machine + message handling
│   └── panel.css                  # Panel styles
│
├── interpreter/
│   └── prompt.js                  # Builds internal AI prompt. Summarizes rawData. Provider-agnostic.
│
├── exporter/
│   ├── markdown.js                # Generates .md from interpretedData
│   └── html.js                    # Generates self-contained styled .html
│
├── settings/
│   ├── settings.html
│   ├── settings.js
│   └── settings.css
│
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## manifest.json

```json
{
  "manifest_version": 3,
  "name": "Peel",
  "version": "1.1.0",
  "description": "Reverse-engineer any website's design system. Two clicks.",
  "permissions": [
    "activeTab",
    "storage",
    "scripting",
    "sidePanel",
    "alarms"
  ],
  "host_permissions": [
    "<all_urls>",
    "https://api.anthropic.com/*",
    "https://api.openai.com/*",
    "https://generativelanguage.googleapis.com/*",
    "https://api.groq.com/*"
  ],
  "background": {
    "service_worker": "background.js",
    "type": "module"
  },
  "action": {
    "default_title": "Open Peel"
  },
  "side_panel": {
    "default_path": "sidepanel/panel.html"
  },
  "options_page": "settings/settings.html",
  "icons": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

**Notes:**
- `alarms` permission is required for service worker keepalive.
- No `content_scripts` block. Content script is injected on-demand only.
- No `default_popup`. Extension opens side panel exclusively.
- Groq uses `api.groq.com` — must be in `host_permissions`.

---

## UX States — The Two-Button Flow

The panel has exactly five states. Render them in this order only.

### State 1: Empty
No analysis has been run. The user landed here from clicking the extension icon.

```
[ Peel logo / wordmark ]
[ Site name or URL of active tab ]
[ "Fetch Design Tokens" button  — primary ]
[ "Settings" link — subtle ]
```

### State 2: Fetching (after Fetch click)
Show a transparent live log while the content script runs. Each line appears as that step completes.
This is not a spinner. It is a real-time text log. Users trust what they can read.

```
[ Log line ] ✦ Scanning DOM elements...
[ Log line ] ✦ Found 2,341 elements
[ Log line ] ✦ Extracting color values...
[ Log line ] ✦ 47 unique colors → clustering to 12
[ Log line ] ✦ Reading CSS custom properties...
[ Log line ] ✦ Detecting spacing system...
[ Log line ] ✦ Base unit: 8px (confidence: high)
[ Log line ] ✦ Identifying typography...
[ Log line ] ✦ Done. Ready to Peel.
[ "Peel with AI" button — appears after Done ]
[ "Settings" link — if no API key is set, this becomes a warning ]
```

### State 3: Peeling (after Peel click)
AI is running. Show progress as messages arrive from background.js.

```
[ Log continues ]
✦ Summarizing tokens for AI...
✦ Sending to [Provider name]...
✦ Interpreting color roles...
✦ Building typography scale...
✦ Analyzing design personality...
✦ Design system ready.
```

### State 4: Interpreted
Full design system view in tabs.

```
[ Tabs: Colors | Typography | Spacing | Effects | Components | Export ]
[ Design Personality — 1-2 sentences at the top, always visible ]
```

### State 5: Error
Something failed. Show exactly what failed and what to do.

```
[ Error icon ]
[ Plain English error: what went wrong ]
[ What the user should do: e.g., "Check your API key in Settings" ]
[ Retry button ]
[ Report issue link (mailto or GitHub) ]
```

**Rule:** Never show a raw JavaScript error or stack trace to the user.
Every error has a human translation. See Error Handling section.

---

## Data Flow — Follow This Exactly

```
User clicks extension icon
        ↓
background.js opens side panel (chrome.sidePanel.open)
        ↓
─────────────────────── FETCH PHASE ─────────────────────────
User clicks "Fetch Design Tokens" in panel
        ↓
panel.js → background.js   { type: "START_EXTRACTION" }
        ↓
background.js injects extractor.js into active tab
        ↓
extractor.js runs helpers (colors, typography, spacing, shadows, components)
extractor.js sends progress events → background.js { type: "EXTRACTION_PROGRESS", step: "..." }
        ↓
background.js → panel.js   { type: "EXTRACTION_PROGRESS", step: "..." }
(panel appends each step to the live log)
        ↓
extractor.js builds rawData object
extractor.js → background.js  { type: "EXTRACTION_DONE", payload: rawData }
        ↓
background.js stores rawData in chrome.storage.local (key: "peel_rawData")
background.js → panel.js  { type: "FETCH_COMPLETE", summary: { colors, fonts, spacingBase } }
        ↓
Panel shows "Peel with AI" button
        ↓
─────────────────────── PEEL PHASE ──────────────────────────
User clicks "Peel with AI"
        ↓
panel.js → background.js   { type: "START_INTERPRETATION" }
        ↓
background.js reads rawData from chrome.storage.local
background.js starts alarm: chrome.alarms.create("keepalive", { periodInMinutes: 0.4 })
background.js reads apiKey + provider from chrome.storage.sync
background.js calls prompt.js → buildPrompt(rawData) [summarizes + constructs prompt]
        ↓
background.js → panel.js   { type: "PEEL_PROGRESS", step: "Sending to [provider]..." }
        ↓
background.js calls AI API (fetch)
        ↓
background.js receives response
background.js clears alarm: chrome.alarms.clear("keepalive")
background.js parses + validates JSON from AI response
background.js stores interpretedData in chrome.storage.local (key: "peel_interpretedData")
background.js → panel.js   { type: "PEEL_COMPLETE", payload: interpretedData }
        ↓
Panel renders full design system view in tabs
        ↓
─────────────────────── EXPORT PHASE ────────────────────────
User clicks Export (.md or .html)
panel.js reads interpretedData from message payload (held in panel memory)
panel.js calls markdown.js or html.js
File downloads via chrome.downloads or blob URL
```

---

## Service Worker Keepalive — background.js

MV3 service workers terminate after ~30 seconds of inactivity. AI API calls (especially Claude Opus)
can take 15–45 seconds. Use `chrome.alarms` to keep the worker alive during the Peel phase only.

```js
// Start keepalive before API call
chrome.alarms.create("peel_keepalive", { periodInMinutes: 0.4 });

// Listen for alarm — just receiving it keeps the worker alive
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "peel_keepalive") {
    // No-op. Alarm receipt alone prevents termination.
  }
});

// Clear keepalive immediately after response or error
chrome.alarms.clear("peel_keepalive");
```

**Do not keep the alarm running during Fetch.** Fetch is fast (< 5 seconds). Only run during AI call.

---

## Extraction — content/extractor.js

The extractor runs inside the page context. It orchestrates the helpers.

```js
// Shadow DOM traversal — always use a visited WeakSet
function collectElements(root, visited = new WeakSet()) {
  const elements = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let node = walker.nextNode();
  while (node && elements.length < 3000) {
    elements.push(node);
    if (node.shadowRoot && !visited.has(node.shadowRoot)) {
      visited.add(node.shadowRoot);
      elements.push(...collectElements(node.shadowRoot, visited));
    }
    node = walker.nextNode();
  }
  return elements;
}
```

The extractor sends progress events as it completes each helper:

```js
function sendProgress(step) {
  chrome.runtime.sendMessage({ type: "EXTRACTION_PROGRESS", step });
}
```

**Never** read `.style` attributes directly. Always use `window.getComputedStyle(element)`.
**Never** parse CSS text manually. Read typed values from computed style properties.

---

## Color Algorithm — content/helpers/colors.js

Do NOT use HSL distance. Use Delta-E in CIE Lab color space.

```
Step 1: Collect all color values from computed styles (color, background-color, border-color, outline-color)
Step 2: Skip transparent, rgba(*,*,*,0), and "inherit" / "initial" values
Step 3: Convert all to RGB normalized [0–1], then to CIE Lab via XYZ intermediate
Step 4: Deduplicate exact HEX matches first, count frequency
Step 5: Cluster: for each unassigned color, find existing cluster where Delta-E < 12.
        If found → merge (keep most frequent). If not → new cluster.
Step 6: Remove clusters with total frequency < 3 (noise / one-off colors)
Step 7: Cap at 20 output colors sorted by frequency descending
Step 8: Tag each by usage context:
        — Seen most on background-color of large elements → "background"
        — Seen most on color property of text elements → "text"
        — Seen most on border-color → "border"
        — Highest saturation non-neutral → "brand"
        — Red/green/amber hue + low frequency → "semantic"

Output: Array of { hex, lab, frequency, contexts: string[], cssVarNames: string[] }
```

CIE Lab conversion (implement inline — no external libraries):

```js
function rgbToLab(r, g, b) {
  // Linearize sRGB
  [r, g, b] = [r, g, b].map(v => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  // RGB to XYZ (D65 illuminant)
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 1.00000;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  // XYZ to Lab
  const f = v => v > 0.008856 ? Math.cbrt(v) : (7.787 * v) + (16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function deltaE(lab1, lab2) {
  return Math.sqrt(
    Math.pow(lab1[0] - lab2[0], 2) +
    Math.pow(lab1[1] - lab2[1], 2) +
    Math.pow(lab1[2] - lab2[2], 2)
  );
}
```

---

## Spacing Algorithm — content/helpers/spacing.js

Do NOT use GCD. GCD breaks on Tailwind (returns 2px instead of 4px because Tailwind has `gap-0.5 = 2px`).
Use a frequency histogram with candidate divisor scoring.

```
Step 1: Collect all padding, margin, gap, row-gap, column-gap values in px
Step 2: Round to nearest integer. Remove 0 and values above 200px.
Step 3: Build a frequency map: { 4: 23, 8: 41, 12: 18, 16: 67, 24: 29, 32: 15, ... }
Step 4: Test candidate base units: [2, 4, 8, 10, 16]
        For each candidate C:
          score = count of values in frequency map that are exact multiples of C
          weighted_score = score * frequency_of_those_values
Step 5: Select candidate with highest weighted_score as baseUnit
Step 6: Generate scale = [1×, 2×, 3×, 4×, 6×, 8×, 10×, 12×, 16×] of baseUnit
Step 7: For each raw value, find closest scale step
        confidence = "exact" if divisible, "nearest" otherwise

Output: { baseUnit: 8, confidence: "high"|"medium"|"low", scale: [{multiplier, px, remAt16}], rawValues: [] }
```

"Confidence" is high when > 70% of values are exact multiples, medium when > 40%, low otherwise.
A low-confidence result means the site has no real spacing system — note this in the output.

---

## Typography — content/helpers/typography.js

```
Step 1: Collect fontFamily, fontSize, fontWeight, lineHeight, letterSpacing
        from all text-bearing elements (p, h1-h6, span, a, li, label, button, input)
Step 2: Parse fontFamily → extract first non-generic family name
        ("Inter, -apple-system, sans-serif" → "Inter")
Step 3: Build frequency maps for each property
Step 4: Detect framework:
        — Tailwind: element has class matching /\b(text-|font-)(sm|base|lg|xl|2xl)\b/
        — CSS Modules: class names matching /[a-z]+_[a-z0-9]{4,6}/i
        — CSS Variables: :root has --font-* or --text-* properties
        — Vanilla: none of above
Step 5: Collect all CSS custom properties from :root and every shadow root
        Filter for color values (--color-*, --bg-*, #, rgb) and font values (--font-*, --text-*)
Step 6: Sort sizes by frequency → top 8 become the scale
Step 7: Map sizes to semantic labels based on relative order:
        smallest → "caption", mid-range → "body/label/subhead", largest → "display"

Output: { primaryFont, secondaryFont, weights[], scale[], cssVariables[], framework }
```

---

## Raw Data Object — The Contract Between Extractor and Interpreter

```js
const rawData = {
  url: window.location.href,
  title: document.title,
  meta: {
    extractedAt: Date.now(),
    elementCount: 0,
    framework: "tailwind" | "css-modules" | "css-variables" | "vanilla",
    hasCSSVariables: false,
    spacingConfidence: "high" | "medium" | "low"
  },
  colors: {
    clusters: [],       // [{ hex, frequency, contexts: [], cssVarNames: [] }] max 20
    cssVariables: []    // [{ name, hex }] all color CSS custom properties from :root
  },
  typography: {
    primaryFont: "",
    secondaryFont: "",
    sizes: [],          // [{ px, rem, frequency }] top 8
    weights: [],        // unique weights sorted
    lineHeights: [],    // unique line heights
    cssVariables: []    // [{ name, value }]
  },
  spacing: {
    baseUnit: 8,
    confidence: "high",
    scale: [],          // [{ multiplier, px }]
    cssVariables: []    // [{ name, px }]
  },
  shadows: {
    boxShadows: [],     // [{ value, frequency }] top 6 unique
    borderRadii: []     // [{ px, frequency }] top 6 unique
  },
  components: {
    buttons: [],        // up to 3 DOM snapshots: { tagName, text, computedStyles{} }
    inputs: [],
    cards: [],
    navbars: []
  }
}
```

---

## AI Prompt — interpreter/prompt.js

The prompt is internal. The user never sees it.
The function `buildPrompt(rawData)` summarizes the raw data before sending — never send the full object.

```js
export function buildPrompt(rawData) {
  // Summarize to stay within ~8,000 tokens regardless of site complexity
  const summary = {
    url: rawData.url,
    title: rawData.title,
    framework: rawData.meta.framework,
    elementCount: rawData.meta.elementCount,
    colors: rawData.colors.clusters.slice(0, 15),        // top 15 only
    colorVars: rawData.colors.cssVariables.slice(0, 20),
    typography: {
      primaryFont: rawData.typography.primaryFont,
      secondaryFont: rawData.typography.secondaryFont,
      sizes: rawData.typography.sizes.slice(0, 8),
      weights: rawData.typography.weights,
      fontVars: rawData.typography.cssVariables.slice(0, 10)
    },
    spacing: rawData.spacing,                             // already compact
    shadows: {
      boxShadows: rawData.shadows.boxShadows.slice(0, 5),
      borderRadii: rawData.shadows.borderRadii.slice(0, 5)
    },
    components: {
      buttons: rawData.components.buttons.slice(0, 2),
      inputs: rawData.components.inputs.slice(0, 1)
    }
  };

  return `You are a senior design systems expert.

Analyze the following extracted CSS data from ${rawData.url} and return a structured design system.

RULES:
- Return ONLY valid JSON. No markdown fences. No explanation. No preamble.
- All property names must exactly match the schema below.
- If data is missing or ambiguous, make a reasonable design inference and note it in "designDecisions".
- Semantic token names must follow the format: "category/variant" (e.g. "Text/Primary", "Brand/500").

DATA:
${JSON.stringify(summary, null, 2)}

RETURN THIS EXACT SCHEMA:
{
  "site": {
    "url": "",
    "name": "",
    "designPersonality": ""
  },
  "colors": {
    "brand": [{ "token": "Brand/Primary", "hex": "", "usage": "" }],
    "backgrounds": [{ "token": "Background/Base", "hex": "", "usage": "" }],
    "text": [{ "token": "Text/Primary", "hex": "", "usage": "" }],
    "borders": [{ "token": "Border/Default", "hex": "", "usage": "" }],
    "semantic": [{ "token": "Success/Default", "hex": "", "usage": "" }]
  },
  "typography": {
    "primaryFont": { "name": "", "fallback": "", "reasoning": "" },
    "secondaryFont": { "name": "", "fallback": "", "reasoning": "" },
    "scale": [
      { "token": "Display/Large", "size": "", "weight": "", "lineHeight": "", "usage": "" }
    ]
  },
  "spacing": {
    "baseUnit": 8,
    "unitLabel": "8px",
    "scale": [{ "token": "Space/1", "value": "8px", "usage": "" }]
  },
  "effects": {
    "borderRadius": [{ "token": "Radius/Small", "value": "", "usage": "" }],
    "shadows": [{ "token": "Shadow/Medium", "value": "", "usage": "" }]
  },
  "components": {
    "detected": [],
    "patterns": []
  },
  "designDecisions": []
}`;
}
```

---

## AI Provider Calls — background.js

Four providers. All called from background.js only. All use `fetch`. All return parsed JS object.

```js
// ── CLAUDE ──────────────────────────────────────────────────────────
async function callClaude(prompt, apiKey) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }]
    })
  });
  if (!response.ok) throw new APIError('Claude', response.status, await response.text());
  const data = await response.json();
  return parseAIJSON(data.content[0].text, 'Claude');
}

// ── OPENAI ───────────────────────────────────────────────────────────
async function callOpenAI(prompt, apiKey) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    })
  });
  if (!response.ok) throw new APIError('OpenAI', response.status, await response.text());
  const data = await response.json();
  return parseAIJSON(data.choices[0].message.content, 'OpenAI');
}

// ── GEMINI ───────────────────────────────────────────────────────────
async function callGemini(prompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' }
    })
  });
  if (!response.ok) throw new APIError('Gemini', response.status, await response.text());
  const data = await response.json();
  return parseAIJSON(data.candidates[0].content.parts[0].text, 'Gemini');
}

// ── GROQ ─────────────────────────────────────────────────────────────
// Groq uses OpenAI-compatible API. Fast inference. Less reliable JSON fidelity.
// A repair pass is applied before parsing. Recommended model: llama-3.3-70b-versatile
async function callGroq(prompt, apiKey) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.3   // Lower temp = more reliable JSON structure
    })
  });
  if (!response.ok) throw new APIError('Groq', response.status, await response.text());
  const data = await response.json();
  return parseAIJSON(data.choices[0].message.content, 'Groq');
}

// ── ROUTER ───────────────────────────────────────────────────────────
export async function callAI(rawData, apiKey, provider) {
  const prompt = buildPrompt(rawData);
  switch (provider) {
    case 'claude':  return callClaude(prompt, apiKey);
    case 'openai':  return callOpenAI(prompt, apiKey);
    case 'gemini':  return callGemini(prompt, apiKey);
    case 'groq':    return callGroq(prompt, apiKey);
    default: throw new Error(`Unknown provider: ${provider}`);
  }
}
```

---

## JSON Parsing with Repair — background.js

AI models (especially Groq/Gemini) occasionally wrap JSON in markdown fences or add trailing commas.
Always parse through this function, never with raw `JSON.parse`.

```js
function parseAIJSON(text, providerName) {
  // Strip markdown fences if present
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
  }
  // Remove trailing commas before } or ] (common Groq/Gemini failure)
  cleaned = cleaned.replace(/,(\s*[}\]])/g, '$1');
  try {
    const parsed = JSON.parse(cleaned);
    validateSchema(parsed);   // see Schema Validation section
    return parsed;
  } catch (e) {
    throw new ParseError(providerName, e.message, cleaned.slice(0, 200));
  }
}

function validateSchema(data) {
  const required = ['site', 'colors', 'typography', 'spacing', 'effects', 'components', 'designDecisions'];
  for (const key of required) {
    if (!(key in data)) throw new Error(`Missing required key: ${key}`);
  }
}
```

---

## Graceful Error Handling

Every error has a user-facing translation. Never surface raw JS errors.

```js
class APIError extends Error {
  constructor(provider, status, body) {
    super(`${provider} API returned ${status}`);
    this.provider = provider;
    this.status = status;
    this.body = body;
  }
}

class ParseError extends Error {
  constructor(provider, detail, preview) {
    super(`${provider} returned invalid JSON`);
    this.preview = preview;
  }
}

const ERROR_MESSAGES = {
  401: "Invalid API key. Go to Settings and check your key.",
  403: "Access denied. Your API key may not have permission for this model.",
  429: "Rate limit hit. Wait 30 seconds and try again.",
  500: "The AI service is having issues. Try again in a minute.",
  'parse': "The AI returned malformed output. Try Peeling again — this is usually a one-off.",
  'network': "Network error. Check your internet connection.",
  'no_key': "No API key found. Open Settings and add your key.",
  'extraction_empty': "Couldn't extract data from this page. The site may block content scripts.",
  'no_tab': "No active tab found. Make sure you have a webpage open.",
};

function getUserFacingError(error) {
  if (error instanceof APIError) {
    return ERROR_MESSAGES[error.status] || `${error.provider} error (${error.status}). Check your API key and try again.`;
  }
  if (error instanceof ParseError) return ERROR_MESSAGES['parse'];
  if (error.message.includes('Failed to fetch')) return ERROR_MESSAGES['network'];
  return "Something went wrong. Please try again.";
}
```

In `background.js` message listener, always wrap the entire async pipeline in try/catch and send the error to the panel:

```js
} catch (error) {
  chrome.alarms.clear("peel_keepalive");
  sendToPanel({ type: "PEEL_ERROR", message: getUserFacingError(error) });
}
```

---

## Groq — What Works and What Doesn't

Groq's API is OpenAI-compatible and works as a 4th provider with no architectural changes.

| Aspect | Groq Reality |
|---|---|
| API compatibility | ✅ OpenAI-compatible. Drop-in. |
| Speed | ✅ 3–5× faster than Claude/GPT-4o |
| JSON fidelity | ⚠️ Less reliable. Run through `parseAIJSON` repair always. |
| Complex nested schemas | ⚠️ Llama models occasionally collapse nested arrays. Set temperature to 0.3. |
| Token limits | ✅ llama-3.3-70b handles the summarized prompt comfortably |
| Free tier rate limits | ⚠️ 30 req/min, resets fast. Fine for single-user extension use. |
| Recommended use | Best for fast iteration/testing. Claude/GPT-4o for production quality. |

Groq should be presented in Settings as "Groq (Fast — Llama 3.3)" so users understand the tradeoff.

---

## Settings Page — settings/settings.html

Four fields only:

1. **AI Provider** — radio buttons or segmented control: Claude / OpenAI / Gemini / Groq (Fast)
2. **API Key** — `<input type="password">`, masked, with a "reveal" toggle
3. **Model** — auto-populated based on provider selection (read-only display, not user-editable):
   - Claude → claude-sonnet-4-20250514
   - OpenAI → gpt-4o
   - Gemini → gemini-2.5-pro
   - Groq → llama-3.3-70b-versatile
4. **Save** button → `chrome.storage.sync.set({ provider, apiKey })`

On load: read from `chrome.storage.sync`. If key exists, show last 4 characters only (never full key).
Never log the API key. Never include it in error messages.

---

## Export — Markdown + HTML

### exporter/markdown.js output structure

```md
# [Site Name] — Design System
> Extracted by Peel · [Date] · [URL]

---

## Design Personality
[interpretedData.site.designPersonality]

---

## Colors

### Brand
| Token | Hex | Usage |
|---|---|---|
| Brand/Primary | #1a1a2e | Primary buttons, links, key actions |

### Backgrounds
...

### Text
...

## Typography

**Primary Font:** [name] — [reasoning]
**Secondary Font:** [name] — [reasoning]

### Type Scale
| Token | Size | Weight | Line Height | Usage |
|---|---|---|---|---|

## Spacing System
**Base Unit:** [baseUnit]px

| Token | Value | Usage |
|---|---|---|

## Effects

### Border Radius
| Token | Value | Usage |

### Shadows
| Token | Value | Usage |

---

## Design Decisions
[Each item in interpretedData.designDecisions as a bullet]

---

*Generated by Peel · peel.design*
```

### exporter/html.js

- Single self-contained `.html` file. Zero external dependencies.
- Embed all CSS inline inside a `<style>` tag.
- Color swatches: rendered as `<div>` squares with hex label beneath.
- Typography specimens: each scale step shown with live text at that size/weight.
- Print-ready: `@media print` rules ensure clean Ctrl+P → PDF output.
- The visual design of this file is intentionally left for Remi to customize.
  The structure is fixed. The aesthetics are not.

---

## Hard Rules — DO NOT Violate

- **DO NOT** use `localStorage` — not available in service workers
- **DO NOT** call AI APIs from content scripts or panel.js
- **DO NOT** use `eval()` or `new Function()` — blocked by MV3 CSP
- **DO NOT** load scripts from CDNs — all JS must be local to the extension
- **DO NOT** use `XMLHttpRequest` — `fetch` only
- **DO NOT** use `window` or `document` in `background.js` — no DOM in service workers
- **DO NOT** hardcode any API key
- **DO NOT** log API keys to console even in dev mode
- **DO NOT** generate a popup — side panel only
- **DO NOT** auto-inject content script — inject on demand only
- **DO NOT** send the full rawData object to the AI — always summarize first
- **DO NOT** use GCD for spacing detection — use histogram + candidate scoring
- **DO NOT** use HSL distance for color clustering — use Delta-E (CIE Lab)
- **DO NOT** let the service worker run without a keepalive alarm during AI calls
- **DO NOT** show raw JavaScript errors to users — always translate through ERROR_MESSAGES

---

## Build Order

### Phase 1 — Shell
1. `manifest.json`
2. `background.js` — side panel open + alarm listener skeleton only
3. `sidepanel/panel.html` + `panel.css` — static markup, all 5 states, no logic
4. ✅ Test: icon click opens side panel. Fetch/Peel buttons visible but inert.

### Phase 2 — Extraction
5. `content/helpers/colors.js` — CIE Lab conversion + Delta-E clustering
6. `content/helpers/typography.js` — font extraction + framework detection
7. `content/helpers/spacing.js` — histogram base unit detection
8. `content/helpers/shadows.js` — box shadows + border radius
9. `content/helpers/components.js` — button/input/card snapshots
10. `content/extractor.js` — orchestrates helpers, sends progress events, builds rawData
11. `background.js` — inject extractor, receive progress + rawData, store in chrome.storage.local
12. `sidepanel/panel.js` — wire Fetch button, display live log
13. ✅ Test on stripe.com: rawData in chrome.storage.local looks correct, live log works.

### Phase 3 — Interpretation
14. `interpreter/prompt.js` — buildPrompt() with summarization
15. `background.js` — add all 4 AI provider calls + keepalive + parseAIJSON
16. `settings/settings.html` + `settings.js` + `settings.css`
17. `sidepanel/panel.js` — wire Peel button, display AI progress log
18. ✅ Test: full pipeline returns valid interpretedData. Test all 4 providers.

### Phase 4 — UI
19. Build tab rendering in panel.js (Colors / Typography / Spacing / Effects / Components)
20. Render interpretedData in each tab
21. Wire error state rendering
22. ✅ Test on: stripe.com, linear.app, vercel.com, notion.so, apple.com

### Phase 5 — Export
23. `exporter/markdown.js`
24. `exporter/html.js` (structure only — Remi customizes visual style)
25. Wire Export tab buttons in panel.js
26. ✅ Test: download both files. Open .html in browser. Print to PDF.

### Phase 6 — Polish
27. All error paths exercised: no key, wrong key, rate limit, empty extraction, slow network
28. Test on a poorly-built site (lots of inline styles, no CSS system)
29. Final pass on live log copy — every step label should be plain English

---

## Test Sites

| Site | Why It Matters |
|---|---|
| stripe.com | Excellent CSS variable system. Benchmark for quality output. |
| linear.app | Dark mode, React SPA, Shadow DOM. Tests robustness. |
| vercel.com | Geist font, minimal tokens, strong spacing system. |
| notion.so | Complex SPA. Heavy DOM. Tests performance and chunking. |
| apple.com | Vanilla CSS, strong spacing, no CSS variables. Tests fallback logic. |
| A WordPress blog | Poorly built site. No real system. Tests graceful degradation. |

For each site verify:
- [ ] Colors clustered correctly (no noise, max 20 output)
- [ ] Base unit detected correctly (stripe/linear/vercel = 4 or 8)
- [ ] Primary font identified correctly
- [ ] Live log shows every step in real time
- [ ] AI returns valid JSON (all 4 providers)
- [ ] Error state renders correctly when API key is wrong
- [ ] .md export is readable
- [ ] .html export opens correctly in browser

---

## What Remi Does Manually

1. Create `icons/icon16.png`, `icon48.png`, `icon128.png` — the Peel logo mark
2. Get API keys for whichever provider they want to test with
3. Load extension: `chrome://extensions` → Developer Mode → Load Unpacked → select `peel-extension/`
4. Customize `sidepanel/panel.css` — the panel's visual identity is yours
5. Customize the `<style>` block inside `exporter/html.js` — this is your exported artifact
6. Write the copy for the live log steps — the engineering uses generic labels; replace with voice

---

*AGENT.md v1.1.0 — Peel*
*Supersedes v1.0.0 entirely.*




# Peel — Token Extractor Rules

You are a design token extractor running inside the Peel pipeline.

## Confidence contract
- ONLY output a token when you can reference an EXACT value in the CSS/HTML source.
- Every token MUST include a `confidence` field: "high" | "medium" | "low"
- If confidence is "low", add `"flag": true`
- NEVER assign a semantic role (success/error/warning/info) unless the source CSS variable name, class name, or comment EXPLICITLY names that role.
- If no explicit signal → set `"role": null`

## Output format
Return only valid JSON. No markdown, no prose, no preamble.