import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function useGeminiTestConfig() {
  vi.stubEnv('TRAVEL_AI_PROVIDER', 'openai');
  vi.stubEnv('TRAVEL_AI_API_KEY', 'test-secret');
  vi.stubEnv('TRAVEL_AI_MODEL', 'gemini-test-model');
  vi.stubEnv('TRAVEL_AI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai/');
}

describe('trip chat route', () => {
  it('accumulates a free-text Rajasthan request and advances to the style step', async () => {
    useGeminiTestConfig();
    let requestBody: { messages: Array<{ role: string; content: string }> } | undefined;
    vi.stubGlobal('fetch', vi.fn(async (_input: string, init?: RequestInit) => {
      requestBody = JSON.parse(String(init?.body)) as typeof requestBody;
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({
        country: 'India',
        region: 'Rajasthan',
        tripDurationDays: 5,
        travelMonth: 'December',
      }) } }] }), { status: 200 });
    }));

    const response = await POST(new Request('http://localhost/api/trip-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messageText: 'I want to visit Rajasthan for 5 days in December.',
        tripContext: { vibes: [], dietary: [] },
      }),
    }));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.tripContext).toMatchObject({
      country: 'India',
      region: 'Rajasthan',
      tripDurationDays: 5,
      travelMonth: 'December',
    });
    expect(result.activeStep).toBe('STYLE');
    expect(result.messageText).toContain('What kinds of experiences');
    expect(result.uiWidget).toBeNull();
    expect(requestBody?.messages[1]?.content).toContain('Rajasthan for 5 days in December');
  });

  it('returns a structured state carousel when a free-text turn completes the context', async () => {
    useGeminiTestConfig();
    const requests: Array<{ messages: Array<{ role: string; content: string }> }> = [];
    const statesResponse = {
      tripDetails: { country: 'India', days: 5, nights: 4, occasion: 'honeymoon', pace: 'balanced' },
      recommendedStates: [{
        stateName: 'Rajasthan',
        photoSearchQuery: 'Rajasthan royal palace',
        matchReason: 'Heritage and vegetarian dining match your preferences.',
        cities: [{
          cityName: 'Udaipur',
          photoSearchQuery: 'Udaipur City Palace Lake Pichola',
          description: 'A romantic heritage city.',
          placesToVisit: [{
            name: 'City Palace',
            photoSearchQuery: 'City Palace Udaipur',
            category: 'Culture & History',
            description: 'A palace overlooking Lake Pichola.',
            vibesMatched: ['Culture & History'],
            dietaryOptions: ['vegetarian'],
          }],
        }],
      }],
    };

    vi.stubGlobal('fetch', vi.fn(async (_input: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as typeof requests[number];
      requests.push(body);
      const content = requests.length === 1
        ? JSON.stringify({ vibes: ['culture_and_history'], occasion: 'honeymoon', pace: 'balanced' })
        : JSON.stringify(statesResponse);
      return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
    }));

    const response = await POST(new Request('http://localhost/api/trip-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messageText: 'We want a balanced honeymoon focused on culture and history.',
        tripContext: {
          country: 'India',
          region: 'Rajasthan',
          vibes: [],
          dietary: ['vegetarian'],
          startDate: '2026-10-20',
          endDate: '2026-10-24',
        },
      }),
    }));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.activeStep).toBe('RECOMMENDATIONS');
    expect(result.tripContext).toMatchObject({
      country: 'India',
      region: 'Rajasthan',
      vibes: ['culture_and_history'],
      dietary: ['vegetarian'],
      occasion: 'honeymoon',
      pace: 'balanced',
    });
    expect(result.uiWidget.type).toBe('STATE_CAROUSEL');
    expect(result.uiWidget.states[0].cities[0].placesToVisit[0].name).toBe('City Palace');
    expect(result.messageText).toContain('India');
    expect(requests).toHaveLength(2);
  });
});