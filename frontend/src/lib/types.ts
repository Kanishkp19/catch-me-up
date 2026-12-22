export interface FileLink {
  path: string;
  url: string;
}

export interface Lesson {
  title: string;
  area: string | null;
  opening: string;
  sections: { heading: string; body: string; files: FileLink[] }[];
  key_terms: { term: string; meaning: string }[];
  try_it: string;
  quiz: { question: string; options: string[]; correct_option: number; explanation: string }[];
  allFiles: FileLink[];
}

export interface Course {
  repo: string;
  coverage: {
    filesRead: number;
    filesInLessons: number;
    functionsAndClasses: number;
    skipped: Record<string, number>;
  };
  areas: { name: string; files: number }[];
  lessons: Lesson[];
}

export interface ChangeCard {
  id: string;
  headline: string;
  whatChanged: string;
  beforeAndAfter: string;
  why: string;
  meansForYou: string;
  whatToDo: string;
  rankedBecause: string[];
  tickets: string[];
  sources: { title: string; author: string; date: string; url: string }[];
  files: FileLink[];
  fileCount: number;
}

export interface Briefing {
  repo: string;
  coverage: {
    commits: number;
    explained: number;
    listed: number;
    hidden: Record<string, number>;
    people: number;
    yourFiles: number;
  };
  story: { greeting: string; big_picture: string; read_first: string[] } | null;
  changes: ChangeCard[];
  others: { title: string; url: string; commits: number }[];
  othersNotShown: number;
}

export interface JiraTask {
  issueKey: string;
  title: string;
  description: string;
}

export interface TaskGuide {
  issueKey: string;
  in_simple_words: string;
  background: string;
  start_here: { path: string; why: string; url: string }[];
  steps: string[];
  be_careful: string;
  ask_your_team: string[];
  earlier: { title: string; author: string; url: string }[];
}

interface JobBase {
  id: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  stage: string;
  error: string | null;
  lessons_done: number[];
  params: { repoUrl: string; tone: string; since?: string; until?: string; issueKey?: string };
}

export type Job =
  | (JobBase & { kind: 'course'; result: Course | null })
  | (JobBase & { kind: 'briefing'; result: Briefing | null })
  | (JobBase & { kind: 'task'; result: TaskGuide | null });

export interface JobSummary {
  id: string;
  kind: Job['kind'];
  status: Job['status'];
  params: JobBase['params'];
}

export interface BriefingInput {
  repoUrl: string;
  tone: string;
  since: string;
  until: string;
  focus: string[];
  author: string;
}
