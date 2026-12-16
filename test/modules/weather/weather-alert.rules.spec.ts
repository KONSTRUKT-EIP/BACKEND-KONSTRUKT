import { AlertSeverity } from '@prisma/client';
import { DailyWeatherDto } from '../../../src/modules/weather/dto';
import {
  buildWeatherAlertMessage,
  detectWeatherRisk,
  getDayRange,
} from '../../../src/modules/weather/weather-alert.rules';

function buildDay(overrides: Partial<DailyWeatherDto>): DailyWeatherDto {
  return {
    date: '2026-11-03',
    temperatureMax: 15,
    temperatureMin: 5,
    precipitation: 0,
    precipitationProbability: 0,
    windSpeedMax: 10,
    weatherCode: 1,
    weatherDescription: 'Principalement dégagé',
    sunrise: '2026-11-03T07:30',
    sunset: '2026-11-03T17:20',
    ...overrides,
  };
}

describe('weather-alert.rules', () => {
  describe('detectWeatherRisk', () => {
    it('ne signale rien par beau temps', () => {
      expect(detectWeatherRisk(buildDay({}))).toBeNull();
    });

    it('signale un orage en CRITICAL', () => {
      const risk = detectWeatherRisk(
        buildDay({ weatherCode: 95, weatherDescription: 'Orage' }),
      );

      expect(risk).toEqual({
        severity: AlertSeverity.CRITICAL,
        reasons: ['orage'],
      });
    });

    it('distingue vent fort (HIGH) et vent violent (CRITICAL)', () => {
      expect(detectWeatherRisk(buildDay({ windSpeedMax: 55 }))).toEqual({
        severity: AlertSeverity.HIGH,
        reasons: ['vent fort (55 km/h)'],
      });
      expect(detectWeatherRisk(buildDay({ windSpeedMax: 80.4 }))).toEqual({
        severity: AlertSeverity.CRITICAL,
        reasons: ['vent violent (80 km/h)'],
      });
    });

    it('signale pluie forte, gel, canicule et verglas en HIGH', () => {
      const risk = detectWeatherRisk(
        buildDay({
          precipitation: 25,
          temperatureMin: -6,
          temperatureMax: 36,
          weatherCode: 66,
          weatherDescription: 'Pluie verglaçante légère',
        }),
      );

      expect(risk?.severity).toBe(AlertSeverity.HIGH);
      expect(risk?.reasons).toEqual([
        'pluie verglaçante légère',
        'fortes pluies (25 mm)',
        'gel (-6 °C)',
        'canicule (36 °C)',
      ]);
    });

    it('passe en CRITICAL dès qu’un motif critique est présent', () => {
      const risk = detectWeatherRisk(
        buildDay({ windSpeedMax: 75, precipitation: 30 }),
      );

      expect(risk?.severity).toBe(AlertSeverity.CRITICAL);
      expect(risk?.reasons).toEqual([
        'vent violent (75 km/h)',
        'fortes pluies (30 mm)',
      ]);
    });

    it('applique les seuils inclusifs sans alerter juste en dessous', () => {
      expect(detectWeatherRisk(buildDay({ windSpeedMax: 49.99 }))).toBeNull();
      expect(detectWeatherRisk(buildDay({ windSpeedMax: 50 }))?.severity).toBe(
        AlertSeverity.HIGH,
      );
      expect(
        detectWeatherRisk(buildDay({ windSpeedMax: 69.99 }))?.severity,
      ).toBe(AlertSeverity.HIGH);
      expect(detectWeatherRisk(buildDay({ windSpeedMax: 70 }))?.severity).toBe(
        AlertSeverity.CRITICAL,
      );
      expect(detectWeatherRisk(buildDay({ precipitation: 19.99 }))).toBeNull();
      expect(detectWeatherRisk(buildDay({ precipitation: 20 }))?.severity).toBe(
        AlertSeverity.HIGH,
      );
      expect(detectWeatherRisk(buildDay({ temperatureMin: -4.99 }))).toBeNull();
      expect(
        detectWeatherRisk(buildDay({ temperatureMin: -5 }))?.severity,
      ).toBe(AlertSeverity.HIGH);
      expect(detectWeatherRisk(buildDay({ temperatureMax: 34.99 }))).toBeNull();
      expect(
        detectWeatherRisk(buildDay({ temperatureMax: 35 }))?.severity,
      ).toBe(AlertSeverity.HIGH);
    });
  });

  describe('buildWeatherAlertMessage', () => {
    it('contient « météo » pour être reconnu par le planning', () => {
      const message = buildWeatherAlertMessage('2026-11-03', {
        severity: AlertSeverity.HIGH,
        reasons: ['vent fort (55 km/h)', 'gel (-6 °C)'],
      });

      expect(message).toBe(
        'Alerte météo le 03/11/2026 : vent fort (55 km/h), gel (-6 °C)',
      );
    });
  });

  describe('getDayRange', () => {
    it('couvre une journée locale complète', () => {
      const range = getDayRange('2026-11-03', 'Europe/Paris');

      expect(range.gte).toEqual(new Date('2026-11-02T23:00:00.000Z'));
      expect(range.lt).toEqual(new Date('2026-11-03T23:00:00.000Z'));
    });

    it('convertit la journée locale sans dépendre du fuseau du serveur', () => {
      const range = getDayRange('2026-10-30', 'Asia/Jakarta');

      expect(range.gte).toEqual(new Date('2026-10-29T17:00:00.000Z'));
      expect(range.lt).toEqual(new Date('2026-10-30T17:00:00.000Z'));
    });

    it('respecte les journées de 23 heures au passage à l’heure d’été', () => {
      const range = getDayRange('2026-03-08', 'America/Los_Angeles');

      expect(range.gte).toEqual(new Date('2026-03-08T08:00:00.000Z'));
      expect(range.lt).toEqual(new Date('2026-03-09T07:00:00.000Z'));
    });
  });
});
