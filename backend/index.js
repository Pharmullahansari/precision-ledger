const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const querystring = require("querystring");
const https = require("https");
require("dotenv").config();

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));

// Serve uploaded images
app.use("/uploads", express.static("uploads"));

const JWT_SECRET = process.env.JWT_SECRET || "precision_ledger_secret_2024";

const pool = new Pool({
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "precision_ledger_db",
  password: process.env.DB_PASSWORD || "root123",
  port: process.env.DB_PORT || 5432,
});

// Test database connection
pool.connect((err, client, release) => {
  if (err) {
    return console.error("❌ Error connecting to the database:", err.stack);
  }
  console.log("✅ Connected to PostgreSQL database");
  release();
});

const ensureUserScopedColumns = async () => {
  try {
    await pool.query(`
      ALTER TABLE categories ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE customers ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE products ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;

      CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id);
      CREATE INDEX IF NOT EXISTS idx_suppliers_user_id ON suppliers(user_id);
      CREATE INDEX IF NOT EXISTS idx_customers_user_id ON customers(user_id);
      CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
      
      -- Add items column to suppliers table for storing supplier items as JSON
      ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb;
      
      -- Add items column to customers table for storing customer items as JSON
      ALTER TABLE customers ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb;
      
      -- Add date column to suppliers table
      ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS date DATE;
      
      -- Add category column to suppliers table
      ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS category VARCHAR(100);
    `);
    console.log("✅ User scoped columns ensured");
  } catch (err) {
    console.error("❌ Failed to ensure user scoped columns:", err.message);
  }
};

ensureUserScopedColumns();

const ensureUserRoleColumn = async () => {
  try {
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'admin';
      UPDATE users SET role = 'admin' WHERE role IS NULL;
      
      ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
      CREATE INDEX IF NOT EXISTS idx_users_parent_user_id ON users(parent_user_id);
      
      ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active';
      UPDATE users SET status = 'active' WHERE status IS NULL;
    `);
    console.log("✅ User role, parent_user_id, and status columns ensured");
  } catch (err) {
    console.error("❌ Failed to ensure user role column:", err.message);
  }
};

ensureUserRoleColumn();

// Ensure invoices table exists
const ensureInvoicesTable = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        invoice_no VARCHAR(100) UNIQUE,
        bill_date DATE,
        customer_name TEXT,
        customer_phone VARCHAR(50),
        customer_email VARCHAR(200),
        supplier_name TEXT,
        items JSONB DEFAULT '[]'::jsonb,
        tax_percent NUMERIC DEFAULT 0,
        discount_percent NUMERIC DEFAULT 0,
        subtotal NUMERIC DEFAULT 0,
        tax_amount NUMERIC DEFAULT 0,
        discount_amount NUMERIC DEFAULT 0,
        grand_total NUMERIC DEFAULT 0,
        status VARCHAR(50) DEFAULT 'final',
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("✅ Invoices table ensured");
  } catch (err) {
    console.error("❌ Failed to ensure invoices table:", err.message);
  }
};

ensureInvoicesTable();

// ═══════════════════════════════════════════════════════════════
// MIDDLEWARE - Authentication
// ═══════════════════════════════════════════════════════════════
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Access token required ❌" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const userResult = await pool.query(
      "SELECT id, email, role, parent_user_id FROM users WHERE id = $1 LIMIT 1",
      [decoded.id],
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ message: "User account not found ❌" });
    }

    const dbUser = userResult.rows[0];
    const normalizedRole = dbUser.role === "user" ? "user" : "admin";

    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      role: normalizedRole,
      parent_user_id: dbUser.parent_user_id,
      shop_owner_id: dbUser.parent_user_id || dbUser.id,
    };
    next();
  } catch (err) {
    return res.status(403).json({ message: "Invalid or expired token ❌" });
  }
};

// Admin authorization middleware
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required ❌" });
  }
  next();
};

// Helper function to get the shop owner's user_id (admin or parent admin if team member)
const getShopOwnerId = (user) => {
  return (
    user.shop_owner_id || (user.parent_user_id ? user.parent_user_id : user.id)
  );
};

// ═══════════════════════════════════════════════════════════════
// FILE UPLOAD CONFIGURATION
// ═══════════════════════════════════════════════════════════════
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "uploads/products";
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(
      path.extname(file.originalname).toLowerCase(),
    );
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only image files are allowed (jpeg, jpg, png, gif, webp)"));
    }
  },
});

// Profile Picture Upload Configuration
const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "uploads/profiles";
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `profile-${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const profileUpload = multer({
  storage: profileStorage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit for profile pics
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(
      path.extname(file.originalname).toLowerCase(),
    );
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only image files are allowed (jpeg, jpg, png, gif, webp)"));
    }
  },
});

// ═══════════════════════════════════════════════════════════════
// HEALTH CHECK
// ═══════════════════════════════════════════════════════════════
app.get("/", (req, res) => {
  res.send("Precision Ledger API is running ✅");
});

// ═══════════════════════════════════════════════════════════════
// AUTH ROUTES
// ═══════════════════════════════════════════════════════════════

const GOOGLE_CLIENT_ID =
  process.env.GOOGLE_CLIENT_ID || "YOUR_GOOGLE_CLIENT_ID";
const GOOGLE_CLIENT_SECRET =
  process.env.GOOGLE_CLIENT_SECRET || "YOUR_GOOGLE_CLIENT_SECRET";
const GOOGLE_REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI ||
  `${process.env.BACKEND_URL || "http://localhost:3000"}/auth/google/callback`;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

app.get("/auth/google", (req, res) => {
  const params = querystring.stringify({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "consent",
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

function exchangeCodeForTokens(code) {
  return new Promise((resolve, reject) => {
    const postData = querystring.stringify({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: GOOGLE_REDIRECT_URI,
      grant_type: "authorization_code",
    });

    const options = {
      hostname: "oauth2.googleapis.com",
      path: "/token",
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(postData),
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          resolve(parsed);
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on("error", reject);
    req.write(postData);
    req.end();
  });
}

function getUserInfo(access_token) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "www.googleapis.com",
      path: `/oauth2/v3/userinfo?access_token=${access_token}`,
      method: "GET",
    };
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          resolve(parsed);
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on("error", reject);
    req.end();
  });
}

app.get("/auth/google/callback", async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send("Missing code");
  try {
    const tokens = await exchangeCodeForTokens(code);
    const userinfo = await getUserInfo(tokens.access_token);
    if (!userinfo || !userinfo.email)
      return res.status(400).send("Failed to get user info from Google");

    // Find or create user
    let userResult = await pool.query("SELECT * FROM users WHERE email = $1", [
      userinfo.email.toLowerCase(),
    ]);
    let user;
    if (userResult.rows.length === 0) {
      const hashed = await bcrypt.hash(
        Math.random().toString(36).slice(-8),
        10,
      );
      const insert = await pool.query(
        "INSERT INTO users (name, shopname, email, password, role, profile_pic) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
        [
          userinfo.name || userinfo.email,
          "Google Shop",
          userinfo.email.toLowerCase(),
          hashed,
          "admin",
          userinfo.picture || null,
        ],
      );
      user = insert.rows[0];
    } else {
      user = userResult.rows[0];
    }

    const normalizedRole = user.role === "user" ? "user" : "admin";
    const shopOwnerId = user.parent_user_id || user.id;
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: normalizedRole,
        parent_user_id: user.parent_user_id,
        shop_owner_id: shopOwnerId,
      },
      JWT_SECRET,
      { expiresIn: "7d" },
    );

    // Redirect back to frontend with token
    res.redirect(`${FRONTEND_URL}/?google_token=${token}`);
  } catch (err) {
    console.error("Google OAuth error", err);
    res.status(500).send("Authentication failed");
  }
});

// ─── REGISTER ────────────────────────────────────────────────
// Frontend sends: { fullName, shopName, email, password, confirmPassword }
// We map them to DB column names: name, shopname, password
app.post("/Register", async (req, res) => {
  // ✅ Accept both camelCase (from frontend) and lowercase (direct API calls)
  const {
    fullName,
    shopName,
    confirmPassword, // camelCase from React frontend
    name,
    shopname,
    confirmpassword, // fallback lowercase
    role,
    email,
    password,
  } = req.body;

  // Normalize — prefer camelCase values if present
  const finalName = fullName || name;
  const finalShopname = shopName || shopname;
  const finalConfirmPass = confirmPassword || confirmpassword;
  const normalizedRole = role === "user" ? "user" : "admin";

  // ── Validation ──
  if (!finalName || !finalShopname || !email || !password || !finalConfirmPass)
    return res.status(400).json({ message: "All fields are required ❌" });

  if (password !== finalConfirmPass)
    return res.status(400).json({ message: "Passwords do not match ❌" });

  if (password.length < 6)
    return res
      .status(400)
      .json({ message: "Password must be at least 6 characters ❌" });

  try {
    // ✅ Check duplicate email in precision_ledger_db (your actual table)
    const existing = await pool.query("SELECT * FROM users WHERE email = $1", [
      email.toLowerCase(),
    ]);

    if (existing.rows.length > 0)
      return res.status(409).json({ message: "Email already registered ❌" });

    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query(
      "INSERT INTO users (name, shopname, email, password, role) VALUES ($1, $2, $3, $4, $5)",
      [
        finalName,
        finalShopname,
        email.toLowerCase(),
        hashedPassword,
        normalizedRole,
      ],
    );

    console.log(`✅ Registered: ${email}`);
    res.status(201).json({ message: "User registered successfully ✅" });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ message: "Database error ❌" });
  }
});

// ─── LOGIN ───────────────────────────────────────────────────
app.post("/Login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res
      .status(400)
      .json({ message: "Email and password are required ❌" });

  try {
    const result = await pool.query("SELECT * FROM users WHERE email = $1", [
      email.toLowerCase(),
    ]);

    if (result.rows.length === 0)
      return res.status(401).json({ message: "Invalid email or password ❌" });

    const user = result.rows[0];
    const match = await bcrypt.compare(
      password,
      user.password_hash || user.password,
    );

    if (!match)
      return res.status(401).json({ message: "Invalid email or password ❌" });

    if (user.status === "inactive") {
      return res.status(403).json({ message: "Account disabled. Please contact your administrator. ❌" });
    }

    const normalizedRole = user.role === "user" ? "user" : "admin";

    const shopOwnerId = user.parent_user_id || user.id;
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: normalizedRole,
        parent_user_id: user.parent_user_id,
        shop_owner_id: shopOwnerId,
      },
      JWT_SECRET,
      {
        expiresIn: "7d",
      },
    );

    console.log(`✅ Login: ${email}`);

    // Use email as fallback display name
    const displayName = user.name || user.email;
    const profilePicUrl = user.profile_pic || null;

    res.json({
      message: "Login successful ✅",
      token,
      user: {
        id: user.id,
        username: displayName,
        name: displayName, // For compatibility with Header component
        full_name: displayName,
        shopname: user.shopname,
        email: user.email,
        role: normalizedRole,
        parent_user_id: user.parent_user_id || null,
        shop_owner_id: shopOwnerId,
        profile_pic_url: profilePicUrl,
        profile_pic: profilePicUrl, // For backward compatibility
        profilePicture: profilePicUrl, // For Header component compatibility
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Database error ❌" });
  }
});

// Change password
app.put("/api/change-password", authenticateToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  if (!currentPassword || !newPassword) {
    return res
      .status(400)
      .json({ message: "Current and new password are required ❌" });
  }

  if (newPassword.length < 6) {
    return res
      .status(400)
      .json({ message: "New password must be at least 6 characters ❌" });
  }

  try {
    // Get user's current password hash
    const result = await pool.query(
      "SELECT password FROM users WHERE id = $1",
      [userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found ❌" });
    }

    const user = result.rows[0];

    // Verify current password
    const match = await bcrypt.compare(currentPassword, user.password);

    if (!match) {
      return res
        .status(401)
        .json({ message: "Current password is incorrect ❌" });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password in database
    await pool.query("UPDATE users SET password = $1 WHERE id = $2", [
      hashedPassword,
      userId,
    ]);

    console.log(`✅ Password changed for user ID: ${userId}`);
    res.json({ message: "Password changed successfully ✅" });
  } catch (err) {
    console.error("Password change error:", err);
    res.status(500).json({ message: "Failed to change password ❌" });
  }
});

// Upload profile picture
app.post(
  "/api/upload-profile-pic",
  authenticateToken,
  profileUpload.single("profilePic"),
  async (req, res) => {
    try {
      console.log("=== PROFILE UPLOAD DEBUG ===");
      console.log("User:", req.user);
      console.log("File:", req.file);

      if (!req.file) {
        console.log("❌ No file uploaded");
        return res.status(400).json({ message: "No file uploaded ❌" });
      }

      const userId = req.user.id;
      const profilePicPath = `/uploads/profiles/${req.file.filename}`;

      console.log(`📁 Profile pic path: ${profilePicPath}`);
      console.log(`👤 Updating user ID: ${userId}`);

      // First, ensure profile_pic column exists, if not add it
      try {
        await pool.query(
          "ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_pic TEXT",
        );
      } catch (err) {
        console.log("Profile column check:", err.message);
      }

      // Update user's profile picture in database
      const result = await pool.query(
        "UPDATE users SET profile_pic = $1 WHERE id = $2 RETURNING id, name, email, profile_pic",
        [profilePicPath, userId],
      );

      console.log(`📊 Query result:`, result.rows);

      if (result.rows.length === 0) {
        console.log("❌ No user found with ID:", userId);
        return res.status(404).json({ message: "User not found ❌" });
      }

      console.log(`✅ Profile picture uploaded for user ID: ${userId}`);

      const updatedUser = result.rows[0];
      const displayName = updatedUser.name || updatedUser.email;

      res.json({
        message: "Profile picture uploaded successfully ✅",
        profile_pic_url: profilePicPath,
        profilePicture: profilePicPath, // For frontend compatibility
        user: {
          ...updatedUser,
          name: displayName, // For Header component
          profilePicture: profilePicPath, // For Header component
          profile_pic_url: profilePicPath, // For backward compatibility
        },
      });
    } catch (err) {
      console.error("❌ Profile upload error details:");
      console.error("Error message:", err.message);
      console.error("Error code:", err.code);
      console.error("Error detail:", err.detail);
      console.error("Full error:", err);
      res.status(500).json({
        message: "Failed to upload profile picture ❌",
        error: err.message, // Include error message for debugging
      });
    }
  },
);

// Get current user profile
app.get("/api/profile", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      "SELECT id, name, shopname, email, profile_pic, created_at FROM users WHERE id = $1",
      [userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found ❌" });
    }

    // Send back data with both old and new field names for compatibility
    const user = result.rows[0];
    res.json({
      id: user.id,
      username: user.name,
      name: user.name, // For backward compatibility
      full_name: user.name,
      shopname: user.shopname,
      email: user.email,
      profile_pic_url: user.profile_pic,
      profile_pic: user.profile_pic, // For backward compatibility
      profilePicture: user.profile_pic,
      created_at: user.created_at,
    });
  } catch (err) {
    console.error("Profile fetch error:", err);
    res.status(500).json({ message: "Failed to fetch profile ❌" });
  }
});

// Update user profile
app.put("/api/profile", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { full_name, shopname, email } = req.body;

    // Validate input
    if (!full_name || !email) {
      return res
        .status(400)
        .json({ message: "Name and email are required ❌" });
    }

    // Update user profile
    const result = await pool.query(
      `UPDATE users 
       SET name = $1, shopname = $2, email = $3, updated_at = NOW()
       WHERE id = $4 
       RETURNING id, name, shopname, email, profile_pic`,
      [full_name, shopname, email, userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found ❌" });
    }

    const user = result.rows[0];
    res.json({
      message: "Profile updated successfully ✅",
      user: {
        id: user.id,
        username: user.name,
        name: user.name,
        full_name: user.name,
        shopname: user.shopname,
        email: user.email,
        profile_pic_url: user.profile_pic,
        profilePicture: user.profile_pic,
      },
    });
  } catch (err) {
    console.error("Profile update error:", err);
    res.status(500).json({
      message: "Failed to update profile ❌",
      error: err.message,
    });
  }
});

// Delete profile picture
app.delete("/api/profile-pic", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get current profile picture to delete file
    const userResult = await pool.query(
      "SELECT profile_pic FROM users WHERE id = $1",
      [userId],
    );

    if (userResult.rows.length > 0 && userResult.rows[0].profile_pic) {
      const picPath = userResult.rows[0].profile_pic;
      const fullPath = path.join(__dirname, picPath.replace(/^\//, ""));

      // Delete file if it exists
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        console.log(`🗑️ Deleted profile picture: ${fullPath}`);
      }
    }

    // Remove from database
    const result = await pool.query(
      `UPDATE users 
       SET profile_pic = NULL, updated_at = NOW()
       WHERE id = $1 
       RETURNING id, name, shopname, email`,
      [userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found ❌" });
    }

    res.json({
      message: "Profile picture removed successfully ✅",
      user: result.rows[0],
    });
  } catch (err) {
    console.error("Profile picture delete error:", err);
    res.status(500).json({
      message: "Failed to remove profile picture ❌",
      error: err.message,
    });
  }
});

// Debug endpoint to check database structure
app.get("/api/debug/users-table", authenticateToken, async (req, res) => {
  try {
    // Check if users table exists
    const tableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public'
        AND table_name = 'users'
      );
    `);

    // Get table structure
    const columns = await pool.query(`
      SELECT 
        column_name, 
        data_type, 
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = 'users'
      ORDER BY ordinal_position;
    `);

    // Get sample user data
    const sampleUsers = await pool.query(`
      SELECT id, username, email, profile_pic_url 
      FROM users 
      LIMIT 3;
    `);

    res.json({
      table_exists: tableExists.rows[0].exists,
      columns: columns.rows,
      sample_users: sampleUsers.rows,
      user_requesting: req.user,
    });
  } catch (err) {
    console.error("Debug endpoint error:", err);
    res.status(500).json({
      message: "Debug failed ❌",
      error: err.message,
    });
  }
});

// Simple database connection test (no auth required)
app.get("/api/test/db", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() as current_time");
    res.json({
      status: "✅ Database connected successfully",
      time: result.rows[0].current_time,
      database: "precision_ledger_db",
    });
  } catch (err) {
    console.error("Database test error:", err);
    res.status(500).json({
      status: "❌ Database connection failed",
      error: err.message,
    });
  }
});

// Test users table structure (no auth required)
app.get("/api/test/users-table", async (req, res) => {
  try {
    // Check if table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'users'
      );
    `);

    if (!tableCheck.rows[0].exists) {
      return res.json({
        status: "❌ Users table does not exist",
        exists: false,
        suggestion: "Run the database setup script",
      });
    }

    // Get table structure
    const columns = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'users'
      ORDER BY ordinal_position;
    `);

    // Count users
    const userCount = await pool.query("SELECT COUNT(*) FROM users");

    res.json({
      status: "✅ Users table exists",
      exists: true,
      columns: columns.rows,
      user_count: parseInt(userCount.rows[0].count),
      has_profile_pic_url: columns.rows.some(
        (col) => col.column_name === "profile_pic_url",
      ),
    });
  } catch (err) {
    console.error("Users table test error:", err);
    res.status(500).json({
      status: "❌ Users table test failed",
      error: err.message,
    });
  }
});

// ═══════════════════════════════════════════════════════════════
// CATEGORIES ROUTES
// ═══════════════════════════════════════════════════════════════

// Get all categories
app.get("/api/categories", authenticateToken, async (req, res) => {
  try {
    const shopOwnerId = getShopOwnerId(req.user);
    // Return categories for this shop plus global categories
    const result = await pool.query(
      "SELECT * FROM categories WHERE (user_id = $1 OR user_id IS NULL) ORDER BY name ASC",
      [shopOwnerId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching categories:", err);
    res.status(500).json({ message: "Failed to fetch categories ❌" });
  }
});

// Create category
app.post("/api/categories", authenticateToken, async (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ message: "Category name is required ❌" });
  }

  try {
    const result = await pool.query(
      "INSERT INTO categories (name, description, user_id) VALUES ($1, $2, $3) RETURNING *",
      [name, description || null, getShopOwnerId(req.user)],
    );
    console.log(`✅ Category created: ${name}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ message: "Category already exists ❌" });
    }
    console.error("Error creating category:", err);
    res.status(500).json({ message: "Failed to create category ❌" });
  }
});

// Update category
app.put("/api/categories/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;
  const shopOwnerId = getShopOwnerId(req.user);

  try {
    const result = await pool.query(
      "UPDATE categories SET name = $1, description = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND user_id = $4 RETURNING *",
      [name, description || null, id, shopOwnerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Category not found ❌" });
    }

    console.log(`✅ Category updated: ${name}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error updating category:", err);
    res.status(500).json({ message: "Failed to update category ❌" });
  }
});

// Delete category
app.delete("/api/categories/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);

  try {
    const result = await pool.query(
      "DELETE FROM categories WHERE id = $1 AND user_id = $2 RETURNING *",
      [id, shopOwnerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Category not found ❌" });
    }

    console.log(`✅ Category deleted: ${result.rows[0].name}`);
    res.json({ message: "Category deleted successfully ✅" });
  } catch (err) {
    console.error("Error deleting category:", err);
    res.status(500).json({ message: "Failed to delete category ❌" });
  }
});

// ═══════════════════════════════════════════════════════════════
// SUPPLIERS ROUTES
// ═══════════════════════════════════════════════════════════════

// Get all suppliers
app.get("/api/suppliers", authenticateToken, async (req, res) => {
  try {
    const shopOwnerId = getShopOwnerId(req.user);
    const result = await pool.query(
      "SELECT * FROM suppliers WHERE status = 'active' AND user_id = $1 ORDER BY name ASC",
      [shopOwnerId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching suppliers:", err);
    res.status(500).json({ message: "Failed to fetch suppliers ❌" });
  }
});

// Sync supplier items to products table
const syncSupplierItemsToProducts = async (
  supplierId,
  supplierName,
  category,
  items,
  userId,
  userRole,
) => {
  // Delete existing products from this supplier (to resync completely)
  await pool.query("DELETE FROM products WHERE supplier_id = $1", [supplierId]);

  if (items && Array.isArray(items) && items.length > 0) {
    for (const item of items) {
      if (item.item_name && item.item_name.trim()) {
        try {
          const qty = parseFloat(item.quantity) || 0;
          const amt = parseFloat(item.amount) || 0;
          const discount = parseFloat(item.discount) || 0;
          const gst = parseFloat(item.gst) || 0;
          // Calculate final price after discount and GST
          const subtotal = amt;
          const afterDiscount = subtotal - (subtotal * discount) / 100;
          const finalPrice = afterDiscount + (afterDiscount * gst) / 100;

          // Resolve per-item category (item.category falls back to supplier-level category if not provided)
          let itemResolvedCategoryId = null;
          try {
            const itemCategoryVal =
              item.category !== undefined && item.category !== null
                ? String(item.category).trim()
                : "";

            const fallbackCatVal =
              category !== undefined && category !== null
                ? String(category).trim()
                : "";
            const useVal =
              itemCategoryVal !== "" ? itemCategoryVal : fallbackCatVal;

            if (useVal !== "") {
              // If looks like id/uuid
              if (
                /^\d+$/.test(useVal) ||
                /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
                  useVal,
                )
              ) {
                try {
                  const idRes = await pool.query(
                    "SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL) LIMIT 1",
                    [useVal, userId],
                  );
                  if (idRes.rows.length > 0)
                    itemResolvedCategoryId = idRes.rows[0].id;
                } catch (idErr) {
                  console.error("Error checking item category by id:", idErr);
                }
              }

              if (!itemResolvedCategoryId) {
                try {
                  const catRes = await pool.query(
                    "SELECT id FROM categories WHERE name = $1 AND (user_id = $2 OR user_id IS NULL) LIMIT 1",
                    [useVal, userId],
                  );
                  if (catRes.rows.length > 0)
                    itemResolvedCategoryId = catRes.rows[0].id;
                  else {
                    // create only if admin
                    if (userRole === "admin") {
                      const createCat = await pool.query(
                        "INSERT INTO categories (name, user_id) VALUES ($1, $2) RETURNING id",
                        [useVal, userId],
                      );
                      itemResolvedCategoryId = createCat.rows[0].id;
                    }
                  }
                } catch (catErr) {
                  console.error("Error resolving item category:", catErr);
                }
              }
            }
          } catch (resolveErr) {
            console.error(
              "Unexpected error resolving item category:",
              resolveErr,
            );
          }

          try {
            await pool.query(
              `INSERT INTO products 
              (product_name, sku_reference, supplier_id, category_id, unit_price, current_stock_level, description, status, user_id) 
              VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8)`,
              [
                item.item_name,
                `SUP-${supplierId}-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
                supplierId,
                itemResolvedCategoryId,
                finalPrice,
                qty,
                `Added from supplier: ${supplierName}`,
                userId,
              ],
            );
          } catch (itemErr) {
            console.error(
              `Error creating product for item ${item.item_name}:`,
              itemErr,
            );
          }
        } catch (err) {
          console.error("Error processing item:", err);
        }
      }
    }
  }
};

// Create supplier
app.post("/api/suppliers", authenticateToken, async (req, res) => {
  const { name, contact_person, email, phone, address, category, date, items } =
    req.body;

  if (!name) {
    return res.status(400).json({ message: "Supplier name is required ❌" });
  }

  try {
    const itemsJson =
      items && Array.isArray(items) ? JSON.stringify(items) : "[]";

    const result = await pool.query(
      "INSERT INTO suppliers (name, contact_person, email, phone, address, category, date, items, status, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9) RETURNING *",
      [
        name,
        contact_person || null,
        email || null,
        phone || null,
        address || null,
        category || null,
        date || null,
        itemsJson,
        getShopOwnerId(req.user),
      ],
    );

    const supplier = result.rows[0];
    console.log(
      `DEBUG: create supplier - supplier.id=${supplier.id}, name='${name}', userId=${getShopOwnerId(req.user)}`,
    );

    await syncSupplierItemsToProducts(
      supplier.id,
      name,
      category,
      items,
      getShopOwnerId(req.user),
      req.user.role,
    );

    console.log(`✅ Supplier created: ${name}`);
    res.status(201).json(supplier);
  } catch (err) {
    console.error("Error creating supplier:", err);
    res.status(500).json({ message: "Failed to create supplier ❌" });
  }
});

// Update supplier
app.put("/api/suppliers/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);
  const {
    name,
    contact_person,
    email,
    phone,
    address,
    category,
    date,
    status,
    items,
  } = req.body;

  try {
    const itemsJson =
      items && Array.isArray(items) ? JSON.stringify(items) : "[]";

    const resultOwned = await pool.query(
      "UPDATE suppliers SET name = $1, contact_person = $2, email = $3, phone = $4, address = $5, category = $6, date = $7, items = $8, status = $9, updated_at = CURRENT_TIMESTAMP WHERE id = $10 AND user_id = $11 RETURNING *",
      [
        name,
        contact_person || null,
        email || null,
        phone || null,
        address || null,
        category || null,
        date || null,
        itemsJson,
        status || "active",
        id,
        shopOwnerId,
      ],
    );

    if (resultOwned.rows.length === 0) {
      return res.status(404).json({ message: "Supplier not found ❌" });
    }

    const supplier = resultOwned.rows[0];
    console.log(
      `DEBUG: update supplier - supplier.id=${supplier.id}, idParam=${id}, name='${name}', userId=${getShopOwnerId(req.user)}`,
    );
    await syncSupplierItemsToProducts(
      id,
      name,
      category,
      items,
      getShopOwnerId(req.user),
      req.user.role,
    );

    console.log(`✅ Supplier updated: ${name}`);
    res.json(supplier);
  } catch (err) {
    console.error("Error updating supplier:", err);
    res.status(500).json({ message: "Failed to update supplier ❌" });
  }
});

// Delete supplier
app.delete("/api/suppliers/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);

  try {
    // Soft delete - set status to inactive
    const result = await pool.query(
      "UPDATE suppliers SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING *",
      [id, shopOwnerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Supplier not found ❌" });
    }

    console.log(`✅ Supplier deleted: ${result.rows[0].name}`);
    res.json({ message: "Supplier deleted successfully ✅" });
  } catch (err) {
    console.error("Error deleting supplier:", err);
    res.status(500).json({ message: "Failed to delete supplier ❌" });
  }
});

// ═══════════════════════════════════════════════════════════════
// CUSTOMERS ROUTES
// ═══════════════════════════════════════════════════════════════

// Get all customers
app.get("/api/customers", authenticateToken, async (req, res) => {
  try {
    const shopOwnerId = getShopOwnerId(req.user);
    const result = await pool.query(
      "SELECT * FROM customers WHERE user_id = $1 ORDER BY created_at DESC",
      [shopOwnerId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching customers:", err);
    res.status(500).json({ message: "Failed to fetch customers ❌" });
  }
});

// Get single customer by ID
app.get("/api/customers/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);

  try {
    const result = await pool.query(
      "SELECT * FROM customers WHERE id = $1 AND user_id = $2",
      [id, shopOwnerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Customer not found ❌" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error fetching customer:", err);
    res.status(500).json({ message: "Failed to fetch customer ❌" });
  }
});

// Create customer
app.post("/api/customers", authenticateToken, async (req, res) => {
  const {
    full_name,
    email,
    phone,
    address,
    city,
    state,
    postal_code,
    country,
    company_name,
    tax_id,
    customer_type,
    credit_limit,
    notes,
  } = req.body;

  if (!full_name) {
    return res.status(400).json({ message: "Customer name is required ❌" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO customers (
        full_name, email, phone, address, city, state, postal_code, country,
        company_name, tax_id, customer_type, credit_limit, items, notes, status, user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'active', $15) 
      RETURNING *`,
      [
        full_name,
        email || null,
        phone || null,
        address || null,
        city || null,
        state || null,
        postal_code || null,
        country || "India",
        company_name || null,
        tax_id || null,
        customer_type || "regular",
        credit_limit || 0,
        JSON.stringify(req.body.items || []),
        notes || null,
        getShopOwnerId(req.user),
      ],
    );
    console.log(`✅ Customer created: ${full_name}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Error creating customer:", err);
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ message: "Customer with this email already exists ❌" });
    }
    res.status(500).json({ message: "Failed to create customer ❌" });
  }
});

// Update customer
app.put("/api/customers/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);
  const {
    full_name,
    email,
    phone,
    address,
    city,
    state,
    postal_code,
    country,
    company_name,
    tax_id,
    customer_type,
    credit_limit,
    items,
    current_balance,
    notes,
    status,
  } = req.body;

  try {
    const result = await pool.query(
      `UPDATE customers SET 
        full_name = $1, email = $2, phone = $3, address = $4, city = $5, 
        state = $6, postal_code = $7, country = $8, company_name = $9, 
        tax_id = $10, customer_type = $11, credit_limit = $12, items = $13, 
        current_balance = $14, notes = $15, status = $16, 
        updated_at = CURRENT_TIMESTAMP 
      WHERE id = $17 AND user_id = $18 RETURNING *`,
      [
        full_name,
        email || null,
        phone || null,
        address || null,
        city || null,
        state || null,
        postal_code || null,
        country || "India",
        company_name || null,
        tax_id || null,
        customer_type || "regular",
        credit_limit || 0,
        JSON.stringify(items || []),
        current_balance || 0,
        notes || null,
        status || "active",
        id,
        shopOwnerId,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Customer not found ❌" });
    }

    console.log(`✅ Customer updated: ${full_name}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error updating customer:", err);
    res.status(500).json({ message: "Failed to update customer ❌" });
  }
});

// Delete customer (soft delete)
app.delete("/api/customers/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);

  try {
    const result = await pool.query(
      "UPDATE customers SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING *",
      [id, shopOwnerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Customer not found ❌" });
    }

    console.log(`✅ Customer deleted: ${result.rows[0].full_name}`);
    res.json({ message: "Customer deleted successfully ✅" });
  } catch (err) {
    console.error("Error deleting customer:", err);
    res.status(500).json({ message: "Failed to delete customer ❌" });
  }
});

// ═══════════════════════════════════════════════════════════════
// PRODUCTS ROUTES
// ═══════════════════════════════════════════════════════════════

// Get all products with category and supplier info
app.get("/api/products", authenticateToken, async (req, res) => {
  try {
    const shopOwnerId = getShopOwnerId(req.user);
    const result = await pool.query(
      `
      SELECT 
        p.*,
        c.name as category_name,
        s.name as supplier_name,
        CASE 
          WHEN p.current_stock_level = 0 THEN 'Out of Stock'
          WHEN p.current_stock_level < 10 THEN 'Low'
          WHEN p.current_stock_level < 50 THEN 'Medium'
          ELSE 'Sufficient'
        END as stock_status,
        (p.current_stock_level * p.unit_price) as total_value
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.status = 'active' AND p.user_id = $1
      ORDER BY p.created_at DESC
    `,
      [shopOwnerId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching products:", err);
    res.status(500).json({ message: "Failed to fetch products ❌" });
  }
});

// Create invoice (persist final invoices)
app.post("/api/invoices", authenticateToken, async (req, res) => {
  try {
    const payload = req.body || {};
    // Ensure invoices table exists (defensive)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        invoice_no VARCHAR(100) UNIQUE,
        bill_date DATE,
        customer_name TEXT,
        customer_phone VARCHAR(50),
        customer_email VARCHAR(200),
        supplier_name TEXT,
        items JSONB DEFAULT '[]'::jsonb,
        tax_percent NUMERIC DEFAULT 0,
        discount_percent NUMERIC DEFAULT 0,
        subtotal NUMERIC DEFAULT 0,
        tax_amount NUMERIC DEFAULT 0,
        discount_amount NUMERIC DEFAULT 0,
        grand_total NUMERIC DEFAULT 0,
        status VARCHAR(50) DEFAULT 'final',
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const result = await pool.query(
      `INSERT INTO invoices (
        invoice_no, bill_date, customer_name, customer_phone, customer_email,
        supplier_name, items, tax_percent, discount_percent, subtotal,
        tax_amount, discount_amount, grand_total, status, user_id
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [
        payload.invoiceNo || payload.invoice_no || null,
        payload.billDate || payload.bill_date || null,
        payload.customerName || payload.customer_name || null,
        payload.customerPhone || payload.customer_phone || null,
        payload.customerEmail || payload.customer_email || null,
        payload.supplierName || payload.supplier_name || null,
        JSON.stringify(payload.items || []),
        payload.taxPercent || payload.tax_percent || 0,
        payload.discountPercent || payload.discount_percent || 0,
        payload.subtotal || 0,
        payload.taxAmount || payload.tax_amount || 0,
        payload.discountAmount || payload.discount_amount || 0,
        payload.grandTotal || payload.grand_total || 0,
        payload.status || "final",
        getShopOwnerId(req.user),
      ],
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Error creating invoice:", err);
    res
      .status(500)
      .json({ message: "Failed to create invoice ❌", error: err.message });
  }
});

// Get invoices list for current user
app.get("/api/invoices", authenticateToken, async (req, res) => {
  try {
    const shopOwnerId = getShopOwnerId(req.user);
    const { page = 1, limit = 100 } = req.query;
    const offset = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));
    const q = await pool.query(
      `SELECT id, invoice_no, bill_date, customer_name, customer_phone, customer_email, supplier_name, items, subtotal, tax_amount, discount_amount, grand_total, status, created_at
       FROM invoices
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [shopOwnerId, Number(limit), offset],
    );
    res.json(q.rows);
  } catch (err) {
    console.error("Error fetching invoices:", err);
    res.status(500).json({ message: "Failed to fetch invoices ❌" });
  }
});

// Delete invoice
app.delete("/api/invoices/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);
  try {
    const result = await pool.query(
      "DELETE FROM invoices WHERE id = $1 AND user_id = $2 RETURNING *",
      [id, shopOwnerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Invoice not found ❌" });
    }

    console.log(
      `✅ Invoice deleted: ${result.rows[0].invoice_no || result.rows[0].id}`,
    );
    res.json({ message: "Invoice deleted successfully ✅" });
  } catch (err) {
    console.error("Error deleting invoice:", err);
    res.status(500).json({ message: "Failed to delete invoice ❌" });
  }
});

// Get single product by ID
app.get("/api/products/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);

  try {
    const result = await pool.query(
      `SELECT 
        p.*,
        c.name as category_name,
        s.name as supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.id = $1 AND p.user_id = $2`,
      [id, shopOwnerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Product not found ❌" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error fetching product:", err);
    res.status(500).json({ message: "Failed to fetch product ❌" });
  }
});

// Helper to sync an individual product TO a supplier's items array
async function syncProductToSupplierItems(
  supplierId,
  product_name,
  category_id,
  unit_price,
  stock_level,
) {
  if (!supplierId) return;

  try {
    // Resolve category name from id
    let categoryName = "";
    if (category_id) {
      const catRes = await pool.query(
        "SELECT name FROM categories WHERE id = $1 LIMIT 1",
        [category_id],
      );
      if (catRes.rows.length > 0) categoryName = catRes.rows[0].name;
    }

    // Fetch existing supplier items
    const suppRes = await pool.query(
      "SELECT items FROM suppliers WHERE id = $1 LIMIT 1",
      [supplierId],
    );
    if (suppRes.rows.length === 0) return;

    let items = suppRes.rows[0].items || [];
    if (typeof items === "string") {
      try {
        items = JSON.parse(items);
      } catch (e) {
        items = [];
      }
    }
    if (!Array.isArray(items)) items = [];

    // Find if the item already exists in the supplier's list by matching name
    const existingIndex = items.findIndex(
      (i) =>
        String(i.item_name).trim().toLowerCase() ===
        String(product_name).trim().toLowerCase(),
    );

    const newItem = {
      item_name: product_name,
      category: categoryName,
      quantity: String(stock_level || 0),
      amount: String(unit_price || 0),
      discount: "0",
      gst: "0",
    };

    if (existingIndex >= 0) {
      items[existingIndex] = { ...items[existingIndex], ...newItem };
    } else {
      items.push(newItem);
    }

    // Update the supplier's items JSON
    await pool.query(
      "UPDATE suppliers SET items = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [JSON.stringify(items), supplierId],
    );
    console.log(
      `✅ Synced product '${product_name}' back to supplier items array`,
    );
  } catch (err) {
    console.error("Error syncing product back to supplier:", err);
  }
}

// Create new product (with image upload)
app.post(
  "/api/products",
  authenticateToken,
  upload.single("productImage"),
  async (req, res) => {
    const {
      product_name,
      sku_reference,
      category_id,
      supplier_id,
      unit_price,
      initial_stock_level,
      description,
    } = req.body;

    if (!product_name) {
      return res.status(400).json({ message: "Product name is required ❌" });
    }

    const product_image_url = req.file
      ? `/uploads/products/${req.file.filename}`
      : null;
    const userId = getShopOwnerId(req.user);

    try {
      const resolvedSku =
        sku_reference && String(sku_reference).trim()
          ? String(sku_reference).trim()
          : `PRD-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

      // Check if SKU already exists
      const existingSKU = await pool.query(
        "SELECT * FROM products WHERE sku_reference = $1 AND user_id = $2",
        [resolvedSku, userId],
      );

      if (existingSKU.rows.length > 0) {
        return res.status(409).json({ message: "SKU already exists ❌" });
      }

      const result = await pool.query(
        `INSERT INTO products 
        (product_name, sku_reference, category_id, supplier_id, unit_price, 
         initial_stock_level, current_stock_level, product_image_url, description, user_id)
        VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9)
        RETURNING *`,
        [
          product_name,
          resolvedSku,
          category_id || null,
          supplier_id || null,
          unit_price || 0,
          initial_stock_level || 0,
          product_image_url,
          description,
          userId,
        ],
      );

      console.log(`✅ Product created: ${product_name} (${resolvedSku})`);

      // Reverse sync: add this directly to the supplier's item list
      await syncProductToSupplierItems(
        supplier_id,
        product_name,
        category_id,
        unit_price,
        initial_stock_level,
      );

      res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error("Error creating product:", err);
      res.status(500).json({ message: "Failed to create product ❌" });
    }
  },
);

// Update product
app.put(
  "/api/products/:id",
  authenticateToken,
  upload.single("productImage"),
  async (req, res) => {
    const { id } = req.params;
    const shopOwnerId = getShopOwnerId(req.user);
    const {
      product_name,
      sku_reference,
      category_id,
      supplier_id,
      unit_price,
      description,
      status,
      current_stock_level,
    } = req.body;

    try {
      const existing = await pool.query(
        "SELECT * FROM products WHERE id = $1 AND user_id = $2",
        [id, shopOwnerId],
      );

      if (existing.rows.length === 0) {
        return res.status(404).json({ message: "Product not found ❌" });
      }

      const product_image_url = req.file
        ? `/uploads/products/${req.file.filename}`
        : existing.rows[0].product_image_url;

      const resolvedSku =
        sku_reference && String(sku_reference).trim()
          ? String(sku_reference).trim()
          : existing.rows[0].sku_reference;

      const result = await pool.query(
        `UPDATE products 
        SET product_name = $1, sku_reference = $2, category_id = $3, 
            supplier_id = $4, unit_price = $5, product_image_url = $6, 
            description = $7, status = $8, current_stock_level = COALESCE($9, current_stock_level)
        WHERE id = $10 AND user_id = $11
        RETURNING *`,
        [
          product_name,
          resolvedSku,
          category_id || null,
          supplier_id || null,
          unit_price,
          product_image_url,
          description,
          status || "active",
          current_stock_level || null,
          id,
          shopOwnerId,
        ],
      );

      console.log(`✅ Product updated: ${product_name}`);

      // Reverse sync: update this directly in the supplier's item list
      await syncProductToSupplierItems(
        supplier_id,
        product_name,
        category_id,
        unit_price,
        current_stock_level,
      );

      res.json(result.rows[0]);
    } catch (err) {
      console.error("Error updating product:", err);
      res.status(500).json({ message: "Failed to update product ❌" });
    }
  },
);

// Delete product (soft delete)
app.delete("/api/products/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);

  try {
    const result = await pool.query(
      "UPDATE products SET status = 'inactive' WHERE id = $1 AND user_id = $2 RETURNING *",
      [id, shopOwnerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Product not found ❌" });
    }

    console.log(`✅ Product deleted: ${result.rows[0].product_name}`);
    res.json({ message: "Product deleted successfully ✅" });
  } catch (err) {
    console.error("Error deleting product:", err);
    res.status(500).json({ message: "Failed to delete product ❌" });
  }
});

// Update stock level
app.patch("/api/products/:id/stock", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const shopOwnerId = getShopOwnerId(req.user);
  const { quantity, movement_type, reason, reference_number } = req.body;

  if (!quantity || !movement_type) {
    return res
      .status(400)
      .json({ message: "Quantity and movement type are required ❌" });
  }

  try {
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const product = await client.query(
        "SELECT current_stock_level FROM products WHERE id = $1 AND user_id = $2",
        [id, shopOwnerId],
      );

      if (product.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ message: "Product not found ❌" });
      }

      const previous_stock = product.rows[0].current_stock_level || 0;
      let new_stock = previous_stock;

      if (movement_type === "in") {
        new_stock = previous_stock + parseInt(quantity);
      } else if (movement_type === "out") {
        new_stock = previous_stock - parseInt(quantity);
      } else if (movement_type === "adjustment") {
        new_stock = parseInt(quantity);
      }

      if (new_stock < 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: "Insufficient stock ❌" });
      }

      await client.query(
        "UPDATE products SET current_stock_level = $1 WHERE id = $2 AND user_id = $3",
        [new_stock, id, shopOwnerId],
      );

      await client.query(
        `INSERT INTO stock_movements 
        (product_id, movement_type, quantity, previous_stock, new_stock, reason, reference_number)
        VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          id,
          movement_type,
          quantity,
          previous_stock,
          new_stock,
          reason,
          reference_number,
        ],
      );

      await client.query("COMMIT");
      console.log(
        `✅ Stock updated for product ${id}: ${previous_stock} → ${new_stock}`,
      );
      res.json({
        message: "Stock updated successfully ✅",
        previous_stock,
        new_stock,
      });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Error updating stock:", err);
    res.status(500).json({ message: "Failed to update stock ❌" });
  }
});

// Get low stock products
app.get(
  "/api/products/alerts/low-stock",
  authenticateToken,
  async (req, res) => {
    try {
      const shopOwnerId = getShopOwnerId(req.user);
      const result = await pool.query(
        `
      SELECT 
        p.*,
        c.name as category_name,
        s.name as supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.current_stock_level < 10 AND p.status = 'active' AND p.user_id = $1
      ORDER BY p.current_stock_level ASC
    `,
        [shopOwnerId],
      );
      res.json(result.rows);
    } catch (err) {
      console.error("Error fetching low stock products:", err);
      res
        .status(500)
        .json({ message: "Failed to fetch low stock products ❌" });
    }
  },
);

// ═══════════════════════════════════════════════════════════════
// STOCK MOVEMENTS ROUTES
// ═══════════════════════════════════════════════════════════════

// Get stock movements for a product
app.get(
  "/api/stock-movements/:productId",
  authenticateToken,
  async (req, res) => {
    const { productId } = req.params;
    const shopOwnerId = getShopOwnerId(req.user);

    try {
      const result = await pool.query(
        `SELECT sm.* FROM stock_movements sm
       JOIN products p ON sm.product_id = p.id
       WHERE sm.product_id = $1 AND p.user_id = $2
       ORDER BY created_at DESC 
       LIMIT 100`,
        [productId, shopOwnerId],
      );
      res.json(result.rows);
    } catch (err) {
      console.error("Error fetching stock movements:", err);
      res.status(500).json({ message: "Failed to fetch stock movements ❌" });
    }
  },
);

// Get all stock movements for current user's products
app.get("/api/stock-movements", authenticateToken, async (req, res) => {
  try {
    const shopOwnerId = getShopOwnerId(req.user);
    const result = await pool.query(
      `
      SELECT 
        sm.*,
        p.product_name,
        p.sku_reference
      FROM stock_movements sm
      JOIN products p ON sm.product_id = p.id
      WHERE p.user_id = $1
        AND sm.movement_type = 'out'
        AND sm.reference_number IS NOT NULL
        AND sm.reference_number IN (
          SELECT invoice_no FROM invoices WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10
        )
      ORDER BY sm.created_at DESC
      LIMIT 500
    `,
      [shopOwnerId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching stock movements:", err);
    res.status(500).json({ message: "Failed to fetch stock movements ❌" });
  }
});

// ═══════════════════════════════════════════════════════════════
// SEARCH & FILTER ROUTES
// ═══════════════════════════════════════════════════════════════

// Search products by name, SKU, or category
app.get("/api/products/search", authenticateToken, async (req, res) => {
  const { q, category, minPrice, maxPrice } = req.query;

  try {
    const shopOwnerId = getShopOwnerId(req.user);
    let query = `
      SELECT 
        p.*,
        c.name as category_name,
        s.name as supplier_name,
        CASE 
          WHEN p.current_stock_level = 0 THEN 'Out of Stock'
          WHEN p.current_stock_level < 10 THEN 'Low'
          WHEN p.current_stock_level < 50 THEN 'Medium'
          ELSE 'Sufficient'
        END as stock_status,
        (p.current_stock_level * p.unit_price) as total_value
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.status = 'active' AND p.user_id = $1
    `;
    const params = [shopOwnerId];
    let paramCount = 2;

    if (q) {
      query += ` AND (p.product_name ILIKE $${paramCount} OR p.sku_reference ILIKE $${paramCount})`;
      params.push(`%${q}%`);
      paramCount++;
    }

    if (category) {
      query += ` AND p.category_id = $${paramCount}`;
      params.push(category);
      paramCount++;
    }

    if (minPrice) {
      query += ` AND p.unit_price >= $${paramCount}`;
      params.push(parseFloat(minPrice));
      paramCount++;
    }

    if (maxPrice) {
      query += ` AND p.unit_price <= $${paramCount}`;
      params.push(parseFloat(maxPrice));
      paramCount++;
    }

    query += " ORDER BY p.product_name ASC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Error searching products:", err);
    res.status(500).json({ message: "Failed to search products ❌" });
  }
});

// ═══════════════════════════════════════════════════════════════
// DASHBOARD ANALYTICS ROUTES
// ═══════════════════════════════════════════════════════════════

// Get inventory summary
app.get(
  "/api/analytics/inventory-summary",
  authenticateToken,
  async (req, res) => {
    try {
      const shopOwnerId = getShopOwnerId(req.user);
      const inventoryResult = await pool.query(
        `
      SELECT 
        COUNT(*) as total_products,
        SUM(current_stock_level) as total_stock_value,
        SUM(current_stock_level * unit_price) as inventory_value,
        COUNT(CASE WHEN current_stock_level = 0 THEN 1 END) as out_of_stock,
        COUNT(CASE WHEN current_stock_level < 10 THEN 1 END) as low_stock
      FROM products
      WHERE status = 'active' AND user_id = $1
    `,
        [shopOwnerId],
      );

      const soldResult = await pool.query(
        `SELECT SUM(grand_total) as total_sold_amount
         FROM invoices
         WHERE user_id = $1`,
        [shopOwnerId]
      );

      res.json({
        ...inventoryResult.rows[0],
        total_sold_amount: soldResult.rows[0].total_sold_amount || 0
      });
    } catch (err) {
      console.error("Error fetching inventory summary:", err);
      res.status(500).json({ message: "Failed to fetch inventory summary ❌" });
    }
  },
);

// Get top suppliers
app.get("/api/analytics/top-suppliers", authenticateToken, async (req, res) => {
  try {
    const shopOwnerId = getShopOwnerId(req.user);
    const result = await pool.query(
      `
      SELECT 
        s.id,
        s.name,
        COUNT(p.id) as product_count,
        SUM(p.current_stock_level * p.unit_price) as inventory_value
      FROM suppliers s
      LEFT JOIN products p ON s.id = p.supplier_id AND p.status = 'active'
      WHERE s.status = 'active' AND s.user_id = $1
      GROUP BY s.id, s.name
      ORDER BY product_count DESC
      LIMIT 10
    `,
      [shopOwnerId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching top suppliers:", err);
    res.status(500).json({ message: "Failed to fetch top suppliers ❌" });
  }
});

// Get category summary
app.get(
  "/api/analytics/category-summary",
  authenticateToken,
  async (req, res) => {
    try {
      const shopOwnerId = getShopOwnerId(req.user);
      const result = await pool.query(
        `
      SELECT 
        c.id,
        c.name,
        COUNT(p.id) as product_count,
        SUM(p.current_stock_level) as total_stock,
        SUM(p.current_stock_level * p.unit_price) as inventory_value
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.status = 'active' AND p.user_id = $1
      WHERE (c.user_id = $1 OR c.user_id IS NULL)
      GROUP BY c.id, c.name
      ORDER BY product_count DESC
    `,
        [shopOwnerId],
      );
      res.json(result.rows);
    } catch (err) {
      console.error("Error fetching category summary:", err);
      res.status(500).json({ message: "Failed to fetch category summary ❌" });
    }
  },
);

// Get recent stock movements (only for current user's products)
app.get(
  "/api/analytics/recent-movements",
  authenticateToken,
  async (req, res) => {
    try {
      const shopOwnerId = getShopOwnerId(req.user);
      const result = await pool.query(
        `
      SELECT 
        sm.*,
        p.product_name,
        p.sku_reference
      FROM stock_movements sm
      JOIN products p ON sm.product_id = p.id
      WHERE p.user_id = $1
      ORDER BY sm.created_at DESC
      LIMIT 20
    `,
        [shopOwnerId],
      );
      res.json(result.rows);
    } catch (err) {
      console.error("Error fetching recent movements:", err);
      res.status(500).json({ message: "Failed to fetch recent movements ❌" });
    }
  },
);

// ═══════════════════════════════════════════════════════════════
// ADMIN - USER MANAGEMENT ROUTES
// ═══════════════════════════════════════════════════════════════

// Get all users (Admin only)
app.get(
  "/api/admin/users",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const shopOwnerId = getShopOwnerId(req.user);
      const result = await pool.query(
        `SELECT 
        id, 
        name, 
        shopname, 
        email, 
        role, 
        parent_user_id,
        status,
        profile_pic,
        created_at 
      FROM users 
      WHERE id = $1 OR parent_user_id = $1
      ORDER BY created_at DESC`,
        [shopOwnerId],
      );

      console.log(`✅ Admin fetched ${result.rows.length} users`);
      res.json(result.rows);
    } catch (err) {
      console.error("Error fetching users:", err);
      res.status(500).json({ message: "Failed to fetch users ❌" });
    }
  },
);

// Create new user (Admin only)
app.post(
  "/api/admin/users",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { name, shopname, email, password, role } = req.body;
    const shopOwnerId = getShopOwnerId(req.user);

    // Validation
    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: "Name, email, and password are required ❌" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters ❌" });
    }

    const normalizedRole = role === "user" ? "user" : "admin";

    try {
      // Check for duplicate email
      const existing = await pool.query(
        "SELECT * FROM users WHERE email = $1",
        [email.toLowerCase()],
      );

      if (existing.rows.length > 0) {
        return res.status(409).json({ message: "Email already exists ❌" });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user
      const result = await pool.query(
        `INSERT INTO users (name, shopname, email, password, role, parent_user_id) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING id, name, shopname, email, role, parent_user_id, status, created_at`,
        [
          name,
          shopname || req.user.shopname || "",
          email.toLowerCase(),
          hashedPassword,
          normalizedRole,
          shopOwnerId,
        ],
      );

      console.log(`✅ Admin created user: ${email}`);
      res.status(201).json({
        message: "User created successfully ✅",
        user: result.rows[0],
      });
    } catch (err) {
      console.error("Error creating user:", err);
      res.status(500).json({ message: "Failed to create user ❌" });
    }
  },
);

// Update user (Admin only)
app.put(
  "/api/admin/users/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { id } = req.params;
    const { name, shopname, email, role } = req.body;
    const shopOwnerId = getShopOwnerId(req.user);

    // Validation
    if (!name || !email) {
      return res
        .status(400)
        .json({ message: "Name and email are required ❌" });
    }

    const normalizedRole = role === "user" ? "user" : "admin";

    try {
      // Check if email is taken by another user
      const existing = await pool.query(
        "SELECT * FROM users WHERE email = $1 AND id != $2 AND (id = $3 OR parent_user_id = $3)",
        [email.toLowerCase(), id, shopOwnerId],
      );

      if (existing.rows.length > 0) {
        return res.status(409).json({ message: "Email already exists ❌" });
      }

      // Update user
      const result = await pool.query(
        `UPDATE users 
       SET name = $1, shopname = $2, email = $3, role = $4, updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 AND (id = $6 OR parent_user_id = $6)
       RETURNING id, name, shopname, email, role, status, created_at`,
        [
          name,
          shopname || "",
          email.toLowerCase(),
          normalizedRole,
          id,
          shopOwnerId,
        ],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ message: "User not found ❌" });
      }

      console.log(`✅ Admin updated user: ${email}`);
      res.json({
        message: "User updated successfully ✅",
        user: result.rows[0],
      });
    } catch (err) {
      console.error("Error updating user:", err);
      res.status(500).json({ message: "Failed to update user ❌" });
    }
  },
);

// Toggle user status (Admin only)
app.put(
  "/api/admin/users/:id/status",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const shopOwnerId = getShopOwnerId(req.user);

    if (status !== "active" && status !== "inactive") {
      return res.status(400).json({ message: "Invalid status ❌" });
    }

    try {
      const result = await pool.query(
        "UPDATE users SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND (id = $3 OR parent_user_id = $3) RETURNING id, status",
        [status, id, shopOwnerId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ message: "User not found ❌" });
      }

      console.log(`✅ Admin updated user status: ${result.rows[0].id} to ${status}`);
      res.json({
        message: "Status updated successfully ✅",
        status: result.rows[0].status,
      });
    } catch (err) {
      console.error("Error updating user status:", err);
      res.status(500).json({ message: "Failed to update status ❌" });
    }
  }
);

// Reset user password (Admin only)
app.put(
  "/api/admin/users/:id/password",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { id } = req.params;
    const { password } = req.body;
    const shopOwnerId = getShopOwnerId(req.user);

    // Validation
    if (!password) {
      return res.status(400).json({ message: "Password is required ❌" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters ❌" });
    }

    try {
      // Hash new password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Update password
      const result = await pool.query(
        "UPDATE users SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND (id = $3 OR parent_user_id = $3) RETURNING email",
        [hashedPassword, id, shopOwnerId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ message: "User not found ❌" });
      }

      console.log(`✅ Admin reset password for user: ${result.rows[0].email}`);
      res.json({ message: "Password reset successfully ✅" });
    } catch (err) {
      console.error("Error resetting password:", err);
      res.status(500).json({ message: "Failed to reset password ❌" });
    }
  },
);

// Delete user (Admin only) - Hard delete with cascade
app.delete(
  "/api/admin/users/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { id } = req.params;
    const shopOwnerId = getShopOwnerId(req.user);

    // Prevent self-deletion
    if (parseInt(id) === req.user.id) {
      return res
        .status(400)
        .json({ message: "You cannot delete your own account ❌" });
    }

    try {
      const client = await pool.connect();

      try {
        await client.query("BEGIN");

        // Get user info before deletion
        const userResult = await client.query(
          "SELECT id, email, name, parent_user_id FROM users WHERE id = $1 AND (id = $2 OR parent_user_id = $2)",
          [id, shopOwnerId],
        );

        if (userResult.rows.length === 0) {
          await client.query("ROLLBACK");
          return res.status(404).json({ message: "User not found ❌" });
        }

        const userEmail = userResult.rows[0].email;

        // Delete user's data (cascade)
        await client.query("DELETE FROM categories WHERE user_id = $1", [id]);
        await client.query("DELETE FROM suppliers WHERE user_id = $1", [id]);
        await client.query("DELETE FROM customers WHERE user_id = $1", [id]);
        await client.query("DELETE FROM products WHERE user_id = $1", [id]);

        // Delete user
        await client.query("DELETE FROM users WHERE id = $1", [id]);

        await client.query("COMMIT");

        console.log(`✅ Admin deleted user: ${userEmail} and all their data`);
        res.json({
          message: "User and all associated data deleted successfully ✅",
        });
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("Error deleting user:", err);
      res.status(500).json({ message: "Failed to delete user ❌" });
    }
  },
);

// ═══════════════════════════════════════════════════════════════
// START SERVER
// ═══════════════════════════════════════════════════════════════

const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📍 API URL: http://localhost:${PORT}`);
  console.log(`📦 Database: ${process.env.DB_NAME || "precision_ledger_db"}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. Set a different PORT and retry.`,
    );
    process.exit(1);
  }

  console.error("Server failed to start:", error);
  process.exit(1);
});
