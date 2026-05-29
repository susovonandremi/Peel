/**
 * Peel — settings.js
 * Manages user preferences for AI provider and API keys.
 */

const PROVIDER_MODELS = {
  claude: 'claude-sonnet-4-20250514',
  openai: 'gpt-4o',
  gemini: 'gemini-2.5-pro',
  groq: 'llama-3.3-70b-versatile'
};

document.addEventListener('DOMContentLoaded', async () => {
  const apiKeyInput = document.getElementById('apiKey');
  const toggleKeyBtn = document.getElementById('toggleKey');
  const modelDisplay = document.getElementById('modelName');
  const saveBtn = document.getElementById('saveBtn');
  const saveStatus = document.getElementById('saveStatus');
  const providerRadios = document.querySelectorAll('input[name="provider"]');

  let isKeyDirty = false; // Track if user has typed a new key

  // ── 1. Load Settings ───────────────────────────────────────────
  const settings = await chrome.storage.sync.get(['provider', 'apiKey']);
  
  if (settings.provider) {
    const radio = document.querySelector(`input[name="provider"][value="${settings.provider}"]`);
    if (radio) {
      radio.checked = true;
      updateModelDisplay(settings.provider);
    }
  }

  if (settings.apiKey) {
    // Show only last 4 characters, preceded by bullets
    const masked = '••••••••' + settings.apiKey.slice(-4);
    apiKeyInput.value = masked;
  }

  // ── 2. Provider Change ─────────────────────────────────────────
  providerRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      updateModelDisplay(e.target.value);
    });
  });

  function updateModelDisplay(provider) {
    modelDisplay.textContent = PROVIDER_MODELS[provider] || 'Unknown';
  }

  // ── 3. Toggle API Key Visibility ───────────────────────────────
  toggleKeyBtn.addEventListener('click', () => {
    const isPassword = apiKeyInput.type === 'password';
    apiKeyInput.type = isPassword ? 'text' : 'password';
  });

  // ── 4. Handle Input (Masking Logic) ────────────────────────────
  apiKeyInput.addEventListener('focus', () => {
    // If the input contains the masked value, clear it on focus so user can enter a new one
    if (apiKeyInput.value.includes('•')) {
      apiKeyInput.value = '';
      isKeyDirty = true;
    }
  });

  apiKeyInput.addEventListener('input', () => {
    isKeyDirty = true;
  });

  // ── 5. Save Settings ───────────────────────────────────────────
  saveBtn.addEventListener('click', async () => {
    const selectedProvider = document.querySelector('input[name="provider"]:checked').value;
    const currentKeyValue = apiKeyInput.value.trim();

    const dataToSave = {
      provider: selectedProvider
    };

    // Only update the API key in storage if the user has actually typed a new one
    // (i.e., it doesn't contain the bullet mask and is not empty)
    if (isKeyDirty && currentKeyValue !== '' && !currentKeyValue.includes('•')) {
      dataToSave.apiKey = currentKeyValue;
    }

    await chrome.storage.sync.set(dataToSave);
    
    // UI Feedback
    saveStatus.textContent = 'Saved ✓';
    saveStatus.classList.add('show');
    
    // If we saved a new key, mask it again after saving
    if (dataToSave.apiKey) {
      const masked = '••••••••' + dataToSave.apiKey.slice(-4);
      apiKeyInput.value = masked;
      isKeyDirty = false;
    }

    setTimeout(() => {
      saveStatus.classList.remove('show');
    }, 2000);
  });
});
