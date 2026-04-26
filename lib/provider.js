'use strict';

const { DEFAULT_CONFIG, OBSERVATION_PARAMETERS } = require('./constants');
const { SmhiClient } = require('./smhi-client');
const {
  normalizeConfig,
  forecastTimeSeriesToWeatherData,
  filterByStartDate,
  groupDailyForecasts,
  mapObservationPayloads,
  mapWarnings
} = require('./normalize');

function createSmhiProvider(options = {}) {
  const config = normalizeConfig({ ...DEFAULT_CONFIG, ...options });
  const client = options.client || new SmhiClient(config);

  return {
    name: 'SMHI',
    methods: {
      async getForecasts(position, type, requestOptions = {}) {
        const counts = forecastCounts(requestOptions, config, type);
        const payload = await getPointForecastOrEmpty(
          client,
          position,
          counts.fetchCount
        );
        const points = (payload.timeSeries || [])
          .map((entry) => forecastTimeSeriesToWeatherData(entry, 'point'))
          .filter(Boolean);
        const filtered = filterByStartDate(points, requestOptions.startDate);
        if (type === 'daily') {
          return groupDailyForecasts(filtered, counts.returnCount);
        }
        return filtered.slice(0, counts.returnCount);
      },

      async getObservations(position) {
        const payloads = await client.getObservationPayloads(
          Object.values(OBSERVATION_PARAMETERS)
        );
        return mapObservationPayloads(payloads, position, config);
      },

      async getWarnings(position) {
        const warnings = await client.getWarnings();
        return mapWarnings(warnings, position, config);
      }
    }
  };
}

async function getPointForecastOrEmpty(client, position, count) {
  try {
    return await client.getPointForecast(position, count);
  } catch (error) {
    if (error && error.statusCode === 404) {
      return { timeSeries: [] };
    }
    throw error;
  }
}

function forecastCount(requestOptions, config, type) {
  return forecastCounts(requestOptions, config, type).returnCount;
}

function forecastCounts(requestOptions, config, type) {
  const requested = Number(requestOptions && requestOptions.maxCount);
  const fallback =
    type === 'daily'
      ? Math.ceil(Number(config.defaultForecastCount) / 24)
      : Number(config.defaultForecastCount);
  const raw = Number.isFinite(requested) && requested > 0 ? requested : fallback;
  const returnCount = Math.min(
    Number(config.maxForecastCount),
    Math.max(1, Math.floor(raw))
  );
  return {
    returnCount,
    fetchCount:
      type === 'daily'
        ? Math.min(Number(config.maxForecastCount), returnCount * 24)
        : returnCount
  };
}

module.exports = {
  createSmhiProvider,
  forecastCount,
  forecastCounts,
  getPointForecastOrEmpty
};
