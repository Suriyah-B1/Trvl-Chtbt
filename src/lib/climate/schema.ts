import { z } from 'zod';

const dateRangeSchema = z.object({
  start_date: z.string().date(),
  end_date: z.string().date(),
}).strict().refine((range) => range.start_date <= range.end_date, {
  message: 'start_date must be on or before end_date',
});

export const rawClimateDailySchema = z.object({
  date: z.string().date(),
  temperature_min_c: z.number().finite().nullable().optional(),
  temperature_max_c: z.number().finite().nullable().optional(),
  temperature_mean_c: z.number().finite().nullable().optional(),
  precipitation_mm: z.number().finite().nonnegative().nullable().optional(),
}).strict();

export const rawClimateDataSchema = z.object({
  destination: z.string().trim().min(1).max(200),
  date_range: dateRangeSchema,
  mode: z.enum(['forecast', 'historical', 'climatology']),
  source: z.string().trim().min(1).max(100),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  daily: z.array(rawClimateDailySchema),
  retrieved_at: z.string().datetime(),
}).strict();

export const normalizedClimateSchema = z.object({
  destination: z.string().trim().min(1).max(200),
  date_range: dateRangeSchema,
  data_mode: z.enum(['forecast', 'historical', 'climatology']),
  climate_profile: z.string().trim().min(1).max(500),
  expected_temperature_range: z.object({
    min_c: z.number().finite(),
    max_c: z.number().finite(),
  }).strict().optional(),
  precipitation: z.object({
    total_mm: z.number().finite().nonnegative(),
    average_daily_mm: z.number().finite().nonnegative(),
  }).strict().optional(),
  comfort_indicator: z.enum(['comfortable', 'variable', 'challenging', 'unknown']),
  weather_caveats: z.array(z.string().trim().min(1).max(240)),
  data_availability: z.enum(['available', 'partial', 'unavailable']),
  source: z.string().trim().min(1).max(100),
  retrieved_at: z.string().datetime(),
}).strict();

export const suitabilityThresholdsSchema = z.object({
  comfortable_min_c: z.number(),
  comfortable_max_c: z.number(),
  heavy_rain_mm_per_day: z.number().nonnegative(),
  outdoor_rain_mm_per_day: z.number().nonnegative(),
}).strict();

export const dateSuitabilitySchema = z.object({
  destination: z.string().trim().min(1).max(200),
  classification: z.enum(['suitable', 'mixed', 'challenging', 'insufficient_data']),
  factors: z.array(z.object({
    factor: z.enum(['date_range', 'temperature', 'precipitation', 'preference', 'data', 'contradiction']),
    status: z.enum(['positive', 'caution', 'negative', 'unknown', 'blocked']),
    explanation: z.string().trim().min(1).max(300),
  }).strict()),
  evaluated: z.boolean(),
  thresholds: suitabilityThresholdsSchema,
}).strict();

export { dateRangeSchema };
