const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { query } = require('../config/db');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = process.env.UPLOAD_PATH || './uploads';
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg', 'image/png', 'image/gif',
    'text/plain', 'text/csv',
  ];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error('File type not allowed'), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 },
});

// POST /api/documents
const uploadDocument = async (req, res) => {
  try {
    const { project_id, stage_id, title, description, doc_type } = req.body;

    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    // Verify project access
    const project = await query('SELECT id FROM projects WHERE id = $1', [project_id]);
    if (!project.rows.length) return res.status(404).json({ error: 'Project not found' });

    const fileUrl = `/uploads/${req.file.filename}`;

    const result = await query(
      `INSERT INTO project_documents
         (project_id, stage_id, uploaded_by, title, description, file_url, file_name, file_size, mime_type, doc_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        project_id, stage_id || null, req.user.id,
        title, description, fileUrl,
        req.file.originalname, req.file.size,
        req.file.mimetype, doc_type || 'other',
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Upload document error:', err);
    res.status(500).json({ error: 'Failed to upload document' });
  }
};

// DELETE /api/documents/:id
const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await query(
      'SELECT * FROM project_documents WHERE id = $1 AND uploaded_by = $2',
      [id, req.user.id]
    );
    if (!doc.rows.length) return res.status(404).json({ error: 'Document not found or not yours' });

    const filePath = path.join(process.env.UPLOAD_PATH || './uploads', path.basename(doc.rows[0].file_url));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    await query('DELETE FROM project_documents WHERE id = $1', [id]);
    res.json({ message: 'Document deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete document' });
  }
};

module.exports = { upload, uploadDocument, deleteDocument };
