import { IsIn, IsNotEmpty, IsOptional, IsString, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { CreateAccountDto } from "./create-account.dto";
import { UpdateAccountDto } from "./update-account.dto";

export class UpsertAccountDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  websiteOrDomain?: string;

  @IsOptional()
  @IsString()
  accountName?: string;

  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateAccountDto)
  create?: CreateAccountDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateAccountDto)
  update?: UpdateAccountDto;

  @IsIn(["id", "websiteOrDomain", "accountName"])
  @IsNotEmpty()
  matchBy!: "id" | "websiteOrDomain" | "accountName";
}

