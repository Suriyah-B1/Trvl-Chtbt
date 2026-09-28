import { rawDestinationSourceSchema } from './schema';
import type { DestinationFactProvider, RawDestinationSource } from './types';

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

type WikimediaSummary = {
  title?: unknown;
  content_urls?: {
    desktop?: {
      page?: unknown;
    };
  };
  extract?: unknown;
};

function encodeTitle(destination: string): string {
  return encodeURIComponent(destination.trim().replace(/\s+/g, '_'));
}

async function fetchSummary(
  fetchImpl: FetchLike,
  baseUrl: string,
  source: string,
  destination: string,
): Promise<RawDestinationSource | null> {
  const response = await fetchImpl(`${baseUrl}${encodeTitle(destination)}`, {
    headers: { Accept: 'application/json' },
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`${source} returned HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as WikimediaSummary;
  const title = typeof payload.title === 'string' ? payload.title : '';
  const extract = typeof payload.extract === 'string' ? payload.extract.trim() : '';
  const pageUrl = typeof payload.content_urls?.desktop?.page === 'string'
    ? payload.content_urls.desktop.page
    : '';

  if (!title || !extract || !pageUrl) {
    throw new Error(`${source} returned a malformed destination summary.`);
  }

  return rawDestinationSourceSchema.parse({
    source,
    source_title: title,
    source_url: pageUrl,
    extract,
    retrieved_at: new Date().toISOString(),
  });
}

export class WikimediaDestinationFactProvider implements DestinationFactProvider {
  constructor(private readonly fetchImpl: FetchLike = fetch) {}

  async getDestinationFacts(destination: string): Promise<RawDestinationSource[]> {
    const sources = [
      { source: 'wikipedia', baseUrl: 'https://en.wikipedia.org/api/rest_v1/page/summary/' },
      { source: 'wikivoyage', baseUrl: 'https://en.wikivoyage.org/api/rest_v1/page/summary/' },
    ];
    const results: RawDestinationSource[] = [];
    let failureCount = 0;

    for (const source of sources) {
      try {
        const result = await fetchSummary(this.fetchImpl, source.baseUrl, source.source, destination);
        if (result) {
          results.push(result);
        }
      } catch {
        failureCount += 1;
      }
    }

    if (results.length === 0 && failureCount > 0) {
      throw new Error('All external destination fact sources failed.');
    }

    return results;
  }
}

export function getDestinationFactProvider(): DestinationFactProvider {
  return new WikimediaDestinationFactProvider();
}
