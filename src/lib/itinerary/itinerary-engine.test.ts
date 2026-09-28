import { describe, expect, it } from 'vitest';

import { createTripItinerary } from './itinerary-engine';

describe('itinerary engine', () => {
  it('creates a deterministic trip plan for a selected destination', () => {
    const itinerary = createTripItinerary({
      destination_country: 'India',
      selected_destination: 'Rishikesh',
      trip_duration: '5',
      interests: ['adventure', 'wellness'],
      dietary_preferences: ['vegan'],
      traveler_type: 'couple',
      pace: 'balanced',
      budget: 'mid_range',
      hotel_vibe: 'comfortable',
      start_date: '2026-11-10',
      end_date: '2026-11-14',
    });

    expect(itinerary.destination).toBe('Rishikesh');
    expect(itinerary.summary).toContain('Rishikesh');
    expect(itinerary.days.length).toBe(5);
    expect(itinerary.days.map((day) => day.date)).toEqual([
      '2026-11-10',
      '2026-11-11',
      '2026-11-12',
      '2026-11-13',
      '2026-11-14',
    ]);
    expect(itinerary.highlights.length).toBeGreaterThan(0);
    expect(itinerary.traveler_type).toBe('couple');
    expect(itinerary.dietary_preferences).toEqual(['vegan']);
    expect(itinerary.overview).toContain('Vegan');
  });

  it('supports one-day and two-day plans without inventing extra days', () => {
    expect(createTripItinerary({ selected_destination: 'Kyoto', trip_duration: '1' }).days).toHaveLength(1);
    expect(createTripItinerary({ selected_destination: 'Kyoto', trip_duration: '2' }).days).toHaveLength(2);
  });

  it('blocks generation while contradictions remain unresolved', () => {
    expect(() => createTripItinerary(
      { selected_destination: 'Rishikesh', trip_duration: '15' },
      undefined,
      [{
        field: 'trip_duration',
        existing: '15',
        incoming: '5 calendar days / 4 nights',
        reason: 'Trip duration conflicts with the selected date range.',
        createdAt: Date.now(),
      }],
    )).toThrow();
  });
});
