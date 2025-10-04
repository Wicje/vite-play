import React, { useRef, useEffect } from 'react';
import './VideoPreview.css';

interface VideoPreviewProps {
  videoSrc: string | null;
  isPlaying: boolean;
  currentTime: number;
  onTimeUpdate: (time: number) => void;
}

const VideoPreview: React.FC<VideoPreviewProps> = ({
  videoSrc,
  isPlaying,
  currentTime,
  onTimeUpdate
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.play();
      } else {
        videoRef.current.pause();
      }
    }
  }, [isPlaying]);

  useEffect(() => {
    if (videoRef.current && Math.abs(videoRef.current.currentTime - currentTime) > 0.5) {
      videoRef.current.currentTime = currentTime;
    }
  }, [currentTime]);

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      onTimeUpdate(videoRef.current.currentTime);
    }
  };

  return (
    <div className="video-preview">
      {videoSrc ? (
        <video
          ref={videoRef}
          src={videoSrc}
          onTimeUpdate={handleTimeUpdate}
          className="preview-player"
        />
      ) : (
        <div className="empty-preview">
          <p>Upload a video to start editing</p>
        </div>
      )}
    </div>
  );
};

export default VideoPreview;