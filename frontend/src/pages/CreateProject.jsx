import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Card, Input, Textarea, Select, Button, Badge } from '../components/common/UI';
import toast from 'react-hot-toast';
import { Plus, Trash2, ArrowLeft, ArrowRight, Check } from 'lucide-react';

const STEPS = ['Project Details', 'Stage Pipeline', 'Resource Requests', 'Review & Create'];

export default function CreateProject() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);

  const [details, setDetails] = useState({ name: '', description: '', objectives: '', scope: '', priority: 'medium', start_date: '', end_date: '', budget: '', client_name: '', client_contact: '', notes: '' });
  const [stages, setStages] = useState([{ department_id: '', stage_name: '', description: '', planned_start: '', planned_end: '' }]);
  const [requests, setRequests] = useState([]);

  useEffect(() => { api.get('/departments').then(r => setDepartments(r.data)).catch(() => {}); }, []);

  const addStage = () => setStages([...stages, { department_id: '', stage_name: '', description: '', planned_start: '', planned_end: '' }]);
  const removeStage = (i) => setStages(stages.filter((_, idx) => idx !== i));
  const updateStage = (i, field, val) => { const s = [...stages]; s[i] = { ...s[i], [field]: val }; setStages(s); };

  // When departments are added to stages, auto-add resource request entry
  const handleStageDeptChange = (i, val) => {
    updateStage(i, 'department_id', val);
    if (val && !requests.find(r => r.department_id === val)) {
      setRequests([...requests, { department_id: val, headcount: 1, instructions: '' }]);
    }
  };

  const addRequest = () => setRequests([...requests, { department_id: '', headcount: 1, instructions: '' }]);
  const removeRequest = (i) => setRequests(requests.filter((_, idx) => idx !== i));
  const updateRequest = (i, field, val) => { const r = [...requests]; r[i] = { ...r[i], [field]: val }; setRequests(r); };

  const validateStep = () => {
    if (step === 0) {
      if (!details.name.trim()) { toast.error('Project name is required'); return false; }
    }
    if (step === 1) {
      if (stages.some(s => !s.stage_name.trim() || !s.department_id)) {
        toast.error('Each stage needs a name and department'); return false;
      }
    }
    return true;
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const payload = {
        ...details,
        budget: details.budget ? parseFloat(details.budget) : undefined,
        stages: stages.map((s, i) => ({ ...s, order_index: i + 1 })),
        resource_requests: requests.filter(r => r.department_id),
      };
      const res = await api.post('/projects', payload);
      toast.success('Project created successfully!');
      navigate(`/projects/${res.data.project.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const d = (field) => ({ value: details[field], onChange: e => setDetails({ ...details, [field]: e.target.value }) });

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <button onClick={() => navigate('/projects')} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, marginBottom: 20 }}>
        <ArrowLeft size={14} /> Back to Projects
      </button>

      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>New Project</h1>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 24 }}>Complete all steps to create the project and send resource requests to departments.</p>

      {/* Step indicators */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 28, overflowX: 'auto' }}>
        {STEPS.map((label, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 120 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, padding: '0 4px' }}>
              <div style={{ width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 4, fontSize: 12, fontWeight: 600,
                background: i < step ? 'var(--green)' : i === step ? 'var(--accent)' : 'var(--bg-hover)',
                color: i <= step ? 'white' : 'var(--text-muted)', border: `2px solid ${i === step ? 'var(--accent)' : 'transparent'}` }}>
                {i < step ? <Check size={12} /> : i + 1}
              </div>
              <span style={{ fontSize: 11, color: i === step ? 'var(--text)' : 'var(--text-muted)', textAlign: 'center', lineHeight: 1.3, whiteSpace: 'nowrap' }}>{label}</span>
            </div>
            {i < STEPS.length - 1 && <div style={{ height: 1, width: 24, background: i < step ? 'var(--green)' : 'var(--border)', flexShrink: 0, marginBottom: 20 }} />}
          </div>
        ))}
      </div>

      <Card>
        {/* Step 0: Project Details */}
        {step === 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Input label="Project Name *" placeholder="e.g. ERP System Upgrade 2025" {...d('name')} />
            <Textarea label="Description" rows={2} placeholder="Brief overview of the project..." {...d('description')} />
            <Textarea label="Objectives" rows={2} placeholder="What are the goals and expected outcomes?" {...d('objectives')} />
            <Textarea label="Scope" rows={2} placeholder="What is in scope and out of scope?" {...d('scope')} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Select label="Priority" {...d('priority')}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </Select>
              <Input label="Budget (optional)" type="number" placeholder="0.00" {...d('budget')} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Input label="Start Date" type="date" {...d('start_date')} />
              <Input label="End Date" type="date" {...d('end_date')} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Input label="Client Name" placeholder="Client / Stakeholder" {...d('client_name')} />
              <Input label="Client Contact" placeholder="Email or phone" {...d('client_contact')} />
            </div>
            <Textarea label="Internal Notes" rows={2} placeholder="Any notes for the team..." {...d('notes')} />
          </div>
        )}

        {/* Step 1: Stages */}
        {step === 1 && (
          <div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>Define the sequence of stages this project will go through. Order matters — stages execute top to bottom.</p>
            {stages.map((stage, i) => (
              <div key={i} style={{ padding: 16, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10, background: 'var(--bg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>STAGE {i + 1}</span>
                  {stages.length > 1 && (
                    <button onClick={() => removeStage(i)} style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer' }}><Trash2 size={13} /></button>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                  <Input placeholder="Stage name (e.g. Business Analysis)" value={stage.stage_name} onChange={e => updateStage(i, 'stage_name', e.target.value)} />
                  <Select value={stage.department_id} onChange={e => handleStageDeptChange(i, e.target.value)}>
                    <option value="">Assign to department</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </Select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <Input type="date" placeholder="Planned start" value={stage.planned_start} onChange={e => updateStage(i, 'planned_start', e.target.value)} />
                  <Input type="date" placeholder="Planned end" value={stage.planned_end} onChange={e => updateStage(i, 'planned_end', e.target.value)} />
                </div>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addStage}><Plus size={13} />Add Stage</Button>
          </div>
        )}

        {/* Step 2: Resource Requests */}
        {step === 2 && (
          <div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              For each department involved, specify headcount and instructions. Department heads will receive these requests and respond with their available resources.
            </p>
            {requests.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', fontSize: 13 }}>
                No resource requests yet. Click below to add one.
              </div>
            )}
            {requests.map((req, i) => (
              <div key={i} style={{ padding: 16, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10, background: 'var(--bg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>REQUEST {i + 1}</span>
                  <button onClick={() => removeRequest(i)} style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer' }}><Trash2 size={13} /></button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10, marginBottom: 10 }}>
                  <Select value={req.department_id} onChange={e => updateRequest(i, 'department_id', e.target.value)}>
                    <option value="">Select department</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </Select>
                  <Input type="number" min="1" placeholder="Headcount" value={req.headcount} onChange={e => updateRequest(i, 'headcount', parseInt(e.target.value) || 1)} />
                </div>
                <Textarea rows={2} placeholder="Instructions: what skills, experience, or specific roles you need from this department..." value={req.instructions} onChange={e => updateRequest(i, 'instructions', e.target.value)} />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addRequest}><Plus size={13} />Add Request</Button>
          </div>
        )}

        {/* Step 3: Review */}
        {step === 3 && (
          <div>
            <div style={{ marginBottom: 16, padding: 14, background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Project Details</p>
              <p style={{ fontSize: 13 }}>{details.name}</p>
              {details.description && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{details.description}</p>}
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <Badge color={details.priority === 'critical' ? 'red' : details.priority === 'high' ? 'amber' : 'blue'}>{details.priority}</Badge>
                {details.start_date && <Badge color="default">{details.start_date} → {details.end_date || 'TBD'}</Badge>}
                {details.client_name && <Badge color="default">Client: {details.client_name}</Badge>}
              </div>
            </div>
            <div style={{ marginBottom: 16, padding: 14, background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>{stages.length} Stages</p>
              {stages.map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-dim)', minWidth: 20 }}>{i + 1}.</span>
                  <span style={{ fontSize: 12, fontWeight: 500 }}>{s.stage_name}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>→ {departments.find(d => d.id === s.department_id)?.name || 'No dept'}</span>
                </div>
              ))}
            </div>
            {requests.filter(r => r.department_id).length > 0 && (
              <div style={{ padding: 14, background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>{requests.filter(r => r.department_id).length} Resource Requests</p>
                {requests.filter(r => r.department_id).map((r, i) => (
                  <div key={i} style={{ fontSize: 12, marginBottom: 4 }}>
                    <span style={{ fontWeight: 500 }}>{departments.find(d => d.id === r.department_id)?.name}</span>
                    <span style={{ color: 'var(--text-muted)' }}> · {r.headcount} people · {r.instructions?.slice(0, 60) || 'No instructions'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
          <Button variant="outline" onClick={() => step > 0 ? setStep(step - 1) : navigate('/projects')}>
            <ArrowLeft size={14} /> {step === 0 ? 'Cancel' : 'Back'}
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={() => { if (validateStep()) setStep(step + 1); }}>
              Next <ArrowRight size={14} />
            </Button>
          ) : (
            <Button loading={loading} onClick={handleSubmit}>
              <Check size={14} /> Create Project
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
