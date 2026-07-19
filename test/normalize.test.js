'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  forecastTimeSeriesToWeatherData,
  groupDailyForecasts,
  mapObservationPayloads,
  mapWarnings
} = require('../lib/normalize');
const {
  createSmhiProvider,
  forecastCounts,
  getPointForecastOrEmpty
} = require('../lib/provider');
const { SmhiClient } = require('../lib/smhi-client');

test('normalizes SMHI snow1g point forecast values', () => {
  const item = forecastTimeSeriesToWeatherData({
    time: '2026-04-26T19:00:00Z',
    data: {
      air_temperature: 8,
      wind_from_direction: 323,
      wind_speed: 4.3,
      wind_speed_of_gust: 10.9,
      relative_humidity: 40,
      air_pressure_at_mean_sea_level: 1017.5,
      visibility_in_air: 46.2,
      cloud_area_fraction: 8,
      precipitation_amount_mean: 1.2,
      predominant_precipitation_type_at_surface: 1,
      symbol_code: 4
    }
  });

  assert.equal(item.type, 'point');
  assert.equal(item.date, '2026-04-26T19:00:00Z');
  assert.equal(item.description, 'Half clear sky');
  assert.equal(item.outside.temperature, 281.15);
  assert.equal(item.outside.pressure, 101750);
  assert.equal(item.outside.relativeHumidity, 0.4);
  assert.equal(item.outside.cloudCover, 1);
  assert.equal(item.outside.horizontalVisibility, 46200);
  assert.equal(item.outside.precipitationVolume, 0.0012);
  assert.equal(item.outside.precipitationType, 'rain');
  assert.equal(item.wind.speedTrue, 4.3);
  assert.equal(item.wind.gust, 10.9);
  assert.ok(Math.abs(item.wind.directionTrue - 5.6374) < 0.0001);
});

test('aggregates point forecasts into daily forecasts', () => {
  const points = [
    {
      date: '2026-04-26T10:00:00Z',
      type: 'point',
      description: 'Clear sky',
      outside: { temperature: 280, precipitationVolume: 0.001 },
      wind: { speedTrue: 2, gust: 4, directionTrue: 1 }
    },
    {
      date: '2026-04-26T12:00:00Z',
      type: 'point',
      description: 'Cloudy sky',
      outside: { temperature: 285, precipitationVolume: 0.002 },
      wind: { speedTrue: 4, gust: 6, directionTrue: 2 }
    }
  ];

  const daily = groupDailyForecasts(points);

  assert.equal(daily.length, 1);
  assert.equal(daily[0].type, 'daily');
  assert.equal(daily[0].outside.minTemperature, 280);
  assert.equal(daily[0].outside.maxTemperature, 285);
  assert.equal(daily[0].outside.precipitationVolume, 0.003);
  assert.equal(daily[0].wind.speedTrue, 4);
  assert.equal(daily[0].wind.gust, 6);
  assert.equal(daily[0].description, 'Cloudy sky');
});

test('selects nearest SMHI observation values and normalizes them', () => {
  const payloads = {
    1: observationPayload('1', [
      station('near', 59.4, 18.3, 1000, '7.5'),
      station('far', 60.4, 18.3, 1000, '3')
    ]),
    39: observationPayload('39', [station('near', 59.4, 18.3, 1000, '2.5')]),
    3: observationPayload('3', [station('near', 59.4, 18.3, 1000, '180')]),
    4: observationPayload('4', [station('near', 59.4, 18.3, 1000, '5')]),
    21: observationPayload('21', [station('near', 59.4, 18.3, 1000, '8')]),
    6: observationPayload('6', [station('near', 59.4, 18.3, 1000, '75')]),
    9: observationPayload('9', [station('near', 59.4, 18.3, 1000, '1010')]),
    12: observationPayload('12', [station('near', 59.4, 18.3, 1000, '20000')]),
    7: observationPayload('7', [station('near', 59.4, 18.3, 1000, '0.4')]),
    16: observationPayload('16', [station('near', 59.4, 18.3, 1000, '50')])
  };

  const observations = mapObservationPayloads(
    payloads,
    { latitude: 59.41, longitude: 18.31 },
    { observationMaxDistanceKm: 100 }
  );

  assert.equal(observations.length, 1);
  assert.equal(observations[0].type, 'observation');
  assert.equal(observations[0].outside.temperature, 280.65);
  assert.equal(observations[0].outside.dewPointTemperature, 275.65);
  assert.equal(observations[0].outside.relativeHumidity, 0.75);
  assert.equal(observations[0].outside.pressure, 101000);
  assert.equal(observations[0].outside.horizontalVisibility, 20000);
  assert.equal(observations[0].outside.precipitationVolume, 0.0004);
  assert.equal(observations[0].outside.cloudCover, 0.5);
  assert.equal(observations[0].wind.speedTrue, 5);
  assert.equal(observations[0].wind.gust, 8);
  assert.ok(Math.abs(observations[0].wind.directionTrue - Math.PI) < 0.0001);
});

test('maps SMHI warnings that contain the requested point', () => {
  const warnings = [
    {
      event: { en: 'Wind', sv: 'Vind', code: 'WIND' },
      warningAreas: [
        {
          approximateStart: '2026-04-26T10:00:00Z',
          warningLevel: { en: 'Yellow', sv: 'Gul', code: 'YELLOW' },
          eventDescription: { en: 'Near gale', sv: 'Kuling', code: 'GALE_LOW' },
          areaName: { en: 'Stockholm archipelago', sv: 'Stockholms skargard' },
          descriptions: [
            {
              title: { en: 'What happens', sv: 'Vad hander' },
              text: { en: 'Wind gusts expected', sv: 'Byvindar vantas' }
            }
          ],
          area: {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [18, 59],
                  [19, 59],
                  [19, 60],
                  [18, 60],
                  [18, 59]
                ]
              ]
            },
            properties: {}
          }
        }
      ]
    }
  ];

  const result = mapWarnings(
    warnings,
    { latitude: 59.4, longitude: 18.4 },
    { openEndedWarningHours: 24 },
    new Date('2026-04-26T12:00:00Z')
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].startTime, '2026-04-26T10:00:00Z');
  assert.equal(result[0].endTime, '2026-04-27T12:00:00.000Z');
  assert.equal(result[0].source, 'SMHI');
  assert.equal(result[0].type, 'YELLOW');
  assert.match(result[0].details, /Near gale/);
  assert.match(result[0].details, /Wind gusts expected/);
});

test('exports a valid Signal K weather provider shape', () => {
  const provider = createSmhiProvider({
    client: {
      getPointForecast: async () => ({ timeSeries: [] }),
      getObservationPayloads: async () => ({}),
      getWarnings: async () => []
    }
  });

  assert.equal(provider.name, 'SMHI');
  assert.equal(typeof provider.methods.getForecasts, 'function');
  assert.equal(typeof provider.methods.getObservations, 'function');
  assert.equal(typeof provider.methods.getWarnings, 'function');
});

test('daily forecast count fetches enough point intervals', () => {
  const counts = forecastCounts(
    { maxCount: 3 },
    { defaultForecastCount: 48, maxForecastCount: 240 },
    'daily'
  );

  assert.equal(counts.returnCount, 3);
  assert.equal(counts.fetchCount, 72);
});

test('returns empty forecasts when SMHI has no data for the point', async () => {
  const forecasts = await getPointForecastOrEmpty(
    {
      getPointForecast: async () => {
        const error = new Error('not found');
        error.statusCode = 404;
        throw error;
      }
    },
    { latitude: 60, longitude: 23 },
    48
  );

  assert.deepEqual(forecasts, { timeSeries: [] });
});

test('client limits forecast coordinates to five decimals', async () => {
  let requestedUrl;
  const client = new SmhiClient(
    {
      requestTimeoutMs: 1000,
      forecastCacheTtlSeconds: 60
    },
    async (url) => {
      requestedUrl = String(url);
      return {
        ok: true,
        json: async () => ({ timeSeries: [] })
      };
    }
  );

  await client.getPointForecast(
    {
      latitude: 59.227446799999996,
      longitude: 18.6673811
    },
    48
  );

  assert.match(requestedUrl, /\/lon\/18\.66738\/lat\/59\.22745\/data\.json/);
});

function observationPayload(parameter, stations) {
  return { parameter: { key: parameter }, station: stations };
}

function station(key, latitude, longitude, date, value) {
  return {
    key,
    name: key,
    latitude,
    longitude,
    value: [{ date, value, quality: 'G' }]
  };
}
