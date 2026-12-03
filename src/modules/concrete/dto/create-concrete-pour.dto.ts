import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateConcretePourDto {
  @ApiProperty({ example: '2025-11-05', description: 'Date du coulage' })
  @IsISO8601({ strict: true })
  date: string;

  @ApiPropertyOptional({
    description: "UUID de l'ouvrage coulé",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  structureId?: string;

  @ApiPropertyOptional({
    example: 'Podium béton',
    description:
      "Libellé du journal. Par défaut, le nom de l'ouvrage. Obligatoire sans ouvrage.",
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  label?: string;

  @ApiPropertyOptional({
    example: 13,
    description: 'Volume coulé en m³. Absent si non connu.',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  volume?: number;
}
