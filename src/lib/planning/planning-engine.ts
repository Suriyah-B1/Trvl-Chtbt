import { validateTravelPlanningState } from '../travel-state/schemas';
import type { TravelPlanningState, TravelStateContradiction } from '../travel-state/types';
import { planningDecisionSchema } from './schema';
import type { PlanningAction, PlanningContext, PlanningDecision, PlanningField, PlanningStage } from './types';

const STAGE_FIELDS: Record<PlanningStage, PlanningField[]> = {
  discovery: ['destination_country', 'destination_region', 'interests', 'dietary_preferences', 'traveler_type'],
  destination_selection: ['destination_country', 'destination_region', 'selected_destination', 'interests', 'trip_duration'],
  trip_parameters: ['start_date', 'end_date', 'trip_duration', 'budget', 'pace', 'activities'],
  accommodation: ['hotel_vibe', 'budget', 'pace'],
  complete: [],
};

function getRequiredFieldsForStage(stage: PlanningStage): PlanningField[] {
  switch (stage) {
    case 'discovery':
      return ['destination_country', 'interests'];
    case 'destination_selection':
      return ['destination_country', 'interests'];
    case 'trip_parameters':
      return ['trip_duration'];
    case 'accommodation':
      return ['budget', 'pace'];
    case 'complete':
      return [];
    default:
      return [];
  }
}

function getOptionalFieldsForStage(stage: PlanningStage): PlanningField[] {
  switch (stage) {
    case 'discovery':
      return ['dietary_preferences', 'traveler_type', 'occasion'];
    case 'destination_selection':
      return ['destination_region', 'selected_destination', 'trip_duration'];
    case 'trip_parameters':
      return ['budget', 'pace', 'activities', 'start_date', 'end_date'];
    case 'accommodation':
      return ['hotel_vibe'];
    default:
      return [];
  }
}

function isFieldPresent(state: TravelPlanningState, field: PlanningField): boolean {
  const value = state[field as keyof TravelPlanningState];
  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return value !== undefined && value !== null && value !== '';
}

function getNextStageByState(state: TravelPlanningState): PlanningStage {
  const hasDestination = Boolean(state.destination_country || state.destination_region || state.selected_destination);
  const hasInterests = Boolean(state.interests && state.interests.length > 0);
  const hasTripLength = Boolean(state.trip_duration || state.start_date || state.end_date);

  if (hasDestination && hasInterests && hasTripLength && state.hotel_vibe && state.budget && state.pace) {
    return 'complete';
  }

  if (hasDestination && hasInterests && !state.selected_destination) {
    return 'destination_selection';
  }

  if (hasDestination && hasInterests && hasTripLength) {
    if (state.budget || state.pace || state.hotel_vibe) {
      return 'accommodation';
    }
    return 'trip_parameters';
  }

  if (hasDestination && hasInterests) {
    return 'destination_selection';
  }

  return 'discovery';
}

function getMissingFields(state: TravelPlanningState, stage: PlanningStage): PlanningField[] {
  const required = getRequiredFieldsForStage(stage);
  const optional = getOptionalFieldsForStage(stage);
  const relevant = [...required, ...optional];

  return relevant.filter((field) => !isFieldPresent(state, field));
}

function getNextQuestionField(state: TravelPlanningState, stage: PlanningStage): PlanningField | undefined {
  const missing = getMissingFields(state, stage);
  if (missing.length === 0) {
    if (stage === 'discovery') {
      return 'interests';
    }
    if (stage === 'destination_selection') {
      return 'interests';
    }
    if (stage === 'trip_parameters') {
      return 'trip_duration';
    }
    if (stage === 'accommodation') {
      return 'hotel_vibe';
    }
    return undefined;
  }

  if (stage === 'discovery' && !isFieldPresent(state, 'interests')) {
    return 'interests';
  }

  if (stage === 'destination_selection' && !isFieldPresent(state, 'interests')) {
    return 'interests';
  }

  if (stage === 'trip_parameters' && !isFieldPresent(state, 'trip_duration') && !(state.start_date && state.end_date)) {
    return 'trip_duration';
  }

  if (stage === 'accommodation' && !isFieldPresent(state, 'hotel_vibe')) {
    return 'hotel_vibe';
  }

  return missing[0];
}

export function createPlanningDecision(state: TravelPlanningState, contradictions: TravelStateContradiction[] = []): PlanningDecision {
  const validState = validateTravelPlanningState(state);
  const stage = getNextStageByState(validState);

  if (contradictions.length > 0) {
    return planningDecisionSchema.parse({
      action: 'clarify',
      stage,
      field: contradictions[0].field as PlanningField,
      reason: contradictions[0].reason,
      metadata: {
        contradictions,
        missingFields: getMissingFields(validState, stage),
        requiredForStage: getRequiredFieldsForStage(stage),
        optionalForStage: getOptionalFieldsForStage(stage),
      },
    });
  }

  const requiredFields = getRequiredFieldsForStage(stage);
  const missingRequired = requiredFields.filter((field) => !isFieldPresent(validState, field));

  if (missingRequired.length > 0) {
    const field = getNextQuestionField(validState, stage) ?? missingRequired[0];

    return planningDecisionSchema.parse({
      action: 'ask_question',
      stage,
      field,
      reason: `${stage}_requires_${String(field)}`,
      metadata: {
        missingFields: getMissingFields(validState, stage),
        requiredForStage: requiredFields,
        optionalForStage: getOptionalFieldsForStage(stage),
      },
    });
  }

  if (stage === 'destination_selection') {
    return planningDecisionSchema.parse({
      action: 'recommend_destinations',
      stage,
      reason: 'destination_selection_ready',
      metadata: {
        missingFields: [],
        requiredForStage: requiredFields,
        optionalForStage: getOptionalFieldsForStage(stage),
      },
    });
  }

  if (stage === 'trip_parameters') {
    if (!state.start_date || !state.end_date) {
      return planningDecisionSchema.parse({
        action: 'ask_question',
        stage,
        field: 'start_date',
        reason: 'trip_parameters_require_dates',
        metadata: {
          missingFields: ['start_date', 'end_date'],
          requiredForStage: requiredFields,
          optionalForStage: getOptionalFieldsForStage(stage),
        },
      });
    }

    if (!state.pace) {
      return planningDecisionSchema.parse({
        action: 'ask_question',
        stage,
        field: 'pace',
        reason: 'trip_parameters_require_pace',
        metadata: {
          missingFields: ['pace'],
          requiredForStage: requiredFields,
          optionalForStage: getOptionalFieldsForStage(stage),
        },
      });
    }

    const timeFields = [state.trip_duration, state.start_date, state.end_date].filter(Boolean);
    if (timeFields.length === 0) {
      return planningDecisionSchema.parse({
        action: 'ask_question',
        stage,
        field: 'trip_duration',
        reason: 'trip_parameters_require_duration_or_dates',
        metadata: {
          missingFields: ['trip_duration'],
          requiredForStage: requiredFields,
          optionalForStage: getOptionalFieldsForStage(stage),
        },
      });
    }

    return planningDecisionSchema.parse({
      action: 'proceed',
      stage,
      reason: 'trip_parameters_ready',
      metadata: {
        missingFields: [],
        requiredForStage: requiredFields,
        optionalForStage: getOptionalFieldsForStage(stage),
      },
    });
  }

  if (stage === 'accommodation') {
    if (!state.hotel_vibe && !(state.budget && state.pace)) {
      return planningDecisionSchema.parse({
        action: 'ask_question',
        stage,
        field: 'budget',
        reason: 'accommodation_requires_budget_and_pace',
        metadata: {
          missingFields: ['budget', 'pace'],
          requiredForStage: requiredFields,
          optionalForStage: getOptionalFieldsForStage(stage),
        },
      });
    }

    return planningDecisionSchema.parse({
      action: 'proceed',
      stage,
      reason: 'accommodation_ready',
      metadata: {
        missingFields: [],
        requiredForStage: requiredFields,
        optionalForStage: getOptionalFieldsForStage(stage),
      },
    });
  }

  return planningDecisionSchema.parse({
    action: 'complete',
    stage: 'complete',
    reason: 'trip_requirements_complete',
    metadata: {
      missingFields: [],
      requiredForStage: [],
      optionalForStage: [],
    },
  });
}

export function createPlanningDecisionFromContext(context: PlanningContext): PlanningDecision {
  return createPlanningDecision(context.state, context.contradictions);
}
