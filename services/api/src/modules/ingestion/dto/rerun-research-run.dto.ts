import { Type } from "class-transformer";
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class RerunResearchRunDto {
  @IsString()
  @IsNotEmpty()
  rerunReason!: string;

  @IsOptional()
  @IsString()
  rerunKind?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  forceRerun?: boolean;
}

