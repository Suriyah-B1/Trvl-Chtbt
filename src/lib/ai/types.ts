import type { TravelPlanningState } from '../travel-state/types';
import type { TripRequest, TripRecommendations } from '../trip-planner/schema';

export type TravelFactExtraction = Partial<TravelPlanningState>;

export type DestinationGuideContext = {
  destination: string;
  experiences: Array<{ value: string; label: string }>;
  destinationRegion?: string | null;
  tripDuration?: string | null;
  travelerType?: string | null;
  pace?: string | null;
  budget?: string | null;
  activities?: string[] | null;
};

export interface AIProvider {
  extractTravelFacts(message: string): Promise<unknown>;
  generateDestinationGuide?(context: DestinationGuideContext): Promise<string>;
  generateTripRecommendations?(request: TripRequest): Promise<TripRecommendations>;
}
