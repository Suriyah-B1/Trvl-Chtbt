import type { TravelPlanningState } from './types';

const DAY_IN_MS = 1000 * 60 * 60 * 24;

function parseDateValue(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const isoMatch = /^\d{4}-\d{2}-\d{2}$/.exec(trimmed);
  if (isoMatch) {
    const [year, month, day] = trimmed.split('-').map(Number);
    const parsed = new Date(year, month - 1, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseTripDurationDays(value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }

  const matches = value.match(/(\d+)/g);
  if (!matches) {
    return null;
  }

  const raw = Number(matches[0]);
  return Number.isFinite(raw) ? raw : null;
}

export function calculateDateDerivedValues(state: TravelPlanningState): Partial<TravelPlanningState> {
  const startDate = parseDateValue(state.start_date);
  const endDate = parseDateValue(state.end_date);

  if (!startDate || !endDate) {
    return {};
  }

  const differenceInDays = Math.round((endDate.getTime() - startDate.getTime()) / DAY_IN_MS);

  if (differenceInDays < 0) {
    return {};
  }

  const calendarDays = differenceInDays + 1;
  const totalNights = Math.max(0, differenceInDays);

  return {
    total_nights: totalNights,
    interpreted_trip_length: `${calendarDays} calendar days / ${totalNights} nights`,
  };
}

export function detectDurationConflict(state: TravelPlanningState): { field: 'trip_duration'; existing: string | null | undefined; incoming: string; reason: string } | null {
  if (!state.trip_duration || !state.start_date || !state.end_date) {
    return null;
  }

  const durationDays = parseTripDurationDays(state.trip_duration);
  if (durationDays === null) {
    return null;
  }

  const startDate = parseDateValue(state.start_date);
  const endDate = parseDateValue(state.end_date);
  if (!startDate || !endDate) {
    return null;
  }

  const calculatedDays = Math.round((endDate.getTime() - startDate.getTime()) / DAY_IN_MS) + 1;
  if (calculatedDays !== durationDays) {
    return {
      field: 'trip_duration',
      existing: state.trip_duration,
      incoming: `${calculatedDays} calendar days / ${Math.max(0, calculatedDays - 1)} nights`,
      reason: 'Trip duration conflicts with the selected date range.',
    };
  }

  return null;
}
