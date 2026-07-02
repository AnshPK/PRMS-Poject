import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import { Card, Badge, Button, Modal, Textarea, Select, Spinner } from '../components/common/UI';
import StagePipeline from '../components/shared/StagePipeline';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Calendar, User, Users, FileText,
  CheckCircle2, AlertTriangle, Upload, Trash2, ExternalLink, RotateCcw
} from 'lucide-react';

const PRIORITY_COLOR = { low: 'teal', medium: 'blue', high: 'amber', critical: 'red' };
const STATUS_COLOR = { planning: 'blue', active: 'green', on_hold: 'amber', completed: 'default', cancelled: 'red' };

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [completeModal, setCompleteModal] = useState({ open: false, stage: null, note: '' });
  const [returnModal, setReturnModal] = useState({ open: false, stage: null, toStageId: '', reason: '', severity: 'major' });
  const [uploadModal, setUploadModal] = useState({ open: false, title: '', description: '', docType: 'other', stageId: '', file: null });
  const [submitting, setSubmitting] = useState(false);

  const fetchProject = useCallback(async () => {
    try {
      const res = await api.get(`/projects/${id}`);
      setProject(res.data);
    } catch (err) {
      toast.error('Failed to load project');
      navigate('/projects');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchProject(); }, [fetchProject]);

  // ── Actions ────────────────────────────────────────────────────────

  const handleCompleteStage = async () => {
    setSubmitting(true);
    try {
      await api.patch(`/stages/${completeModal.stage.id}/complete`, { completion_note: completeModal.note });
      toast.success('Stage marked complete');
      setCompleteModal({ open: false, stage: null, note: '' });
      fetchProject();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to complete stage');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRaiseReturn = async () => {
    if (!returnModal.toStageId || !returnModal.reason.trim()) {
      toast.error('Select a target stage and provide a reason');
      return;
    }
    setSubmitting(true);
    try {
      await api.post(`/stages/${returnModal.stage.id}/return`, {
        to_stage_id: returnModal.toStageId,
        reason: returnModal.reason,
        severity: returnModal.severity,
      });
      toast.success('Stage return raised');
      setReturnModal({ open: false, stage: null, toStageId: '', reason: '', severity: 'major' });
      fetchProject();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to raise return');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadDoc = async () => {
    if (!uploadModal.file || !uploadModal.title.trim()) {
      toast.error('File and title required');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadModal.file);
      fd.append('project_id', id);
      fd.append('title', uploadModal.title);
      fd.append('description', uploadModal.description);
      fd.append('doc_type', uploadModal.docType);
      if (uploadModal.stageId) fd.append('stage_id', uploadModal.stageId);
      await api.post('/documents', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Document uploaded');
      setUploadModal({ open: false, title: '', description: '', docType: 'other', stageId: '', file: null });
      fetchProject();
    } catch (err) {
      toast.error('Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm('Delete this document?')) return;
    try {
      await api.delete(`/documents/${docId}`);
      toast.success('Deleted');
      fetchProject();
    } catch { toast.error('Failed to delete'); }
  };

  if (loading) return <Spinner />;
  if (!project) return null;

  const myStage = project.stages?.find(s => s.department_id === user.department_id && s.status === 'in_progress');
  const prevStages = project.stages?.filter(s => s.status === 'done');

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* Back */}
      <button onClick={() => navigate('/projects')} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, marginBottom: 20 }}>
        <ArrowLeft size={14} /> Back to Projects
      </button>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, flex: 1 }}>{project.name}</h1>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Badge color={PRIORITY_COLOR[project.priority]}>{project.priority?.toUpperCase()}</Badge>
            <Badge color={STATUS_COLOR[project.status]}>{project.status?.replace('_', ' ')}</Badge>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 12, color: 'var(--text-muted)' }}>
          {project.client_name && <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><User size={11} />Client: {project.client_name}</span>}
          {project.start_date && <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={11} />{new Date(project.start_date).toLocaleDateString()} – {project.end_date ? new Date(project.end_date).toLocaleDateString() : 'TBD'}</span>}
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><User size={11} />Created by {project.created_by_name}</span>
        </div>
      </div>

      {/* Stage Pipeline */}
      <Card style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Project Pipeline</p>
        <StagePipeline stages={project.stages} returns={project.stage_returns} />

        {/* Stage actions for dept head */}
        {user.role !== 'employee' && myStage && (
          <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Button size="sm" variant="success" onClick={() => setCompleteModal({ open: true, stage: myStage, note: '' })}>
              <CheckCircle2 size={13} /> Mark "{myStage.stage_name}" Complete
            </Button>
            <Button size="sm" variant="danger" onClick={() => setReturnModal({ open: true, stage: myStage, toStageId: '', reason: '', severity: 'major' })}>
              <RotateCcw size={13} /> Raise Stage Return
            </Button>
          </div>
        )}
      </Card>

      {/* Details grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14, marginBottom: 14 }}>
        {project.description && (
          <Card>
            <p style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>DESCRIPTION</p>
            <p style={{ fontSize: 13, lineHeight: 1.6 }}>{project.description}</p>
          </Card>
        )}
        {project.objectives && (
          <Card>
            <p style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>OBJECTIVES</p>
            <p style={{ fontSize: 13, lineHeight: 1.6 }}>{project.objectives}</p>
          </Card>
        )}
        {project.scope && (
          <Card>
            <p style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>SCOPE</p>
            <p style={{ fontSize: 13, lineHeight: 1.6 }}>{project.scope}</p>
          </Card>
        )}
        {project.notes && (
          <Card>
            <p style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>NOTES</p>
            <p style={{ fontSize: 13, lineHeight: 1.6 }}>{project.notes}</p>
          </Card>
        )}
      </div>

      {/* Allocations */}
      {project.allocations?.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
            <Users size={14} style={{ display: 'inline', marginRight: 6 }} />
            Team Allocations ({project.allocations.length})
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
            {project.allocations.map(a => (
              <div key={a.id} style={{ padding: '8px 12px', borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 2 }}>{a.full_name}</p>
                <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{a.department_name}</p>
                {a.start_date && <p style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 2 }}>{new Date(a.start_date).toLocaleDateString()} → {a.end_date ? new Date(a.end_date).toLocaleDateString() : '—'}</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Resource requests (PMO + dept head) */}
      {user.role !== 'employee' && project.resource_requests?.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Resource Requests</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {project.resource_requests.map(rr => (
              <div key={rr.id} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--bg)', border: '1px solid var(--border)', cursor: 'pointer' }}
                onClick={() => navigate(`/requests/${rr.id}`)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{rr.department_name}</span>
                  <Badge color={rr.status === 'accepted' ? 'green' : rr.status === 'countered' ? 'amber' : rr.status === 'rejected' ? 'red' : 'blue'}>
                    {rr.status} · Round {rr.current_round}
                  </Badge>
                </div>
                <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Headcount: {rr.headcount} · {rr.instructions?.slice(0, 80) || 'No instructions'}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Documents */}
      <Card style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <p style={{ fontSize: 13, fontWeight: 600 }}>
            <FileText size={14} style={{ display: 'inline', marginRight: 6 }} />
            Documents ({project.documents?.length || 0})
          </p>
          <Button size="sm" variant="outline" onClick={() => setUploadModal({ open: true, title: '', description: '', docType: 'other', stageId: '', file: null })}>
            <Upload size={12} /> Upload
          </Button>
        </div>
        {!project.documents?.length ? (
          <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No documents uploaded yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {project.documents.map(doc => (
              <div key={doc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 12, fontWeight: 500, marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.title}</p>
                  <p style={{ fontSize: 10, color: 'var(--text-muted)' }}>{doc.doc_type} · {doc.uploaded_by_name} · {doc.stage_name ? `Stage: ${doc.stage_name}` : 'Project level'}</p>
                </div>
                <div style={{ display: 'flex', gap: 4, marginLeft: 10 }}>
                  <a href={`http://localhost:5000${doc.file_url}`} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="ghost"><ExternalLink size={12} /></Button>
                  </a>
                  {doc.uploaded_by === user.id && (
                    <Button size="sm" variant="danger" onClick={() => handleDeleteDoc(doc.id)}><Trash2 size={12} /></Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Stage Returns history */}
      {project.stage_returns?.length > 0 && (
        <Card>
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
            <AlertTriangle size={14} style={{ display: 'inline', marginRight: 6, color: 'var(--amber)' }} />
            Stage Return History ({project.stage_returns.length})
          </p>
          {project.stage_returns.map(r => (
            <div key={r.id} style={{ padding: '8px 12px', borderRadius: 6, marginBottom: 6, background: 'var(--bg)', border: `1px solid ${r.status === 'open' ? 'rgba(248,113,113,0.3)' : 'var(--border)'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 500 }}>{r.from_stage_name} → {r.to_stage_name}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Badge color={r.severity === 'critical' ? 'red' : r.severity === 'major' ? 'amber' : 'default'}>{r.severity}</Badge>
                  <Badge color={r.status === 'open' ? 'red' : 'green'}>{r.status}</Badge>
                </div>
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.reason}</p>
              <p style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 3 }}>Raised by {r.raised_by_name}</p>
            </div>
          ))}
        </Card>
      )}

      {/* ── Modals ─────────────────────────────────────────────────────── */}

      {/* Complete stage modal */}
      <Modal open={completeModal.open} onClose={() => setCompleteModal({ open: false, stage: null, note: '' })} title={`Complete Stage: ${completeModal.stage?.stage_name}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Marking this stage as complete will activate the next stage and notify the PMO via email.</p>
          <Textarea label="Completion note (optional)" rows={3} placeholder="Summary of what was completed..." value={completeModal.note} onChange={e => setCompleteModal({ ...completeModal, note: e.target.value })} />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setCompleteModal({ open: false, stage: null, note: '' })}>Cancel</Button>
            <Button variant="success" loading={submitting} onClick={handleCompleteStage}><CheckCircle2 size={13} />Mark Complete</Button>
          </div>
        </div>
      </Modal>

      {/* Raise return modal */}
      <Modal open={returnModal.open} onClose={() => setReturnModal({ open: false, stage: null, toStageId: '', reason: '', severity: 'major' })} title="Raise Stage Return">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Send this project back to a previous stage for rework. This will notify the responsible department and PMO.</p>
          <Select label="Return to stage" value={returnModal.toStageId} onChange={e => setReturnModal({ ...returnModal, toStageId: e.target.value })}>
            <option value="">Select stage...</option>
            {prevStages?.map(s => <option key={s.id} value={s.id}>{s.stage_name} ({s.department_name})</option>)}
          </Select>
          <Select label="Severity" value={returnModal.severity} onChange={e => setReturnModal({ ...returnModal, severity: e.target.value })}>
            <option value="minor">Minor</option>
            <option value="major">Major</option>
            <option value="critical">Critical</option>
          </Select>
          <Textarea label="Reason (required)" rows={3} placeholder="Describe the issue or what needs to be reworked..." value={returnModal.reason} onChange={e => setReturnModal({ ...returnModal, reason: e.target.value })} />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setReturnModal({ open: false, stage: null, toStageId: '', reason: '', severity: 'major' })}>Cancel</Button>
            <Button variant="danger" loading={submitting} onClick={handleRaiseReturn}><RotateCcw size={13} />Raise Return</Button>
          </div>
        </div>
      </Modal>

      {/* Upload document modal */}
      <Modal open={uploadModal.open} onClose={() => setUploadModal({ open: false, title: '', description: '', docType: 'other', stageId: '', file: null })} title="Upload Document">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>File</label>
            <input type="file" onChange={e => setUploadModal({ ...uploadModal, file: e.target.files[0] })}
              style={{ fontSize: 12, color: 'var(--text-muted)', width: '100%' }} />
          </div>
          <input placeholder="Document title" value={uploadModal.title} onChange={e => setUploadModal({ ...uploadModal, title: e.target.value })}
            style={{ padding: '8px 12px', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 13, outline: 'none' }} />
          <Select value={uploadModal.docType} onChange={e => setUploadModal({ ...uploadModal, docType: e.target.value })}>
            <option value="requirement">Requirement</option>
            <option value="design">Design</option>
            <option value="test_case">Test Case</option>
            <option value="sign_off">Sign-off</option>
            <option value="meeting_minutes">Meeting Minutes</option>
            <option value="other">Other</option>
          </Select>
          <Select value={uploadModal.stageId} onChange={e => setUploadModal({ ...uploadModal, stageId: e.target.value })}>
            <option value="">Project level (not stage-specific)</option>
            {project.stages?.map(s => <option key={s.id} value={s.id}>{s.stage_name}</option>)}
          </Select>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setUploadModal({ open: false, title: '', description: '', docType: 'other', stageId: '', file: null })}>Cancel</Button>
            <Button loading={submitting} onClick={handleUploadDoc}><Upload size={13} />Upload</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
