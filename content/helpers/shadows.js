function extractShadows(elements) {
  const shadowFreq = {};
  const radiusFreq = {};

  for (const el of elements) {
    const style = window.getComputedStyle(el);
    
    // 1. Box Shadows
    const shadow = style.getPropertyValue('box-shadow');
    if (shadow && shadow !== 'none') {
      shadowFreq[shadow] = (shadowFreq[shadow] || 0) + 1;
    }

    // 2. Border Radii
    const radius = style.getPropertyValue('border-radius');
    if (radius && radius !== '0px' && radius !== '0%') {
      const px = parseFloat(radius);
      if (!isNaN(px) && px !== 0) {
        // Skip values above 100px unless they are pill shapes (e.g. 50% or 9999px)
        if (px <= 100 || radius.includes('%') || px >= 999) {
          if (!radiusFreq[radius]) {
            radiusFreq[radius] = { freq: 0, px: px };
          }
          radiusFreq[radius].freq++;
        }
      }
    }
  }

  const boxShadows = Object.keys(shadowFreq)
    .map(value => ({ value, frequency: shadowFreq[value] }))
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 6);

  const borderRadii = Object.keys(radiusFreq)
    .map(value => ({
      px: radiusFreq[value].px,
      value: value,
      frequency: radiusFreq[value].freq
    }))
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 6);

  return { boxShadows, borderRadii };
}
