const { query, getClient } = require('../config/db');
const notificationService = require('../services/notificationService');
const emailService = require('../services/emailService');

// PATCH /api/stages/:id/complete — Dept Head marks their stage done
const completeStage = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const { id } = req.params;
    const { completion_note } = req.body;
    const { id: userId, department_id, role } = req.user;

    const stageResult = await client.query(
      `SELECT ps.*, p.name as project_name, p.id as project_id
       FROM project_stages ps JOIN projects p ON p.id = ps.project_id
       WHERE ps.id = $1 FOR UPDATE`,
      [id]
    );

    if (!stageResult.rows.length) return res.status(404).json({ error: 'Stage not found' });

    const stage = stageResult.rows[0];

    // Only the owning dept head or PMO can mark complete
    if (role === 'department_head' && stage.department_id !== department_id) {
      return res.status(403).json({ error: 'This stage does not belong to your department' });
    }
    if (stage.status !== 'in_progress') {
      return res.status(400).json({ error: `Stage is ${stage.status}, not in_progress` });
    }

    // Mark current stage done
    await client.query(
      `UPDATE project_stages
       SET status = 'done', actual_end = NOW(), completed_by = $1, completion_note = $2
       WHERE id = $3`,
      [userId, completion_note, id]
    );

    // Activate next stage (if any)
    const nextStage = await client.query(
      `SELECT * FROM project_stages
       WHERE project_id = $1 AND order_index > $2 AND status = 'pending'
       ORDER BY order_index LIMIT 1`,
      [stage.project_id, stage.order_index]
    );

    if (nextStage.rows.length) {
      await client.query(
        `UPDATE project_stages SET status = 'in_progress', actual_start = NOW() WHERE id = $1`,
        [nextStage.rows[0].id]
      );

      // Notify the next dept head
      const nextHead = await client.query(
        'SELECT id, full_name, email FROM users WHERE department_id = $1 AND role = $2',
        [nextStage.rows[0].department_id, 'department_head']
      );
      if (nextHead.rows.length) {
        await client.query(
          `INSERT INTO notifications (user_id, type, title, message, link)
           VALUES ($1,$2,$3,$4,$5)`,
          [
            nextHead.rows[0].id,
            notificationService.TYPES.STAGE_COMPLETED,
            `Your stage is now active — ${stage.project_name}`,
            `The ${stage.stage_name} stage is complete. ${nextStage.rows[0].stage_name} is now active.`,
            `/projects/${stage.project_id}`
          ]
        );
      }
    } else {
      // All stages done — auto-complete project
      await client.query(
        `UPDATE projects SET status = 'completed' WHERE id = $1`,
        [stage.project_id]
      );
    }

    // Notify all PMO users
    const pmoUsers = await client.query('SELECT id, full_name, email FROM users WHERE role = $1', ['pmo']);
    for (const pmo of pmoUsers.rows) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, message, link)
         VALUES ($1,$2,$3,$4,$5)`,
        [
          pmo.id,
          notificationService.TYPES.STAGE_COMPLETED,
          `Stage complete — ${stage.stage_name} on ${stage.project_name}`,
          completion_note || 'Stage marked complete',
          `/projects/${stage.project_id}`
        ]
      );
    }

    await client.query('COMMIT');

    // Email PMO (non-blocking)
    setImmediate(async () => {
      try {
        const completer = await query('SELECT full_name FROM users WHERE id = $1', [userId]);
        await emailService.sendStageCompleteEmail(
          pmoUsers.rows,
          { ...stage, completion_note },
          { name: stage.project_name, id: stage.project_id },
          completer.rows[0]
        );
      } catch (e) { console.error('Email error:', e.message); }
    });

    res.json({ message: 'Stage marked complete', next_stage: nextStage.rows[0] || null });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Complete stage error:', err);
    res.status(500).json({ error: 'Failed to complete stage' });
  } finally {
    client.release();
  }
};

// POST /api/stages/:id/return — raise a stage return (QA → Tech, UAT → BA)
const raiseReturn = async (req, res) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    const { id } = req.params; // from_stage_id
    const { to_stage_id, reason, severity } = req.body;
    const { id: userId, department_id, role } = req.user;

    const fromStage = await client.query(
      `SELECT ps.*, p.name as project_name, p.id as project_id
       FROM project_stages ps JOIN projects p ON p.id = ps.project_id
       WHERE ps.id = $1`,
      [id]
    );
    if (!fromStage.rows.length) return res.status(404).json({ error: 'Stage not found' });

    const from = fromStage.rows[0];
    if (role === 'department_head' && from.department_id !== department_id) {
      return res.status(403).json({ error: 'Not your stage' });
    }

    const toStage = await client.query(
      'SELECT * FROM project_stages WHERE id = $1 AND project_id = $2',
      [to_stage_id, from.project_id]
    );
    if (!toStage.rows.length) return res.status(404).json({ error: 'Target stage not found' });

    const to = toStage.rows[0];
    if (to.order_index >= from.order_index) {
      return res.status(400).json({ error: 'Can only return to a previous stage' });
    }

    // Create stage return record
    const returnResult = await client.query(
      `INSERT INTO stage_returns (project_id, from_stage_id, to_stage_id, raised_by, reason, severity)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [from.project_id, id, to_stage_id, userId, reason, severity || 'major']
    );

    // Reset to_stage back to in_progress
    await client.query(
      `UPDATE project_stages SET status = 'in_progress', actual_end = NULL WHERE id = $1`,
      [to_stage_id]
    );

    // Set from_stage back to pending
    await client.query(
      `UPDATE project_stages SET status = 'pending' WHERE id = $1`,
      [id]
    );

    // Notify the target dept head
    const targetHead = await client.query(
      'SELECT id, full_name, email FROM users WHERE department_id = $1 AND role = $2',
      [to.department_id, 'department_head']
    );

    const pmoUsers = await client.query('SELECT id, full_name, email FROM users WHERE role = $1', ['pmo']);
    const notifyIds = [
      ...targetHead.rows.map(u => u.id),
      ...pmoUsers.rows.map(u => u.id)
    ];

    for (const uid of notifyIds) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, message, link)
         VALUES ($1,$2,$3,$4,$5)`,
        [
          uid,
          notificationService.TYPES.STAGE_RETURNED,
          `Stage return — ${from.stage_name} → ${to.stage_name} on ${from.project_name}`,
          `Severity: ${severity || 'major'}. ${reason}`,
          `/projects/${from.project_id}`
        ]
      );
    }

    await client.query('COMMIT');

    // Email (non-blocking)
    setImmediate(async () => {
      try {
        const raiser = await query('SELECT full_name FROM users WHERE id = $1', [userId]);
        await emailService.sendStageReturnEmail(
          [...targetHead.rows, ...pmoUsers.rows],
          returnResult.rows[0],
          from, to,
          { name: from.project_name, id: from.project_id },
          raiser.rows[0]
        );
      } catch (e) { console.error('Email error:', e.message); }
    });

    res.status(201).json({ message: 'Stage return raised', stage_return: returnResult.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Raise return error:', err);
    res.status(500).json({ error: 'Failed to raise stage return' });
  } finally {
    client.release();
  }
};

// PATCH /api/returns/:id/resolve — mark a return resolved
const resolveReturn = async (req, res) => {
  try {
    const { id } = req.params;
    const { resolution_note } = req.body;

    const result = await query(
      `UPDATE stage_returns
       SET status = 'resolved', resolved_by = $1, resolved_at = NOW(), resolution_note = $2
       WHERE id = $3 RETURNING *`,
      [req.user.id, resolution_note, id]
    );

    if (!result.rows.length) return res.status(404).json({ error: 'Return not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to resolve return' });
  }
};

module.exports = { completeStage, raiseReturn, resolveReturn };
