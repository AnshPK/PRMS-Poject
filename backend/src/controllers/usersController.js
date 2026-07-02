const { query } = require('../config/db');

// GET /api/departments
const getDepartments = async (req, res) => {
  try {
    const result = await query(`
      SELECT d.*,
             u.full_name as head_name, u.email as head_email,
             COUNT(DISTINCT emp.id) as total_employees,
             COUNT(DISTINCT a.id) as active_allocations
      FROM departments d
      LEFT JOIN users u ON u.id = d.head_user_id
      LEFT JOIN users emp ON emp.department_id = d.id AND emp.role = 'employee'
      LEFT JOIN allocations a ON a.employee_id = emp.id AND a.status = 'active'
      GROUP BY d.id, u.full_name, u.email
      ORDER BY d.name
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch departments' });
  }
};

// GET /api/departments/:id/capacity — dept head sees their team
const getDepartmentCapacity = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, department_id } = req.user;

    const deptId = role === 'pmo' ? id : department_id;

    const members = await query(`
      SELECT u.id, u.full_name, u.email,
             json_agg(
               json_build_object(
                 'project_id', p.id,
                 'project_name', p.name,
                 'project_priority', p.priority,
                 'allocation_start', a.start_date,
                 'allocation_end', a.end_date,
                 'allocation_id', a.id
               )
             ) FILTER (WHERE a.id IS NOT NULL) as active_projects
      FROM users u
      LEFT JOIN allocations a ON a.employee_id = u.id AND a.status = 'active'
      LEFT JOIN projects p ON p.id = a.project_id
      WHERE u.department_id = $1 AND u.role = 'employee' AND u.is_active = TRUE
      GROUP BY u.id, u.full_name, u.email
      ORDER BY u.full_name
    `, [deptId]);

    res.json(members.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch capacity' });
  }
};

// GET /api/users — PMO sees all, head sees their dept
const getUsers = async (req, res) => {
  try {
    const { role, department_id } = req.user;
    const { dept, userRole } = req.query;

    let sql = `
      SELECT u.id, u.full_name, u.email, u.role, u.is_active, u.created_at,
             d.name as department_name, d.id as department_id
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      WHERE 1=1
    `;
    const params = [];

    if (role === 'department_head') {
      params.push(department_id);
      sql += ` AND u.department_id = $${params.length}`;
    }
    if (dept) {
      params.push(dept);
      sql += ` AND u.department_id = $${params.length}`;
    }
    if (userRole) {
      params.push(userRole);
      sql += ` AND u.role = $${params.length}`;
    }

    sql += ' ORDER BY d.name, u.full_name';
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
};

// PATCH /api/users/:id/deactivate — PMO only
const toggleUserActive = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(
      'UPDATE users SET is_active = NOT is_active WHERE id = $1 RETURNING id, full_name, is_active',
      [id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'User not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user' });
  }
};

module.exports = { getDepartments, getDepartmentCapacity, getUsers, toggleUserActive };
