import { useState, type FormEvent } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { motion } from 'motion/react';
import { Eye, EyeOff, LogIn, AlertCircle } from 'lucide-react';
import { useAuth } from '../data/AuthContext';
import { useTheme } from '../data/ThemeContext';
import vcmLogo from '../../assets/Group_446_edec6.png';

/* Floating label input – label slides up khi có giá trị hoặc focus */
function FloatingInput({
  id,
  label,
  type,
  value,
  onChange,
  isDark,
  children,
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  isDark: boolean;
  children?: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  const lifted = focused || value.length > 0;

  return (
    <div className="relative">
      <input
        id={id}
        type={type}
        autoComplete={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        required
        className={`peer w-full px-4 pt-6 pb-2 rounded-xl text-sm outline-none transition-all border-2 ${
          focused
            ? 'border-orange-400'
            : isDark
            ? 'border-gray-700'
            : 'border-gray-200'
        } ${isDark ? 'bg-gray-800/60 text-gray-100' : 'bg-gray-50/80 text-gray-900'} ${
          children ? 'pr-11' : ''
        }`}
      />
      <label
        htmlFor={id}
        className={`absolute left-4 transition-all duration-150 pointer-events-none select-none ${
          lifted
            ? `top-2 text-[11px] font-semibold ${focused ? 'text-orange-400' : isDark ? 'text-gray-500' : 'text-gray-400'}`
            : `top-4 text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`
        }`}
      >
        {label}
      </label>
      {children && (
        <div className="absolute right-3.5 top-1/2 -translate-y-1/2">{children}</div>
      )}
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const from = (location.state as { from?: string })?.from ?? '/';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    await new Promise((r) => setTimeout(r, 450));
    const ok = login(username.trim(), password);
    if (ok) {
      navigate(from, { replace: true });
    } else {
      setError('Tên đăng nhập hoặc mật khẩu không đúng.');
      setLoading(false);
    }
  }

  return (
    <div
      className={`min-h-screen flex items-center justify-center relative overflow-hidden ${
        isDark ? 'bg-[#0d0d0d]' : 'bg-[#f5f4f0]'
      }`}
    >
      {/* ── Background layer ── */}

      {/* Gradient mesh */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Warm glow top-right */}
        <div
          className="absolute -top-32 -right-32 w-[520px] h-[520px] rounded-full"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(232,118,42,0.12) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(232,118,42,0.15) 0%, transparent 65%)',
          }}
        />
        {/* Dark swoosh bottom-left */}
        <div
          className="absolute -bottom-48 -left-48 w-[600px] h-[600px] rounded-full"
          style={{
            background: isDark
              ? 'radial-gradient(circle, rgba(255,255,255,0.03) 0%, transparent 65%)'
              : 'radial-gradient(circle, rgba(26,26,26,0.06) 0%, transparent 65%)',
          }}
        />

        {/* Swoosh shapes – inspired by logo arcs */}
        <svg
          className="absolute top-0 left-0 w-full h-full"
          viewBox="0 0 1200 800"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Top-right arc */}
          <path
            d="M900 -80 Q1100 200 950 450 Q800 680 1100 780"
            stroke={isDark ? 'rgba(232,118,42,0.08)' : 'rgba(232,118,42,0.12)'}
            strokeWidth="120"
            strokeLinecap="round"
          />
          {/* Bottom-left arc */}
          <path
            d="M-60 600 Q180 400 100 180 Q30 -20 300 -60"
            stroke={isDark ? 'rgba(255,255,255,0.03)' : 'rgba(26,26,26,0.04)'}
            strokeWidth="160"
            strokeLinecap="round"
          />
          {/* Center diagonal thin line accent */}
          <path
            d="M200 800 Q500 400 1000 0"
            stroke={isDark ? 'rgba(232,118,42,0.04)' : 'rgba(232,118,42,0.07)'}
            strokeWidth="1.5"
          />
        </svg>

        {/* Subtle grid dots (light mode only) */}
        {!isDark && (
          <svg
            className="absolute inset-0 w-full h-full opacity-30"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern id="dots" x="0" y="0" width="32" height="32" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" fill="#1a1a1a" fillOpacity="0.18" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#dots)" />
          </svg>
        )}
      </div>

      {/* ── Card ── */}
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className={`relative z-10 w-full max-w-[380px] mx-4 rounded-2xl shadow-2xl ${
          isDark
            ? 'bg-gray-900/90 border border-gray-800 backdrop-blur-sm'
            : 'bg-white/90 border border-gray-100 backdrop-blur-sm'
        }`}
        style={{
          boxShadow: isDark
            ? '0 32px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04)'
            : '0 32px 64px rgba(0,0,0,0.10), 0 0 0 1px rgba(0,0,0,0.03)',
        }}
      >
        {/* Top orange accent bar */}
        <div
          className="h-1 w-full rounded-t-2xl"
          style={{ background: 'linear-gradient(90deg, #E8762A 0%, #f5a05a 100%)' }}
        />

        {/* Logo section */}
        <div className="px-10 pt-8 pb-6 flex flex-col items-center gap-4">
          <motion.img
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15, duration: 0.4 }}
            src={vcmLogo}
            alt="Viet Culture Media Corporation"
            className="h-14 w-auto object-contain"
            style={{ filter: isDark ? 'brightness(1.05) contrast(0.95)' : 'none' }}
          />

          <div className={`w-full h-px ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`} />

          <div className="text-center space-y-0.5">
            <p
              className="text-[11px] font-bold tracking-[0.2em] uppercase"
              style={{ color: '#E8762A' }}
            >
              BA Smart Hub
            </p>
            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
              Đăng nhập để tiếp tục
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-8 pb-8 space-y-3">
          <FloatingInput
            id="username"
            label="Tên đăng nhập"
            type="text"
            value={username}
            onChange={setUsername}
            isDark={isDark}
          />

          <FloatingInput
            id="current-password"
            label="Mật khẩu"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={setPassword}
            isDark={isDark}
          >
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className={`p-1 rounded transition-colors ${
                isDark ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-gray-600'
              }`}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </FloatingInput>

          {/* Error */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 text-red-500 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2"
            >
              <AlertCircle size={13} className="shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-60 mt-1"
            style={{
              background: 'linear-gradient(135deg, #E8762A 0%, #d4621e 100%)',
              boxShadow: loading ? 'none' : '0 4px 16px rgba(232,118,42,0.35)',
            }}
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <LogIn size={15} />
            )}
            {loading ? 'Đang xác thực...' : 'Đăng nhập'}
          </button>
        </form>

        {/* Footer */}
        <div
          className={`px-8 py-4 text-center text-[11px] border-t ${
            isDark ? 'border-gray-800 text-gray-600' : 'border-gray-100 text-gray-400'
          } rounded-b-2xl`}
        >
          © {new Date().getFullYear()} Viet Culture Media Corporation
        </div>
      </motion.div>
    </div>
  );
}
