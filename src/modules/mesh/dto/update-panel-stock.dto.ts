import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

export class UpdatePanelStockDto {
  @ApiProperty({
    example: 180,
    nullable: true,
    description:
      'Panneaux comptés sur chantier. null pour effacer le comptage.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  realStock: number | null;
}
