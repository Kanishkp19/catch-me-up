import type { MouseEvent, ReactNode } from 'react';

/**
 * Opens a page outside Jira. Forge apps run in a frame, so Jira has to open it.
 * @returns A link.
 */
export function ExternalLink({ url, children }: { url: string; children: ReactNode }) {
  async function open(event: MouseEvent) {
    if (process.env.NEXT_PUBLIC_LOCAL_API) return;
    event.preventDefault();
    const { router } = await import('@forge/bridge');
    await router.open(url);
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" onClick={open}>
      {children}
    </a>
  );
}
