import { createPresignedUrl } from "../../../libs/utils/storage";
import { logger } from "../../../libs/utils/logger";

export async function generatePresignedUrls(fileId: string, totalChunks: number): Promise<{ index: number; url: string }[]> {
  const bucket = process.env.MINIO_BUCKET || "videos";
  const urls = [];

  try {
    for (let i = 0; i < totalChunks; i++) {
      const key = `uploads/${fileId}.part${i}`;
      const url = await createPresignedUrl(bucket, key);
      urls.push({ index: i, url });
    }
    return urls;
  } catch (error) {
    logger.error("Failed to generate presigned URLs", error);
    throw error;
  }
}