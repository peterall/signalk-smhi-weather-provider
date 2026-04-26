'use strict';

const booleanPointInPolygonModule = require('@turf/boolean-point-in-polygon');
const { OBSERVATION_PARAMETERS, WEATHER_SYMBOLS } = require('./constants');

const booleanPointInPolygon =
  booleanPointInPolygonModule.default ||
  booleanPointInPolygonModule.booleanPointInPolygon ||
  booleanPointInPolygonModule;

function normalizeConfig(input = {}) {
  const config = { ...input };
  for (const [key, value] of Object.entries(config)) {
    if (typeof value === 'string' && value.trim() !== '') {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) {
        config[key] = numeric;
      }
    }
  }
  return config;
}

function toNumber(value) {
  if (value === null || typeof value === 'undefined' || value === '') {
    return undefined;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n === 9999) {
    return undefined;
  }
  return n;
}

function celsiusToKelvin(value) {
  const n = toNumber(value);
  return typeof n === 'number' ? n + 273.15 : undefined;
}

function hPaToPa(value) {
  const n = toNumber(value);
  return typeof n === 'number' ? n * 100 : undefined;
}

function degreesToRadians(value) {
  const n = toNumber(value);
  return typeof n === 'number' ? (n * Math.PI) / 180 : undefined;
}

function percentToRatio(value) {
  const n = toNumber(value);
  return typeof n === 'number' ? clamp(n / 100, 0, 1) : undefined;
}

function octasToRatio(value) {
  const n = toNumber(value);
  return typeof n === 'number' ? clamp(n / 8, 0, 1) : undefined;
}

function kmToMeters(value) {
  const n = toNumber(value);
  return typeof n === 'number' ? n * 1000 : undefined;
}

function mmToMeters(value) {
  const n = toNumber(value);
  return typeof n === 'number' ? n / 1000 : undefined;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function omitUndefined(obj) {
  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === 'undefined') {
      delete obj[key];
    }
  }
  return obj;
}

function mapPrecipitationType(value) {
  const n = toNumber(value);
  if (typeof n !== 'number') {
    return undefined;
  }
  switch (n) {
    case 1:
    case 11:
      return 'rain';
    case 2:
      return 'thunderstorm';
    case 3:
    case 12:
      return 'freezing rain';
    case 4:
    case 7:
    case 8:
    case 9:
    case 10:
      return 'mixed/ice';
    case 5:
    case 6:
      return 'snow';
    default:
      return 'not available';
  }
}

function forecastTimeSeriesToWeatherData(entry, type = 'point') {
  if (!entry || typeof entry !== 'object') {
    return undefined;
  }
  const data = entry.data || {};
  const date = entry.time || entry.validTime;
  if (!date) {
    return undefined;
  }

  const outside = omitUndefined({
    temperature: celsiusToKelvin(data.air_temperature),
    pressure: hPaToPa(data.air_pressure_at_mean_sea_level),
    relativeHumidity: percentToRatio(data.relative_humidity),
    cloudCover: octasToRatio(data.cloud_area_fraction),
    horizontalVisibility: kmToMeters(data.visibility_in_air),
    precipitationVolume: mmToMeters(data.precipitation_amount_mean),
    precipitationType: mapPrecipitationType(
      data.predominant_precipitation_type_at_surface
    )
  });

  const wind = omitUndefined({
    speedTrue: toNumber(data.wind_speed),
    directionTrue: degreesToRadians(data.wind_from_direction),
    gust: toNumber(data.wind_speed_of_gust)
  });

  const result = {
    date,
    type,
    description: WEATHER_SYMBOLS[toNumber(data.symbol_code)] || undefined
  };
  if (Object.keys(outside).length > 0) {
    result.outside = outside;
  }
  if (Object.keys(wind).length > 0) {
    result.wind = wind;
  }
  return result;
}

function filterByStartDate(items, startDate) {
  if (!startDate) {
    return items;
  }
  const start = new Date(startDate).getTime();
  if (!Number.isFinite(start)) {
    return items;
  }
  return items.filter((item) => new Date(item.date).getTime() >= start);
}

function groupDailyForecasts(pointForecasts, maxCount) {
  const groups = new Map();
  for (const point of pointForecasts) {
    const key = point.date.slice(0, 10);
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(point);
  }

  const daily = [];
  for (const [key, points] of groups.entries()) {
    const temperatures = points
      .map((p) => p.outside && p.outside.temperature)
      .filter((v) => typeof v === 'number');
    const precip = sum(
      points.map((p) => p.outside && p.outside.precipitationVolume)
    );
    const cloudCover = average(
      points.map((p) => p.outside && p.outside.cloudCover)
    );
    const pressure = average(points.map((p) => p.outside && p.outside.pressure));
    const humidity = average(
      points.map((p) => p.outside && p.outside.relativeHumidity)
    );
    const visibility = average(
      points.map((p) => p.outside && p.outside.horizontalVisibility)
    );
    const windSpeed = max(points.map((p) => p.wind && p.wind.speedTrue));
    const windGust = max(points.map((p) => p.wind && p.wind.gust));
    const representative =
      points.find((p) => p.date.includes('T12:')) || points[Math.floor(points.length / 2)];

    const outside = omitUndefined({
      minTemperature:
        temperatures.length > 0 ? Math.min(...temperatures) : undefined,
      maxTemperature:
        temperatures.length > 0 ? Math.max(...temperatures) : undefined,
      temperature: average(temperatures),
      precipitationVolume: precip,
      cloudCover,
      pressure,
      relativeHumidity: humidity,
      horizontalVisibility: visibility,
      precipitationType:
        representative && representative.outside
          ? representative.outside.precipitationType
          : undefined
    });

    const wind = omitUndefined({
      speedTrue: windSpeed,
      gust: windGust,
      directionTrue: representative && representative.wind
        ? representative.wind.directionTrue
        : undefined
    });

    const item = {
      date: `${key}T12:00:00.000Z`,
      type: 'daily',
      description: representative && representative.description
    };
    if (Object.keys(outside).length > 0) {
      item.outside = outside;
    }
    if (Object.keys(wind).length > 0) {
      item.wind = wind;
    }
    daily.push(item);
  }

  daily.sort((a, b) => new Date(a.date) - new Date(b.date));
  return typeof maxCount === 'number' ? daily.slice(0, maxCount) : daily;
}

function average(values) {
  const numbers = values.filter((v) => typeof v === 'number');
  return numbers.length > 0
    ? numbers.reduce((acc, v) => acc + v, 0) / numbers.length
    : undefined;
}

function sum(values) {
  const numbers = values.filter((v) => typeof v === 'number');
  return numbers.length > 0
    ? numbers.reduce((acc, v) => acc + v, 0)
    : undefined;
}

function max(values) {
  const numbers = values.filter((v) => typeof v === 'number');
  return numbers.length > 0 ? Math.max(...numbers) : undefined;
}

function mapObservationPayloads(payloads, position, config) {
  const maxDistanceKm = Number(config.observationMaxDistanceKm);
  const selected = {};

  for (const [name, parameter] of Object.entries(OBSERVATION_PARAMETERS)) {
    const payload = payloads[parameter];
    const value = selectNearestStationValue(payload, position, maxDistanceKm);
    if (value) {
      selected[name] = value;
    }
  }

  if (Object.keys(selected).length === 0) {
    return [];
  }

  const outside = omitUndefined({
    temperature: selected.temperature
      ? celsiusToKelvin(selected.temperature.value)
      : undefined,
    dewPointTemperature: selected.dewPointTemperature
      ? celsiusToKelvin(selected.dewPointTemperature.value)
      : undefined,
    pressure: selected.pressure ? hPaToPa(selected.pressure.value) : undefined,
    relativeHumidity: selected.relativeHumidity
      ? percentToRatio(selected.relativeHumidity.value)
      : undefined,
    horizontalVisibility: selected.horizontalVisibility
      ? toNumber(selected.horizontalVisibility.value)
      : undefined,
    precipitationVolume: selected.precipitationVolume
      ? mmToMeters(selected.precipitationVolume.value)
      : undefined,
    cloudCover: selected.cloudCover
      ? percentToRatio(selected.cloudCover.value)
      : undefined
  });

  const wind = omitUndefined({
    directionTrue: selected.windDirection
      ? degreesToRadians(selected.windDirection.value)
      : undefined,
    speedTrue: selected.windSpeed ? toNumber(selected.windSpeed.value) : undefined,
    gust: selected.windGust ? toNumber(selected.windGust.value) : undefined
  });

  const dates = Object.values(selected)
    .map((item) => item.date)
    .filter((date) => typeof date === 'number');
  const date = dates.length > 0 ? new Date(Math.max(...dates)).toISOString() : new Date().toISOString();

  const observation = {
    date,
    type: 'observation',
    description: 'SMHI latest observations'
  };
  if (Object.keys(outside).length > 0) {
    observation.outside = outside;
  }
  if (Object.keys(wind).length > 0) {
    observation.wind = wind;
  }
  return [observation];
}

function selectNearestStationValue(payload, position, maxDistanceKm) {
  if (!payload || !Array.isArray(payload.station)) {
    return undefined;
  }
  let best;
  for (const station of payload.station) {
    const reading = Array.isArray(station.value) ? station.value[0] : undefined;
    const value = reading ? toNumber(reading.value) : undefined;
    if (typeof value !== 'number') {
      continue;
    }
    const distanceKm = haversineKm(
      position.latitude,
      position.longitude,
      station.latitude,
      station.longitude
    );
    if (Number.isFinite(maxDistanceKm) && distanceKm > maxDistanceKm) {
      continue;
    }
    if (!best || distanceKm < best.distanceKm) {
      best = {
        value,
        date: reading.date,
        quality: reading.quality,
        station: {
          id: station.key,
          name: station.name,
          latitude: station.latitude,
          longitude: station.longitude
        },
        distanceKm
      };
    }
  }
  return best;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const r = 6371;
  const dLat = degreesToRadiansRaw(lat2 - lat1);
  const dLon = degreesToRadiansRaw(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(degreesToRadiansRaw(lat1)) *
      Math.cos(degreesToRadiansRaw(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function degreesToRadiansRaw(value) {
  return (value * Math.PI) / 180;
}

function mapWarnings(warnings, position, config, now = new Date()) {
  if (!Array.isArray(warnings)) {
    return [];
  }
  const result = [];
  for (const warning of warnings) {
    const warningAreas = Array.isArray(warning.warningAreas)
      ? warning.warningAreas
      : [];
    for (const warningArea of warningAreas) {
      if (!warningAreaContainsPosition(warningArea, position)) {
        continue;
      }
      const startTime =
        warningArea.approximateStart || warningArea.published || warningArea.created;
      if (!startTime) {
        continue;
      }
      const endTime =
        warningArea.approximateEnd ||
        new Date(
          now.getTime() + Number(config.openEndedWarningHours) * 60 * 60 * 1000
        ).toISOString();

      result.push({
        startTime,
        endTime,
        source: 'SMHI',
        type:
          (warningArea.warningLevel && warningArea.warningLevel.code) ||
          pickText(warningArea.warningLevel) ||
          'Warning',
        details: buildWarningDetails(warning, warningArea)
      });
    }
  }

  result.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
  return result;
}

function warningAreaContainsPosition(warningArea, position) {
  const area = warningArea && warningArea.area;
  if (!area) {
    return false;
  }
  try {
    return booleanPointInPolygon([position.longitude, position.latitude], area);
  } catch (_error) {
    return false;
  }
}

function buildWarningDetails(warning, warningArea) {
  const parts = [
    pickText(warningArea.eventDescription),
    pickText(warningArea.areaName),
    pickText(warning.event)
  ].filter(Boolean);

  const descriptions = [
    ...(Array.isArray(warning.descriptions) ? warning.descriptions : []),
    ...(Array.isArray(warningArea.descriptions)
      ? warningArea.descriptions
      : [])
  ];

  for (const description of descriptions) {
    const title = pickText(description.title);
    const text = pickText(description.text);
    if (title && text) {
      parts.push(`${title}: ${text}`);
    } else if (text) {
      parts.push(text);
    }
  }

  return parts.join(' - ');
}

function pickText(value) {
  if (!value || typeof value !== 'object') {
    return typeof value === 'string' ? value : '';
  }
  return value.en || value.sv || value.code || '';
}

module.exports = {
  normalizeConfig,
  toNumber,
  celsiusToKelvin,
  hPaToPa,
  degreesToRadians,
  percentToRatio,
  octasToRatio,
  kmToMeters,
  mmToMeters,
  mapPrecipitationType,
  forecastTimeSeriesToWeatherData,
  filterByStartDate,
  groupDailyForecasts,
  mapObservationPayloads,
  selectNearestStationValue,
  haversineKm,
  mapWarnings,
  warningAreaContainsPosition,
  buildWarningDetails,
  pickText
};
