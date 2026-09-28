export type TravelPlanningState = {
  destination_country?: string | null;
  destination_region?: string | null;
  selected_destination?: string | null;
  trip_duration?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  interests?: string[] | null;
  dietary_preferences?: string[] | null;
  traveler_type?: string | null;
  occasion?: string | null;
  pace?: string | null;
  hotel_vibe?: string | null;
  budget?: string | null;
  activities?: string[] | null;
  other_preferences?: string[] | null;
  total_nights?: number | null;
  interpreted_trip_length?: string | null;
};

export type TravelStateContradiction = {
  field: keyof TravelPlanningState;
  existing: unknown;
  incoming: unknown;
  reason: string;
  createdAt: number;
};

export type StateMergeResult = {
  nextState: TravelPlanningState;
  contradictions: TravelStateContradiction[];
};

export type SessionMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
};

export type SessionRecord = {
  sessionId: string;
  state: TravelPlanningState;
  messages: SessionMessage[];
  contradictions: TravelStateContradiction[];
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
};
