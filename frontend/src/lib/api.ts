const HTTP_OK_MIN = 200;
const HTTP_OK_MAX = 299;

export interface Me {
  cloudId: string;
  accountId: string;
}

/**
 * Calls the Python backend through Forge, which signs the request.
 * @param path Backend path, such as `/me`.
 * @returns The JSON body.
 * @throws When the app is outside Jira, or the backend fails.
 */
async function get<T>(path: string): Promise<T> {
  // Loaded on demand because the bridge needs a browser, and Next.js prerenders this page.
  const { invokeRemote } = await import('@forge/bridge');
  const response = await invokeRemote({ path, method: 'GET' });
  if (response.status < HTTP_OK_MIN || response.status > HTTP_OK_MAX) {
    throw new Error(`The server answered with status ${response.status}`);
  }
  return response.body as T;
}

/**
 * Checks the signed connection to the backend.
 * @returns The current site and user IDs.
 * @throws When the backend cannot be reached.
 */
export function getMe(): Promise<Me> {
  return get<Me>('/me');
}
