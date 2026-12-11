import { Router } from "express";
import { z } from "zod";
import bcrypt from 'bcrypt';
import Jwt from "jsonwebtoken";
import User from "../models/User.js";

const router: Router = Router();
const BCRYPT_COST = 12;
const { JWT_SECRET, JWT_ISSUER, JWT_AUDIENCE } = process.env;
const DUMMY_HASH = await bcrypt.hash("dummy-password-for-timing", BCRYPT_COST);

if (!JWT_SECRET || !JWT_ISSUER || !JWT_AUDIENCE) {
    throw new Error("JWT_SECRET, JWT_ISSUER and JWT_AUDIENCE must be configured");
}

const createToken = (userId: string) =>
    Jwt.sign({ sub: userId }, JWT_SECRET, {
        expiresIn: "24h",
        algorithm: "HS512",
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
    });

const emailSchema = z.string().trim().toLowerCase().email().max(254);

const registerSchema = z.object({
    name: z.string().trim().min(1).max(100),
    email: emailSchema,
    password: z.string().min(8).max(128),
});

const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1).max(128),
});

// Register Route
/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Create a new account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name:
 *                 type: string
 *                 maxLength: 100
 *                 example: Mihir
 *               email:
 *                 type: string
 *                 format: email
 *                 maxLength: 254
 *                 example: user@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 maxLength: 128
 *                 example: MyStrongPassword123
 *     responses:
 *       201:
 *         description: Registration successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Invalid name, email or password
 *       409:
 *         description: Email is already registered
 *       429:
 *         description: Too many requests
 *       500:
 *         description: Unable to register user
 */
router.post("/register", async (req, res) => {
    try {
        const parsed = registerSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                message: "Provide a name, a valid email and a password of 8 to 128 characters",
            });
        }

        const { name, email, password } = parsed.data;

        const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

        let user;
        try {
            user = await User.create({ name, email, passwordHash });
        } catch (error: any) {
            // Unique index on email caught a duplicate (also covers the race condition)
            if (error?.code === 11000) {
                return res.status(409).json({ message: "Email is already registered" });
            }
            throw error;
        }

        const token = createToken(user.id);

        return res.status(201).json({
            message: "Registration successful",
            data: {
                token,
                user: { id: user.id, name: user.name, email: user.email },
            },
        });
    } catch (error) {
        console.error("Registration error:", error);
        return res.status(500).json({ message: "Unable to register user" });
    }
});

//Login route
/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Log in with email and password
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: MyStrongPassword123
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Email and password are required
 *       401:
 *         description: Invalid credentials
 *       429:
 *         description: Too many login attempts
 *       500:
 *         description: Unable to login
 */
router.post("/login", async (req, res) => {
    try {
        const parsed = loginSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const { email, password } = parsed.data;

        // "+passwordHash" is needed only if the schema uses select: false
        const user = await User.findOne({ email }).select("+passwordHash");

        // Always run a compare so response time doesn't reveal whether the email exists
        const hash = user?.passwordHash ?? DUMMY_HASH;
        const passwordMatch = await bcrypt.compare(password, hash);

        if (!user || !passwordMatch) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const token = createToken(user.id);

        return res.status(200).json({
            message: "Login success",
            data: {
                token,
                user: { id: user.id, name: user.name, email: user.email },
            },
        });
    } catch (error) {
        // Log the error only, never req.body (it contains the password)
        console.error("Login error:", error);
        return res.status(500).json({ message: "Unable to login" });
    }
});

export default router;