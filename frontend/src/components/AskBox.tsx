'use client';

import { useState, type FormEvent } from 'react';

import { ApiError, askQuestion } from '@/lib/api';

/**
 * Answers questions about the open course or briefing.
 * @returns The question box.
 */
export function AskBox({ jobId }: { jobId: string }) {
  const [asked, setAsked] = useState<{ question: string; answer: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const question = String(new FormData(form).get('question')).trim();
    setBusy(true);
    setError('');
    try {
      const { answer } = await askQuestion(jobId, question);
      setAsked((earlier) => [...earlier, { question, answer }]);
      form.reset();
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Could not get an answer. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>Still confused? Ask me</h2>
      {asked.map((item) => (
        <div key={item.question} className="answer">
          <strong>{item.question}</strong>
          <p>{item.answer}</p>
        </div>
      ))}
      <form className="ask" onSubmit={submit}>
        <input name="question" required minLength={3} maxLength={500} aria-label="Your question" placeholder="What does this part do in simple words?" />
        <button className="primary" disabled={busy}>{busy ? 'Thinking…' : 'Ask'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
