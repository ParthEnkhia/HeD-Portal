import nodemailer from "nodemailer";

let cachedTestAccount = null;

const createTransporter = async () => {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return {
      transporter: nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      }),
      isTestAccount: false
    };
  }

  if (!cachedTestAccount) {
    cachedTestAccount = await nodemailer.createTestAccount();
  }

  return {
    transporter: nodemailer.createTransport({
      host: cachedTestAccount.smtp.host,
      port: cachedTestAccount.smtp.port,
      secure: cachedTestAccount.smtp.secure,
      auth: {
        user: cachedTestAccount.user,
        pass: cachedTestAccount.pass
      }
    }),
    isTestAccount: true
  };
};

/**
 * Send a password reset email containing a link to set and confirm a new password.
 */
export const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const from = process.env.SMTP_FROM || "HeD Leave Portal <no-reply@hedportal.local>";
  const subject = "Reset your HeD Leave Portal password";
  const text = [
    `Hello ${name || "there"},`,
    "",
    "We received a request to reset your password.",
    "Open the link below to enter your new password and confirm password:",
    resetUrl,
    "",
    "This link expires in 15 minutes. If you did not request this, you can ignore this email."
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1f2937;">
      <h2 style="margin-bottom: 12px;">Reset your password</h2>
      <p>Hello ${name || "there"},</p>
      <p>We received a request to reset your HeD Leave Portal password. Click the button below to set your new password and confirm password:</p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="display: inline-block; background-color: #e11d48; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; font-weight: 600;">
          Set New Password
        </a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">Or copy and paste this link into your browser:</p>
      <p style="font-size: 13px; word-break: break-all;"><a href="${resetUrl}">${resetUrl}</a></p>
      <p style="font-size: 12px; color: #6b7280; margin-top: 20px;">This link expires in 15 minutes. If you did not request a password reset, you can safely ignore this email.</p>
    </div>
  `;

  try {
    const { transporter, isTestAccount } = await createTransporter();
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html
    });

    const previewUrl = isTestAccount ? nodemailer.getTestMessageUrl(info) : null;
    if (previewUrl) {
      console.log(`Password reset email preview URL for ${to}: ${previewUrl}`);
    }

    return { sent: true, previewUrl };
  } catch (error) {
    console.warn(`Email delivery unavailable (${error.message}). Reset link for ${to}: ${resetUrl}`);
    return { sent: false, previewUrl: null };
  }
};
