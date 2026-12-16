import ShareButtons from './ShareButtons.jsx';
import { PressMarkIcon } from './icons.jsx';

export default function Footer({ onOpenLegal }) {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <span className="brand-mark brand-mark-footer" aria-hidden="true">
            <PressMarkIcon className="icon" />
          </span>
          <div>
            <p className="footer-wordmark">Keyword Press</p>
            <p className="footer-tagline">Long-tail keyword research from live autocomplete. Free and self-hostable.</p>
          </div>
        </div>

        <div className="footer-side">
          <div className="footer-links">
            <button type="button" className="footer-link" onClick={() => onOpenLegal('privacy')}>
              Privacy
            </button>
            <button type="button" className="footer-link" onClick={() => onOpenLegal('terms')}>
              Terms
            </button>
            <a className="footer-link" href="#top">
              Back to top
            </a>
          </div>
          <nav className="footer-partners" aria-label="Partners">
            <span className="footer-partners-label">Partners</span>
            <a className="footer-link" href="https://urbanidea.id" target="_blank" rel="noopener">
              UrbanIdea.id
            </a>
            <a className="footer-link" href="https://essentialgear.id" target="_blank" rel="noopener">
              EssentialGear.id
            </a>
          </nav>
          <ShareButtons layout="footer" />
        </div>
      </div>
    </footer>
  );
}
