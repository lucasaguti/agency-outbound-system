import { IsOptional, IsString } from "class-validator";

export class EnqueueDueWorkDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

