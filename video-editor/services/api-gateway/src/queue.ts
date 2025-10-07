import { createQueue } from "../../../libs/utils/queue";
import { VideoJob, SilenceJob, TranscriptionJob, FinalizeJob } from "../../../libs/types";
import { logger } from "../../../libs/utils/logger";

// Create queues
export const videoJobsQueue = createQueue("video-jobs");
export const silenceJobsQueue = createQueue("silence-jobs");
export const transcriptionJobsQueue = createQueue("transcription-jobs");
export const finalizeJobsQueue = createQueue("finalize-jobs");

// Queue a video processing job
export async function queueVideoProcessingJob(data: VideoJob) {
  try {
    const job = await videoJobsQueue.add("process-video", data);
    logger.info(`Queued video processing job: ${job.id}`, { fileId: data.fileId });
    return job.id;
  } catch (error) {
    logger.error("Failed to queue video processing job", error);
    throw error;
  }
}

// Get job status from any queue
export async function getJobStatus(jobId: string) {
  // Try to find the job in any of the queues
  for (const queue of [videoJobsQueue, silenceJobsQueue, transcriptionJobsQueue, finalizeJobsQueue]) {
    const job = await queue.getJob(jobId);
    if (job) {
      const state = await job.getState();
      return {
        id: job.id,
        status: state,
        progress: job.progress,
        result: job.returnvalue,
        error: job.failedReason
      };
    }
  }
  return null;
}