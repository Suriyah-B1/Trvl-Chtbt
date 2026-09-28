import { z } from 'zod';
import type { TravelPlanningState } from './types';

const optionalString = z.string().trim().min(1).max(200).nullable().optional();
const optionalStringArray = z
  .array(z.string().trim().min(1).max(100))
  .nullable()
  .optional();

const travelPlanningStateObjectSchema = z.object({
  destination_country: optionalString,
  destination_region: optionalString,
  selected_destination: optionalString,
  trip_duration: optionalString,
  start_date: optionalString,
  end_date: optionalString,
  interests: optionalStringArray,
  dietary_preferences: optionalStringArray,
  traveler_type: optionalString,
  occasion: optionalString,
  pace: optionalString,
  hotel_vibe: optionalString,
  budget: optionalString,
  activities: optionalStringArray,
  other_preferences: optionalStringArray,
  total_nights: z.number().int().nonnegative().nullable().optional(),
  interpreted_trip_length: optionalString,
}).strict();

export const travelPlanningStateSchema: z.ZodType<TravelPlanningState> = travelPlanningStateObjectSchema;

export const partialTravelPlanningStateSchema = travelPlanningStateObjectSchema.partial();

export function validateTravelPlanningState(input: unknown): TravelPlanningState {
  return travelPlanningStateSchema.parse(input);
}

export function safeValidateTravelPlanningState(input: unknown): { success: true; value: TravelPlanningState } | { success: false; error: z.ZodError } {
  const result = travelPlanningStateSchema.safeParse(input);

  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { success: true, value: result.data };
}
