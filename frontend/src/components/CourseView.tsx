'use client';

import { useState } from 'react';

import { finishLesson } from '@/lib/api';
import type { Course, Lesson } from '@/lib/types';

import { ExternalLink } from './ExternalLink';
import { Icon } from './Icon';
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

  const { coverage } = course;
  return (
    <div className="course">
      <nav className="outline" aria-label="Lessons">
        <div className="part">
          <h3>{done.length} of {total} lessons finished</h3>
          <progress max={total} value={done.length} aria-label="Lessons finished" />
        </div>
        <ol>
          {course.lessons.map((item, index) => (
            <li key={item.title}>
              <button aria-current={index === open} onClick={() => setOpen(index)}>
                <span className={done.includes(index) ? 'step done' : 'step'}>
                  {done.includes(index) ? <Icon name="check" /> : index + 1}
                </span>
                {item.title}
              </button>
            </li>
          ))}
        </ol>
        <p className="quiet">
          Based on {coverage.filesRead.toLocaleString()} files and {coverage.functionsAndClasses.toLocaleString()} functions
          and classes. All {coverage.filesInLessons} main code files belong to a lesson.
        </p>
      </nav>
      {lesson && (
        <article className="card lesson" key={open}>
          <LessonBody lesson={lesson} place={`Lesson ${open + 1} of ${total}`} />
          {saveFailed && <p className="message bad" role="alert">Your progress could not be saved.</p>}
          <div className="actions">
            <button className="button" disabled={open === 0} onClick={() => setOpen(open - 1)}>Previous</button>
            <button className="button primary" onClick={finish}>
              {open + 1 < course.lessons.length ? 'Finish and continue' : 'Finish lesson'}
            </button>
          </div>
        </article>
      )}
    </div>
  );
}

function LessonBody({ lesson, place }: { lesson: Lesson; place: string }) {
  return (
    <>
      <header className="part">
        <small>{place}</small>
        <h2>{lesson.title}</h2>
        <p className="lead">{lesson.opening}</p>
      </header>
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
          <dl className="facts">
            {lesson.key_terms.map((item) => (
              <div key={item.term}>
                <dt>{item.term}</dt>
                <dd>{item.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className="callout">
        <h3>Try it yourself</h3>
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
  if (files.length === 0) return null;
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
