import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AlertType, SiteStatus, TaskStatus, TaskType } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service';
import { WeatherForecastDto } from './dto';
import {
  WeatherRisk,
  buildWeatherAlertMessage,
  detectWeatherRisk,
  detectRelevantWeatherRisk,
  getDayRange,
  isUsableForecastDay,
  selectWeatherAlternativeDate,
} from './weather-alert.rules';
import { WeatherService } from './weather.service';

const WATCHED_SITE_STATUSES = [SiteStatus.PLANIFIE, SiteStatus.EN_COURS];
const OPEN_TASK_STATUSES = [
  TaskStatus.EN_ATTENTE,
  TaskStatus.EN_COURS,
  TaskStatus.EN_PAUSE,
];

interface WeatherTask {
  id: string;
  type: TaskType;
  name: string;
  description: string;
}

@Injectable()
export class WeatherAlertService {
  private readonly logger = new Logger(WeatherAlertService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly weatherService: WeatherService,
  ) {}

  @Cron(CronExpression.EVERY_3_HOURS)
  async checkWeatherAlerts(): Promise<number> {
    const sites = await this.prisma.site.findMany({
      where: {
        status: { in: WATCHED_SITE_STATUSES },
        archivedAt: null,
      },
      select: { id: true, city: true },
    });

    let created = 0;
    for (const site of sites) {
      created += await this.checkSite(site.id, site.city);
    }

    this.logger.log(`${created} alerte(s) météo créée(s)`);
    return created;
  }

  async checkSite(siteId: string, city: string): Promise<number> {
    let forecast: WeatherForecastDto;
    try {
      forecast = await this.weatherService.getWeatherByCity(city);
    } catch (error) {
      this.logger.error(
        `Échec de récupération météo pour le site ${siteId} (${city}) : ${
          error instanceof Error ? error.message : String(error)
        }`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }

    try {
      let created = 0;
      const refreshedSuggestionKeys = new Set<string>();
      const forecastDays = forecast.daily.filter(isUsableForecastDay);
      for (const day of forecastDays) {
        const risk = detectWeatherRisk(day);
        if (risk) {
          created += await this.alertTasksOfDay(
            siteId,
            day.date,
            forecast.timezone,
            day,
            risk,
            forecastDays,
            refreshedSuggestionKeys,
          );
        }
      }

      await this.clearStaleSuggestions(siteId, refreshedSuggestionKeys);
      return created;
    } catch (error) {
      this.logger.error(
        `Échec de traitement des alertes météo pour le site ${siteId} : ${
          error instanceof Error ? error.message : String(error)
        }`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  private async alertTasksOfDay(
    siteId: string,
    date: string,
    timeZone: string,
    day: WeatherForecastDto['daily'][number],
    risk: WeatherRisk,
    forecastDays: WeatherForecastDto['daily'],
    refreshedSuggestionKeys: Set<string>,
  ): Promise<number> {
    const tasks = await this.prisma.task.findMany({
      where: {
        siteZone: { siteId },
        status: { in: OPEN_TASK_STATUSES },
        plannedEnd: getDayRange(date, timeZone),
      },
      select: { id: true, type: true, name: true, description: true },
    });
    const taskIds = tasks.map(({ id }) => id);
    if (taskIds.length === 0) {
      return 0;
    }

    const message = buildWeatherAlertMessage(date, risk);
    const suggestions = new Map(
      tasks.map((task: WeatherTask) => {
        const relevantRisk = detectRelevantWeatherRisk(day, task);
        const alternative = relevantRisk
          ? selectWeatherAlternativeDate(date, forecastDays, task)
          : null;
        return [
          task.id,
          {
            suggestedDate: alternative
              ? new Date(`${alternative.date}T00:00:00.000Z`)
              : null,
            weatherReasons: relevantRisk?.reasons ?? [],
          },
        ];
      }),
    );
    const weatherDate = new Date(`${date}T00:00:00.000Z`);

    const result = await this.prisma.taskAlert.createMany({
      data: taskIds.map((taskId) => ({
        taskId,
        type: AlertType.AUTRE,
        severity: risk.severity,
        message,
        weatherDate,
        suggestedDate: suggestions.get(taskId)?.suggestedDate ?? null,
        weatherReasons: suggestions.get(taskId)?.weatherReasons ?? [],
      })),
      skipDuplicates: true,
    });

    for (const taskId of taskIds) {
      const suggestion = suggestions.get(taskId);
      if (suggestion?.suggestedDate) {
        refreshedSuggestionKeys.add(`${taskId}:${weatherDate.toISOString()}`);
      }
      await this.prisma.taskAlert.updateMany({
        where: { taskId, weatherDate },
        data: {
          severity: risk.severity,
          message,
          suggestedDate: suggestion?.suggestedDate ?? null,
          weatherReasons: suggestion?.weatherReasons ?? [],
        },
      });
    }

    return result.count;
  }

  private async clearStaleSuggestions(
    siteId: string,
    refreshedSuggestionKeys: Set<string>,
  ): Promise<void> {
    const suggestions = await this.prisma.taskAlert.findMany({
      where: {
        suggestedDate: { not: null },
        weatherDate: { not: null },
        task: { siteZone: { siteId } },
      },
      select: { id: true, taskId: true, weatherDate: true },
    });

    const staleIds = suggestions
      .filter(
        ({ taskId, weatherDate }) =>
          weatherDate !== null &&
          !refreshedSuggestionKeys.has(
            `${taskId}:${weatherDate.toISOString()}`,
          ),
      )
      .map(({ id }) => id);

    if (staleIds.length > 0) {
      await this.prisma.taskAlert.updateMany({
        where: { id: { in: staleIds }, suggestedDate: { not: null } },
        data: { suggestedDate: null, weatherReasons: [] },
      });
    }
  }
}
