import { Redirect, type Href } from 'expo-router';
import type { PropsWithChildren } from 'react';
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
  return session.status === when ? children : <Redirect href={START[session.status]} />;
}
