import { Building2 } from "lucide-react";
import { useState } from "react";
import api from "../api/client.js";

const ResetPasswordPage = ({ token: propToken, onBackToAuth }) => {
  const token = propToken ?? (new URLSearchParams(window.location.search).get("token") || "");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleBackToSignIn = () => {
    if (onBackToAuth) {
      onBackToAuth();
      return;
    }
    window.history.replaceState({}, "", "/");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!token) {
      setError("Invalid or missing password reset link.");
      return;
    }

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post("/auth/reset-password", {
        token,
        newPassword,
        confirmPassword
      });
      setNotice(data.message || "Password updated successfully. You can now sign in.");
      setNewPassword("");
      setConfirmPassword("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Failed to reset password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col bg-brand-wash text-brand-ink">
      <header className="border-b border-brand-line bg-brand-paper">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-4 sm:px-8">
          <div className="flex h-10 w-10 items-center justify-center rounded bg-brand-coral text-white">
            <Building2 size={21} />
          </div>
          <div>
            <p className="text-sm font-bold text-brand-ink">HeD Leave Portal</p>
            <p className="text-xs text-brand-muted">Employee management</p>
          </div>
        </div>
      </header>

      <section className="flex flex-1 items-center justify-center px-5 py-10 sm:py-14">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold text-brand-ink">Set a new password</h1>
          </div>

          <div className="rounded border border-brand-line bg-brand-paper p-6 shadow-soft sm:p-8">
            {!token ? (
              <div className="space-y-4">
                <div className="rounded border border-red-900/70 bg-red-950/40 px-3 py-2 text-sm text-red-300">
                  Invalid or missing password reset link. Please request a new one from the sign in page.
                </div>
                <button
                  className="block w-full rounded bg-brand-coral px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-brand-coralDark"
                  onClick={handleBackToSignIn}
                  type="button"
                >
                  Back to Sign in
                </button>
              </div>
            ) : (
              <form className="space-y-5" onSubmit={handleSubmit}>
                <label className="block">
                  <span className="text-sm font-medium text-brand-ink">New password</span>
                  <input
                    autoComplete="new-password"
                    className="mt-1.5 w-full rounded border border-brand-line bg-brand-input px-3.5 py-3 text-sm outline-none transition focus:border-brand-coral focus:ring-2 focus:ring-brand-blush"
                    minLength={6}
                    name="newPassword"
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                    type="password"
                    value={newPassword}
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-brand-ink">Confirm password</span>
                  <input
                    autoComplete="new-password"
                    className="mt-1.5 w-full rounded border border-brand-line bg-brand-input px-3.5 py-3 text-sm outline-none transition focus:border-brand-coral focus:ring-2 focus:ring-brand-blush"
                    minLength={6}
                    name="confirmPassword"
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    type="password"
                    value={confirmPassword}
                  />
                </label>

                {error && (
                  <div className="rounded border border-red-900/70 bg-red-950/40 px-3 py-2 text-sm text-red-300">
                    {error}
                  </div>
                )}

                {notice && (
                  <div className="space-y-3">
                    <div className="rounded border border-brand-line bg-brand-blush px-3 py-2 text-sm text-brand-coralDark">
                      {notice}
                    </div>
                    <button
                      className="w-full rounded border border-brand-line px-4 py-2.5 text-sm font-semibold text-brand-ink transition hover:border-brand-coral"
                      onClick={handleBackToSignIn}
                      type="button"
                    >
                      Go to Sign in
                    </button>
                  </div>
                )}

                {!notice && (
                  <button
                    className="w-full rounded bg-brand-coral px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-coralDark focus:outline-none focus:ring-2 focus:ring-brand-coral focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-700"
                    disabled={submitting}
                    type="submit"
                  >
                    {submitting ? "Updating password..." : "Update password"}
                  </button>
                )}
              </form>
            )}
          </div>
        </div>
      </section>
    </main>
  );
};

export default ResetPasswordPage;
