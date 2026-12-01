import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsISO8601,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class MeshOrderItemDto {
  @ApiProperty({ description: 'UUID du type de panneau', format: 'uuid' })
  @IsUUID()
  panelTypeId: string;

  @ApiProperty({ example: 23, description: 'Nombre de panneaux commandés' })
  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateMeshOrderDto {
  @ApiProperty({ example: 'HG4783198', description: 'Référence fournisseur' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  reference: string;

  @ApiProperty({ example: '2025-11-05', description: 'Date de commande' })
  @IsISO8601({ strict: true })
  orderedAt: string;

  @ApiProperty({ example: 6.52, description: 'Poids commandé en tonnes' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  weight: number;

  @ApiProperty({ example: 4860.7, description: "Montant d'achat en euros" })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  purchaseAmount: number;

  @ApiProperty({ type: [MeshOrderItemDto] })
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  @Type(() => MeshOrderItemDto)
  items: MeshOrderItemDto[];
}
