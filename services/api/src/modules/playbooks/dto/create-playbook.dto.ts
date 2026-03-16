import { IsEnum, IsNotEmpty, IsOptional, IsString } from "class-validator";
import { PlaybookStatus } from "@repo/db";

export class CreatePlaybookDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  slug!: string;

  @IsString()
  @IsNotEmpty()
  industryName!: string;

  @IsString()
  @IsNotEmpty()
  defaultHandoffType!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(PlaybookStatus)
  status?: PlaybookStatus;
}

