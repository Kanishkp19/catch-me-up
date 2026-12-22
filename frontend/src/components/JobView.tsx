'use client';

import { useEffect, useState } from 'react';

import { getJob } from '@/lib/api';
import type { Job } from '@/lib/types';

import { AskBox } from './AskBox';
import { BriefingView } from './BriefingView';
import { CourseView } from './CourseView';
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
    <>
      <button className="back" onClick={onBack}>← Start something else</button>
      {lost && <p className="error" role="alert">The connection was lost. Your work is saved, so open it again from the start page.</p>}
      {job && <JobBody job={job} />}
      {!job && !lost && <p role="status">Opening…</p>}
    </>
  );
}

function JobBody({ job }: { job: Job }) {
  const working = job.status === 'queued' || job.status === 'running';
  return (
    <>
      <h1>{job.params.repoUrl.replace('https://github.com/', '')}</h1>
      {working && (
        <p className="working" role="status">
          {job.stage}…{job.kind === 'task' ? '' : ' You can start reading as soon as something appears.'}
        </p>
      )}
      {job.status === 'failed' && <p className="error" role="alert">{job.error}</p>}
      {job.kind === 'course' && job.result && job.result.lessons.length > 0 && (
        <CourseView jobId={job.id} course={job.result} done={job.lessons_done} />
      )}
      {job.kind === 'briefing' && job.result && <BriefingView briefing={job.result} />}
      {job.kind === 'task' && job.result && <TaskView guide={job.result} />}
      {job.status === 'done' && <AskBox jobId={job.id} />}
    </>
  );
}
