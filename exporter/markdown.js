/**
 * Peel — exporter/markdown.js
 * Generates a human-readable design system document in Markdown format.
 */

export function generateMarkdown(data) {
  const lines = [];
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  // ── Header ───────────────────────────────────────────────────────
  lines.push(`# ${data.site?.name || 'Untitled'} — Design System`);
  lines.push(`> Extracted by Peel · ${today} · ${data.site?.url || ''}`);
  lines.push('');
  lines.push('---');
  lines.push('');

  // ── Design Personality ───────────────────────────────────────────
  if (data.site?.designPersonality) {
    lines.push('## Design Personality');
    lines.push(data.site.designPersonality);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // ── Colors ───────────────────────────────────────────────────────
  const colorGroups = [
    { key: 'brand',       label: 'Brand' },
    { key: 'backgrounds', label: 'Backgrounds' },
    { key: 'text',        label: 'Text' },
    { key: 'borders',     label: 'Borders' },
    { key: 'semantic',    label: 'Semantic' }
  ];

  const hasColors = colorGroups.some(g => data.colors?.[g.key]?.length > 0);
  const hasGradients = data.colors?.gradients?.length > 0;
  if (hasColors || hasGradients) {
    lines.push('## Colors');
    lines.push('');

    for (const { key, label } of colorGroups) {
      const items = data.colors?.[key];
      if (!items || items.length === 0) continue;

      lines.push(`### ${label}`);
      lines.push('| Token | Hex | Usage |');
      lines.push('|---|---|---|');
      for (const item of items) {
        lines.push(`| ${esc(item.token)} | ${esc(item.hex)} | ${esc(item.usage)} |`);
      }
      lines.push('');
    }

    if (hasGradients) {
      lines.push('### Gradients');
      lines.push('| Token | Value | Usage |');
      lines.push('|---|---|---|');
      for (const grad of data.colors.gradients) {
        lines.push(`| ${esc(grad.token)} | ${esc(grad.value)} | ${esc(grad.usage)} |`);
      }
      lines.push('');
    }

    lines.push('---');
    lines.push('');
  }

  // ── Typography ───────────────────────────────────────────────────
  const typo = data.typography;
  if (typo) {
    lines.push('## Typography');
    lines.push('');

    if (typo.primaryFont?.name) {
      lines.push(`**Primary Font:** ${typo.primaryFont.name} (${typo.primaryFont.fallback || ''})`);
      if (typo.primaryFont.reasoning) {
        lines.push(`*${typo.primaryFont.reasoning}*`);
      }
      lines.push('');
    }

    if (typo.secondaryFont?.name) {
      lines.push(`**Secondary Font:** ${typo.secondaryFont.name} (${typo.secondaryFont.fallback || ''})`);
      if (typo.secondaryFont.reasoning) {
        lines.push(`*${typo.secondaryFont.reasoning}*`);
      }
      lines.push('');
    }

    if (typo.scale?.length > 0) {
      lines.push('### Type Scale');
      lines.push('| Token | Size | Weight | Line Height | Usage |');
      lines.push('|---|---|---|---|---|');
      for (const step of typo.scale) {
        lines.push(`| ${esc(step.token)} | ${esc(step.size)} | ${esc(step.weight)} | ${esc(step.lineHeight)} | ${esc(step.usage)} |`);
      }
      lines.push('');
    }

    lines.push('---');
    lines.push('');
  }

  // ── Spacing ──────────────────────────────────────────────────────
  const spacing = data.spacing;
  if (spacing) {
    lines.push('## Spacing System');
    lines.push('');
    lines.push(`**Base Unit:** ${spacing.unitLabel || `${spacing.baseUnit}px`}`);
    lines.push('');

    if (spacing.scale?.length > 0) {
      lines.push('| Token | Value | Usage |');
      lines.push('|---|---|---|');
      for (const step of spacing.scale) {
        lines.push(`| ${esc(step.token)} | ${esc(step.value)} | ${esc(step.usage)} |`);
      }
      lines.push('');
    }

    lines.push('---');
    lines.push('');
  }

  // ── Effects ──────────────────────────────────────────────────────
  const effects = data.effects;
  if (effects) {
    const hasRadii   = effects.borderRadius?.length > 0;
    const hasShadows = effects.shadows?.length > 0;

    if (hasRadii || hasShadows) {
      lines.push('## Effects');
      lines.push('');

      if (hasRadii) {
        lines.push('### Border Radius');
        lines.push('| Token | Value | Usage |');
        lines.push('|---|---|---|');
        for (const item of effects.borderRadius) {
          lines.push(`| ${esc(item.token)} | ${esc(item.value)} | ${esc(item.usage)} |`);
        }
        lines.push('');
      }

      if (hasShadows) {
        lines.push('### Shadows');
        lines.push('| Token | Value | Usage |');
        lines.push('|---|---|---|');
        for (const item of effects.shadows) {
          lines.push(`| ${esc(item.token)} | ${esc(item.value)} | ${esc(item.usage)} |`);
        }
        lines.push('');
      }

      lines.push('---');
      lines.push('');
    }
  }

  // ── Components ───────────────────────────────────────────────────
  const components = data.components;
  if (components) {
    const hasDetected = components.detected?.length > 0;
    const hasPatterns = components.patterns?.length > 0;
    if (hasDetected || hasPatterns) {
      lines.push('## Components');
      lines.push('');
      if (hasDetected) {
        lines.push('**Detected:** ' + components.detected.join(', '));
        lines.push('');
      }
      if (hasPatterns) {
        lines.push('### Patterns');
        for (const p of components.patterns) {
          lines.push('- ' + esc(String(p)));
        }
        lines.push('');
      }
      lines.push('---');
      lines.push('');
    }
  }

  // ── Design Decisions ─────────────────────────────────────────────
  if (data.designDecisions?.length > 0) {
    lines.push('## Design Decisions');
    lines.push('');
    for (const decision of data.designDecisions) {
      lines.push(`- ${decision}`);
    }
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // ── Footer ───────────────────────────────────────────────────────
  lines.push('*Generated by Peel*');

  return lines.join('\n');
}

/**
 * Escapes pipe characters in table cells to prevent broken Markdown tables.
 * @param {string|number|undefined} val
 */
function esc(val) {
  if (val === undefined || val === null) return '';
  return String(val).replace(/\|/g, '\\|');
}
