import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested
} from "class-validator";
import { SequencePresetStatus, TemplateType } from "@repo/db";

class SequenceStepDefinitionDto {
  @IsInt()
  @Min(1)
  stepNumber!: number;

  @IsString()
  @IsNotEmpty()
  stepType!: string;

  @IsInt()
  @Min(0)
  waitDays!: number;

  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(TemplateType, { each: true })
  recommendedTemplateTypes!: TemplateType[];
}

export class CreateSequencePresetDto {
  @IsString()
  @IsNotEmpty()
  playbookId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsEnum(SequencePresetStatus)
  status?: SequencePresetStatus;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SequenceStepDefinitionDto)
  stepDefinitions!: SequenceStepDefinitionDto[];
}

