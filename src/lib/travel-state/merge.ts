import { validateTravelPlanningState, partialTravelPlanningStateSchema } from './schemas';
import { calculateDateDerivedValues, detectDurationConflict } from './derived';
import type { StateMergeResult, TravelPlanningState, TravelStateContradiction } from './types';

export function mergeTravelState(
  current: TravelPlanningState,
  incoming: Partial<TravelPlanningState>,
): StateMergeResult {
  const validCurrent = validateTravelPlanningState(current);
  const validIncoming = partialTravelPlanningStateSchema.parse(incoming);
  const nextState: TravelPlanningState = { ...validCurrent };
  const contradictions: TravelStateContradiction[] = [];

  for (const [field, value] of Object.entries(validIncoming)) {
    if (value === undefined) {
      continue;
    }

    const key = field as keyof TravelPlanningState;
    const existingValue = validCurrent[key];

    // Allow update when: the field is absent, the field is null, or the values are identical.
    // JSON.stringify correctly handles both primitives and arrays/objects.
    if (
      existingValue === undefined ||
      existingValue === null ||
      JSON.stringify(existingValue) === JSON.stringify(value)
    ) {
      nextState[key] = value as never;
      continue;
    }

    // A genuinely different value conflicts with the existing state.
    contradictions.push({
      field: key,
      existing: existingValue,
      incoming: value,
      reason: 'Conflicting value already present in state.',
      createdAt: Date.now(),
    });
  }

  const derivedValues = calculateDateDerivedValues(nextState);
  Object.assign(nextState, derivedValues);

  const durationConflict = detectDurationConflict(nextState);
  if (durationConflict) {
    contradictions.push({
      field: durationConflict.field,
      existing: durationConflict.existing,
      incoming: durationConflict.incoming,
      reason: durationConflict.reason,
      createdAt: Date.now(),
    });
  }

  return {
    nextState: validateTravelPlanningState(nextState),
    contradictions,
  };
}
