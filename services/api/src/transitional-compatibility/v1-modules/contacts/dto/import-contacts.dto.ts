import { Type } from "class-transformer";
import { IsArray, IsBoolean, IsIn, IsOptional, ValidateNested } from "class-validator";
import { CreateContactDto } from "./create-contact.dto";

export class ImportContactsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateContactDto)
  records!: CreateContactDto[];

  @IsOptional()
  @IsBoolean()
  upsert?: boolean;

  @IsOptional()
  @IsIn(["email"])
  matchBy?: "email";
}

