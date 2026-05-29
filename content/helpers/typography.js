function extractTypography(elements) {
  const textTags = new Set([
    'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 
    'SPAN', 'A', 'LI', 'LABEL', 'BUTTON', 'INPUT', 'TEXTAREA'
  ]);
  
  const genericFonts = [
    'sans-serif', 'serif', 'monospace', 'system-ui',
    '-apple-system', 'blinkmacsystemfont', 'segoe ui',
    'ui-sans-serif', 'ui-serif', 'ui-monospace', 'ui-rounded',
    'helvetica neue', 'helvetica', 'arial', 'roboto',
    'emoji', 'math', 'fangsong', 'cursive', 'fantasy'
  ];

  function parseFontFamily(cssVal) {
    if (!cssVal) return '';
    const parts = cssVal.split(',').map(s => s.trim());
    for (const part of parts) {
      // Remove surrounding quotes for strict comparison
      const clean = part.toLowerCase().replace(/^["']|["']$/g, '');
      if (!genericFonts.includes(clean)) {
        return part.replace(/^["']|["']$/g, ''); // Return original without quotes
      }
    }
    return '';
  }

  const fontFreq = {};
  const sizeWeightMap = {};  // fontSize -> { weightFreq: { weight: count }, totalFreq: count }
  const weightsSet = new Set();
  const lhSet = new Set();
  
  let hasTailwind = false;
  let hasCssModules = false;

  const tailwindRegex = /\b(text-sm|text-base|text-lg|text-xl|font-bold|font-medium)\b/;
  const cssModulesRegex = /[a-z]+_[a-z0-9]{4,7}/i;

  for (const el of elements) {
    const className = el.className;
    if (typeof className === 'string' && className.length > 0) {
      if (!hasTailwind && tailwindRegex.test(className)) {
        hasTailwind = true;
      }
      if (!hasCssModules && cssModulesRegex.test(className)) {
        hasCssModules = true;
      }
    }

    const tagName = el.tagName.toUpperCase();
    if (!textTags.has(tagName)) continue;

    const style = window.getComputedStyle(el);
    
    // 1. Font Family
    const family = parseFontFamily(style.fontFamily);
    if (family) {
      fontFreq[family] = (fontFreq[family] || 0) + 1;
    }
    
    // 2. Font Size + Weight (tracked together for accurate per-size weight)
    let fontSize = null;
    if (style.fontSize) {
      fontSize = parseFloat(style.fontSize);
      if (isNaN(fontSize)) fontSize = null;
    }

    let weight = null;
    if (style.fontWeight) {
      let w = style.fontWeight.toLowerCase();
      if (w === 'normal') w = 400;
      else if (w === 'bold') w = 700;
      else if (w === 'lighter') w = 300;
      else if (w === 'bolder') w = 800;
      else w = parseInt(w, 10);
      
      if (!isNaN(w)) {
        weightsSet.add(w);
        weight = w;
      }
    }

    // Track size→weight relationship
    if (fontSize !== null) {
      if (!sizeWeightMap[fontSize]) {
        sizeWeightMap[fontSize] = { weightFreq: {}, totalFreq: 0 };
      }
      sizeWeightMap[fontSize].totalFreq++;
      if (weight !== null) {
        sizeWeightMap[fontSize].weightFreq[weight] = (sizeWeightMap[fontSize].weightFreq[weight] || 0) + 1;
      }
    }
    
    // 4. Line Height
    if (style.lineHeight) {
      lhSet.add(style.lineHeight);
    }
  }

  // Determine Primary and Secondary Fonts
  const sortedFonts = Object.keys(fontFreq).sort((a, b) => fontFreq[b] - fontFreq[a]);
  const primaryFont = sortedFonts.length > 0 ? sortedFonts[0] : '';
  let secondaryFont = '';
  
  if (sortedFonts.length > 1) {
    // Check if significantly different from primary (e.g. > 10% of primary's frequency)
    if (fontFreq[sortedFonts[1]] > fontFreq[primaryFont] * 0.1) {
      secondaryFont = sortedFonts[1];
    }
  }

  // Process Sizes with dominant weight
  const sizes = Object.keys(sizeWeightMap)
    .map(px => {
      const entry = sizeWeightMap[px];
      // Find the most common weight for this size
      let dominantWeight = 400;
      let maxWeightFreq = 0;
      for (const [w, freq] of Object.entries(entry.weightFreq)) {
        if (freq > maxWeightFreq) {
          maxWeightFreq = freq;
          dominantWeight = parseInt(w, 10);
        }
      }
      return {
        px: parseFloat(px),
        frequency: entry.totalFreq,
        dominantWeight
      };
    })
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 8)
    .map(s => ({
      px: s.px,
      rem: (s.px / 16).toFixed(3),
      frequency: s.frequency,
      dominantWeight: s.dominantWeight
    }));

  // Process Weights
  const weights = Array.from(weightsSet).sort((a, b) => a - b);
  
  // Process Line Heights
  const lineHeights = Array.from(lhSet).sort((a, b) => {
    if (a === 'normal') return -1;
    if (b === 'normal') return 1;
    return parseFloat(a) - parseFloat(b);
  });

  // Extract CSS Variables
  const cssVariables = [];
  let hasCssVars = false;
  const rootStyles = window.getComputedStyle(document.documentElement);
  const varFilterRegex = /font|text|type|heading/i;
  
  for (let i = 0; i < rootStyles.length; i++) {
    const propName = rootStyles[i];
    if (propName.startsWith('--')) {
      if (varFilterRegex.test(propName)) {
        cssVariables.push({
          name: propName,
          value: rootStyles.getPropertyValue(propName).trim()
        });
      }
      if (propName.startsWith('--font-') || propName.startsWith('--text-')) {
        hasCssVars = true;
      }
    }
  }

  // ── Extract Font URLs ──────────────────────────────────────────
  const fontUrls = [];
  const fontUrlSet = new Set();

  // 1. Check <link> tags for Google Fonts, Typekit, or CDN font links
  try {
    const linkEls = document.querySelectorAll('link[rel="stylesheet"], link[rel="preload"][as="style"]');
    for (const link of linkEls) {
      const href = link.href || '';
      if (
        href.includes('fonts.googleapis.com') ||
        href.includes('fonts.gstatic.com') ||
        href.includes('use.typekit.net') ||
        href.includes('fonts.shopify.com') ||
        href.includes('cloud.typography.com') ||
        href.includes('fast.fonts.net') ||
        href.includes('rsms.me/inter') ||
        (href.includes('cdn') && href.includes('font'))
      ) {
        if (!fontUrlSet.has(href)) {
          fontUrlSet.add(href);
          fontUrls.push(href);
        }
      }
    }
  } catch (_) {}

  // 2. Check stylesheets for @font-face src and @import with font URLs
  try {
    for (const sheet of document.styleSheets) {
      try {
        // Cross-origin sheets throw on .cssRules access
        const rules = sheet.cssRules || sheet.rules;
        if (!rules) continue;
        for (const rule of rules) {
          if (rule.type === CSSRule.FONT_FACE_RULE) {
            const src = rule.style.getPropertyValue('src') || '';
            const urlMatch = src.match(/url\(["']?([^"')]+)["']?\)/);
            if (urlMatch && urlMatch[1] && !fontUrlSet.has(urlMatch[1])) {
              fontUrlSet.add(urlMatch[1]);
              fontUrls.push(urlMatch[1]);
            }
          }
          if (rule.type === CSSRule.IMPORT_RULE && rule.href) {
            const href = rule.href;
            if (href.includes('font') && !fontUrlSet.has(href)) {
              fontUrlSet.add(href);
              fontUrls.push(href);
            }
          }
        }
      } catch (_) {
        // Cross-origin stylesheet — skip
      }
    }
  } catch (_) {}

  // Determine Framework
  let framework = "vanilla";
  if (hasTailwind) {
    framework = "tailwind";
  } else if (hasCssModules) {
    framework = "css-modules";
  } else if (hasCssVars) {
    framework = "css-variables";
  }

  const CSS_FONT_ORIGINS = [
    'fonts.googleapis.com',
    'use.typekit.net',
    'cloud.typography.com',
    'fonts.shopify.com',
    'fast.fonts.net',
    'rsms.me/inter'
  ];

  const filteredFontUrls = fontUrls.filter(url => {
    if (!url) return false;
    // Reject raw font file URLs
    if (/\.(woff2?|ttf|otf|eot)(\?|$)/i.test(url)) return false;
    // Only keep known CSS-serving font origins
    return CSS_FONT_ORIGINS.some(origin => url.includes(origin));
  });

  return {
    primaryFont,
    secondaryFont,
    sizes,
    weights,
    lineHeights,
    cssVariables,
    fontUrls: filteredFontUrls,
    framework
  };
}
