import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeEntities, parseRss, stripHtml } from '../server/lib/rss.js';

test('decodeEntities handles named, decimal and hex entities', () => {
  assert.equal(decodeEntities('Tom &amp; Jerry &mdash; &#8220;Fun&#8221; &#x27;n&#x27; &#39;stuff&#39;'), 'Tom & Jerry \u2014 \u201cFun\u201d \'n\' \'stuff\'');
  assert.equal(decodeEntities('&unknown; stays'), '&unknown; stays');
});

test('stripHtml removes tags and decodes entities', () => {
  assert.equal(stripHtml('<p>Hello <b>world</b></p><script>evil()</script> &amp; more'), 'Hello world & more');
});

test('parseRss reads RSS items including CDATA and Google News publisher urls', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0"><channel><title>Test</title>
    <item>
      <title><![CDATA[Digital marketing trends for 2026 - Example News]]></title>
      <link>https://news.google.com/rss/articles/abc123?oc=5</link>
      <description><![CDATA[<a href="https://example.com">Digital marketing trends for 2026</a>&nbsp;Example News]]></description>
      <pubDate>Mon, 14 Dec 2026 19:00:08 GMT</pubDate>
      <source url="https://www.example.com">Example News</source>
    </item>
    <item>
      <title>Second &amp; last item</title>
      <link>https://example.org/second</link>
      <description>Plain description</description>
      <pubDate>Sun, 13 Dec 2026 10:00:00 GMT</pubDate>
    </item>
  </channel></rss>`;

  const items = parseRss(xml);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Digital marketing trends for 2026 - Example News');
  assert.equal(items[0].description, 'Digital marketing trends for 2026 Example News');
  assert.equal(items[0].source, 'Example News');
  assert.equal(items[0].sourceUrl, 'https://www.example.com');
  assert.equal(items[0].link, 'https://news.google.com/rss/articles/abc123?oc=5');
  assert.equal(items[1].title, 'Second & last item');
  assert.equal(items[1].source, '');
  assert.equal(items[1].sourceUrl, '');
});

test('parseRss supports Atom entries and rejects non-feed bodies', () => {
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom">
    <entry><title>Atom entry</title><link href="https://example.net/post" /><summary>Summary text</summary><updated>2026-12-14T10:00:00Z</updated></entry>
  </feed>`;
  const items = parseRss(atom);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Atom entry');
  assert.equal(items[0].link, 'https://example.net/post');
  assert.equal(items[0].pubDate, '2026-12-14T10:00:00Z');

  assert.throws(() => parseRss('<html><body>Not a feed</body></html>'), /Not an RSS document/);
  assert.throws(() => parseRss(''), /Empty feed/);
});
