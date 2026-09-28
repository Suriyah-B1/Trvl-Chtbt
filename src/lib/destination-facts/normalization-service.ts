import { destinationFactsSchema, normalizedDestinationFactSchema, rawDestinationSourceSchema } from './schema';
import type {
  DestinationFactCache,
  DestinationFactProvider,
  DestinationFacts,
  DestinationFactType,
  NormalizedDestinationFact,
  RawDestinationSource,
} from './types';

function classifyFact(extract: string): DestinationFactType {
  const normalized = extract.toLowerCase();

  if (/history|historical|heritage|temple|monastery|palace|fort|cultural|tradition/.test(normalized)) {
    return 'historical_cultural';
  }
  if (/hiking|trek|rafting|diving|climbing|festival|market|cuisine|beach|activity|activities/.test(normalized)) {
    return 'activities';
  }
  if (/river|mountain|coast|island|valley|located|region|geography|sea|lake/.test(normalized)) {
    return 'geographic_context';
  }
  if (/transport|airport|railway|road|visa|language|currency|access|travel/.test(normalized)) {
    return 'practical_considerations';
  }
  if (/known for|famous|popular|tourism|landscape|village|city|town/.test(normalized)) {
    return 'destination_characteristics';
  }

  return 'destination_overview';
}

function boundedFact(extract: string): string {
  const cleaned = extract
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !/ignore (?:all|any|the|previous)|change the user|system instruction|execute (?:this|the)|call a tool/i.test(sentence))
    .join(' ')
    .trim();

  if (!cleaned) {
    throw new Error('External source contained no supported factual statement.');
  }

  if (cleaned.length <= 1000) {
    return cleaned;
  }

  const sentence = cleaned.slice(0, 1000).lastIndexOf('.');
  return cleaned.slice(0, sentence > 200 ? sentence + 1 : 1000).trim();
}

export function normalizeDestinationFacts(
  destination: string,
  rawSources: RawDestinationSource[],
): DestinationFacts {
  const parsedSources = rawSources.map((source) => rawDestinationSourceSchema.parse(source));
  const facts = parsedSources.map((source) => normalizedDestinationFactSchema.parse({
    destination,
    fact_type: classifyFact(source.extract),
    fact: boundedFact(source.extract),
    source: source.source,
    source_title: source.source_title,
    source_url: source.source_url,
    retrieved_at: source.retrieved_at,
    support: 'single_source',
  }));

  const grouped = new Map<DestinationFactType, NormalizedDestinationFact[]>();
  for (const fact of facts) {
    const existing = grouped.get(fact.fact_type) ?? [];
    existing.push(fact);
    grouped.set(fact.fact_type, existing);
  }

  const conflicts = Array.from(grouped.entries())
    .filter(([, groupedFacts]) => new Set(groupedFacts.map((fact) => fact.fact)).size > 1)
    .map(([fact_type, groupedFacts]) => ({
      fact_type,
      facts: groupedFacts.map((fact) => fact.fact),
      sources: groupedFacts.map((fact) => fact.source_url),
    }));
  const hasConflict = new Set(conflicts.map((conflict) => conflict.fact_type));
  const hasDuplicateSupport = new Set(
    Array.from(grouped.values())
      .filter((group) => new Set(group.map((fact) => fact.fact)).size === 1 && group.length > 1)
      .map((group) => group[0]?.fact_type),
  );

  const supportedFacts = facts.map((fact) => ({
    ...fact,
    support: hasConflict.has(fact.fact_type)
      ? 'conflicting'
      : hasDuplicateSupport.has(fact.fact_type)
        ? 'multi_source'
        : 'single_source',
  } as NormalizedDestinationFact));

  return destinationFactsSchema.parse({
    destination,
    facts: supportedFacts,
    conflicts,
    retrieved_at: new Date().toISOString(),
    availability: supportedFacts.length === 0 ? 'unavailable' : parsedSources.length > 1 ? 'available' : 'partial',
  });
}

export class InMemoryDestinationFactCache implements DestinationFactCache {
  private readonly entries = new Map<string, DestinationFacts>();

  constructor(private readonly maxEntries = 50) {}

  get(destination: string): DestinationFacts | undefined {
    return this.entries.get(destination.toLowerCase());
  }

  set(destination: string, facts: DestinationFacts): void {
    if (this.entries.size >= this.maxEntries && !this.entries.has(destination.toLowerCase())) {
      const oldest = this.entries.keys().next().value;
      if (oldest) {
        this.entries.delete(oldest);
      }
    }
    this.entries.set(destination.toLowerCase(), facts);
  }
}

export class DestinationFactService {
  constructor(
    private readonly provider: DestinationFactProvider,
    private readonly cache: DestinationFactCache = new InMemoryDestinationFactCache(),
  ) {}

  async getDestinationFacts(destination: string): Promise<DestinationFacts> {
    const cached = this.cache.get(destination);
    if (cached) {
      return cached;
    }

    try {
      const rawSources = await this.provider.getDestinationFacts(destination);
      const facts = normalizeDestinationFacts(destination, rawSources);
      this.cache.set(destination, facts);
      return facts;
    } catch {
      const unavailable = destinationFactsSchema.parse({
        destination,
        facts: [],
        conflicts: [],
        retrieved_at: new Date().toISOString(),
        availability: 'unavailable',
      });
      this.cache.set(destination, unavailable);
      return unavailable;
    }
  }
}
