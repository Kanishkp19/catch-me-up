'use client';

import { useCallback, useEffect, useState } from 'react';

import { Icon } from '@/components/Icon';
import { JobView } from '@/components/JobView';
import { StartForm } from '@/components/StartForm';
import { TaskPanel } from '@/components/TaskPanel';
import { listJobs, wakeServer } from '@/lib/api';
import { openTaskKey } from '@/lib/jira';
import type { JobSummary } from '@/lib/types';

type Connection = 'checking' | 'waking' | 'ready' | 'failed';

const MESSAGES: Record<Exclude<Connection, 'ready'>, string> = {
  checking: 'Connecting to your teacher…',
  waking: 'Your teacher is waking up. This can take about a minute.',
  failed: 'Could not reach the teaching server. Please reload this page in a few minutes.',
};

export default function Home() {
  const [connection, setConnection] = useState<Connection>('checking');
  const [recent, setRecent] = useState<JobSummary[]>([]);
  const [openJob, setOpenJob] = useState<string | null>(null);

  const [taskKey, setTaskKey] = useState<string | null>(null);

  const refresh = useCallback(() => listJobs().then(setRecent).catch(() => setRecent([])), []);

  useEffect(() => {
    wakeServer(() => setConnection('waking'))
      .then(async () => {
        const [key] = await Promise.all([openTaskKey(), refresh()]);
        setTaskKey(key);
        setConnection('ready');
      })
      .catch(() => setConnection('failed'));
  }, [refresh]);

  if (openJob) {
    return (
      <main>
        <JobView
          id={openJob}
          onBack={() => {
            setOpenJob(null);
            void refresh();
          }}
        />
      </main>
    );
  }
  if (taskKey) {
    return (
      <main className="panel">
        <TaskPanel issueKey={taskKey} recent={recent} onStarted={setOpenJob} />
      </main>
    );
  }
  return (
    <main className="stack">
      <header className="part">
        <h1>Understand the code, not just the commits</h1>
        <p className="quiet">Learn a project you just joined, or catch up on everything you missed, in the tone you like.</p>
      </header>
      {connection === 'ready' ? (
        <div className="start">
          <div className="stack">
            <div className="card"><StartForm onStarted={setOpenJob} /></div>
            <p className="quiet">
              Code and messages from the project you choose are sent to an AI service, Groq, to write the explanations.
              AI can make mistakes, so every explanation links to its source.
            </p>
          </div>
          <Recent jobs={recent} onOpen={setOpenJob} />
        </div>
      ) : (
        <div className={connection === 'failed' ? 'message bad' : 'message'} role="status">
          {connection !== 'failed' && <span className="spinner" aria-hidden="true" />}
          {MESSAGES[connection]}
        </div>
      )}
    </main>
  );
}

const KINDS = { course: 'Course', briefing: 'Catch-up' } as const;
const PROGRESS = { queued: ', waiting', running: ', in progress', done: '', failed: ', did not finish' } as const;

function Recent({ jobs, onOpen }: { jobs: JobSummary[]; onOpen: (id: string) => void }) {
  return (
    <section className="part">
      <h3>Recent</h3>
      {jobs.length === 0 && <p className="quiet">Your courses and catch-ups will be saved here.</p>}
      <ul className="recent">
        {jobs.map((job) => (
          <li key={job.id}>
            <button onClick={() => onOpen(job.id)}>
              <Icon name={job.kind} />
              <strong>{job.params.repoUrl.replace('https://github.com/', '')}</strong>
              <small>{job.kind === 'task' ? `Task ${job.params.issueKey}` : KINDS[job.kind]}{PROGRESS[job.status]}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
