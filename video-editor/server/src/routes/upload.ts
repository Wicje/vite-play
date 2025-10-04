import express from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { addJob } from '../services/jobQueue';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const jobId = uuidv4();
    req.body.jobId = jobId;
    cb(null, `${jobId}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB limit
  fileFilter: (req, file, cb) => {
    // Accept only video files
    if (file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only video files are allowed'));
    }
  }
});

// POST /api/upload - Upload video file and start processing
router.post('/', upload.single('video'), async (req, res) => {
  try {
    const { jobId } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No video file uploaded' });
    }

    // Add job to processing queue
    await addJob(jobId, file.path);

    return res.status(200).json({ 
      jobId,
      message: 'Video uploaded successfully and queued for processing' 
    });
  } catch (error) {
    console.error('Upload error:', error);
    return res.status(500).json({ 
      error: 'Failed to upload video',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export { router as uploadRouter };