import express from "express";
import { generatePresignedUrls } from "../minio";
import { queueVideoProcessingJob } from "../queue";
import { UploadInitRequest, UploadCompleteRequest } from "../../../../libs/types";
import { logger } from "../../../../libs/utils/logger";

const router = express.Router();

// Initialize upload - get presigned URLs
router.post("/upload/init", async (req: express.Request, res: express.Response) => {
  try {
    const { fileId, totalChunks } = req.body as UploadInitRequest;
    
    if (!fileId || !totalChunks) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    
    const urls = await generatePresignedUrls(fileId, totalChunks);
    logger.info(`Generated ${urls.length} presigned URLs for fileId: ${fileId}`);
    
    return res.status(200).json({ urls });
  } catch (error) {
    logger.error("Error initializing upload", error);
    return res.status(500).json({ error: "Failed to initialize upload" });
  }
});

// Complete upload - queue processing job
router.post("/upload/complete", async (req: express.Request, res: express.Response) => {
  try {
    const { fileId, totalChunks } = req.body as UploadCompleteRequest;
    
    if (!fileId || !totalChunks) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    
    const jobId = await queueVideoProcessingJob({ fileId, totalChunks });
    logger.info(`Upload complete for fileId: ${fileId}, queued job: ${jobId}`);
    
    return res.status(200).json({ status: "queued", jobId });
  } catch (error) {
    logger.error("Error completing upload", error);
    return res.status(500).json({ error: "Failed to complete upload" });
  }
});

export default router;