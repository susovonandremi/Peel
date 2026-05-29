(function () {
  'use strict';

  // ── 1. DOM Collection ─────────────────────────────────────────
  function collectElements(root, visited) {
    if (!visited) visited = new WeakSet();
    const elements = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let node = walker.nextNode();

    while (node && elements.length < 3000) {
      elements.push(node);
      if (node.shadowRoot && !visited.has(node.shadowRoot)) {
        visited.add(node.shadowRoot);
        const shadowEls = collectElements(node.shadowRoot, visited);
        for (const el of shadowEls) {
          if (elements.length >= 3000) break;
          elements.push(el);
        }
      }
      node = walker.nextNode();
    }

    return elements;
  }

  // ── 2. Progress Helper ────────────────────────────────────────
  function sendProgress(step) {
    chrome.runtime.sendMessage({ type: 'EXTRACTION_PROGRESS', step });
  }

  // ── 3. Main Extraction ────────────────────────────────────────
  try {
    sendProgress('Scanning DOM elements...');

    const elements = collectElements(document.body);
    sendProgress('Found ' + elements.length + ' elements');

    // ── 3.1 Extract Pseudo-elements for Colors ────────────────────
    const colorElements = [...elements];
    for (const el of elements) {
      for (const pseudo of ['::before', '::after']) {
        const style = window.getComputedStyle(el, pseudo);
        const content = style.getPropertyValue('content');
        if (content && content !== 'none' && content !== 'normal') {
          const mockEl = document.createElement('div');
          mockEl.style.backgroundColor = style.getPropertyValue('background-color');
          mockEl.style.color = style.getPropertyValue('color');
          colorElements.push(mockEl);
        }
      }
    }

    sendProgress('Extracting colors...');
    const colorData = extractColors(colorElements);
    sendProgress('Colors: ' + colorData.clusters.length + ' clusters, ' + colorData.gradients.length + ' gradients');

    sendProgress('Reading CSS variables...');
    // cssVariables already collected inside extractColors from :root

    sendProgress('Extracting typography...');
    const typographyData = extractTypography(elements);
    if (typographyData.fontUrls.length > 0) {
      sendProgress('Fonts: ' + typographyData.fontUrls.length + ' font URLs found');
    }

    sendProgress('Detecting spacing system...');
    const spacingData = extractSpacing(elements);
    sendProgress('Base unit: ' + spacingData.baseUnit + 'px (confidence: ' + spacingData.confidence + ')');

    sendProgress('Extracting shadows and radii...');
    const shadowData = extractShadows(elements);

    sendProgress('Detecting components...');
    const componentData = extractComponents(elements);

    // ── 4. Build rawData ────────────────────────────────────────
    const rawData = {
      url: window.location.href,
      title: document.title,
      meta: {
        extractedAt: Date.now(),
        elementCount: elements.length,
        framework: typographyData.framework,
        hasCSSVariables: colorData.cssVariables.length > 0 || typographyData.cssVariables.length > 0,
        spacingConfidence: spacingData.confidence,
        isLightTheme: colorData.isLightTheme
      },
      colors: {
        clusters: colorData.clusters,
        cssVariables: colorData.cssVariables,
        gradients: colorData.gradients
      },
      typography: {
        primaryFont: typographyData.primaryFont,
        secondaryFont: typographyData.secondaryFont,
        sizes: typographyData.sizes,
        weights: typographyData.weights,
        lineHeights: typographyData.lineHeights,
        cssVariables: typographyData.cssVariables,
        fontUrls: typographyData.fontUrls,
        framework: typographyData.framework
      },
      spacing: {
        baseUnit: spacingData.baseUnit,
        confidence: spacingData.confidence,
        scale: spacingData.scale,
        rawTopValues: spacingData.rawTopValues,
        cssVariables: spacingData.cssVariables
      },
      shadows: {
        boxShadows: shadowData.boxShadows,
        borderRadii: shadowData.borderRadii
      },
      components: {
        buttons: componentData.buttons,
        inputs: componentData.inputs,
        cards: componentData.cards,
        navbars: componentData.navbars
      }
    };

    sendProgress('Done. Ready to Peel.');

    // ── 5. Send rawData to background ──────────────────────────
    chrome.runtime.sendMessage({ type: 'EXTRACTION_DONE', payload: rawData });

  } catch (error) {
    chrome.runtime.sendMessage({ type: 'EXTRACTION_ERROR', message: error.message });
  }

})();
