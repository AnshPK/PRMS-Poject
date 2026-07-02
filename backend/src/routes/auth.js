const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  register, verifyEmail, login, forgotPassword,
  resetPassword, getMe, resendVerification
} = require('../controllers/authController');
const validate = require('../middleware/validate');

router.post('/register', [
  body('full_name').trim().notEmpty().withMessage('Full name is required').isLength({ max: 150 }),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and a number'),
  body('role').isIn(['pmo', 'department_head', 'employee']).withMessage('Invalid role'),
  body('department_id').optional().isUUID().withMessage('Invalid department ID'),
], validate, register);

router.get('/verify-email', verifyEmail);

router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
], validate, login);

router.post('/forgot-password', [
  body('email').isEmail().normalizeEmail(),
], validate, forgotPassword);

router.post('/reset-password', [
  body('token').notEmpty(),
  body('password').isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/),
], validate, resetPassword);

router.post('/resend-verification', [
  body('email').isEmail().normalizeEmail(),
], validate, resendVerification);

router.get('/me', authenticate, getMe);

module.exports = router;
