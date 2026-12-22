import type { ReactNode } from 'react';

import type { TaskGuide } from '@/lib/types';

import { ExternalLink } from './ExternalLink';

/**
 * Shows a starting guide for one Jira task.
 * @returns The guide.
 */
export function TaskView({ guide }: { guide: TaskGuide }) {
  return (
    <article className="card lesson">
      <Part title="What this task means">
        <p className="lead">{guide.in_simple_words}</p>
      </Part>
      <Part title="What to understand first">
        <p>{guide.background}</p>
      </Part>
      {guide.start_here.length > 0 && (
        <Part title="Start with these files">
          <dl className="stack">
            {guide.start_here.map((place) => (
              <div key={place.path} className="part">
                <dt className="files"><ExternalLink url={place.url}>{place.path}</ExternalLink></dt>
                <dd>{place.why}</dd>
              </div>
            ))}
          </dl>
        </Part>
      )}
      <Part title="Suggested steps">
        <ol className="stack tight">{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      </Part>
      <Part title="Be careful" style="callout warn">
        <p>{guide.be_careful}</p>
      </Part>
      <Part title="Ask your team">
        <ul className="stack tight">{guide.ask_your_team.map((question) => <li key={question}>{question}</li>)}</ul>
      </Part>
      {guide.earlier.length > 0 && (
        <Part title={`Earlier changes that mention ${guide.issueKey}`}>
          <ul className="rows">
            {guide.earlier.map((change) => (
              <li key={change.url}><ExternalLink url={change.url}>{change.title}</ExternalLink> <small>{change.author}</small></li>
            ))}
          </ul>
        </Part>
      )}
    </article>
  );
}

function Part({ title, style, children }: { title: string; style?: string; children: ReactNode }) {
  return (
    <section className={style}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}
