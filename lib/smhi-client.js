'use strict';

const { TtlCache } = require('./cache');
const { FORECAST_PARAMETERS } = require('./constants');

const METFCST_BASE =
  'https://opendata-download-metfcst.smhi.se/api/category/snow1g/version/1';
const METOBS_BASE = 'https://opendata-download-metobs.smhi.se/api/version/latest';
const WARNINGS_URL =
  'https://opendata-download-warnings.smhi.se/ibww/api/version/1/warning.json';
const COORDINATE_DECIMALS = 5;

class SmhiClient {
  constructor(config, fetchImpl = globalThis.fetch) {
    if (typeof fetchImpl !== 'function') {
      throw new Error('SMHI provider requires a fetch implementation');
    }
    this.config = config;
    this.fetch = fetchImpl;
    this.cache = new TtlCache();
  }

  async getPointForecast(position, count) {
    const longitude = formatCoordinate(position.longitude);
    const latitude = formatCoordinate(position.latitude);
    const url = new URL(
      `${METFCST_BASE}/geotype/point/lon/${encodeURIComponent(
        longitude
      )}/lat/${encodeURIComponent(latitude)}/data.json`
    );
    url.search = `?parameters=${FORECAST_PARAMETERS.join(
      ','
    )}&timeseries=${encodeURIComponent(String(count))}`;
    const key = `forecast:${latitude}:${longitude}:${count}`;
    return this.fetchJson(url, key, this.config.forecastCacheTtlSeconds);
  }

  async getObservationPayloads(parameters) {
    const result = {};
    await Promise.all(
      parameters.map(async (parameter) => {
        result[parameter] = await this.getObservationPayload(parameter);
      })
    );
    return result;
  }

  async getObservationPayload(parameter) {
    const url = new URL(
      `${METOBS_BASE}/parameter/${parameter}/station-set/all/period/latest-hour/data.json`
    );
    return this.fetchJson(
      url,
      `observation:${parameter}`,
      this.config.observationCacheTtlSeconds
    );
  }

  async getWarnings() {
    return this.fetchJson(
      new URL(WARNINGS_URL),
      'warnings',
      this.config.warningCacheTtlSeconds
    );
  }

  async fetchJson(url, cacheKey, ttlSeconds) {
    const cached = this.cache.get(cacheKey);
    if (typeof cached !== 'undefined') {
      return cached;
    }

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      this.config.requestTimeoutMs
    );

    let response;
    try {
      response = await this.fetch(url, {
        headers: {
          accept: 'application/json',
          'user-agent': 'signalk-smhi-weather-provider'
        },
        signal: controller.signal
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      const error = new Error(`SMHI request failed ${response.status}: ${text}`);
      error.statusCode = response.status;
      throw error;
    }

    const value = await response.json();
    this.cache.set(cacheKey, value, ttlSeconds);
    return value;
  }
}

function formatCoordinate(value) {
  const coordinate = Number(value);
  if (!Number.isFinite(coordinate)) {
    throw new TypeError(`Invalid coordinate: ${value}`);
  }
  return coordinate.toFixed(COORDINATE_DECIMALS);
}

module.exports = {
  SmhiClient,
  METFCST_BASE,
  METOBS_BASE,
  WARNINGS_URL,
  formatCoordinate
};
