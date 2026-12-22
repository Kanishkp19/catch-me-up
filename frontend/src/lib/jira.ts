import type { JiraTask } from './types';

const TASK_PANEL = 'catch-me-up-task';

/**
 * Finds the Jira task this screen is open on.
 * @returns The task's key, or null on the full page.
 */
export async function openTaskKey(): Promise<string | null> {
  if (process.env.NEXT_PUBLIC_LOCAL_API) return null;
  const { view } = await import('@forge/bridge');
  // Lets the app use Jira's own colours, in light and dark mode.
  await view.theme.enable();
  const context = await view.getContext();
  if (context.moduleKey !== TASK_PANEL) return null;
  return (context.extension as { issue?: { key?: string } }).issue?.key ?? null;
}

/**
 * Reads a task with the reader's own Jira permissions.
 * @returns Its key, title and description.
 * @throws When Jira does not return the task.
 */
export async function readTask(key: string): Promise<JiraTask> {
  const { requestJira } = await import('@forge/bridge');
  // Version 2 returns the description as plain text.
  const response = await requestJira(`/rest/api/2/issue/${encodeURIComponent(key)}?fields=summary,description`);
  if (!response.ok) throw new Error(`Jira answered with status ${response.status}`);
  const { fields } = (await response.json()) as { fields: { summary: string; description: string | null } };
  return { issueKey: key, title: fields.summary, description: fields.description ?? '' };
}
