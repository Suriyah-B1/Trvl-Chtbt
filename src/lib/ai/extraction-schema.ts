import { z } from 'zod';
import type { TravelPlanningState } from '../travel-state/types';

const isoDateString = z
  .string()
  .trim()
  .refine((value) => {
    const match = /^\d{4}-\d{2}-\d{2}$/.exec(value);
    if (!match) {
      return false;
    }

    const [yearString, monthString, dayString] = value.split('-');
    const year = Number(yearString);
    const month = Number(monthString);
    const day = Number(dayString);
    const parsed = new Date(Date.UTC(year, month - 1, day));

    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }, {
    message: 'Date must be a valid ISO date in YYYY-MM-DD format.',
  });

const normalizedKey = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .trim();

const normalizedStringArray = z
  .array(z.string().trim().min(1).max(100))
  .transform((values) => values.map((value) => normalizedKey(value)).filter(Boolean));

const dietaryPreferenceEnum = z.enum(['vegetarian', 'vegan', 'halal', 'gluten_free', 'no_preference']);
const travelerTypeEnum = z.enum(['solo', 'couple', 'family', 'friends', 'group', 'seniors']);
const paceEnum = z.enum(['relaxed', 'balanced', 'adventurous', 'packed', 'pack_it_in']);
const hotelVibeEnum = z.enum([
  'luxury',
  'mid_range',
  'budget',
  'boutique',
  'wellness',
  'family_friendly',
  'aesthetic',
  'comfortable',
  'party_friendly',
  'budget_smart',
]);

const normalizedNumberString = z
  .union([
    z.number().int().positive(),
    z.string().trim().regex(/^\d+$/).transform((value) => Number(value)),
  ])
  .transform((value) => Number(value));

export const extractionResultSchema = z
  .object({
    destination_country: z.string().trim().min(1).max(100).optional(),
    destination_region: z.string().trim().min(1).max(100).optional(),
    selected_destination: z.string().trim().min(1).max(100).optional(),
    trip_duration: normalizedNumberString.optional(),
    start_date: isoDateString.optional(),
    end_date: isoDateString.optional(),
    interests: normalizedStringArray.optional(),
    dietary_preferences: z.array(dietaryPreferenceEnum).optional(),
    traveler_type: travelerTypeEnum.optional(),
    occasion: z.string().trim().min(1).max(100).optional(),
    pace: paceEnum.optional(),
    hotel_vibe: hotelVibeEnum.optional(),
    budget: z.string().trim().min(1).max(100).optional(),
    activities: normalizedStringArray.optional(),
    other_preferences: normalizedStringArray.optional(),
  })
  .strict();

export function normalizeExtractionResult(input: unknown): Partial<TravelPlanningState> {
  const result = extractionResultSchema.parse(input);

  const normalized: Partial<TravelPlanningState> = {};

  if (result.destination_country) {
    normalized.destination_country = result.destination_country;
  }
  if (result.destination_region) {
    normalized.destination_region = result.destination_region;
  }
  if (result.selected_destination) {
    normalized.selected_destination = result.selected_destination;
  }
  if (result.trip_duration !== undefined) {
    normalized.trip_duration = String(result.trip_duration);
  }
  if (result.start_date) {
    normalized.start_date = result.start_date;
  }
  if (result.end_date) {
    normalized.end_date = result.end_date;
  }
  if (result.interests) {
    normalized.interests = result.interests;
  }
  if (result.dietary_preferences) {
    normalized.dietary_preferences = result.dietary_preferences;
  }
  if (result.traveler_type) {
    normalized.traveler_type = result.traveler_type;
  }
  if (result.occasion) {
    normalized.occasion = result.occasion;
  }
  if (result.pace) {
    normalized.pace = result.pace;
  }
  if (result.hotel_vibe) {
    normalized.hotel_vibe = result.hotel_vibe;
  }
  if (result.budget) {
    normalized.budget = result.budget;
  }
  if (result.activities) {
    normalized.activities = result.activities;
  }
  if (result.other_preferences) {
    normalized.other_preferences = result.other_preferences;
  }

  return normalized;
}
