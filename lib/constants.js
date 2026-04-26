'use strict';

const DEFAULT_CONFIG = {
  forecastCacheTtlSeconds: 600,
  observationCacheTtlSeconds: 300,
  warningCacheTtlSeconds: 300,
  requestTimeoutMs: 10000,
  defaultForecastCount: 48,
  maxForecastCount: 240,
  observationMaxDistanceKm: 100,
  openEndedWarningHours: 168
};

const FORECAST_PARAMETERS = [
  'air_temperature',
  'wind_from_direction',
  'wind_speed',
  'wind_speed_of_gust',
  'relative_humidity',
  'air_pressure_at_mean_sea_level',
  'visibility_in_air',
  'cloud_area_fraction',
  'precipitation_amount_mean',
  'precipitation_amount_min',
  'precipitation_amount_max',
  'predominant_precipitation_type_at_surface',
  'symbol_code'
];

const OBSERVATION_PARAMETERS = {
  temperature: '1',
  dewPointTemperature: '39',
  windDirection: '3',
  windSpeed: '4',
  windGust: '21',
  relativeHumidity: '6',
  pressure: '9',
  horizontalVisibility: '12',
  precipitationVolume: '7',
  cloudCover: '16'
};

const WEATHER_SYMBOLS = {
  1: 'Clear sky',
  2: 'Nearly clear sky',
  3: 'Variable cloudiness',
  4: 'Half clear sky',
  5: 'Cloudy sky',
  6: 'Overcast',
  7: 'Fog',
  8: 'Light rain showers',
  9: 'Moderate rain showers',
  10: 'Heavy rain showers',
  11: 'Thunderstorm',
  12: 'Light sleet showers',
  13: 'Moderate sleet showers',
  14: 'Heavy sleet showers',
  15: 'Light snow showers',
  16: 'Moderate snow showers',
  17: 'Heavy snow showers',
  18: 'Light rain',
  19: 'Moderate rain',
  20: 'Heavy rain',
  21: 'Thunder',
  22: 'Light sleet',
  23: 'Moderate sleet',
  24: 'Heavy sleet',
  25: 'Light snowfall',
  26: 'Moderate snowfall',
  27: 'Heavy snowfall'
};

module.exports = {
  DEFAULT_CONFIG,
  FORECAST_PARAMETERS,
  OBSERVATION_PARAMETERS,
  WEATHER_SYMBOLS
};
