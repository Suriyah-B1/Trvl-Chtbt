import { describe, expect, it } from 'vitest';

import { calculateDateDerivedValues } from './derived';
import { mergeTravelState } from './merge';
import { validateTravelPlanningState } from './schemas';
import { InMemorySessionStore } from '../session/session-store';

describe('travel planning state', () => {
  it('accepts an empty initial state', () => {
    const state = validateTravelPlanningState({});
    expect(state).toEqual({});
  });

  it('supports partial state updates', () => {
    const result = mergeTravelState({}, { destination_country: 'India', interests: ['history', 'culture'] });

    expect(result.nextState.destination_country).toBe('India');
    expect(result.nextState.interests).toEqual(['history', 'culture']);
    expect(result.contradictions).toEqual([]);
  });

  it('merges updates in different orders without losing data', () => {
    const first = mergeTravelState({}, { destination_country: 'India' });
    const second = mergeTravelState(first.nextState, { interests: ['history', 'architecture'] });
    const third = mergeTravelState(second.nextState, { destination_region: 'Rajasthan' });

    expect(third.nextState).toMatchObject({
      destination_country: 'India',
      destination_region: 'Rajasthan',
      interests: ['history', 'architecture'],
    });
  });

  it('preserves existing values when conflicting information arrives', () => {
    const result = mergeTravelState({ destination_country: 'India' }, { destination_country: 'Nepal' });

    expect(result.nextState.destination_country).toBe('India');
    expect(result.contradictions).toHaveLength(1);
    expect(result.contradictions[0]?.field).toBe('destination_country');
  });

  it('detects contradiction between trip duration and date range', () => {
    const result = mergeTravelState(
      {},
      {
        trip_duration: '15 days',
        start_date: '2026-09-25',
        end_date: '2026-09-29',
      },
    );

    expect(result.nextState.interpreted_trip_length).toBe('5 calendar days / 4 nights');
    expect(result.contradictions.some((item) => item.field === 'trip_duration')).toBe(true);
  });

  it('calculates derived date values deterministically', () => {
    const derived = calculateDateDerivedValues({
      start_date: '2026-09-25',
      end_date: '2026-09-29',
    });

    expect(derived).toEqual({
      total_nights: 4,
      interpreted_trip_length: '5 calendar days / 4 nights',
    });
  });

  it('rejects malformed state values', () => {
    expect(() =>
      validateTravelPlanningState({
        interests: ['history', 123 as unknown as string],
      }),
    ).toThrow();
  });

  it('creates and retrieves session data', () => {
    const store = new InMemorySessionStore(60_000);
    const session = store.createSession();

    expect(session.sessionId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(store.getSession(session.sessionId)).toBeDefined();

    const updated = store.setState(session.sessionId, {
      destination_country: 'India',
      dietary_preferences: ['vegetarian'],
    });

    expect(updated.state.destination_country).toBe('India');
    expect(updated.state.dietary_preferences).toEqual(['vegetarian']);
  });
});
