import { IsNotEmpty, IsObject, IsOptional, IsString } from "class-validator";

export class BaseWriteDto {
  @IsString()
  @IsNotEmpty()
  action!: string;

  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;
}
