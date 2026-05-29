function extractComponents(elements) {
  const STYLE_PROPS = [
    'background-color', 'color', 'border', 'border-radius', 'padding',
    'font-size', 'font-weight', 'box-shadow', 'display', 'gap'
  ];

  function captureStyles(el) {
    const style = window.getComputedStyle(el);
    const styles = {};
    for (const prop of STYLE_PROPS) {
      styles[prop] = style.getPropertyValue(prop);
    }
    return styles;
  }

  function snapshot(el) {
    return {
      tagName: el.tagName,
      text: (el.innerText || '').slice(0, 50),
      styles: captureStyles(el)
    };
  }

  function isVisible(el) {
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  }

  // ── Buttons ──────────────────────────────────────────────────
  const buttons = [];
  for (const el of elements) {
    if (buttons.length >= 3) break;
    const tag = el.tagName;
    const role = el.getAttribute('role');
    const cls = (el.className && typeof el.className === 'string') ? el.className.toLowerCase() : '';

    const isButton =
      tag === 'BUTTON' ||
      role === 'button' ||
      (tag === 'A' && (cls.includes('btn') || cls.includes('button')));

    if (!isButton) continue;
    if (!isVisible(el)) continue;
    if ((el.innerText || '').trim().length === 0) continue;

    buttons.push(snapshot(el));
  }

  // ── Inputs ───────────────────────────────────────────────────
  const inputs = [];
  const textInputTypes = new Set(['text', 'email', 'search', 'password', '']); // empty = default (text)
  for (const el of elements) {
    if (inputs.length >= 3) break;
    const tag = el.tagName;

    if (tag === 'TEXTAREA') {
      inputs.push(snapshot(el));
      continue;
    }

    if (tag === 'INPUT') {
      const type = (el.getAttribute('type') || '').toLowerCase();
      if (type === 'hidden') continue;
      if (textInputTypes.has(type)) {
        inputs.push(snapshot(el));
      }
    }
  }

  // ── Cards ────────────────────────────────────────────────────
  const cardCandidates = [];
  for (const el of elements) {
    if (el.tagName !== 'DIV') continue;
    const style = window.getComputedStyle(el);

    const shadow = style.getPropertyValue('box-shadow');
    if (!shadow || shadow === 'none') continue;

    const radius = parseFloat(style.getPropertyValue('border-radius'));
    if (!radius || radius <= 0) continue;

    const width = parseFloat(style.getPropertyValue('width'));
    if (!width || width <= 150) continue;

    const childCount = el.children.length;
    if (childCount <= 2) continue;

    cardCandidates.push({ el, childCount });
  }

  cardCandidates.sort((a, b) => b.childCount - a.childCount);
  const cards = cardCandidates.slice(0, 3).map(c => snapshot(c.el));

  // ── Navbars ──────────────────────────────────────────────────
  const navbars = [];
  for (const el of elements) {
    if (navbars.length >= 1) break;
    const tag = el.tagName;
    const role = el.getAttribute('role');

    const isNavbar =
      tag === 'NAV' ||
      tag === 'HEADER' ||
      ((tag === 'DIV' || tag === 'UL') && role === 'navigation');

    if (isNavbar) {
      navbars.push(snapshot(el));
    }
  }

  return { buttons, inputs, cards, navbars };
}
