import { useMemo } from 'react';
import { getIntentProfile, getNgrams, getTopicCloud } from '../lib/analysis.js';

export function TopicCloud({ results, language }) {
  const topics = useMemo(() => getTopicCloud(results, language, 20), [results, language]);
  if (topics.length === 0) return null;

  const max = topics[0].count || 1;
  const min = topics[topics.length - 1].count || 1;
  const sizeFor = (count) => (max === min ? 18 : 14 + ((count - min) / (max - min)) * 16);

  return (
    <section className="panel analysis-panel" data-impeccable-ignore="hard-offset-shadow" aria-label="Topic cloud">
      <h2 className="panel-title">Topic cloud</h2>
      <div className="topic-cloud">
        {topics.map((topic, index) => (
          <span
            key={topic.word}
            className={`topic-word ${index < 5 ? 'is-lead' : ''}`}
            style={{ fontSize: `${sizeFor(topic.count)}px` }}
            title={`${topic.count} mentions in ${topic.percentage}% of keywords`}
          >
            {topic.word}
          </span>
        ))}
      </div>
    </section>
  );
}

export function NgramTopics({ results, language }) {
  const ngrams = useMemo(() => getNgrams(results, language, 12), [results, language]);
  if (ngrams.length === 0) return null;
  const top = ngrams[0].count || 1;

  return (
    <section className="panel analysis-panel" data-impeccable-ignore="hard-offset-shadow" aria-label="Common phrases">
      <h2 className="panel-title">Common phrases</h2>
      <ul className="ngram-list">
        {ngrams.map((entry) => (
          <li key={entry.phrase} className="ngram-row">
            <span className="ngram-phrase">{entry.phrase}</span>
            <div className="ngram-meter">
              <div className="ngram-track">
                <div className="ngram-fill" style={{ width: `${Math.min((entry.count / top) * 100, 100)}%` }} />
              </div>
              <span className="ngram-count">{entry.count}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const INTENT_COLORS = {
  commercial: 'is-blue',
  informational: 'is-mint',
  transactional: 'is-coral',
  navigational: 'is-orange',
  mixed: 'is-neutral',
};

export function IntentProfile({ results }) {
  const profile = useMemo(() => getIntentProfile(results), [results]);
  const total = results.length || 1;
  if (profile.length === 0) return null;

  return (
    <section className="panel analysis-panel" data-impeccable-ignore="hard-offset-shadow" aria-label="Intent distribution">
      <h2 className="panel-title">Intent distribution</h2>
      <div className="intent-profile">
        {profile.map((entry) => {
          const percentage = Math.round((entry.count / total) * 100);
          return (
            <div key={entry.type} className="intent-row">
              <div className="intent-row-head">
                <span className="intent-name">{entry.type}</span>
                <span className="intent-percent">{percentage}%</span>
              </div>
              <div className="intent-track">
                <div
                  className={`intent-fill ${INTENT_COLORS[entry.type] || 'is-neutral'}`}
                  style={{ width: `${(entry.count / total) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
