import { ClientStatus, CommercialModelType } from "@repo/db";
import { IsEmail, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class CreateClientDto {
  @IsString()
  @IsNotEmpty()
  legalName!: string;

  @IsString()
  @IsNotEmpty()
  displayName!: string;

  @IsOptional()
  @IsEnum(ClientStatus)
  status?: ClientStatus;

  @IsOptional()
  @IsString()
  industryPlaybookId?: string;

  @IsString()
  @IsNotEmpty()
  primaryContactName!: string;

  @IsEmail()
  primaryContactEmail!: string;

  @IsOptional()
  @IsEnum(CommercialModelType)
  commercialModelType?: CommercialModelType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  estimatedMonthlyContractValue?: number;
}

