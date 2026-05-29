/**
 * Peel — interpreter/prompt.js
 * Builds the internal AI prompt from summarized rawData.
 * Provider-agnostic: works with Claude, GPT-4o, Gemini, and Groq/Llama.
 */

/**
 * Converts a hex color to HSL values for prompt context.
 * @param {string} hex - e.g. "#533afd"
 * @returns {{ h: number, s: number, l: number }}
 */
function hexToHSL(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/**
 * Annotates top color clusters with their HSL values so the AI
 * can derive accurate color descriptions.
 */
function annotateColorsWithHSL(clusters) {
  return clusters.map(c => {
    if (!c.hex || !c.hex.startsWith('#') || c.hex.length < 7) return c;
    const hsl = hexToHSL(c.hex);
    return { ...c, hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`, hue: hsl.h, sat: hsl.s, lit: hsl.l };
  });
}

export function buildPrompt(rawData) {
  // ── Summarize rawData to stay within ~8,000 tokens ────────────
  const annotatedClusters = annotateColorsWithHSL(rawData.colors.clusters.slice(0, 15));

  const summary = {
    url: rawData.url,
    title: rawData.title,
    meta: rawData.meta,
    colors: {
      clusters: annotatedClusters,
      cssVariables: rawData.colors.cssVariables.slice(0, 20),
      gradients: (rawData.colors.gradients || []).slice(0, 8)
    },
    typography: {
      primaryFont: rawData.typography.primaryFont,
      secondaryFont: rawData.typography.secondaryFont,
      sizes: rawData.typography.sizes.slice(0, 8),
      weights: rawData.typography.weights,
      lineHeights: rawData.typography.lineHeights,
      cssVariables: rawData.typography.cssVariables.slice(0, 10),
      fontUrls: (rawData.typography.fontUrls || []).slice(0, 5),
      framework: rawData.typography.framework
    },
    spacing: rawData.spacing,
    shadows: {
      boxShadows: rawData.shadows.boxShadows.slice(0, 5),
      borderRadii: rawData.shadows.borderRadii.slice(0, 5)
    },
    components: {
      buttons: rawData.components.buttons.slice(0, 2),
      inputs: rawData.components.inputs.slice(0, 1),
      cards: rawData.components.cards.slice(0, 1)
    }
  };

  return `You are a senior design systems analyst. Your task is to interpret raw CSS token data extracted from a live website and produce a structured, human-readable design system document.

CRITICAL INSTRUCTIONS — READ CAREFULLY:
1. Return ONLY a single JSON object. Nothing else.
2. Do NOT wrap the JSON in markdown code fences. Do NOT add backticks.
3. Do NOT write any text before or after the JSON. No preamble. No explanation. No trailing text.
4. Every property name must EXACTLY match the schema provided below — no renaming, no extra keys.
5. All arrays must contain at least one item. If data is missing, infer a reasonable default and explain your reasoning in "designDecisions".
6. Token names must follow the format "Category/Variant" — for example "Text/Primary", "Brand/500", "Space/4", "Radius/Large".

COLOR ANALYSIS RULES — MANDATORY:
7. SEMANTIC COLOR CONFIDENCE GATE: Only include a semantic color (Success, Warning, Error, Info) if you are HIGHLY CONFIDENT it serves that role based on explicit CSS variable names, class names, or clear contextual usage. If uncertain, OMIT the entry entirely — do NOT guess. An empty semantic array is far better than a wrong one.
8. HUE VALIDATION: Before assigning a semantic role, verify the color's hue:
   - Success: hue MUST be 90–160 (green range)
   - Error: hue MUST be 0–20 or 340–360 (red range)
   - Warning: hue MUST be 25–55 (amber/orange range)
   - Info: hue MUST be 190–250 (blue range)
   If the hue does NOT match the expected range, do NOT assign that semantic role.
9. Each color cluster in the data includes "hue", "sat", and "lit" values — USE THEM for accurate color descriptions.
10. BRAND COLOR CONSISTENCY: Before assigning a color as Brand/Primary, verify it is consistent with the "designPersonality" description you are writing. If your personality says "muted grey palette" but you are assigning a highly saturated color (sat > 70) as Brand/Primary, reconsider — you likely picked up an error or alert color. The brand primary should reflect the site's dominant intentional color identity, not a one-off accent.

PERSONALITY DESCRIPTION RULES:
11. The "designPersonality" field MUST be derived from actual extracted data:
    - Reference the dominant brand hue by its correct color name (e.g. if hue is 250–280, say "violet" or "purple", NOT "blue").
    - Reference the saturation level (high saturation = "vivid/bold", low = "muted/subtle").
    - Reference the background lightness (light bg = "clean/airy", dark bg = "dark/moody").
    - Be specific, not generic. "Confident and modern with a vivid violet brand palette against clean white surfaces" is good. "Minimal with a blue accent" is BAD.

TYPOGRAPHY RULES:
12. Use the ACTUAL extracted font weights from the data, not defaults. If the data shows weights [400, 500, 600, 700], the type scale entries MUST use those weights accurately — headings typically use 600-700, body uses 400, labels use 500.
13. If "fontUrls" are present, note which fonts are loadable in your reasoning.
14. LINE HEIGHT VALIDATION: Every entry in "typography.scale" MUST have a lineHeight value >= 1.2. Raw browser-computed line-heights (like 0.875 or 0.833) are NOT valid — they cause text to overlap in the output. If the extracted lineHeight is below 1.2, round it UP to the nearest appropriate value: body text → 1.5, headings → 1.2, display → 1.2.

SOURCE DATA (extracted from ${rawData.url}):
${JSON.stringify(summary, null, 2)}

RETURN THIS EXACT JSON SCHEMA (populate every field):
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
    "semantic": [{ "token": "Success/Default", "hex": "", "usage": "" }],
    "gradients": [{ "token": "Gradient/Primary", "value": "linear-gradient(...)", "usage": "" }]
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
}

FIELD GUIDANCE:
- "colors.brand": The highest-chroma, most prominent non-neutral colors. These define the brand identity.
- "colors.backgrounds": Neutral or low-saturation colors used for page/card/section backgrounds.
- "colors.text": Colors used for body text, headings, and secondary text.
- "colors.borders": Colors used for dividers, input borders, card outlines.
- "colors.semantic": Success (green), warning (amber), error (red), info (blue) colors ONLY if confidently detected. If none found, return an empty array [].
- "colors.gradients": CSS gradient values found on the site. If none found, return an empty array [].
- "typography.scale": Map the detected font sizes to semantic roles: Display, Heading, Subheading, Body, Caption, Overline. For each scale step, use the "dominantWeight" field from the corresponding size entry in the source data as the weight value. Do NOT default to 400 or 700 if dominantWeight is present in the data.
- "spacing.scale": Map detected spacing values to sequential tokens: Space/1, Space/2, etc. Use "spacing.rawTopValues" (the actual measured spacing values sorted by frequency) to assign usage labels — values with the highest frequency are structural (layout gaps, component padding); lower frequency values are component-specific or decorative.
- "effects.borderRadius": Name by relative size: Radius/None, Radius/Small, Radius/Medium, Radius/Large, Radius/Full.
- "effects.shadows": Name by elevation: Shadow/Small, Shadow/Medium, Shadow/Large.
- "components.detected": List component types found (e.g. ["button", "input", "card", "navbar"]).
- "components.patterns": Describe 1-3 notable visual patterns (e.g. "Buttons use pill-shaped borders with medium shadows").
- "designDecisions": List any inferences you made where the data was ambiguous or incomplete.

Remember: Return ONLY the JSON object. No other text.`;
}
