'use client';

import { useState } from 'react';

import type { Lesson } from '@/lib/types';

import { Icon } from './Icon';

/**
 * Lets the reader check what they learned.
 * @returns The quiz, or nothing when a lesson has none.
 */
export function Quiz({ questions }: { questions: Lesson['quiz'] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  if (questions.length === 0) return null;
  return (
    <section>
      <h3>Check your understanding</h3>
      {questions.map((item, number) => {
        const picked = answers[number];
        return (
          <fieldset key={item.question} className="question">
            <legend>{item.question}</legend>
            {item.options.map((option, index) => {
              const state = picked === undefined ? undefined : index === item.correct_option ? 'right' : index === picked ? 'wrong' : undefined;
              return (
                <button
                  key={option}
                  type="button"
                  className="option"
                  disabled={picked !== undefined}
                  data-state={state}
                  onClick={() => setAnswers({ ...answers, [number]: index })}
                >
                  {option}
                  {state && <Icon name={state === 'right' ? 'check' : 'cross'} />}
                </button>
              );
            })}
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
