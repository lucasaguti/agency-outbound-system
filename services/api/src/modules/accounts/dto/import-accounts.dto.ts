import { Type } from "class-transformer";
import { IsArray, IsBoolean, IsIn, IsOptional, ValidateNested } from "class-validator";
import { CreateAccountDto } from "./create-account.dto";

export class ImportAccountsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateAccountDto)
  records!: CreateAccountDto[];

  @IsOptional()
  @IsBoolean()
  upsert?: boolean;

  @IsOptional()
  @IsIn(["websiteOrDomain", "accountName"])
  matchBy?: "websiteOrDomain" | "accountName";
}

