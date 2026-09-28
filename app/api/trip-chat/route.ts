import { NextResponse } from 'next/server';

import { getAIProvider } from '@/src/lib/ai/provider';
import { createStateCarouselResponse, createTripFollowUp, createTripRecommendations, getTripConversationStep, isTripContextReady, mergeTripContext } from '@/src/lib/trip-planner/service';
import { tripChatRequestSchema } from '@/src/lib/trip-planner/schema';

export async function POST(request: Request) {
  try {
    const { messageText, tripContext } = tripChatRequestSchema.parse(await request.json());
    const provider = getAIProvider();
    if (!provider.extractTripContext) {
      throw new Error('The configured AI provider cannot interpret free-text trip details.');
    }

    const updates = await provider.extractTripContext(messageText, tripContext);
    const nextTripContext = mergeTripContext(tripContext, updates);

    if (process.env.NODE_ENV !== 'production') {
      console.info('[TRIP_CONTEXT_UPDATED]', nextTripContext);
    }

    if (isTripContextReady(nextTripContext) && provider.generateTripRecommendations) {
      const recommendations = await createTripRecommendations({
        country: nextTripContext.country,
        region: nextTripContext.region,
        vibes: nextTripContext.vibes ?? [],
        dietary: nextTripContext.dietary ?? [],
        travelerType: nextTripContext.travelerType,
        occasion: nextTripContext.occasion,
        pace: nextTripContext.pace,
        startDate: nextTripContext.startDate,
        endDate: nextTripContext.endDate,
      }, {
        generateTripRecommendations: (tripRequest) => provider.generateTripRecommendations!(tripRequest),
      });

      return NextResponse.json({
        ...createStateCarouselResponse(recommendations),
        tripContext: nextTripContext,
        recommendedStates: recommendations.recommendedStates,
      });
    }

    return NextResponse.json({
      messageText: createTripFollowUp(nextTripContext),
      activeStep: getTripConversationStep(nextTripContext),
      tripContext: nextTripContext,
      uiWidget: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to update your trip details.';
    return NextResponse.json({ error: message.slice(0, 300) }, { status: 400 });
  }
}