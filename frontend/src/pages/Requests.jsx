import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../store/AuthContext';
import { Card, Badge, Button, Modal, Textarea, Spinner, EmptyState } from '../components/common/UI';
import toast from 'react-hot-toast';
import { Inbox, ArrowLeft, CheckCircle2, XCircle, MessageSquare, User } from 'lucide-react';

const STATUS_COLOR = { pending: 'blue', accepted: 'green', countered: 'amber', rejected: 'red', cancelled: 'default' };

/* ── Requests List ────────────────────────────────────────────────── */
export function Requests() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    api.get('/requests').then(r => setRequests(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>
          {user.role === 'pmo' ? 'Resource Requests (Outgoing)' : 'Resource Inbox'}
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {user.role === 'pmo' ? 'Track all resource requests sent to departments' : 'Respond to resource requests from the PMO'}
        </p>
      </div>

      {requests.length === 0 ? (
        <EmptyState icon={Inbox} title="No requests" description={user.role === 'pmo' ? 'Create a project with resource requests to see them here' : 'No resource requests from PMO yet'} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {requests.map(rr => (
            <Card key={rr.id} onClick={() => navigate(`/requests/${rr.id}`)} style={{ cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{rr.project_name}</p>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Department: <strong style={{ color: 'var(--text)' }}>{rr.department_name}</strong> · Headcount: <strong style={{ color: 'var(--text)' }}>{rr.headcount}</strong>
                  </p>
                  {rr.instructions && (
                    <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{rr.instructions.slice(0, 100)}{rr.instructions.length > 100 ? '…' : ''}</p>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                  <Badge color={STATUS_COLOR[rr.status]}>{rr.status}</Badge>
                  <Badge color={rr.project_priority === 'critical' ? 'red' : rr.project_priority === 'high' ? 'amber' : 'blue'}>
                    {rr.project_priority?.toUpperCase()}
                  </Badge>
                  <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>Round {rr.current_round}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Request Detail ───────────────────────────────────────────────── */
export function RequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [respondModal, setRespondModal] = useState({ open: false, action: '' });
  const [respondForm, setRespondForm] = useState({ note: '', headcount: '', selectedEmployees: [] });
  const [pmoRespondModal, setPmoRespondModal] = useState({ open: false, action: '' });
  const [pmoNote, setPmoNote] = useState('');

  const fetch = useCallback(async () => {
    try {
      const res = await api.get(`/requests/${id}`);
      setRequest(res.data);
      setRespondForm(f => ({ ...f, headcount: res.data.headcount }));
    } catch { toast.error('Failed to load request'); navigate('/requests'); }
    finally { setLoading(false); }
  }, [id, navigate]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleDeptRespond = async () => {
    setSubmitting(true);
    try {
      await api.post(`/requests/${id}/respond`, {
        action: respondModal.action,
        note: respondForm.note,
        headcount: respondForm.headcount ? parseInt(respondForm.headcount) : undefined,
        employee_ids: respondModal.action === 'accepted' ? respondForm.selectedEmployees : undefined,
      });
      toast.success(`Response submitted`);
      setRespondModal({ open: false, action: '' });
      setRespondForm({ note: '', headcount: request.headcount, selectedEmployees: [] });
      fetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to respond');
    } finally { setSubmitting(false); }
  };

  const handlePmoRespond = async () => {
    setSubmitting(true);
    try {
      await api.post(`/requests/${id}/pmo-respond`, { action: pmoRespondModal.action, note: pmoNote });
      toast.success('Response submitted');
      setPmoRespondModal({ open: false, action: '' });
      setPmoNote('');
      fetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to respond');
    } finally { setSubmitting(false); }
  };

  const toggleEmployee = (empId) => {
    const sel = respondForm.selectedEmployees;
    setRespondForm({ ...respondForm, selectedEmployees: sel.includes(empId) ? sel.filter(e => e !== empId) : [...sel, empId] });
  };

  if (loading) return <Spinner />;
  if (!request) return null;

  const canDeptRespond = user.role === 'department_head' && ['pending', 'countered'].includes(request.status);
  const canPmoRespond = user.role === 'pmo' && request.status === 'countered';

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <button onClick={() => navigate('/requests')} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, marginBottom: 20 }}>
        <ArrowLeft size={14} /> Back to Requests
      </button>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>{request.project_name}</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Resource request for {request.department_name}</p>
        </div>
        <Badge color={STATUS_COLOR[request.status]}>{request.status} · Round {request.current_round}</Badge>
      </div>

      {/* Request details */}
      <Card style={{ marginBottom: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
          <div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>HEADCOUNT</p>
            <p style={{ fontSize: 20, fontWeight: 700 }}>{request.headcount}</p>
          </div>
          <div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>PRIORITY</p>
            <Badge color={request.project_priority === 'critical' ? 'red' : request.project_priority === 'high' ? 'amber' : 'blue'}>
              {request.project_priority?.toUpperCase()}
            </Badge>
          </div>
          {request.start_date && (
            <div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>TIMELINE</p>
              <p style={{ fontSize: 13 }}>{new Date(request.start_date).toLocaleDateString()} → {request.end_date ? new Date(request.end_date).toLocaleDateString() : 'TBD'}</p>
            </div>
          )}
        </div>
        {request.instructions && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>PMO INSTRUCTIONS</p>
            <p style={{ fontSize: 13, lineHeight: 1.6 }}>{request.instructions}</p>
          </div>
        )}
      </Card>

      {/* Team members (for dept head) */}
      {request.team_members?.length > 0 && user.role === 'department_head' && (
        <Card style={{ marginBottom: 14 }}>
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Your Team ({request.team_members.length} members)</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
            {request.team_members.map(m => (
              <div key={m.id} style={{ padding: '8px 12px', borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <p style={{ fontSize: 12, fontWeight: 500 }}>{m.full_name}</p>
                <p style={{ fontSize: 11, color: m.current_projects > 0 ? 'var(--amber)' : 'var(--green)' }}>
                  {m.current_projects > 0 ? `${m.current_projects} active project${m.current_projects > 1 ? 's' : ''}` : 'Available'}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Negotiation history */}
      <Card style={{ marginBottom: 14 }}>
        <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Negotiation History</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {request.rounds?.map(round => (
            <div key={round.id} style={{
              padding: '10px 14px', borderRadius: 8,
              background: round.actor_role === 'pmo' ? 'rgba(124,106,247,0.07)' : 'var(--bg)',
              border: `1px solid ${round.actor_role === 'pmo' ? 'rgba(124,106,247,0.25)' : 'var(--border)'}`,
              marginLeft: round.actor_role === 'pmo' ? 0 : 20,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <User size={12} style={{ color: 'var(--text-muted)' }} />
                  <span style={{ fontSize: 12, fontWeight: 500 }}>{round.responder_name}</span>
                  <Badge color={round.actor_role === 'pmo' ? 'purple' : 'teal'}>{round.actor_role === 'pmo' ? 'PMO' : 'Dept Head'}</Badge>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Badge color={round.action === 'accepted' ? 'green' : round.action === 'countered' ? 'amber' : round.action === 'rejected' ? 'red' : 'blue'}>
                    {round.action}
                  </Badge>
                  <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>Round {round.round_number}</span>
                </div>
              </div>
              {round.headcount && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 2 }}>Headcount: {round.headcount}</p>}
              {round.note && <p style={{ fontSize: 13, lineHeight: 1.5 }}>{round.note}</p>}
              <p style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 4 }}>{new Date(round.created_at).toLocaleString()}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Actions */}
      {canDeptRespond && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="success" onClick={() => setRespondModal({ open: true, action: 'accepted' })}>
            <CheckCircle2 size={14} /> Accept Request
          </Button>
          <Button variant="outline" onClick={() => setRespondModal({ open: true, action: 'countered' })}>
            <MessageSquare size={14} /> Counter-propose
          </Button>
          <Button variant="danger" onClick={() => setRespondModal({ open: true, action: 'rejected' })}>
            <XCircle size={14} /> Reject
          </Button>
        </div>
      )}
      {canPmoRespond && (
        <div style={{ display: 'flex', gap: 10 }}>
          <Button variant="success" onClick={() => setPmoRespondModal({ open: true, action: 'accepted' })}>
            <CheckCircle2 size={14} /> Accept Counter-proposal
          </Button>
          <Button variant="danger" onClick={() => setPmoRespondModal({ open: true, action: 'rejected' })}>
            <XCircle size={14} /> Reject Counter-proposal
          </Button>
        </div>
      )}

      {/* Dept Head respond modal */}
      <Modal open={respondModal.open} onClose={() => setRespondModal({ open: false, action: '' })}
        title={respondModal.action === 'accepted' ? 'Accept & Nominate Team' : respondModal.action === 'countered' ? 'Submit Counter-proposal' : 'Reject Request'}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {respondModal.action === 'accepted' && (
            <>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Select the team members you are allocating to this project. PMO requested {request.headcount}.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
                {request.team_members?.map(m => (
                  <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 6,
                    background: respondForm.selectedEmployees.includes(m.id) ? 'var(--accent-dim)' : 'var(--bg)',
                    border: `1px solid ${respondForm.selectedEmployees.includes(m.id) ? 'var(--accent)' : 'var(--border)'}`,
                    cursor: 'pointer' }}>
                    <input type="checkbox" checked={respondForm.selectedEmployees.includes(m.id)} onChange={() => toggleEmployee(m.id)} />
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 500 }}>{m.full_name}</p>
                      <p style={{ fontSize: 11, color: m.current_projects > 0 ? 'var(--amber)' : 'var(--green)' }}>
                        {m.current_projects > 0 ? `${m.current_projects} active project(s)` : 'Available'}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{respondForm.selectedEmployees.length} selected</p>
            </>
          )}
          {respondModal.action === 'countered' && (
            <>
              <input type="number" min="1" placeholder="Proposed headcount" value={respondForm.headcount}
                onChange={e => setRespondForm({ ...respondForm, headcount: e.target.value })}
                style={{ padding: '8px 12px', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 13, outline: 'none' }} />
            </>
          )}
          <Textarea rows={3} placeholder={respondModal.action === 'rejected' ? 'Reason for rejection...' : 'Add a note for the PMO...'} value={respondForm.note} onChange={e => setRespondForm({ ...respondForm, note: e.target.value })} />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setRespondModal({ open: false, action: '' })}>Cancel</Button>
            <Button variant={respondModal.action === 'accepted' ? 'success' : respondModal.action === 'rejected' ? 'danger' : 'primary'}
              loading={submitting} onClick={handleDeptRespond}>
              {respondModal.action === 'accepted' ? <><CheckCircle2 size={13} />Confirm Allocation</> : respondModal.action === 'countered' ? <>Submit Counter</> : <><XCircle size={13} />Reject</>}
            </Button>
          </div>
        </div>
      </Modal>

      {/* PMO respond modal */}
      <Modal open={pmoRespondModal.open} onClose={() => setPmoRespondModal({ open: false, action: '' })}
        title={pmoRespondModal.action === 'accepted' ? 'Accept Counter-proposal' : 'Reject Counter-proposal'}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {pmoRespondModal.action === 'accepted' ? 'Accepting will send the request back to the department head to nominate employees.' : 'Rejecting will cancel this request. You can send a new one if needed.'}
          </p>
          <Textarea rows={3} placeholder="Optional note to the department head..." value={pmoNote} onChange={e => setPmoNote(e.target.value)} />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setPmoRespondModal({ open: false, action: '' })}>Cancel</Button>
            <Button variant={pmoRespondModal.action === 'accepted' ? 'success' : 'danger'} loading={submitting} onClick={handlePmoRespond}>
              {pmoRespondModal.action === 'accepted' ? 'Accept' : 'Reject'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
