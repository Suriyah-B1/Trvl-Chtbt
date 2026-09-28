import type { TravelPlanningState, TravelStateContradiction } from '../travel-state/types';
import { itinerarySchema } from './schema';
import type { TripItinerary } from './types';

function normalizeDestination(value: string | null | undefined): string {
  const raw = value?.trim();
  if (!raw) {
    return 'your destination';
  }

  const cleaned = raw
    .replace(/[-_]+/g, ' ')
    .replace(/\b(?:india|japan|nepal|thailand|vietnam|sri lanka|malaysia|indonesia|italy|france|spain)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return raw;
  }

  return cleaned
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function parseTripLength(state: TravelPlanningState): number {
  const raw = state.trip_duration ?? state.interpreted_trip_length;
  if (raw) {
    const match = raw.match(/\d+/);
    if (match) {
      const parsed = Number(match[0]);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.min(21, Math.max(1, parsed));
      }
    }
  }

  if (state.start_date && state.end_date) {
    const start = new Date(state.start_date);
    const end = new Date(state.end_date);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      const diffInDays = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
      if (diffInDays > 0) {
        return Math.min(21, Math.max(1, diffInDays));
      }
    }
  }

  return 5;
}

function humanizeList(values: string[]): string[] {
  return values.map((value) => value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()));
}

function getHighlightSet(state: TravelPlanningState): string[] {
  const interests = (state.interests ?? []).length > 0 ? state.interests! : ['local discovery'];
  const base = [
    `${humanizeList(interests).slice(0, 2).join(' + ')} focus`,
    `${state.pace ?? 'balanced'} pace`,
    `${state.hotel_vibe ?? 'comfortable'} stay`,
  ];

  if (state.budget) {
    base.push(`${state.budget} budget`);
  }

  return base.slice(0, 4);
}

function buildDayDetails(dayNumber: number, destination: string, interests: string[], state: TravelPlanningState): string[] {
  const interestText = interests.length > 0 ? humanizeList(interests).slice(0, 2).join(' and ') : 'local discovery';
  const pace = state.pace ?? 'balanced';
  const hotelVibe = state.hotel_vibe ?? 'comfortable';
  const dayThemes = [
    [`Arrive in ${destination} and settle into a ${hotelVibe.toLowerCase()} base for an easy start.`, `Take a gentle walk through the neighborhood and get oriented with the local rhythm.`],
    [`Build the trip around ${interestText.toLowerCase()} with a main activity block in the morning.`, `Keep the afternoon flexible so you can rest, eat well, and revisit favorite spots.`],
    [`Plan a mid-trip highlight day with memorable local sights and a slower pace.`, `Blend ${interestText.toLowerCase()} with time for breaks, photos, and a relaxed evening.`],
    [`Use this buffer day for a scenic detour, market stop, or recovery window.`, `This keeps the plan comfortable and avoids overloading the schedule.`],
    [`Finish with a final memorable experience that reflects the trip’s strongest themes.`, `Leave room for one last meal, viewpoint, or cultural stop before departure.`],
  ];

  const chosenTheme = dayThemes[Math.min(dayNumber - 1, dayThemes.length - 1)];
  const details = [...chosenTheme];

  if (pace === 'relaxed') {
    details.push(`Keep the day intentionally calm and flexible so the trip feels restorative.`);
  } else if (pace === 'pack_it_in') {
    details.push(`Use this day to maximize the strongest interests without losing the destination flow.`);
  } else {
    details.push(`Balance sightseeing, downtime, and the best local experiences for a steady pace.`);
  }

  return details.slice(0, 4);
}

function getDayTitle(dayNumber: number, interests: string[]): string {
  const interestTitle = interests.length > 0 ? humanizeList(interests)[0] : 'Local discovery';
  const titles = [
    'Arrival and orientation',
    `${interestTitle} day`,
    'Cultural and scenic immersion',
    'Recovery and flexibility',
    'Signature finale',
  ];

  return titles[Math.min(dayNumber - 1, titles.length - 1)];
}

export function createTripItinerary(
  state: TravelPlanningState,
  destinationName?: string,
  contradictions: TravelStateContradiction[] = [],
): TripItinerary {
  if (contradictions.length > 0) {
    throw new Error('Itinerary generation is blocked until trip contradictions are resolved.');
  }

  const destination = normalizeDestination(destinationName ?? state.selected_destination ?? state.destination_country ?? 'your destination');
  const tripLength = parseTripLength(state);
  const interests = Array.isArray(state.interests) && state.interests.length > 0 ? state.interests : ['local discovery'];
  const pace = state.pace ?? 'balanced';
  const budget = state.budget ?? 'mid-range';
  const hotelVibe = state.hotel_vibe ?? 'comfortable';

  const traveler = state.traveler_type ?? 'traveler';
  const dietaryPreferences = state.dietary_preferences ?? [];
  const dietaryNote = dietaryPreferences.length > 0
    ? ` Dietary preferences: ${humanizeList(dietaryPreferences).join(', ')}.`
    : '';
  const summary = `A ${tripLength}-day ${pace} trip to ${destination} for a ${traveler} shaped around ${humanizeList(interests).slice(0, 2).join(' and ')}.`;
  const overview = `This plan balances ${budget} travel with a ${hotelVibe.toLowerCase()} stay and keeps the rhythm comfortable for a ${pace.toLowerCase()} trip.${dietaryNote}`;

  const startDate = state.start_date ? new Date(`${state.start_date}T00:00:00Z`) : undefined;
  const days = Array.from({ length: tripLength }, (_, index) => {
    const dayNumber = index + 1;
    return {
      day: dayNumber,
      date: startDate && !Number.isNaN(startDate.getTime())
        ? new Date(startDate.getTime() + index * 86400000).toISOString().slice(0, 10)
        : undefined,
      title: getDayTitle(dayNumber, interests),
      focus: `${destination} — ${humanizeList(interests)[0] || 'local discovery'} focus`,
      details: buildDayDetails(dayNumber, destination, interests, state),
    };
  });

  return itinerarySchema.parse({
    destination,
    summary,
    overview,
    trip_length_days: tripLength,
    days,
    highlights: getHighlightSet(state),
    pace,
    budget,
    hotel_vibe: hotelVibe,
    traveler_type: traveler,
    dietary_preferences: dietaryPreferences,
  });
}
