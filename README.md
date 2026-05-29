# Peel — Design System Reverse-Engineering Extension

Peel is a powerful Chrome extension that reverse-engineers any website's design system in seconds. It extracts raw CSS design tokens (colors, gradients, typography, spacing scales, border radii, and shadows) and leverages AI to organize and interpret them into structured, clean design system documentation.

---

## Features
- **Heuristic-based Token Scanner**: Analyzes up to 3000 DOM elements to gather raw styles.
- **Modern Gradient Support**: Extracts nested color functions (like `oklch()` and `color-mix()`).
- **Typography Heuristics**: Analyzes sizes, weights, fallbacks, and computes `rem` values relative to the root font-size.
- **AI-Powered Interpretation**: Integrates with Claude, OpenAI GPT-4o, Gemini, and Groq/Llama models to summarize design personalities, make typography scales, and document design decisions.
- **Instant Exporters**: Download your documented design system as structured **Markdown (.md)** or a self-contained offline **HTML** dashboard.
- **State Restoration**: Remembers your previous analysis when you close and reopen the side panel.

---

## How to Install the Extension in Chrome

Follow these steps to set up and run Peel on your computer:

### Step 1: Download the Extension
You can install Peel either by cloning the repository or downloading the release zip file:
- **Option A (Zip - Recommended)**: Download the latest `peel-extension.zip` file from the **Releases** section of this repository and extract it to a folder on your computer.
- **Option B (Clone)**: Clone this repository to your computer:
  ```bash
  git clone https://github.com/susovonandremi/Peel.git
  ```

### Step 2: Load the Extension into Google Chrome
1. Open Google Chrome.
2. In the URL bar, go to:
   ```text
   chrome://extensions/
   ```
3. In the top-right corner of the Extensions page, turn on the **Developer mode** toggle.
4. Click the **Load unpacked** button in the top-left corner.
5. In the file dialog, select the folder containing the project files (this is the folder that contains `manifest.json`).

*Peel is now loaded and will appear in your Chrome Extension puzzle-piece menu!*

---

## How to Use Peel

1. Pin **Peel** in your extensions bar for easy access.
2. Click the extension icon to open the **Chrome Side Panel**.
3. **Set your API Key** first:
   - Click the gear icon in the top-right corner of the side panel to open **Settings**.
   - Select your preferred AI Provider (Claude, OpenAI, Google, or Groq) and paste your API key.
   - Click **Save Settings**.
4. Go to any website you want to reverse-engineer.
5. Click **Fetch Design Tokens** in the side panel.
6. Once the raw tokens are extracted, click **Peel with AI**.
7. Explore your design system in the **Colors, Type, Space, Effects, and Parts** tabs, or download them as Markdown/HTML files.
