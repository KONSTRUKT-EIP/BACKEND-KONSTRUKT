import { AlertSeverity, TaskType } from '@prisma/client';
import { DailyWeatherDto } from './dto';

export interface WeatherRisk {
  severity: AlertSeverity;
  reasons: string[];
}

export interface WeatherSensitiveTask {
  type: TaskType;
  name: string;
  description: string;
}

type WeatherHazard = 'storm' | 'wind' | 'precipitation' | 'cold' | 'heat';

interface WeatherSignal extends WeatherRisk {
  hazard: WeatherHazard;
}

const OUTDOOR_WORK_HAZARDS: WeatherHazard[] = [
  'storm',
  'wind',
  'precipitation',
  'cold',
  'heat',
];

const STORM_CODES = [95, 96, 99];
const FREEZING_CODES = [56, 57, 66, 67];
const HEAVY_SNOW_CODES = [75, 86];
const STRONG_WIND_KMH = 50;
const VIOLENT_WIND_KMH = 70;
const HEAVY_RAIN_MM = 20;
const FROST_CELSIUS = -5;
const HEAT_CELSIUS = 35;

function collectWeatherSignals(day: DailyWeatherDto): WeatherSignal[] {
  const signals: WeatherSignal[] = [];

  if (STORM_CODES.includes(day.weatherCode)) {
    signals.push({
      hazard: 'storm',
      severity: AlertSeverity.CRITICAL,
      reasons: [day.weatherDescription.toLowerCase()],
    });
  }
  if (day.windSpeedMax >= VIOLENT_WIND_KMH) {
    signals.push({
      hazard: 'wind',
      severity: AlertSeverity.CRITICAL,
      reasons: [`vent violent (${Math.round(day.windSpeedMax)} km/h)`],
    });
  }

  const code = day.weatherCode;
  const wind = day.windSpeedMax;

  if (FREEZING_CODES.includes(code) || HEAVY_SNOW_CODES.includes(code)) {
    signals.push({
      hazard: 'cold',
      severity: AlertSeverity.HIGH,
      reasons: [day.weatherDescription.toLowerCase()],
    });
  }
  if (wind >= STRONG_WIND_KMH && wind < VIOLENT_WIND_KMH) {
    signals.push({
      hazard: 'wind',
      severity: AlertSeverity.HIGH,
      reasons: [`vent fort (${Math.round(wind)} km/h)`],
    });
  }
  if (day.precipitation >= HEAVY_RAIN_MM) {
    signals.push({
      hazard: 'precipitation',
      severity: AlertSeverity.HIGH,
      reasons: [`fortes pluies (${Math.round(day.precipitation)} mm)`],
    });
  }
  if (day.temperatureMin <= FROST_CELSIUS) {
    signals.push({
      hazard: 'cold',
      severity: AlertSeverity.HIGH,
      reasons: [`gel (${Math.round(day.temperatureMin)} °C)`],
    });
  }
  if (day.temperatureMax >= HEAT_CELSIUS) {
    signals.push({
      hazard: 'heat',
      severity: AlertSeverity.HIGH,
      reasons: [`canicule (${Math.round(day.temperatureMax)} °C)`],
    });
  }

  return signals;
}

export function detectWeatherRisk(day: DailyWeatherDto): WeatherRisk | null {
  return buildWeatherRisk(collectWeatherSignals(day));
}

function buildWeatherRisk(signals: WeatherSignal[]): WeatherRisk | null {
  const reasons = signals.flatMap(
    ({ reasons: signalReasons }) => signalReasons,
  );

  if (reasons.length === 0) {
    return null;
  }

  return {
    severity: signals.some(
      ({ severity }) => severity === AlertSeverity.CRITICAL,
    )
      ? AlertSeverity.CRITICAL
      : AlertSeverity.HIGH,
    reasons,
  };
}

function normalizeActivityText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function getTaskWeatherHazards(
  task: WeatherSensitiveTask,
): WeatherHazard[] | null {
  // Only intrinsically outdoor VRD or explicit outdoor activity labels get these weather risks.
  // VRD means roadworks/utilities; other broad task types do not prove outdoor exposure.
  if (task.type === TaskType.VRD) {
    return OUTDOOR_WORK_HAZARDS;
  }

  const activityText = normalizeActivityText(
    `${task.name} ${task.description}`,
  );
  return /\b(terrassement|toiture|couverture|facade|ravalement|travaux exterieurs?|etancheite exterieure)\b/.test(
    activityText,
  )
    ? OUTDOOR_WORK_HAZARDS
    : null;
}

export function isWeatherSensitiveTask(task: WeatherSensitiveTask): boolean {
  return getTaskWeatherHazards(task) !== null;
}

export function detectRelevantWeatherRisk(
  day: DailyWeatherDto,
  task: WeatherSensitiveTask,
): WeatherRisk | null {
  const relevantHazards = getTaskWeatherHazards(task);
  if (!relevantHazards) {
    return null;
  }

  const relevantHazardSet = new Set(relevantHazards);
  return buildWeatherRisk(
    collectWeatherSignals(day).filter(({ hazard }) =>
      relevantHazardSet.has(hazard),
    ),
  );
}

export function isUsableForecastDay(day: DailyWeatherDto): boolean {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.date);
  if (!dateMatch) {
    return false;
  }

  const [, year, month, dayOfMonth] = dateMatch;
  const date = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(dayOfMonth)),
  );
  return (
    date.toISOString().slice(0, 10) === day.date &&
    [
      day.temperatureMax,
      day.temperatureMin,
      day.precipitation,
      day.precipitationProbability,
      day.windSpeedMax,
      day.weatherCode,
    ].every(Number.isFinite)
  );
}

export function selectWeatherAlternativeDate(
  sourceDate: string,
  dailyForecast: DailyWeatherDto[],
  task: WeatherSensitiveTask,
): DailyWeatherDto | null {
  return (
    dailyForecast
      .filter(
        (day) =>
          day.date > sourceDate &&
          isUsableForecastDay(day) &&
          detectRelevantWeatherRisk(day, task) === null,
      )
      .sort((left, right) => left.date.localeCompare(right.date))[0] ?? null
  );
}

export function buildWeatherAlertMessage(
  date: string,
  risk: WeatherRisk,
): string {
  const [year, month, dayOfMonth] = date.split('-');
  const frenchDate = `${dayOfMonth}/${month}/${year}`;

  return `Alerte météo le ${frenchDate} : ${risk.reasons.join(', ')}`;
}

function localMidnightAsUtc(date: string, timeZone: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) {
    throw new RangeError(`Date météo invalide : ${date}`);
  }

  const [, year, month, day] = match;
  const targetTime = Date.UTC(Number(year), Number(month) - 1, Number(day));
  if (new Date(targetTime).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Date météo invalide : ${date}`);
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  let timestamp = targetTime;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = formatter.formatToParts(new Date(timestamp));
    const values = Object.fromEntries(
      parts.map(({ type, value }) => [type, value]),
    );
    const representedTime = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    );
    const correction = targetTime - representedTime;
    timestamp += correction;
    if (correction === 0) {
      break;
    }
  }

  return new Date(timestamp);
}

export function getDayRange(
  date: string,
  timeZone: string,
): { gte: Date; lt: Date } {
  const start = localMidnightAsUtc(date, timeZone);
  const nextDate = new Date(`${date}T00:00:00.000Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const end = localMidnightAsUtc(nextDate.toISOString().slice(0, 10), timeZone);

  return { gte: start, lt: end };
}
