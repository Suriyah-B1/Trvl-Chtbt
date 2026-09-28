import { describe, expect, it } from 'vitest';

import { createTripRecommendations } from './service';
import type { TripRecommendations, TripRequest } from './schema';

const request: TripRequest = {
  country: 'Italy',
  vibes: ['culture_and_history', 'food_and_drink'],
  dietary: ['vegetarian'],
  occasion: 'honeymoon',
  pace: 'balanced',
  startDate: '2026-10-01',
  endDate: '2026-10-07',
};

const recommendations: TripRecommendations = {
  tripDetails: { country: 'Italy', days: 1, nights: 0, occasion: 'birthday', pace: 'relaxed' },
  recommendedStates: [{
    stateName: 'Tuscany',
    photoSearchQuery: 'Tuscany famous landmark',
    matchReason: 'Art, history, and food fit the selected trip style.',
    cities: [{
      cityName: 'Florence',
      photoSearchQuery: 'Florence Italy historic center',
      description: 'A walkable Renaissance city.',
      placesToVisit: [{
        name: 'Uffizi Gallery',
        photoSearchQuery: 'Uffizi Gallery Florence',
        category: 'Culture & History',
        description: 'Renaissance art and architecture.',
        vibesMatched: ['Culture & History'],
      }],
    }],
  }],
};

describe('trip recommendation service', () => {
  it('validates trip input and calculates inclusive days and nights from dates', async () => {
    const result = await createTripRecommendations(request, {
      async generateTripRecommendations(received) {
        expect(received).toEqual(request);
        return recommendations;
      },
    });

    expect(result.tripDetails).toEqual({
      country: 'Italy',
      days: 7,
      nights: 6,
      occasion: 'honeymoon',
      pace: 'balanced',
    });
  });

  it('rejects an end date that is not after the start date before calling the provider', async () => {
    let called = false;
    await expect(createTripRecommendations({ ...request, endDate: request.startDate }, {
      async generateTripRecommendations() {
        called = true;
        return recommendations;
      },
    })).rejects.toThrow();
    expect(called).toBe(false);
  });

  it('rejects malformed model output instead of returning an invalid trip plan', async () => {
    await expect(createTripRecommendations(request, {
      async generateTripRecommendations() {
        return { recommendedStates: [] } as unknown as TripRecommendations;
      },
    })).rejects.toThrow();
  });

  it('accepts every relevant state without a fixed result-count cap', async () => {
    const manyStates = Array.from({ length: 12 }, (_, index) => ({
      stateName: `Region ${index + 1}`,
      photoSearchQuery: `Region ${index + 1} famous landmark`,
      matchReason: 'Matches the selected travel preferences.',
      cities: [{
        cityName: `City ${index + 1}`,
        photoSearchQuery: `City ${index + 1} landmark`,
        description: 'A relevant destination city.',
        placesToVisit: [{
          name: `Place ${index + 1}`,
          photoSearchQuery: `Place ${index + 1}`,
          category: 'Culture & History',
          description: 'A relevant place to visit.',
          vibesMatched: ['Culture & History'],
        }],
      }],
    }));
    const result = await createTripRecommendations(request, {
      async generateTripRecommendations() {
        return { ...recommendations, recommendedStates: manyStates };
      },
    });

    expect(result.recommendedStates).toHaveLength(12);
  });
});