import type { TravelPlanningState } from '../travel-state/types';

export type TravelFactExtraction = Partial<TravelPlanningState>;

export interface AIProvider {
  extractTravelFacts(message: string): Promise<unknown>;
}
