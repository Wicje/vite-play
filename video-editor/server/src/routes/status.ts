import express from 'express';
import { getJobStatus } from '../services/jobQueue';

const router = express.Router();

// GET /api/status/:jobId - Get job processing status
router.get('/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const status = await getJobStatus(jobId);
    
    if (!status) {
      return res.status(404).json({ error: 'Job not found' });
    }
    
    return res.status(200).json(status);
  } catch (error) {
    console.error('Status error:', error);
    return res.status(500).json({ 
      error: 'Failed to get job status',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export { router as statusRouter };