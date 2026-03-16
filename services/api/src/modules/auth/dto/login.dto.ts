import { IsEmail, IsIn, IsString, MinLength } from "class-validator";
import type { AuthPrincipalType } from "../auth.types";

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsIn(["operator", "client"])
  principalType!: AuthPrincipalType;
}
