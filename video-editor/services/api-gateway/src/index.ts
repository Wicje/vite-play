import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import uploadRoutes from "./routes/upload";
import statusRoutes from "./routes/status";
import { logger } from "../../../libs/utils/logger";

// Load environment variables
dotenv.config();

// Initialize express app
const app = express();
app.use(express.json());
app.use(cors());

// Routes
app.use("/api", uploadRoutes);
app.use("/api", statusRoutes);

// Health check endpoint
app.get("/health", (req: express.Request, res: express.Response) => {
  res.status(200).json({ status: "ok" });
});

// Start server
const port = process.env.API_GATEWAY_PORT || 4000;
app.listen(port, () => {
  logger.info(`API Gateway running on port ${port}`);
});