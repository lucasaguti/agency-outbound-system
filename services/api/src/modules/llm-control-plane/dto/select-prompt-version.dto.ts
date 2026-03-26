import { IsString, MinLength } from "class-validator";

export class SelectPromptVersionDto {
  @IsString()
  @MinLength(1)
  promptVersion!: string;
}

