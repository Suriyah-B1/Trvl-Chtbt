import { z } from 'zod';

export const itineraryDaySchema = z.object({
  day: z.number().int().positive().max(21),
  date: z.string().date().optional(),
  title: z.string().trim().min(1).max(120),
  focus: z.string().trim().min(1).max(180),
  details: z.array(z.string().trim().min(1).max(220)).min(1).max(4),
}).strict();

export const itinerarySchema = z.object({
  destination: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(220),
  overview: z.string().trim().min(1).max(220),
  trip_length_days: z.number().int().positive().max(21),
  days: z.array(itineraryDaySchema).min(1).max(21),
  highlights: z.array(z.string().trim().min(1).max(200)).min(1).max(8),
  pace: z.string().trim().min(1).max(60).optional(),
  budget: z.string().trim().min(1).max(60).optional(),
  hotel_vibe: z.string().trim().min(1).max(60).optional(),
  traveler_type: z.string().trim().min(1).max(60).optional(),
  dietary_preferences: z.array(z.string().trim().min(1).max(60)).optional(),
}).strict();
