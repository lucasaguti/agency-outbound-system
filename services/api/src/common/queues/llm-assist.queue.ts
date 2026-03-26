import { loadAppEnv } from "@repo/config";
import { JOB_NAMES, QUEUE_NAMES, type ProcessLlmAssistExecutionJobData } from "@repo/contracts";
import { Queue } from "bullmq";

const env = loadAppEnv();

const connection = {
  url: env.REDIS_URL
};

export const llmAssistQueue = new Queue<ProcessLlmAssistExecutionJobData>(QUEUE_NAMES.INGESTION_LLM_ASSIST, {
  connection,
  defaultJobOptions: {
    attempts: env.LLM_EXECUTION_MAX_ATTEMPTS,
    removeOnComplete: 200,
    removeOnFail: 500
  }
});

export async function enqueueLlmAssistExecution(data: ProcessLlmAssistExecutionJobData): Promise<void> {
  await enqueueLlmAssistExecutionWithDelay(data);
}

export async function enqueueLlmAssistExecutionWithDelay(
  data: ProcessLlmAssistExecutionJobData,
  delayMs = 0
): Promise<void> {
  await llmAssistQueue.add(JOB_NAMES.PROCESS_LLM_ASSIST_EXECUTION, data, {
    jobId: data.executionId,
    delay: Math.max(0, Math.floor(delayMs))
  });
}

