const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await query(
      'SELECT id, full_name, email, role, department_id, is_active FROM users WHERE id = $1',
      [decoded.id]
    );

    if (!result.rows.length || !result.rows[0].is_active) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError') return res.status(401).json({ error: 'Invalid token' });
    if (err.name === 'TokenExpiredError') return res.status(401).json({ error: 'Token expired' });
    next(err);
  }
};

// Role-based guards
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Access denied: insufficient permissions' });
  }
  next();
};

const requirePMO = requireRole('pmo');
const requireDeptHead = requireRole('department_head');
const requirePMOorHead = requireRole('pmo', 'department_head');

// Department head can only act on their own department
const requireOwnDepartment = async (req, res, next) => {
  if (req.user.role === 'pmo') return next();
  const deptId = req.params.departmentId || req.body.department_id;
  if (req.user.department_id !== deptId) {
    return res.status(403).json({ error: 'Access denied: not your department' });
  }
  next();
};

module.exports = { authenticate, requireRole, requirePMO, requireDeptHead, requirePMOorHead, requireOwnDepartment };
