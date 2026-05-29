/**
 * Peel — background.js
 * MV3 Service Worker. All AI API calls, extraction orchestration, and message routing.
 */

import { buildPrompt } from './interpreter/prompt.js';

// ── 1. Side Panel ────────────────────────────────────────────────
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// ── 2. Keepalive Alarm ───────────────────────────────────────────
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'peel_keepalive') {
    // No-op. Receiving the alarm prevents service worker termination.
  }
});

// ── 3. Panel Messaging Helper ────────────────────────────────────
async function sendToPanel(message) {
  try {
    await chrome.runtime.sendMessage(message);
  } catch (_) {
    // Panel may not be open — silently ignore
  }
}

// ── 4. Custom Error Classes ──────────────────────────────────────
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
    this.provider = provider;
    this.detail = detail;
    this.preview = preview;
  }
}

// ── 5. Error Messages ────────────────────────────────────────────
const ERROR_MESSAGES = {
  401: 'Invalid API key. Go to Settings and check your key.',
  403: 'Access denied. Your API key may not have permission for this model.',
  429: 'Rate limit hit. Wait 30 seconds and try again.',
  500: 'The AI service is having issues. Try again in a minute.',
  'parse': 'The AI returned malformed output. Try Peeling again — this is usually a one-off.',
  'network': 'Network error. Check your internet connection.',
  'no_key': 'No API key found. Open Settings and add your key.',
  'extraction_empty': "Couldn't extract data from this page. The site may block content scripts.",
  'no_tab': 'No active tab found. Make sure you have a webpage open.'
};

// ── 6. Error Translation ─────────────────────────────────────────
function getUserFacingError(error) {
  if (error instanceof APIError) {
    return ERROR_MESSAGES[error.status] ||
      `${error.provider} error (${error.status}). Check your API key and try again.`;
  }
  if (error instanceof ParseError) return ERROR_MESSAGES['parse'];
  if (error.message && error.message.includes('Failed to fetch')) return ERROR_MESSAGES['network'];
  return 'Something went wrong. Please try again.';
}

// ── 7. JSON Parsing with Repair ──────────────────────────────────
function parseAIJSON(text, providerName) {
  let cleaned = text.trim();

  // Strip markdown fences if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
  }

  // Remove trailing commas before } or ]
  cleaned = cleaned.replace(/,(\s*[}\]])/g, '$1');

  try {
    const parsed = JSON.parse(cleaned);
    const required = ['site', 'colors', 'typography', 'spacing', 'effects', 'components', 'designDecisions'];
    for (const key of required) {
      if (!(key in parsed)) {
        throw new Error(`Missing required key: ${key}`);
      }
    }
    // Post-processing: validate semantic colors by hue range
    validateSemanticColors(parsed);
    return parsed;
  } catch (e) {
    if (e instanceof ParseError) throw e;
    throw new ParseError(providerName, e.message, cleaned.slice(0, 200));
  }
}

// ── 7b. Semantic Color Validation ────────────────────────────────
function hexToHue(hex) {
  if (!hex || typeof hex !== 'string') return -1;
  const clean = hex.replace('#', '');
  if (clean.length < 6) return -1;
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0; // achromatic
  const d = max - min;
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return Math.round(h * 360);
}

/**
 * Hue-range rules for semantic color roles.
 * Success = green (90–160), Error = red (0–20 or 340–360),
 * Warning = amber (25–55), Info = blue (190–250).
 */
const SEMANTIC_HUE_RANGES = {
  'success': [[90, 160]],
  'error':   [[0, 20], [340, 360]],
  'warning': [[25, 55]],
  'info':    [[190, 250]]
};

function isHueInRange(hue, ranges) {
  return ranges.some(([lo, hi]) => hue >= lo && hue <= hi);
}

function validateSemanticColors(data) {
  if (!data.colors?.semantic || !Array.isArray(data.colors.semantic)) return;
  data.colors.semantic = data.colors.semantic.filter(entry => {
    if (!entry.token || !entry.hex) return false;
    const tokenLower = entry.token.toLowerCase();
    const hue = hexToHue(entry.hex);
    if (hue < 0) return false;
    for (const [role, ranges] of Object.entries(SEMANTIC_HUE_RANGES)) {
      if (tokenLower.includes(role)) {
        return isHueInRange(hue, ranges);
      }
    }
    // If token doesn't match a known role, keep it
    return true;
  });
}

// ── 8. Claude ────────────────────────────────────────────────────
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

// ── 9. OpenAI ────────────────────────────────────────────────────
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

// ── 10. Gemini ───────────────────────────────────────────────────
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

// ── 11. Groq ─────────────────────────────────────────────────────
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
      temperature: 0.3
    })
  });
  if (!response.ok) throw new APIError('Groq', response.status, await response.text());
  const data = await response.json();
  return parseAIJSON(data.choices[0].message.content, 'Groq');
}

// ── 12. Router ───────────────────────────────────────────────────
async function callAI(rawData, apiKey, provider) {
  const prompt = buildPrompt(rawData);
  switch (provider) {
    case 'claude':  return callClaude(prompt, apiKey);
    case 'openai':  return callOpenAI(prompt, apiKey);
    case 'gemini':  return callGemini(prompt, apiKey);
    case 'groq':    return callGroq(prompt, apiKey);
    default: throw new Error(`Unknown provider: ${provider}`);
  }
}

// ── 13. Message Listener ─────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  switch (message.type) {

    // ── START_EXTRACTION ───────────────────────────────────────
    case 'START_EXTRACTION': {
      (async () => {
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (!tab || !tab.id) {
            sendToPanel({ type: 'EXTRACTION_ERROR', message: ERROR_MESSAGES['no_tab'] });
            return;
          }
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: [
              'content/helpers/colors.js',
              'content/helpers/typography.js',
              'content/helpers/spacing.js',
              'content/helpers/shadows.js',
              'content/helpers/components.js',
              'content/extractor.js'
            ]
          });
        } catch (error) {
          sendToPanel({ type: 'EXTRACTION_ERROR', message: ERROR_MESSAGES['extraction_empty'] });
        }
      })();
      return true;
    }

    // ── EXTRACTION_PROGRESS ────────────────────────────────────
    case 'EXTRACTION_PROGRESS': {
      sendToPanel({ type: 'EXTRACTION_PROGRESS', step: message.step });
      break;
    }

    // ── EXTRACTION_DONE ────────────────────────────────────────
    case 'EXTRACTION_DONE': {
      (async () => {
        try {
          const rawData = message.payload;
          await chrome.storage.local.set({ peel_rawData: rawData });
          sendToPanel({
            type: 'FETCH_COMPLETE',
            summary: {
              colorCount: rawData.colors.clusters.length,
              primaryFont: rawData.typography.primaryFont,
              baseUnit: rawData.spacing.baseUnit
            }
          });
        } catch (err) {
          sendToPanel({
            type: 'EXTRACTION_ERROR',
            message: 'Failed to store extracted data. The page may have been too large.'
          });
        }
      })();
      return true;
    }

    // ── EXTRACTION_ERROR ───────────────────────────────────────
    case 'EXTRACTION_ERROR': {
      sendToPanel({ type: 'EXTRACTION_ERROR', message: message.message || ERROR_MESSAGES['extraction_empty'] });
      break;
    }

    // ── START_INTERPRETATION ───────────────────────────────────
    case 'START_INTERPRETATION': {
      (async () => {
        try {
          // Read rawData
          const stored = await chrome.storage.local.get('peel_rawData');
          const rawData = stored.peel_rawData;
          if (!rawData) {
            sendToPanel({ type: 'PEEL_ERROR', message: ERROR_MESSAGES['extraction_empty'] });
            return;
          }

          // Read credentials
          const settings = await chrome.storage.sync.get(['apiKey', 'provider']);
          const apiKey = settings.apiKey;
          const provider = settings.provider || 'claude';

          if (!apiKey) {
            sendToPanel({ type: 'PEEL_ERROR', message: ERROR_MESSAGES['no_key'] });
            return;
          }

          // Start keepalive
          chrome.alarms.create('peel_keepalive', { periodInMinutes: 0.4 });

          sendToPanel({ type: 'PEEL_PROGRESS', step: 'Summarizing tokens...' });
          sendToPanel({ type: 'PEEL_PROGRESS', step: `Sending to ${provider}...` });

          const interpretedData = await callAI(rawData, apiKey, provider);

          // Attach metadata from rawData that the exporter needs
          interpretedData._meta = {
            fontUrls: rawData.typography?.fontUrls || [],
            isLightTheme: rawData.meta?.isLightTheme ?? false
          };

          // Success
          chrome.alarms.clear('peel_keepalive');
          await chrome.storage.local.set({ peel_interpretedData: interpretedData });
          sendToPanel({ type: 'PEEL_COMPLETE', payload: interpretedData });

        } catch (error) {
          chrome.alarms.clear('peel_keepalive');
          sendToPanel({ type: 'PEEL_ERROR', message: getUserFacingError(error) });
        }
      })();
      return true;
    }

    default:
      break;
  }
});
