import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Min, ValidateNested } from "class-validator";

export class SequencePresetStepInputDto {
  @IsInt()
  @Min(1)
  stepNumber!: number;

  @IsOptional()
  @IsString()
  name?: string;

  @IsInt()
  @Min(0)
  waitDaysAfterPrevious!: number;

  @IsOptional()
  @IsString()
  templateRecommendationNotes?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpsertSequencePresetDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SequencePresetStepInputDto)
  steps!: SequencePresetStepInputDto[];
}

