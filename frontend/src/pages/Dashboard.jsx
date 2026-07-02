import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import api from '../services/api';
import { StatCard, Card, Badge, Spinner, EmptyState } from '../components/common/UI';
import ProjectCard from '../components/shared/ProjectCard';
import { FolderKanban, Inbox, Users, AlertCircle, CheckCircle, PauseCircle, BarChart3 } from 'lucide-react';

function PMODashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [sRes, pRes] = await Promise.all([
          api.get('/projects/stats'),
          api.get('/projects'),
        ]);
        setStats(sRes.data);
        setProjects(pRes.data.slice(0, 6));
      } catch (err) {
        console.error('Dashboard load error:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <Spinner />;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Portfolio Overview</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>All projects and resources across the organization</p>
      </div>

      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 14, marginBottom: 24 }}>
          <StatCard label="Total Projects" value={stats.total_projects || 0} icon={FolderKanban} color="purple" />
          <StatCard label="Active" value={stats.active_projects || 0} icon={CheckCircle} color="green" />
          <StatCard label="Planning" value={stats.planning_projects || 0} icon={BarChart3} color="blue" />
          <StatCard label="On Hold" value={stats.on_hold_projects || 0} icon={PauseCircle} color="amber" />
          <StatCard label="Pending Requests" value={stats.pending_requests || 0} icon={Inbox} color="red" />
          {parseInt(stats.overdue_projects) > 0 && (
            <StatCard label="Overdue" value={stats.overdue_projects} icon={AlertCircle} color="red" />
          )}
        </div>
      )}

      {stats?.department_utilization?.length > 0 && (
        <Card style={{ marginBottom: 24 }}>
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Department Utilization</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {stats.department_utilization.map(d => (
              <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'var(--bg)', borderRadius: 6, border: '1px solid var(--border)' }}>
                <Users size={12} style={{ color: 'var(--text-muted)' }} />
                <span style={{ fontSize: 12 }}>{d.name}</span>
                <Badge color={parseInt(d.allocated) > 0 ? 'amber' : 'default'}>{d.allocated} active</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <p style={{ fontSize: 14, fontWeight: 600 }}>Recent Projects</p>
        <button onClick={() => navigate('/projects')} style={{ fontSize: 12, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}>
          View all →
        </button>
      </div>
      {projects.length === 0 ? (
        <EmptyState icon={FolderKanban} title="No projects yet" description="Create your first project to get started" />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
          {projects.map(p => <ProjectCard key={p.id} project={p} />)}
        </div>
      )}
    </div>
  );
}

function DeptHeadDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [capacity, setCapacity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [pRes, rRes] = await Promise.all([
          api.get('/projects'),
          api.get('/requests?status=pending'),
        ]);
        setProjects(pRes.data);
        setPendingRequests(rRes.data);
        if (user.department_id) {
          const cRes = await api.get(`/departments/${user.department_id}/capacity`);
          setCapacity(cRes.data);
        }
      } catch (err) {
        console.error('Dashboard load error:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user.department_id]);

  if (loading) return <Spinner />;

  const free = capacity.filter(m => !m.active_projects?.length);

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Department Dashboard</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{user.department_name} · {capacity.length} team members</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 14, marginBottom: 24 }}>
        <StatCard label="My Projects" value={projects.length} icon={FolderKanban} color="purple" />
        <StatCard label="Pending Requests" value={pendingRequests.length} icon={Inbox} color={pendingRequests.length > 0 ? 'red' : 'default'} />
        <StatCard label="Team Members" value={capacity.length} icon={Users} color="blue" />
        <StatCard label="Available" value={free.length} icon={CheckCircle} color="green" />
      </div>

      {pendingRequests.length > 0 && (
        <Card style={{ marginBottom: 20, border: '1px solid rgba(251,191,36,0.3)', background: 'var(--amber-dim)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Inbox size={16} style={{ color: 'var(--amber)' }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--amber)' }}>
                {pendingRequests.length} resource request{pendingRequests.length > 1 ? 's' : ''} awaiting your response
              </span>
            </div>
            <button onClick={() => navigate('/requests')}
              style={{ fontSize: 12, color: 'var(--amber)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
              Review now →
            </button>
          </div>
        </Card>
      )}

      <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 14 }}>Projects with My Team</p>
      {projects.length === 0 ? (
        <EmptyState icon={FolderKanban} title="No projects yet" description="Your team hasn't been allocated to any project yet" />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
          {projects.map(p => <ProjectCard key={p.id} project={p} />)}
        </div>
      )}
    </div>
  );
}

function EmployeeDashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/projects').then(res => setProjects(res.data)).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>My Assignments</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Welcome back, {user.full_name.split(' ')[0]}.</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 14, marginBottom: 24 }}>
        <StatCard label="My Projects" value={projects.length} icon={FolderKanban} color="purple" />
        <StatCard label="Active" value={projects.filter(p => p.status === 'active').length} icon={CheckCircle} color="green" />
      </div>
      {projects.length === 0 ? (
        <EmptyState icon={FolderKanban} title="No active assignments" description="You haven't been allocated to any project yet." />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
          {projects.map(p => <ProjectCard key={p.id} project={p} />)}
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  if (user?.role === 'pmo') return <PMODashboard />;
  if (user?.role === 'department_head') return <DeptHeadDashboard />;
  return <EmployeeDashboard />;
}
