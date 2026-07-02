require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('./db');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('🌱 Seeding database...');
    await client.query('BEGIN');

    // Check how many departments exist
    const existing = await client.query('SELECT COUNT(*) FROM departments');
    const count = parseInt(existing.rows[0].count);

    if (count === 0) {
      await client.query(`
        INSERT INTO departments (name, description) VALUES
        ('Business Analysis', 'Requirements gathering, documentation, and stakeholder management'),
        ('Technology', 'Software development and technical implementation'),
        ('Quality Assurance', 'Testing, bug tracking, and quality control'),
        ('UAT', 'User acceptance testing and client sign-off'),
        ('UI/UX Design', 'User interface and experience design')
      `);
      console.log('✅ Created 5 departments');
    } else {
      console.log(`ℹ️  Departments already exist (${count} found)`);
    }

    // Seed default PMO user
    const passwordHash = await bcrypt.hash('Admin@123', 12);
    const pmoResult = await client.query(`
      INSERT INTO users (full_name, email, password_hash, role, is_email_verified)
      VALUES ('PMO Admin', 'pmo@prms.com', $1, 'pmo', TRUE)
      ON CONFLICT (email) DO NOTHING
      RETURNING id, email
    `, [passwordHash]);

    if (pmoResult.rowCount > 0) {
      console.log('✅ Created PMO user: pmo@prms.com / Admin@123');
    } else {
      console.log('ℹ️  PMO user already exists');
    }

    await client.query('COMMIT');
    console.log('✅ Seed complete');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
