import { shortDate } from '@/lib/dates';
import type { Briefing, ChangeCard } from '@/lib/types';

import { FileList } from './CourseView';
import { ExternalLink } from './ExternalLink';
import { Icon } from './Icon';

/**
 * Shows what happened while the reader was away, most important first.
 * @returns The briefing.
 */
export function BriefingView({ briefing }: { briefing: Briefing }) {
  const { coverage, story } = briefing;
  if (coverage.commits === 0) {
    return <p className="card">Nothing changed in this period. You are already up to date.</p>;
  }
  const first = briefing.changes.filter((change) => story?.read_first.includes(change.id));
  const rest = briefing.changes.filter((change) => !first.includes(change));
  return (
    <>
      <section className="card overview">
        {story && (
          <div className="part">
            <h2>{story.greeting}</h2>
            <p className="lead">{story.big_picture}</p>
          </div>
        )}
        <Coverage coverage={coverage} />
      </section>
      <ChangeList title="Read these first" changes={first} open />
      <ChangeList title={first.length > 0 ? 'Also worth knowing' : 'What changed'} changes={rest} />
      <Remaining briefing={briefing} />
    </>
  );
}

function hiddenCount(coverage: Briefing['coverage']): number {
  return Object.values(coverage.hidden).reduce((sum, count) => sum + count, 0);
}

function Coverage({ coverage }: { coverage: Briefing['coverage'] }) {
  const parts = [
    { style: 'a', count: coverage.explained, label: 'explained in full' },
    { style: 'b', count: coverage.listed, label: 'smaller, listed' },
    { style: 'c', count: hiddenCount(coverage), label: 'routine, set aside' },
  ];
  const people = `${coverage.people} ${coverage.people === 1 ? 'person' : 'people'}`;
  return (
    <div className="part">
      <h3>{coverage.commits.toLocaleString()} changes by {people}</h3>
      <p className="quiet">Every one is accounted for.</p>
      <div className="split" aria-hidden="true">
        {parts.filter((part) => part.count > 0).map((part) => (
          <i key={part.style} className={part.style} style={{ flexGrow: part.count }} />
        ))}
      </div>
      <ul className="key">
        {parts.map((part) => (
          <li key={part.style}>
            <i className={part.style} aria-hidden="true" />
            <strong>{part.count.toLocaleString()}</strong>
            <span className="quiet">{part.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChangeList({ title, changes, open = false }: { title: string; changes: ChangeCard[]; open?: boolean }) {
  if (changes.length === 0) return null;
  return (
    <section className="part">
      <h2>{title}</h2>
      <div className="changes">
        {changes.map((change, index) => <Change key={change.id} change={change} open={open && index === 0} />)}
      </div>
    </section>
  );
}

function Change({ change, open }: { change: ChangeCard; open: boolean }) {
  const { sources } = change;
  const authors = [...new Set(sources.map((source) => source.author))].join(', ');
  return (
    <details open={open}>
      <summary>
        <Icon name="next" />
        <span>
          <h3>{change.headline}</h3>
          <small>{authors} · {sources.map((source) => shortDate(source.date)).at(-1)} · {change.fileCount} {change.fileCount === 1 ? 'file' : 'files'}</small>
        </span>
      </summary>
      <div className="change">
        <div className="tags">
          {change.tickets.map((key) => <span className="tag strong" key={key}>{key}</span>)}
          {change.rankedBecause.map((reason) => <span className="tag" key={reason}>{reason}</span>)}
        </div>
        <p>{change.whatChanged}</p>
        <dl className="facts">
          <Fact name="Before and after" text={change.beforeAndAfter} />
          <Fact name="Why" text={change.why} />
          <Fact name="What it means for you" text={change.meansForYou} />
          <Fact name="What to do" text={change.whatToDo} />
          <div>
            <dt>Source</dt>
            <dd className="stack tight">
              {sources.map((source) => (
                <ExternalLink key={`${source.url}${source.title}`} url={source.url}>{source.title}</ExternalLink>
              ))}
              <FileList files={change.files} />
            </dd>
          </div>
        </dl>
      </div>
    </details>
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

function Remaining({ briefing }: { briefing: Briefing }) {
  const { coverage, others, othersNotShown } = briefing;
  const hidden = hiddenCount(coverage);
  return (
    <>
      {others.length > 0 && (
        <details className="card">
          <summary>{coverage.listed} smaller changes</summary>
          <ul className="rows">
            {others.map((item) => <li key={item.url}><ExternalLink url={item.url}>{item.title}</ExternalLink></li>)}
          </ul>
          {othersNotShown > 0 && <p>And {othersNotShown} more groups, counted but not listed here.</p>}
        </details>
      )}
      {hidden > 0 && (
        <details className="card">
          <summary>{hidden} routine changes set aside, and why</summary>
          <ul className="rows">
            {Object.entries(coverage.hidden).map(([reason, count]) => <li key={reason}>{count}: {reason}</li>)}
          </ul>
        </details>
      )}
    </>
  );
}
