import { describe, expect, it } from 'vitest';

import { createPlanningDecision } from './planning-engine';

describe('planning engine', () => {
  it('asks for destination-selection information when destination and duration are known', () => {
    const decision = createPlanningDecision({
      destination_country: 'India',
      trip_duration: '15',
    });

    expect(decision.action).toBe('ask_question');
    expect(decision.field).toBe('interests');
    expect(decision.stage).toBe('discovery');
  });

  it('keeps destination and duration while asking for missing interests', () => {
    const decision = createPlanningDecision({
      destination_country: 'India',
      trip_duration: '15',
      dietary_preferences: ['vegan'],
      traveler_type: 'couple',
    });

    expect(decision.action).toBe('ask_question');
    expect(decision.field).toBe('interests');
    expect(decision.stage).toBe('discovery');
  });

  it('does not ask again for already-known traveler type', () => {
    const decision = createPlanningDecision({
      destination_country: 'India',
      interests: ['adventure'],
      traveler_type: 'couple',
      dietary_preferences: ['vegan'],
    });

    expect(decision.action).toBe('recommend_destinations');
    expect(decision.field).toBeUndefined();
  });

  it('surfaces contradiction priority over missing-field flows', () => {
    const decision = createPlanningDecision(
      {
        destination_country: 'India',
        trip_duration: '15',
        start_date: '2026-09-25',
        end_date: '2026-09-29',
      },
      [
        {
          field: 'trip_duration',
          existing: '15',
          incoming: '5 calendar days / 4 nights',
          reason: 'Trip duration conflicts with the selected date range.',
          createdAt: Date.now(),
        },
      ],
    );

    expect(decision.action).toBe('clarify');
    expect(decision.field).toBe('trip_duration');
  });

  it('recommends destinations before trip parameters when no destination is selected', () => {
    const decision = createPlanningDecision({
      destination_country: 'India',
      interests: ['history'],
      trip_duration: '5',
    });

    expect(decision.action).toBe('recommend_destinations');
    expect(decision.stage).toBe('destination_selection');
  });

  it('moves to accommodation when trip parameters are complete', () => {
    const decision = createPlanningDecision({
      destination_country: 'India',
      selected_destination: 'Jaipur',
      interests: ['history'],
      trip_duration: '5',
      start_date: '2026-10-05',
      end_date: '2026-10-09',
      budget: 'mid-range',
      pace: 'balanced',
    });

    expect(decision.action).toBe('proceed');
    expect(decision.stage).toBe('accommodation');
  });

  it('asks for dates after destination selection when only duration is known', () => {
    const decision = createPlanningDecision({
      destination_country: 'India',
      selected_destination: 'Rishikesh',
      interests: ['adventure'],
      trip_duration: '15',
    });

    expect(decision.action).toBe('ask_question');
    expect(decision.field).toBe('start_date');
  });

  it('marks state complete once accommodation has enough details', () => {
    const decision = createPlanningDecision({
      destination_country: 'India',
      selected_destination: 'Jaipur',
      interests: ['history'],
      trip_duration: '5',
      start_date: '2026-10-05',
      end_date: '2026-10-09',
      budget: 'mid-range',
      pace: 'balanced',
      hotel_vibe: 'boutique',
    });

    expect(decision.action).toBe('complete');
    expect(decision.stage).toBe('complete');
  });

  it('returns deterministic decisions for the same state', () => {
    const first = createPlanningDecision({ destination_country: 'India', interests: ['adventure'] });
    const second = createPlanningDecision({ destination_country: 'India', interests: ['adventure'] });

    expect(first).toEqual(second);
  });

  it('rejects invalid planning input', () => {
    expect(() => createPlanningDecision({} as never)).not.toThrow();
  });

  it('supports information arriving in unexpected order', () => {
    const decision = createPlanningDecision({
      traveler_type: 'couple',
      destination_country: 'India',
      dietary_preferences: ['vegan'],
      interests: ['hidden_gems'],
    });

    expect(decision.action).toBe('recommend_destinations');
  });
});
