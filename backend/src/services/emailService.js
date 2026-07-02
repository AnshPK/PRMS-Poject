const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const baseTemplate = (content) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f5f5f5; margin: 0; padding: 20px; }
    .container { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e5e5e5; }
    .header { background: #1a1a2e; padding: 28px 32px; }
    .header h1 { color: #ffffff; margin: 0; font-size: 18px; font-weight: 500; letter-spacing: -0.3px; }
    .header p { color: #9999bb; margin: 4px 0 0; font-size: 13px; }
    .body { padding: 28px 32px; }
    .body p { color: #333; font-size: 14px; line-height: 1.6; margin: 0 0 16px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 4px; font-size: 12px; font-weight: 500; }
    .badge-info { background: #e6f1fb; color: #185FA5; }
    .badge-success { background: #eaf3de; color: #3B6D11; }
    .badge-warning { background: #faeeda; color: #854F0B; }
    .badge-danger { background: #fcebeb; color: #A32D2D; }
    .detail-box { background: #f8f8f8; border: 1px solid #e5e5e5; border-radius: 6px; padding: 16px; margin: 16px 0; }
    .detail-box p { margin: 4px 0; font-size: 13px; color: #555; }
    .detail-box strong { color: #111; }
    .btn { display: inline-block; padding: 10px 20px; background: #1a1a2e; color: #ffffff; text-decoration: none; border-radius: 6px; font-size: 13px; font-weight: 500; margin: 8px 0; }
    .footer { padding: 16px 32px; border-top: 1px solid #eee; }
    .footer p { color: #999; font-size: 12px; margin: 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>PRMS</h1>
      <p>Project Resource Management System</p>
    </div>
    <div class="body">${content}</div>
    <div class="footer">
      <p>This is an automated notification from PRMS. Do not reply to this email.</p>
    </div>
  </div>
</body>
</html>
`;

const sendEmail = async ({ to, subject, html }) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`📧 [EMAIL] To: ${to} | Subject: ${subject}`);
    return { messageId: 'dev-mode' };
  }
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
    });
    return info;
  } catch (err) {
    console.error('Email send error:', err.message);
    throw err;
  }
};

// ─── Email Templates ───────────────────────────────────────────────

const sendVerificationEmail = async (user, token) => {
  const url = `${process.env.CLIENT_URL}/verify-email?token=${token}`;
  return sendEmail({
    to: user.email,
    subject: 'Verify your PRMS account',
    html: baseTemplate(`
      <p>Hi <strong>${user.full_name}</strong>,</p>
      <p>Welcome to PRMS. Please verify your email address to activate your account.</p>
      <a href="${url}" class="btn">Verify Email Address</a>
      <p style="margin-top:16px;font-size:12px;color:#999;">This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.</p>
    `),
  });
};

const sendPasswordResetEmail = async (user, token) => {
  const url = `${process.env.CLIENT_URL}/reset-password?token=${token}`;
  return sendEmail({
    to: user.email,
    subject: 'Reset your PRMS password',
    html: baseTemplate(`
      <p>Hi <strong>${user.full_name}</strong>,</p>
      <p>We received a request to reset your password. Click the button below to set a new one.</p>
      <a href="${url}" class="btn">Reset Password</a>
      <p style="margin-top:16px;font-size:12px;color:#999;">This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>
    `),
  });
};

const sendResourceRequestEmail = async (head, request, project, department) => {
  return sendEmail({
    to: head.email,
    subject: `New resource request — ${project.name}`,
    html: baseTemplate(`
      <p>Hi <strong>${head.full_name}</strong>,</p>
      <p>A new resource request has been submitted for your department by the PMO.</p>
      <div class="detail-box">
        <p><strong>Project:</strong> ${project.name}</p>
        <p><strong>Department:</strong> ${department.name}</p>
        <p><strong>Headcount required:</strong> ${request.headcount} people</p>
        <p><strong>Instructions:</strong> ${request.instructions || 'No additional instructions'}</p>
        <p><strong>Priority:</strong> <span class="badge badge-${request.priority === 'critical' ? 'danger' : request.priority === 'high' ? 'warning' : 'info'}">${project.priority.toUpperCase()}</span></p>
      </div>
      <p>Please log in to review and respond to this request.</p>
      <a href="${process.env.CLIENT_URL}/requests" class="btn">Review Request</a>
    `),
  });
};

const sendCounterProposalEmail = async (pmo, round, request, project, department) => {
  return sendEmail({
    to: pmo.email,
    subject: `Counter-proposal received — ${project.name} (${department.name})`,
    html: baseTemplate(`
      <p>Hi <strong>${pmo.full_name}</strong>,</p>
      <p>The <strong>${department.name}</strong> department head has submitted a counter-proposal for your resource request.</p>
      <div class="detail-box">
        <p><strong>Project:</strong> ${project.name}</p>
        <p><strong>Round:</strong> ${round.round_number}</p>
        <p><strong>Proposed headcount:</strong> ${round.headcount || request.headcount} people</p>
        <p><strong>Note:</strong> ${round.note || 'No note provided'}</p>
      </div>
      <a href="${process.env.CLIENT_URL}/requests/${request.id}" class="btn">View & Respond</a>
    `),
  });
};

const sendAllocationConfirmedEmail = async (employee, project, confirmedBy) => {
  return sendEmail({
    to: employee.email,
    subject: `You've been assigned to — ${project.name}`,
    html: baseTemplate(`
      <p>Hi <strong>${employee.full_name}</strong>,</p>
      <p>You have been assigned to a new project.</p>
      <div class="detail-box">
        <p><strong>Project:</strong> ${project.name}</p>
        <p><strong>Priority:</strong> <span class="badge badge-info">${project.priority.toUpperCase()}</span></p>
        <p><strong>Timeline:</strong> ${project.start_date || 'TBD'} → ${project.end_date || 'TBD'}</p>
        <p><strong>Assigned by:</strong> ${confirmedBy.full_name}</p>
      </div>
      <a href="${process.env.CLIENT_URL}/projects/${project.id}" class="btn">View Project</a>
    `),
  });
};

const sendStageCompleteEmail = async (pmoList, stage, project, completedBy) => {
  const recipients = pmoList.map(u => u.email).join(', ');
  return sendEmail({
    to: recipients,
    subject: `Stage complete — ${stage.stage_name} on ${project.name}`,
    html: baseTemplate(`
      <p>The <strong>${stage.stage_name}</strong> stage has been marked complete on <strong>${project.name}</strong>.</p>
      <div class="detail-box">
        <p><strong>Project:</strong> ${project.name}</p>
        <p><strong>Stage completed:</strong> ${stage.stage_name}</p>
        <p><strong>Completed by:</strong> ${completedBy.full_name}</p>
        <p><strong>Note:</strong> ${stage.completion_note || 'No note provided'}</p>
        <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
      </div>
      <a href="${process.env.CLIENT_URL}/projects/${project.id}" class="btn">View Project</a>
    `),
  });
};

const sendStageReturnEmail = async (recipients, stageReturn, fromStage, toStage, project, raisedBy) => {
  const to = recipients.map(u => u.email).join(', ');
  const severityClass = stageReturn.severity === 'critical' ? 'danger' : stageReturn.severity === 'major' ? 'warning' : 'info';
  return sendEmail({
    to,
    subject: `Stage return — ${fromStage.stage_name} → ${toStage.stage_name} on ${project.name}`,
    html: baseTemplate(`
      <p><strong>${raisedBy.full_name}</strong> has raised a stage return on <strong>${project.name}</strong>.</p>
      <div class="detail-box">
        <p><strong>From stage:</strong> ${fromStage.stage_name}</p>
        <p><strong>Returned to:</strong> ${toStage.stage_name}</p>
        <p><strong>Severity:</strong> <span class="badge badge-${severityClass}">${stageReturn.severity.toUpperCase()}</span></p>
        <p><strong>Reason:</strong> ${stageReturn.reason}</p>
      </div>
      <a href="${process.env.CLIENT_URL}/projects/${project.id}" class="btn">View Project</a>
    `),
  });
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendResourceRequestEmail,
  sendCounterProposalEmail,
  sendAllocationConfirmedEmail,
  sendStageCompleteEmail,
  sendStageReturnEmail,
};
