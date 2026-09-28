import { z } from 'zod';

import { destinationFactsSchema } from '../destination-facts/schema';
import type { DestinationFacts } from '../destination-facts/types';
import { dateSuitabilitySchema, normalizedClimateSchema } from '../climate/schema';
import type { DateSuitability, NormalizedClimate } from '../climate/types';
import { interactionSchema } from '../interaction/interaction-service';
import { itinerarySchema } from '../itinerary/schema';
import type { TripItinerary } from '../itinerary/types';
import type { PlanningDecision } from '../planning/types';
import type { TravelPlanningState, TravelStateContradiction } from '../travel-state/types';

export const conversationResponseSchema = z.object({
  message: z.string().trim().min(1).max(600),
  interaction: interactionSchema.nullable().optional(),
  stateDelta: z.record(z.string(), z.unknown()).optional(),
  destinationFacts: destinationFactsSchema.optional(),
  climate: normalizedClimateSchema.optional(),
  suitability: dateSuitabilitySchema.optional(),
  itinerary: itinerarySchema.optional(),
  warnings: z.array(z.string().trim().min(1).max(200)).default([]),
  suggestions: z.array(z.string().trim().min(1).max(200)).default([]),
});

export type ConversationResponse = z.infer<typeof conversationResponseSchema>;

export type ConversationInput = {
  planningDecision: PlanningDecision;
  state: TravelPlanningState;
  contradictions: TravelStateContradiction[];
  interaction: ReturnType<typeof interactionSchema.parse> | null;
  destinationFacts?: DestinationFacts;
  climate?: NormalizedClimate;
  suitability?: DateSuitability;
  itinerary?: TripItinerary;
  message?: string;
};

function compactResponseText(message: string): string {
  const cleaned = message.replace(/\s+/g, ' ').trim();
  const lines = cleaned.split(/(?<=[.!?])\s+/).map((segment) => segment.trim()).filter(Boolean);
  return lines.slice(0, 5).join(' ');
}

export function createConversationResponse(input: ConversationInput): ConversationResponse {
  const messageSource = input.message?.trim();

  const safeMessage =
    messageSource && messageSource.length > 0
      ? compactResponseText(messageSource)
      : fallbackMessageForDecision(input.planningDecision, input.contradictions);

  const response = conversationResponseSchema.parse({
    message: safeMessage,
    interaction: input.interaction ?? null,
    destinationFacts: input.destinationFacts,
    climate: input.climate,
    suitability: input.suitability,
    itinerary: input.itinerary,
    stateDelta: input.state,
    warnings: [
      ...input.contradictions.map((item) => item.reason),
      ...(input.destinationFacts?.conflicts.map((conflict) => `Sources disagree about ${conflict.fact_type}.`) ?? []),
      ...(input.destinationFacts?.availability === 'unavailable' ? ['Destination verification is currently unavailable.'] : []),
    ],
    suggestions: input.interaction ? ['Choose an option to continue'] : [],
  });

  return response;
}

export function createDestinationExplanation(
  destination: string,
  statedInterest: string | undefined,
  facts: DestinationFacts,
): string {
  if (facts.facts.length === 0) {
    return `I found ${destination}, but I could not verify enough external information to explain it confidently yet.`;
  }

  const historical = facts.facts.find((fact) => fact.fact_type === 'historical_cultural')?.fact;
  const activities = facts.facts.find((fact) => fact.fact_type === 'activities')?.fact;
  const overview = facts.facts.find((fact) => fact.fact_type === 'destination_overview')?.fact
    ?? facts.facts[0]?.fact;
  const lead = historical ?? overview ?? activities ?? 'This destination has supporting information from external sources.';
  const fit = statedInterest
    ? ` It matches your interest in ${statedInterest}.`
    : ' It may suit travelers who want context before choosing.';

  return `${lead.slice(0, 105).trim()}${lead.length > 105 ? '…' : ''}${fit}`;
}

export function createClimateExplanation(
  destination: string,
  climate: NormalizedClimate | undefined,
  suitability: DateSuitability,
): string {
  if (suitability.factors.some((factor) => factor.factor === 'contradiction')) {
    return 'I need to resolve the existing date and duration conflict before evaluating climate suitability.';
  }
  if (!climate) {
    return `${destination} needs date details before climate suitability can be evaluated.`;
  }
  if (suitability.classification === 'insufficient_data') {
    return `${destination} has no reliable climate assessment for these dates yet. I’ll keep the trip details unchanged until verification is available.`;
  }

  const caveat = climate.weather_caveats[0] ?? '';
  const factor = suitability.factors.find((item) => item.status === 'caution' || item.status === 'negative');
  const lead = suitability.classification === 'suitable'
    ? `${destination} looks suitable for these dates based on the available climate data.`
    : `${destination} looks mixed for these dates, so some plans may need flexibility.`;
  const detail = factor?.explanation ?? caveat;

  return `${lead} ${detail}${caveat && detail !== caveat ? ` ${caveat}` : ''}`;
}

function fallbackMessageForDecision(decision: PlanningDecision, contradictions: TravelStateContradiction[]): string {
  if (contradictions.length > 0) {
    return 'I need to confirm one detail before we move forward.';
  }

  switch (decision.field) {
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
    case 'trip_duration':
      return 'How long do you want to be away?';
    case 'budget':
      return 'Which budget range feels right for this trip?';
    default:
      return 'I’m narrowing the plan down. One quick detail will help.';
  }
}
