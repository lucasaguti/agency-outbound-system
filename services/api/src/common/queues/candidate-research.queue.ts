import { loadAppEnv } from "@repo/config";
import { JOB_NAMES, QUEUE_NAMES, type CandidateResearchJobData } from "@repo/contracts";
import { Queue } from "bullmq";

const env = loadAppEnv();

const connection = {
  url: env.REDIS_URL
};

export const candidateResearchQueue = new Queue<CandidateResearchJobData>(QUEUE_NAMES.CANDIDATE_RESEARCH, {
  connection,
  defaultJobOptions: {
    attempts: 2,
    removeOnComplete: 200,
    removeOnFail: 500,
    backoff: {
      type: "exponential",
      delay: 5_000
    }
  }
});

export async function enqueueCandidateResearchJob(
  jobName: typeof JOB_NAMES.RUN_DISCOVERY_RESEARCH | typeof JOB_NAMES.RUN_SEED_GUIDED_RESEARCH,
  data: CandidateResearchJobData,
  options?: { jobId?: string }
): Promise<void> {
  await candidateResearchQueue.add(jobName, data, {
    ...(options?.jobId ? { jobId: options.jobId } : {})
  });
}

