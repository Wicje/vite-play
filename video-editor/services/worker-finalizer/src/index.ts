import { Worker } from "bullmq";
import { redisConnection } from "../../../libs/utils/queue";
import { logger } from "../../../libs/utils/logger";
import dotenv from "dotenv";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import { SilenceRange } from "../../../libs/types";

// Load environment variables
dotenv.config();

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

// Create worker
const worker = new Worker(
  "finalize-jobs",
  async (job) => {
    logger.info(`Processing finalize job: ${job.id}`, job.data);
    
    const { fileId } = job.data;
    const tempDir = path.join(__dirname, "../temp");
    const bucket = process.env.MINIO_BUCKET || "videos";
    
    // Create temp directory if it doesn't exist
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    
    try {
      // Download merged video
      const videoKey = `merged/${fileId}.mp4`;
      const videoPath = path.join(tempDir, `${fileId}.mp4`);
      await downloadFromS3(bucket, videoKey, videoPath);
      
      // Download silence data
      const silenceKey = `silence/${fileId}.json`;
      const silenceData = await downloadJsonFromS3(bucket, silenceKey);
      
      // Download transcript
      const transcriptKey = `transcripts/${fileId}.txt`;
      const transcript = await downloadTextFromS3(bucket, transcriptKey);
      
      // Process final video (remove silence)
      const finalVideoPath = path.join(tempDir, `${fileId}_final.mp4`);
      await removesilenceAndProcess(videoPath, finalVideoPath, silenceData);
      
      // Generate subtitles
      const subtitlesPath = path.join(tempDir, `${fileId}.vtt`);
      generateSubtitles(transcript, subtitlesPath);
      
      // Upload final video and subtitles
      const finalVideoKey = `final/${fileId}.mp4`;
      const finalSubtitlesKey = `final/${fileId}.vtt`;
      
      await uploadFileToS3(bucket, finalVideoKey, finalVideoPath);
      await uploadFileToS3(bucket, finalSubtitlesKey, subtitlesPath);
      
      // Clean up
      fs.unlinkSync(videoPath);
      fs.unlinkSync(finalVideoPath);
      fs.unlinkSync(subtitlesPath);
      
      return { 
        status: "success", 
        finalVideoKey, 
        finalSubtitlesKey 
      };
    } catch (error) {
      logger.error(`Error finalizing video: ${job.id}`, error);
      throw error;
    }
  },
  { connection: redisConnection }
);

// Remove silence and process video
async function removesilenceAndProcess(inputPath: string, outputPath: string, silenceRanges: SilenceRange[]): Promise<void> {
  // For simplicity, we'll just copy the original video
  // In a real implementation, you would use FFmpeg to cut out silence segments
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn("ffmpeg", [
      "-i", inputPath,
      "-c", "copy",
      outputPath
    ]);
    
    ffmpeg.stderr.on("data", (data) => {
      logger.debug(`FFmpeg: ${data}`);
    });
    
    ffmpeg.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg exited with code ${code}`));
      }
    });
  });
}

// Generate VTT subtitles
function generateSubtitles(transcript: string, outputPath: string): void {
  const vttContent = `WEBVTT

00:00:00.000 --> 00:01:00.000
${transcript}`;
  
  fs.writeFileSync(outputPath, vttContent);
}

// Helper functions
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

async function downloadJsonFromS3(bucket: string, key: string): Promise<any> {
  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  const response = await s3.send(command);
  const content = await response.Body?.transformToString();
  return JSON.parse(content || "[]");
}

async function downloadTextFromS3(bucket: string, key: string): Promise<string> {
  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  const response = await s3.send(command);
  return await response.Body?.transformToString() || "";
}

async function uploadFileToS3(bucket: string, key: string, filePath: string): Promise<void> {
  const fileContent = fs.readFileSync(filePath);
  
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: fileContent
  });
  
  await s3.send(command);
}

// Handle worker events
worker.on("completed", (job) => {
  logger.info(`Job ${job.id} completed successfully`);
});

worker.on("failed", (job, error) => {
  logger.error(`Job ${job?.id} failed`, error);
});

logger.info("Finalizer worker started");