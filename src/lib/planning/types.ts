import type { TravelPlanningState, TravelStateContradiction } from '../travel-state/types';

export type PlanningStage = 'discovery' | 'destination_selection' | 'trip_parameters' | 'accommodation' | 'complete';

export type PlanningAction =
  | 'ask_question'
  | 'clarify'
  | 'recommend_destinations'
  | 'proceed'
  | 'complete';

export type PlanningField =
  | 'destination_country'
  | 'destination_region'
  | 'selected_destination'
  | 'trip_duration'
  | 'start_date'
  | 'end_date'
  | 'interests'
  | 'dietary_preferences'
  | 'traveler_type'
  | 'occasion'
  | 'pace'
  | 'hotel_vibe'
  | 'budget'
  | 'activities'
  | 'other_preferences';

export type PlanningDecision = {
  action: PlanningAction;
  stage: PlanningStage;
  field?: PlanningField;
  reason?: string;
  metadata?: {
    missingFields?: PlanningField[];
    contradictions?: TravelStateContradiction[];
    nextStage?: PlanningStage;
    requiredForStage?: PlanningField[];
    optionalForStage?: PlanningField[];
  };
};

export type PlanningContext = {
  state: TravelPlanningState;
  contradictions: TravelStateContradiction[];
};
