import { describe, expect, it } from 'vitest';

import { getDestinationProvider } from './provider';
import {
  createCandidateExplanation,
  generateDestinationRecommendations,
  toDestinationCards,
  toDestinationCriteria,
} from './recommendation-service';
import { destinationRecommendationSchema } from './schema';
import type { DestinationCandidate, DestinationProvider } from './types';
import { createPlanningDecision } from '../planning/planning-engine';
import { mergeTravelState } from '../travel-state/merge';

const provider = getDestinationProvider();

describe('destination candidate generation and filtering', () => {
  it('generates multiple Indian adventure candidates', async () => {
    const result = await generateDestinationRecommendations(
      { destination_country: 'India', interests: ['adventure'] },
      provider,
    );

    expect(result.candidates.length).toBeGreaterThan(1);
    expect(result.candidates.every(({ candidate }) => candidate.country === 'India')).toBe(true);
  });

  it('supports culture and multiple interests', async () => {
    const culture = await generateDestinationRecommendations(
      { destination_country: 'India', interests: ['culture_and_history'] },
      provider,
    );
    const combined = await generateDestinationRecommendations(
      { destination_country: 'India', interests: ['adventure', 'hidden_gems'] },
      provider,
    );

    expect(culture.candidates.some(({ candidate }) => candidate.name === 'Jaipur')).toBe(true);
    expect(combined.candidates.some(({ candidate }) => candidate.name === 'Rishikesh')).toBe(true);
    expect(combined.candidates.some(({ candidate }) => candidate.name === 'Meghalaya')).toBe(true);
  });

  it('filters by traveler type, duration, budget, country, and region', async () => {
    const result = await generateDestinationRecommendations(
      {
        destination_country: 'India',
        destination_region: 'Uttarakhand',
        traveler_type: 'couple',
        trip_duration: '15',
        budget: 'mid_range',
      },
      provider,
    );

    expect(result.candidates.map(({ candidate }) => candidate.name)).toEqual(['Rishikesh']);

    const wrongCountry = await generateDestinationRecommendations({ destination_country: 'Nepal' }, provider);
    const wrongRegion = await generateDestinationRecommendations({ destination_country: 'India', destination_region: 'Kyushu' }, provider);
    expect(wrongCountry.candidates).toEqual([]);
    expect(wrongRegion.candidates).toEqual([]);
  });

  it('treats unknown candidate criteria as unknown rather than incompatible', async () => {
    const unknownCandidate: DestinationCandidate = {
      id: 'unknown-demo',
      name: 'Unknown Demo',
      country: 'India',
      region: 'Demo',
      short_description: 'A candidate with no supporting fit metadata.',
    };
    const unknownProvider: DestinationProvider = {
      async getCandidates() {
        return [unknownCandidate];
      },
      async getCandidateById() {
        return unknownCandidate;
      },
    };

    const result = await generateDestinationRecommendations(
      { destination_country: 'India', interests: ['adventure'], traveler_type: 'solo' },
      unknownProvider,
    );

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]?.match_factors.every((factor) => factor.status === 'unknown')).toBe(true);
  });

  it('returns no candidates when simultaneous constraints conflict', async () => {
    const result = await generateDestinationRecommendations(
      { destination_country: 'India', interests: ['adventure'], traveler_type: 'family', budget: 'luxury' },
      provider,
    );

    expect(result.candidates).toEqual([]);
  });
});

describe('destination scoring and cards', () => {
  it('is deterministic and exposes transparent factors', async () => {
    const state = { destination_country: 'India', interests: ['adventure', 'hidden_gems'], trip_duration: '15' };
    const first = await generateDestinationRecommendations(state, provider);
    const second = await generateDestinationRecommendations(state, provider);

    expect(first).toEqual(second);
    expect(first.candidates[0]?.match_factors.length).toBeGreaterThan(0);
    expect(first.metadata.generated_by).toBe('deterministic_rules');
    expect(first.candidates[0]?.score).toBeGreaterThanOrEqual(first.candidates[1]?.score ?? 0);
  });

  it('creates structured destination cards without choosing a best destination', async () => {
    const recommendation = await generateDestinationRecommendations(
      { destination_country: 'India', interests: ['adventure'] },
      provider,
    );
    const cards = toDestinationCards(recommendation);

    expect(cards[0]).toMatchObject({ id: recommendation.candidates[0]?.candidate.id });
    expect(cards[0]?.description).toBeTruthy();
    expect(createCandidateExplanation({ interests: ['adventure'] }, cards.length)).not.toContain('best');
    expect(destinationRecommendationSchema.parse(recommendation)).toEqual(recommendation);
  });
});

describe('destination selection flow', () => {
  it('preserves state and moves to the next planning stage after selection', () => {
    const initial = mergeTravelState({}, {
      destination_country: 'India',
      trip_duration: '15',
      interests: ['adventure', 'hidden_gems'],
      dietary_preferences: ['vegan'],
    });
    const selected = mergeTravelState(initial.nextState, { selected_destination: 'rishikesh-india' });
    const decision = createPlanningDecision(selected.nextState, selected.contradictions);

    expect(selected.nextState).toMatchObject({
      destination_country: 'India',
      trip_duration: '15',
      interests: ['adventure', 'hidden_gems'],
      dietary_preferences: ['vegan'],
      selected_destination: 'rishikesh-india',
    });
    expect(decision.stage).toBe('trip_parameters');
  });

  it('keeps a candidate from another state unavailable', async () => {
    const india = await generateDestinationRecommendations({ destination_country: 'India', interests: ['adventure'] }, provider);
    const nepal = await generateDestinationRecommendations({ destination_country: 'Nepal', interests: ['adventure'] }, provider);

    expect(india.candidates.some(({ candidate }) => candidate.id === 'rishikesh-india')).toBe(true);
    expect(nepal.candidates.some(({ candidate }) => candidate.id === 'rishikesh-india')).toBe(false);
  });

  it('maps state into provider criteria without changing it', () => {
    const state = { destination_country: 'India', interests: ['adventure'], activities: ['rafting'] };
    expect(toDestinationCriteria(state)).toMatchObject(state);
  });
});
