function extractSpacing(elements) {
  const rootFontSize = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
  const properties = [
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'gap', 'row-gap', 'column-gap'
  ];

  const freqMap = {};
  let totalValues = 0;

  for (const el of elements) {
    const style = window.getComputedStyle(el);
    for (const prop of properties) {
      const val = style.getPropertyValue(prop);
      if (val && val.endsWith('px')) {
        const pxFloat = parseFloat(val);
        if (!isNaN(pxFloat)) {
          // Round to nearest integer as required
          const px = Math.round(pxFloat);
          if (px > 0 && px <= 200) {
            freqMap[px] = (freqMap[px] || 0) + 1;
            totalValues++;
          }
        }
      }
    }
  }

  const candidates = [2, 4, 8, 10, 16];
  let bestCandidate = 8;
  let maxScore = -1;

  if (totalValues > 0) {
    for (const C of candidates) {
      let score = 0;
      for (const pxStr in freqMap) {
        const px = parseInt(pxStr, 10);
        if (px % C === 0) {
          score += freqMap[pxStr];
        }
      }
      
      if (score > maxScore) {
        maxScore = score;
        bestCandidate = C;
      } else if (score === maxScore && score > 0) {
        // Break ties by preferring the SMALLER base unit — a 4px base that fits equally
        // well is more precise than an 8px base that also fits.
        bestCandidate = Math.min(bestCandidate, C);
      }
    }
  }

  // Fallback if no values matched any candidate perfectly
  if (maxScore <= 0) {
    bestCandidate = 8;
    maxScore = 0;
  }

  const baseUnit = bestCandidate;
  const matchRatio = totalValues > 0 ? maxScore / totalValues : 0;
  
  let confidence = "low";
  if (matchRatio > 0.7) {
    confidence = "high";
  } else if (matchRatio > 0.4) {
    confidence = "medium";
  }

  // Extended multiplier set for deeper spacing scale
  const multipliers = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24];
  const scale = multipliers
    .map(m => ({
      multiplier: m,
      px: m * baseUnit,
      rem: (m * baseUnit / rootFontSize).toFixed(3)
    }))
    .filter(s => s.px <= 200);  // Cap at 200px

  // Include top 20 raw frequency values for the AI to see actual spacing
  const rawTopValues = Object.entries(freqMap)
    .map(([px, freq]) => ({ px: parseInt(px, 10), frequency: freq }))
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 20);

  const cssVariables = [];
  const rootStyles = window.getComputedStyle(document.documentElement);
  const nameRegex = /space|gap|padding|margin|size/i;

  for (let i = 0; i < rootStyles.length; i++) {
    const propName = rootStyles[i];
    if (propName.startsWith('--') && nameRegex.test(propName)) {
      const propValue = rootStyles.getPropertyValue(propName).trim();
      if (propValue.endsWith('px')) {
        cssVariables.push({ name: propName, px: propValue });
      }
    }
  }

  return { baseUnit, confidence, scale, rawTopValues, cssVariables };
}
