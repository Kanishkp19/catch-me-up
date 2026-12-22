'use client';

import { useState } from 'react';

import type { Lesson } from '@/lib/types';

/**
 * Lets the reader check what they learned.
 * @returns The quiz, or nothing when a lesson has none.
 */
export function Quiz({ questions }: { questions: Lesson['quiz'] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  if (questions.length === 0) return null;
  return (
    <section>
      <h3>Quick check</h3>
      {questions.map((item, number) => {
        const picked = answers[number];
        return (
          <fieldset key={item.question}>
            <legend>{item.question}</legend>
            {item.options.map((option, index) => (
              <button
                key={option}
                type="button"
                className="option"
                disabled={picked !== undefined}
                data-state={picked === undefined ? undefined : index === item.correct_option ? 'right' : index === picked ? 'wrong' : undefined}
                onClick={() => setAnswers({ ...answers, [number]: index })}
              >
                {option}
              </button>
            ))}
            {picked !== undefined && (
              <p role="status">
                <strong>{picked === item.correct_option ? 'Correct. ' : 'Not quite. '}</strong>
                {item.explanation}
              </p>
            )}
          </fieldset>
        );
      })}
    </section>
  );
}
