import type { BriefingInput, JiraTask, Job, JobSummary } from './types';

const HTTP_OK_MIN = 200;
const HTTP_OK_MAX = 299;
const HTTP_SERVER_ERROR = 500;
// The free server sleeps when idle and needs about a minute to wake.
const WAKE_ATTEMPTS = 8;
const WAKE_PAUSE_MS = 8000;
// Set only for local work outside Jira. Production builds leave it empty.
const LOCAL_API = process.env.NEXT_PUBLIC_LOCAL_API ?? '';

type Method = 'GET' | 'POST';

interface Reply {
  status: number;
  body: unknown;
}

/** A clear message from the server, safe to show to the reader. */
export class ApiError extends Error {}

async function send(path: string, method: Method, body?: object): Promise<Reply> {
  const headers = { 'Content-Type': 'application/json' };
  const text = body ? JSON.stringify(body) : undefined;
  if (LOCAL_API) {
    const response = await fetch(LOCAL_API + path, { method, headers, body: text });
    return { status: response.status, body: await response.json() };
  }
  // Loaded on demand because the bridge needs a browser, and Next.js prerenders this page.
  const { invokeRemote } = await import('@forge/bridge');
  const response = await invokeRemote({ path, method, headers, body: body as Record<string, unknown> | undefined });
  return { status: response.status, body: response.body };
}

async function call<T>(path: string, method: Method = 'GET', body?: object): Promise<T> {
  const reply = await send(path, method, body);
  if (reply.status >= HTTP_OK_MIN && reply.status <= HTTP_OK_MAX) return reply.body as T;
  const detail = (reply.body as { detail?: unknown } | null)?.detail;
  if (reply.status < HTTP_SERVER_ERROR && typeof detail === 'string') throw new ApiError(detail);
  throw new Error(`The server answered with status ${reply.status}`);
}

/**
 * Waits until the server answers, because it may be asleep.
 * @param onWaiting Called each time another attempt is needed.
 * @throws When the server stays unreachable.
 */
export async function wakeServer(onWaiting: () => void): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await call('/me');
      return;
    } catch (error) {
      if (attempt === WAKE_ATTEMPTS) throw error;
      onWaiting();
      await new Promise((resolve) => setTimeout(resolve, WAKE_PAUSE_MS));
    }
  }
}

/** Starts a course. @returns The job ID. @throws ApiError when the address is not valid. */
export async function startCourse(repoUrl: string, tone: string): Promise<string> {
  return (await call<{ id: string }>('/courses', 'POST', { repoUrl, tone })).id;
}

/** Starts a catch-up. @returns The job ID. @throws ApiError when the input is not valid. */
export async function startBriefing(input: BriefingInput): Promise<string> {
  return (await call<{ id: string }>('/briefings', 'POST', input)).id;
}

/** Starts a guide to a Jira task. @returns The job ID. @throws ApiError when the input is not valid. */
export async function startTask(input: JiraTask & { repoUrl: string; tone: string }): Promise<string> {
  return (await call<{ id: string }>('/tasks', 'POST', input)).id;
}

/** Loads one job. @returns The job so far. @throws When it cannot be loaded. */
export function getJob(id: string): Promise<Job> {
  return call<Job>(`/jobs/${id}`);
}

/** Lists the reader's recent jobs. @returns Newest first. @throws When they cannot be loaded. */
export function listJobs(): Promise<JobSummary[]> {
  return call<JobSummary[]>('/jobs');
}

/** Saves a finished lesson. @throws When it cannot be saved. */
export async function finishLesson(id: string, lesson: number): Promise<void> {
  await call(`/jobs/${id}/lessons/${lesson}/done`, 'POST', {});
}

/** Asks about the open material. @returns The answer. @throws ApiError when the AI is busy. */
export function askQuestion(id: string, question: string): Promise<{ found: boolean; answer: string }> {
  return call(`/jobs/${id}/questions`, 'POST', { question });
}
