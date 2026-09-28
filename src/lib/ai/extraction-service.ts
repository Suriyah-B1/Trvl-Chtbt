import { mergeTravelState } from '../travel-state/merge';
import type { TravelPlanningState } from '../travel-state/types';
import { normalizeExtractionResult } from './extraction-schema';
import type { AIProvider } from './types';

export type ExtractionResult =
  | { success: true; data: Partial<TravelPlanningState> }
  | { success: false; error: string };

export async function extractTravelFactsFromMessage(
  message: string,
  provider: AIProvider,
): Promise<ExtractionResult> {
  const trimmed = message.trim();
  if (!trimmed) {
    return { success: false, error: 'Message is empty.' };
  }

  try {
    const rawOutput = await provider.extractTravelFacts(trimmed);
    if (rawOutput === null || rawOutput === undefined) {
      return { success: false, error: 'Provider returned no extraction data.' };
    }

    const normalized = normalizeExtractionResult(rawOutput);

    if (Object.keys(normalized).length === 0) {
      return {
        success: false,
        error: 'No travel facts were extracted from the message.',
      };
    }

    return {
      success: true,
      data: normalized,
    };
  } catch (error) {
    const messageText = error instanceof Error ? error.message : 'Structured extraction failed.';
    return {
      success: false,
      error: messageText,
    };
  }
}

export async function applyTravelFactsToState(
  currentState: TravelPlanningState,
  message: string,
  provider: AIProvider,
): Promise<{ nextState: TravelPlanningState; contradictions: ReturnType<typeof mergeTravelState>['contradictions'] }> {
  const extracted = await extractTravelFactsFromMessage(message, provider);

  if (!extracted.success) {
    return {
      nextState: currentState,
      contradictions: [],
    };
  }

  return mergeTravelState(currentState, extracted.data);
}
