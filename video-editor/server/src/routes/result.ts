import express from 'express';
import path from 'path';
import fs from 'fs';
import { getJobStatus } from '../services/jobQueue';

const router = express.Router();

// GET /api/result/:jobId - Get job results
router.get('/:jobId', async (req: Request, res:Response) => {
  try {
    const { jobId } = req.params as { jobId: string };
    const status = await getJobStatus(jobId);
    
    if (!status) {
      return res.status(404).json({ error: 'Job not found' });
    }
    
    if (status.status !== 'completed') {
      return res.status(400).json({ error: 'Job processing not completed yet' });
    }
    
    return res.status(200).json({
      jobId,
      status: status.status,
      result: status.result
    });
  } catch (error) {
    console.error('Result error:', error);
    return res.status(500).json({ 
      error: 'Failed to get job result',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/result/:jobId/video - Get processed video
router.get('/:jobId/video', async (req, res) => {
  try {
    const { jobId } = req.params;
    const videoPath = path.join(__dirname, '../../../outputs', jobId, 'final.mp4');
    
    if (!fs.existsSync(videoPath)) {
      return res.status(404).json({ error: 'Video not found' });
    }
    
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="processed-video-${jobId}.mp4"`);
    
    const fileStream = fs.createReadStream(videoPath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Video result error:', error);
    return res.status(500).json({ 
      error: 'Failed to get video',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/result/:jobId/transcript - Get transcript
router.get('/:jobId/transcript', async (req, res) => {
  try {
    const { jobId } = req.params;
    const transcriptPath = path.join(__dirname, '../../../outputs', jobId, 'transcript.json');
    
    if (!fs.existsSync(transcriptPath)) {
      return res.status(404).json({ error: 'Transcript not found' });
    }
    
    const transcript = JSON.parse(fs.readFileSync(transcriptPath, 'utf-8'));
    return res.status(200).json(transcript);
  } catch (error) {
    console.error('Transcript result error:', error);
    return res.status(500).json({ 
      error: 'Failed to get transcript',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// GET /api/result/:jobId/subtitles - Get subtitles
router.get('/:jobId/subtitles', async (req, res) => {
  try {
    const { jobId } = req.params;
    const subtitlesPath = path.join(__dirname, '../../../outputs', jobId, 'subtitles.vtt');
    
    if (!fs.existsSync(subtitlesPath)) {
      return res.status(404).json({ error: 'Subtitles not found' });
    }
    
    res.setHeader('Content-Type', 'text/vtt');
    res.setHeader('Content-Disposition', `attachment; filename="subtitles-${jobId}.vtt"`);
    
    const fileStream = fs.createReadStream(subtitlesPath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Subtitles result error:', error);
    return res.status(500).json({ 
      error: 'Failed to get subtitles',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export { router as resultRouter };