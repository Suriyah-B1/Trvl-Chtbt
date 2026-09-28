import { destinationCardSchema, destinationRecommendationSchema } from './schema';
import type {
  DestinationCriteria,
  DestinationMatchFactor,
  DestinationProvider,
  DestinationRecommendation,
  RankedDestinationCandidate,
} from './types';
import type { TravelPlanningState } from '../travel-state/types';

function parseDuration(value: string | null | undefined): number | undefined {
  if (!value) {
    return undefined;
  }

  const match = value.match(/\d+/);
  return match ? Number(match[0]) : undefined;
}

function includesValue(values: string[] | undefined, value: string | null | undefined): boolean | undefined {
  if (!value) {
    return undefined;
  }
  if (!values) {
    return undefined;
  }
  return values.includes(value);
}

function filterCandidate(candidate: RankedDestinationCandidate, criteria: DestinationCriteria): boolean {
  const duration = parseDuration(criteria.trip_duration);
  const interests = criteria.interests ?? [];

  if (interests.length > 0 && candidate.candidate.supported_interests && !interests.some((interest) => candidate.candidate.supported_interests?.includes(interest))) {
    return false;
  }
  if (criteria.traveler_type && candidate.candidate.suitable_traveler_types && !candidate.candidate.suitable_traveler_types.includes(criteria.traveler_type)) {
    return false;
  }
  if (criteria.occasion && candidate.candidate.suitable_occasions && !candidate.candidate.suitable_occasions.includes(criteria.occasion)) {
    return false;
  }
  if (duration && candidate.candidate.suitable_trip_lengths && !candidate.candidate.suitable_trip_lengths.includes(duration)) {
    return false;
  }
  if (criteria.pace && candidate.candidate.suitable_paces && !candidate.candidate.suitable_paces.includes(criteria.pace)) {
    return false;
  }
  if (criteria.budget && candidate.candidate.budget_categories && !candidate.candidate.budget_categories.includes(criteria.budget)) {
    return false;
  }

  return true;
}

function createMatchFactors(candidate: RankedDestinationCandidate, criteria: DestinationCriteria): DestinationMatchFactor[] {
  const duration = parseDuration(criteria.trip_duration);
  const factors: DestinationMatchFactor[] = [];
  const interestMatches = (criteria.interests ?? []).filter((interest) => candidate.candidate.supported_interests?.includes(interest));

  if ((criteria.interests ?? []).length > 0) {
    factors.push({
      factor: 'interest',
      value: interestMatches.join(', ') || 'interest data unavailable',
      score: interestMatches.length * 4,
      status: interestMatches.length > 0 ? 'matched' : 'unknown',
    });
  }
  if (criteria.traveler_type) {
    const match = includesValue(candidate.candidate.suitable_traveler_types, criteria.traveler_type);
    factors.push({ factor: 'traveler_type', value: criteria.traveler_type, score: match ? 3 : 0, status: match ? 'matched' : 'unknown' });
  }
  if (criteria.occasion) {
    const match = includesValue(candidate.candidate.suitable_occasions, criteria.occasion);
    factors.push({ factor: 'occasion', value: criteria.occasion, score: match ? 2 : 0, status: match ? 'matched' : 'unknown' });
  }
  if (duration) {
    const match = candidate.candidate.suitable_trip_lengths?.includes(duration);
    factors.push({ factor: 'duration', value: String(duration), score: match ? 3 : 0, status: match ? 'matched' : 'unknown' });
  }
  if (criteria.pace) {
    const match = includesValue(candidate.candidate.suitable_paces, criteria.pace);
    factors.push({ factor: 'pace', value: criteria.pace, score: match ? 2 : 0, status: match ? 'matched' : 'unknown' });
  }
  if (criteria.budget) {
    const match = includesValue(candidate.candidate.budget_categories, criteria.budget);
    factors.push({ factor: 'budget', value: criteria.budget, score: match ? 2 : 0, status: match ? 'matched' : 'unknown' });
  }

  return factors;
}

export function toDestinationCriteria(state: TravelPlanningState): DestinationCriteria {
  return {
    destination_country: state.destination_country,
    destination_region: state.destination_region,
    interests: state.interests,
    traveler_type: state.traveler_type,
    occasion: state.occasion,
    trip_duration: state.trip_duration,
    pace: state.pace,
    budget: state.budget,
    activities: state.activities,
    other_preferences: state.other_preferences,
  };
}

export async function generateDestinationRecommendations(
  state: TravelPlanningState,
  provider: DestinationProvider,
): Promise<DestinationRecommendation> {
  const criteria = toDestinationCriteria(state);
  const candidates = await provider.getCandidates(criteria);
  const ranked = candidates
    .map((candidate) => {
      const initial: RankedDestinationCandidate = {
        candidate,
        score: 0,
        matched_interests: [],
        match_factors: [],
      };
      const match_factors = createMatchFactors(initial, criteria);
      return {
        candidate,
        score: match_factors.reduce((total, factor) => total + factor.score, 0),
        matched_interests: match_factors
          .filter((factor) => factor.factor === 'interest' && factor.status === 'matched')
          .flatMap((factor) => factor.value.split(', ').filter(Boolean)),
        match_factors,
      };
    })
    .filter((candidate) => filterCandidate(candidate, criteria))
    .sort((left, right) => right.score - left.score || left.candidate.name.localeCompare(right.candidate.name));

  return destinationRecommendationSchema.parse({
    candidates: ranked,
    criteria,
    metadata: {
      candidate_count: ranked.length,
      available_factors: ['interest', 'traveler_type', 'occasion', 'duration', 'pace', 'budget'],
      generated_by: 'deterministic_rules',
    },
  });
}

export function toDestinationCards(recommendation: DestinationRecommendation) {
  return recommendation.candidates.map(({ candidate, matched_interests, match_factors }) =>
    destinationCardSchema.parse({
      id: candidate.id,
      name: candidate.name,
      location: `${candidate.region}, ${candidate.country}`,
      description: candidate.short_description,
      matching_interests: matched_interests,
      match_highlights: match_factors
        .filter((factor) => factor.status === 'matched')
        .map((factor) => `${factor.factor}: ${factor.value}`),
    }),
  );
}

export function createCandidateExplanation(state: TravelPlanningState, candidateCount: number): string {
  const interests = state.interests?.slice(0, 3).join(' and ');
  if (interests && candidateCount > 0) {
    return `Based on your interest in ${interests}, these ${candidateCount} destinations fit the trip style you’re describing.`;
  }
  if (candidateCount > 0) {
    return `I found ${candidateCount} destinations that fit the details you’ve shared so far.`;
  }
  return 'I could not find a destination that satisfies all of those constraints yet.';
}
