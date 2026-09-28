import { dateRangeSchema, rawClimateDataSchema } from './schema';
import type { ClimateDateRange, RawClimateData, RawClimateDaily, RawClimateProvider } from './types';

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
type Clock = () => Date;

type GeocodingPayload = {
  results?: Array<{
    name?: unknown;
    latitude?: unknown;
    longitude?: unknown;
    country?: unknown;
    admin1?: unknown;
  }>;
};

type OpenMeteoDailyPayload = {
  daily?: {
    time?: unknown;
    temperature_2m_min?: unknown;
    temperature_2m_max?: unknown;
    temperature_2m_mean?: unknown;
    precipitation_sum?: unknown;
  };
};

const FORECAST_HORIZON_DAYS = 15;

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function determineClimateMode(dates: ClimateDateRange, now = new Date()): 'forecast' | 'historical' | 'climatology' {
  const today = formatDate(now);
  const horizon = formatDate(addDays(now, FORECAST_HORIZON_DAYS));

  if (dates.end_date < today) {
    return 'historical';
  }
  if (dates.start_date >= today && dates.end_date <= horizon) {
    return 'forecast';
  }
  return 'climatology';
}

function arrayValue(values: unknown, index: number): number | null | undefined {
  if (!Array.isArray(values)) {
    return undefined;
  }
  const value = values[index];
  return value === null ? null : typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export class OpenMeteoRawClimateProvider implements RawClimateProvider {
  constructor(
    private readonly fetchImpl: FetchLike = fetch,
    private readonly clock: Clock = () => new Date(),
  ) {}

  async getClimate(destination: string, dates: ClimateDateRange, region?: string): Promise<RawClimateData> {
    const validDates = dateRangeSchema.parse(dates);
    const locationQuery = encodeURIComponent([destination, region].filter(Boolean).join(', '));
    const geocodeResponse = await this.fetchImpl(
      `https://geocoding-api.open-meteo.com/v1/search?name=${locationQuery}&count=1&language=en&format=json`,
      { headers: { Accept: 'application/json' } },
    );

    if (!geocodeResponse.ok) {
      throw new Error(`Open-Meteo geocoding returned HTTP ${geocodeResponse.status}.`);
    }

    const geocode = (await geocodeResponse.json()) as GeocodingPayload;
    const location = geocode.results?.[0];
    if (
      !location
      || typeof location.latitude !== 'number'
      || typeof location.longitude !== 'number'
    ) {
      throw new Error('Open-Meteo could not locate the destination.');
    }

    const mode = determineClimateMode(validDates, this.clock());
    const endpoint = mode === 'historical'
      ? 'https://archive-api.open-meteo.com/v1/archive'
      : mode === 'climatology'
        ? 'https://climate-api.open-meteo.com/v1/climate'
        : 'https://api.open-meteo.com/v1/forecast';
    const variables = mode === 'climatology'
      ? 'temperature_2m_mean,precipitation_sum'
      : 'temperature_2m_min,temperature_2m_max,precipitation_sum';
    const model = mode === 'climatology' ? '&models=EC_Earth3P_HR' : '';
    const url = `${endpoint}?latitude=${location.latitude}&longitude=${location.longitude}&start_date=${validDates.start_date}&end_date=${validDates.end_date}&daily=${variables}&timezone=UTC${model}`;
    const climateResponse = await this.fetchImpl(url, { headers: { Accept: 'application/json' } });

    if (!climateResponse.ok) {
      throw new Error(`Open-Meteo ${mode} data returned HTTP ${climateResponse.status}.`);
    }

    const payload = (await climateResponse.json()) as OpenMeteoDailyPayload;
    const times = payload.daily?.time;
    if (!Array.isArray(times)) {
      throw new Error(`Open-Meteo ${mode} response was malformed.`);
    }

    const daily: RawClimateDaily[] = times
      .filter((date): date is string => typeof date === 'string')
      .map((date, index) => ({
        date,
        temperature_min_c: arrayValue(payload.daily?.temperature_2m_min, index),
        temperature_max_c: arrayValue(payload.daily?.temperature_2m_max, index),
        temperature_mean_c: arrayValue(payload.daily?.temperature_2m_mean, index),
        precipitation_mm: arrayValue(payload.daily?.precipitation_sum, index),
      }));

    return rawClimateDataSchema.parse({
      destination,
      date_range: validDates,
      mode,
      source: 'open-meteo',
      latitude: location.latitude,
      longitude: location.longitude,
      daily,
      retrieved_at: new Date().toISOString(),
    });
  }
}

export function getRawClimateProvider(): RawClimateProvider {
  return new OpenMeteoRawClimateProvider();
}
