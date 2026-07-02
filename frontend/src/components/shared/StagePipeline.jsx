import React from 'react';
import { CheckCircle2, Circle, Clock, AlertTriangle } from 'lucide-react';
import { Badge } from '../common/UI';

const STATUS_CONFIG = {
  done:        { color: 'green', icon: CheckCircle2, label: 'Done' },
  in_progress: { color: 'amber', icon: Clock,        label: 'In Progress' },
  pending:     { color: 'default', icon: Circle,     label: 'Pending' },
  skipped:     { color: 'default', icon: Circle,     label: 'Skipped' },
};

export default function StagePipeline({ stages = [], returns = [], compact = false }) {
  if (!stages.length) return (
    <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>No stages defined</p>
  );

  const openReturns = returns.filter(r => r.status === 'open');

  return (
    <div>
      {/* Pipeline strip */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 0, overflowX: 'auto', paddingBottom: 8 }}>
        {stages.map((stage, i) => {
          const cfg = STATUS_CONFIG[stage.status] || STATUS_CONFIG.pending;
          const Icon = cfg.icon;
          const isActive = stage.status === 'in_progress';
          const isDone = stage.status === 'done';
          const hasReturn = openReturns.some(r => r.to_stage_id === stage.id || r.from_stage_id === stage.id);

          return (
            <React.Fragment key={stage.id}>
              <div style={{
                flex: compact ? '0 0 auto' : 1,
                minWidth: compact ? 120 : 140,
                padding: '10px 12px',
                borderRadius: i === 0 ? '8px 0 0 8px' : i === stages.length - 1 ? '0 8px 8px 0' : 0,
                border: `1px solid ${isActive ? 'rgba(251,191,36,0.4)' : isDone ? 'rgba(74,222,128,0.25)' : 'var(--border)'}`,
                background: isActive ? 'rgba(251,191,36,0.07)' : isDone ? 'rgba(74,222,128,0.05)' : 'var(--bg-card)',
                borderLeft: i > 0 ? 'none' : undefined,
                position: 'relative',
              }}>
                {/* Active indicator bar */}
                {isActive && (
                  <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, height: 2,
                    background: 'var(--amber)', borderRadius: '0 0 2px 2px',
                  }} />
                )}
                {hasReturn && (
                  <div style={{ position: 'absolute', top: 4, right: 4 }}>
                    <AlertTriangle size={10} style={{ color: 'var(--red)' }} />
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Icon size={12} style={{ color: isActive ? 'var(--amber)' : isDone ? 'var(--green)' : 'var(--text-dim)', flexShrink: 0 }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: isActive ? 'var(--amber)' : isDone ? 'var(--green)' : 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {stage.stage_name}
                  </span>
                </div>
                <p style={{ fontSize: 10, color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>{stage.department_name}</p>
                <div style={{ marginTop: 4 }}>
                  <Badge color={cfg.color} className="text-xs">{cfg.label}</Badge>
                </div>
                {isActive && stage.planned_end && (
                  <p style={{ fontSize: 10, marginTop: 4, color: 'var(--text-dim)' }}>
                    Due {new Date(stage.planned_end).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </p>
                )}
              </div>

              {/* Arrow connector */}
              {i < stages.length - 1 && (
                <div style={{
                  display: 'flex', alignItems: 'center', zIndex: 1,
                  color: isDone ? 'var(--green)' : 'var(--border)',
                  fontSize: 14, lineHeight: 1, flexShrink: 0,
                  background: 'var(--bg)', padding: '0 2px',
                  border: '1px solid var(--border)', borderLeft: 'none', borderRight: 'none',
                }}>▶</div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Open returns warning */}
      {openReturns.length > 0 && (
        <div style={{
          marginTop: 10, padding: '8px 12px', borderRadius: 6,
          background: 'var(--red-dim)', border: '1px solid rgba(248,113,113,0.3)',
          display: 'flex', alignItems: 'flex-start', gap: 8,
        }}>
          <AlertTriangle size={14} style={{ color: 'var(--red)', flexShrink: 0, marginTop: 1 }} />
          <div>
            <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--red)', marginBottom: 2 }}>
              {openReturns.length} open stage return{openReturns.length > 1 ? 's' : ''}
            </p>
            {openReturns.map(r => (
              <p key={r.id} style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {r.from_stage_name} → {r.to_stage_name}: {r.reason.slice(0, 80)}{r.reason.length > 80 ? '…' : ''}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
