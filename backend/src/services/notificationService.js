const { query } = require('../config/db');

const TYPES = {
  RESOURCE_REQUEST_RECEIVED: 'resource_request_received',
  RESOURCE_REQUEST_COUNTERED: 'resource_request_countered',
  RESOURCE_REQUEST_ACCEPTED: 'resource_request_accepted',
  RESOURCE_REQUEST_REJECTED: 'resource_request_rejected',
  ALLOCATION_CONFIRMED: 'allocation_confirmed',
  ALLOCATION_REMOVED: 'allocation_removed',
  STAGE_COMPLETED: 'stage_completed',
  STAGE_RETURNED: 'stage_returned',
  STAGE_RETURN_RESOLVED: 'stage_return_resolved',
  PROJECT_CREATED: 'project_created',
  PROJECT_STATUS_CHANGED: 'project_status_changed',
};

const create = async (userId, type, title, message, link = null, metadata = null) => {
  const result = await query(
    `INSERT INTO notifications (user_id, type, title, message, link, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [userId, type, title, message, link, metadata ? JSON.stringify(metadata) : null]
  );
  return result.rows[0];
};

const createBulk = async (userIds, type, title, message, link = null, metadata = null) => {
  if (!userIds.length) return;
  const values = userIds.map((uid, i) => `($${i * 6 + 1}, $${i * 6 + 2}, $${i * 6 + 3}, $${i * 6 + 4}, $${i * 6 + 5}, $${i * 6 + 6})`).join(', ');
  const params = userIds.flatMap(uid => [uid, type, title, message, link, metadata ? JSON.stringify(metadata) : null]);
  await query(
    `INSERT INTO notifications (user_id, type, title, message, link, metadata) VALUES ${values}`,
    params
  );
};

const getForUser = async (userId, limit = 30, offset = 0) => {
  const result = await query(
    `SELECT * FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );
  return result.rows;
};

const getUnreadCount = async (userId) => {
  const result = await query(
    `SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
  return parseInt(result.rows[0].count);
};

const markRead = async (notificationId, userId) => {
  await query(
    `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`,
    [notificationId, userId]
  );
};

const markAllRead = async (userId) => {
  await query(
    `UPDATE notifications SET is_read = TRUE WHERE user_id = $1`,
    [userId]
  );
};

module.exports = { TYPES, create, createBulk, getForUser, getUnreadCount, markRead, markAllRead };
