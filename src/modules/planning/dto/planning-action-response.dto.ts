import { ApiProperty } from '@nestjs/swagger';

export type ActionBadge = 'En retard' | 'À décaler' | 'À risque';

export class PlanningActionResponseDto {
  @ApiProperty({
    example: '3e4d5c6b-7a89-4012-3456-789abcdef012',
    description: "ID de l'action",
  })
  id: string;

  @ApiProperty({
    example: '⏰',
    description: "Icône de l'action",
  })
  icon: string;

  @ApiProperty({
    example: 'bg-red-50',
    description: "Couleur de fond de l'icône",
  })
  iconBg: string;

  @ApiProperty({
    example: 'Coulage dalle',
    description: "Label de l'action",
  })
  label: string;

  @ApiProperty({
    example: 'Secteur A',
    description: "Sous-label de l'action",
  })
  sublabel: string;

  @ApiProperty({
    example: '📍',
    description: 'Icône du sous-label',
  })
  sublabelIcon: string;

  @ApiProperty({
    enum: ['En retard', 'À décaler', 'À risque'],
    example: 'En retard',
    description: "Badge de l'action",
  })
  badge: ActionBadge;

  @ApiProperty({
    required: false,
    example: '2026-03-11',
    description: 'Date alternative suggérée uniquement selon la météo',
  })
  suggestedDate?: string;

  @ApiProperty({
    required: false,
    type: [String],
    example: ['vent fort (55 km/h)'],
    description: 'Motifs météo ayant conduit à la suggestion',
  })
  weatherReasons?: string[];

  @ApiProperty({
    required: false,
    description:
      'La disponibilité et la possibilité de déplacer la tâche ne sont pas vérifiées',
  })
  suggestionNotice?: string;
}
