import type { TaskGuide } from '@/lib/types';

import { ExternalLink } from './ExternalLink';

/**
 * Shows a starting guide for one Jira task.
 * @returns The guide.
 */
export function TaskView({ guide }: { guide: TaskGuide }) {
  return (
    <article className="card">
      <h2>What this task means</h2>
      <p className="lead">{guide.in_simple_words}</p>
      <h3>What to understand first</h3>
      <p>{guide.background}</p>
      {guide.start_here.length > 0 && <h3>Start with these files</h3>}
      <dl>
        {guide.start_here.map((place) => (
          <div key={place.path}>
            <dt><ExternalLink url={place.url}>{place.path}</ExternalLink></dt>
            <dd>{place.why}</dd>
          </div>
        ))}
      </dl>
      <h3>Suggested steps</h3>
      <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <section className="try">
        <h3>Be careful</h3>
        <p>{guide.be_careful}</p>
      </section>
      <h3>Ask your team</h3>
      <ul>{guide.ask_your_team.map((question) => <li key={question}>{question}</li>)}</ul>
      {guide.earlier.length > 0 && (
        <>
          <h3>Earlier changes that mention {guide.issueKey}</h3>
          <ul>
            {guide.earlier.map((change) => (
              <li key={change.url}><ExternalLink url={change.url}>{change.title}</ExternalLink>, by {change.author}</li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}
