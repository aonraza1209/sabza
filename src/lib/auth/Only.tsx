import { Redirect, type Href } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { startPath } from '@/lib/invite';
import { useSession, type Session } from './session';

/** Where each person belongs. Loading and failed are handled by the root layout. */
const START: Record<Session['status'], Href> = {
  ready: '/',
  'no-household': '/household',
  'new-password': '/new-password',
  'signed-out': '/welcome',
  loading: '/',
  failed: '/',
};

/** Shows its screens only to people with this status, and sends everyone else where they belong. */
export function Only({ when, children }: PropsWithChildren<{ when: Session['status'] }>) {
  const { session } = useSession();
  if (session.status === when) return children;
  // Someone who came with an invitation goes on with it once they are signed in.
  const signedIn = session.status === 'ready' || session.status === 'no-household';
  const invited = signedIn && startPath() !== '/';
  return <Redirect href={invited ? (startPath() as Href) : START[session.status]} />;
}
