import { Module } from "@nestjs/common";
import { CampaignCopyReviewsController } from "./campaign-copy-reviews.controller";
import { CampaignCopyReviewsService } from "./campaign-copy-reviews.service";

@Module({
  controllers: [CampaignCopyReviewsController],
  providers: [CampaignCopyReviewsService],
  exports: [CampaignCopyReviewsService]
})
export class CampaignCopyReviewsModule {}
