import { dateRangeSchema, dateSuitabilitySchema, suitabilityThresholdsSchema } from './schema';
import type {
  DateSuitability,
  DateSuitabilityContext,
  SuitabilityFactor,
  SuitabilityThresholds,
} from './types';

export const DEFAULT_SUITABILITY_THRESHOLDS: SuitabilityThresholds = suitabilityThresholdsSchema.parse({
  comfortable_min_c: 18,
  comfortable_max_c: 32,
  heavy_rain_mm_per_day: 15,
  outdoor_rain_mm_per_day: 8,
});

function hasOutdoorPreference(interests: string[] | null | undefined): boolean {
  return Boolean(interests?.some((interest) => [
    'adventure',
    'outdoor',
    'photography',
    'beach_and_water',
    'off_the_beaten_path',
  ].includes(interest)));
}

export function evaluateDateSuitability(
  destination: string,
  context: DateSuitabilityContext,
  thresholds: SuitabilityThresholds = DEFAULT_SUITABILITY_THRESHOLDS,
): DateSuitability {
  const contradictions = context.contradictions ?? [];
  const base = {
    destination,
    thresholds,
  };

  if (contradictions.length > 0) {
    return dateSuitabilitySchema.parse({
      ...base,
      classification: 'insufficient_data',
      evaluated: false,
      factors: [{
        factor: 'contradiction',
        status: 'blocked',
        explanation: 'Date suitability is blocked until the existing trip-duration or date contradiction is resolved.',
      }],
    });
  }

  const dates = dateRangeSchema.safeParse({
    start_date: context.state.start_date,
    end_date: context.state.end_date,
  });
  if (!dates.success) {
    return dateSuitabilitySchema.parse({
      ...base,
      classification: 'insufficient_data',
      evaluated: false,
      factors: [{
        factor: 'data',
        status: 'unknown',
        explanation: 'Travel dates are required before climate suitability can be evaluated.',
      }],
    });
  }

  if (context.climate.data_availability !== 'available') {
    return dateSuitabilitySchema.parse({
      ...base,
      classification: 'insufficient_data',
      evaluated: false,
      factors: [{
        factor: 'data',
        status: 'unknown',
        explanation: context.climate.data_availability === 'partial'
          ? 'Climate data is incomplete for these dates, so suitability cannot be verified confidently.'
          : 'Climate data is unavailable for these dates.',
      }],
    });
  }

  const factors: SuitabilityFactor[] = [{
    factor: 'date_range',
    status: 'positive',
    explanation: context.climate.data_mode === 'forecast'
      ? 'The requested dates have forecast coverage.'
      : context.climate.data_mode === 'historical'
        ? 'The requested dates have historical observations, not a forecast.'
        : 'The requested dates have seasonal climate coverage, not a daily forecast.',
  }];

  const temperature = context.climate.expected_temperature_range;
  if (temperature) {
    if (temperature.min_c >= thresholds.comfortable_min_c && temperature.max_c <= thresholds.comfortable_max_c) {
      factors.push({ factor: 'temperature', status: 'positive', explanation: `Expected temperatures are approximately ${temperature.min_c}-${temperature.max_c}°C.` });
    } else if (temperature.max_c < thresholds.comfortable_min_c || temperature.min_c > thresholds.comfortable_max_c) {
      factors.push({ factor: 'temperature', status: 'negative', explanation: `Expected temperatures of approximately ${temperature.min_c}-${temperature.max_c}°C may be challenging for general comfort.` });
    } else {
      factors.push({ factor: 'temperature', status: 'caution', explanation: `Expected temperatures are approximately ${temperature.min_c}-${temperature.max_c}°C, with some variation around the comfort range.` });
    }
  } else {
    factors.push({ factor: 'temperature', status: 'unknown', explanation: 'Temperature values were not available.' });
  }

  const precipitation = context.climate.precipitation;
  if (precipitation) {
    if (precipitation.average_daily_mm >= thresholds.heavy_rain_mm_per_day) {
      factors.push({ factor: 'precipitation', status: 'negative', explanation: `Rainfall averages approximately ${precipitation.average_daily_mm.toFixed(1)} mm per day, which may disrupt plans.` });
    } else if (precipitation.average_daily_mm >= thresholds.outdoor_rain_mm_per_day) {
      factors.push({ factor: 'precipitation', status: 'caution', explanation: `Rainfall averages approximately ${precipitation.average_daily_mm.toFixed(1)} mm per day, so outdoor plans may need flexibility.` });
    } else {
      factors.push({ factor: 'precipitation', status: 'positive', explanation: `Rainfall averages approximately ${precipitation.average_daily_mm.toFixed(1)} mm per day.` });
    }
  } else {
    factors.push({ factor: 'precipitation', status: 'unknown', explanation: 'Precipitation values were not available.' });
  }

  if (hasOutdoorPreference(context.state.interests)) {
    factors.push({
      factor: 'preference',
      status: precipitation && precipitation.average_daily_mm >= thresholds.outdoor_rain_mm_per_day ? 'caution' : 'positive',
      explanation: precipitation && precipitation.average_daily_mm >= thresholds.outdoor_rain_mm_per_day
        ? 'Outdoor-focused preferences make rainfall a relevant planning caveat.'
        : 'The climate information is being considered alongside outdoor-focused preferences.',
    });
  }

  const statuses = factors.map((factor) => factor.status);
  const classification = statuses.includes('negative')
    ? 'challenging'
    : statuses.includes('caution')
      ? 'mixed'
      : statuses.includes('unknown')
        ? 'insufficient_data'
        : 'suitable';

  return dateSuitabilitySchema.parse({
    ...base,
    classification,
    evaluated: true,
    factors,
  });
}

export function createInsufficientDateSuitability(
  destination: string,
  reason: string,
  thresholds: SuitabilityThresholds = DEFAULT_SUITABILITY_THRESHOLDS,
): DateSuitability {
  return dateSuitabilitySchema.parse({
    destination,
    classification: 'insufficient_data',
    evaluated: false,
    thresholds,
    factors: [{
      factor: 'data',
      status: 'unknown',
      explanation: reason,
    }],
  });
}
