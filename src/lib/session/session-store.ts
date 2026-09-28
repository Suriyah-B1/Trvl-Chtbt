import { validateTravelPlanningState } from '../travel-state/schemas';
import type {
  SessionMessage,
  SessionRecord,
  TravelPlanningState,
  TravelStateContradiction,
} from '../travel-state/types';

const DEFAULT_SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const SESSION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidSessionId(sessionId: string): boolean {
  return SESSION_ID_PATTERN.test(sessionId);
}

function assertValidSessionId(sessionId: string): void {
  if (!isValidSessionId(sessionId)) {
    throw new Error('Invalid session identifier.');
  }
}

export interface SessionStore {
  createSession(sessionId?: string): SessionRecord;
  getSession(sessionId: string): SessionRecord | undefined;
  updateSession(sessionId: string, updater: (session: SessionRecord) => SessionRecord): SessionRecord;
  setState(sessionId: string, partialState: Partial<TravelPlanningState>): SessionRecord;
  addMessage(sessionId: string, message: SessionMessage): SessionRecord;
  addContradiction(sessionId: string, contradiction: TravelStateContradiction): SessionRecord;
  cleanupExpiredSessions(now?: number): number;
}

export class InMemorySessionStore implements SessionStore {
  private readonly sessions = new Map<string, SessionRecord>();

  constructor(private readonly ttlMs = DEFAULT_SESSION_TTL_MS) {}

  static createDefault(): InMemorySessionStore {
    return new InMemorySessionStore();
  }

  createSession(sessionId = crypto.randomUUID()): SessionRecord {
    assertValidSessionId(sessionId);
    if (this.sessions.has(sessionId)) {
      throw new Error('Session identifier is already in use.');
    }

    const now = Date.now();
    const record: SessionRecord = {
      sessionId,
      state: {},
      messages: [],
      contradictions: [],
      createdAt: now,
      updatedAt: now,
      expiresAt: now + this.ttlMs,
    };

    this.sessions.set(sessionId, record);
    return record;
  }

  getSession(sessionId: string): SessionRecord | undefined {
    if (!isValidSessionId(sessionId)) {
      return undefined;
    }

    const record = this.sessions.get(sessionId);
    if (!record) {
      return undefined;
    }

    if (record.expiresAt <= Date.now()) {
      this.sessions.delete(sessionId);
      return undefined;
    }

    return record;
  }

  updateSession(sessionId: string, updater: (session: SessionRecord) => SessionRecord): SessionRecord {
    assertValidSessionId(sessionId);
    const current = this.getSession(sessionId);
    if (!current) {
      throw new Error(`Session ${sessionId} was not found.`);
    }

    const next = updater(current);
    const validatedState = validateTravelPlanningState(next.state);
    const updatedSession: SessionRecord = {
      ...next,
      state: validatedState,
      updatedAt: Date.now(),
      expiresAt: Date.now() + this.ttlMs,
    };

    this.sessions.set(sessionId, updatedSession);
    return updatedSession;
  }

  setState(sessionId: string, partialState: Partial<TravelPlanningState>): SessionRecord {
    return this.updateSession(sessionId, (session) => ({
      ...session,
      state: { ...session.state, ...validateTravelPlanningState({ ...session.state, ...partialState }) },
    }));
  }

  addMessage(sessionId: string, message: SessionMessage): SessionRecord {
    return this.updateSession(sessionId, (session) => ({
      ...session,
      messages: [...session.messages, message],
    }));
  }

  addContradiction(sessionId: string, contradiction: TravelStateContradiction): SessionRecord {
    return this.updateSession(sessionId, (session) => ({
      ...session,
      contradictions: [...session.contradictions, contradiction],
    }));
  }

  cleanupExpiredSessions(now = Date.now()): number {
    let removed = 0;

    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.expiresAt <= now) {
        this.sessions.delete(sessionId);
        removed += 1;
      }
    }

    return removed;
  }
}



declare global {
  var __travel_consultant_session_store__: InMemorySessionStore | undefined;
}

export function getSessionStore(): InMemorySessionStore {
  if (!globalThis.__travel_consultant_session_store__) {
    globalThis.__travel_consultant_session_store__ = InMemorySessionStore.createDefault();
  }

  return globalThis.__travel_consultant_session_store__;
}
