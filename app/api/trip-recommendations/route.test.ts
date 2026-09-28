import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

const body = {
  country: 'Italy',
  vibes: ['culture_and_history', 'food_and_drink'],
  dietary: ['vegetarian'],
  occasion: 'honeymoon',
  pace: 'balanced',
  startDate: '2026-10-01',
  endDate: '2026-10-07',
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('trip recommendations route', () => {
  it('sends country, vibes, dietary preferences, occasion, pace, and dates to Gemini', async () => {
    vi.stubEnv('TRAVEL_AI_PROVIDER', 'openai');
    vi.stubEnv('TRAVEL_AI_API_KEY', 'test-secret');
    vi.stubEnv('TRAVEL_AI_MODEL', 'gemini-test-model');
    vi.stubEnv('TRAVEL_AI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai/');

    const responseObject = {
      tripSummary: { country: 'Italy', days: 7, nights: 6, occasion: 'honeymoon', pace: 'balanced' },
      recommendedCities: [{
        cityName: 'Florence',
        searchQuery: 'Florence Italy historic center',
        matchReason: 'Renaissance culture and dining suit this trip.',
        summary: 'A walkable city of art and architecture.',
        recommendedAttractions: [{
          name: 'Uffizi Gallery',
          searchQuery: 'Uffizi Gallery Florence',
          category: 'Culture & History',
          description: 'A major collection of Renaissance art.',
        }],
      }],
    };
    let sentBody: { model: string; messages: Array<{ role: string; content: string }>; response_format: unknown } | undefined;
    vi.stubGlobal('fetch', vi.fn(async (_input: string, init?: RequestInit) => {
      sentBody = JSON.parse(String(init?.body)) as typeof sentBody;
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify(responseObject) } }],
      }), { status: 200 });
    }));

    const response = await POST(new Request('http://localhost/api/trip-recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }));
    const result = await response.json();
    const prompt = sentBody?.messages[1]?.content ?? '';

    expect(response.status).toBe(200);
    expect(prompt).toContain('Italy');
    expect(prompt).toContain('culture_and_history');
    expect(prompt).toContain('food_and_drink');
    expect(prompt).toContain('vegetarian');
    expect(prompt).toContain('honeymoon');
    expect(prompt).toContain('balanced');
    expect(prompt).toContain('2026-10-01');
    expect(prompt).toContain('2026-10-07');
    expect(sentBody?.response_format).toBeDefined();
    expect(result.tripSummary).toEqual({ country: 'Italy', days: 7, nights: 6, occasion: 'honeymoon', pace: 'balanced' });
    expect(result.recommendedCities[0].cityName).toBe('Florence');
  });

  it('rejects invalid input without calling Gemini', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    const response = await POST(new Request('http://localhost/api/trip-recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, country: '' }),
    }));

    expect(response.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
});