# Signal K SMHI Weather Provider

Signal K weather provider plugin for the Swedish Meteorological and
Hydrological Institute (SMHI) open data services.

The plugin registers a Signal K `WeatherProvider` named `SMHI` and supports:

- Point forecasts from SMHI `snow1g`.
- Daily summaries derived from point forecast time series.
- Latest composite observations from nearby SMHI `metobs` stations.
- Impact-based warnings from SMHI `ibww`, filtered by warning area polygons.

## Installation

Install the plugin in your Signal K server configuration directory:

```sh
npm install signalk-smhi-weather-provider
```

Then enable **SMHI Weather Provider** in the Signal K plugin configuration UI.

For local development, link it from a sibling checkout:

```sh
cd ~/.signalk
npm install ../signalk-smhi-weather-provider
```

## Configuration

| Option | Default | Description |
| --- | ---: | --- |
| `forecastCacheTtlSeconds` | `600` | Forecast response cache time. |
| `observationCacheTtlSeconds` | `300` | Observation response cache time. |
| `warningCacheTtlSeconds` | `300` | Warning response cache time. |
| `requestTimeoutMs` | `10000` | SMHI request timeout. |
| `defaultForecastCount` | `48` | Default number of point forecast entries. |
| `maxForecastCount` | `240` | Maximum number of forecast entries to request. |
| `observationMaxDistanceKm` | `100` | Maximum distance for observation stations. |
| `openEndedWarningHours` | `168` | Fallback duration for warnings without an end time. |

## Weather API

After the provider is enabled, Signal K's Weather API can use it through the
standard endpoints:

```text
/signalk/v2/api/weather/_providers
/signalk/v2/api/weather/forecasts/point?lat=59.41616&lon=18.37822&count=8
/signalk/v2/api/weather/forecasts/daily?lat=59.41616&lon=18.37822&count=3
/signalk/v2/api/weather/observations?lat=59.41616&lon=18.37822
/signalk/v2/api/weather/warnings?lat=59.41616&lon=18.37822
```

## Units

SMHI values are normalized to Signal K units:

- Temperature: Kelvin.
- Pressure: Pascal.
- Visibility and distances: meters.
- Precipitation: meters.
- Humidity and cloud cover: ratio.
- Angles: radians.
- Wind speed and gust: meters per second.

## Coverage Notes

SMHI `snow1g` forecasts cover Sweden and nearby areas. For positions outside
forecast coverage, the provider returns an empty forecast list instead of
failing the Weather API request.

Observations are assembled from the nearest available SMHI stations for each
parameter, so individual values may come from different stations.

## Development

Run the test suite with:

```sh
npm test
```

## License

MIT
