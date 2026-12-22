'use client';

import { useState, type FormEvent } from 'react';

import { ApiError, startBriefing, startCourse } from '@/lib/api';
import { TONES } from '@/lib/tones';

import { Icon } from './Icon';

type Mode = 'course' | 'briefing';

const DEFAULT_DAYS_AWAY = 14;
const DAY_MS = 86_400_000;

function dayString(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Asks what the reader wants to learn and starts the work.
 * @returns The form.
 */
export function StartForm({ onStarted }: { onStarted: (id: string) => void }) {
  const [mode, setMode] = useState<Mode>('course');
  const [tone, setTone] = useState('friendly');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const chosenTone = tone === 'custom' ? value('customTone') : tone;
    setBusy(true);
    setError('');
    try {
      const id =
        mode === 'course'
          ? await startCourse(value('repoUrl'), chosenTone)
          : await startBriefing({
              repoUrl: value('repoUrl'),
              tone: chosenTone,
              since: value('since'),
              until: value('until'),
              focus: value('focus').split(',').map((path) => path.trim()).filter(Boolean),
              author: value('author'),
            });
      onStarted(id);
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Could not start. Please try again.');
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="pair" role="radiogroup" aria-label="What do you need?">
        <ModeButton active={mode === 'course'} onClick={() => setMode('course')} icon="course" title="I'm new here" text="Learn a codebase through short lessons and quizzes." />
        <ModeButton active={mode === 'briefing'} onClick={() => setMode('briefing')} icon="briefing" title="I was away" text="See what changed while you were gone, and why." />
      </div>
      <label className="field">
        Public GitHub project
        <input name="repoUrl" type="url" required placeholder="https://github.com/owner/project" />
      </label>
      {mode === 'briefing' && <AwayFields />}
      <fieldset>
        <legend>How should I explain it?</legend>
        <div className="chips">
          {[...TONES, ['custom', 'My own…'] as const].map(([key, label]) => (
            <button key={key} type="button" className="chip" aria-pressed={tone === key} onClick={() => setTone(key)}>
              {label}
            </button>
          ))}
        </div>
        {tone === 'custom' && (
          <input name="customTone" required maxLength={200} aria-label="Describe the tone" placeholder="For example: like a patient cricket coach" />
        )}
      </fieldset>
      {error && <p className="message bad" role="alert">{error}</p>}
      <div>
        <button className="button primary" disabled={busy}>
          {busy ? 'Starting…' : mode === 'course' ? 'Create my course' : 'Create my catch-up'}
        </button>
      </div>
    </form>
  );
}

function ModeButton(props: { active: boolean; onClick: () => void; icon: 'course' | 'briefing'; title: string; text: string }) {
  return (
    <button type="button" role="radio" aria-checked={props.active} className="choice" onClick={props.onClick}>
      <Icon name={props.icon} />
      <span>
        <strong>{props.title}</strong>
        <small>{props.text}</small>
      </span>
    </button>
  );
}

function AwayFields() {
  return (
    <>
      <div className="pair">
        <label className="field">
          First day away
          <input name="since" type="date" required defaultValue={dayString(DEFAULT_DAYS_AWAY)} />
        </label>
        <label className="field">
          Last day away
          <input name="until" type="date" required defaultValue={dayString(0)} />
        </label>
      </div>
      <label className="field">
        Files or folders you work on <small>Optional. Separate with commas.</small>
        <input name="focus" placeholder="src/payments, src/cart.py" />
      </label>
      <label className="field">
        Your name in Git <small>Optional. Finds the files you worked on before you left.</small>
        <input name="author" maxLength={200} />
      </label>
    </>
  );
}
