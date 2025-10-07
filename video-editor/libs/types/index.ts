// Job types
export interface VideoJob {
  fileId: string;
  totalChunks: number;
}

export interface SilenceJob {
  fileId: string;
}

export interface TranscriptionJob {
  fileId: string;
}

export interface FinalizeJob {
  fileId: string;
}

// API types
export interface UploadInitRequest {
  fileId: string;
  totalChunks: number;
}

export interface UploadInitResponse {
  urls: { index: number; url: string }[];
}

export interface UploadCompleteRequest {
  fileId: string;
  totalChunks: number;
}

export interface UploadCompleteResponse {
  status: string;
  jobId?: string;
}

export interface JobStatus {
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress?: number;
  result?: any;
  error?: string;
}

// Silence detection
export interface SilenceRange {
  start: number;
  end: number;
  duration: number;
}