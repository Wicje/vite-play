import path from 'path';
import { processVideo } from './videoProcessor';

// Simple in-memory job queue for MVP
interface Job {
  id: string;
  filePath: string;
  status: 'queued' | 'processing' | 'transcribing' | 'completed' | 'failed';
  progress: number;
  result?: {
    videoUrl?: string;
    transcriptUrl?: string;
    subtitlesUrl?: string;
  };
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const jobs = new Map<string, Job>();
const queue: string[] = [];
let isProcessing = false;

// Add a new job to the queue
export const addJob = async (jobId: string, filePath: string): Promise<void> => {
  const job: Job = {
    id: jobId,
    filePath,
    status: 'queued',
    progress: 0,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  jobs.set(jobId, job);
  queue.push(jobId);
  
  // Start processing if not already running
  if (!isProcessing) {
    processNextJob();
  }
};

// Get the status of a job
export const getJobStatus = async (jobId: string): Promise<Job | null> => {
  const job = jobs.get(jobId);
  return job || null;
};

// Update job status
export const updateJobStatus = (
  jobId: string, 
  status: Job['status'], 
  progress: number,
  result?: Job['result'],
  error?: string
): void => {
  const job = jobs.get(jobId);
  
  if (job) {
    job.status = status;
    job.progress = progress;
    job.updatedAt = new Date();
    
    if (result) {
      job.result = result;
    }
    
    if (error) {
      job.error = error;
    }
    
    jobs.set(jobId, job);
  }
};

// Process the next job in the queue
const processNextJob = async (): Promise<void> => {
  if (queue.length === 0) {
    isProcessing = false;
    return;
  }
  
  isProcessing = true;
  const jobId = queue.shift()!;
  const job = jobs.get(jobId);
  
  if (!job) {
    processNextJob();
    return;
  }
  
  try {
    // Update job status to processing
    updateJobStatus(jobId, 'processing', 10);
    
    // Process the video
    const result = await processVideo(job.filePath, jobId, (progress: number, status: Job['status']) => {
      updateJobStatus(jobId, status, progress);
    });
    
    // Update job with results
    updateJobStatus(jobId, 'completed', 100, {
      videoUrl: `/api/result/${jobId}/video`,
      transcriptUrl: `/api/result/${jobId}/transcript`,
      subtitlesUrl: `/api/result/${jobId}/subtitles`
    });
  } catch (error) {
    console.error(`Error processing job ${jobId}:`, error);
    updateJobStatus(
      jobId, 
      'failed', 
      0, 
      undefined, 
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
  
  // Process the next job
  processNextJob();
};