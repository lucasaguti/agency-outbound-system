import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class StartCampaignSandboxSessionDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  realSampleLimit?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  manualContactIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  syntheticLeads?: Record<string, unknown>[];

  @IsOptional()
  @IsString()
  startReason?: string;
}
