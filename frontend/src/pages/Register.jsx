import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Input, Button, Select } from '../components/common/UI';
import api from '../services/api';
import toast from 'react-hot-toast';
import { FolderKanban } from 'lucide-react';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: '', department_id: '' });
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    api.get('/departments').then(res => setDepartments(res.data)).catch(() => {});
  }, []);

  const validate = () => {
    const errs = {};
    if (!form.full_name.trim()) errs.full_name = 'Required';
    if (!form.email) errs.email = 'Required';
    if (form.password.length < 8) errs.password = 'Min 8 characters';
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.password)) errs.password = 'Must include upper, lower, and number';
    if (!form.role) errs.role = 'Required';
    if (form.role !== 'pmo' && !form.department_id) errs.department_id = 'Required for this role';
    setErrors(errs);
    return !Object.keys(errs).length;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await api.post('/auth/register', {
        ...form,
        department_id: form.role === 'pmo' ? undefined : form.department_id || undefined,
      });
      toast.success('Account created! Please check your email to verify your account.');
      navigate('/login');
    } catch (err) {
      const msg = err.response?.data?.error || 'Registration failed';
      toast.error(msg);
      if (err.response?.data?.details) {
        const fieldErrors = {};
        err.response.data.details.forEach(d => { fieldErrors[d.field] = d.message; });
        setErrors(fieldErrors);
      }
    } finally {
      setLoading(false);
    }
  };

  const f = (field) => ({ value: form[field], onChange: e => { setForm({ ...form, [field]: e.target.value }); setErrors({ ...errors, [field]: '' }); }, error: errors[field] });

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 440 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
            <FolderKanban size={20} color="white" />
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Create Account</h1>
          <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Use your work email — a verification link will be sent</p>
        </div>

        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, padding: 28 }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Input label="Full Name" type="text" placeholder="Ahmed Khan" required {...f('full_name')} />
            <Input label="Work Email" type="email" placeholder="ahmed@company.com" required {...f('email')} />
            <Input label="Password" type="password" placeholder="Min 8 chars, upper + lower + number" required {...f('password')} />

            <Select label="Role" required {...f('role')}>
              <option value="">Select your role</option>
              <option value="pmo">PMO (Project Management Office)</option>
              <option value="department_head">Department Head</option>
              <option value="employee">Employee / Team Member</option>
            </Select>

            {form.role && form.role !== 'pmo' && (
              <Select label="Department" required {...f('department_id')}>
                <option value="">Select department</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </Select>
            )}

            <Button type="submit" loading={loading} style={{ marginTop: 6, width: '100%', justifyContent: 'center' }}>
              Create Account
            </Button>
          </form>

          <p style={{ textAlign: 'center', fontSize: 12, marginTop: 18, color: 'var(--text-muted)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 500 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
