import { Worker } from "bullmq";
import { redisConnection } from "../../../libs/utils/queue";
import { logger } from "../../../libs/utils/logger";
import { detectSilence } from "./silenceDetector";
import dotenv from "dotenv";
import { transcriptionJobsQueue } from "../../api-gateway/src/queue";

// Load environment variables
dotenv.config();

// Create worker
const worker = new Worker(
  "silence-jobs",
  async (job) => {
    logger.info(`Processing silence detection job: ${job.id}`, job.data);
    
    const { fileId } = job.data;
    
    try {
      // Detect silence
      const silenceRanges = await detectSilence(fileId);
      
      // Queue transcription job
      await transcriptionJobsQueue.add("transcribe-video", { fileId });
      
      return { status: "success", silenceRanges };
    } catch (error) {
      logger.error(`Error detecting silence: ${job.id}`, error);
      throw error;
    }
  },
  { connection: redisConnection }
);

// Handle worker events
worker.on("completed", (job) => {
  logger.info(`Job ${job.id} completed successfully`);
});

worker.on("failed", (job, error) => {
  logger.error(`Job ${job?.id} failed`, error);
});

logger.info("Silence detection worker started");