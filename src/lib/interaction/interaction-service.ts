import { z } from 'zod';

import { planningFieldSchema } from '../planning/schema';
import type { PlanningDecision } from '../planning/types';
import { destinationCardSchema } from '../destinations/schema';
import type { DestinationCard } from '../destinations/schema';
import { dateRangeSchema } from '../climate/schema';
import { mergeTravelState } from '../travel-state/merge';
import { partialTravelPlanningStateSchema, validateTravelPlanningState } from '../travel-state/schemas';
import type { TravelPlanningState, TravelStateContradiction } from '../travel-state/types';

export const interactionOptionSchema = z.object({
  value: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1).max(200),
  description: z.string().trim().max(250).optional(),
  icon: z.string().trim().max(30).optional(),
});

const baseInteractionSchema = z.object({
  field: planningFieldSchema,
  title: z.string().trim().min(1).max(200).optional(),
  prompt: z.string().trim().min(1).max(250),
  required: z.boolean().default(true),
  options: z.array(interactionOptionSchema).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  minDate: z.string().optional(),
  maxDate: z.string().optional(),
  currency: z.string().optional(),
  allowMultiple: z.boolean().optional(),
});

export const singleSelectInteractionSchema = baseInteractionSchema.extend({
  type: z.literal('single_select'),
  options: z.array(interactionOptionSchema).min(1),
});

export const multiSelectInteractionSchema = baseInteractionSchema.extend({
  type: z.literal('multi_select'),
  options: z.array(interactionOptionSchema).min(1),
  allowMultiple: z.literal(true),
});

export const dateRangeInteractionSchema = baseInteractionSchema.extend({
  type: z.literal('date_range'),
  minDate: z.string().optional(),
  maxDate: z.string().optional(),
});

export const numberInteractionSchema = baseInteractionSchema.extend({
  type: z.literal('number'),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
});

export const budgetInteractionSchema = baseInteractionSchema.extend({
  type: z.literal('budget'),
  options: z.array(interactionOptionSchema).min(1),
  currency: z.string().default('USD'),
});

export const confirmationInteractionSchema = baseInteractionSchema.extend({
  type: z.literal('confirmation'),
  options: z.array(interactionOptionSchema).length(2).optional(),
});

export const textInteractionSchema = baseInteractionSchema.extend({
  type: z.literal('text'),
});

export const destinationCardsInteractionSchema = baseInteractionSchema.extend({
  type: z.literal('destination_cards'),
  options: z.array(interactionOptionSchema).optional(),
  cards: z.array(destinationCardSchema),
});

export const interactionSchema = z.union([
  singleSelectInteractionSchema,
  multiSelectInteractionSchema,
  dateRangeInteractionSchema,
  numberInteractionSchema,
  budgetInteractionSchema,
  confirmationInteractionSchema,
  textInteractionSchema,
  destinationCardsInteractionSchema,
]);

export type InteractionOption = z.infer<typeof interactionOptionSchema>;
export type TravelInteraction = z.infer<typeof interactionSchema>;

export const INTERACTION_OPTIONS: Record<string, InteractionOption[]> = {
  interests: [
    { value: 'adventure', label: 'Adventure', icon: '🎆' },
    { value: 'wellness', label: 'Wellness & Spa', icon: '💆' },
    { value: 'food_and_drink', label: 'Food & Drink', icon: '🍜' },
    { value: 'culture_and_history', label: 'Culture & History', icon: '🏛️' },
    { value: 'nightlife', label: 'Nightlife', icon: '🌙' },
    { value: 'hidden_gems', label: 'Hidden gems', icon: '💎' },
    { value: 'luxury', label: 'Luxury', icon: '🥂' },
    { value: 'family_friendly', label: 'Family-friendly', icon: '👨‍👩‍👧' },
    { value: 'off_the_beaten_path', label: 'Off the beaten path', icon: '🏞️' },
    { value: 'beach_and_water', label: 'Beach & Water', icon: '🏖️' },
    { value: 'photography', label: 'Photography', icon: '📸' },
    { value: 'local_markets', label: 'Local markets', icon: '🛍️' },
  ],
  dietary_preferences: [
    { value: 'vegetarian', label: 'Vegetarian', icon: '🥗' },
    { value: 'vegan', label: 'Vegan', icon: '🌿' },
    { value: 'halal', label: 'Halal', icon: '🕌' },
    { value: 'no_preference', label: 'No preference', icon: '🍽️' },
  ],
  traveler_type: [
    { value: 'family', label: 'Family' },
    { value: 'couple', label: 'Couple' },
    { value: 'friends', label: 'Friends' },
    { value: 'solo', label: 'Solo' },
    { value: 'seniors', label: 'Seniors' },
  ],
  occasion: [
    { value: 'honeymoon', label: 'Honeymoon' },
    { value: 'anniversary', label: 'Anniversary' },
    { value: 'birthday', label: 'Birthday' },
    { value: 'bachelorette', label: 'Bachelorette' },
    { value: 'graduation', label: 'Graduation' },
    { value: 'just_a_vacation', label: 'Just a vacation' },
  ],
  pace: [
    { value: 'pack_it_in', label: 'Pack it in' },
    { value: 'balanced', label: 'Balanced' },
    { value: 'relaxed', label: 'Relaxed' },
  ],
  hotel_vibe: [
    { value: 'aesthetic', label: 'Aesthetic & Instagrammable' },
    { value: 'comfortable', label: 'Comfort & Reliable' },
    { value: 'party_friendly', label: 'Party-Friendly' },
    { value: 'budget_smart', label: 'Budget-Smart' },
  ],
  budget: [
    { value: 'budget', label: 'Budget' },
    { value: 'mid_range', label: 'Mid-range' },
    { value: 'comfortable', label: 'Comfortable' },
    { value: 'luxury', label: 'Luxury' },
  ],
};

function isFieldPresent(state: TravelPlanningState, field: keyof TravelPlanningState): boolean {
  const value = state[field];
  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return value !== undefined && value !== null && value !== '';
}

function buildPromptForField(field: keyof TravelPlanningState, contradictions: TravelStateContradiction[]): string {
  if (contradictions.length > 0) {
    return contradictions[0]?.reason ?? 'I need to clarify one detail before we continue.';
  }

  switch (field) {
    case 'interests':
      return 'Let’s shape the trip around what you actually enjoy. What kind of experiences are you looking for?';
    case 'dietary_preferences':
      return 'Any dietary preferences I should account for while planning?';
    case 'traveler_type':
      return 'Who is traveling with you?';
    case 'occasion':
      return 'What is this trip for?';
    case 'pace':
      return 'How do you like your trips to feel?';
    case 'hotel_vibe':
      return 'What kind of stay suits your style best?';
    case 'start_date':
      return 'When are you thinking of traveling?';
    case 'trip_duration':
      return 'How long do you want to be away?';
    case 'budget':
      return 'Which budget range feels right for this trip?';
    case 'destination_country':
      return 'Where are you hoping to go?';
    case 'destination_region':
      return 'Are there any regions or cities you’re leaning toward?';
    default:
      return 'One quick detail will help me narrow the plan.';
  }
}

export function mapPlanningDecisionToInteraction(
  decision: PlanningDecision,
  state: TravelPlanningState,
  contradictions: TravelStateContradiction[] = [],
  cards: DestinationCard[] = [],
): TravelInteraction | null {
  if (!decision.field) {
    if (decision.action === 'recommend_destinations') {
      return interactionSchema.parse({
        field: 'selected_destination',
        type: 'destination_cards',
        prompt: 'I can narrow this down once you’re ready to choose a destination style.',
        options: [],
        cards,
      });
    }

    return null;
  }

  if (decision.action === 'clarify' && contradictions.length > 0) {
    return interactionSchema.parse({
      field: decision.field,
      type: 'confirmation',
      prompt: contradictions[0]?.reason ?? 'I need to confirm a detail before we continue.',
      options: [
        { value: 'yes', label: 'Yes, keep going' },
        { value: 'no', label: 'No, I want to update it' },
      ],
      required: true,
    });
  }

  if (decision.action === 'recommend_destinations') {
    return interactionSchema.parse({
      field: 'selected_destination',
      type: 'destination_cards',
      prompt: 'I can help narrow this down by destination style once you are ready.',
      options: [],
      cards,
    });
  }

  if (decision.action === 'complete') {
    return interactionSchema.parse({
      field: 'selected_destination',
      type: 'confirmation',
      prompt: 'Your trip details look complete. Shall I move to the final plan?',
      options: [
        { value: 'yes', label: 'Yes, finalize' },
        { value: 'no', label: 'No, keep refining' },
      ],
      required: true,
    });
  }

  const field = decision.field;

  if (field === 'interests' || field === 'dietary_preferences') {
    if (isFieldPresent(state, field)) {
      return null;
    }

    return interactionSchema.parse({
      field,
      type: 'multi_select',
      prompt: buildPromptForField(field, contradictions),
      allowMultiple: true,
      options: INTERACTION_OPTIONS[field] ?? [],
      required: true,
    });
  }

  if (field === 'traveler_type' || field === 'occasion' || field === 'pace' || field === 'hotel_vibe') {
    if (isFieldPresent(state, field)) {
      return null;
    }

    return interactionSchema.parse({
      field,
      type: 'single_select',
      prompt: buildPromptForField(field, contradictions),
      options: INTERACTION_OPTIONS[field] ?? [],
      required: true,
    });
  }

  if (field === 'start_date' || field === 'end_date') {
    if (isFieldPresent(state, 'start_date') && isFieldPresent(state, 'end_date')) {
      return null;
    }

    return interactionSchema.parse({
      field: 'start_date',
      type: 'date_range',
      prompt: buildPromptForField('start_date', contradictions),
      minDate: '2025-01-01',
      maxDate: '2035-12-31',
      required: true,
    });
  }

  if (field === 'trip_duration') {
    if (isFieldPresent(state, field)) {
      return null;
    }

    return interactionSchema.parse({
      field,
      type: 'number',
      prompt: buildPromptForField(field, contradictions),
      min: 1,
      max: 365,
      step: 1,
      required: true,
    });
  }

  if (field === 'budget') {
    if (isFieldPresent(state, field)) {
      return null;
    }

    return interactionSchema.parse({
      field,
      type: 'budget',
      prompt: buildPromptForField(field, contradictions),
      options: INTERACTION_OPTIONS.budget ?? [],
      currency: 'USD',
      required: true,
    });
  }

  if (field === 'destination_country' || field === 'destination_region') {
    if (isFieldPresent(state, field)) {
      return null;
    }

    return interactionSchema.parse({
      field,
      type: 'text',
      prompt: buildPromptForField(field, contradictions),
      required: true,
    });
  }

  return null;
}

function normalizeMultiSelect(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  }

  if (typeof value === 'string') {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }

  throw new Error('Selection must be a string array for this interaction.');
}

export function validateSelectionForInteraction(interaction: TravelInteraction, selection: unknown): unknown {
  switch (interaction.type) {
    case 'multi_select': {
      const values = normalizeMultiSelect(selection);
      const allowed = new Set(interaction.options.map((option) => option.value));
      const invalid = values.find((value) => !allowed.has(value));
      if (invalid) {
        throw new Error(`Invalid option selected for ${interaction.field}: ${invalid}`);
      }
      return values;
    }
    case 'single_select': {
      if (typeof selection !== 'string') {
        throw new Error(`A single string value is required for ${interaction.field}.`);
      }
      const allowed = new Set(interaction.options.map((option) => option.value));
      if (!allowed.has(selection)) {
        throw new Error(`Invalid selection for ${interaction.field}: ${selection}`);
      }
      return selection;
    }
    case 'date_range': {
      if (selection && typeof selection === 'object' && 'startDate' in selection && 'endDate' in selection) {
        const startDate = String((selection as { startDate?: string }).startDate ?? '').trim();
        const endDate = String((selection as { endDate?: string }).endDate ?? '').trim();
        if (!startDate || !endDate) {
          throw new Error('Both dates are required.');
        }
        return dateRangeSchema.parse({ start_date: startDate, end_date: endDate });
      }

      throw new Error('Date range selection must include startDate and endDate.');
    }
    case 'number': {
      const value = Number(selection);
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error('Trip duration must be a positive number.');
      }
      return value;
    }
    case 'budget': {
      if (typeof selection !== 'string') {
        throw new Error('Budget selection must be a string value.');
      }
      const allowed = new Set(interaction.options.map((option) => option.value));
      if (!allowed.has(selection)) {
        throw new Error(`Invalid budget selection: ${selection}`);
      }
      return selection;
    }
    case 'confirmation': {
      if (selection === true || selection === 'yes' || selection === 'Yes') {
        return 'yes';
      }
      if (selection === false || selection === 'no' || selection === 'No') {
        return 'no';
      }
      throw new Error('Confirmation selection must be yes or no.');
    }
    case 'text': {
      if (typeof selection !== 'string' || selection.trim().length === 0) {
        throw new Error('Text input cannot be empty.');
      }
      return selection.trim();
    }
    case 'destination_cards': {
      if (typeof selection !== 'string' || selection.trim().length === 0) {
        throw new Error('Destination card selection must be a value string.');
      }
      return selection.trim();
    }
    default:
      return selection;
  }
}

export function applySelectionToState(
  currentState: TravelPlanningState,
  interaction: TravelInteraction,
  selection: unknown,
): Partial<TravelPlanningState> {
  const validated = validateSelectionForInteraction(interaction, selection);
  const field = interaction.field as keyof TravelPlanningState;
  const update: Partial<Record<keyof TravelPlanningState, unknown>> = {};

  switch (interaction.type) {
    case 'multi_select':
      update[field] = Array.isArray(validated) ? validated : [String(validated)];
      break;
    case 'single_select':
    case 'budget':
    case 'text':
    case 'destination_cards':
      update[field] = String(validated);
      break;
    case 'date_range': {
      if (validated && typeof validated === 'object' && 'start_date' in validated && 'end_date' in validated) {
        update.start_date = String((validated as { start_date: string }).start_date);
        update.end_date = String((validated as { end_date: string }).end_date);
      }
      break;
    }
    case 'number':
      update.trip_duration = String(validated);
      break;
    case 'confirmation':
      if (interaction.field === 'trip_duration') {
        update.trip_duration = currentState.trip_duration ?? '1';
      }
      break;
    default:
      break;
  }

  if (Object.keys(update).length === 0) {
    throw new Error(`Unsupported selection type for field ${interaction.field}.`);
  }

  try {
    partialTravelPlanningStateSchema.parse(update);
    return update as Partial<TravelPlanningState>;
  } catch (error) {
    throw new Error(`Selection update is invalid for ${interaction.field}: ${(error as Error).message}`);
  }
}

export function applySelectionAndMerge(
  currentState: TravelPlanningState,
  interaction: TravelInteraction,
  selection: unknown,
): { nextState: TravelPlanningState; contradictions: TravelStateContradiction[] } {
  const update = applySelectionToState(currentState, interaction, selection);
  const merged = mergeTravelState(currentState, update);
  const validatedState = validateTravelPlanningState(merged.nextState);

  return {
    nextState: validatedState,
    contradictions: merged.contradictions,
  };
}
