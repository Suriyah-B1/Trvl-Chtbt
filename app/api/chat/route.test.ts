import { describe, expect, it, vi } from 'vitest';
import { POST } from './route';

describe('chat route handler', () => {
  it('returns 400 when message is empty and no selection is provided', async () => {
    const req = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.message).toContain('Please provide a travel message');
  });

  it('processes a valid travel message and creates/updates a session', async () => {
    const req = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'I want to travel to India for 10 days.',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sessionId).toBeDefined();
    expect(body.state).toBeDefined();
    expect(body.state.destination_country).toBe('India');
    expect(body.message).toBeDefined();
  });

  it('rejects stale or invalid interaction selections with 400', async () => {
    const req = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interaction: {
          field: 'destination_country',
          type: 'single_select',
          prompt: 'Select country',
          options: [{ value: 'India', label: 'India' }],
        },
        selection: 'India',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.message).toContain('safely process');
  });

  it('handles malformed JSON request bodies without unhandled crash', async () => {
    const req = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'invalid-json',
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.message).toContain('Please provide a travel message');
  });

  it('preserves the same session ID and advances state across requests', async () => {
    const req1 = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'india',
      }),
    });

    const res1 = await POST(req1);
    expect(res1.status).toBe(200);
    const body1 = await res1.json();
    const sessionId = body1.sessionId;
    expect(sessionId).toBeDefined();
    expect(body1.state.destination_country).toBe('India');
    expect(body1.message).not.toContain('One quick detail will help');

    const req2 = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        message: 'h',
      }),
    });

    const res2 = await POST(req2);
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.sessionId).toBe(sessionId);
    expect(body2.state.destination_country).toBe('India');
  });

  it('uses a provided valid session ID instead of silently creating a different one', async () => {
    const sessionId = '123e4567-e89b-42d3-a456-426614174000';

    const res = await POST(new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'india',
        sessionId,
      }),
    }));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sessionId).toBe(sessionId);
    expect(body.state.destination_country).toBe('India');
  });

  it('handles multi-turn conversation preserving session state across requests', async () => {
    // Step 1: Initial chat message establishing country
    const req1 = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'I want to visit India.',
      }),
    });

    const res1 = await POST(req1);
    expect(res1.status).toBe(200);
    const body1 = await res1.json();
    const sessionId = body1.sessionId;
    expect(sessionId).toBeDefined();
    expect(body1.state.destination_country).toBe('India');

    // Step 2: Next chat message in the same session specifying trip duration
    const req2 = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        message: 'We are staying for 14 days and we are a couple.',
      }),
    });

    const res2 = await POST(req2);
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.sessionId).toBe(sessionId);
    expect(body2.state.destination_country).toBe('India');
  });

  it('creates a fresh session when no session ID is supplied and keeps separate sessions isolated', async () => {
    const req1 = await POST(new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'india' }),
    }));
    const body1 = await req1.json();

    const req2 = await POST(new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'I want to travel to India for 10 days.', sessionId: 'not-a-valid-session-id' }),
    }));
    const body2 = await req2.json();

    expect(body1.sessionId).toBeDefined();
    expect(body2.sessionId).toBeDefined();
    expect(body1.sessionId).not.toBe(body2.sessionId);
    expect(body1.state.destination_country).toBe('India');
    expect(body2.state.destination_country).toBe('India');
  });

  it('preserves contradictions when conflicting information is supplied', async () => {
    // Step 1: Set destination to India
    const req1 = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'I want to travel to India.',
      }),
    });

    const res1 = await POST(req1);
    const body1 = await res1.json();
    const sessionId = body1.sessionId;

    // Step 2: Introduce conflicting destination country
    const req2 = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        message: 'Actually I want to visit Japan instead.',
      }),
    });

    const res2 = await POST(req2);
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.contradictions).toBeDefined();
  });

  it('sends the selected experience with the stored destination and returns Gemini recommendations', async () => {
    vi.stubEnv('TRAVEL_AI_PROVIDER', 'openai');
    vi.stubEnv('TRAVEL_AI_API_KEY', 'test-secret');
    vi.stubEnv('TRAVEL_AI_MODEL', 'gemini-test-model');
    vi.stubEnv('TRAVEL_AI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai/');

    const providerRequests: Array<{ messages: Array<{ role: string; content: string }> }> = [];
    vi.stubGlobal('fetch', vi.fn(async (_input: string, init?: RequestInit) => {
      const requestBody = JSON.parse(String(init?.body)) as { messages: Array<{ role: string; content: string }> };
      providerRequests.push(requestBody);
      const content = providerRequests.length === 1
        ? JSON.stringify({ destination_country: 'India' })
        : 'For Culture & History in India, consider heritage cities and historically significant monuments.';

      return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
    }));

    try {
      const sessionId = crypto.randomUUID();
      const firstResponse = await POST(new Request('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, message: 'India' }),
      }));
      const firstBody = await firstResponse.json();

      expect(firstBody.state.destination_country).toBe('India');
      expect(firstBody.interaction).toMatchObject({ type: 'multi_select', field: 'interests' });

      const selectionResponse = await POST(new Request('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          interaction: firstBody.interaction,
          selection: ['culture_and_history'],
        }),
      }));
      const selectionBody = await selectionResponse.json();
      const recommendationRequest = providerRequests[1];

      expect(selectionResponse.status).toBe(200);
      expect(selectionBody.state).toMatchObject({
        destination_country: 'India',
        interests: ['culture_and_history'],
      });
      expect(selectionBody.message).toContain('Culture & History');
      expect(recommendationRequest?.messages[1]?.content).toContain('"destination":"India"');
      expect(recommendationRequest?.messages[1]?.content).toContain('culture_and_history');
      expect(recommendationRequest?.messages[1]?.content).toContain('Culture & History');
      expect(providerRequests).toHaveLength(2);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it('keeps the destination and allows the same experience selection to be retried after Gemini fails', async () => {
    vi.stubEnv('TRAVEL_AI_PROVIDER', 'openai');
    vi.stubEnv('TRAVEL_AI_API_KEY', 'test-secret');
    vi.stubEnv('TRAVEL_AI_MODEL', 'gemini-test-model');
    vi.stubEnv('TRAVEL_AI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta/openai/');

    let providerRequestCount = 0;
    vi.stubGlobal('fetch', vi.fn(async (_input: string, init?: RequestInit) => {
      const requestBody = JSON.parse(String(init?.body)) as { messages: Array<{ role: string; content: string }> };
      providerRequestCount += 1;
      if (providerRequestCount === 2) {
        return new Response(JSON.stringify({ error: { message: 'temporarily unavailable' } }), { status: 503 });
      }

      const content = providerRequestCount === 1
        ? JSON.stringify({ destination_country: 'India' })
        : 'For Adventure in India, consider hiking and river activities in mountain regions.';
      return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
    }));

    try {
      const sessionId = crypto.randomUUID();
      const firstResponse = await POST(new Request('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, message: 'India' }),
      }));
      const firstBody = await firstResponse.json();
      const selectionRequest = {
        sessionId,
        interaction: firstBody.interaction,
        selection: ['adventure'],
      };

      const failedResponse = await POST(new Request('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selectionRequest),
      }));
      expect(failedResponse.status).toBe(400);

      const retriedResponse = await POST(new Request('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selectionRequest),
      }));
      const retriedBody = await retriedResponse.json();

      expect(retriedResponse.status).toBe(200);
      expect(retriedBody.state).toMatchObject({ destination_country: 'India', interests: ['adventure'] });
      expect(retriedBody.message).toContain('Adventure in India');
      expect(providerRequestCount).toBe(3);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});
