import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext';
import api from '../../services/api';
import {
  LayoutDashboard, FolderKanban, Users, Bell,
  Inbox, Building2, BarChart3, LogOut, ChevronLeft,
  ChevronRight, X, CheckCheck, Menu
} from 'lucide-react';

const NAV = {
  pmo: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/projects', label: 'All Projects', icon: FolderKanban },
    { to: '/requests', label: 'Resource Requests', icon: Inbox },
    { to: '/departments', label: 'Departments', icon: Building2 },
    { to: '/capacity', label: 'Capacity', icon: BarChart3 },
    { to: '/users', label: 'Users', icon: Users },
  ],
  department_head: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/projects', label: 'My Projects', icon: FolderKanban },
    { to: '/requests', label: 'Resource Inbox', icon: Inbox },
    { to: '/capacity', label: 'My Team', icon: BarChart3 },
  ],
  employee: [
    { to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
    { to: '/projects', label: 'My Projects', icon: FolderKanban },
  ],
};

const ROLE_LABEL = { pmo: 'PMO', department_head: 'Dept. Head', employee: 'Employee' };
const ROLE_COLOR = {
  pmo: { bg: 'rgba(124,106,247,0.15)', color: '#a599ff' },
  department_head: { bg: 'rgba(45,212,191,0.15)', color: '#2dd4bf' },
  employee: { bg: 'rgba(74,222,128,0.15)', color: '#4ade80' },
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const notifRef = useRef(null);
  const W = collapsed ? 68 : 244;
  const links = NAV[user?.role] || [];
  const roleStyle = ROLE_COLOR[user?.role] || ROLE_COLOR.employee;

  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await api.get('/notifications');
        setUnread(res.data.unread_count);
        setNotifications(res.data.notifications.slice(0, 8));
      } catch (_) {}
    };
    fetch();
    const iv = setInterval(fetch, 30000);
    return () => clearInterval(iv);
  }, []);

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setUnread(0);
      setNotifications(p => p.map(n => ({ ...n, is_read: true })));
    } catch (_) {}
  };

  const navItemStyle = (isActive, isCollapsed) => ({
    display: 'flex', alignItems: 'center', gap: isCollapsed ? 0 : 10,
    padding: isCollapsed ? '11px 0' : '9px 12px',
    justifyContent: isCollapsed ? 'center' : 'flex-start',
    borderRadius: 10, marginBottom: 2, fontSize: 13, fontWeight: 500,
    transition: 'all 0.13s', textDecoration: 'none',
    background: isActive ? 'rgba(124,106,247,0.13)' : 'transparent',
    color: isActive ? '#a599ff' : 'var(--text-muted)',
    borderLeft: isActive && !isCollapsed ? '2px solid #7c6af7' : '2px solid transparent',
  });

  return (
    <>
      <style>{`
        .prms-main { margin-left: ${W}px !important; transition: margin-left 0.22s cubic-bezier(0.4,0,0.2,1); }
        .nav-item:hover { background: var(--bg-hover) !important; color: var(--text) !important; }
      `}</style>

      <aside style={{
        width: W, minHeight: '100vh',
        background: 'var(--bg-card)',
        borderRight: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column',
        position: 'fixed', top: 0, left: 0, zIndex: 40,
        transition: 'width 0.22s cubic-bezier(0.4,0,0.2,1)',
        overflow: 'hidden',
      }}>

        {/* Logo bar */}
        <div style={{
          padding: collapsed ? '14px 0' : '14px 14px 14px 16px',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          minHeight: 58,
        }}>
          {!collapsed ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                  background: 'linear-gradient(135deg, #7c6af7 0%, #9b8dff 100%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 3px 10px rgba(124,106,247,0.4)',
                }}>
                  <FolderKanban size={16} color="white" />
                </div>
                <div>
                  <p style={{ fontWeight: 800, fontSize: 14, letterSpacing: '-0.3px', lineHeight: 1 }}>PRMS</p>
                  <p style={{ fontSize: 9.5, color: 'var(--text-dim)', marginTop: 1, letterSpacing: '0.4px', textTransform: 'uppercase' }}>Resource Mgmt</p>
                </div>
              </div>
              <button onClick={() => setCollapsed(true)} style={{
                width: 26, height: 26, borderRadius: 7, border: '1px solid var(--border)',
                background: 'var(--bg-hover)', display: 'flex', alignItems: 'center',
                justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)',
                flexShrink: 0, transition: 'all 0.13s',
              }}
                title="Collapse sidebar"
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-muted)'; }}
              ><ChevronLeft size={13} /></button>
            </>
          ) : (
            <button onClick={() => setCollapsed(false)} title="Expand sidebar" style={{
              width: 34, height: 34, borderRadius: 10,
              background: 'linear-gradient(135deg, #7c6af7 0%, #9b8dff 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', border: 'none',
              boxShadow: '0 3px 10px rgba(124,106,247,0.4)',
            }}>
              <Menu size={15} color="white" />
            </button>
          )}
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, padding: collapsed ? '10px 8px' : '10px 10px', overflowY: 'auto' }}>
          {!collapsed && (
            <p style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.8px', padding: '2px 10px 8px', textTransform: 'uppercase' }}>
              Navigation
            </p>
          )}

          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} title={collapsed ? label : undefined}
              style={({ isActive }) => navItemStyle(isActive, collapsed)}
              onMouseEnter={e => {
                if (e.currentTarget.getAttribute('aria-current') !== 'page') {
                  e.currentTarget.style.background = 'var(--bg-hover)';
                  e.currentTarget.style.color = 'var(--text)';
                }
              }}
              onMouseLeave={e => {
                if (e.currentTarget.getAttribute('aria-current') !== 'page') {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--text-muted)';
                }
              }}
            >
              <Icon size={15} style={{ flexShrink: 0 }} />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}

          {/* Divider */}
          <div style={{ height: 1, background: 'var(--border)', margin: '10px 4px' }} />

          {/* Notifications */}
          <div ref={notifRef}>
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              title={collapsed ? 'Notifications' : undefined}
              style={{
                display: 'flex', alignItems: 'center', gap: collapsed ? 0 : 10,
                justifyContent: collapsed ? 'center' : 'flex-start',
                width: '100%', padding: collapsed ? '11px 0' : '9px 12px',
                borderRadius: 10, border: 'none', fontSize: 13, fontWeight: 500,
                background: notifOpen ? 'var(--bg-hover)' : 'transparent',
                color: notifOpen ? 'var(--text)' : 'var(--text-muted)',
                cursor: 'pointer', transition: 'all 0.13s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text)'; }}
              onMouseLeave={e => { if (!notifOpen) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; } }}
            >
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <Bell size={15} />
                {unread > 0 && (
                  <span style={{
                    position: 'absolute', top: -5, right: -5,
                    background: '#f87171', color: 'white',
                    borderRadius: 8, fontSize: 8, padding: '1px 4px',
                    fontWeight: 700, lineHeight: 1.4, minWidth: 14, textAlign: 'center',
                    border: '1.5px solid var(--bg-card)',
                  }}>{unread > 99 ? '99+' : unread}</span>
                )}
              </div>
              {!collapsed && (
                <>
                  <span style={{ flex: 1, textAlign: 'left' }}>Notifications</span>
                  {unread > 0 && (
                    <span style={{ background: 'rgba(248,113,113,0.15)', color: '#f87171', borderRadius: 6, fontSize: 10, padding: '2px 6px', fontWeight: 700, border: '1px solid rgba(248,113,113,0.25)' }}>
                      {unread}
                    </span>
                  )}
                </>
              )}
            </button>

            {/* Notification dropdown */}
            {notifOpen && (
              <div className="fade-in" style={{
                position: 'fixed', left: W + 10, top: 70, width: 320,
                background: 'var(--bg-card)', border: '1px solid var(--border)',
                borderRadius: 14, boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
                zIndex: 100, overflow: 'hidden',
              }}>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '13px 16px', borderBottom: '1px solid var(--border)',
                  background: 'var(--bg)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Bell size={13} style={{ color: 'var(--accent)' }} />
                    <p style={{ fontSize: 13, fontWeight: 700 }}>Notifications</p>
                    {unread > 0 && (
                      <span style={{ background: 'var(--accent-dim)', color: 'var(--accent)', borderRadius: 6, fontSize: 10, padding: '1px 6px', fontWeight: 700, border: '1px solid var(--accent-border)' }}>
                        {unread} new
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {unread > 0 && (
                      <button onClick={markAllRead} style={{
                        display: 'flex', alignItems: 'center', gap: 4, fontSize: 11,
                        color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600,
                      }}>
                        <CheckCheck size={11} /> All read
                      </button>
                    )}
                    <button onClick={() => setNotifOpen(false)} style={{
                      width: 22, height: 22, borderRadius: 6, border: '1px solid var(--border)',
                      background: 'var(--bg-hover)', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)',
                    }}><X size={11} /></button>
                  </div>
                </div>

                <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                  {notifications.length === 0 ? (
                    <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                      <Bell size={22} style={{ color: 'var(--text-dim)', margin: '0 auto 8px' }} />
                      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>All caught up!</p>
                    </div>
                  ) : notifications.map(n => (
                    <div key={n.id}
                      onClick={() => { n.link && navigate(n.link); setNotifOpen(false); }}
                      style={{
                        padding: '11px 16px', borderBottom: '1px solid var(--border-light)',
                        cursor: n.link ? 'pointer' : 'default',
                        background: n.is_read ? 'transparent' : 'rgba(124,106,247,0.04)',
                        transition: 'background 0.12s',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = n.is_read ? 'transparent' : 'rgba(124,106,247,0.04)'; }}
                    >
                      <div style={{ display: 'flex', gap: 10 }}>
                        <div style={{
                          width: 7, height: 7, borderRadius: '50%', flexShrink: 0, marginTop: 5,
                          background: n.is_read ? 'var(--border)' : 'var(--accent)',
                        }} />
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: 12, fontWeight: 600, marginBottom: 2, lineHeight: 1.3 }}>{n.title}</p>
                          <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>{n.message}</p>
                          <p style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 3 }}>
                            {new Date(n.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* User footer */}
        <div style={{ borderTop: '1px solid var(--border)', padding: collapsed ? '10px 8px' : '10px 10px' }}>
          {!collapsed ? (
            <div style={{
              padding: '10px 12px', borderRadius: 11, marginBottom: 6,
              background: 'var(--bg)', border: '1px solid var(--border-light)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                  background: 'linear-gradient(135deg, #7c6af7, #9b8dff)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, fontWeight: 800, color: 'white',
                  boxShadow: '0 2px 6px rgba(124,106,247,0.3)',
                }}>
                  {user?.full_name?.charAt(0).toUpperCase()}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.2 }}>
                    {user?.full_name}
                  </p>
                  <span style={{
                    display: 'inline-block', fontSize: 9, fontWeight: 700,
                    padding: '2px 6px', borderRadius: 4, marginTop: 3,
                    background: roleStyle.bg, color: roleStyle.color,
                    textTransform: 'uppercase', letterSpacing: '0.4px',
                  }}>
                    {ROLE_LABEL[user?.role]}{user?.department_name ? ` · ${user.department_name}` : ''}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div style={{
              width: 36, height: 36, borderRadius: '50%', margin: '0 auto 8px',
              background: 'linear-gradient(135deg, #7c6af7, #9b8dff)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, fontWeight: 800, color: 'white',
              boxShadow: '0 2px 6px rgba(124,106,247,0.3)',
            }} title={user?.full_name}>
              {user?.full_name?.charAt(0).toUpperCase()}
            </div>
          )}

          <button
            onClick={() => { logout(); navigate('/login'); }}
            title={collapsed ? 'Sign out' : undefined}
            style={{
              display: 'flex', alignItems: 'center', gap: collapsed ? 0 : 8,
              justifyContent: collapsed ? 'center' : 'flex-start',
              width: '100%', padding: collapsed ? '9px 0' : '8px 12px',
              borderRadius: 9, border: 'none', fontSize: 12,
              background: 'transparent', color: 'var(--text-muted)',
              cursor: 'pointer', fontWeight: 600, transition: 'all 0.13s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(248,113,113,0.1)'; e.currentTarget.style.color = '#f87171'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
          >
            <LogOut size={14} />
            {!collapsed && 'Sign out'}
          </button>
        </div>
      </aside>
    </>
  );
}
