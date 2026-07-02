const { query, getClient } = require('../config/db');
const notificationService = require('../services/notificationService');

// GET /api/projects — role-filtered list
const getProjects = async (req, res) => {
  try {
    const { role, id: userId, department_id } = req.user;
    const { status, priority, search } = req.query;

    let sql, params = [];

    if (role === 'pmo') {
      // PMO sees all projects
      sql = `
        SELECT p.*,
               u.full_name as created_by_name,
               COUNT(DISTINCT a.employee_id) as total_allocated,
               (SELECT stage_name FROM project_stages WHERE project_id = p.id AND status = 'in_progress' ORDER BY order_index LIMIT 1) as current_stage
        FROM projects p
        JOIN users u ON u.id = p.created_by
        LEFT JOIN allocations a ON a.project_id = p.id AND a.status = 'active'
        WHERE 1=1
      `;
    } else if (role === 'department_head') {
      // Dept head sees projects where their dept has allocations or resource requests
      sql = `
        SELECT DISTINCT p.*,
               u.full_name as created_by_name,
               COUNT(DISTINCT a2.employee_id) as dept_allocated,
               (SELECT stage_name FROM project_stages WHERE project_id = p.id AND status = 'in_progress' ORDER BY order_index LIMIT 1) as current_stage
        FROM projects p
        JOIN users u ON u.id = p.created_by
        LEFT JOIN allocations a ON a.project_id = p.id AND a.status = 'active'
        LEFT JOIN users emp ON emp.id = a.employee_id AND emp.department_id = $1
        LEFT JOIN allocations a2 ON a2.project_id = p.id AND a2.status = 'active'
                  AND a2.employee_id IN (SELECT id FROM users WHERE department_id = $1)
        LEFT JOIN resource_requests rr ON rr.project_id = p.id AND rr.department_id = $1
        WHERE (emp.id IS NOT NULL OR rr.id IS NOT NULL)
      `;
      params.push(department_id);
    } else {
      // Employee sees only projects they're allocated to
      sql = `
        SELECT p.*,
               u.full_name as created_by_name,
               a.start_date as my_start, a.end_date as my_end,
               (SELECT stage_name FROM project_stages WHERE project_id = p.id AND status = 'in_progress' ORDER BY order_index LIMIT 1) as current_stage
        FROM projects p
        JOIN users u ON u.id = p.created_by
        JOIN allocations a ON a.project_id = p.id AND a.employee_id = $1 AND a.status = 'active'
        WHERE 1=1
      `;
      params.push(userId);
    }

    if (status) {
      params.push(status);
      sql += ` AND p.status = $${params.length}`;
    }
    if (priority) {
      params.push(priority);
      sql += ` AND p.priority = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`;
    }

    sql += ` GROUP BY p.id, u.full_name ${role === 'department_head' ? ', a2.employee_id' : role === 'employee' ? ', a.start_date, a.end_date' : ''}`;
    sql += ` ORDER BY p.created_at DESC`;

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get projects error:', err);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
};

// GET /api/projects/:id — full project detail
const getProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, id: userId, department_id } = req.user;

    const projectResult = await query(
      `SELECT p.*, u.full_name as created_by_name, u.email as created_by_email
       FROM projects p JOIN users u ON u.id = p.created_by
       WHERE p.id = $1`,
      [id]
    );

    if (!projectResult.rows.length) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Access check for employees
    if (role === 'employee') {
      const alloc = await query(
        'SELECT id FROM allocations WHERE project_id = $1 AND employee_id = $2 AND status = $3',
        [id, userId, 'active']
      );
      if (!alloc.rows.length) return res.status(403).json({ error: 'Access denied' });
    }

    const project = projectResult.rows[0];

    // Stages
    const stages = await query(
      `SELECT ps.*, d.name as department_name, u.full_name as completed_by_name
       FROM project_stages ps
       JOIN departments d ON d.id = ps.department_id
       LEFT JOIN users u ON u.id = ps.completed_by
       WHERE ps.project_id = $1
       ORDER BY ps.order_index`,
      [id]
    );

    // Allocations (scoped by role)
    let allocQuery = `
      SELECT a.*, u.full_name, u.email, u.role as user_role,
             d.name as department_name
      FROM allocations a
      JOIN users u ON u.id = a.employee_id
      JOIN departments d ON d.id = u.department_id
      WHERE a.project_id = $1 AND a.status = 'active'
    `;
    const allocParams = [id];
    if (role === 'department_head') {
      allocParams.push(department_id);
      allocQuery += ` AND u.department_id = $2`;
    } else if (role === 'employee') {
      allocParams.push(userId);
      allocQuery += ` AND a.employee_id = $2`;
    }
    allocQuery += ' ORDER BY d.name, u.full_name';
    const allocations = await query(allocQuery, allocParams);

    // Resource requests (PMO and dept head)
    let requests = { rows: [] };
    if (role !== 'employee') {
      let rqQuery = `
        SELECT rr.*, d.name as department_name,
               (SELECT json_agg(row_to_json(r) ORDER BY r.round_number) FROM resource_request_rounds r WHERE r.request_id = rr.id) as rounds
        FROM resource_requests rr
        JOIN departments d ON d.id = rr.department_id
        WHERE rr.project_id = $1
      `;
      const rqParams = [id];
      if (role === 'department_head') {
        rqParams.push(department_id);
        rqQuery += ` AND rr.department_id = $2`;
      }
      rqQuery += ' ORDER BY d.name';
      requests = await query(rqQuery, rqParams);
    }

    // Documents
    const docs = await query(
      `SELECT pd.*, u.full_name as uploaded_by_name, ps.stage_name
       FROM project_documents pd
       JOIN users u ON u.id = pd.uploaded_by
       LEFT JOIN project_stages ps ON ps.id = pd.stage_id
       WHERE pd.project_id = $1
       ORDER BY pd.created_at DESC`,
      [id]
    );

    // Stage returns
    const returns = await query(
      `SELECT sr.*, u.full_name as raised_by_name,
              fs.stage_name as from_stage_name, ts.stage_name as to_stage_name,
              ru.full_name as resolved_by_name
       FROM stage_returns sr
       JOIN users u ON u.id = sr.raised_by
       JOIN project_stages fs ON fs.id = sr.from_stage_id
       JOIN project_stages ts ON ts.id = sr.to_stage_id
       LEFT JOIN users ru ON ru.id = sr.resolved_by
       WHERE sr.project_id = $1
       ORDER BY sr.created_at DESC`,
      [id]
    );

    res.json({
      ...project,
      stages: stages.rows,
      allocations: allocations.rows,
      resource_requests: requests.rows,
      documents: docs.rows,
      stage_returns: returns.rows,
    });
  } catch (err) {
    console.error('Get project error:', err);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
};

// POST /api/projects — PMO only
const createProject = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const {
      name, description, objectives, scope, priority,
      start_date, end_date, budget, client_name, client_contact, notes,
      stages = [], // Array of { department_id, stage_name, description, order_index, planned_start, planned_end }
      resource_requests = [], // Array of { department_id, headcount, instructions }
    } = req.body;

    // Helper — convert empty strings to null for date/numeric fields
    const d = (v) => (v === '' || v === undefined ? null : v);
    const n = (v) => (v === '' || v === undefined || v === null ? null : parseFloat(v));

    // Create project
    const projResult = await client.query(
      `INSERT INTO projects (name, description, objectives, scope, priority, start_date, end_date, budget, client_name, client_contact, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [name, d(description), d(objectives), d(scope), priority || 'medium', d(start_date), d(end_date), n(budget), d(client_name), d(client_contact), d(notes), req.user.id]
    );
    const project = projResult.rows[0];

    // Create stages
    for (const stage of stages) {
      await client.query(
        `INSERT INTO project_stages (project_id, department_id, stage_name, description, order_index, planned_start, planned_end, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7, CASE WHEN $5 = 1 THEN 'in_progress' ELSE 'pending' END)`,
        [project.id, stage.department_id, stage.stage_name, d(stage.description), stage.order_index, d(stage.planned_start), d(stage.planned_end)]
      );
    }

    // Create resource requests and send notifications
    const headEmails = [];
    for (const rr of resource_requests) {
      const rrResult = await client.query(
        `INSERT INTO resource_requests (project_id, department_id, requested_by, headcount, instructions)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [project.id, rr.department_id, req.user.id, rr.headcount, rr.instructions]
      );

      // Log initial round
      await client.query(
        `INSERT INTO resource_request_rounds (request_id, responded_by, actor_role, action, headcount, note, round_number)
         VALUES ($1,$2,'pmo','sent',$3,$4,1)`,
        [rrResult.rows[0].id, req.user.id, rr.headcount, rr.instructions]
      );

      // Get dept head for notification
      const headResult = await client.query(
        'SELECT id, email, full_name FROM users WHERE department_id = $1 AND role = $2',
        [rr.department_id, 'department_head']
      );

      if (headResult.rows.length) {
        const head = headResult.rows[0];
        await client.query(
          `INSERT INTO notifications (user_id, type, title, message, link, metadata)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            head.id,
            notificationService.TYPES.RESOURCE_REQUEST_RECEIVED,
            `New resource request — ${project.name}`,
            `PMO needs ${rr.headcount} people from your department for "${project.name}"`,
            `/requests/${rrResult.rows[0].id}`,
            JSON.stringify({ project_id: project.id, request_id: rrResult.rows[0].id })
          ]
        );
        headEmails.push({ head, rrResult: rrResult.rows[0] });
      }
    }

    await client.query('COMMIT');

    // Send emails after commit (outside transaction)
    for (const { head, rrResult } of headEmails) {
      try {
        const deptResult = await query('SELECT name FROM departments WHERE id = $1', [rrResult.department_id]);
        await require('../services/emailService').sendResourceRequestEmail(
          head, rrResult, project, deptResult.rows[0]
        );
      } catch (emailErr) {
        console.error('Email send failed (non-critical):', emailErr.message);
      }
    }

    res.status(201).json({ message: 'Project created successfully', project });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Create project error:', err);
    res.status(500).json({ error: 'Failed to create project' });
  } finally {
    client.release();
  }
};

// PATCH /api/projects/:id — PMO only
const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const fields = ['name','description','objectives','scope','priority','status','start_date','end_date','budget','client_name','client_contact','notes'];
    const updates = [];
    const values = [];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        values.push(req.body[field]);
        updates.push(`${field} = $${values.length}`);
      }
    }

    if (!updates.length) return res.status(400).json({ error: 'No fields to update' });

    values.push(id);
    const result = await query(
      `UPDATE projects SET ${updates.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );

    if (!result.rows.length) return res.status(404).json({ error: 'Project not found' });

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update project error:', err);
    res.status(500).json({ error: 'Failed to update project' });
  }
};

// GET /api/projects/stats — PMO dashboard stats
const getStats = async (req, res) => {
  try {
    const stats = await query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'active') as active_projects,
        COUNT(*) FILTER (WHERE status = 'planning') as planning_projects,
        COUNT(*) FILTER (WHERE status = 'on_hold') as on_hold_projects,
        COUNT(*) FILTER (WHERE status = 'completed') as completed_projects,
        COUNT(*) FILTER (WHERE end_date < NOW() AND status NOT IN ('completed','cancelled')) as overdue_projects,
        COUNT(*) as total_projects
      FROM projects
    `);

    const pendingRequests = await query(
      `SELECT COUNT(*) FROM resource_requests WHERE status IN ('pending','countered')`
    );

    const allocStats = await query(`
      SELECT d.name, COUNT(a.id) as allocated
      FROM departments d
      LEFT JOIN users u ON u.department_id = d.id
      LEFT JOIN allocations a ON a.employee_id = u.id AND a.status = 'active'
      GROUP BY d.id, d.name
      ORDER BY d.name
    `);

    res.json({
      ...stats.rows[0],
      pending_requests: pendingRequests.rows[0].count,
      department_utilization: allocStats.rows,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
};

module.exports = { getProjects, getProject, createProject, updateProject, getStats };
