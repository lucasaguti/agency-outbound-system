import { Type } from "class-transformer";
import { IsArray, ValidateNested } from "class-validator";
import { CreateSeedResearchProfileDto } from "./create-seed-research-profile.dto";

export class CreateSeedResearchProfilesBulkDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateSeedResearchProfileDto)
  items!: CreateSeedResearchProfileDto[];
}

