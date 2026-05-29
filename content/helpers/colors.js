function extractColors(elements) {
  // --- 1. Helper Functions ---
  
  // getComputedStyle always returns colors in rgb() or rgba() format.
  // Using a regex here is much faster than canvas for thousands of elements.
  function parseComputedColor(str) {
    if (!str || str === 'transparent' || str === 'inherit' || str === 'initial' || str === '') return null;
    const match = str.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/);
    if (match) {
      const a = match[4] !== undefined ? parseFloat(match[4]) : 1;
      if (a === 0) return null; // Skip alpha=0
      return { r: parseInt(match[1], 10), g: parseInt(match[2], 10), b: parseInt(match[3], 10) };
    }
    return null;
  }

  // Canvas parser for CSS variables which might be named colors, hex, or hsl()
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  function parseAnyColor(colorStr) {
    if (!colorStr || colorStr === 'transparent' || colorStr === 'inherit' || colorStr === 'initial') return null;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillStyle = colorStr;
    ctx.fillRect(0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    if (data[3] === 0) return null; // Skip if it couldn't parse (stays transparent) or is actually transparent
    return { r: data[0], g: data[1], b: data[2] };
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  function rgbToLab(r, g, b) {
    // Linearize sRGB
    let rL = r / 255;
    let gL = g / 255;
    let bL = b / 255;

    rL = rL <= 0.04045 ? rL / 12.92 : Math.pow((rL + 0.055) / 1.055, 2.4);
    gL = gL <= 0.04045 ? gL / 12.92 : Math.pow((gL + 0.055) / 1.055, 2.4);
    bL = bL <= 0.04045 ? bL / 12.92 : Math.pow((bL + 0.055) / 1.055, 2.4);

    // RGB to XYZ (D65 illuminant)
    const x = (rL * 0.4124 + gL * 0.3576 + bL * 0.1805) / 0.95047;
    const y = (rL * 0.2126 + gL * 0.7152 + bL * 0.0722) / 1.00000;
    const z = (rL * 0.0193 + gL * 0.1192 + bL * 0.9505) / 1.08883;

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

  // --- 2. Extract Colors from DOM Elements ---
  const colorMap = new Map(); // hex -> { freq, r, g, b, contexts }

  for (const el of elements) {
    const style = window.getComputedStyle(el);
    const bgColor = style.getPropertyValue('background-color');
    const textColor = style.getPropertyValue('color');
    const borderStyle = style.getPropertyValue('border-top-style');
    const borderColor = borderStyle && borderStyle !== 'none'
      ? style.getPropertyValue('border-color')
      : null;
    const outlineStyle = style.getPropertyValue('outline-style');
    const outlineColor = outlineStyle && outlineStyle !== 'none'
      ? style.getPropertyValue('outline-color')
      : null;

    const colorSources = [
      { val: bgColor, type: 'background' },
      { val: textColor, type: 'text' },
      ...(borderColor ? [{ val: borderColor, type: 'border' }] : []),
      ...(outlineColor ? [{ val: outlineColor, type: 'border' }] : [])
    ];

    // Also extract from inline SVGs
    if (el.tagName === 'SVG' || el.tagName === 'svg' || el.closest && el.closest('svg')) {
      const fill = el.getAttribute && el.getAttribute('fill');
      const stroke = el.getAttribute && el.getAttribute('stroke');
      if (fill && fill !== 'none' && fill !== 'currentColor') {
        colorSources.push({ val: fill, type: 'background' });
      }
      if (stroke && stroke !== 'none' && stroke !== 'currentColor') {
        colorSources.push({ val: stroke, type: 'border' });
      }
    }

    for (const { val, type } of colorSources) {
      const parsed = parseComputedColor(val) || (val && !val.startsWith('rgb') ? parseAnyColor(val) : null);
      if (parsed) {
        const hex = rgbToHex(parsed.r, parsed.g, parsed.b);
        if (!colorMap.has(hex)) {
          colorMap.set(hex, {
            freq: 0,
            r: parsed.r,
            g: parsed.g,
            b: parsed.b,
            contexts: { background: 0, text: 0, border: 0 }
          });
        }
        const entry = colorMap.get(hex);
        entry.freq++;
        entry.contexts[type]++;
      }
    }
  }

  // --- 2b. Extract Gradient Values ---
  const gradientMap = {};

  // Balanced-paren gradient extractor — handles nested color functions like oklch(), color-mix()
  function extractGradientStrings(str) {
    const results = [];
    const prefixes = ['linear-gradient(', 'radial-gradient(', 'conic-gradient('];
    let i = 0;
    while (i < str.length) {
      let found = false;
      for (const prefix of prefixes) {
        if (str.startsWith(prefix, i)) {
          let depth = 0;
          let j = i;
          while (j < str.length) {
            if (str[j] === '(') depth++;
            else if (str[j] === ')') {
              depth--;
              if (depth === 0) { results.push(str.slice(i, j + 1)); break; }
            }
            j++;
          }
          i = j + 1;
          found = true;
          break;
        }
      }
      if (!found) i++;
    }
    return results;
  }

  for (const el of elements) {
    const style = window.getComputedStyle(el);
    const bgImage = style.getPropertyValue('background-image');
    if (!bgImage || bgImage === 'none') continue;

    const matches = extractGradientStrings(bgImage);
    if (matches.length > 0) {
      for (const gradient of matches) {
        // Normalize whitespace for deduplication
        const normalized = gradient.replace(/\s+/g, ' ').trim();
        if (!gradientMap[normalized]) {
          // Extract color stops from the gradient
          const colorStopRegex = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\)|[a-z]+(?=\s+\d))/gi;
          const stops = [];
          let m;
          while ((m = colorStopRegex.exec(normalized)) !== null) {
            const parsed = parseAnyColor(m[1]) || parseComputedColor(m[1]);
            if (parsed) {
              stops.push(rgbToHex(parsed.r, parsed.g, parsed.b));
            }
          }
          gradientMap[normalized] = { value: normalized, colors: stops, frequency: 0 };
        }
        gradientMap[normalized].frequency++;
      }
    }
  }

  const gradients = Object.values(gradientMap)
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 8);

  // --- 3. Cluster Colors (Delta-E < 12) ---
  let clusters = [];
  for (const [hex, data] of colorMap.entries()) {
    const lab = rgbToLab(data.r, data.g, data.b);
    let foundCluster = false;
    
    for (const cluster of clusters) {
      if (deltaE(lab, cluster.lab) < 12) {
        // Merge into existing cluster
        cluster.freq += data.freq;
        cluster.contexts.background += data.contexts.background;
        cluster.contexts.text += data.contexts.text;
        cluster.contexts.border += data.contexts.border;
        
        // Keep the most frequent hex as the representative for the cluster
        if (data.freq > cluster.maxFreq) {
          cluster.hex = hex;
          cluster.lab = lab;
          cluster.maxFreq = data.freq;
        }
        foundCluster = true;
        break;
      }
    }
    
    if (!foundCluster) {
      clusters.push({
        hex,
        lab,
        freq: data.freq,
        maxFreq: data.freq,
        contexts: { ...data.contexts },
        cssVarNames: []
      });
    }
  }

  // --- 4. Filter, Sort, and Cap ---
  // Extract CSS Variables first so we can check if the site uses them
  const cssVariables = [];
  const rootStyles = window.getComputedStyle(document.documentElement);
  const colorLikeRegex = /^(#|rgba?\(|hsla?\(|transparent|inherit|initial)/i;
  const colorPropRegex = /color|bg|background|border|fill|stroke/i;

  for (let i = 0; i < rootStyles.length; i++) {
    const propName = rootStyles[i];
    if (propName.startsWith('--')) {
      const propValue = rootStyles.getPropertyValue(propName).trim();
      if (colorLikeRegex.test(propValue) || colorPropRegex.test(propName)) {
        const parsed = parseAnyColor(propValue);
        if (parsed) {
          const hex = rgbToHex(parsed.r, parsed.g, parsed.b);
          cssVariables.push({ name: propName, hex });
        }
      }
    }
  }

  // Use frequency >= 2 for sites with CSS variables (they tend to have more unique colors)
  // cssVariables was collected above — use its length, not style.length (which checks inline
  // styles only and is always 0 on sites that define variables via stylesheets).
  const minFreq = cssVariables.length > 5 ? 2 : 3;
  clusters = clusters.filter(c => c.freq >= minFreq);
  clusters.sort((a, b) => b.freq - a.freq);
  clusters = clusters.slice(0, 20);

  // --- 5. Tag Contexts ---
  clusters = clusters.map(c => {
    const tags = [];
    const { background, text, border } = c.contexts;
    const maxContext = Math.max(background, text, border);
    
    if (maxContext > 0) {
      if (background === maxContext) tags.push("background");
      else if (text === maxContext) tags.push("text");
      else if (border === maxContext) tags.push("border");
    }

    // Heuristic for brand / semantic: high chroma (saturation)
    const chroma = Math.sqrt(c.lab[1] * c.lab[1] + c.lab[2] * c.lab[2]);
    if (chroma > 30) {
      if (c.freq > 10) tags.push("brand");
      else tags.push("semantic");
    }

    return {
      hex: c.hex,
      frequency: c.freq,
      contexts: tags,
      cssVarNames: []
    };
  });

  // --- 6. Extract CSS Variables ---
  // Map pre-collected cssVariables to clusters if exact hex match
  for (const cssVar of cssVariables) {
    for (const cluster of clusters) {
      if (cluster.hex === cssVar.hex && !cluster.cssVarNames.includes(cssVar.name)) {
        cluster.cssVarNames.push(cssVar.name);
      }
    }
  }

  // --- 7. Detect Light/Dark Theme ---
  let isLightTheme = false;
  try {
    const bodyBg = window.getComputedStyle(document.body).getPropertyValue('background-color');
    const htmlBg = window.getComputedStyle(document.documentElement).getPropertyValue('background-color');
    const bgToCheck = parseComputedColor(bodyBg) || parseComputedColor(htmlBg);
    if (bgToCheck) {
      // Calculate perceived luminance — luminance >= 0.5 means a light background
      const luminance = (0.299 * bgToCheck.r + 0.587 * bgToCheck.g + 0.114 * bgToCheck.b) / 255;
      isLightTheme = luminance >= 0.5;
    }
  } catch (_) {}

  return { clusters, cssVariables, gradients, isLightTheme };
}
