/** Minimal, dependency-free RSS/Atom reader for Bing RSS and Google News RSS feeds. */

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  ndash: '\u2013',
  mdash: '\u2014',
  hellip: '\u2026',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  laquo: '\u00ab',
  raquo: '\u00bb',
  copy: '\u00a9',
  reg: '\u00ae',
  trade: '\u2122',
  deg: '\u00b0',
  middot: '\u00b7',
  bull: '\u2022',
  euro: '\u20ac',
  pound: '\u00a3',
  yen: '\u00a5',
  cent: '\u00a2',
  times: '\u00d7',
  divide: '\u00f7',
  frac12: '\u00bd',
  sup2: '\u00b2',
  sup3: '\u00b3',
  rarr: '\u2192',
  larr: '\u2190',
  uarr: '\u2191',
  darr: '\u2193',
  harr: '\u2194',
  shy: '',
  zwnj: '',
  zwj: '',
  eacute: '\u00e9',
  egrave: '\u00e8',
  agrave: '\u00e0',
  ccedil: '\u00e7',
  uuml: '\u00fc',
  ouml: '\u00f6',
  auml: '\u00e4',
  szlig: '\u00df',
  ntilde: '\u00f1',
  iexcl: '\u00a1',
  iquest: '\u00bf',
};

export function decodeEntities(input) {
  return String(input || '').replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (match, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return '';
      try {
        return String.fromCodePoint(code);
      } catch {
        return '';
      }
    }
    const value = NAMED_ENTITIES[body] ?? NAMED_ENTITIES[body.toLowerCase()];
    return value !== undefined ? value : match;
  });
}

/** Strip HTML tags, decode entities and collapse whitespace. */
export function stripHtml(input) {
  return decodeEntities(
    String(input || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanField(block, tag) {
  const match = block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  if (!match) return '';
  const raw = match[1].trim().replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1');
  return decodeEntities(raw).trim();
}

function textField(block, tag) {
  return stripHtml(cleanField(block, tag));
}

/** Reads <source url="https://publisher.example">Publisher Name</source> (Google News style). */
function sourceField(block) {
  const match = block.match(/<source\b([^>]*)>([\s\S]*?)<\/source>/i);
  if (!match) return { source: '', sourceUrl: '' };
  const urlMatch = match[1].match(/\burl=["']([^"']+)["']/i);
  const rawUrl = urlMatch ? urlMatch[1].trim().replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1') : '';
  let sourceUrl = '';
  try {
    sourceUrl = rawUrl ? new URL(decodeEntities(rawUrl)).origin : '';
  } catch {
    sourceUrl = '';
  }
  return { source: textField(block, 'source'), sourceUrl };
}

/**
 * Parse an RSS or Atom document into a list of items.
 * Items: { title, link, description, pubDate, source }. Throws if the body is not a feed.
 */
export function parseRss(xml) {
  const body = String(xml || '').trim();
  if (!body) throw new Error('Empty feed');
  if (!body.includes('<rss') && !body.includes('<feed') && !body.startsWith('<?xml')) {
    throw new Error('Not an RSS document');
  }

  let blocks = Array.from(body.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi), (match) => match[1]);
  const isAtom = blocks.length === 0 && body.includes('<feed');
  if (isAtom) {
    blocks = Array.from(body.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi), (match) => match[1]);
  }

  const items = [];
  for (const block of blocks) {
    const title = textField(block, 'title');
    if (!title) continue;

    let link = cleanField(block, 'link');
    if (!link) {
      const href = block.match(/<link\b[^>]*href=["']([^"']+)["']/i);
      link = href ? decodeEntities(href[1]) : '';
    }
    // Atom entries sometimes wrap the URL in CDATA inside <link>...</link>
    link = link.trim();

    const { source, sourceUrl } = sourceField(block);
    items.push({
      title,
      link,
      description: textField(block, 'description') || textField(block, 'summary') || textField(block, 'content'),
      pubDate: textField(block, 'pubDate') || textField(block, 'published') || textField(block, 'updated'),
      source,
      sourceUrl,
    });
  }
  return items;
}
