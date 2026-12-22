'use client';

import { useState, type FormEvent } from 'react';

import { ApiError, startTask } from '@/lib/api';
import { readTask } from '@/lib/jira';
import { TONES } from '@/lib/tones';
import type { JobSummary } from '@/lib/types';

interface Props {
  issueKey: string;
  recent: JobSummary[];
  onStarted: (id: string) => void;
}

/**
 * Explains the open Jira task. It remembers the last project and tone.
 * @returns The panel's form, or a link back to an earlier guide.
 */
export function TaskPanel({ issueKey, recent, onStarted }: Props) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const earlier = recent.find((job) => job.params.issueKey === issueKey && job.status !== 'failed');
  const lastTone = TONES.find(([key]) => key === recent[0]?.params.tone)?.[0];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const task = await readTask(issueKey);
      onStarted(await startTask({ ...task, repoUrl: String(form.get('repoUrl')).trim(), tone: String(form.get('tone')) }));
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Could not start. Please try again.');
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <p>New to this code? I will explain what {issueKey} asks for and where to begin.</p>
      {earlier && (
        <button type="button" className="button" onClick={() => onStarted(earlier.id)}>Open your earlier guide</button>
      )}
      <label className="field">
        Public GitHub project
        <input name="repoUrl" type="url" required defaultValue={recent[0]?.params.repoUrl} placeholder="https://github.com/owner/project" />
      </label>
      <label className="field">
        How should I explain it?
        <select name="tone" defaultValue={lastTone ?? 'friendly'}>
          {TONES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {error && <p className="message bad" role="alert">{error}</p>}
      <div>
        <button className="button primary" disabled={busy}>{busy ? 'Starting…' : 'Explain this task'}</button>
      </div>
      <p className="quiet">This task&apos;s title and description, and code from the project, are sent to an AI service, Groq. AI can make mistakes.</p>
    </form>
  );
}
