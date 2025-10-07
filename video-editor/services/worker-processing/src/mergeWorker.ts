import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { logger } from "../../../libs/utils/logger";
import { silenceJobsQueue } from "../../api-gateway/src/queue";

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

// Process video chunks
export async function processVideo(fileId: string, totalChunks: number): Promise<string> {
  const tempDir = path.join(__dirname, "../temp");
  const bucket = process.env.MINIO_BUCKET || "videos";
  
  // Create temp directory if it doesn't exist
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  
  try {
    // Download all chunks
    for (let i = 0; i < totalChunks; i++) {
      const key = `uploads/${fileId}.part${i}`;
      const filePath = path.join(tempDir, `${fileId}.part${i}`);
      
      await downloadFromS3(bucket, key, filePath);
    }
    
    // Merge chunks using FFmpeg
    const outputPath = path.join(tempDir, `${fileId}.mp4`);
    const mergeListPath = path.join(tempDir, `${fileId}_list.txt`);
    
    // Create merge list file
    let mergeListContent = "";
    for (let i = 0; i < totalChunks; i++) {
      mergeListContent += `file '${fileId}.part${i}'\n`;
    }
    fs.writeFileSync(mergeListPath, mergeListContent);
    
    // Execute FFmpeg command
    await new Promise<void>((resolve, reject) => {
      const ffmpeg = spawn("ffmpeg", [
        "-f", "concat",
        "-safe", "0",
        "-i", mergeListPath,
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
    
    // Upload merged file to S3
    const mergedKey = `merged/${fileId}.mp4`;
    await uploadToS3(bucket, mergedKey, outputPath);
    
    // Queue silence detection job
    await silenceJobsQueue.add("detect-silence", { fileId });
    
    // Clean up temp files
    for (let i = 0; i < totalChunks; i++) {
      fs.unlinkSync(path.join(tempDir, `${fileId}.part${i}`));
    }
    fs.unlinkSync(mergeListPath);
    fs.unlinkSync(outputPath);
    
    return mergedKey;
  } catch (error) {
    logger.error(`Error processing video: ${fileId}`, error);
    throw error;
  }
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

// Helper function to upload to S3
async function uploadToS3(bucket: string, key: string, filePath: string): Promise<void> {
  const fileContent = fs.readFileSync(filePath);
  
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: fileContent
  });
  
  await s3.send(command);
}

// Import missing PutObjectCommand
import { PutObjectCommand } from "@aws-sdk/client-s3";