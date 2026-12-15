import { LANGUAGES, REGIONS, SERVICES } from '../config/locale.js';

export default function SessionStats({ config, results, isRecursive }) {
  const total = results.length;
  const informational = results.filter((row) => row.intent === 'informational').length;
  const serviceLabel = SERVICES.find((service) => service.value === config.service)?.label || config.service;
  const languageLabel = LANGUAGES.find((language) => language.value === config.language)?.label || config.language;
  const regionLabel = REGIONS.find((region) => region.value === config.country)?.label || config.country;
  const modeLabel = config.seed.includes('*')
    ? 'Wildcard'
    : config.mode === 'comparison'
      ? 'Comparison'
      : config.mode === 'questions'
        ? 'Questions'
        : isRecursive
          ? 'Recursive'
          : 'Standard';

  return (
    <section className="panel stats-panel" data-impeccable-ignore="hard-offset-shadow" aria-label="Session data">
      <h2 className="panel-title">Session data</h2>
      <div className="stats-split">
        <div>
          <div className="stat-value">{total.toLocaleString()}</div>
          <div className="stat-label">Keywords found</div>
        </div>
        <div>
          <div className="stat-value">{informational.toLocaleString()}</div>
          <div className="stat-label">Informational intent</div>
        </div>
      </div>
      <dl className="stats-rows">
        <div className="stats-row">
          <dt>Source</dt>
          <dd>{serviceLabel}</dd>
        </div>
        <div className="stats-row">
          <dt>Language</dt>
          <dd>{languageLabel}</dd>
        </div>
        <div className="stats-row">
          <dt>Region</dt>
          <dd>{regionLabel}</dd>
        </div>
        <div className="stats-row">
          <dt>Mode</dt>
          <dd>{modeLabel}</dd>
        </div>
      </dl>
    </section>
  );
}
