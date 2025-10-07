import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { logger } from "../../../libs/utils/logger";
import { SilenceRange } from "../../../libs/types";

// Initialize S3 client
const s3 = new S3Client({
  region: "us-east-1",
  endpoint: `http://${process.env.MINIO_ENDPOINT}:${process.env.MINIO_PORT}`,
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY!,
    secretAccessKey: process.env.MINIO_SECRET_KEY!
  },
  forcePathStyle: true,
});

// Detect silence in video
export async function detectSilence(fileId: string): Promise<SilenceRange[]> {
  const tempDir = path.join(__dirname, "../temp");
  const bucket = process.env.MINIO_BUCKET || "videos";
  
  // Create temp directory if it doesn't exist
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  
  try {
    // Download merged video
    const key = `merged/${fileId}.mp4`;
    const filePath = path.join(tempDir, `${fileId}.mp4`);
    await downloadFromS3(bucket, key, filePath);
    
    // Run FFmpeg silence detection
    const silenceRanges = await runSilenceDetection(filePath);
    
    // Save silence ranges to S3
    const silenceKey = `silence/${fileId}.json`;
    await uploadJsonToS3(bucket, silenceKey, silenceRanges);
    
    // Clean up
    fs.unlinkSync(filePath);
    
    return silenceRanges;
  } catch (error) {
    logger.error(`Error detecting silence: ${fileId}`, error);
    throw error;
  }
}

// Run FFmpeg silence detection
async function runSilenceDetection(filePath: string): Promise<SilenceRange[]> {
  return new Promise((resolve, reject) => {
    const silenceRanges: SilenceRange[] = [];
    
    const ffmpeg = spawn("ffmpeg", [
      "-i", filePath,
      "-af", "silencedetect=noise=-30dB:d=0.5",
      "-f", "null",
      "-"
    ]);
    
    ffmpeg.stderr.on("data", (data) => {
      const output = data.toString();
      
      // Parse silence start
      const startMatches = output.match(/silence_start: (\d+(\.\d+)?)/g);
      if (startMatches) {
        for (const match of startMatches) {
          const start = parseFloat(match.split(": ")[1]);
          silenceRanges.push({ start, end: 0, duration: 0 });
        }
      }
      
      // Parse silence end
      const endMatches = output.match(/silence_end: (\d+(\.\d+)?) \| silence_duration: (\d+(\.\d+)?)/g);
      if (endMatches) {
        for (const match of endMatches) {
          const parts = match.split(/[: |]+/);
          const end = parseFloat(parts[1]);
          const duration = parseFloat(parts[3]);
          
          // Find the corresponding start entry and update it
          const lastIncomplete = silenceRanges.findIndex(range => range.end === 0);
          if (lastIncomplete !== -1) {
            silenceRanges[lastIncomplete].end = end;
            silenceRanges[lastIncomplete].duration = duration;
          }
        }
      }
    });
    
    ffmpeg.on("close", (code) => {
      if (code === 0) {
        resolve(silenceRanges);
      } else {
        reject(new Error(`FFmpeg exited with code ${code}`));
      }
    });
  });
}

// Helper function to download from S3
async function downloadFromS3(bucket: string, key: string, filePath: string): Promise<void> {
  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  const response = await s3.send(command);
  
  const writeStream = fs.createWriteStream(filePath);
  response.Body?.pipe(writeStream);
  
  return new Promise((resolve, reject) => {
    writeStream.on("finish", resolve);
    writeStream.on("error", reject);
  });
}

// Helper function to upload JSON to S3
async function uploadJsonToS3(bucket: string, key: string, data: any): Promise<void> {
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: JSON.stringify(data),
    ContentType: "application/json"
  });
  
  await s3.send(command);
}