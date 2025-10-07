import { Worker } from "bullmq";
import { redisConnection } from "../../../libs/utils/queue";
import { logger } from "../../../libs/utils/logger";
import { processVideo } from "./mergeWorker";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Create worker
const worker = new Worker(
  "video-jobs",
  async (job) => {
    logger.info(`Processing video job: ${job.id}`, job.data);
    
    const { fileId, totalChunks } = job.data;
    
    // Update progress
    await job.updateProgress(10);
    
    try {
      // Merge video chunks
      const outputPath = await processVideo(fileId, totalChunks);
      
      // Update progress
      await job.updateProgress(100);
      
      // Queue silence detection job
      const silenceQueue = new Worker("silence-jobs", async () => {});
      await silenceQueue.close();
      
      return { status: "success", outputPath };
    } catch (error) {
      logger.error(`Error processing video job: ${job.id}`, error);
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

logger.info("Video processing worker started");