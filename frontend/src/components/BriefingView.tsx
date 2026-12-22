import type { Briefing, ChangeCard } from '@/lib/types';

import { FileList } from './CourseView';
import { ExternalLink } from './ExternalLink';

/**
 * Shows what happened while the reader was away, most important first.
 * @returns The briefing.
 */
export function BriefingView({ briefing }: { briefing: Briefing }) {
  const { coverage, story } = briefing;
  const hidden = Object.values(coverage.hidden).reduce((sum, count) => sum + count, 0);
  const first = new Set(story?.read_first);
  if (coverage.commits === 0) {
    return <p className="card">Nothing changed in this period. You are already up to date.</p>;
  }
  return (
    <>
      {story && (
        <section className="card">
          <h2>{story.greeting}</h2>
          <p className="lead">{story.big_picture}</p>
        </section>
      )}
      <ul className="stats" aria-label="Every change is counted">
        <Stat value={coverage.commits} label="changes in total" />
        <Stat value={coverage.explained} label="explained below" />
        <Stat value={coverage.listed} label="listed as smaller" />
        <Stat value={hidden} label="routine, set aside" />
      </ul>
      {briefing.changes.map((change) => (
        <Change key={change.id} change={change} readFirst={first.has(change.id)} />
      ))}
      {briefing.others.length > 0 && (
        <details className="card">
          <summary>{coverage.listed} smaller changes</summary>
          <ul>
            {briefing.others.map((item) => (
              <li key={item.url}>
                <ExternalLink url={item.url}>{item.title}</ExternalLink>
              </li>
            ))}
          </ul>
          {briefing.othersNotShown > 0 && <p>And {briefing.othersNotShown} more groups, counted but not listed here.</p>}
        </details>
      )}
      {hidden > 0 && (
        <details className="card">
          <summary>{hidden} routine changes set aside, and why</summary>
          <ul>
            {Object.entries(coverage.hidden).map(([reason, count]) => (
              <li key={reason}>
                {count}: {reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <li>
      <strong>{value.toLocaleString()}</strong>
      <span>{label}</span>
    </li>
  );
}

function Change({ change, readFirst }: { change: ChangeCard; readFirst: boolean }) {
  return (
    <article className="card">
      <p className="tags">
        {readFirst && <span className="tag strong">Read this first</span>}
        {change.tickets.map((key) => <span className="tag" key={key}>{key}</span>)}
        {change.rankedBecause.map((reason) => <span className="tag" key={reason}>{reason}</span>)}
      </p>
      <h2>{change.headline}</h2>
      <p>{change.whatChanged}</p>
      <dl>
        <Fact name="Before and after" text={change.beforeAndAfter} />
        <Fact name="Why" text={change.why} />
        <Fact name="What it means for you" text={change.meansForYou} />
        <Fact name="What to do" text={change.whatToDo} />
      </dl>
      <details>
        <summary>See the proof: {change.sources.length} {change.sources.length === 1 ? 'change' : 'changes'}, {change.fileCount} files</summary>
        <ul>
          {change.sources.map((source) => (
            <li key={`${source.url}${source.title}`}>
              <ExternalLink url={source.url}>{source.title}</ExternalLink> by {source.author}, {source.date}
            </li>
          ))}
        </ul>
        <FileList files={change.files} />
      </details>
    </article>
  );
}

function Fact({ name, text }: { name: string; text: string }) {
  if (!text) return null;
  return (
    <div>
      <dt>{name}</dt>
      <dd>{text}</dd>
    </div>
  );
}
