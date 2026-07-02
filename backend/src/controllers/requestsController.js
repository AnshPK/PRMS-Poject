const { query, getClient } = require('../config/db');
const notificationService = require('../services/notificationService');
const emailService = require('../services/emailService');

// GET /api/requests — role-filtered
const getRequests = async (req, res) => {
  try {
    const { role, id: userId, department_id } = req.user;
    const { status } = req.query;

    let sql = `
      SELECT rr.*, p.name as project_name, p.priority as project_priority,
             d.name as department_name,
             u.full_name as requested_by_name,
             (SELECT json_agg(row_to_json(r) ORDER BY r.round_number)
              FROM resource_request_rounds r WHERE r.request_id = rr.id) as rounds
      FROM resource_requests rr
      JOIN projects p ON p.id = rr.project_id
      JOIN departments d ON d.id = rr.department_id
      JOIN users u ON u.id = rr.requested_by
      WHERE 1=1
    `;
    const params = [];

    if (role === 'department_head') {
      params.push(department_id);
      sql += ` AND rr.department_id = $${params.length}`;
    }

    if (status) {
      params.push(status);
      sql += ` AND rr.status = $${params.length}`;
    }

    sql += ' ORDER BY rr.created_at DESC';
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get requests error:', err);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
};

// GET /api/requests/:id
const getRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, department_id } = req.user;

    const result = await query(`
      SELECT rr.*, p.name as project_name, p.priority as project_priority,
             p.description as project_description, p.start_date, p.end_date,
             d.name as department_name,
             u.full_name as requested_by_name
      FROM resource_requests rr
      JOIN projects p ON p.id = rr.project_id
      JOIN departments d ON d.id = rr.department_id
      JOIN users u ON u.id = rr.requested_by
      WHERE rr.id = $1
    `, [id]);

    if (!result.rows.length) return res.status(404).json({ error: 'Request not found' });

    const rr = result.rows[0];
    if (role === 'department_head' && rr.department_id !== department_id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const rounds = await query(
      `SELECT rqr.*, u.full_name as responder_name
       FROM resource_request_rounds rqr
       JOIN users u ON u.id = rqr.responded_by
       WHERE rqr.request_id = $1
       ORDER BY rqr.round_number`,
      [id]
    );

    // Department members for head to choose from
    let teamMembers = [];
    if (role === 'department_head' || role === 'pmo') {
      const deptId = role === 'department_head' ? department_id : rr.department_id;
      const members = await query(`
        SELECT u.id, u.full_name, u.email,
               COUNT(a.id) as current_projects
        FROM users u
        LEFT JOIN allocations a ON a.employee_id = u.id AND a.status = 'active'
        WHERE u.department_id = $1 AND u.role = 'employee' AND u.is_active = TRUE
        GROUP BY u.id, u.full_name, u.email
        ORDER BY current_projects ASC, u.full_name ASC
      `, [deptId]);
      teamMembers = members.rows;
    }

    res.json({ ...rr, rounds: rounds.rows, team_members: teamMembers });
  } catch (err) {
    console.error('Get request error:', err);
    res.status(500).json({ error: 'Failed to fetch request' });
  }
};

// POST /api/requests/:id/respond — dept head accepts/counters/rejects
const respondToRequest = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const { id } = req.params;
    const { action, note, headcount, employee_ids } = req.body;
    const { id: userId, department_id } = req.user;

    const rrResult = await client.query(
      'SELECT * FROM resource_requests WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (!rrResult.rows.length) return res.status(404).json({ error: 'Request not found' });

    const rr = rrResult.rows[0];
    if (rr.department_id !== department_id) return res.status(403).json({ error: 'Access denied' });
    if (!['pending', 'countered'].includes(rr.status)) {
      return res.status(400).json({ error: `Cannot respond to a request with status: ${rr.status}` });
    }

    const nextRound = rr.current_round + 1;

    // Log this round
    await client.query(
      `INSERT INTO resource_request_rounds (request_id, responded_by, actor_role, action, headcount, note, round_number)
       VALUES ($1,$2,'department_head',$3,$4,$5,$6)`,
      [id, userId, action, headcount || rr.headcount, note, nextRound]
    );

    let newStatus;
    if (action === 'accepted') {
      newStatus = 'accepted';

      // Validate employee_ids belong to this department
      if (!employee_ids || !employee_ids.length) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Must nominate employees when accepting' });
      }

      const empCheck = await client.query(
        `SELECT id FROM users WHERE id = ANY($1::uuid[]) AND department_id = $2 AND role = 'employee'`,
        [employee_ids, department_id]
      );
      if (empCheck.rows.length !== employee_ids.length) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'One or more employees are invalid or not in your department' });
      }

      // Create allocations
      for (const empId of employee_ids) {
        await client.query(
          `INSERT INTO allocations (request_id, project_id, employee_id, confirmed_by, start_date, end_date)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (project_id, employee_id) DO UPDATE SET status = 'active', updated_at = NOW()`,
          [id, rr.project_id, empId, userId, rr.start_date, rr.end_date]
        );

        // Notify employee
        await client.query(
          `INSERT INTO notifications (user_id, type, title, message, link)
           VALUES ($1,$2,$3,$4,$5)`,
          [
            empId,
            notificationService.TYPES.ALLOCATION_CONFIRMED,
            'You have been assigned to a project',
            `You have been allocated to a new project. Check your dashboard for details.`,
            `/projects/${rr.project_id}`
          ]
        );
      }

    } else if (action === 'countered') {
      newStatus = 'countered';
    } else if (action === 'rejected') {
      newStatus = 'rejected';
    } else {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid action' });
    }

    await client.query(
      'UPDATE resource_requests SET status = $1, current_round = $2 WHERE id = $3',
      [newStatus, nextRound, id]
    );

    // Notify PMO
    const pmoUsers = await client.query(
      'SELECT id, email, full_name FROM users WHERE role = $1',
      ['pmo']
    );
    const project = await client.query('SELECT * FROM projects WHERE id = $1', [rr.project_id]);
    const dept = await client.query('SELECT name FROM departments WHERE id = $1', [department_id]);

    for (const pmo of pmoUsers.rows) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, message, link)
         VALUES ($1,$2,$3,$4,$5)`,
        [
          pmo.id,
          action === 'accepted' ? notificationService.TYPES.RESOURCE_REQUEST_ACCEPTED
            : action === 'countered' ? notificationService.TYPES.RESOURCE_REQUEST_COUNTERED
            : notificationService.TYPES.RESOURCE_REQUEST_REJECTED,
          `${dept.rows[0].name} ${action} resource request — ${project.rows[0].name}`,
          `Round ${nextRound}: ${note || 'No note provided'}`,
          `/requests/${id}`
        ]
      );
    }

    await client.query('COMMIT');

    // Send emails (non-blocking)
    setImmediate(async () => {
      try {
        if (action === 'countered') {
          for (const pmo of pmoUsers.rows) {
            await emailService.sendCounterProposalEmail(pmo, { round_number: nextRound, note, headcount }, rr, project.rows[0], dept.rows[0]);
          }
        } else if (action === 'accepted' && employee_ids) {
          for (const empId of employee_ids) {
            const emp = await query('SELECT full_name, email FROM users WHERE id = $1', [empId]);
            const confirmer = await query('SELECT full_name FROM users WHERE id = $1', [userId]);
            await emailService.sendAllocationConfirmedEmail(emp.rows[0], project.rows[0], confirmer.rows[0]);
          }
        }
      } catch (e) { console.error('Email error:', e.message); }
    });

    res.json({ message: `Request ${action} successfully`, status: newStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Respond to request error:', err);
    res.status(500).json({ error: 'Failed to process response' });
  } finally {
    client.release();
  }
};

// POST /api/requests/:id/pmo-respond — PMO accepts/rejects a counter
const pmoRespondToCounter = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const { id } = req.params;
    const { action, note } = req.body;
    const { id: userId } = req.user;

    const rrResult = await client.query(
      'SELECT * FROM resource_requests WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (!rrResult.rows.length) return res.status(404).json({ error: 'Request not found' });

    const rr = rrResult.rows[0];
    if (rr.status !== 'countered') {
      return res.status(400).json({ error: 'Can only respond to countered requests' });
    }

    const nextRound = rr.current_round + 1;

    await client.query(
      `INSERT INTO resource_request_rounds (request_id, responded_by, actor_role, action, note, round_number)
       VALUES ($1,$2,'pmo',$3,$4,$5)`,
      [id, userId, action, note, nextRound]
    );

    const newStatus = action === 'accepted' ? 'pending' : 'cancelled';
    await client.query(
      'UPDATE resource_requests SET status = $1, current_round = $2 WHERE id = $3',
      [newStatus, nextRound, id]
    );

    // Notify dept head
    const head = await client.query(
      'SELECT id, full_name, email FROM users WHERE department_id = $1 AND role = $2',
      [rr.department_id, 'department_head']
    );

    if (head.rows.length) {
      const project = await client.query('SELECT name FROM projects WHERE id = $1', [rr.project_id]);
      await client.query(
        `INSERT INTO notifications (user_id, type, title, message, link)
         VALUES ($1,$2,$3,$4,$5)`,
        [
          head.rows[0].id,
          action === 'accepted' ? notificationService.TYPES.RESOURCE_REQUEST_RECEIVED : notificationService.TYPES.RESOURCE_REQUEST_REJECTED,
          `PMO ${action === 'accepted' ? 'accepted your counter and awaits final allocation' : 'rejected counter-proposal'} — ${project.rows[0].name}`,
          note || 'No note provided',
          `/requests/${id}`
        ]
      );
    }

    await client.query('COMMIT');
    res.json({ message: `Counter-proposal ${action}`, status: newStatus });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('PMO respond error:', err);
    res.status(500).json({ error: 'Failed to process PMO response' });
  } finally {
    client.release();
  }
};

module.exports = { getRequests, getRequest, respondToRequest, pmoRespondToCounter };
