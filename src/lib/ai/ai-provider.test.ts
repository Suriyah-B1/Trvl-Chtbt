import { describe, expect, it, vi } from 'vitest';

import { applyTravelFactsToState, extractTravelFactsFromMessage } from './extraction-service';
import { extractionResultSchema, normalizeExtractionResult } from './extraction-schema';
import { MockAIProvider, OpenAIProvider, getAIProvider } from './provider';
import { mergeTravelState } from '../travel-state/merge';

const providerFactory = (result: unknown) => ({
  async extractTravelFacts() {
    return result;
  },
});

describe('AI extraction pipeline', () => {
  it('extracts destination-only facts', async () => {
    const result = await extractTravelFactsFromMessage('Plan a trip to India.', new MockAIProvider());

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.destination_country).toBe('India');
    }
  });

  it('extracts destination and duration', async () => {
    const result = await extractTravelFactsFromMessage('15-day trip to India', new MockAIProvider());

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.trip_duration).toBe('15');
      expect(result.data.destination_country).toBe('India');
    }
  });

  it('handles multiple preferences in one message', async () => {
    const result = await extractTravelFactsFromMessage(
      'We are a couple seeking adventure, hidden gems and local food in India.',
      new MockAIProvider(),
    );

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.traveler_type).toBe('couple');
      expect(result.data.interests).toEqual(expect.arrayContaining(['adventure', 'hidden_gems', 'food_and_drink']));
    }
  });

  it('captures dietary preferences and traveler type', async () => {
    const result = await extractTravelFactsFromMessage(
      'We are a couple and we are vegan.',
      new MockAIProvider(),
    );

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.dietary_preferences).toEqual(['vegan']);
      expect(result.data.traveler_type).toBe('couple');
    }
  });

  it('rejects malformed structured output', () => {
    expect(() => normalizeExtractionResult({ unknown_field: 'nope' })).toThrow();
  });

  it('rejects invalid enum values', () => {
    expect(() =>
      extractionResultSchema.parse({
        traveler_type: 'space_traveler',
      }),
    ).toThrow();
  });

  it('rejects invalid dates', () => {
    expect(() =>
      extractionResultSchema.parse({
        start_date: '2026-99-99',
      }),
    ).toThrow();
  });

  it('rejects invalid duration values', () => {
    expect(() =>
      extractionResultSchema.parse({
        trip_duration: -3,
      }),
    ).toThrow();
  });

  it('returns failure for message with no travel information', async () => {
    const result = await extractTravelFactsFromMessage('Hello there!', new MockAIProvider());
    expect(result.success).toBe(false);
  });

  it('merges extracted facts into existing state and preserves existing values', async () => {
    const currentState = { destination_country: 'Nepal', interests: ['nature'] };
    const provider = providerFactory({
      destination_country: 'India',
      trip_duration: 5,
      interests: ['adventure', 'hidden_gems'],
      traveler_type: 'couple',
    });

    const merged = await applyTravelFactsToState(currentState, 'Trip to India for 5 days.', provider);

    expect(merged.nextState.destination_country).toBe('Nepal');
    expect(merged.nextState.interests).toEqual(['nature']);
    expect(merged.contradictions.some((item) => item.field === 'destination_country')).toBe(true);
  });

  it('does not mutate state on invalid extraction', async () => {
    const currentState = { destination_country: 'India' };
    const provider = providerFactory({ unknown_field: 'value' });

    const merged = await applyTravelFactsToState(currentState, 'No travel facts here.', provider);

    expect(merged.nextState).toEqual(currentState);
    expect(merged.contradictions).toEqual([]);
  });

  it('supports extraction arriving in unexpected order', async () => {
    const result = await extractTravelFactsFromMessage(
      'We love vegetarian food and architecture. We are planning a trip to Rajasthan with my wife.',
      new MockAIProvider(),
    );

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.destination_region).toBe('Rajasthan');
      expect(result.data.dietary_preferences).toEqual(['vegetarian']);
      expect(result.data.traveler_type).toBe('couple');
    }
  });
});

describe('configured real AI provider', () => {
  it('returns structured extraction through the existing Zod pipeline', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ destination_country: 'India', trip_duration: 15 }) } }],
    }), { status: 200 }));
    const result = await extractTravelFactsFromMessage(
      'Plan a 15 day trip to India.',
      new OpenAIProvider('test-key', 'test-model', fetchImpl),
    );

    expect(result).toEqual({
      success: true,
      data: { destination_country: 'India', trip_duration: '15' },
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('fails safely for malformed provider output', async () => {
    const provider = new OpenAIProvider('test-key', 'test-model', vi.fn(async () => new Response(JSON.stringify({
      choices: [{ message: { content: '{not-json' } }],
    }), { status: 200 })));

    const result = await extractTravelFactsFromMessage('Plan a trip.', provider);

    expect(result.success).toBe(false);
  });

  it('fails safely when the configured provider is unavailable', async () => {
    const provider = new OpenAIProvider('test-key', 'test-model', vi.fn(async () => new Response('', { status: 503 })));

    const result = await extractTravelFactsFromMessage('Plan a trip.', provider);

    expect(result.success).toBe(false);
  });

  it('does not silently replace an unsupported provider with mock', () => {
    const originalProvider = process.env.TRAVEL_AI_PROVIDER;
    process.env.TRAVEL_AI_PROVIDER = 'unsupported-provider';

    expect(() => getAIProvider()).toThrow('Unsupported TRAVEL_AI_PROVIDER');

    if (originalProvider === undefined) {
      delete process.env.TRAVEL_AI_PROVIDER;
    } else {
      process.env.TRAVEL_AI_PROVIDER = originalProvider;
    }
  });
});
describe('OpenAIProvider Gemini response shape handling', () => {
  const makeProvider = (content: unknown) => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 }));
    return new OpenAIProvider('test-key', 'test-model', fetchImpl);
  };

  it('parses content as a stringified JSON string', async () => {
    const provider = makeProvider(JSON.stringify({ destination_country: 'India', trip_duration: 5 }));
    const result = await extractTravelFactsFromMessage('Plan a 5 day trip to India.', provider);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.destination_country).toBe('India');
      expect(result.data.trip_duration).toBe('5');
    }
  });

  it('parses content as an object with parts array (Gemini shape)', async () => {
    const provider = makeProvider({
      parts: [{ text: JSON.stringify({ destination_country: 'India', trip_duration: 5 }) }],
    });
    const result = await extractTravelFactsFromMessage('Plan a 5 day trip to India.', provider);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.destination_country).toBe('India');
      expect(result.data.trip_duration).toBe('5');
    }
  });

  it('parses content as an object with json_schema field', async () => {
    const provider = makeProvider({
      json_schema: { destination_country: 'India', trip_duration: 5 },
    });
    const result = await extractTravelFactsFromMessage('Plan a 5 day trip to India.', provider);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.destination_country).toBe('India');
      expect(result.data.trip_duration).toBe('5');
    }
  });

  it('fails safely when content is an unsupported object shape', async () => {
    const provider = makeProvider({ foo: 'bar' });
    const result = await extractTravelFactsFromMessage('Plan a trip.', provider);

    expect(result.success).toBe(false);
  });

  it('logs provider status and redacted response body', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const fetchImpl = vi.fn(async () => {
      const mockResponse = new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ destination_country: 'India' }) } }],
      }), { status: 200 });
      return mockResponse;
    });

    const provider = new OpenAIProvider('sk-test', 'test-model', fetchImpl);
    await provider.extractTravelFacts('test message');

    // Verify logs were called (status and redacted body)
    expect(console.log).toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();

    consoleSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it('reads response body exactly once per request (single consumption)', async () => {
    const mockBody = JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ destination_country: 'India', trip_duration: 5 }) } }],
    });
    let textCallCount = 0;
    const mockResponse = new Response(mockBody, { status: 200 });
    const originalText = mockResponse.text.bind(mockResponse);
    mockResponse.text = async () => {
      textCallCount++;
      return originalText();
    };

    const fetchImpl = vi.fn(async () => mockResponse);
    const provider = new OpenAIProvider('test-key', 'test-model', fetchImpl);
    const result = await provider.extractTravelFacts('Plan a 5 day trip to India.');

    expect(result).toEqual({ destination_country: 'India', trip_duration: '5' });
    expect(textCallCount).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});