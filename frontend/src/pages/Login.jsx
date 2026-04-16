import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { RiGovernmentFill } from "react-icons/ri";
import { useAuth } from "../context/useAuth";

const API = "http://localhost:3000";

export default function Login() {
  const navigate = useNavigate();
  const { login, logout } = useAuth();

  useEffect(() => {
    logout();
  }, []);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");

  // ── Validation ──────────────────────────────────────────────
  const validate = () => {
    const e = {};
    if (!email.trim()) e.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      e.email = "Enter a valid email.";
    if (!password) e.password = "Password is required.";
    return e;
  };

  // ── Submit → POST /Login ────────────────────────────────────
  const handleSignIn = async () => {
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    setServerError("");

    try {
      const res = await fetch(`${API}/Login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setServerError(data.message || "Login failed. Please try again.");
        setLoading(false);
        return;
      }

      // ✅ Save token + user globally via AuthContext
      login(data.token, data.user);
      setLoading(false);
      setSuccess(true);
      const redirectPath = data?.user?.role === "user" ? "/inventory" : "/dashboard";
      setTimeout(() => navigate(redirectPath), 1500);
    } catch {
      setServerError("Cannot connect to server. Is your backend running on port 3000?");
      setLoading(false);
    }
  };

  const inputCls = (field) =>
    `w-full bg-[#f0ede6] border rounded-lg pl-10 pr-4 py-3 text-[#1a2b5f] placeholder-[#a0aec0] text-sm transition-all duration-200 outline-none focus:bg-white focus:shadow-[0_0_0_3px_rgba(26,58,143,0.1)] ${errors[field]
      ? "border-red-400"
      : "border-transparent focus:border-[#1a3a8f]"
    }`;

  return (
    <div className="min-h-screen bg-gray-300 flex flex-col items-center justify-center p-6">

      {/* Card */}
      <div
        className="w-full rounded-2xl overflow-hidden shadow-2xl flex"
        style={{ maxWidth: "1000px", minHeight: "600px" }}
      >

        {/* ── LEFT – Blue Panel ── */}
        <div className="relative hidden bg-blue-800 md:flex flex-col justify-between w-[58%] overflow-hidden p-10">

          {/* Logo */}
          <div className="text-white font-semibold text-lg flex items-center gap-4">
            <RiGovernmentFill className="text-white size-6" />
            <div>Precision Ledger</div>
          </div>

          {/* Center copy */}
          <div className="relative z-10 mt-auto mb-8">
            <h2
              className="text-white font-bold leading-tight mb-4"
              style={{ fontFamily: "'DM Serif Display', serif", fontSize: "2rem" }}
            >
              Secure Financial<br />Architecture for the<br />Modern Enterprise.
            </h2>
            <p className="text-blue-200 text-sm leading-relaxed max-w-xs">
              Access your architectural suite of billing, inventory management, and real-time financial archives in one unified environment.
            </p>
          </div>

          {/* Stats */}
          <div className="text-white font-bold relative z-10 flex gap-10 mt-6 pt-6 border-t border-white/20">
            <div>
              <p className="text-3xl">99.9%</p>
              <p className="text-blue-300 text-[10px] tracking-[0.15em] font-semibold mt-1 uppercase">Uptime Reliability</p>
            </div>
            <div>
              <p className="text-3xl">256-bit</p>
              <p className="text-blue-300 text-[10px] tracking-[0.15em] font-semibold mt-1 uppercase">Encryption Standard</p>
            </div>
          </div>
        </div>

        {/* ── RIGHT – Form Panel ── */}
        <div className="flex-1 bg-white flex flex-col justify-center px-10 py-12">

          {/* Heading */}
          <div className="mb-8">
            <h1 className="text-[#1a2b5f] text-3xl font-bold mb-1.5">Welcome Back</h1>
            <p className="text-[#6b7a99] text-sm">Enter your credentials to access the ledger.</p>
          </div>

          {/* ── Server Error Banner ── */}
          {serverError && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 20 20" fill="#ef4444">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <p className="text-red-600 text-xs font-medium">{serverError}</p>
            </div>
          )}

          {/* Email */}
          <div className="mb-4">
            <label className="block text-[#1a2b5f] text-[10px] font-semibold tracking-[0.14em] mb-1.5">
              EMAIL ADDRESS
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a0aec0]">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setErrors((p) => ({ ...p, email: "" })); setServerError(""); }}
                placeholder="administrator@precision.com"
                autoComplete="username"
                className={inputCls("email")}
                onKeyDown={(e) => e.key === "Enter" && handleSignIn()}
              />
            </div>
            {errors.email && <p className="text-red-500 text-[11px] mt-1">{errors.email}</p>}
          </div>

          {/* Password */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[#1a2b5f] text-[10px] font-semibold tracking-[0.14em]">PASSWORD</label>
              <a href="#" className="text-[#1a3a8f] text-xs font-medium hover:underline">Forgot Password?</a>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a0aec0]">
                <svg width="15" height="15" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                </svg>
              </span>
              <input
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setErrors((p) => ({ ...p, password: "" })); setServerError(""); }}
                placeholder="••••••••••••"
                autoComplete="current-password"
                className={inputCls("password") + " pr-10"}
                onKeyDown={(e) => e.key === "Enter" && handleSignIn()}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#a0aec0] hover:text-[#1a2b5f] transition-colors"
              >
                {showPass ? (
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                    <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                    <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.064 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                  </svg>
                )}
              </button>
            </div>
            {errors.password && <p className="text-red-500 text-[11px] mt-1">{errors.password}</p>}
          </div>

          {/* Remember */}
          <div className="flex items-center gap-2.5 mb-6">
            <div className="relative">
              <input
                type="checkbox"
                id="remember"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="sr-only"
              />
              <label
                htmlFor="remember"
                className="flex items-center justify-center w-4 h-4 rounded border cursor-pointer transition-all duration-150"
                style={{
                  background: remember ? "#1a3a8f" : "#f0ede6",
                  borderColor: remember ? "#1a3a8f" : "#c8c0b4",
                }}
              >
                {remember && (
                  <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                    <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </label>
            </div>
            <label htmlFor="remember" className="text-[#6b7a99] text-xs cursor-pointer select-none">
              Remember this device for 30 days
            </label>
          </div>

          {/* Sign In Button */}
          <button
            onClick={handleSignIn}
            disabled={loading || success}
            className="w-full text-white text-sm font-semibold tracking-wide py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all duration-300 hover:shadow-lg hover:shadow-blue-900/25 active:scale-[0.99] disabled:opacity-80"
            style={{ background: "linear-gradient(135deg, #1a3a8f, #0e2260)" }}
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : success ? (
              <>
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                  <path d="M4 10l4.5 4.5L16 6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Access Granted! Redirecting...
              </>
            ) : (
              <>
                Sign In to Ledger
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M3 8h10M9 4l4 4-4 4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </>
            )}
          </button>

          {/* Divider */}
          <div className="mt-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-[#e8e2da]" />
              <span className="text-[#a0aec0] text-[10px] tracking-widest font-semibold">OR CONTINUE WITH</span>
              <div className="flex-1 h-px bg-[#e8e2da]" />
            </div>

            {/* Social */}
            <div className="flex gap-3">
              <button className="flex-1 flex items-center justify-center gap-2 bg-[#f5f1ea] border border-[#e8e2da] text-[#1a2b5f] text-sm font-medium py-3 rounded-xl hover:bg-[#e5e0d5] transition-all">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                  <ellipse cx="10" cy="10" rx="8" ry="5" stroke="#1a3a8f" strokeWidth="1.5" />
                  <path d="M10 2v16M2 10h16" stroke="#1a3a8f" strokeWidth="1.2" strokeLinecap="round" />
                  <path d="M4 5.5C5.5 7 7.5 8 10 8s4.5-1 6-2.5M4 14.5C5.5 13 7.5 12 10 12s4.5 1 6 2.5" stroke="#1a3a8f" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
                SSO
              </button>
              <button className="flex-1 flex items-center justify-center gap-2 bg-[#f5f1ea] border border-[#e8e2da] text-[#1a2b5f] text-sm font-medium py-3 rounded-xl hover:bg-[#e5e0d5] transition-all">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                  <circle cx="10" cy="10" r="7.5" stroke="#1a3a8f" strokeWidth="1.5" />
                  <circle cx="10" cy="8" r="2.5" stroke="#1a3a8f" strokeWidth="1.3" />
                  <path d="M5 16.5c0-2.485 2.239-4.5 5-4.5s5 2.015 5 4.5" stroke="#1a3a8f" strokeWidth="1.3" strokeLinecap="round" />
                  <path d="M13.5 6.5c.5.4.8 1 .8 1.7 0 1.38-1.05 2.5-2.3 2.5" stroke="#1a3a8f" strokeWidth="1.1" strokeLinecap="round" />
                </svg>
                Biometric
              </button>
            </div>

            {/* Register */}
            <p className="text-center text-xs text-[#6b7a99] mt-5">
              New to the Architectural Suite?{" "}
              <Link to="/Register" className="text-[#1a3a8f] font-semibold hover:underline">
                Register for an account
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <p className="mt-6 text-[10px] tracking-[0.18em] text-[#9ba8c4] font-medium uppercase">
        Precision Ledger Security Protocol V4.2.0
      </p>
    </div>
  );
}