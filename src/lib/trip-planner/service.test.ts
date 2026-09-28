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
  tripSummary: { country: 'Italy', days: 1, nights: 0, occasion: 'birthday', pace: 'relaxed' },
  recommendedCities: [{
    cityName: 'Florence',
    searchQuery: 'Florence Italy historic center',
    matchReason: 'Art, history, and food fit the selected trip style.',
    summary: 'A walkable Renaissance city.',
    recommendedAttractions: [{
      name: 'Uffizi Gallery',
      searchQuery: 'Uffizi Gallery Florence',
      category: 'Culture & History',
      description: 'Renaissance art and architecture.',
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

    expect(result.tripSummary).toEqual({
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
        return { recommendedCities: [] } as unknown as TripRecommendations;
      },
    })).rejects.toThrow();
  });
});