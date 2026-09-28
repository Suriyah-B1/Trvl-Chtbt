import { describe, expect, it, vi } from 'vitest';

import { OpenMeteoRawClimateProvider, determineClimateMode } from './provider';
import { InMemoryClimateCache, OpenMeteoClimateService, normalizeClimateData } from './climate-service';
import { evaluateDateSuitability } from './suitability-service';
import type { NormalizedClimate, RawClimateData } from './types';

const now = new Date('2026-09-25T12:00:00.000Z');

const rawClimate = (overrides: Partial<RawClimateData> = {}): RawClimateData => ({
  destination: 'Rishikesh',
  date_range: { start_date: '2026-09-27', end_date: '2026-09-29' },
  mode: 'forecast',
  source: 'open-meteo',
  latitude: 30.1,
  longitude: 78.3,
  daily: [
    { date: '2026-09-27', temperature_min_c: 20, temperature_max_c: 29, precipitation_mm: 2 },
    { date: '2026-09-28', temperature_min_c: 21, temperature_max_c: 30, precipitation_mm: 3 },
  ],
  retrieved_at: '2026-09-25T12:00:00.000Z',
  ...overrides,
});

describe('climate date handling', () => {
  it('distinguishes forecast, historical, and long-range climate windows', () => {
    expect(determineClimateMode({ start_date: '2026-09-27', end_date: '2026-09-29' }, now)).toBe('forecast');
    expect(determineClimateMode({ start_date: '2026-09-20', end_date: '2026-09-22' }, now)).toBe('historical');
    expect(determineClimateMode({ start_date: '2027-02-01', end_date: '2027-02-10' }, now)).toBe('climatology');
    expect(determineClimateMode({ start_date: '2026-10-10', end_date: '2026-10-25' }, now)).toBe('climatology');
  });

  it('rejects an invalid date range before retrieval', async () => {
    const provider = new OpenMeteoRawClimateProvider(vi.fn(), () => now);
    await expect(provider.getClimate('Rishikesh', { start_date: '2026-09-30', end_date: '2026-09-29' })).rejects.toThrow();
  });
});

describe('climate normalization', () => {
  it('normalizes valid forecast data', () => {
    const climate = normalizeClimateData(rawClimate());

    expect(climate).toMatchObject({
      destination: 'Rishikesh',
      data_mode: 'forecast',
      expected_temperature_range: { min_c: 20, max_c: 30 },
      precipitation: { total_mm: 5, average_daily_mm: 2.5 },
      data_availability: 'available',
    });
    expect(climate.weather_caveats).toContain('Forecast conditions can change as the travel date approaches.');
  });

  it('normalizes climatology without presenting it as a forecast', () => {
    const climate = normalizeClimateData(rawClimate({
      mode: 'climatology',
      daily: [
        { date: '2027-02-01', temperature_mean_c: 24, precipitation_mm: 1 },
      ],
    }));

    expect(climate.data_mode).toBe('climatology');
    expect(climate.weather_caveats).toContain('This is seasonal climate guidance, not a daily forecast.');
  });

  it('represents missing and partial values explicitly', () => {
    const partial = normalizeClimateData(rawClimate({
      daily: [{ date: '2026-09-27', temperature_min_c: 20, temperature_max_c: null }],
    }));
    const unavailable = normalizeClimateData(rawClimate({ daily: [] }));

    expect(partial.data_availability).toBe('partial');
    expect(unavailable.data_availability).toBe('unavailable');
    expect(unavailable.comfort_indicator).toBe('unknown');
  });
});

describe('Open-Meteo climate provider', () => {
  it('normalizes a provider response through geocoding and forecast retrieval', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes('geocoding')) {
        return new Response(JSON.stringify({ results: [{ latitude: 30.1, longitude: 78.3 }] }), { status: 200 });
      }
      return new Response(JSON.stringify({
        daily: {
          time: ['2026-09-27'],
          temperature_2m_min: [20],
          temperature_2m_max: [29],
          precipitation_sum: [2],
        },
      }), { status: 200 });
    });
    const provider = new OpenMeteoRawClimateProvider(fetchImpl, () => now);
    const service = new OpenMeteoClimateService(provider);

    const climate = await service.getClimate('Rishikesh', { start_date: '2026-09-27', end_date: '2026-09-27' });

    expect(climate.data_mode).toBe('forecast');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('returns unavailable data after provider failure and caches the result', async () => {
    const getClimate = vi.fn(async () => { throw new Error('offline'); });
    const service = new OpenMeteoClimateService({ getClimate }, new InMemoryClimateCache());

    const first = await service.getClimate('Rishikesh', { start_date: '2027-02-01', end_date: '2027-02-03' });
    const second = await service.getClimate('Rishikesh', { start_date: '2027-02-01', end_date: '2027-02-03' });

    expect(first.data_availability).toBe('unavailable');
    expect(second).toEqual(first);
    expect(getClimate).toHaveBeenCalledTimes(1);
  });
});

describe('deterministic date suitability', () => {
  const suitableClimate = normalizeClimateData(rawClimate());

  it('returns suitable for comfortable low-rain dates', () => {
    const result = evaluateDateSuitability('Rishikesh', {
      climate: suitableClimate,
      state: { start_date: '2026-09-27', end_date: '2026-09-29', interests: ['culture_and_history'] },
    });

    expect(result.classification).toBe('suitable');
    expect(result.evaluated).toBe(true);
    expect(result.factors.length).toBeGreaterThan(1);
  });

  it('returns mixed and challenging with transparent rainfall factors', () => {
    const mixedClimate = normalizeClimateData(rawClimate({
      daily: [{ date: '2026-09-27', temperature_min_c: 20, temperature_max_c: 29, precipitation_mm: 10 }],
    }));
    const challengingClimate = normalizeClimateData(rawClimate({
      daily: [{ date: '2026-09-27', temperature_min_c: 20, temperature_max_c: 29, precipitation_mm: 20 }],
    }));

    expect(evaluateDateSuitability('Rishikesh', {
      climate: mixedClimate,
      state: { start_date: '2026-09-27', end_date: '2026-09-27', interests: ['adventure'] },
    }).classification).toBe('mixed');
    expect(evaluateDateSuitability('Rishikesh', {
      climate: challengingClimate,
      state: { start_date: '2026-09-27', end_date: '2026-09-27', interests: ['adventure'] },
    }).classification).toBe('challenging');
  });

  it('returns insufficient data without dates or climate values', () => {
    const unavailable = normalizeClimateData(rawClimate({ daily: [] }));

    expect(evaluateDateSuitability('Rishikesh', {
      climate: suitableClimate,
      state: {},
    }).classification).toBe('insufficient_data');
    expect(evaluateDateSuitability('Rishikesh', {
      climate: unavailable,
      state: { start_date: '2026-09-27', end_date: '2026-09-29' },
    }).classification).toBe('insufficient_data');
  });

  it('does not classify partial provider data as suitable', () => {
    const partialClimate = normalizeClimateData(rawClimate({
      daily: [{ date: '2026-09-27', temperature_min_c: 20, temperature_max_c: null }],
    }));

    const result = evaluateDateSuitability('Rishikesh', {
      climate: partialClimate,
      state: { start_date: '2026-09-27', end_date: '2026-09-27' },
    });

    expect(result.classification).toBe('insufficient_data');
    expect(result.evaluated).toBe(false);
  });

  it('blocks evaluation when the state has a date contradiction', () => {
    const result = evaluateDateSuitability('Rishikesh', {
      climate: suitableClimate,
      state: { start_date: '2026-09-27', end_date: '2026-09-29', interests: ['adventure'] },
      contradictions: [{
        field: 'trip_duration',
        existing: '15',
        incoming: '3 calendar days / 2 nights',
        reason: 'Trip duration conflicts with the selected date range.',
        createdAt: Date.now(),
      }],
    });

    expect(result.evaluated).toBe(false);
    expect(result.classification).toBe('insufficient_data');
    expect(result.factors[0]?.status).toBe('blocked');
  });
});
