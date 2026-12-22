'use client';

import { useEffect, useState } from 'react';

import { getMe } from '@/lib/api';

type Connection = 'checking' | 'connected' | 'failed';

const MESSAGES: Record<Connection, string> = {
  checking: 'Connecting to the teaching server…',
  connected: 'Connected. Your Jira sign-in was verified by the server.',
  failed: 'Could not reach the teaching server. It may be waking up, so try again in a minute.',
};

export default function Home() {
  const [connection, setConnection] = useState<Connection>('checking');

  useEffect(() => {
    getMe()
      .then(() => setConnection('connected'))
      .catch(() => setConnection('failed'));
  }, []);

  return (
    <main>
      <h1>Catch Me Up</h1>
      <p role="status">{MESSAGES[connection]}</p>
    </main>
  );
}
