
require("dotenv").config();

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const express = require("express");
const path = require("path");
const db = require("./db");
const { requireAuth, requireAdmin } = require("./authMiddleware");
const { rateLimit } = require("express-rate-limit");

const app = express();

// ==========================================
// 1. BASIC MIDDLEWARE
// ==========================================

app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));

// ==========================================
// 2. ERROR HANDLING HELPERS
// ==========================================

class AppError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
    }
}

function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}

// Trim strings and enforce field length limits.
function getText(body, field, maxLength, required = true) {
    const value = body?.[field];

    if (value === undefined || value === null) {
        if (!required) return "";
        throw new AppError(`${field} is required.`);
    }

    if (typeof value !== "string") {
        throw new AppError(`${field} must be text.`);
    }

    const cleaned = value.trim();

    if (required && !cleaned) {
        throw new AppError(`${field} is required.`);
    }

    if (cleaned.length > maxLength) {
        throw new AppError(
            `${field} must not exceed ${maxLength} characters.`
        );
    }

    return cleaned;
}

// Passwords are deliberately NOT trimmed.
function getPassword(body, required = true) {
    const password = body?.password;

    if (password === undefined || password === null) {
        if (!required) return "";
        throw new AppError("Password is required.");
    }

    if (typeof password !== "string") {
        throw new AppError("Password must be text.");
    }

    if (required && !password.length) {
        throw new AppError("Password is required.");
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
        throw new AppError("Password must not exceed 72 bytes.");
    }

    return password;
}

function validateEmail(email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new AppError("Please enter a valid email address.");
    }

    return email;
}

// ==========================================
// 3. LOGIN RATE LIMITER
// ==========================================

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: (req, res) => {
        res.status(429).json({
            error: "Too many login attempts. Please try again after 15 minutes."
        });
    }
});

// ==========================================
// 4. TEST API
// ==========================================

app.get("/api/test", (req, res) => {
    res.send("API is working!");
});

// ==========================================
// 5. GET ALL DISHES
// ==========================================

app.get("/api/dishes", asyncHandler((req, res) => {
    const dishes = db.prepare("SELECT * FROM dishes").all();
    res.json(dishes);
}));

// ==========================================
// 6. CREATE BOOKING
// ==========================================

app.post("/api/bookings", requireAuth, asyncHandler((req, res) => {
    const date = getText(req.body, "date", 10);
    const time = getText(req.body, "time", 5);
    const dining = getText(req.body, "dining", 30, false);
    const requests = getText(req.body, "requests", 500, false);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new AppError("Please provide a valid date.");
    }

    const [year, month, day] = date.split("-").map(Number);
    const bookingDate = new Date(year, month - 1, day);

    if (
        bookingDate.getFullYear() !== year ||
        bookingDate.getMonth() !== month - 1 ||
        bookingDate.getDate() !== day
    ) {
        throw new AppError("Please provide a valid date.");
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (bookingDate < today) {
        throw new AppError("Booking date cannot be in the past.");
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        throw new AppError("Please provide a valid time.");
    }

    const [hours, minutes] = time.split(":").map(Number);
    const totalMinutes = hours * 60 + minutes;

    if (totalMinutes < 720 || totalMinutes > 1380) {
        throw new AppError(
            "Booking time must be between 12:00 and 23:00."
        );
    }

    const guestCount = Number(req.body?.guests);

    if (
        req.body?.guests === undefined ||
        req.body.guests === "" ||
        !Number.isInteger(guestCount) ||
        guestCount < 1 ||
        guestCount > 20
    ) {
        throw new AppError("Guests must be between 1 and 20.");
    }

    const result = db.prepare(`
        INSERT INTO bookings
        (user_id, date, time, guests, dining, requests)
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(
        req.user.id,
        date,
        time,
        guestCount,
        dining || null,
        requests || null
    );

    res.status(201).json({
        message: "Booking created successfully!",
        bookingId: result.lastInsertRowid
    });
}));

// ==========================================
// 7. CONTACT MESSAGES
// ==========================================

app.post("/api/messages", asyncHandler((req, res) => {
    const name = getText(req.body, "name", 80);
    const email = getText(req.body, "email", 254).toLowerCase();
    const message = getText(req.body, "message", 1000);

    validateEmail(email);

    const result = db.prepare(`
        INSERT INTO messages (name, email, message)
        VALUES (?, ?, ?)
    `).run(name, email, message);

    res.status(201).json({
        message: "Your message has been sent successfully!",
        messageId: result.lastInsertRowid
    });
}));

// ==========================================
// 8. NEWSLETTER SUBSCRIPTION
// ==========================================

app.post("/api/subscribe", asyncHandler((req, res) => {
    const email = getText(req.body, "email", 254).toLowerCase();

    validateEmail(email);

    try {
        db.prepare(`
            INSERT INTO subscribers (email)
            VALUES (?)
        `).run(email);

        res.status(201).json({
            message: "Successfully subscribed!"
        });

    } catch (error) {
        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
            return res.status(200).json({
                message: "You are already subscribed!"
            });
        }

        throw error;
    }
}));

// ==========================================
// 9. USER REGISTRATION
// ==========================================

app.post("/api/auth/register", asyncHandler(async (req, res) => {
    const fullname = getText(req.body, "fullname", 80);
    const email = getText(req.body, "email", 254).toLowerCase();
    const password = getPassword(req.body);

    if (fullname.length < 2) {
        throw new AppError(
            "Full name must contain at least 2 characters."
        );
    }

    if (password.length < 8) {
        throw new AppError(
            "Password must be at least 8 characters."
        );
    }

    validateEmail(email);

    const existingUser = db.prepare(
        "SELECT id FROM users WHERE email = ?"
    ).get(email);

    if (existingUser) {
        throw new AppError("Email is already registered.", 409);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = db.prepare(`
        INSERT INTO users (fullname, email, password_hash)
        VALUES (?, ?, ?)
    `).run(fullname, email, hashedPassword);

    res.status(201).json({
        message: "Registration successful!",
        userId: result.lastInsertRowid
    });
}));

// ==========================================
// 10. USER LOGIN
// ==========================================

app.post(
    "/api/auth/login",
    loginLimiter,
    asyncHandler(async (req, res) => {
        const email = getText(req.body, "email", 254).toLowerCase();
        const password = getPassword(req.body);

        validateEmail(email);

        const user = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        ).get(email);

        if (!user) {
            throw new AppError("Invalid email or password.", 401);
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            throw new AppError("Invalid email or password.", 401);
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is missing from .env");
        }

        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1h"
            }
        );

        res.json({
            message: "Login successful!",
            token,
            user: {
                id: user.id,
                fullname: user.fullname,
                email: user.email,
                role: user.role
            }
        });
    })
);

// ==========================================
// 11. ADMIN BOOKINGS
// ==========================================

app.get(
    "/api/admin/bookings",
    requireAuth,
    requireAdmin,
    asyncHandler((req, res) => {
        const bookings = db.prepare(`
            SELECT
                bookings.id,
                bookings.user_id,
                users.fullname,
                users.email,
                bookings.date,
                bookings.time,
                bookings.guests,
                bookings.dining,
                bookings.requests
            FROM bookings
            LEFT JOIN users
            ON bookings.user_id = users.id
            ORDER BY bookings.id DESC
        `).all();

        res.json(bookings);
    })
);

// ==========================================
// 12. ADMIN MESSAGES
// ==========================================

app.get(
    "/api/admin/messages",
    requireAuth,
    requireAdmin,
    asyncHandler((req, res) => {
        const messages = db.prepare(`
            SELECT *
            FROM messages
            ORDER BY id DESC
        `).all();

        res.json(messages);
    })
);

// ==========================================
// 13. SERVE FRONTEND
// ==========================================

app.use(express.static(path.join(__dirname, "../public")));

// ==========================================
// 14. NOT FOUND HANDLER
// ==========================================

app.use((req, res, next) => {
    next(new AppError("Route not found.", 404));
});

// ==========================================
// 15. CENTRAL ERROR HANDLING MIDDLEWARE
// ==========================================

app.use((error, req, res, next) => {
    console.error("Server error:", error);

    if (res.headersSent) {
        return next(error);
    }

    const statusCode = error.statusCode ||
        (error.type === "entity.parse.failed" ? 400 :
        error.type === "entity.too.large" ? 413 : 500);

    const message = statusCode === 500
        ? "Something went wrong. Please try again."
        : error.message;

    res.status(statusCode).json({
        error: message
    });
});

// ==========================================
// 16. START SERVER
// ==========================================

app.listen(3000, () => {
    console.log("Server running at http://localhost:3000");
});
