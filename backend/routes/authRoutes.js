import crypto from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { protect, requireRole } from "../middleware/authMiddleware.js";
import { sendPasswordResetEmail } from "../utils/mailer.js";

const router = express.Router();

const createToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

const sendAuthResponse = (res, user) => {
  res.json({
    token: createToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      accountStatus: user.accountStatus || "approved",
      profile: user.profile
    }
  });
};

const buildProfileUpdate = (body, canEditRating = false, canEditEmail = false) => {
  const updates = {};

  if ("name" in body) {
    updates.name = String(body.name || "").trim();
  }

  if (canEditEmail && "email" in body) {
    updates.email = String(body.email || "").trim().toLowerCase();
  }

  if ("employeeId" in body) {
    updates["profile.employeeId"] = String(body.employeeId || "").trim();
  }

  if (canEditRating && "rating" in body) {
    updates["profile.rating"] = String(body.rating || "").trim();
  }

  return updates;
};

const serializeUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  accountStatus: user.accountStatus || "approved",
  profile: user.profile
});

router.post("/signup", async (req, res) => {
  try {
    const { name, email, password, role, adminSignupKey } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const normalizedRole = role === "admin" ? "admin" : "employee";
    if (
      normalizedRole === "admin" &&
      (!process.env.ADMIN_SIGNUP_KEY ||
        String(adminSignupKey || "").trim() !== process.env.ADMIN_SIGNUP_KEY.trim())
    ) {
      return res.status(403).json({ message: "Invalid admin signup key" });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: normalizedRole,
      accountStatus: normalizedRole === "admin" ? "approved" : "pending"
    });

    if (user.role === "employee") {
      return res.status(201).json({
        pendingApproval: true,
        message: "Your account request has been sent to admin. Ask admin for approval before signing in."
      });
    }

    sendAuthResponse(res, user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/signin", async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (user.role === "employee" && user.accountStatus === "pending") {
      return res.status(403).json({
        pendingApproval: true,
        message: "Ask admin for approval of your account before signing in."
      });
    }

    if (user.role === "employee" && user.accountStatus === "rejected") {
      return res.status(403).json({ message: "Your employee account request was rejected by admin." });
    }

    sendAuthResponse(res, user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const normalizedEmail = String(req.body?.email || "").trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: "No account found with that email" });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const fallbackClientUrl = (process.env.CLIENT_URL || "http://localhost:5173")
      .split(",")[0]
      .trim();
    const clientUrl = req.headers.origin || fallbackClientUrl;
    const resetUrl = `${clientUrl.replace(/\/$/, "")}/reset-password?token=${rawToken}`;

    const mailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl
    });

    const response = {
      message: "Password reset email sent. Check your inbox for the link to set your new password."
    };

    if (process.env.NODE_ENV !== "production" && mailResult.previewUrl) {
      response.previewUrl = mailResult.previewUrl;
    }

    res.json(response);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const { token, newPassword, confirmPassword } = req.body || {};

    if (!token || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: "Reset token, new password, and confirm password are required" });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters" });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "New password and confirm password do not match" });
    }

    const hashedToken = crypto.createHash("sha256").update(String(token)).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() }
    });

    if (!user) {
      return res.status(400).json({ message: "Reset link is invalid or has expired" });
    }

    user.password = newPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    res.json({ message: "Password updated successfully. You can now sign in with your new password." });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/me", protect, (req, res) => {
  res.json(serializeUser(req.user));
});

router.get("/employee-approvals", protect, requireRole("admin"), async (_req, res) => {
  try {
    const employees = await User.find({
      role: "employee",
      accountStatus: { $in: ["pending", "rejected"] }
    })
      .select("name email accountStatus createdAt profile")
      .sort({ createdAt: -1 });

    res.json(employees);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/employees", protect, requireRole("admin"), async (_req, res) => {
  try {
    const employees = await User.find({ role: "employee" })
      .select("name email accountStatus createdAt profile")
      .sort({ name: 1 });

    res.json(employees);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.patch("/employee-approvals/:id", protect, requireRole("admin"), async (req, res) => {
  try {
    const { accountStatus } = req.body;

    if (!["approved", "rejected"].includes(accountStatus)) {
      return res.status(400).json({ message: "Status must be approved or rejected" });
    }

    const employee = await User.findOneAndUpdate(
      { _id: req.params.id, role: "employee" },
      { accountStatus },
      { new: true, runValidators: true }
    ).select("name email accountStatus createdAt profile");

    if (!employee) {
      return res.status(404).json({ message: "Employee request not found" });
    }

    res.json(employee);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/profile", protect, async (req, res) => {
  try {
    if (req.user.role !== "employee") {
      return res.status(403).json({ message: "Only employees can update profile information" });
    }

    const updates = buildProfileUpdate(req.body, false);

    if (!updates.name) {
      return res.status(400).json({ message: "Name is required" });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-password");

    res.json(serializeUser(user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/employees/:id/profile", protect, requireRole("admin"), async (req, res) => {
  try {
    const updates = buildProfileUpdate(req.body, true, true);

    if (!updates.name) {
      return res.status(400).json({ message: "Name is required" });
    }

    if (!updates.email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const existingUser = await User.findOne({
      email: updates.email,
      _id: { $ne: req.params.id }
    });

    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const employee = await User.findOneAndUpdate(
      { _id: req.params.id, role: "employee" },
      { $set: updates },
      { new: true, runValidators: true }
    ).select("name email accountStatus createdAt profile");

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.json(employee);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
