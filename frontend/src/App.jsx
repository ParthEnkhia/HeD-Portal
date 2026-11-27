import { useEffect, useState } from "react";
import AuthPage from "./pages/AuthPage.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import ResetPasswordPage from "./pages/ResetPasswordPage.jsx";
import { useAuth } from "./context/AuthContext.jsx";

const getTokenFromUrl = () => new URLSearchParams(window.location.search).get("token") || "";

function App() {
  const { user, loading } = useAuth();
  const [resetToken, setResetToken] = useState(getTokenFromUrl);

  useEffect(() => {
    const targetUrl = resetToken ? `/?token=${encodeURIComponent(resetToken)}` : "/";
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== targetUrl) {
      window.history.replaceState({}, "", targetUrl);
    }
  }, [resetToken]);

  const handleBackToAuth = () => {
    setResetToken("");
    window.history.replaceState({}, "", "/");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-wash text-brand-muted">
        Loading portal...
      </div>
    );
  }

  if (user) {
    return <Dashboard />;
  }

  if (resetToken) {
    return <ResetPasswordPage onBackToAuth={handleBackToAuth} token={resetToken} />;
  }

  return <AuthPage />;
}

export default App;
