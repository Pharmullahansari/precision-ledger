const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
app.use(express.json());
app.use(cors({ origin: "http://localhost:5173" }));

// Serve uploaded images
app.use("/uploads", express.static("uploads"));

const JWT_SECRET = "precision_ledger_secret_2024"; // ⚠️ Move to .env in production

const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "precision_ledger_db",
  password: "root123",
  port: 5432,
});

// Test database connection
pool.connect((err, client, release) => {
  if (err) {
    return console.error("❌ Error connecting to the database:", err.stack);
  }
  console.log("✅ Connected to PostgreSQL database");
  release();
});

// ═══════════════════════════════════════════════════════════════
// MIDDLEWARE - Authentication
// ═══════════════════════════════════════════════════════════════
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Access token required ❌" });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: "Invalid or expired token ❌" });
    }
    req.user = user;
    next();
  });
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
    email,
    password,
  } = req.body;

  // Normalize — prefer camelCase values if present
  const finalName = fullName || name;
  const finalShopname = shopName || shopname;
  const finalConfirmPass = confirmPassword || confirmpassword;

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
      "INSERT INTO users (name, shopname, email, password) VALUES ($1, $2, $3, $4)",
      [finalName, finalShopname, email.toLowerCase(), hashedPassword],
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

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: "7d",
    });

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
        await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_pic TEXT");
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
      return res.status(400).json({ message: "Name and email are required ❌" });
    }

    // Update user profile
    const result = await pool.query(
      `UPDATE users 
       SET name = $1, shopname = $2, email = $3, updated_at = NOW()
       WHERE id = $4 
       RETURNING id, name, shopname, email, profile_pic`,
      [full_name, shopname, email, userId]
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
      error: err.message 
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
      [userId]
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
      [userId]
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
      error: err.message 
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
app.get("/api/categories", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM categories ORDER BY name ASC",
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
      "INSERT INTO categories (name, description) VALUES ($1, $2) RETURNING *",
      [name, description || null],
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

  try {
    const result = await pool.query(
      "UPDATE categories SET name = $1, description = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 RETURNING *",
      [name, description || null, id],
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

  try {
    const result = await pool.query(
      "DELETE FROM categories WHERE id = $1 RETURNING *",
      [id],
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
app.get("/api/suppliers", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM suppliers WHERE status = 'active' ORDER BY name ASC",
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching suppliers:", err);
    res.status(500).json({ message: "Failed to fetch suppliers ❌" });
  }
});

// Create supplier
app.post("/api/suppliers", authenticateToken, async (req, res) => {
  const { name, contact_person, email, phone, address, website } = req.body;

  if (!name) {
    return res.status(400).json({ message: "Supplier name is required ❌" });
  }

  try {
    const result = await pool.query(
      "INSERT INTO suppliers (name, contact_person, email, phone, address, website, status) VALUES ($1, $2, $3, $4, $5, $6, 'active') RETURNING *",
      [
        name,
        contact_person || null,
        email || null,
        phone || null,
        address || null,
        website || null,
      ],
    );
    console.log(`✅ Supplier created: ${name}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Error creating supplier:", err);
    res.status(500).json({ message: "Failed to create supplier ❌" });
  }
});

// Update supplier
app.put("/api/suppliers/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, contact_person, email, phone, address, website, status } =
    req.body;

  try {
    const result = await pool.query(
      "UPDATE suppliers SET name = $1, contact_person = $2, email = $3, phone = $4, address = $5, website = $6, status = $7, updated_at = CURRENT_TIMESTAMP WHERE id = $8 RETURNING *",
      [
        name,
        contact_person || null,
        email || null,
        phone || null,
        address || null,
        website || null,
        status || "active",
        id,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Supplier not found ❌" });
    }

    console.log(`✅ Supplier updated: ${name}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error updating supplier:", err);
    res.status(500).json({ message: "Failed to update supplier ❌" });
  }
});

// Delete supplier
app.delete("/api/suppliers/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    // Soft delete - set status to inactive
    const result = await pool.query(
      "UPDATE suppliers SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *",
      [id],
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
app.get("/api/customers", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM customers ORDER BY created_at DESC",
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching customers:", err);
    res.status(500).json({ message: "Failed to fetch customers ❌" });
  }
});

// Get single customer by ID
app.get("/api/customers/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query("SELECT * FROM customers WHERE id = $1", [
      id,
    ]);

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
        company_name, tax_id, customer_type, credit_limit, notes, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'active') 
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
        notes || null,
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
    current_balance,
    notes,
    status,
  } = req.body;

  try {
    const result = await pool.query(
      `UPDATE customers SET 
        full_name = $1, email = $2, phone = $3, address = $4, city = $5, 
        state = $6, postal_code = $7, country = $8, company_name = $9, 
        tax_id = $10, customer_type = $11, credit_limit = $12, 
        current_balance = $13, notes = $14, status = $15, 
        updated_at = CURRENT_TIMESTAMP 
      WHERE id = $16 RETURNING *`,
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
        current_balance || 0,
        notes || null,
        status || "active",
        id,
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

  try {
    const result = await pool.query(
      "UPDATE customers SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *",
      [id],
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
app.get("/api/products", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        p.*,
        c.name as category_name,
        s.name as supplier_name,
        CASE 
          WHEN p.current_stock_level = 0 THEN 'Out of Stock'
          WHEN p.current_stock_level < 10 THEN 'Low'
          WHEN p.current_stock_level < 50 THEN 'Medium'
          ELSE 'Sufficient'
        END as stock_status
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.status = 'active'
      ORDER BY p.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching products:", err);
    res.status(500).json({ message: "Failed to fetch products ❌" });
  }
});

// Get single product by ID
app.get("/api/products/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT 
        p.*,
        c.name as category_name,
        s.name as supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.id = $1`,
      [id],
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

// Create new product (with image upload)
app.post("/api/products", upload.single("productImage"), async (req, res) => {
  const {
    product_name,
    sku_reference,
    category_id,
    supplier_id,
    unit_price,
    initial_stock_level,
    description,
  } = req.body;

  if (!product_name || !sku_reference) {
    return res
      .status(400)
      .json({ message: "Product name and SKU are required ❌" });
  }

  const product_image_url = req.file
    ? `/uploads/products/${req.file.filename}`
    : null;

  try {
    // Check if SKU already exists
    const existingSKU = await pool.query(
      "SELECT * FROM products WHERE sku_reference = $1",
      [sku_reference],
    );

    if (existingSKU.rows.length > 0) {
      return res.status(409).json({ message: "SKU already exists ❌" });
    }

    const result = await pool.query(
      `INSERT INTO products 
        (product_name, sku_reference, category_id, supplier_id, unit_price, 
         initial_stock_level, current_stock_level, product_image_url, description)
        VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
        RETURNING *`,
      [
        product_name,
        sku_reference,
        category_id || null,
        supplier_id || null,
        unit_price || 0,
        initial_stock_level || 0,
        product_image_url,
        description,
      ],
    );

    console.log(`✅ Product created: ${product_name} (${sku_reference})`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Error creating product:", err);
    res.status(500).json({ message: "Failed to create product ❌" });
  }
});

// Update product
app.put(
  "/api/products/:id",
  upload.single("productImage"),
  async (req, res) => {
    const { id } = req.params;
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
        "SELECT * FROM products WHERE id = $1",
        [id],
      );

      if (existing.rows.length === 0) {
        return res.status(404).json({ message: "Product not found ❌" });
      }

      const product_image_url = req.file
        ? `/uploads/products/${req.file.filename}`
        : existing.rows[0].product_image_url;

      const result = await pool.query(
        `UPDATE products 
        SET product_name = $1, sku_reference = $2, category_id = $3, 
            supplier_id = $4, unit_price = $5, product_image_url = $6, 
            description = $7, status = $8, current_stock_level = COALESCE($9, current_stock_level)
        WHERE id = $10
        RETURNING *`,
        [
          product_name,
          sku_reference,
          category_id || null,
          supplier_id || null,
          unit_price,
          product_image_url,
          description,
          status || "active",
          current_stock_level || null,
          id,
        ],
      );

      console.log(`✅ Product updated: ${product_name}`);
      res.json(result.rows[0]);
    } catch (err) {
      console.error("Error updating product:", err);
      res.status(500).json({ message: "Failed to update product ❌" });
    }
  },
);

// Delete product (soft delete)
app.delete("/api/products/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      "UPDATE products SET status = 'inactive' WHERE id = $1 RETURNING *",
      [id],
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
app.patch("/api/products/:id/stock", async (req, res) => {
  const { id } = req.params;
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
        "SELECT current_stock_level FROM products WHERE id = $1",
        [id],
      );

      if (product.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ message: "Product not found ❌" });
      }

      const previous_stock = product.rows[0].current_stock_level;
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
        "UPDATE products SET current_stock_level = $1 WHERE id = $2",
        [new_stock, id],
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
app.get("/api/products/alerts/low-stock", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        p.*,
        c.name as category_name,
        s.name as supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.current_stock_level < 10 AND p.status = 'active'
      ORDER BY p.current_stock_level ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching low stock products:", err);
    res.status(500).json({ message: "Failed to fetch low stock products ❌" });
  }
});

// ═══════════════════════════════════════════════════════════════
// STOCK MOVEMENTS ROUTES
// ═══════════════════════════════════════════════════════════════

// Get stock movements for a product
app.get("/api/stock-movements/:productId", async (req, res) => {
  const { productId } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM stock_movements 
       WHERE product_id = $1 
       ORDER BY created_at DESC 
       LIMIT 100`,
      [productId],
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching stock movements:", err);
    res.status(500).json({ message: "Failed to fetch stock movements ❌" });
  }
});

// Get all stock movements
app.get("/api/stock-movements", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        sm.*,
        p.product_name,
        p.sku_reference
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
      ORDER BY sm.created_at DESC 
      LIMIT 500
    `);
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
app.get("/api/products/search", async (req, res) => {
  const { q, category, minPrice, maxPrice } = req.query;

  try {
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
        END as stock_status
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.status = 'active'
    `;
    const params = [];
    let paramCount = 1;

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
app.get("/api/analytics/inventory-summary", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        COUNT(*) as total_products,
        SUM(current_stock_level) as total_stock_value,
        SUM(current_stock_level * unit_price) as inventory_value,
        COUNT(CASE WHEN current_stock_level = 0 THEN 1 END) as out_of_stock,
        COUNT(CASE WHEN current_stock_level < 10 THEN 1 END) as low_stock
      FROM products
      WHERE status = 'active'
    `);
    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error fetching inventory summary:", err);
    res.status(500).json({ message: "Failed to fetch inventory summary ❌" });
  }
});

// Get top suppliers
app.get("/api/analytics/top-suppliers", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        s.id,
        s.name,
        COUNT(p.id) as product_count,
        SUM(p.current_stock_level * p.unit_price) as inventory_value
      FROM suppliers s
      LEFT JOIN products p ON s.id = p.supplier_id AND p.status = 'active'
      WHERE s.status = 'active'
      GROUP BY s.id, s.name
      ORDER BY product_count DESC
      LIMIT 10
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching top suppliers:", err);
    res.status(500).json({ message: "Failed to fetch top suppliers ❌" });
  }
});

// Get category summary
app.get("/api/analytics/category-summary", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        c.id,
        c.name,
        COUNT(p.id) as product_count,
        SUM(p.current_stock_level) as total_stock,
        SUM(p.current_stock_level * p.unit_price) as inventory_value
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.status = 'active'
      GROUP BY c.id, c.name
      ORDER BY product_count DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching category summary:", err);
    res.status(500).json({ message: "Failed to fetch category summary ❌" });
  }
});

// Get recent stock movements
app.get("/api/analytics/recent-movements", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        sm.*,
        p.product_name,
        p.sku_reference
      FROM stock_movements sm
      LEFT JOIN products p ON sm.product_id = p.id
      ORDER BY sm.created_at DESC
      LIMIT 20
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching recent movements:", err);
    res.status(500).json({ message: "Failed to fetch recent movements ❌" });
  }
});

// ═══════════════════════════════════════════════════════════════
// START SERVER
// ═══════════════════════════════════════════════════════════════

const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📍 API URL: http://localhost:${PORT}`);
  console.log(`📦 Database: precision_ledger_db`);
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
