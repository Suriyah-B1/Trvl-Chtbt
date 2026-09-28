import { NextResponse } from 'next/server';

import { getAIProvider } from '@/src/lib/ai/provider';
import { extractTravelFactsFromMessage } from '@/src/lib/ai/extraction-service';
import { createConversationResponse, createDestinationExplanation } from '@/src/lib/conversation/conversation-service';
import { createClimateExplanation } from '@/src/lib/conversation/conversation-service';
import { getRawClimateProvider } from '@/src/lib/climate/provider';
import { getClimateService } from '@/src/lib/climate/climate-service';
import { createInsufficientDateSuitability, evaluateDateSuitability } from '@/src/lib/climate/suitability-service';
import { getDestinationFactProvider } from '@/src/lib/destination-facts/provider';
import { DestinationFactService } from '@/src/lib/destination-facts/normalization-service';
import { createCandidateExplanation, generateDestinationRecommendations, toDestinationCards } from '@/src/lib/destinations/recommendation-service';
import { getDestinationProvider } from '@/src/lib/destinations/provider';
import { INTERACTION_OPTIONS, interactionSchema, applySelectionAndMerge, mapPlanningDecisionToInteraction, validateSelectionForInteraction } from '@/src/lib/interaction/interaction-service';
import { createTripItinerary } from '@/src/lib/itinerary/itinerary-engine';
import { createPlanningDecision } from '@/src/lib/planning/planning-engine';
import { mergeTravelState } from '@/src/lib/travel-state/merge';
import { getSessionStore, isValidSessionId } from '@/src/lib/session/session-store';
import type { TravelPlanningState, TravelStateContradiction } from '@/src/lib/travel-state/types';

const destinationFactService = new DestinationFactService(getDestinationFactProvider());
const climateService = getClimateService(getRawClimateProvider());

async function createCardsWithClimate(
  recommendation: Awaited<ReturnType<typeof generateDestinationRecommendations>>,
  state: TravelPlanningState,
  contradictions: TravelStateContradiction[],
) {
  const cards = toDestinationCards(recommendation);
  if (!state.start_date || !state.end_date || contradictions.length > 0) {
    return cards;
  }

  return Promise.all(cards.map(async (card) => {
    const candidate = recommendation.candidates.find(({ candidate: item }) => item.id === card.id)?.candidate;
    if (!candidate) {
      return card;
    }

    const climate = await climateService.getClimate(
      candidate.name,
      { start_date: state.start_date!, end_date: state.end_date! },
      candidate.region,
    );
    const suitability = evaluateDateSuitability(candidate.name, {
      climate,
      state,
      contradictions,
    });

    return {
      ...card,
      climate_suitability: suitability.classification,
      climate_factors: suitability.factors
        .filter((factor) => factor.status === 'caution' || factor.status === 'negative')
        .map((factor) => factor.explanation),
    };
  }));
}

function logDevelopmentSessionState(stageBefore: string, stageAfter: string, sessionId: string, sessionExisted: boolean, sessionCreated: boolean) {
  if (process.env.NODE_ENV === 'production') {
    return;
  }

  console.log('[CHAT_SESSION_DEBUG]', {
    sessionId,
    sessionExisted,
    sessionCreated,
    stageBefore,
    stageAfter,
  });
}

export async function POST(request: Request) {
  let isSelectionRequest = false;

  try {
    const body = await request.json().catch(() => ({}));
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const selection = 'selection' in body ? body.selection : undefined;
    const interactionPayload = 'interaction' in body ? body.interaction : undefined;
    isSelectionRequest = interactionPayload !== undefined || selection !== undefined;
    const requestedSessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const sessionId = requestedSessionId && isValidSessionId(requestedSessionId) ? requestedSessionId : undefined;

    const sessionStore = getSessionStore();
    const sessionExisted = !!(sessionId && sessionStore.getSession(sessionId));
    const session = sessionId
      ? sessionExisted
        ? sessionStore.getSession(sessionId)!
        : sessionStore.createSession(sessionId)
      : sessionStore.createSession();
    const sessionCreated = !sessionExisted;
    const stageBefore = createPlanningDecision(session.state, session.contradictions).stage;

    if (interactionPayload && selection !== undefined) {
      const submittedInteraction = interactionSchema.parse(interactionPayload);
      const expectedDecision = createPlanningDecision(session.state, session.contradictions);
      const expectedRecommendation = expectedDecision.action === 'recommend_destinations'
        ? await generateDestinationRecommendations(session.state, getDestinationProvider())
        : null;
      const expectedCards = expectedRecommendation
        ? await createCardsWithClimate(expectedRecommendation, session.state, session.contradictions)
        : [];
      const expectedInteraction = mapPlanningDecisionToInteraction(
        expectedDecision,
        session.state,
        session.contradictions,
        expectedCards,
      );

      if (
        !expectedInteraction
        || submittedInteraction.type !== expectedInteraction.type
        || submittedInteraction.field !== expectedInteraction.field
      ) {
        throw new Error('The submitted interaction is stale or not valid for this session.');
      }

      const parsedInteraction = expectedInteraction;
      let result: { nextState: typeof session.state; contradictions: typeof session.contradictions };
      let selectedDestinationName: string | undefined;
      let selectedDestinationFacts;
      let selectedClimate;
      let selectedSuitability;
      let planningContradictions = session.contradictions;

      if (parsedInteraction.type === 'destination_cards') {
        if (parsedInteraction.field !== 'selected_destination') {
          throw new Error('Destination cards may only update selected_destination.');
        }

        const destinationProvider = getDestinationProvider();
        const recommendation = expectedRecommendation ?? await generateDestinationRecommendations(session.state, destinationProvider);
        const validCandidateIds = new Set(recommendation.candidates.map(({ candidate }) => candidate.id));
        const validatedSelection = validateSelectionForInteraction(parsedInteraction, selection);
        const candidate = typeof validatedSelection === 'string'
          ? await destinationProvider.getCandidateById(validatedSelection)
          : undefined;

        if (!candidate || !validCandidateIds.has(candidate.id)) {
          throw new Error('The selected destination is not available for this session’s current criteria.');
        }

        selectedDestinationName = candidate.name;
        result = applySelectionAndMerge(session.state, parsedInteraction, validatedSelection);
        selectedDestinationFacts = await destinationFactService.getDestinationFacts(candidate.name);
        planningContradictions = [...session.contradictions, ...result.contradictions];
        if (result.nextState.start_date && result.nextState.end_date && planningContradictions.length === 0) {
          selectedClimate = await climateService.getClimate(
            candidate.name,
            { start_date: result.nextState.start_date, end_date: result.nextState.end_date },
            candidate.region,
          );
          selectedSuitability = evaluateDateSuitability(candidate.name, {
            climate: selectedClimate,
            state: result.nextState,
            contradictions: planningContradictions,
          });
        } else if (planningContradictions.length > 0) {
          selectedSuitability = evaluateDateSuitability(candidate.name, {
            climate: selectedClimate ?? {
              destination: candidate.name,
              date_range: {
                start_date: result.nextState.start_date ?? '2000-01-01',
                end_date: result.nextState.end_date ?? '2000-01-01',
              },
              data_mode: 'climatology',
              climate_profile: 'Climate evaluation blocked by a state contradiction.',
              comfort_indicator: 'unknown',
              weather_caveats: [],
              data_availability: 'unavailable',
              source: 'application',
              retrieved_at: new Date().toISOString(),
            },
            state: result.nextState,
            contradictions: planningContradictions,
          });
        } else {
          selectedSuitability = createInsufficientDateSuitability(candidate.name, 'Travel dates are required before climate suitability can be evaluated.');
        }
      } else {
        const validatedSelection = validateSelectionForInteraction(parsedInteraction, selection);
        if (parsedInteraction.type === 'confirmation') {
          result = { nextState: session.state, contradictions: [] };
          planningContradictions = validatedSelection === 'yes'
            ? session.contradictions.filter((contradiction) => contradiction.field !== parsedInteraction.field)
            : session.contradictions;
        } else {
          result = applySelectionAndMerge(session.state, parsedInteraction, selection);
        }
        if (parsedInteraction.type !== 'confirmation') {
          planningContradictions = [...session.contradictions, ...result.contradictions];
        }
      }

      const nextDecision = createPlanningDecision(result.nextState, planningContradictions);
      const nextRecommendation = nextDecision.action === 'recommend_destinations'
        ? await generateDestinationRecommendations(result.nextState, getDestinationProvider())
        : null;
      const nextCards = nextRecommendation
        ? await createCardsWithClimate(nextRecommendation, result.nextState, planningContradictions)
        : [];
      let destinationGuide: string | undefined;
      if (nextDecision.action === 'recommend_destinations' && parsedInteraction.field === 'interests') {
        const destination = result.nextState.destination_country
          ?? result.nextState.selected_destination
          ?? result.nextState.destination_region;
        const selectedInterests = result.nextState.interests ?? [];
        const experiences = selectedInterests.map((value) => {
          const option = INTERACTION_OPTIONS.interests.find((item) => item.value === value);
          return option ? { value, label: option.label } : undefined;
        });

        if (!destination || experiences.length === 0 || experiences.some((experience) => !experience)) {
          throw new Error('A destination and valid selected experience are required before recommendations can be generated.');
        }

        const provider = getAIProvider();
        if (!provider.generateDestinationGuide) {
          throw new Error('The configured AI provider cannot generate destination recommendations.');
        }

        destinationGuide = await provider.generateDestinationGuide({
          destination,
          destinationRegion: result.nextState.destination_region,
          experiences: experiences.filter((experience): experience is NonNullable<typeof experience> => Boolean(experience)),
          tripDuration: result.nextState.trip_duration,
          travelerType: result.nextState.traveler_type,
          pace: result.nextState.pace,
          budget: result.nextState.budget,
          activities: result.nextState.activities,
        });
      }
      const nextInteraction = mapPlanningDecisionToInteraction(
        nextDecision,
        result.nextState,
        result.contradictions,
        nextCards,
      );
      const itinerary = nextDecision.action === 'complete'
        ? createTripItinerary(result.nextState, selectedDestinationName ?? result.nextState.selected_destination ?? result.nextState.destination_country ?? undefined, planningContradictions)
        : undefined;
      const response = createConversationResponse({
        planningDecision: nextDecision,
        state: result.nextState,
        contradictions: planningContradictions,
        interaction: nextInteraction,
        destinationFacts: selectedDestinationFacts,
        climate: selectedClimate,
        suitability: selectedSuitability,
        itinerary,
        message: itinerary
          ? `I’ve built a ${itinerary.trip_length_days}-day plan for ${itinerary.destination}. ${itinerary.summary}`
          : selectedDestinationFacts && selectedDestinationName
            ? selectedSuitability
              ? createClimateExplanation(selectedDestinationName, selectedClimate, selectedSuitability)
              : createDestinationExplanation(selectedDestinationName, result.nextState.interests?.[0], selectedDestinationFacts)
            : destinationGuide
              ?? 'I’ve updated that selection and am narrowing the plan down.',
      });

      sessionStore.updateSession(session.sessionId, (current) => ({
        ...current,
        state: result.nextState,
        contradictions: planningContradictions,
      }));

      return NextResponse.json({
        message: response.message,
        interaction: response.interaction,
        stateDelta: response.stateDelta,
        destinationFacts: response.destinationFacts,
        climate: response.climate,
        suitability: response.suitability,
        itinerary: response.itinerary,
        warnings: response.warnings,
        suggestions: response.suggestions,
        sessionId: session.sessionId,
        state: result.nextState,
        contradictions: planningContradictions,
      });
    }

    if (!message) {
      return NextResponse.json(
        { message: 'Please provide a travel message to process.', sessionId: session.sessionId, state: session.state },
        { status: 400 },
      );
    }

    const provider = getAIProvider();
    const extraction = await extractTravelFactsFromMessage(message, provider);

    if (process.env.NODE_ENV !== 'production') {
      console.log('[CHAT_EXTRACTION_DEBUG]', {
        sessionId: session.sessionId,
        provider: provider.constructor.name,
        success: extraction.success,
        extractedKeys: extraction.success ? Object.keys(extraction.data) : [],
        error: extraction.success ? undefined : extraction.error,
      });
    }

    if (!extraction.success) {
      const storedUserMessage = {
        id: crypto.randomUUID(),
        role: 'user' as const,
        text: message,
        createdAt: Date.now(),
      };

      sessionStore.addMessage(session.sessionId, storedUserMessage);

      return NextResponse.json({
        message: 'I’m narrowing the plan down. One quick detail will help.',
        sessionId: session.sessionId,
        state: session.state,
        contradictions: session.contradictions,
      });
    }

    const merged = mergeTravelState(session.state, extraction.data);
    const updatedSession = sessionStore.updateSession(session.sessionId, (current) => ({
      ...current,
      state: merged.nextState,
      contradictions: [...current.contradictions, ...merged.contradictions],
      messages: [
        ...current.messages,
        {
          id: crypto.randomUUID(),
          role: 'user',
          text: message,
          createdAt: Date.now(),
        },
      ],
    }));

    const decision = createPlanningDecision(updatedSession.state, updatedSession.contradictions);
    const stageAfter = decision.stage;
    logDevelopmentSessionState(stageBefore, stageAfter, session.sessionId, sessionExisted, sessionCreated);
    const recommendation = decision.action === 'recommend_destinations'
      ? await generateDestinationRecommendations(updatedSession.state, getDestinationProvider())
      : null;
    const cards = recommendation
      ? await createCardsWithClimate(recommendation, updatedSession.state, updatedSession.contradictions)
      : [];
    const interaction = mapPlanningDecisionToInteraction(
      decision,
      updatedSession.state,
      updatedSession.contradictions,
      cards,
    );
    const itinerary = decision.action === 'complete'
      ? createTripItinerary(updatedSession.state, updatedSession.state.selected_destination ?? updatedSession.state.destination_country ?? undefined, updatedSession.contradictions)
      : undefined;
    const response = createConversationResponse({
      planningDecision: decision,
      state: updatedSession.state,
      contradictions: updatedSession.contradictions,
      interaction,
      itinerary,
      message: itinerary
        ? `I’ve built a ${itinerary.trip_length_days}-day plan for ${itinerary.destination}. ${itinerary.summary}`
        : recommendation
          ? createCandidateExplanation(updatedSession.state, recommendation.candidates.length)
          : 'I’ve updated the trip details. One quick question will help me narrow the plan.',
    });

    return NextResponse.json({
      message: response.message,
      interaction: response.interaction,
      stateDelta: response.stateDelta,
      itinerary: response.itinerary,
      warnings: response.warnings,
      suggestions: response.suggestions,
      sessionId: updatedSession.sessionId,
      state: updatedSession.state,
      contradictions: updatedSession.contradictions,
    });
  } catch (error) {
    const errorCategory = error instanceof Error ? error.constructor.name : 'UnknownError';
    const safeMessage = error instanceof Error ? error.message.slice(0, 200) : 'An unexpected error occurred.';
    console.error(`[CHAT_ROUTE_ERROR] ${errorCategory}: ${safeMessage}`);

    return NextResponse.json(
      {
        message: 'I couldn’t safely process that message. I kept the current trip details unchanged.',
      },
      { status: isSelectionRequest ? 400 : 200 },
    );
  }
}
