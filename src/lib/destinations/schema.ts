import { z } from 'zod';

export const destinationCandidateSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(100),
  country: z.string().trim().min(1).max(100),
  region: z.string().trim().min(1).max(100),
  short_description: z.string().trim().min(1).max(300),
  supported_interests: z.array(z.string().trim().min(1).max(100)).optional(),
  suitable_traveler_types: z.array(z.string().trim().min(1).max(100)).optional(),
  suitable_trip_lengths: z.array(z.number().int().positive()).optional(),
  suitable_paces: z.array(z.string().trim().min(1).max(100)).optional(),
  suitable_occasions: z.array(z.string().trim().min(1).max(100)).optional(),
  budget_categories: z.array(z.string().trim().min(1).max(100)).optional(),
  tags: z.array(z.string().trim().min(1).max(100)).optional(),
}).strict();

export const destinationMatchFactorSchema = z.object({
  factor: z.enum(['interest', 'traveler_type', 'occasion', 'duration', 'pace', 'budget']),
  value: z.string().trim().min(1).max(100),
  score: z.number().int().nonnegative(),
  status: z.enum(['matched', 'unknown']),
}).strict();

export const rankedDestinationCandidateSchema = z.object({
  candidate: destinationCandidateSchema,
  score: z.number().int().nonnegative(),
  matched_interests: z.array(z.string().trim().min(1).max(100)),
  match_factors: z.array(destinationMatchFactorSchema),
}).strict();

export const destinationRecommendationSchema = z.object({
  candidates: z.array(rankedDestinationCandidateSchema),
  criteria: z.record(z.string(), z.unknown()),
  metadata: z.object({
    candidate_count: z.number().int().nonnegative(),
    available_factors: z.array(z.string().trim().min(1).max(100)),
    generated_by: z.literal('deterministic_rules'),
  }).strict(),
}).strict();

export const destinationCardSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(100),
  location: z.string().trim().min(1).max(220),
  description: z.string().trim().min(1).max(300),
  matching_interests: z.array(z.string().trim().min(1).max(100)),
  match_highlights: z.array(z.string().trim().min(1).max(200)),
  climate_suitability: z.enum(['suitable', 'mixed', 'challenging', 'insufficient_data']).optional(),
  climate_factors: z.array(z.string().trim().min(1).max(240)).optional(),
}).strict();

export type DestinationCard = z.infer<typeof destinationCardSchema>;
