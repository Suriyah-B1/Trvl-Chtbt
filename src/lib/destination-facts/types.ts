export type DestinationFactType =
  | 'destination_overview'
  | 'historical_cultural'
  | 'activities'
  | 'geographic_context'
  | 'practical_considerations'
  | 'destination_characteristics';

export type FactSupport = 'single_source' | 'multi_source' | 'conflicting' | 'unsupported';

export type RawDestinationSource = {
  source: string;
  source_title: string;
  source_url: string;
  extract: string;
  retrieved_at: string;
};

export type NormalizedDestinationFact = {
  destination: string;
  fact_type: DestinationFactType;
  fact: string;
  source: string;
  source_title: string;
  source_url: string;
  retrieved_at: string;
  support: FactSupport;
};

export type DestinationFactConflict = {
  fact_type: DestinationFactType;
  facts: string[];
  sources: string[];
};

export type DestinationFacts = {
  destination: string;
  facts: NormalizedDestinationFact[];
  conflicts: DestinationFactConflict[];
  retrieved_at: string;
  availability: 'available' | 'partial' | 'unavailable';
};

export interface DestinationFactProvider {
  getDestinationFacts(destination: string): Promise<RawDestinationSource[]>;
}

export interface DestinationFactCache {
  get(destination: string): DestinationFacts | undefined;
  set(destination: string, facts: DestinationFacts): void;
}
