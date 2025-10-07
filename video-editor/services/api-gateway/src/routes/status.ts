import express from "express";
import { getJobStatus } from "../queue";
import { logger } from "../../../../libs/utils/logger";

const router = express.Router();

// Get job status
router.get("/status/:jobId", async (req: express.Request, res: express.Response) => {
  try {
    const { jobId } = req.params;
    
    if (!jobId) {
      return res.status(400).json({ error: "Missing job ID" });
    }
    
    const status = await getJobStatus(jobId);
    
    if (!status) {
      return res.status(404).json({ error: "Job not found" });
    }
    
    logger.info(`Retrieved status for job: ${jobId}`, { status });
    return res.status(200).json(status);
  } catch (error) {
    logger.error(`Error retrieving job status for ${req.params.jobId}`, error);
    return res.status(500).json({ error: "Failed to retrieve job status" });
  }
});

export default router;