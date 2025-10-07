import { Queue } from "bullmq";
import IORedis from "ioredis";

export const redisConnection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379");

export function createQueue(name: string) {
  return new Queue(name, { connection: redisConnection });
}