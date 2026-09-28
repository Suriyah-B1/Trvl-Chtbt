import { describe, expect, it } from 'vitest';

import { InMemorySessionStore } from './session-store';

describe('session store', () => {
  it('isolates sessions and expires stale records', () => {
    const store = new InMemorySessionStore(1000);
    const first = store.createSession();
    const second = store.createSession();

    store.setState(first.sessionId, { destination_country: 'India' });
    expect(store.getSession(first.sessionId)?.state.destination_country).toBe('India');
    expect(store.getSession(second.sessionId)?.state.destination_country).toBeUndefined();

    expect(store.cleanupExpiredSessions(Date.now() + 1001)).toBe(2);
    expect(store.getSession(first.sessionId)).toBeUndefined();
    expect(store.getSession(second.sessionId)).toBeUndefined();
    expect(store.getSession('missing')).toBeUndefined();
  });

  it('rejects malformed identifiers and does not expose unknown sessions', () => {
    const store = new InMemorySessionStore();

    expect(() => store.createSession('session-1')).toThrow();
    expect(store.getSession('session-1')).toBeUndefined();
    expect(() => store.updateSession('session-1', (session) => session)).toThrow();
    expect(store.getSession(crypto.randomUUID())).toBeUndefined();
  });

  it('does not overwrite an existing session identifier', () => {
    const store = new InMemorySessionStore();
    const session = store.createSession();

    expect(() => store.createSession(session.sessionId)).toThrow('already in use');
    expect(store.getSession(session.sessionId)?.state).toEqual({});
  });

  it('rejects undeclared state fields at the persistence boundary', () => {
    const store = new InMemorySessionStore();
    const session = store.createSession();

    expect(() => store.updateSession(session.sessionId, (current) => ({
      ...current,
      state: { ...current.state, planning_stage: 'complete' } as never,
    }))).toThrow();
  });
});
