import limiter, { rateLimit } from "express-rate-limit";

export const apiLimiter = limiter({
    windowMs: 15 * 60 * 1000, //15 minute
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: { status: 429, error: 'Too many requests, please try again' }
});

// Login: only failed attempts count
export const authLimiter = limiter({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: { status: 429, error: "Too many login attempts, please try again later." },
});

// Register: separate counter, so it doesn't use up the login budget
export const registerLimiter = limiter({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: { status: 429, error: "Too many registration attempts, please try again later." },
});

// Chat: seperate counter
export const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message: { status: 429, error: "Too many questions, please slow down." },
})