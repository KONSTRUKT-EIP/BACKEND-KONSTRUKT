import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AlertType, SiteStatus, TaskStatus } from '@prisma/client';
import { PrismaService } from '../../lib/prisma/prisma.service';
import { WeatherForecastDto } from './dto';
import {
  WeatherRisk,
  buildWeatherAlertMessage,
  detectWeatherRisk,
  getDayRange,
} from './weather-alert.rules';
import { WeatherService } from './weather.service';

const WATCHED_SITE_STATUSES = [SiteStatus.PLANIFIE, SiteStatus.EN_COURS];
const OPEN_TASK_STATUSES = [
  TaskStatus.EN_ATTENTE,
  TaskStatus.EN_COURS,
  TaskStatus.EN_PAUSE,
];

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

    let created = 0;
    for (const day of forecast.daily) {
      const risk = detectWeatherRisk(day);
      if (risk) {
        created += await this.alertTasksOfDay(
          siteId,
          day.date,
          forecast.timezone,
          risk,
        );
      }
    }

    return created;
  }

  private async alertTasksOfDay(
    siteId: string,
    date: string,
    timeZone: string,
    risk: WeatherRisk,
  ): Promise<number> {
    const tasks = await this.prisma.task.findMany({
      where: {
        siteZone: { siteId },
        status: { in: OPEN_TASK_STATUSES },
        plannedEnd: getDayRange(date, timeZone),
      },
      select: { id: true },
    });
    const message = buildWeatherAlertMessage(date, risk);

    const result = await this.prisma.taskAlert.createMany({
      data: tasks.map(({ id: taskId }) => ({
        taskId,
        type: AlertType.AUTRE,
        severity: risk.severity,
        message,
        weatherDate: new Date(`${date}T00:00:00.000Z`),
      })),
      skipDuplicates: true,
    });

    return result.count;
  }
}
