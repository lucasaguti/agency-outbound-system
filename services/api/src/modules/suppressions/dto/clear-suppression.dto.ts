import { IsOptional, IsString } from "class-validator";

export class ClearSuppressionDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

