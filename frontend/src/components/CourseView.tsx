'use client';

import { useState } from 'react';

import { finishLesson } from '@/lib/api';
import type { Course, Lesson } from '@/lib/types';

import { ExternalLink } from './ExternalLink';
import { Quiz } from './Quiz';

interface Props {
  jobId: string;
  course: Course;
  done: number[];
}

/**
 * Shows a course: lessons on the left, the open lesson on the right.
 * @returns The course.
 */
export function CourseView({ jobId, course, done: savedDone }: Props) {
  const [open, setOpen] = useState(0);
  const [done, setDone] = useState(savedDone);
  const [saveFailed, setSaveFailed] = useState(false);
  const lesson = course.lessons[open];
  const total = course.areas.length + 1;

  async function finish() {
    setDone((earlier) => [...new Set([...earlier, open])]);
    if (open + 1 < course.lessons.length) setOpen(open + 1);
    try {
      await finishLesson(jobId, open);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }

  return (
    <>
      <p className="muted">
        Read {course.coverage.filesRead} files and {course.coverage.functionsAndClasses} functions and classes. Every one of the{' '}
        {course.coverage.filesInLessons} main code files belongs to a lesson.
      </p>
      <progress max={total} value={done.length} aria-label="Lessons finished" />
      <div className="course">
        <nav aria-label="Lessons">
          <ol>
            {course.lessons.map((item, index) => (
              <li key={item.title}>
                <button aria-current={index === open} onClick={() => setOpen(index)}>
                  {done.includes(index) ? '✓ ' : ''}
                  {item.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        {lesson && (
          <article className="card" key={open}>
            <LessonBody lesson={lesson} />
            {saveFailed && <p className="error" role="alert">Your progress could not be saved.</p>}
            <button className="primary" onClick={finish}>
              {done.includes(open) ? 'Next lesson' : 'I understand this. Next!'}
            </button>
          </article>
        )}
      </div>
    </>
  );
}

function LessonBody({ lesson }: { lesson: Lesson }) {
  return (
    <>
      <h2>{lesson.title}</h2>
      <p className="lead">{lesson.opening}</p>
      {lesson.sections.map((section) => (
        <section key={section.heading}>
          <h3>{section.heading}</h3>
          <p>{section.body}</p>
          <FileList files={section.files} />
        </section>
      ))}
      {lesson.key_terms.length > 0 && (
        <section>
          <h3>Words to know</h3>
          <dl>
            {lesson.key_terms.map((item) => (
              <div key={item.term}>
                <dt>{item.term}</dt>
                <dd>{item.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className="try">
        <h3>Try it</h3>
        <p>{lesson.try_it}</p>
      </section>
      <Quiz questions={lesson.quiz} />
      {lesson.allFiles.length > 0 && (
        <details>
          <summary>All {lesson.allFiles.length} files in this part</summary>
          <FileList files={lesson.allFiles} />
        </details>
      )}
    </>
  );
}

/** Lists links to files on GitHub. @returns The list. */
export function FileList({ files }: { files: { path: string; url: string }[] }) {
  return (
    <ul className="files">
      {files.map((file) => (
        <li key={file.path}>
          <ExternalLink url={file.url}>{file.path}</ExternalLink>
        </li>
      ))}
    </ul>
  );
}
