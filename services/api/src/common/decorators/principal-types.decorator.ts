import { SetMetadata } from "@nestjs/common";
import type { PrincipalType } from "../types/request-context";

export const PRINCIPAL_TYPES_KEY = "principalTypes";
export const PrincipalTypes = (...principalTypes: PrincipalType[]) =>
  SetMetadata(PRINCIPAL_TYPES_KEY, principalTypes);

