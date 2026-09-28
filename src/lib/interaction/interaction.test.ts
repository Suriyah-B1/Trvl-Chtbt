import { describe, expect, it } from 'vitest';

import { createPlanningDecision } from '../planning/planning-engine';
import { conversationResponseSchema, createConversationResponse } from '../conversation/conversation-service';
import { mapPlanningDecisionToInteraction, validateSelectionForInteraction, applySelectionToState } from './interaction-service';

describe('interaction mapping', () => {
  it('maps interests to multi_select', () => {
    const interaction = mapPlanningDecisionToInteraction(
      createPlanningDecision({ destination_country: 'India' }),
      { destination_country: 'India' },
      [],
    );

    expect(interaction?.type).toBe('multi_select');
    expect(interaction?.field).toBe('interests');
  });

  it('maps dietary preferences to multi_select', () => {
    const interaction = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'discovery', field: 'dietary_preferences', reason: 'needs diet' },
      { destination_country: 'India', interests: ['history'] },
      [],
    );

    expect(interaction?.type).toBe('multi_select');
    expect(interaction?.field).toBe('dietary_preferences');
  });

  it('maps traveler type and occasion to single_select', () => {
    const traveler = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'discovery', field: 'traveler_type', reason: 'needs traveler type' },
      { destination_country: 'India' },
      [],
    );
    const occasion = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'discovery', field: 'occasion', reason: 'needs occasion' },
      { destination_country: 'India' },
      [],
    );

    expect(traveler?.type).toBe('single_select');
    expect(occasion?.type).toBe('single_select');
  });

  it('maps dates, duration and budget correctly', () => {
    const dates = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'trip_parameters', field: 'start_date', reason: 'needs dates' },
      { destination_country: 'India', interests: ['history'], trip_duration: '7' },
      [],
    );
    const duration = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'trip_parameters', field: 'trip_duration', reason: 'needs duration' },
      { destination_country: 'India', interests: ['history'] },
      [],
    );
    const budget = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'accommodation', field: 'budget', reason: 'needs budget' },
      { destination_country: 'India', interests: ['history'], trip_duration: '7', pace: 'balanced' },
      [],
    );

    expect(dates?.type).toBe('date_range');
    expect(duration?.type).toBe('number');
    expect(budget?.type).toBe('budget');
  });

  it('maps contradiction to clarification interaction', () => {
    const interaction = mapPlanningDecisionToInteraction(
      { action: 'clarify', stage: 'trip_parameters', field: 'trip_duration', reason: 'conflict' },
      { trip_duration: '10', start_date: '2026-09-25', end_date: '2026-09-29' },
      [{ field: 'trip_duration', existing: '10', incoming: '5', reason: 'conflict', createdAt: Date.now() }],
    );

    expect(interaction?.type).toBe('confirmation');
    expect(interaction?.field).toBe('trip_duration');
  });
});

describe('selection handling', () => {
  it('accepts valid selection and applies it to state', () => {
    const interaction = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'discovery', field: 'dietary_preferences', reason: 'need diet' },
      { destination_country: 'India' },
      [],
    );

    expect(interaction).toBeTruthy();
    const next = validateSelectionForInteraction(interaction!, ['vegetarian', 'vegan']);
    const updated = applySelectionToState({ destination_country: 'India' }, interaction!, next);

    expect(updated.dietary_preferences).toEqual(['vegetarian', 'vegan']);
  });

  it('accepts a valid date range and preserves derived date values', () => {
    const interaction = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'trip_parameters', field: 'start_date', reason: 'need dates' },
      { destination_country: 'India', interests: ['history'], trip_duration: '5' },
      [],
    );

    const updated = applySelectionToState(
      { destination_country: 'India', interests: ['history'], trip_duration: '5' },
      interaction!,
      { startDate: '2026-09-25', endDate: '2026-09-29' },
    );

    expect(updated.start_date).toBe('2026-09-25');
    expect(updated.end_date).toBe('2026-09-29');
  });

  it('rejects invalid selection', () => {
    const interaction = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'discovery', field: 'traveler_type', reason: 'need traveler' },
      { destination_country: 'India' },
      [],
    );

    expect(() => validateSelectionForInteraction(interaction!, ['alien'])).toThrow();
  });

  it('prevents arbitrary client state mutation', () => {
    const interaction = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'trip_parameters', field: 'budget', reason: 'need budget' },
      { destination_country: 'India' },
      [],
    );

    expect(() => applySelectionToState({ budget: 'low-cost' }, interaction!, { value: 'unapproved-value' })).toThrow();
  });

  it('does not re-request already-known fields', () => {
    const interaction = mapPlanningDecisionToInteraction(
      { action: 'ask_question', stage: 'discovery', field: 'interests', reason: 'need interests' },
      { destination_country: 'India', interests: ['adventure'] },
      [],
    );

    expect(interaction).toBeNull();
  });
});

describe('conversation response', () => {
  it('validates a mock conversation response', () => {
    const parsed = conversationResponseSchema.parse({
      message: 'Let’s shape the trip around what you actually enjoy. What kind of experiences are you looking for?',
      interaction: null,
      stateDelta: { interests: ['adventure'] },
      warnings: [],
      suggestions: ['Tell me what matters most'],
    });

    expect(parsed.message).toContain('What kind of experiences');
  });

  it('compacts long customer-facing responses', () => {
    const response = createConversationResponse({
        planningDecision: { action: 'ask_question', stage: 'discovery', field: 'interests', reason: 'need interests' },
        state: { destination_country: 'India' },
        contradictions: [],
        interaction: null,
        message: 'This is a very long explanation that should be compacted before it is shown to the user because the system insists on concise travel guidance without extra filler and context.',
      });

    expect(response.message.split(/(?<=[.!?])\s+/).length).toBeLessThanOrEqual(5);
    expect(response.message).toContain('compacted');
  });

  it('rejects malformed LLM output', () => {
    expect(() =>
      conversationResponseSchema.parse({
        message: '',
        interaction: { type: 'text' },
      }),
    ).toThrow();
  });
});
