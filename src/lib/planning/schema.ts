import { z } from 'zod';

const planningActionSchema = z.enum(['ask_question', 'clarify', 'recommend_destinations', 'proceed', 'complete']);
const planningStageSchema = z.enum(['discovery', 'destination_selection', 'trip_parameters', 'accommodation', 'complete']);

export const planningFieldSchema = z.enum([
  'destination_country',
  'destination_region',
  'selected_destination',
  'trip_duration',
  'start_date',
  'end_date',
  'interests',
  'dietary_preferences',
  'traveler_type',
  'occasion',
  'pace',
  'hotel_vibe',
  'budget',
  'activities',
  'other_preferences',
]);

export const planningDecisionSchema = z.object({
  action: planningActionSchema,
  stage: planningStageSchema,
  field: planningFieldSchema.optional(),
  reason: z.string().min(1).max(250).optional(),
  metadata: z
    .object({
      missingFields: z.array(planningFieldSchema).optional(),
      contradictions: z.array(z.any()).optional(),
      nextStage: planningStageSchema.optional(),
      requiredForStage: z.array(planningFieldSchema).optional(),
      optionalForStage: z.array(planningFieldSchema).optional(),
    })
    .optional(),
});
