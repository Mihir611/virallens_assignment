import type { RequestHandler } from "express";
import User from "../models/User.js";
import jwt from "jsonwebtoken";

export const authenticate: RequestHandler = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            res.status(401).json({ message: "Authentication token is missing" });
            return;
        }

        const token = authHeader.slice(7).trim();
        if (!token) {
            res.status(401).json({ message: "Invalid authentication token" });
            return;
        }

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error("JWT_SECRET is not configured");
        }

        const payload = jwt.verify(token, secret, {
            algorithms: ["HS512"],
            issuer: process.env.JWT_ISSUER,
            audience: process.env.JWT_AUDIENCE,
        });

        if (typeof payload === "string" || !payload.sub) {
            res.status(401).json({ message: "Invalid authentication token" });
            return;
        }

        const exists = await User.exists({ _id: payload.sub });
        if (!exists) {
            res.status(401).json({ message: "Invalid authentication token" });
            return;
        }

        req.userId = payload.sub;
        next();
    } catch {
        res.status(401).json({ message: "Invalid or expired authentication token" });
    }
}