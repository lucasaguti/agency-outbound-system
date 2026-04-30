import { Body, Controller, Get, Post } from "@nestjs/common";
import { ReplyClassification } from "@repo/db";
import { IsEnum, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { RepliesService } from "./replies.service";

class ManualReclassifyDto {
  @IsString()
  replyId!: string;

  @IsEnum(ReplyClassification)
  classification!: ReplyClassification;
}

@PrincipalTypes("operator")
@Controller("replies")
export class RepliesController {
  constructor(private readonly repliesService: RepliesService) {}

  @Post("manual-reclassify")
  manualReclassify(@Body() dto: ManualReclassifyDto, @RequestContext() context: TenantRequestContext) {
    return this.repliesService.manualReclassify(dto.replyId, dto.classification, context);
  }
}
