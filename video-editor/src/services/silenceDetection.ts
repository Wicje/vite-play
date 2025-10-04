/**
 * Utility functions for detecting silence in audio
 */

export interface SilenceRange {
  start: number;
  end: number;
}

/**
 * Analyzes audio data to detect periods of silence
 * @param audioBuffer The audio buffer to analyze
 * @param silenceThreshold Volume level below which is considered silence (0-1)
 * @param minSilenceDuration Minimum duration in seconds to consider as silence
 * @returns Array of silence ranges with start and end times
 */
export async function detectSilence(
  audioBuffer: AudioBuffer,
  silenceThreshold = 0.05,
  minSilenceDuration = 0.5
): Promise<SilenceRange[]> {
  const silenceRanges: SilenceRange[] = [];
  const channelData = audioBuffer.getChannelData(0); // Use first channel
  const sampleRate = audioBuffer.sampleRate;
  
  let isSilence = false;
  let silenceStart = 0;
  
  // Calculate RMS (Root Mean Square) values in small windows
  const windowSize = Math.floor(sampleRate * 0.05); // 50ms windows
  
  for (let i = 0; i < channelData.length; i += windowSize) {
    let sum = 0;
    const end = Math.min(i + windowSize, channelData.length);
    
    // Calculate sum of squares for this window
    for (let j = i; j < end; j++) {
      sum += channelData[j] * channelData[j];
    }
    
    // Calculate RMS value
    const rms = Math.sqrt(sum / (end - i));
    
    // Check if this window is silent
    if (rms < silenceThreshold) {
      // Start of silence
      if (!isSilence) {
        isSilence = true;
        silenceStart = i / sampleRate;
      }
    } else {
      // End of silence
      if (isSilence) {
        const silenceEnd = i / sampleRate;
        const duration = silenceEnd - silenceStart;
        
        // Only record if silence is longer than minimum duration
        if (duration >= minSilenceDuration) {
          silenceRanges.push({
            start: silenceStart,
            end: silenceEnd
          });
        }
        
        isSilence = false;
      }
    }
  }
  
  // Check if we ended in silence
  if (isSilence) {
    const silenceEnd = channelData.length / sampleRate;
    const duration = silenceEnd - silenceStart;
    
    if (duration >= minSilenceDuration) {
      silenceRanges.push({
        start: silenceStart,
        end: silenceEnd
      });
    }
  }
  
  return silenceRanges;
}

/**
 * Extracts audio data from a video or audio blob
 * @param mediaBlob The video or audio blob
 * @returns Promise resolving to an AudioBuffer
 */
export async function extractAudioData(mediaBlob: Blob): Promise<AudioBuffer> {
  // Create an audio context
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  
  // Convert blob to array buffer
  const arrayBuffer = await mediaBlob.arrayBuffer();
  
  // Decode the audio data
  return await audioContext.decodeAudioData(arrayBuffer);
}

/**
 * Creates a new video with silence removed
 * This is a placeholder for a real implementation that would use ffmpeg.wasm
 * @param videoBlob Original video blob
 * @param silenceRanges Ranges of silence to remove
 * @returns Promise resolving to a new video blob
 */
export async function removeVideoSilence(
  videoBlob: Blob, 
  silenceRanges: SilenceRange[]
): Promise<Blob> {
  // In a real implementation, we would:
  // 1. Use ffmpeg.wasm to cut the video at the silence points
  // 2. Concatenate the non-silent parts
  // 3. Return the new video blob
  
  // For now, we'll just return the original blob
  console.log('Would remove silence at these ranges:', silenceRanges);
  return videoBlob;
}