import { dateRangeSchema, normalizedClimateSchema } from './schema';
import type {
  ClimateCache,
  ClimateDateRange,
  ClimateService,
  NormalizedClimate,
  RawClimateData,
  RawClimateProvider,
} from './types';

function createCacheKey(destination: string, dates: ClimateDateRange, region?: string): string {
  return [destination, region ?? '', dates.start_date, dates.end_date].join('|').toLowerCase();
}

function valuesFor(daily: RawClimateData['daily'], selector: (entry: RawClimateData['daily'][number]) => number | null | undefined): number[] {
  return daily.map(selector).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
}

function createUnavailableClimate(destination: string, dates: ClimateDateRange): NormalizedClimate {
  return normalizedClimateSchema.parse({
    destination,
    date_range: dates,
    data_mode: 'climatology',
    climate_profile: 'No climate information is available for these dates.',
    comfort_indicator: 'unknown',
    weather_caveats: ['Climate verification is unavailable.'],
    data_availability: 'unavailable',
    source: 'open-meteo',
    retrieved_at: new Date().toISOString(),
  });
}

export function normalizeClimateData(raw: RawClimateData): NormalizedClimate {
  const minimums = valuesFor(raw.daily, (entry) => entry.temperature_min_c);
  const maximums = valuesFor(raw.daily, (entry) => entry.temperature_max_c);
  const means = valuesFor(raw.daily, (entry) => entry.temperature_mean_c);
  const temperatures = [...minimums, ...maximums, ...means];
  const precipitation = valuesFor(raw.daily, (entry) => entry.precipitation_mm);
  const totalExpectedValues = raw.daily.length * (raw.mode === 'climatology' ? 2 : 3);
  const availableValues = temperatures.length + precipitation.length;
  const availability = raw.daily.length === 0 || availableValues === 0
    ? 'unavailable'
    : availableValues < totalExpectedValues
      ? 'partial'
      : 'available';
  const expected_temperature_range = temperatures.length > 0
    ? { min_c: Math.min(...temperatures), max_c: Math.max(...temperatures) }
    : undefined;
  const precipitationSummary = precipitation.length > 0
    ? {
        total_mm: precipitation.reduce((total, value) => total + value, 0),
        average_daily_mm: precipitation.reduce((total, value) => total + value, 0) / precipitation.length,
      }
    : undefined;

  const averageTemperature = expected_temperature_range
    ? (expected_temperature_range.min_c + expected_temperature_range.max_c) / 2
    : null;
  const comfortIndicator = averageTemperature === null
    ? 'unknown'
    : averageTemperature >= 18 && averageTemperature <= 32
      ? precipitationSummary && precipitationSummary.average_daily_mm > 8 ? 'variable' : 'comfortable'
      : 'challenging';
  const weatherCaveats = [
    raw.mode === 'forecast' ? 'Forecast conditions can change as the travel date approaches.' : undefined,
    raw.mode === 'historical' ? 'These are historical observations, not a forecast.' : undefined,
    raw.mode === 'climatology' ? 'This is seasonal climate guidance, not a daily forecast.' : undefined,
    availability !== 'available' ? 'Some climate values were missing from the provider response.' : undefined,
  ].filter((caveat): caveat is string => Boolean(caveat));

  return normalizedClimateSchema.parse({
    destination: raw.destination,
    date_range: raw.date_range,
    data_mode: raw.mode,
    climate_profile: raw.mode === 'forecast'
      ? 'Expected conditions for the requested travel dates.'
      : raw.mode === 'historical'
        ? 'Observed conditions from the requested historical dates.'
        : 'Seasonal climate guidance for the requested period.',
    expected_temperature_range,
    precipitation: precipitationSummary,
    comfort_indicator: comfortIndicator,
    weather_caveats: weatherCaveats,
    data_availability: availability,
    source: raw.source,
    retrieved_at: raw.retrieved_at,
  });
}

export class InMemoryClimateCache implements ClimateCache {
  private readonly entries = new Map<string, NormalizedClimate>();

  constructor(private readonly maxEntries = 50) {}

  get(key: string): NormalizedClimate | undefined {
    return this.entries.get(key);
  }

  set(key: string, climate: NormalizedClimate): void {
    if (this.entries.size >= this.maxEntries && !this.entries.has(key)) {
      const oldest = this.entries.keys().next().value;
      if (oldest) {
        this.entries.delete(oldest);
      }
    }
    this.entries.set(key, climate);
  }
}

export class OpenMeteoClimateService implements ClimateService {
  constructor(
    private readonly provider: RawClimateProvider,
    private readonly cache: ClimateCache = new InMemoryClimateCache(),
  ) {}

  async getClimate(destination: string, dates: ClimateDateRange, region?: string): Promise<NormalizedClimate> {
    const validDates = dateRangeSchema.parse(dates);
    const key = createCacheKey(destination, validDates, region);
    const cached = this.cache.get(key);
    if (cached) {
      return cached;
    }

    try {
      const raw = await this.provider.getClimate(destination, validDates, region);
      const normalized = normalizeClimateData(raw);
      this.cache.set(key, normalized);
      return normalized;
    } catch {
      const unavailable = createUnavailableClimate(destination, validDates);
      this.cache.set(key, unavailable);
      return unavailable;
    }
  }
}

export function getClimateService(provider: RawClimateProvider): ClimateService {
  return new OpenMeteoClimateService(provider);
}
