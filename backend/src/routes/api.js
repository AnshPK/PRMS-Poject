const express = require('express');
const router = express.Router();
const { authenticate, requirePMO, requireDeptHead, requirePMOorHead } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { body, param } = require('express-validator');

const projectsCtrl = require('../controllers/projectsController');
const requestsCtrl = require('../controllers/requestsController');
const stagesCtrl = require('../controllers/stagesController');
const usersCtrl = require('../controllers/usersController');
const docsCtrl = require('../controllers/documentsController');
const notifService = require('../services/notificationService');

// ── PROJECTS ──────────────────────────────────────────────────────────
router.get('/projects/stats', authenticate, requirePMO, projectsCtrl.getStats);
router.get('/projects', authenticate, projectsCtrl.getProjects);
router.get('/projects/:id', authenticate, projectsCtrl.getProject);
router.post('/projects', authenticate, requirePMO, [
  body('name').trim().notEmpty().isLength({ max: 200 }),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('start_date').optional().isISO8601(),
  body('end_date').optional().isISO8601(),
  body('stages').optional().isArray(),
  body('resource_requests').optional().isArray(),
], validate, projectsCtrl.createProject);
router.patch('/projects/:id', authenticate, requirePMO, projectsCtrl.updateProject);

// ── RESOURCE REQUESTS ─────────────────────────────────────────────────
router.get('/requests', authenticate, requirePMOorHead, requestsCtrl.getRequests);
router.get('/requests/:id', authenticate, requirePMOorHead, requestsCtrl.getRequest);
router.post('/requests/:id/respond', authenticate, requireDeptHead, [
  body('action').isIn(['accepted', 'countered', 'rejected']),
  body('note').optional().isString(),
  body('headcount').optional().isInt({ min: 1 }),
  body('employee_ids').optional().isArray(),
], validate, requestsCtrl.respondToRequest);
router.post('/requests/:id/pmo-respond', authenticate, requirePMO, [
  body('action').isIn(['accepted', 'rejected']),
  body('note').optional().isString(),
], validate, requestsCtrl.pmoRespondToCounter);

// ── STAGES ────────────────────────────────────────────────────────────
router.patch('/stages/:id/complete', authenticate, requirePMOorHead, [
  body('completion_note').optional().isString(),
], validate, stagesCtrl.completeStage);

router.post('/stages/:id/return', authenticate, requirePMOorHead, [
  body('to_stage_id').isUUID(),
  body('reason').trim().notEmpty(),
  body('severity').optional().isIn(['minor', 'major', 'critical']),
], validate, stagesCtrl.raiseReturn);

router.patch('/returns/:id/resolve', authenticate, requirePMOorHead, [
  body('resolution_note').optional().isString(),
], validate, stagesCtrl.resolveReturn);

// ── DEPARTMENTS & USERS ───────────────────────────────────────────────
router.get('/departments', authenticate, usersCtrl.getDepartments);
router.get('/departments/:id/capacity', authenticate, requirePMOorHead, usersCtrl.getDepartmentCapacity);
router.get('/users', authenticate, requirePMOorHead, usersCtrl.getUsers);
router.patch('/users/:id/toggle-active', authenticate, requirePMO, usersCtrl.toggleUserActive);

// ── DOCUMENTS ─────────────────────────────────────────────────────────
router.post(
  '/documents',
  authenticate,
  docsCtrl.upload.single('file'),
  docsCtrl.uploadDocument
);
router.delete('/documents/:id', authenticate, docsCtrl.deleteDocument);

// ── NOTIFICATIONS ─────────────────────────────────────────────────────
router.get('/notifications', authenticate, async (req, res) => {
  try {
    const notifications = await notifService.getForUser(req.user.id, 30, parseInt(req.query.offset) || 0);
    const unread = await notifService.getUnreadCount(req.user.id);
    res.json({ notifications, unread_count: unread });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});
router.patch('/notifications/:id/read', authenticate, async (req, res) => {
  try {
    await notifService.markRead(req.params.id, req.user.id);
    res.json({ message: 'Marked as read' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark notification' });
  }
});
router.patch('/notifications/read-all', authenticate, async (req, res) => {
  try {
    await notifService.markAllRead(req.user.id);
    res.json({ message: 'All marked as read' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark notifications' });
  }
});

module.exports = router;
