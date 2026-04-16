import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MdOutlineStar } from "react-icons/md";
import { FcGoogle } from "react-icons/fc";
import { useAuth } from "../context/useAuth";

const API = "http://localhost:3000";

export default function Register() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  useEffect(() => {
    logout();
  }, []);

  // ✅ Keeping your original field names exactly as-is
  const [form, setForm] = useState({
    fullName: "",
    shopName: "",
    email: "",
    password: "",
    confirmPassword: "",
    agreed: false,
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setServerError("");
  };

  // ── Client-side validation ──────────────────────────────────
  const validate = () => {
    const e = {};
    if (!form.fullName.trim()) e.fullName = "Full name is required.";
    if (!form.shopName.trim()) e.shopName = "Shop name is required.";
    if (!form.email.trim()) e.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "Enter a valid email.";
    if (!form.password) e.password = "Password is required.";
    else if (form.password.length < 6)
      e.password = "Minimum 6 characters.";
    if (!form.confirmPassword) e.confirmPassword = "Please confirm your password.";
    else if (form.password !== form.confirmPassword)
      e.confirmPassword = "Passwords do not match.";
    if (!form.agreed) e.agreed = "You must agree to the terms.";
    return e;
  };

  // ── Submit → POST /Register ─────────────────────────────────
  const handleSubmit = async () => {
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    setServerError("");

    try {
      const res = await fetch(`${API}/Register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // ✅ Map camelCase → what backend accepts (backend handles both)
          fullName: form.fullName,
          shopName: form.shopName,
          role: "admin", // Always register as admin
          email: form.email,
          password: form.password,
          confirmPassword: form.confirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setServerError(data.message || "Registration failed. Please try again.");
        setLoading(false);
        return;
      }

      setSubmitted(true);
      // ✅ Redirect to login after 1.5s
      setTimeout(() => navigate("/"), 1500);
    } catch {
      setServerError("Cannot connect to server. Is your backend running on port 3000?");
      setLoading(false);
    }
  };

  const inputBase = (field) =>
    `w-full bg-[#f0ede6] border rounded-lg px-4 py-3 text-[#1a2b5f] placeholder-[#9ba8c4] text-sm font-['DM_Sans'] transition-all duration-200 outline-none focus:bg-white focus:shadow-[0_0_0_3px_rgba(26,58,143,0.1)] ${errors[field]
      ? "border-red-400"
      : "border-transparent focus:border-[#1a3a8f]"
    }`;

  return (
    <div className="min-h-screen flex flex-col">

      <div className="flex flex-1">
        {/* ── LEFT PANEL ── */}
        <div className="bg-blue-800 hidden lg:flex flex-col justify-between w-[48%] relative overflow-hidden p-12">

          {/* Logo */}
          <div className="relative z-10">
            <h1 className="text-white text-3xl font-bold leading-tight">
              The Precision Ledger
            </h1>
            <p className="text-blue-200 text-sm mt-2 font-light tracking-wide">
              Architectural Financial Systems for the modern enterprise.
            </p>
          </div>

          {/* Testimonial */}
          <div className="relative z-10">
            <div className="text-white flex gap-2 mb-4">
              <MdOutlineStar /><MdOutlineStar /><MdOutlineStar /><MdOutlineStar /><MdOutlineStar />
            </div>
            <div className="text-white text-xl leading-snug mb-6 font-medium">
              "This isn't just billing software; it's the blueprint of our company's financial growth. The precision is unmatched."
            </div>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-blue-400/30 border border-blue-300/40 flex items-center justify-center text-white text-sm font-semibold">
                MC
              </div>
              <div>
                <p className="text-white text-sm font-semibold">Marcus Chen</p>
                <p className="text-blue-300 text-xs tracking-widest uppercase">Director of Operations, Axiom Global</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT PANEL ── */}
        <div className="flex-1 flex flex-col justify-center px-8 py-12 lg:px-16 xl:px-20 bg-[#f5f1ea]">
          <div className="w-full mx-auto" style={{ maxWidth: "480px" }}>

            {/* Header */}
            <div className="mb-8">
              <h2
                className="text-[#1a2b5f] text-4xl font-bold mb-2"
                style={{ fontFamily: "'DM Serif Display', serif", letterSpacing: "-0.02em" }}
              >
               Register for New shop
              </h2>
              <p className="text-[#5a6a8a] text-sm">Register with full administrative access.</p>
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

            {/* ── Form Fields ── */}
            <div className="space-y-4">

              {/* Full Name */}
              <div>
                <label className="block text-[#1a2b5f] text-[10px] font-semibold tracking-[0.12em] mb-1.5">
                  FULL NAME
                </label>
                <input
                  type="text"
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder="Alexander Hamilton"
                  autoComplete="off"
                  className={inputBase("fullName")}
                />
                {errors.fullName && <p className="text-red-500 text-[11px] mt-1">{errors.fullName}</p>}
              </div>

              {/* Shop Name */}
              <div>
                <label className="block text-[#1a2b5f] text-[10px] font-semibold tracking-[0.12em] mb-1.5">
                  SHOP NAME
                </label>
                <input
                  type="text"
                  name="shopName"
                  value={form.shopName}
                  onChange={handleChange}
                  placeholder="Hamilton & Associates"
                  autoComplete="off"
                  className={inputBase("shopName")}
                />
                {errors.shopName && <p className="text-red-500 text-[11px] mt-1">{errors.shopName}</p>}
              </div>

              {/* Email */}
              <div>
                <label className="block text-[#1a2b5f] text-[10px] font-semibold tracking-[0.12em] mb-1.5">
                  EMAIL ADDRESS
                </label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="alexander@ledger.com"
                  autoComplete="off"
                  className={inputBase("email")}
                />
                {errors.email && <p className="text-red-500 text-[11px] mt-1">{errors.email}</p>}
              </div>

              {/* Password Row */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-[#1a2b5f] text-[10px] font-semibold tracking-[0.12em] mb-1.5">
                    PASSWORD
                  </label>
                  <input
                    type="password"
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className={inputBase("password")}
                  />
                  {errors.password && <p className="text-red-500 text-[11px] mt-1">{errors.password}</p>}
                </div>
                <div className="flex-1">
                  <label className="block text-[#1a2b5f] text-[10px] font-semibold tracking-[0.12em] mb-1.5">
                    CONFIRM PASSWORD
                  </label>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className={inputBase("confirmPassword")}
                  />
                  {errors.confirmPassword && <p className="text-red-500 text-[11px] mt-1">{errors.confirmPassword}</p>}
                </div>
              </div>
            </div>

            {/* Terms */}
            <div className="mt-5 flex items-start gap-2.5">
              <div className="relative mt-0.5">
                <input
                  type="checkbox"
                  id="terms"
                  name="agreed"
                  checked={form.agreed}
                  onChange={handleChange}
                  className="sr-only"
                />
                <label
                  htmlFor="terms"
                  className="flex items-center justify-center w-4 h-4 rounded border cursor-pointer transition-all duration-150"
                  style={{
                    background: form.agreed ? "#1a3a8f" : "transparent",
                    borderColor: errors.agreed ? "#ef4444" : form.agreed ? "#1a3a8f" : "#9ba8c4",
                  }}
                >
                  {form.agreed && (
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </label>
              </div>
              <div>
                <label htmlFor="terms" className="text-[#5a6a8a] text-xs leading-relaxed cursor-pointer">
                  I agree to the{" "}
                  <a href="#" className="text-[#1a3a8f] font-medium hover:underline">Terms of Service</a>{" "}
                  and{" "}
                  <a href="#" className="text-[#1a3a8f] font-medium hover:underline">Privacy Policy</a>.
                </label>
                {errors.agreed && <p className="text-red-500 text-[11px] mt-0.5">{errors.agreed}</p>}
              </div>
            </div>

            {/* CTA Button */}
            <div className="mt-6">
              <button
                onClick={handleSubmit}
                disabled={loading || submitted}
                className="w-full text-white text-sm font-semibold tracking-wide py-4 rounded-xl flex items-center justify-center gap-2 transition-all duration-300 hover:shadow-lg hover:shadow-blue-900/30 active:scale-[0.99] disabled:opacity-80"
                style={{ background: "linear-gradient(135deg, #1a3a8f, #0e2260)" }}
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : submitted ? (
                  <>
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <path d="M4 10l4.5 4.5L16 6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Account Created! Redirecting...
                  </>
                ) : (
                  <>
                    Create Account
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path d="M3 8h10M9 4l4 4-4 4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </>
                )}
              </button>
            </div>

            {/* Divider */}
            <div className="mt-6">
              <div className="flex items-center gap-4">
                <div className="flex-1 h-px bg-[#d8d0c4]" />
                <span className="text-[#9ba8c4] text-xs tracking-widest font-medium">OR CONTINUE WITH</span>
                <div className="flex-1 h-px bg-[#d8d0c4]" />
              </div>

              {/* Social Buttons */}
              <div className="mt-4">
                <a href={`${API}/auth/google`} className="w-full flex items-center justify-center gap-2.5 bg-white border border-[#e2dbd0] text-[#1a2b5f] text-sm font-medium py-3 rounded-xl hover:bg-[#e8e3d9] transition-all">
                  <FcGoogle className="size-6" />
                  Google
                </a>
              </div>

              {/* Login link */}
              <p className="text-center text-sm text-[#5a6a8a] mt-6">
                Already a member?{" "}
                <Link to="/" className="text-[#1a3a8f] font-semibold hover:underline">
                  Login to your account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-[#e0d9ce] bg-[#f5f1ea] px-8 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <span className="text-[#1a2b5f] text-sm font-semibold" style={{ fontFamily: "'DM Serif Display', serif" }}>
            The Precision Ledger
          </span>
          <div className="flex gap-6">
            {["Privacy Policy", "Terms of Service", "Security"].map((link) => (
              <a key={link} href="#" className="text-[#5a6a8a] text-xs hover:text-[#1a2b5f] transition-colors">
                {link}
              </a>
            ))}
          </div>
          <span className="text-[#9ba8c4] text-xs hidden sm:block">
            © 2024 The Precision Ledger. Architectural Financial Systems.
          </span>
        </div>
      </footer>
    </div>
  );
}