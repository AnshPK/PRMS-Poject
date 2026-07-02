import React from 'react';
import { Loader2, AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

/* ── Button ─────────────────────────────────────────────────────── */
export const Button = ({
  children, variant = 'primary', size = 'md',
  loading, disabled, icon: Icon, className = '', style = {}, ...props
}) => {
  const base = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    gap: 7, fontWeight: 600, borderRadius: 9, border: '1px solid transparent',
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    opacity: disabled || loading ? 0.55 : 1,
    transition: 'all 0.15s cubic-bezier(0.4,0,0.2,1)',
    fontFamily: 'inherit', whiteSpace: 'nowrap', letterSpacing: '-0.01em',
    position: 'relative', overflow: 'hidden',
  };

  const sizes = {
    xs: { padding: '4px 10px', fontSize: 11 },
    sm: { padding: '6px 12px', fontSize: 12 },
    md: { padding: '9px 16px', fontSize: 13 },
    lg: { padding: '11px 22px', fontSize: 14 },
  };

  const variants = {
    primary: {
      background: 'linear-gradient(135deg, #7c6af7, #9b8dff)',
      color: 'white',
      borderColor: 'transparent',
      boxShadow: '0 2px 12px rgba(124,106,247,0.35)',
    },
    secondary: {
      background: 'var(--bg-hover)',
      color: 'var(--text)',
      borderColor: 'var(--border)',
      boxShadow: 'none',
    },
    outline: {
      background: 'transparent',
      color: 'var(--accent)',
      borderColor: 'var(--accent-border)',
      boxShadow: 'none',
    },
    ghost: {
      background: 'transparent',
      color: 'var(--text-muted)',
      borderColor: 'transparent',
      boxShadow: 'none',
    },
    danger: {
      background: 'var(--red-dim)',
      color: 'var(--red)',
      borderColor: 'rgba(248,113,113,0.25)',
      boxShadow: 'none',
    },
    success: {
      background: 'var(--green-dim)',
      color: 'var(--green)',
      borderColor: 'rgba(74,222,128,0.25)',
      boxShadow: 'none',
    },
    amber: {
      background: 'var(--amber-dim)',
      color: 'var(--amber)',
      borderColor: 'rgba(251,191,36,0.25)',
      boxShadow: 'none',
    },
  };

  const hoverMap = {
    primary: { filter: 'brightness(1.08)', boxShadow: '0 4px 16px rgba(124,106,247,0.45)' },
    secondary: { background: 'var(--bg-hover)', borderColor: 'var(--text-dim)' },
    outline: { background: 'var(--accent-dim)' },
    ghost: { background: 'var(--bg-hover)', color: 'var(--text)' },
    danger: { background: 'rgba(248,113,113,0.18)' },
    success: { background: 'rgba(74,222,128,0.18)' },
    amber: { background: 'rgba(251,191,36,0.18)' },
  };

  const [hovered, setHovered] = React.useState(false);
  const vStyle = { ...variants[variant], ...(hovered && !disabled && !loading ? hoverMap[variant] : {}) };

  return (
    <button
      disabled={disabled || loading}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ ...base, ...sizes[size], ...vStyle, ...style }}
      {...props}
    >
      {loading ? <Loader2 size={13} style={{ animation: 'spin 0.8s linear infinite', flexShrink: 0 }} /> : Icon ? <Icon size={13} style={{ flexShrink: 0 }} /> : null}
      {children}
    </button>
  );
};

/* ── Badge ──────────────────────────────────────────────────────── */
export const Badge = ({ children, color = 'default', dot = false, size = 'sm' }) => {
  const colors = {
    default: { bg: 'var(--bg-hover)', color: 'var(--text-muted)', border: 'var(--border)' },
    purple:  { bg: 'rgba(124,106,247,0.13)', color: '#a599ff', border: 'rgba(124,106,247,0.28)' },
    green:   { bg: 'rgba(74,222,128,0.1)', color: '#4ade80', border: 'rgba(74,222,128,0.25)' },
    amber:   { bg: 'rgba(251,191,36,0.1)', color: '#fbbf24', border: 'rgba(251,191,36,0.25)' },
    red:     { bg: 'rgba(248,113,113,0.1)', color: '#f87171', border: 'rgba(248,113,113,0.25)' },
    blue:    { bg: 'rgba(96,165,250,0.1)', color: '#60a5fa', border: 'rgba(96,165,250,0.25)' },
    teal:    { bg: 'rgba(45,212,191,0.1)', color: '#2dd4bf', border: 'rgba(45,212,191,0.25)' },
  };
  const c = colors[color] || colors.default;
  const fs = size === 'xs' ? 10 : 11;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: size === 'xs' ? '2px 6px' : '3px 8px',
      borderRadius: 6, fontSize: fs, fontWeight: 600,
      background: c.bg, color: c.color, border: `1px solid ${c.border}`,
      letterSpacing: '0.01em', whiteSpace: 'nowrap',
    }}>
      {dot && <span style={{ width: 5, height: 5, borderRadius: '50%', background: c.color, flexShrink: 0 }} />}
      {children}
    </span>
  );
};

/* ── Card ───────────────────────────────────────────────────────── */
export const Card = ({ children, className = '', onClick, hover = true, padding = '18px 20px', style = {}, ...props }) => {
  const [hovered, setHovered] = React.useState(false);
  return (
    <div
      onMouseEnter={() => onClick && hover && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onClick}
      style={{
        background: 'var(--bg-card)',
        border: `1px solid ${hovered ? 'rgba(124,106,247,0.4)' : 'var(--border)'}`,
        borderRadius: 14, padding, cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 0.15s, box-shadow 0.15s',
        boxShadow: hovered ? '0 4px 20px rgba(124,106,247,0.08)' : 'none',
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
};

/* ── Input ──────────────────────────────────────────────────────── */
export const Input = React.forwardRef(({ label, error, hint, className = '', style = {}, ...props }, ref) => {
  const [focused, setFocused] = React.useState(false);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      {label && (
        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.01em' }}>{label}</label>
      )}
      <input
        ref={ref}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width: '100%', padding: '9px 12px', borderRadius: 9,
          border: `1.5px solid ${error ? 'var(--red)' : focused ? 'var(--accent)' : 'var(--border)'}`,
          background: 'var(--bg-input)', color: 'var(--text)', fontSize: 13,
          outline: 'none', transition: 'border-color 0.15s',
          boxShadow: focused ? `0 0 0 3px ${error ? 'rgba(248,113,113,0.12)' : 'rgba(124,106,247,0.1)'}` : 'none',
          ...style,
        }}
        {...props}
      />
      {hint && !error && <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{hint}</span>}
      {error && <span style={{ fontSize: 11, color: 'var(--red)', display: 'flex', alignItems: 'center', gap: 4 }}><AlertCircle size={11} />{error}</span>}
    </div>
  );
});

/* ── Textarea ───────────────────────────────────────────────────── */
export const Textarea = React.forwardRef(({ label, error, rows = 3, style = {}, ...props }, ref) => {
  const [focused, setFocused] = React.useState(false);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      {label && <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>{label}</label>}
      <textarea
        ref={ref} rows={rows}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width: '100%', padding: '9px 12px', borderRadius: 9,
          border: `1.5px solid ${error ? 'var(--red)' : focused ? 'var(--accent)' : 'var(--border)'}`,
          background: 'var(--bg-input)', color: 'var(--text)', fontSize: 13,
          outline: 'none', resize: 'vertical', transition: 'border-color 0.15s',
          boxShadow: focused ? '0 0 0 3px rgba(124,106,247,0.1)' : 'none',
          ...style,
        }}
        {...props}
      />
      {error && <span style={{ fontSize: 11, color: 'var(--red)' }}>{error}</span>}
    </div>
  );
});

/* ── Select ─────────────────────────────────────────────────────── */
export const Select = ({ label, error, children, style = {}, ...props }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
    {label && <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>{label}</label>}
    <select style={{
      width: '100%', padding: '9px 12px', borderRadius: 9,
      border: `1.5px solid ${error ? 'var(--red)' : 'var(--border)'}`,
      background: 'var(--bg-input)', color: 'var(--text)', fontSize: 13, outline: 'none',
      ...style,
    }} {...props}>{children}</select>
    {error && <span style={{ fontSize: 11, color: 'var(--red)' }}>{error}</span>}
  </div>
);

/* ── Modal ──────────────────────────────────────────────────────── */
export const Modal = ({ open, onClose, title, children, width = '500px', subtitle }) => {
  if (!open) return null;
  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} style={{
      position: 'fixed', inset: 0, zIndex: 50,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)',
    }}>
      <div className="fade-in" style={{
        background: 'var(--bg-card)', border: '1px solid var(--border)',
        borderRadius: 16, width: '100%', maxWidth: width,
        maxHeight: '92vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
      }}>
        <div style={{
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
          padding: '18px 22px', borderBottom: '1px solid var(--border)', flexShrink: 0,
        }}>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.2px' }}>{title}</h3>
            {subtitle && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{subtitle}</p>}
          </div>
          <button onClick={onClose} style={{
            width: 28, height: 28, borderRadius: 7, border: '1px solid var(--border)',
            background: 'var(--bg-hover)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)',
            flexShrink: 0, marginLeft: 12,
          }}><X size={13} /></button>
        </div>
        <div style={{ overflowY: 'auto', padding: '20px 22px' }}>{children}</div>
      </div>
    </div>
  );
};

/* ── Spinner ─────────────────────────────────────────────────────── */
export const Spinner = ({ size = 28, label }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 0', gap: 12 }}>
    <div style={{
      width: size, height: size, borderRadius: '50%',
      border: '2.5px solid var(--border)',
      borderTop: '2.5px solid var(--accent)',
      animation: 'spin 0.7s linear infinite',
    }} />
    {label && <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</p>}
  </div>
);

/* ── EmptyState ─────────────────────────────────────────────────── */
export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '56px 24px', textAlign: 'center' }}>
    {Icon && (
      <div style={{
        width: 52, height: 52, borderRadius: 14, marginBottom: 16,
        background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon size={22} style={{ color: 'var(--accent)' }} />
      </div>
    )}
    <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>{title}</p>
    {description && <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20, maxWidth: 320 }}>{description}</p>}
    {action}
  </div>
);

/* ── StatCard ────────────────────────────────────────────────────── */
export const StatCard = ({ label, value, icon: Icon, color = 'purple', trend, trendUp }) => {
  const colorMap = {
    purple: { fg: '#a599ff', bg: 'rgba(124,106,247,0.1)', border: 'rgba(124,106,247,0.2)' },
    green:  { fg: '#4ade80', bg: 'rgba(74,222,128,0.1)',  border: 'rgba(74,222,128,0.2)' },
    amber:  { fg: '#fbbf24', bg: 'rgba(251,191,36,0.1)',  border: 'rgba(251,191,36,0.2)' },
    red:    { fg: '#f87171', bg: 'rgba(248,113,113,0.1)', border: 'rgba(248,113,113,0.2)' },
    blue:   { fg: '#60a5fa', bg: 'rgba(96,165,250,0.1)',  border: 'rgba(96,165,250,0.2)' },
    teal:   { fg: '#2dd4bf', bg: 'rgba(45,212,191,0.1)',  border: 'rgba(45,212,191,0.2)' },
  };
  const c = colorMap[color] || colorMap.purple;
  return (
    <div style={{
      background: 'var(--bg-card)', border: `1px solid var(--border)`,
      borderRadius: 14, padding: '18px 20px',
      borderLeft: `3px solid ${c.fg}`,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</p>
        {Icon && (
          <div style={{ width: 34, height: 34, borderRadius: 9, background: c.bg, border: `1px solid ${c.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={16} style={{ color: c.fg }} />
          </div>
        )}
      </div>
      <p style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</p>
      {trend && (
        <p style={{ fontSize: 11, marginTop: 6, color: trendUp ? 'var(--green)' : 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: 3 }}>
          {trend}
        </p>
      )}
    </div>
  );
};

/* ── Alert ───────────────────────────────────────────────────────── */
export const Alert = ({ type = 'info', title, children }) => {
  const types = {
    info:    { icon: Info,          color: 'var(--blue)',  bg: 'var(--blue-dim)',  border: 'rgba(96,165,250,0.25)' },
    success: { icon: CheckCircle2,  color: 'var(--green)', bg: 'var(--green-dim)', border: 'rgba(74,222,128,0.25)' },
    warning: { icon: AlertCircle,   color: 'var(--amber)', bg: 'var(--amber-dim)', border: 'rgba(251,191,36,0.25)' },
    danger:  { icon: AlertCircle,   color: 'var(--red)',   bg: 'var(--red-dim)',   border: 'rgba(248,113,113,0.25)' },
  };
  const t = types[type];
  const Icon = t.icon;
  return (
    <div style={{ display: 'flex', gap: 12, padding: '12px 16px', borderRadius: 10, background: t.bg, border: `1px solid ${t.border}` }}>
      <Icon size={16} style={{ color: t.color, flexShrink: 0, marginTop: 1 }} />
      <div>
        {title && <p style={{ fontSize: 13, fontWeight: 600, color: t.color, marginBottom: 2 }}>{title}</p>}
        <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{children}</p>
      </div>
    </div>
  );
};

/* ── Divider ─────────────────────────────────────────────────────── */
export const Divider = ({ label }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0' }}>
    <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
    {label && <span style={{ fontSize: 10, color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{label}</span>}
    <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
  </div>
);

/* ── PageHeader ──────────────────────────────────────────────────── */
export const PageHeader = ({ title, subtitle, action }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.4px', marginBottom: 3 }}>{title}</h1>
      {subtitle && <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{subtitle}</p>}
    </div>
    {action && <div>{action}</div>}
  </div>
);
