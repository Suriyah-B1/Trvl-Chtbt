import type { TravelPlanningState } from '../travel-state/types';

export type DestinationCandidate = {
  id: string;
  name: string;
  country: string;
  region: string;
  short_description: string;
  supported_interests?: string[];
  suitable_traveler_types?: string[];
  suitable_trip_lengths?: number[];
  suitable_paces?: string[];
  suitable_occasions?: string[];
  budget_categories?: string[];
  tags?: string[];
};

export type DestinationCriteria = Pick<
  TravelPlanningState,
  | 'destination_country'
  | 'destination_region'
  | 'interests'
  | 'traveler_type'
  | 'occasion'
  | 'trip_duration'
  | 'pace'
  | 'budget'
  | 'activities'
  | 'other_preferences'
>;

export type DestinationMatchFactor = {
  factor: 'interest' | 'traveler_type' | 'occasion' | 'duration' | 'pace' | 'budget';
  value: string;
  score: number;
  status: 'matched' | 'unknown';
};

export type RankedDestinationCandidate = {
  candidate: DestinationCandidate;
  score: number;
  matched_interests: string[];
  match_factors: DestinationMatchFactor[];
};

export type DestinationRecommendation = {
  candidates: RankedDestinationCandidate[];
  criteria: DestinationCriteria;
  metadata: {
    candidate_count: number;
    available_factors: string[];
    generated_by: 'deterministic_rules';
  };
};

export interface DestinationProvider {
  getCandidates(criteria: DestinationCriteria): Promise<DestinationCandidate[]>;
  getCandidateById(id: string): Promise<DestinationCandidate | undefined>;
}
