import { tripRequestSchema, tripRecommendationsSchema } from './schema';
import type { TripRequest, TripRecommendations } from './schema';

export interface TripRecommendationProvider {
  generateTripRecommendations(request: TripRequest): Promise<TripRecommendations>;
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