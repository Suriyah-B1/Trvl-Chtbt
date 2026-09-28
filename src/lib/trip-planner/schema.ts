import { z } from 'zod';

export const tripVibeSchema = z.enum([
  'adventure',
  'wellness',
  'food_and_drink',
  'culture_and_history',
  'nightlife',
  'hidden_gems',
  'luxury',
  'family_friendly',
  'off_the_beaten_path',
  'beach_and_water',
  'photography',
  'local_markets',
]);

export const dietaryPreferenceSchema = z.enum(['vegetarian', 'vegan', 'halal']);
export const tripOccasionSchema = z.enum([
  'honeymoon',
  'anniversary',
  'birthday',
  'bachelorette',
  'graduation',
  'just_a_vacation',
]);
export const tripPaceSchema = z.enum(['pack_it_in', 'balanced', 'relaxed']);
export const travelerTypeSchema = z.enum(['solo', 'couple', 'family', 'friends', 'seniors', 'group']);
export const tripMonthSchema = z.enum([
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]);

const dateStringSchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Date must be a valid ISO calendar date.');

export const tripRequestSchema = z.object({
  country: z.string().trim().min(2).max(100),
  region: z.string().trim().min(1).max(100).optional(),
  vibes: z.array(tripVibeSchema).max(12),
  dietary: z.array(dietaryPreferenceSchema).max(3),
  travelerType: travelerTypeSchema.optional(),
  occasion: tripOccasionSchema,
  pace: tripPaceSchema,
  startDate: dateStringSchema,
  endDate: dateStringSchema,
}).refine(({ startDate, endDate }) => endDate > startDate, {
  message: 'End date must be after start date.',
  path: ['endDate'],
}).refine(({ startDate, endDate }) => {
  const days = (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000;
  return days <= 364;
}, {
  message: 'Trip dates may span at most 365 days.',
  path: ['endDate'],
});

export const tripContextSchema = z.object({
  country: z.string().trim().min(2).max(100).optional(),
  region: z.string().trim().min(1).max(100).optional(),
  vibes: z.array(tripVibeSchema).max(12).optional(),
  dietary: z.array(dietaryPreferenceSchema).max(3).optional(),
  travelerType: travelerTypeSchema.optional(),
  occasion: tripOccasionSchema.optional(),
  startDate: dateStringSchema.optional(),
  endDate: dateStringSchema.optional(),
  travelMonth: tripMonthSchema.optional(),
  tripDurationDays: z.number().int().positive().max(365).optional(),
  pace: tripPaceSchema.optional(),
}).strict();

export const tripContextPatchSchema = tripContextSchema;

export const tripChatRequestSchema = z.object({
  messageText: z.string().trim().min(1).max(2000),
  tripContext: tripContextSchema,
}).strict();

export const tripRecommendationsSchema = z.object({
  tripDetails: z.object({
    country: z.string().trim().min(2).max(100),
    days: z.number().int().positive().max(365),
    nights: z.number().int().nonnegative().max(364),
    occasion: z.string().trim().min(1).max(100),
    pace: z.string().trim().min(1).max(100),
  }).strict(),
  recommendedStates: z.array(z.object({
    stateName: z.string().trim().min(1).max(100),
    photoSearchQuery: z.string().trim().min(1).max(200),
    matchReason: z.string().trim().min(1).max(500),
    cities: z.array(z.object({
      cityName: z.string().trim().min(1).max(100),
      photoSearchQuery: z.string().trim().min(1).max(200),
      description: z.string().trim().min(1).max(500),
      placesToVisit: z.array(z.object({
        name: z.string().trim().min(1).max(150),
        photoSearchQuery: z.string().trim().min(1).max(200),
        category: z.string().trim().min(1).max(100),
        description: z.string().trim().min(1).max(400),
        vibesMatched: z.array(z.string().trim().min(1).max(100)),
        dietaryOptions: z.array(dietaryPreferenceSchema).optional(),
      }).strict()).min(1),
    }).strict()).min(1),
  }).strict()).min(1),
}).strict();

export type TripRequest = z.infer<typeof tripRequestSchema>;
export type TripContext = z.infer<typeof tripContextSchema>;
export type TripContextPatch = z.infer<typeof tripContextPatchSchema>;
export type TripChatRequest = z.infer<typeof tripChatRequestSchema>;
export type TripRecommendations = z.infer<typeof tripRecommendationsSchema>;
export type RecommendedState = TripRecommendations['recommendedStates'][number];
export type RecommendedCity = RecommendedState['cities'][number];
export type RecommendedPlace = RecommendedCity['placesToVisit'][number];
export type RecommendedAttraction = RecommendedPlace;

export const TRIP_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    tripDetails: {
      type: 'object',
      additionalProperties: false,
      properties: {
        country: { type: 'string' },
        days: { type: 'integer' },
        nights: { type: 'integer' },
        occasion: { type: 'string' },
        pace: { type: 'string' },
      },
      required: ['country', 'days', 'nights', 'occasion', 'pace'],
    },
    recommendedStates: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          stateName: { type: 'string' },
          photoSearchQuery: { type: 'string' },
          matchReason: { type: 'string' },
          cities: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                cityName: { type: 'string' },
                photoSearchQuery: { type: 'string' },
                description: { type: 'string' },
                placesToVisit: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      name: { type: 'string' },
                      photoSearchQuery: { type: 'string' },
                      category: { type: 'string' },
                      description: { type: 'string' },
                      vibesMatched: { type: 'array', items: { type: 'string' } },
                      dietaryOptions: { type: 'array', items: { type: 'string', enum: ['vegetarian', 'vegan', 'halal'] } },
                    },
                    required: ['name', 'photoSearchQuery', 'category', 'description', 'vibesMatched'],
                  },
                },
              },
              required: ['cityName', 'photoSearchQuery', 'description', 'placesToVisit'],
            },
          },
        },
        required: ['stateName', 'photoSearchQuery', 'matchReason', 'cities'],
      },
    },
  },
  required: ['tripDetails', 'recommendedStates'],
} as const;

export const TRIP_CONTEXT_PATCH_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    country: { type: 'string' },
    region: { type: 'string' },
    vibes: { type: 'array', items: { type: 'string', enum: tripVibeSchema.options } },
    dietary: { type: 'array', items: { type: 'string', enum: dietaryPreferenceSchema.options } },
    travelerType: { type: 'string', enum: travelerTypeSchema.options },
    occasion: { type: 'string', enum: tripOccasionSchema.options },
    startDate: { type: 'string' },
    endDate: { type: 'string' },
    travelMonth: { type: 'string', enum: tripMonthSchema.options },
    tripDurationDays: { type: 'integer', minimum: 1, maximum: 365 },
    pace: { type: 'string', enum: tripPaceSchema.options },
  },
} as const;