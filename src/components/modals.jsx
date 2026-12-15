import { useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import { InfoIcon } from './icons.jsx';
import { copyToClipboard } from '../lib/export.js';

/** Mock Google result preview that shows how a title and description using the keyword could look. */
export function SerpPreviewModal({ keyword, onClose }) {
  const year = new Date().getFullYear();
  const title = `The Ultimate Guide to ${keyword} in ${year}`;
  const description = `Discover everything you need to know about ${keyword}. This guide covers expert tips, pricing and reviews to help you choose well.`;
  const slug = keyword.replace(/\s+/g, '-').toLowerCase();
  const tip = `SEO tip: include "${keyword}" in your title tag (under 60 characters) and meta description to improve click-through.`;

  // Bold every occurrence of the keyword inside the description without using raw HTML.
  const descriptionParts = useMemo(() => {
    if (!keyword) return [description];
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return description.split(new RegExp(`(${escaped})`, 'gi'));
  }, [description, keyword]);

  return (
    <Modal onClose={onClose} size="md" label={`Search result preview for ${keyword}`}>
      <div className="modal-head">
        <h2 className="modal-title">Search result preview</h2>
      </div>

      <div className="serp-preview" aria-label="Simulated search result">
        <div className="serp-site">
          <div className="serp-favicon" aria-hidden="true">W</div>
          <div className="serp-site-text">
            <span className="serp-site-name">Your Website Name</span>
            <span className="serp-site-url">https://yourwebsite.com › blog › {slug}</span>
          </div>
        </div>
        <h3 className="serp-title">{title}</h3>
        <p className="serp-desc">
          {descriptionParts.map((part, index) =>
            part.toLowerCase() === keyword.toLowerCase() ? <b key={index}>{part}</b> : <span key={index}>{part}</span>
          )}
        </p>
      </div>

      <div className="serp-tip">
        <InfoIcon className="icon icon-sm" />
        <p>{tip}</p>
      </div>
    </Modal>
  );
}

/** Generic titled text modal (negative keyword list, bulk allintitle links, legal pages). */
export function TextModal({ title, onClose, children, size = 'md' }) {
  return (
    <Modal onClose={onClose} size={size} label={title}>
      <div className="modal-head">
        <h2 className="modal-title">{title}</h2>
      </div>
      <div className="modal-body">{children}</div>
    </Modal>
  );
}

/** Modal listing selected keywords as a copyable negative keyword list. */
export function NegativeListModal({ keywords, onClose }) {
  const [copied, setCopied] = useState(false);
  const text = keywords.join('\n');

  const handleCopy = async () => {
    try {
      await copyToClipboard(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <TextModal title="Negative keyword list" onClose={onClose}>
      <p className="modal-copy">Paste these into your Google Ads negative keyword list.</p>
      <textarea className="negative-textarea" readOnly value={text} rows={10} onFocus={(event) => event.target.select()} />
      <button type="button" className="btn btn-primary btn-block" onClick={handleCopy}>
        {copied ? 'Copied' : `Copy ${keywords.length} keywords`}
      </button>
    </TextModal>
  );
}

/** Modal with bulk allintitle Google links for selected (or top 100) keywords. */
export function AllintitleModal({ keywords, onClose }) {
  return (
    <TextModal title="Bulk allintitle checks" onClose={onClose} size="lg">
      <p className="modal-copy">Each link opens a Google search for pages that carry the keyword in their title.</p>
      <div className="allintitle-grid">
        {keywords.map((keyword) => (
          <a
            key={keyword}
            href={`https://www.google.com/search?q=allintitle:"${encodeURIComponent(keyword)}"`}
            target="_blank"
            rel="noopener noreferrer"
            className="allintitle-link"
            data-impeccable-ignore="hard-offset-shadow"
            title={keyword}
          >
            allintitle:&quot;{keyword}&quot;
          </a>
        ))}
      </div>
    </TextModal>
  );
}

/** Privacy Policy and Terms of Service modal shown from the footer. */
export function LegalModal({ type, onClose }) {
  const isPrivacy = type === 'privacy';
  return (
    <TextModal title={isPrivacy ? 'Privacy policy' : 'Terms of service'} onClose={onClose} size="md">
      <div className="legal-copy">
        {isPrivacy ? (
          <>
            <h3>1. What is collected</h3>
            <p>
              Keyword Press has no accounts and does not ask for names, email addresses or other personal details.
              Keywords are sent to this site&apos;s server only to query public autocomplete and news endpoints on
              your behalf.
            </p>
            <h3>2. What stays on your device</h3>
            <p>
              Search history, saved settings and projects live in your browser&apos;s local storage or in files you
              export. They are not uploaded anywhere. Clearing site data removes them.
            </p>
            <h3>3. Server logs and caches</h3>
            <p>
              The server keeps short-lived in-memory caches of upstream responses and counts requests per IP address
              for rate limiting. Request logs record method, path, status and timing, not your seed keywords.
            </p>
            <h3>4. Cookies and third parties</h3>
            <p>
              No analytics or advertising cookies are set. Outbound links such as Google allintitle checks and social
              share windows lead to third-party services with their own policies.
            </p>
          </>
        ) : (
          <>
            <h3>1. Using the service</h3>
            <p>
              Keyword Press is a free keyword research tool provided as is. By using it you agree not to abuse the
              server, bypass rate limits, or run automated traffic that gets in the way of other users.
            </p>
            <h3>2. Where the data comes from</h3>
            <p>
              Results come from third-party autocomplete and news feeds. Intent labels, scores, trend signals and
              market summaries are heuristics, not guarantees of search volume, ranking difficulty or traffic.
            </p>
            <h3>3. Third-party services</h3>
            <p>
              Autocomplete and news data are requested from services run by Google, Microsoft and Wikimedia. Your
              use of those services remains subject to their own terms.
            </p>
            <h3>4. Liability</h3>
            <p>
              The tool is provided without warranties of accuracy or availability. To the extent permitted by law,
              its maintainers are not liable for losses that come from using it or from downtime.
            </p>
          </>
        )}
      </div>
    </TextModal>
  );
}
