'use strict';

const { DEFAULT_CONFIG } = require('./lib/constants');
const { createSmhiProvider } = require('./lib/provider');

module.exports = function (app) {
  const plugin = {};

  plugin.id = 'signalk-smhi-weather-provider';
  plugin.name = 'SMHI Weather Provider';
  plugin.description =
    'Signal K weather provider for SMHI forecasts, observations and warnings.';

  plugin.schema = {
    type: 'object',
    properties: {
      forecastCacheTtlSeconds: {
        type: 'number',
        title: 'Forecast cache TTL seconds',
        default: DEFAULT_CONFIG.forecastCacheTtlSeconds
      },
      observationCacheTtlSeconds: {
        type: 'number',
        title: 'Observation cache TTL seconds',
        default: DEFAULT_CONFIG.observationCacheTtlSeconds
      },
      warningCacheTtlSeconds: {
        type: 'number',
        title: 'Warning cache TTL seconds',
        default: DEFAULT_CONFIG.warningCacheTtlSeconds
      },
      requestTimeoutMs: {
        type: 'number',
        title: 'SMHI request timeout milliseconds',
        default: DEFAULT_CONFIG.requestTimeoutMs
      },
      defaultForecastCount: {
        type: 'number',
        title: 'Default point forecast count',
        default: DEFAULT_CONFIG.defaultForecastCount
      },
      maxForecastCount: {
        type: 'number',
        title: 'Maximum forecast count',
        default: DEFAULT_CONFIG.maxForecastCount
      },
      observationMaxDistanceKm: {
        type: 'number',
        title: 'Maximum observation station distance km',
        default: DEFAULT_CONFIG.observationMaxDistanceKm
      },
      openEndedWarningHours: {
        type: 'number',
        title: 'Open-ended warning duration hours',
        default: DEFAULT_CONFIG.openEndedWarningHours
      }
    }
  };

  plugin.start = function (configuration) {
    const provider = createSmhiProvider(configuration || {});
    app.registerWeatherProvider(provider);
    app.setPluginStatus('SMHI weather provider registered');
    app.debug('SMHI weather provider registered');
  };

  plugin.stop = function () {
    app.setPluginStatus('Stopped');
  };

  return plugin;
};
