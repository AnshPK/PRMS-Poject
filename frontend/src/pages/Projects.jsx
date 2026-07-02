import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import { Button, Select, Spinner, EmptyState } from '../components/common/UI';
import ProjectCard from '../components/shared/ProjectCard';
import { FolderKanban, Plus, Search } from 'lucide-react';

export default function Projects() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', priority: '', search: '' });

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.priority) params.set('priority', filters.priority);
      if (filters.search) params.set('search', filters.search);
      const res = await api.get(`/projects?${params}`);
      setProjects(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>
            {user.role === 'pmo' ? 'All Projects' : user.role === 'department_head' ? 'My Department\'s Projects' : 'My Projects'}
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {projects.length} project{projects.length !== 1 ? 's' : ''} found
          </p>
        </div>
        {user.role === 'pmo' && (
          <Button onClick={() => navigate('/projects/new')}>
            <Plus size={15} /> New Project
          </Button>
        )}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input
            placeholder="Search projects..."
            value={filters.search}
            onChange={e => setFilters({ ...filters, search: e.target.value })}
            style={{ width: '100%', padding: '8px 10px 8px 32px', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 13, outline: 'none' }}
          />
        </div>
        <Select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })} style={{ flex: '0 0 160px' }}>
          <option value="">All Statuses</option>
          <option value="planning">Planning</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </Select>
        <Select value={filters.priority} onChange={e => setFilters({ ...filters, priority: e.target.value })} style={{ flex: '0 0 160px' }}>
          <option value="">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </Select>
        {(filters.status || filters.priority || filters.search) && (
          <Button variant="ghost" size="sm" onClick={() => setFilters({ status: '', priority: '', search: '' })}>
            Clear filters
          </Button>
        )}
      </div>

      {loading ? <Spinner /> : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description={user.role === 'pmo' ? 'Create your first project to get started' : 'No projects match your current role or filters'}
          action={user.role === 'pmo' ? <Button onClick={() => navigate('/projects/new')}><Plus size={14} />New Project</Button> : null}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
          {projects.map(p => <ProjectCard key={p.id} project={p} />)}
        </div>
      )}
    </div>
  );
}
