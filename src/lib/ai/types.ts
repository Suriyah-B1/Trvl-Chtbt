import type { TravelPlanningState } from '../travel-state/types';
import type { TripContext, TripContextPatch, TripRequest, TripRecommendations } from '../trip-planner/schema';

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
  extractTripContext?(message: string, current: TripContext): Promise<TripContextPatch>;
  generateDestinationGuide?(context: DestinationGuideContext): Promise<string>;
  generateTripRecommendations?(request: TripRequest): Promise<TripRecommendations>;
}
