import { NextResponse } from 'next/server';

import { getAIProvider } from '@/src/lib/ai/provider';
import { createStateCarouselResponse, createTripRecommendations } from '@/src/lib/trip-planner/service';

export async function POST(request: Request) {
  try {
    const input = await request.json();
    const provider = getAIProvider();

    if (!provider.generateTripRecommendations) {
      throw new Error('The configured AI provider cannot generate trip recommendations.');
    }

    const recommendations = await createTripRecommendations(input, {
      generateTripRecommendations: (tripRequest) => provider.generateTripRecommendations!(tripRequest),
    });
    return NextResponse.json({
      ...createStateCarouselResponse(recommendations),
      recommendedStates: recommendations.recommendedStates,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to generate trip recommendations.';
    return NextResponse.json({ error: message.slice(0, 300) }, { status: 400 });
  }
}