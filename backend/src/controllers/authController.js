const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query } = require('../config/db');
const emailService = require('../services/emailService');

const generateToken = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const { full_name, email, password, role, department_id } = req.body;

    // Validate role
    const validRoles = ['pmo', 'department_head', 'employee'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    // PMO doesn't belong to a department
    if (role !== 'pmo' && !department_id) {
      return res.status(400).json({ error: 'Department is required for this role' });
    }

    // Check email uniqueness
    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Validate department exists if provided
    if (department_id) {
      const dept = await query('SELECT id FROM departments WHERE id = $1', [department_id]);
      if (!dept.rows.length) {
        return res.status(400).json({ error: 'Department not found' });
      }
    }

    // If registering as department_head, check no head already assigned
    if (role === 'department_head') {
      const existingHead = await query(
        'SELECT id FROM users WHERE department_id = $1 AND role = $2',
        [department_id, 'department_head']
      );
      if (existingHead.rows.length) {
        return res.status(409).json({ error: 'This department already has a head assigned' });
      }
    }

    const password_hash = await bcrypt.hash(password, 12);
    const verify_token = crypto.randomBytes(32).toString('hex');
    const verify_expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    const result = await query(
      `INSERT INTO users (full_name, email, password_hash, role, department_id, email_verify_token, email_verify_expires)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, full_name, email, role, department_id, is_email_verified, created_at`,
      [full_name, email.toLowerCase(), password_hash, role, department_id || null, verify_token, verify_expires]
    );

    const user = result.rows[0];

    // If department_head, update department's head_user_id
    if (role === 'department_head') {
      await query('UPDATE departments SET head_user_id = $1 WHERE id = $2', [user.id, department_id]);
    }

    // Send verification email
    await emailService.sendVerificationEmail(user, verify_token);

    res.status(201).json({
      message: 'Registration successful. Please check your email to verify your account.',
      user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

// GET /api/auth/verify-email?token=xxx
const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).json({ error: 'Verification token required' });

    const result = await query(
      `SELECT id, full_name, email, email_verify_expires FROM users
       WHERE email_verify_token = $1 AND is_email_verified = FALSE`,
      [token]
    );

    if (!result.rows.length) {
      return res.status(400).json({ error: 'Invalid or already used verification token' });
    }

    const user = result.rows[0];
    if (new Date() > new Date(user.email_verify_expires)) {
      return res.status(400).json({ error: 'Verification token has expired. Please request a new one.' });
    }

    await query(
      `UPDATE users SET is_email_verified = TRUE, email_verify_token = NULL, email_verify_expires = NULL
       WHERE id = $1`,
      [user.id]
    );

    res.json({ message: 'Email verified successfully. You can now log in.' });
  } catch (err) {
    console.error('Verify email error:', err);
    res.status(500).json({ error: 'Verification failed' });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await query(
      `SELECT u.*, d.name as department_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.email = $1`,
      [email.toLowerCase()]
    );

    if (!result.rows.length) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated. Contact your PMO.' });
    }

    if (!user.is_email_verified) {
      return res.status(403).json({ error: 'Please verify your email before logging in.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user);

    res.json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        department_id: user.department_id,
        department_name: user.department_name,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
};

// POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const result = await query('SELECT id, full_name, email FROM users WHERE email = $1', [email.toLowerCase()]);

    // Always return success to prevent email enumeration
    if (!result.rows.length) {
      return res.json({ message: 'If that email is registered, a reset link has been sent.' });
    }

    const user = result.rows[0];
    const reset_token = crypto.randomBytes(32).toString('hex');
    const reset_expires = new Date(Date.now() + 60 * 60 * 1000); // 1h

    await query(
      'UPDATE users SET password_reset_token = $1, password_reset_expires = $2 WHERE id = $3',
      [reset_token, reset_expires, user.id]
    );

    await emailService.sendPasswordResetEmail(user, reset_token);

    res.json({ message: 'If that email is registered, a reset link has been sent.' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Request failed' });
  }
};

// POST /api/auth/reset-password
const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    const result = await query(
      'SELECT id FROM users WHERE password_reset_token = $1 AND password_reset_expires > NOW()',
      [token]
    );

    if (!result.rows.length) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const password_hash = await bcrypt.hash(password, 12);
    await query(
      'UPDATE users SET password_hash = $1, password_reset_token = NULL, password_reset_expires = NULL WHERE id = $2',
      [password_hash, result.rows[0].id]
    );

    res.json({ message: 'Password reset successfully. You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Reset failed' });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.department_id, u.created_at,
              d.name as department_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.id = $1`,
      [req.user.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('getMe error:', err.message);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
};

// POST /api/auth/resend-verification
const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;
    const result = await query(
      'SELECT id, full_name, email, is_email_verified FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (!result.rows.length || result.rows[0].is_email_verified) {
      return res.json({ message: 'If applicable, a new verification email has been sent.' });
    }

    const user = result.rows[0];
    const verify_token = crypto.randomBytes(32).toString('hex');
    const verify_expires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await query(
      'UPDATE users SET email_verify_token = $1, email_verify_expires = $2 WHERE id = $3',
      [verify_token, verify_expires, user.id]
    );

    await emailService.sendVerificationEmail(user, verify_token);
    res.json({ message: 'Verification email sent.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resend' });
  }
};

module.exports = { register, verifyEmail, login, forgotPassword, resetPassword, getMe, resendVerification };
