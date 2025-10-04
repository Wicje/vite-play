import { useState, useRef, useEffect } from 'react'
import './App.css'

// API URL - would be in .env in a real app
const API_URL = 'http://localhost:3001/api';

interface JobStatus {
  id: string;
  status: 'queued' | 'processing' | 'transcribing' | 'completed' | 'failed';
  progress: number;
  result?: {
    videoUrl?: string;
    transcriptUrl?: string;
    subtitlesUrl?: string;
  };
  error?: string;
}

function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordedChunks, setRecordedChunks] = useState<Blob[]>([]);
  const [recordedVideo, setRecordedVideo] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [transcript, setTranscript] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  // Poll for job status when we have a jobId
  useEffect(() => {
    let intervalId: number | null = null;
    
    if (jobId && (jobStatus?.status !== 'completed' && jobStatus?.status !== 'failed')) {
      intervalId = window.setInterval(async () => {
        try {
          const response = await fetch(`${API_URL}/status/${jobId}`);
          if (!response.ok) {
            throw new Error('Failed to fetch job status');
          }
          
          const status = await response.json();
          setJobStatus(status);
          
          if (status.status === 'completed') {
            // Fetch transcript when job is completed
            const transcriptResponse = await fetch(`${API_URL}/result/${jobId}/transcript`);
            if (transcriptResponse.ok) {
              const transcriptData = await transcriptResponse.json();
              setTranscript(transcriptData.text);
            }
          }
        } catch (error) {
          console.error('Error fetching job status:', error);
        }
      }, 2000); // Poll every 2 seconds
    }
    
    return () => {
      if (intervalId !== null) {
        clearInterval(intervalId);
      }
    };
  }, [jobId, jobStatus]);
  
  // Effect to handle video display when recording stops
  useEffect(() => {
    if (recordedVideo && videoRef.current) {
      // When we have a recorded video, set it as the source
      videoRef.current.srcObject = null;
      videoRef.current.src = recordedVideo;
    } else if (streamRef.current && videoRef.current && isRecording) {
      // When recording, ensure we're showing the camera feed
      videoRef.current.srcObject = streamRef.current;
    }
  }, [recordedVideo, isRecording]);
  
  const startRecording = async () => {
    try {
      // Reset states
      setTranscript('');
      setRecordedChunks([]);
      setRecordedVideo(null);
      setRecordedBlob(null);
      setJobId(null);
      setJobStatus(null);
      setError(null);
      chunksRef.current = [];
      
      // Try with lower resolution first to ensure compatibility
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 }, // Start with HD
        audio: true
      });
      
      streamRef.current = stream;
      
      // Explicitly set the video source to the stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true; // Prevent feedback
        videoRef.current.play().catch(e => console.error("Error playing video:", e));
      }
      
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp8,opus', // More compatible codec
        videoBitsPerSecond: 2500000 // 2.5 Mbps for better compatibility
      });
      mediaRecorderRef.current = mediaRecorder;
      
      // Record in chunks (every 1 second)
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
          setRecordedChunks([...chunksRef.current]);
        }
      };
      
      mediaRecorder.onstop = async () => {
        const finalChunks = chunksRef.current;
        setRecordedChunks(finalChunks);
        
        const blob = new Blob(finalChunks, { type: 'video/webm' });
        setRecordedBlob(blob);
        
        const url = URL.createObjectURL(blob);
        setRecordedVideo(url);
        
        // Upload the video to the backend
        await uploadVideo(blob);
      };
      
      // Start recording in chunks
      mediaRecorder.start(1000); // Capture in 1-second chunks
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing media devices:', error);
      setError('Failed to access camera or microphone. Please check your device permissions.');
    }
  };
  
  // Upload video to backend
  const uploadVideo = async (blob: Blob) => {
    try {
      setIsUploading(true);
      setUploadProgress(0);
      
      const formData = new FormData();
      formData.append('video', blob, 'recording.webm');
      
      const xhr = new XMLHttpRequest();
      
      // Track upload progress
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = Math.round((event.loaded / event.total) * 100);
          setUploadProgress(progress);
        }
      };
      
      xhr.onload = () => {
        if (xhr.status === 200) {
          const response = JSON.parse(xhr.responseText);
          setJobId(response.jobId);
          setJobStatus({
            id: response.jobId,
            status: 'queued',
            progress: 0
          });
          setIsUploading(false);
        } else {
          throw new Error(`Upload failed with status ${xhr.status}`);
        }
      };
      
      xhr.onerror = () => {
        throw new Error('Network error during upload');
      };
      
      xhr.open('POST', `${API_URL}/upload`, true);
      xhr.send(formData);
      
    } catch (error) {
      console.error('Error uploading video:', error);
      setError('Failed to upload video. Please try again.');
      setIsUploading(false);
    }
  };
  
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      
      // Stop all tracks
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    }
  };
  
  const downloadProcessedVideo = () => {
    if (jobStatus?.result?.videoUrl) {
      window.open(`${API_URL}/result/${jobId}/video`, '_blank');
    }
  };
  
  const downloadSubtitles = () => {
    if (jobStatus?.result?.subtitlesUrl) {
      window.open(`${API_URL}/result/${jobId}/subtitles`, '_blank');
    }
  };
  
  // Format job status message
  const getStatusMessage = () => {
    if (!jobStatus) return '';
    
    switch (jobStatus.status) {
      case 'queued':
        return 'Waiting in queue...';
      case 'processing':
        return `Processing video... ${jobStatus.progress}%`;
      case 'transcribing':
        return `Generating transcript... ${jobStatus.progress}%`;
      case 'completed':
        return 'Processing complete!';
      case 'failed':
        return `Error: ${jobStatus.error || 'Unknown error occurred'}`;
      default:
        return '';
    }
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>Vite Play - Video Editor</h1>
        <p>Record, Transcribe, and Export in 4K</p>
      </header>
      <main className="editor-main">
        <div className="video-container">
        <video 
          ref={videoRef} 
          autoPlay 
          muted 
          playsInline
          className={isRecording ? 'recording' : ''}
          controls={!!recordedVideo}
        />
        {isRecording && (
          <div className="recording-indicator">
            Recording... {recordedChunks.length > 0 ? `(${recordedChunks.length} chunks)` : ''}
          </div>
        )}
      </div>
        
        <div className="controls">
          {!isRecording ? (
            <button 
              className="record-button"
              onClick={startRecording}
              disabled={isProcessing || isUploading}
            >
              Start Recording
            </button>
          ) : (
            <button 
              className="stop-button"
              onClick={stopRecording}
            >
              Stop Recording
            </button>
          )}
        </div>
        
        {/* Upload Progress */}
        {isUploading && (
          <div className="progress-container">
            <h3>Uploading Video</h3>
            <div className="progress-bar-container">
              <div 
                className="progress-bar" 
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
            <div className="progress-text">{uploadProgress}%</div>
          </div>
        )}
        
        {/* Job Status */}
        {jobStatus && (
          <div className="job-status">
            <h3>Job Status: {jobStatus.status}</h3>
            <div className="status-message">{getStatusMessage()}</div>
            
            {jobStatus.status === 'processing' && (
              <div className="progress-bar-container">
                <div 
                  className="progress-bar" 
                  style={{ width: `${jobStatus.progress}%` }}
                ></div>
              </div>
            )}
            
            {jobStatus.status === 'completed' && (
              <div className="download-options">
                <button onClick={downloadProcessedVideo} className="download-button">
                  Download Processed Video (4K)
                </button>
                <button onClick={downloadSubtitles} className="download-button">
                  Download Subtitles
                </button>
              </div>
            )}
          </div>
        )}
        
        {/* Error Message */}
        {error && (
          <div className="error-message">
            {error}
          </div>
        )}
        
        {/* Transcript */}
        {transcript && (
          <div className="transcript-container">
            <h3>Transcript</h3>
            <p>{transcript}</p>
          </div>
        )}
      </main>
    </div>
  )
}

export default App