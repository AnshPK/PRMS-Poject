import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Users, AlertCircle, Clock } from 'lucide-react';
import { Card, Badge } from '../common/UI';

const PRIORITY_COLOR = { low: 'teal', medium: 'blue', high: 'amber', critical: 'red' };
const STATUS_COLOR = { planning: 'blue', active: 'green', on_hold: 'amber', completed: 'default', cancelled: 'red' };

export default function ProjectCard({ project }) {
  const navigate = useNavigate();

  const isOverdue = project.end_date && new Date(project.end_date) < new Date()
    && !['completed', 'cancelled'].includes(project.status);

  return (
    <Card onClick={() => navigate(`/projects/${project.id}`)} style={{ cursor: 'pointer' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <div style={{ flex: 1, marginRight: 10 }}>
          <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 4, lineHeight: 1.3 }}>{project.name}</p>
          {project.client_name && (
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Client: {project.client_name}</p>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
          <Badge color={PRIORITY_COLOR[project.priority] || 'default'}>
            {project.priority?.toUpperCase()}
          </Badge>
          <Badge color={STATUS_COLOR[project.status] || 'default'}>
            {project.status?.replace('_', ' ')}
          </Badge>
        </div>
      </div>

      {/* Description */}
      {project.description && (
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10, lineHeight: 1.5,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {project.description}
        </p>
      )}

      {/* Current stage */}
      {project.current_stage && (
        <div style={{ marginBottom: 10, padding: '5px 9px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 5,
          background: 'var(--amber-dim)', border: '1px solid rgba(251,191,36,0.25)' }}>
          <Clock size={11} style={{ color: 'var(--amber)' }} />
          <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--amber)' }}>
            Active: {project.current_stage}
          </span>
        </div>
      )}

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
        {project.end_date && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11,
            color: isOverdue ? 'var(--red)' : 'var(--text-muted)' }}>
            {isOverdue ? <AlertCircle size={11} /> : <Calendar size={11} />}
            {isOverdue ? 'Overdue · ' : ''}{new Date(project.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        )}
        {(project.total_allocated || project.dept_allocated) && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
            <Users size={11} />
            {project.total_allocated || project.dept_allocated} allocated
          </span>
        )}
      </div>
    </Card>
  );
}
