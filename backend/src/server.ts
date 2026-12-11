import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import swaggerUi from "swagger-ui-express";
import { apiLimiter, authLimiter, chatLimiter, registerLimiter } from "./middleware/rate_limit.js";
import { connectDB } from "./db.js";
import { swaggerSpec } from "./swagger.js";
import authRoutes from "./routes/auth.js";
import documentRoutes from "./routes/document.js";
import chatRoutes from "./routes/chat.js";

const app = express();
app.set('trust proxy', 1);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use("/api", apiLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/chat", chatLimiter);
app.use("/api/auth/register", registerLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/chat", chatRoutes);
/**
 * @swagger
 * /health:
 *   get:
 *     summary: Check server and database health
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Server and database are healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: Healthy
 *                 database:
 *                   type: string
 *                   example: MongoDB
 *                 uptime:
 *                   type: number
 *                   example: 123.45
 *                 timestamp:
 *                   type: string
 *                   example: 2026-12-10T10:00:00.000Z
 *       503:
 *         description: Database is disconnected
 *       500:
 *         description: Health check failed
 */
app.get("/health", (req, res) => {
    try {
        const dbConnected = mongoose.connection.readyState === 1;

        if (dbConnected) {
            return res.status(200).json({
                status: "Healthy",
                database: "MongoDB",
                uptime: process.uptime(),
                timestamp: new Date().toISOString(),
            })
        }

        return res.status(503).json({
            status: "Unhealthy",
            database: "Disconnected",
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        return res.status(500).json({
            status: "Error",
            message: "Health check failed",
            timestamp: new Date().toISOString(),
        });
    }
});

const PORT = process.env.PORT || 4000;

async function startServer() {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`)
        });
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
}

startServer();