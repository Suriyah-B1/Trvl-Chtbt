import { tripRequestSchema, tripRecommendationsSchema, tripContextSchema } from './schema';
import type { TripContext, TripContextPatch, TripRequest, TripRecommendations } from './schema';

export interface TripRecommendationProvider {
  generateTripRecommendations(request: TripRequest): Promise<TripRecommendations>;
}

export function createStateCarouselResponse(recommendations: TripRecommendations) {
  const { country, occasion, pace } = recommendations.tripDetails;
  return {
    messageText: `Based on your ${pace.replaceAll('_', ' ')} ${occasion.replaceAll('_', ' ')} trip in ${country}, here are the regions worth exploring:`,
    activeStep: 'RECOMMENDATIONS' as const,
    uiWidget: {
      type: 'STATE_CAROUSEL' as const,
      states: recommendations.recommendedStates,
    },
    tripDetails: recommendations.tripDetails,
  };
}

export function mergeTripContext(current: TripContext, patch: TripContextPatch): TripContext {
  const merged = {
    ...current,
    ...patch,
    vibes: patch.vibes
      ? Array.from(new Set([...(current.vibes ?? []), ...patch.vibes]))
      : current.vibes,
    dietary: patch.dietary
      ? Array.from(new Set([...(current.dietary ?? []), ...patch.dietary]))
      : current.dietary,
  };

  if ((patch.startDate !== undefined || patch.endDate !== undefined) && merged.startDate && merged.endDate) {
    const nights = (Date.parse(`${merged.endDate}T00:00:00Z`) - Date.parse(`${merged.startDate}T00:00:00Z`)) / 86_400_000;
    if (Number.isInteger(nights) && nights >= 0 && nights < 365) {
      merged.tripDurationDays = nights + 1;
    }
  }

  return tripContextSchema.parse(merged);
}

export function isTripContextReady(context: TripContext): context is TripContext & Pick<TripContext, 'country' | 'occasion' | 'pace' | 'startDate' | 'endDate'> {
  return Boolean(context.country && context.occasion && context.pace && context.startDate && context.endDate);
}

export function createTripFollowUp(context: TripContext): string {
  if (!context.country) {
    return 'Which country would you like to explore?';
  }
  if (!context.vibes?.length) {
    return `Got it${context.region ? `, ${context.region}` : ''}${context.tripDurationDays ? ` for ${context.tripDurationDays} days` : ''}${context.travelMonth ? ` in ${context.travelMonth}` : ''}. What kinds of experiences should I focus on?`;
  }
  if (!context.occasion) {
    return 'What is the occasion for this trip?';
  }
  if (!context.pace) {
    return 'What pace would feel right: relaxed, balanced, or pack it in?';
  }
  if ((!context.startDate || !context.endDate) && !(context.travelMonth && context.tripDurationDays)) {
    return 'When are you thinking of traveling? You can share exact dates or a month and trip length.';
  }
  return 'I have the trip details. Tell me what experiences you would most enjoy.';
}

export async function createTripRecommendations(
  input: unknown,
  provider: TripRecommendationProvider,
): Promise<TripRecommendations> {
  const request = tripRequestSchema.parse(input);
  const generated = tripRecommendationsSchema.parse(await provider.generateTripRecommendations(request));
  const start = new Date(`${request.startDate}T00:00:00Z`).getTime();
  const end = new Date(`${request.endDate}T00:00:00Z`).getTime();
  const nights = Math.round((end - start) / 86_400_000);

  return tripRecommendationsSchema.parse({
    ...generated,
    tripDetails: {
      country: request.country,
      days: nights + 1,
      nights,
      occasion: request.occasion,
      pace: request.pace,
    },
  });
}

export function getTripConversationStep(context: TripContext): 'DESTINATION' | 'STYLE' | 'TRIP_DETAILS' {
  if (!context.country) {
    return 'DESTINATION';
  }
  if (!context.vibes?.length) {
    return 'STYLE';
  }
  return 'TRIP_DETAILS';
}