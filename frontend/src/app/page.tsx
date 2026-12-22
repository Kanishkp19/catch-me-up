'use client';

import { useCallback, useEffect, useState } from 'react';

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
    <main>
      <h1>Catch Me Up</h1>
      <p className="lead">Understand any public codebase, or everything you missed, explained the way you like.</p>
      {connection === 'ready' ? (
        <>
          <StartForm onStarted={setOpenJob} />
          <Recent jobs={recent} onOpen={setOpenJob} />
          <p className="muted">
            Code and commit messages from the project you choose are sent to an AI service, Groq, to write the
            explanations. AI can make mistakes, so every explanation links to its source.
          </p>
        </>
      ) : (
        <p className="card" role="status">{MESSAGES[connection]}</p>
      )}
    </main>
  );
}

function Recent({ jobs, onOpen }: { jobs: JobSummary[]; onOpen: (id: string) => void }) {
  if (jobs.length === 0) return null;
  return (
    <section>
      <h2>Continue where you left off</h2>
      <ul className="recent">
        {jobs.map((job) => (
          <li key={job.id}>
            <button onClick={() => onOpen(job.id)}>
              <strong>{job.params.repoUrl.replace('https://github.com/', '')}</strong>
              <span>
                {job.kind === 'task' ? `Task ${job.params.issueKey}` : job.kind === 'course' ? 'Course' : 'Catch-up'}
                {job.status === 'failed' ? ', did not finish' : job.status === 'done' ? '' : ', in progress'}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
