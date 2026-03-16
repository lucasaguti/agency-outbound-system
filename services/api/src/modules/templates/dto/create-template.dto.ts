import { IsEnum, IsNotEmpty, IsOptional, IsString, Min, IsInt } from "class-validator";
import { PersonalizationMode, TemplateStatus, TemplateType } from "@repo/db";

export class CreateTemplateDto {
  @IsString()
  @IsNotEmpty()
  playbookId!: string;

  @IsString()
  @IsNotEmpty()
  templateName!: string;

  @IsEnum(TemplateType)
  templateType!: TemplateType;

  @IsOptional()
  @IsEnum(TemplateStatus)
  status?: TemplateStatus;

  @IsOptional()
  @IsString()
  subjectFramework?: string;

  @IsString()
  @IsNotEmpty()
  bodyFramework!: string;

  @IsOptional()
  @IsString()
  usageNotes?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxIdeasAllowed?: number;

  @IsOptional()
  @IsEnum(PersonalizationMode)
  personalizationModeSupported?: PersonalizationMode;
}

