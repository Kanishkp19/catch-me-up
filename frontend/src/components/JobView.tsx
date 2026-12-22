'use client';

import { useEffect, useState } from 'react';

import { getJob } from '@/lib/api';
import { dayBefore, shortDate } from '@/lib/dates';
import { TONES } from '@/lib/tones';
import type { Job } from '@/lib/types';

import { AskBox } from './AskBox';
import { BriefingView } from './BriefingView';
import { CourseView } from './CourseView';
import { ExternalLink } from './ExternalLink';
import { Icon } from './Icon';
import { TaskView } from './TaskView';

const POLL_MS = 3000;
const MAX_FAILED_POLLS = 20;

/**
 * Follows one job and shows its result as it is written.
 * @returns The course or briefing.
 */
export function JobView({ id, onBack }: { id: string; onBack: () => void }) {
  const [job, setJob] = useState<Job | null>(null);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let failures = 0;
    async function poll() {
      let finished = false;
      try {
        const latest = await getJob(id);
        if (stopped) return;
        failures = 0;
        setJob(latest);
        finished = latest.status === 'done' || latest.status === 'failed';
      } catch {
        failures += 1;
      }
      if (failures === MAX_FAILED_POLLS) setLost(true);
      else if (!finished && !stopped) timer = setTimeout(poll, POLL_MS);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  return (
    <div className="stack">
      <div>
        <button className="button plain" onClick={onBack}><Icon name="back" />Start something else</button>
      </div>
      {lost && <p className="message bad" role="alert">The connection was lost. Your work is saved, so open it again from the start page.</p>}
      {job && <JobBody job={job} />}
      {!job && !lost && <Working text="Opening…" />}
    </div>
  );
}

function Working({ text }: { text: string }) {
  return (
    <div className="message" role="status">
      <span className="spinner" aria-hidden="true" />
      {text}
    </div>
  );
}

function JobHeader({ job }: { job: Job }) {
  const { repoUrl, tone, since, until } = job.params;
  const title = { course: 'Course', briefing: 'Catch-up', task: `Task guide for ${job.params.issueKey}` }[job.kind];
  const toneName = TONES.find(([key]) => key === tone)?.[1] ?? tone;
  return (
    <header className="head">
      <span className="tag strong">{title}</span>
      <h1>{repoUrl.replace('https://github.com/', '')}</h1>
      <div className="meta">
        <ExternalLink url={repoUrl}>View on GitHub</ExternalLink>
        {since && until && <span>{shortDate(since)} to {dayBefore(until)}</span>}
        <span>Tone: {toneName}</span>
      </div>
    </header>
  );
}

function JobBody({ job }: { job: Job }) {
  const working = job.status === 'queued' || job.status === 'running';
  const hint = job.kind === 'task' ? '' : ' You can start reading as soon as something appears.';
  return (
    <>
      <JobHeader job={job} />
      {working && <Working text={`${job.stage || 'Waiting to start'}…${hint}`} />}
      {job.status === 'failed' && <p className="message bad" role="alert">{job.error}</p>}
      {job.kind === 'course' && job.result && job.result.lessons.length > 0 && (
        <CourseView jobId={job.id} course={job.result} done={job.lessons_done} />
      )}
      {job.kind === 'briefing' && job.result && <BriefingView briefing={job.result} />}
      {job.kind === 'task' && job.result && <TaskView guide={job.result} />}
      {job.status === 'done' && <AskBox jobId={job.id} />}
    </>
  );
}
