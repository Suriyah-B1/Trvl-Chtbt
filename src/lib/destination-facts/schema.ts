import { z } from 'zod';

export const rawDestinationSourceSchema = z.object({
  source: z.string().trim().min(1).max(100),
  source_title: z.string().trim().min(1).max(300),
  source_url: z.string().url().max(1000),
  extract: z.string().trim().min(1).max(10000),
  retrieved_at: z.string().datetime(),
}).strict();

export const normalizedDestinationFactSchema = z.object({
  destination: z.string().trim().min(1).max(200),
  fact_type: z.enum([
    'destination_overview',
    'historical_cultural',
    'activities',
    'geographic_context',
    'practical_considerations',
    'destination_characteristics',
  ]),
  fact: z.string().trim().min(1).max(1000),
  source: z.string().trim().min(1).max(100),
  source_title: z.string().trim().min(1).max(300),
  source_url: z.string().url().max(1000),
  retrieved_at: z.string().datetime(),
  support: z.enum(['single_source', 'multi_source', 'conflicting', 'unsupported']),
}).strict();

export const destinationFactConflictSchema = z.object({
  fact_type: normalizedDestinationFactSchema.shape.fact_type,
  facts: z.array(z.string().trim().min(1).max(1000)).min(2),
  sources: z.array(z.string().url().max(1000)).min(2),
}).strict();

export const destinationFactsSchema = z.object({
  destination: z.string().trim().min(1).max(200),
  facts: z.array(normalizedDestinationFactSchema),
  conflicts: z.array(destinationFactConflictSchema),
  retrieved_at: z.string().datetime(),
  availability: z.enum(['available', 'partial', 'unavailable']),
}).strict();

export type NormalizedDestinationFactInput = z.infer<typeof normalizedDestinationFactSchema>;
