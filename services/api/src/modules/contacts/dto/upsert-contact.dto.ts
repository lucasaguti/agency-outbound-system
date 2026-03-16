import { Type } from "class-transformer";
import { IsIn, IsNotEmpty, IsOptional, IsString, ValidateNested } from "class-validator";
import { CreateContactDto } from "./create-contact.dto";
import { UpdateContactDto } from "./update-contact.dto";

export class UpsertContactDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  clientId?: string;

  @IsIn(["id", "email"])
  @IsNotEmpty()
  matchBy!: "id" | "email";

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateContactDto)
  create?: CreateContactDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateContactDto)
  update?: UpdateContactDto;
}

