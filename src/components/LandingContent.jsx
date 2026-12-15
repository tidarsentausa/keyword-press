import { useState } from 'react';
import { ChevronDownIcon } from './icons.jsx';

const STEPS = [
  {
    n: '01',
    title: 'Set the run',
    body: 'Pick a source, mode, language and region. Add * anywhere in the seed to expand it across the alphabet.',
  },
  {
    n: '02',
    title: 'Run the sheet',
    body: 'Autocomplete is queried letter by letter, plus questions, comparisons or recursive follow-ups. Results stream in live.',
  },
  {
    n: '03',
    title: 'Cut what matters',
    body: 'Filter, sort by intent or score, preview search snippets, build negative lists and export the CSV.',
  },
];

const CAPABILITIES = [
  {
    title: 'Four live sources',
    body: 'Google Web, YouTube, Bing and Wikipedia. No keyword database to license and no invented volume numbers.',
  },
  {
    title: 'Wildcards and recursion',
    body: 'Wildcards in the middle of a phrase, prefix or suffix scans, Questions and Comparison modes, and recursive search capped at 10,000 keywords.',
  },
  {
    title: 'Intent and score',
    body: 'Each keyword gets an intent label and a 0-1400 score built from autocomplete rank, seed coverage, source and length.',
  },
  {
    title: 'Market intelligence',
    body: 'Fetch live Google News coverage for the seed to see topic trend, context keywords, top sources and headline patterns.',
  },
  {
    title: 'Projects and history',
    body: 'Save a run as a JSON file, load it back later, and reopen recent searches from local history.',
  },
  {
    title: 'Exports for the job',
    body: 'CSV by intent, broad, exact, phrase or hashtag clipboard formats, negative keyword lists and bulk allintitle links.',
  },
];

const FAQ_ITEMS = [
  {
    question: 'Where do the keywords come from?',
    answer:
      'From live autocomplete on Google Web, YouTube, Bing and Wikipedia. The tool appends letters, question words or comparison terms to your seed and records what each service suggests. Nothing comes from a stored database.',
  },
  {
    question: 'How does wildcard search work?',
    answer:
      'Put * anywhere in the seed, like best * for dogs. Each character in the language alphabet fills the star in turn, so you get best a for dogs through best 9 for dogs, then the suggestions under each one.',
  },
  {
    question: 'What does the score mean?',
    answer:
      'It is a 0-1400 heuristic, not search volume. It combines how early the suggestion appeared, how much of the seed it contains, its source, its length and whether it matches the seed exactly. Use it to sort, then validate with your own SEO data.',
  },
  {
    question: 'How does market intelligence work?',
    answer:
      'The server fetches Google News coverage for the seed and reads the headlines. Recency gives the trend label, repeated words give context keywords, publisher domains give top sources, and headline patterns give the coverage DNA. If the operator connects a SearXNG instance, web results join the same analysis.',
  },
  {
    question: 'Can I save or move a run?',
    answer:
      'Yes. Save project downloads a JSON file with the settings, keywords, history and market data. Load project restores it. Recent searches also stay in your browser storage.',
  },
  {
    question: 'Are there limits or accounts?',
    answer:
      'No accounts. A single run scans the seed and its modifiers, usually 37 to 72 queries. Recursive runs stop at 10,000 keywords or when you press Stop. Public instances apply fair-use rate limits per IP address.',
  },
];

export default function LandingContent() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="landing">
      <section id="how" className="landing-section scroll-anchor">
        <div className="section-head">
          <h2 className="section-title">How it works</h2>
          <p className="section-lede">Three moves from one seed to a ranked sheet of keywords.</p>
        </div>
        <ol className="steps-grid" data-impeccable-ignore="hard-offset-shadow">
          {STEPS.map((step) => (
            <li key={step.n} className="step-cell">
              <span className="step-number" aria-hidden="true">
                {step.n}
              </span>
              <h3 className="step-title">{step.title}</h3>
              <p className="step-body">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section">
        <div className="section-head">
          <h2 className="section-title">What you get</h2>
        </div>
        <dl className="cap-list">
          {CAPABILITIES.map((item) => (
            <div key={item.title} className="cap-row">
              <dt>{item.title}</dt>
              <dd>{item.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="faq" className="landing-section scroll-anchor">
        <div className="section-head">
          <h2 className="section-title">Questions, answered</h2>
        </div>
        <div className="faq-list" data-impeccable-ignore="hard-offset-shadow">
          {FAQ_ITEMS.map((item, index) => {
            const isOpen = openFaq === index;
            return (
              <div key={item.question} className="faq-item">
                <h3>
                  <button
                    type="button"
                    className="faq-question"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    aria-expanded={isOpen}
                  >
                    <span>{item.question}</span>
                    <ChevronDownIcon className={`icon faq-chevron ${isOpen ? 'is-open' : ''}`} />
                  </button>
                </h3>
                <div className={`faq-answer-wrap ${isOpen ? 'is-open' : ''}`}>
                  <div className="faq-answer">
                    <p>{item.answer}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
