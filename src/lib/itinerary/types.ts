import { z } from 'zod';

import { itineraryDaySchema, itinerarySchema } from './schema';

export type ItineraryDay = z.infer<typeof itineraryDaySchema>;
export type TripItinerary = z.infer<typeof itinerarySchema>;
