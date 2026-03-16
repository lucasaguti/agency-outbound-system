import { loadAppEnv } from "@repo/config";
import { QUEUE_NAMES } from "@repo/contracts";
import { Queue } from "bullmq";

const env = loadAppEnv();

const connection = {
  url: env.REDIS_URL
};

export const sendSequenceStepQueue = new Queue(QUEUE_NAMES.SEND_SEQUENCE_STEP, {
  connection
});

