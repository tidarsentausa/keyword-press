function slug(value) {
  return String(value || 'keywords')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'keywords';
}

function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Clipboard write with a fallback for non-secure contexts (e.g. plain http on a LAN). */
export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-1000px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  if (!ok) throw new Error('Copy to clipboard failed.');
  return true;
}

/**
 * Builds the CSV export for the currently filtered/sorted results and optional intent filter.
 * Returns { csv, filename, count } or null when nothing matches.
 */
export function buildCsv(results, seed, intentFilter = 'all') {
  const rows = intentFilter === 'all' ? results : results.filter((row) => row.intent === intentFilter);
  if (rows.length === 0) return null;

  const header = 'Keyword,Intent,Source,Relevance,Modifier,WordCount';
  const lines = rows.map((row) =>
    [
      csvCell(row.keyword),
      csvCell(row.intent || 'mixed'),
      csvCell(row.source || ''),
      csvCell(row.relevance || 0),
      csvCell(row.modifier || ''),
      csvCell(String(row.keyword).split(/\s+/).filter(Boolean).length),
    ].join(',')
  );
  const date = new Date().toISOString().slice(0, 10);
  return {
    csv: `\uFEFF${[header, ...lines].join('\n')}`,
    filename: `keyword-research_${slug(seed)}_${intentFilter}_${date}.csv`,
    count: rows.length,
  };
}

/** Triggers a CSV download. Returns the number of exported rows, or 0 when nothing matched. */
export function downloadCsv(results, seed, intentFilter = 'all') {
  const built = buildCsv(results, seed, intentFilter);
  if (!built) return 0;
  triggerDownload(new Blob([built.csv], { type: 'text/csv;charset=utf-8;' }), built.filename);
  return built.count;
}

/** Formats keywords for the clipboard in one of: broad | exact | phrase | hashtags. */
export function formatForClipboard(results, format) {
  const keywords = results.map((row) => row.keyword);
  switch (format) {
    case 'exact':
      return keywords.map((keyword) => `[${keyword}]`).join('\n');
    case 'phrase':
      return keywords.map((keyword) => `"${keyword}"`).join('\n');
    case 'hashtags':
      return keywords.map((keyword) => `#${keyword.replace(/\s+/g, '')}`).join(' ');
    case 'broad':
    default:
      return keywords.join('\n');
  }
}

export function saveProjectFile(project) {
  const json = JSON.stringify(project, null, 2);
  const filename = `project-${slug(project.config?.seed)}-${Date.now()}.json`;
  triggerDownload(new Blob([json], { type: 'application/json' }), filename);
}

/** Reads and validates a saved project JSON file. Throws an Error with a readable message on failure. */
export async function readProjectFile(file) {
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('Failed to load project file: it is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || !parsed.config || !Array.isArray(parsed.results)) {
    throw new Error('Failed to load project file: invalid project structure.');
  }
  return parsed;
}
