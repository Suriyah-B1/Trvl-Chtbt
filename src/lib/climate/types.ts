import type { TravelPlanningState, TravelStateContradiction } from '../travel-state/types';

export type ClimateDateRange = {
  start_date: string;
  end_date: string;
};

export type ClimateDataMode = 'forecast' | 'historical' | 'climatology';
export type ClimateAvailability = 'available' | 'partial' | 'unavailable';

export type RawClimateDaily = {
  date: string;
  temperature_min_c?: number | null;
  temperature_max_c?: number | null;
  temperature_mean_c?: number | null;
  precipitation_mm?: number | null;
};

export type RawClimateData = {
  destination: string;
  date_range: ClimateDateRange;
  mode: ClimateDataMode;
  source: string;
  latitude: number;
  longitude: number;
  daily: RawClimateDaily[];
  retrieved_at: string;
};

export type TemperatureRange = {
  min_c: number;
  max_c: number;
};

export type NormalizedClimate = {
  destination: string;
  date_range: ClimateDateRange;
  data_mode: ClimateDataMode;
  climate_profile: string;
  expected_temperature_range?: TemperatureRange;
  precipitation?: {
    total_mm: number;
    average_daily_mm: number;
  };
  comfort_indicator: 'comfortable' | 'variable' | 'challenging' | 'unknown';
  weather_caveats: string[];
  data_availability: ClimateAvailability;
  source: string;
  retrieved_at: string;
};

export type SuitabilityClassification = 'suitable' | 'mixed' | 'challenging' | 'insufficient_data';

export type SuitabilityFactor = {
  factor: 'date_range' | 'temperature' | 'precipitation' | 'preference' | 'data' | 'contradiction';
  status: 'positive' | 'caution' | 'negative' | 'unknown' | 'blocked';
  explanation: string;
};

export type DateSuitability = {
  destination: string;
  classification: SuitabilityClassification;
  factors: SuitabilityFactor[];
  evaluated: boolean;
  thresholds: SuitabilityThresholds;
};

export type SuitabilityThresholds = {
  comfortable_min_c: number;
  comfortable_max_c: number;
  heavy_rain_mm_per_day: number;
  outdoor_rain_mm_per_day: number;
};

export type ClimateCriteria = Pick<
  TravelPlanningState,
  'start_date' | 'end_date' | 'interests' | 'traveler_type' | 'pace'
>;

export interface ClimateService {
  getClimate(destination: string, dates: ClimateDateRange, region?: string): Promise<NormalizedClimate>;
}

export interface RawClimateProvider {
  getClimate(destination: string, dates: ClimateDateRange, region?: string): Promise<RawClimateData>;
}

export interface ClimateCache {
  get(key: string): NormalizedClimate | undefined;
  set(key: string, climate: NormalizedClimate): void;
}

export type DateSuitabilityContext = {
  climate: NormalizedClimate;
  state: ClimateCriteria;
  contradictions?: TravelStateContradiction[];
};
