import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import { Card, Badge, Spinner, StatCard } from '../components/common/UI';
import { Users, CheckCircle, AlertCircle } from 'lucide-react';

export function Capacity() {
  const { user } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [capacity, setCapacity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const deptId = user.role === 'department_head' ? user.department_id : null;
    Promise.all([
      user.role === 'pmo' ? api.get('/departments') : Promise.resolve({ data: [] }),
      deptId ? api.get(`/departments/${deptId}/capacity`) : Promise.resolve({ data: [] }),
    ]).then(([dRes, cRes]) => {
      setDepartments(dRes.data);
      setCapacity(cRes.data);
    }).finally(() => setLoading(false));
  }, [user]);

  if (loading) return <Spinner />;

  if (user.role === 'department_head') {
    const free = capacity.filter(m => !m.active_projects?.length);
    const busy = capacity.filter(m => m.active_projects?.length > 0);
    return (
      <div>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>My Team Capacity</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{user.department_name} · {capacity.length} members</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px,1fr))', gap: 14, marginBottom: 24 }}>
          <StatCard label="Total Members" value={capacity.length} icon={Users} color="purple" />
          <StatCard label="Available" value={free.length} icon={CheckCircle} color="green" />
          <StatCard label="On Projects" value={busy.length} icon={AlertCircle} color="amber" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px,1fr))', gap: 12 }}>
          {capacity.map(m => (
            <Card key={m.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <p style={{ fontWeight: 600, fontSize: 13 }}>{m.full_name}</p>
                <Badge color={m.active_projects?.length ? 'amber' : 'green'}>
                  {m.active_projects?.length ? `${m.active_projects.length} project(s)` : 'Free'}
                </Badge>
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>{m.email}</p>
              {m.active_projects?.map(p => (
                <div key={p.project_id} style={{ fontSize: 11, padding: '4px 8px', borderRadius: 4, background: 'var(--bg)', marginBottom: 3 }}>
                  <span style={{ fontWeight: 500 }}>{p.project_name}</span>
                  <Badge color={p.project_priority === 'critical' ? 'red' : p.project_priority === 'high' ? 'amber' : 'blue'} className="ml-2">{p.project_priority}</Badge>
                </div>
              ))}
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Capacity Overview</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>All departments and their current utilization</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px,1fr))', gap: 14 }}>
        {departments.map(d => (
          <Card key={d.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <p style={{ fontWeight: 600, fontSize: 14 }}>{d.name}</p>
              <Badge color={d.active_allocations > 0 ? 'amber' : 'green'}>{d.active_allocations} active</Badge>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Head: {d.head_name || 'Unassigned'}</p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{d.total_employees} employees</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function Departments() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api.get('/departments').then(r => setDepartments(r.data)).finally(() => setLoading(false)); }, []);
  if (loading) return <Spinner />;
  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Departments</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px,1fr))', gap: 14 }}>
        {departments.map(d => (
          <Card key={d.id}>
            <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>{d.name}</p>
            {d.description && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>{d.description}</p>}
            <p style={{ fontSize: 12, marginBottom: 2 }}>Head: <strong>{d.head_name || 'Unassigned'}</strong></p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{d.total_employees} members · {d.active_allocations} currently on projects</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => { api.get('/users').then(r => setUsers(r.data)).finally(() => setLoading(false)); }, []);

  const toggle = async (uid) => {
    try {
      const res = await api.patch(`/users/${uid}/toggle-active`);
      setUsers(users.map(u => u.id === uid ? { ...u, is_active: res.data.is_active } : u));
    } catch {}
  };

  if (loading) return <Spinner />;
  const ROLE_COLOR = { pmo: 'purple', department_head: 'teal', employee: 'green' };

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Users ({users.length})</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px,1fr))', gap: 12 }}>
        {users.map(u => (
          <Card key={u.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <p style={{ fontWeight: 600, fontSize: 13 }}>{u.full_name}</p>
              <Badge color={u.is_active ? 'green' : 'red'}>{u.is_active ? 'Active' : 'Inactive'}</Badge>
            </div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{u.email}</p>
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              <Badge color={ROLE_COLOR[u.role]}>{u.role.replace('_', ' ')}</Badge>
              {u.department_name && <Badge color="default">{u.department_name}</Badge>}
            </div>
            {user.role === 'pmo' && u.role !== 'pmo' && (
              <button onClick={() => toggle(u.id)}
                style={{ fontSize: 11, color: u.is_active ? 'var(--red)' : 'var(--green)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}>
                {u.is_active ? 'Deactivate' : 'Reactivate'}
              </button>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
