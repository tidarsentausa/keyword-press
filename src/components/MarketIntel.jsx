import { useEffect, useRef, useState } from 'react';
import { BoltIcon, ChartIcon, FlameIcon, GemIcon, PineIcon, SpinnerIcon } from './icons.jsx';

function opportunityInfo(level) {
  if (level === 'high') return { label: 'High opportunity', className: 'badge badge-mint' };
  if (level === 'medium') return { label: 'Medium opportunity', className: 'badge badge-yellow' };
  return { label: 'Competitive', className: 'badge badge-neutral' };
}

function PatternBar({ label, value, colorClass }) {
  return (
    <div className="pattern-row">
      <span className="pattern-label">{label}</span>
      <div className="pattern-track">
        <div className={`pattern-fill ${colorClass}`} style={{ width: `${Math.min(Math.max(value || 0, 0), 100)}%` }} />
      </div>
      <span className="pattern-value">{value || 0}%</span>
    </div>
  );
}

export default function MarketIntel({ config, contextData, setContextData }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestRef = useRef(0);

  // Invalidate any in-flight request when the seed or settings change, or when this panel unmounts
  // (a new search clears results), so stale market data never lands on a newer search.
  useEffect(() => {
    return () => {
      requestRef.current += 1;
      setLoading(false);
      setError('');
    };
  }, [config.seed, config.language, config.country]);

  const fetchIntel = async () => {
    if (!config.seed.trim() || loading) return;
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        q: config.seed,
        lang: config.language,
        country: config.country,
      });
      const response = await fetch(`/api/market?${params.toString()}`, { headers: { Accept: 'application/json' } });
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      if (requestId !== requestRef.current) return;
      if (!response.ok || !data) throw new Error(data?.error || 'Unable to fetch market data.');
      setContextData(data);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setError(err?.message || 'Unable to fetch market data.');
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  };

  const trend = contextData?.trend;
  const serp = contextData?.serpAnalysis;
  const opp = opportunityInfo(serp?.opportunityLevel);

  return (
    <section className="panel intel-panel" data-impeccable-ignore="hard-offset-shadow" aria-label="Market intelligence">
      <div className="intel-head">
        <div>
          <h2 className="panel-title">
            <ChartIcon className="icon" /> Market intelligence
          </h2>
          <p className="panel-subtitle">Live Google News coverage for your seed: trend, context keywords and sources.</p>
        </div>
        {contextData && (
          <button type="button" className="btn btn-xs btn-ghost" onClick={fetchIntel} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        )}
      </div>

      {!contextData && (
        <button type="button" className="btn btn-primary btn-block" onClick={fetchIntel} disabled={loading}>
          {loading ? (
            <>
              <SpinnerIcon className="icon icon-sm spin" /> Fetching…
            </>
          ) : (
            <>
              <BoltIcon className="icon icon-sm" /> Fetch market intel
            </>
          )}
        </button>
      )}

      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}

      {contextData && (
        <div className="intel-content">
          <div className="trend-row">
            <span className="field-label">Topic trend</span>
            {trend === 'trending' ? (
              <span className="trend trend-hot">
                <FlameIcon className="icon icon-sm" /> Trending now
              </span>
            ) : trend === 'evergreen' ? (
              <span className="trend trend-green">
                <PineIcon className="icon icon-sm" /> Evergreen coverage
              </span>
            ) : (
              <span className="trend trend-neutral">Neutral</span>
            )}
          </div>

          {serp && (
            <div className="dna-block">
              <div className="dna-head">
                <h3 className="block-title">Coverage DNA</h3>
                <span className={opp.className}>{opp.label}</span>
              </div>

              {serp.easyWins?.length > 0 && (
                <p className="easy-wins">
                  <GemIcon className="icon icon-sm easy-wins-icon" />
                  <span>
                    <strong>Easy wins:</strong> {serp.easyWins.join(', ')} {serp.easyWins.length === 1 ? 'is' : 'are'} in
                    the coverage.
                  </span>
                </p>
              )}

              <div className="pattern-bars">
                <PatternBar label="Listicles" value={serp.titlePatterns?.isListicle} colorClass="is-blue" />
                <PatternBar label="How-to guides" value={serp.titlePatterns?.isGuide} colorClass="is-coral" />
                <PatternBar label="Year in title" value={serp.titlePatterns?.useYear} colorClass="is-ink" />
              </div>
            </div>
          )}

          {contextData.lsiKeywords?.length > 0 && (
            <div className="intel-block">
              <h3 className="field-label">Context keywords</h3>
              <div className="chip-wrap">
                {contextData.lsiKeywords.map((entry) => (
                  <span key={entry.word} className="data-chip" title={`${entry.count} mentions`}>
                    {entry.word}
                  </span>
                ))}
              </div>
            </div>
          )}

          {contextData.competitors?.length > 0 && (
            <div className="intel-block">
              <h3 className="field-label">Top sources</h3>
              <ul className="competitor-list">
                {contextData.competitors.map((competitor) => (
                  <li key={competitor.domain}>
                    <span>{competitor.domain}</span>
                    <span className="competitor-count">{competitor.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {contextData.sources && (
            <p className="intel-footnote">
              Scanned {contextData.sources.news} news items
              {contextData.sources.web > 0 ? ` and ${contextData.sources.web} web results` : ''}.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
