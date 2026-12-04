const express = require('express');
const cors = require('cors');
const mysql = require('mysql');
const Mailjet = require('node-mailjet');
require('dotenv').config();

// Configure Mailjet
let mailjetClient = null;
if (process.env.MJ_APIKEY_PUBLIC && process.env.MJ_APIKEY_PUBLIC !== 'your_mailjet_api_key_here') {
  mailjetClient = Mailjet.apiConnect(process.env.MJ_APIKEY_PUBLIC, process.env.MJ_APIKEY_PRIVATE);
  console.log('✓ Mailjet configured (from: ' + process.env.MJ_FROM_EMAIL + ')');
} else {
  console.warn('⚠ Mailjet not configured: Set MJ_APIKEY_PUBLIC and MJ_APIKEY_PRIVATE in .env to enable email notifications.');
}

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Database configuration
const dbConfig = {
  connectionLimit: 10,
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'budgeting_db',
  port: parseInt(process.env.DB_PORT || '3306')
};

const pool = mysql.createPool(dbConfig);

// Helper function to query the database using Promises
function dbQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    pool.query(sql, params, (err, results) => {
      if (err) {
        return reject(err);
      }
      resolve(results);
    });
  });
}

// ─── Database initialization (only creates missing tables) ────────────────
async function initDepartments() {
  try {
    // Ensure user_departments table exists (no migration from old column)
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS user_departments (
        user_id INT NOT NULL,
        department_id INT NOT NULL,
        PRIMARY KEY (user_id, department_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure bank_pemilik column exists in po_items
    const colCheck = await dbQuery("SHOW COLUMNS FROM po_items LIKE 'bank_pemilik'");
    if (colCheck.length === 0) {
      await dbQuery("ALTER TABLE po_items ADD COLUMN bank_pemilik VARCHAR(255) NOT NULL DEFAULT ''");
      console.log('✓ Added bank_pemilik column to po_items table.');
    }

    // Ensure transfer_proof_name and transfer_proof_data columns exist in purchase_orders
    const proofNameCol = await dbQuery("SHOW COLUMNS FROM purchase_orders LIKE 'transfer_proof_name'");
    if (proofNameCol.length === 0) {
      await dbQuery("ALTER TABLE purchase_orders ADD COLUMN transfer_proof_name VARCHAR(255) NULL");
      await dbQuery("ALTER TABLE purchase_orders ADD COLUMN transfer_proof_data LONGTEXT NULL");
      console.log('✓ Added transfer_proof columns to purchase_orders table.');
    }

    // Ensure po_approval_logs table exists
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS po_approval_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        po_id INT NOT NULL,
        step INT NOT NULL,
        approver_name VARCHAR(100) NOT NULL,
        approver_email VARCHAR(100) NOT NULL,
        action ENUM('approved','rejected') NOT NULL,
        action_at DATETIME NOT NULL,
        FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('✓ po_approval_logs table ready.');

    // Seed departments if they don't exist (INSERT IGNORE to preserve any budget edits or deductions)
    const depts = [
      [1, 'Departemen 1', 500000000, 320000000, 180000000],
      [2, 'Departemen 2', 750000000, 680000000, 70000000],
      [3, 'Departemen 3', 300000000, 245000000, 55000000],
      [4, 'Departemen 4', 400000000, 380000000, 20000000],
      [5, 'Departemen 5', 850000000, 720000000, 130000000],
      [6, 'Sekretariat', 250000000, 180000000, 70000000],
      [7, 'Ipraise', 350000000, 280000000, 70000000]
    ];
    for (const [id, nama, total, onB, offB] of depts) {
      await dbQuery(
        `INSERT IGNORE INTO departments (id, nama, total_budget, on_budget, off_budget)
         VALUES (?, ?, ?, ?, ?)`,
        [id, nama, total, onB, offB]
      );
    }

    console.log('✓ Departments and user_departments synced in database.');
  } catch (err) {
    console.error('Error syncing database tables:', err.message);
  }
}

// Check database connection on startup
pool.getConnection((err, connection) => {
  if (err) {
    console.error('Error connecting to MySQL database:', err.message);
  } else {
    console.log('Connected to MySQL database budgeting_db successfully.');
    connection.release();
    initDepartments();
  }
});

// ─── Email (Mailjet) ──────────────────────────────────────────────────────────

const APP_URL = process.env.APP_URL || 'http://localhost:3000';
const MJ_FROM = {
  Email: process.env.MJ_FROM_EMAIL || 'noreply@yourdomain.com',
  Name: process.env.MJ_FROM_NAME || 'Budgeting IFGF',
};

/**
 * Urutan penerima notifikasi email PO secara sequential (berlaku untuk semua departemen):
 * pending_1 → Step 1, pending_2 → Step 2, pending_3 → Step 3, pending_4 → Step 4, lalu approved
 */
const APPROVAL_CHAIN = [
  { step: 1, status: 'pending_1', email: 'drew.handsome@gmail.com',       nama: 'Drew Handsome' },
  { step: 2, status: 'pending_2', email: 'saptomoandre@gmail.com',        nama: 'Andre Saptomo' },
  { step: 3, status: 'pending_3', email: 'andre.saptomo@ifgfsemarang.org', nama: 'Andre Saptomo (IFGF)' },
  { step: 4, status: 'pending_4', email: 'registration@ifgfsemarang.org', nama: 'Registration IFGF' },
];

/** Cari step chain berdasarkan status pending saat ini, kembalikan step berikutnya atau null jika sudah selesai */
function getNextApprovalStep(currentStatus) {
  const idx = APPROVAL_CHAIN.findIndex(s => s.status === currentStatus);
  if (idx === -1) return null;
  return APPROVAL_CHAIN[idx + 1] ?? null; // null berarti sudah di step terakhir, PO => approved
}

/**
 * Send approval notification email to a list of approvers.
 * @param {Array<{nama: string, email: string}>} approvers
 * @param {object} poData - { nomorPO, namaKegiatan, departemen, submittedBy }
 */
async function sendApproverEmails(approvers, poData) {
  if (!mailjetClient) {
    console.warn('⚠ Skipping emails: Mailjet not configured.');
    return { sent: 0, failed: 0 };
  }

  let sent = 0;
  let failed = 0;

  for (const approver of approvers) {
    try {
      await mailjetClient
        .post('send', { version: 'v3.1' })
        .request({
          Messages: [
            {
              From: MJ_FROM,
              To: [{ Email: approver.email, Name: approver.nama }],
              Subject: 'Notifikasi Approval Baru',
              HTMLPart: `
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
                  <div style="background: linear-gradient(135deg, #2563eb, #1d4ed8); padding: 28px 32px; text-align: center;">
                    <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 700;">Budgeting IFGF</h1>
                  </div>
                  <div style="padding: 32px;">
                    <p style="font-size: 16px; color: #0f172a; margin: 0 0 8px;">Halo, <strong>${approver.nama}</strong></p>
                    <p style="font-size: 15px; color: #334155; line-height: 1.6; margin: 0 0 24px;">
                      Anda memiliki lembar approval baru.
                    </p>
                    <div style="text-align: center; margin: 24px 0;">
                      <a href="${APP_URL}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-size: 14px; font-weight: 600;">Buka Aplikasi</a>
                    </div>
                    <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 24px 0 0;">Email ini dikirim otomatis oleh sistem Budgeting IFGF.</p>
                  </div>
                </div>
              `,
            },
          ],
        });
      console.log(`  ✓ Email sent to ${approver.email}`);
      sent++;
    } catch (err) {
      const errorMsg = err.response ? JSON.stringify(err.response.body) : err.message;
      console.error(`  ✗ Failed to send email to ${approver.email}:`, errorMsg);
      failed++;
    }
  }

  return { sent, failed };
}

/**
 * Send status notification email to PO submitter (when PO is approved or rejected).
 * @param {object} submitter - { nama: string, email: string }
 * @param {object} poData - { nomorPO, namaKegiatan, departemen }
 * @param {string} statusMessage - 'approved' or 'rejected'
 * @param {string} rejectionReason - (optional) reason if rejected
 * @param {string} rejectedBy - (optional) name of person who rejected
 */
async function sendSubmitterEmail(submitter, poData, statusMessage, rejectionReason = '', rejectedBy = '') {
  if (!mailjetClient) {
    console.warn('⚠ Skipping emails: Mailjet not configured.');
    return { sent: 0, failed: 0 };
  }

  let subject = '';
  let statusContent = '';
  let backgroundColor = '';

  if (statusMessage === 'approved') {
    subject = 'PO Anda Telah Disetujui Sepenuhnya ✓';
    statusContent = `
      <div style="background: #f0fdf4; border-left: 4px solid #22c55e; padding: 16px; margin: 24px 0; border-radius: 4px;">
        <p style="font-size: 15px; color: #15803d; margin: 0; font-weight: 600;">✓ Persetujuan Selesai</p>
        <p style="font-size: 14px; color: #166534; margin: 8px 0 0; line-height: 1.5;">
          PO Anda <strong>${poData.nomorPO}</strong> telah disetujui oleh semua pihak dan diterima. Terima kasih telah menggunakan sistem Budgeting IFGF.
        </p>
      </div>
    `;
    backgroundColor = '#0891b2';
  } else if (statusMessage === 'rejected') {
    subject = 'PO Anda Ditolak ✗';
    statusContent = `
      <div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; margin: 24px 0; border-radius: 4px;">
        <p style="font-size: 15px; color: #991b1b; margin: 0; font-weight: 600;">✗ Penolakan</p>
        <p style="font-size: 14px; color: #7f1d1d; margin: 8px 0 0; line-height: 1.5;">
          PO Anda <strong>${poData.nomorPO}</strong> telah ditolak oleh <strong>${rejectedBy}</strong>.
        </p>
        ${rejectionReason ? `<p style="font-size: 14px; color: #7f1d1d; margin: 8px 0 0; line-height: 1.5; padding-top: 8px; border-top: 1px solid #fecaca;">
          <strong>Alasan Penolakan:</strong><br/>${rejectionReason}
        </p>` : ''}
      </div>
    `;
    backgroundColor = '#dc2626';
  }

  try {
    await mailjetClient
      .post('send', { version: 'v3.1' })
      .request({
        Messages: [
          {
            From: MJ_FROM,
            To: [{ Email: submitter.email, Name: submitter.nama }],
            Subject: subject,
            HTMLPart: `
              <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
                <div style="background: linear-gradient(135deg, ${backgroundColor}, ${backgroundColor}dd); padding: 28px 32px; text-align: center;">
                  <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 700;">Budgeting IFGF</h1>
                </div>
                <div style="padding: 32px;">
                  <p style="font-size: 16px; color: #0f172a; margin: 0 0 8px;">Halo, <strong>${submitter.nama}</strong></p>
                  ${statusContent}
                  <div style="background: #f1f5f9; padding: 16px; border-radius: 8px; margin: 24px 0;">
                    <p style="font-size: 12px; color: #475569; margin: 0 0 8px;"><strong>Detail PO:</strong></p>
                    <p style="font-size: 13px; color: #475569; margin: 4px 0;"><strong>Nomor PO:</strong> ${poData.nomorPO}</p>
                    <p style="font-size: 13px; color: #475569; margin: 4px 0;"><strong>Nama Kegiatan:</strong> ${poData.namaKegiatan}</p>
                    <p style="font-size: 13px; color: #475569; margin: 4px 0;"><strong>Departemen:</strong> ${poData.departemen}</p>
                  </div>
                  <div style="text-align: center; margin: 24px 0;">
                    <a href="${APP_URL}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 32px; border-radius: 8px; font-size: 14px; font-weight: 600;">Buka Aplikasi</a>
                  </div>
                  <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 24px 0 0;">Email ini dikirim otomatis oleh sistem Budgeting IFGF.</p>
                </div>
              </div>
            `,
          },
        ],
      });
    console.log(`  ✓ Submitter email sent to ${submitter.email}`);
    return { sent: 1, failed: 0 };
  } catch (err) {
    const errorMsg = err.response ? JSON.stringify(err.response.body) : err.message;
    console.error(`  ✗ Failed to send email to ${submitter.email}:`, errorMsg);
    return { sent: 0, failed: 1 };
  }
}

// Helper to resolve department name to ID (case‑sensitive, returns 1 if not found)
async function getDepartmentId(deptName) {
  const results = await dbQuery('SELECT id FROM departments WHERE nama = ?', [deptName]);
  if (results.length > 0) {
    return results[0].id;
  }
  // Default to Marketing (ID 1) if not found
  return 1;
}

// ─── API ENDPOINTS ────────────────────────────────────────────────────────────

// 0. GET: Fetch all departments
app.get('/api/departments', async (req, res) => {
  try {
    const departments = await dbQuery('SELECT * FROM departments ORDER BY id ASC');
    res.json(departments);
  } catch (error) {
    console.error('Error fetching departments:', error);
    res.status(500).json({ message: 'Gagal mengambil data departemen', error: error.message });
  }
});

// 0.1 POST: Create a new department
app.post('/api/departments', async (req, res) => {
  const { nama, total_budget } = req.body;
  const trimmedName = (nama || '').trim();
  if (!trimmedName) {
    return res.status(400).json({ message: 'Nama departemen wajib diisi!' });
  }
  const budgetValue = Number(total_budget ?? 0);
  if (Number.isNaN(budgetValue) || budgetValue < 0) {
    return res.status(400).json({ message: 'Total budget tidak valid!' });
  }
  try {
    const existing = await dbQuery('SELECT id FROM departments WHERE LOWER(nama) = LOWER(?)', [trimmedName]);
    if (existing.length > 0) {
      return res.status(400).json({ message: `Departemen "${trimmedName}" sudah ada!` });
    }
    const result = await dbQuery(
      'INSERT INTO departments (nama, total_budget, on_budget, off_budget) VALUES (?, ?, 0, 0)',
      [trimmedName, budgetValue]
    );
    res.status(201).json({
      id: result.insertId,
      nama: trimmedName,
      total_budget: budgetValue,
      on_budget: 0,
      off_budget: 0,
    });
  } catch (error) {
    console.error('Error creating department:', error);
    res.status(500).json({ message: 'Gagal menambahkan departemen', error: error.message });
  }
});

// 0.2 PUT: Update department name and total budget by ID
app.put('/api/departments/:id', async (req, res) => {
  const deptId = req.params.id;
  const { nama, total_budget } = req.body;
  const trimmedName = (nama || '').trim();
  if (!trimmedName) {
    return res.status(400).json({ message: 'Nama departemen wajib diisi!' });
  }
  const budgetValue = Number(total_budget ?? 0);
  if (Number.isNaN(budgetValue) || budgetValue < 0) {
    return res.status(400).json({ message: 'Total budget tidak valid!' });
  }
  try {
    const current = await dbQuery('SELECT * FROM departments WHERE id = ?', [deptId]);
    if (current.length === 0) {
      return res.status(404).json({ message: 'Departemen tidak ditemukan!' });
    }
    const duplicate = await dbQuery(
      'SELECT id FROM departments WHERE LOWER(nama) = LOWER(?) AND id != ?',
      [trimmedName, deptId]
    );
    if (duplicate.length > 0) {
      return res.status(400).json({ message: `Departemen "${trimmedName}" sudah digunakan!` });
    }
    await dbQuery('UPDATE departments SET nama = ?, total_budget = ? WHERE id = ?', [
      trimmedName,
      budgetValue,
      deptId,
    ]);
    res.json({
      id: Number(deptId),
      nama: trimmedName,
      total_budget: budgetValue,
      on_budget: Number(current[0].on_budget),
      off_budget: Number(current[0].off_budget),
    });
  } catch (error) {
    console.error('Error updating department:', error);
    res.status(500).json({ message: 'Gagal memperbarui departemen', error: error.message });
  }
});

// 0.3 DELETE: Delete department by ID
app.delete('/api/departments/:id', async (req, res) => {
  const deptId = req.params.id;
  try {
    const current = await dbQuery('SELECT id FROM departments WHERE id = ?', [deptId]);
    if (current.length === 0) {
      return res.status(404).json({ message: 'Departemen tidak ditemukan!' });
    }
    const usedInPO = await dbQuery('SELECT id FROM purchase_orders WHERE department_id = ? LIMIT 1', [deptId]);
    if (usedInPO.length > 0) {
      return res.status(400).json({
        message: 'Departemen tidak dapat dihapus karena masih memiliki data Purchase Order terkait.',
      });
    }
    await dbQuery('DELETE FROM departments WHERE id = ?', [deptId]);
    res.json({ message: 'Departemen berhasil dihapus' });
  } catch (error) {
    console.error('Error deleting department:', error);
    res.status(500).json({ message: 'Gagal menghapus departemen', error: error.message });
  }
});

// 0.5 PUT: Update department budget
app.put('/api/departments/:name/budget', async (req, res) => {
  const deptName = req.params.name;
  const { total_budget } = req.body;
  if (total_budget === undefined) {
    return res.status(400).json({ message: 'total_budget wajib diisi!' });
  }
  try {
    await dbQuery('UPDATE departments SET total_budget = ? WHERE nama = ?', [total_budget, deptName]);
    res.json({ message: 'Budget berhasil diupdate' });
  } catch (error) {
    console.error('Error updating budget:', error);
    res.status(500).json({ message: 'Gagal mengupdate budget', error: error.message });
  }
});

// 1. GET: Fetch all users with their department names (concatenated)
app.get('/api/users', async (req, res) => {
  try {
    const sql = `
      SELECT u.id, u.nama, u.email, u.password, u.role, 
             GROUP_CONCAT(d.nama SEPARATOR ', ') AS departemen, 
             u.phone, 
             DATE_FORMAT(u.join_date, '%Y-%m-%d') AS joinDate
      FROM users u
      LEFT JOIN user_departments ud ON u.id = ud.user_id
      LEFT JOIN departments d ON ud.department_id = d.id
      GROUP BY u.id
      ORDER BY u.id ASC
    `;
    const users = await dbQuery(sql);
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ message: 'Gagal mengambil data user', error: error.message });
  }
});

// 2. POST: Create a new user
app.post('/api/users', async (req, res) => {
  const { nama, email, password, role, departemen, phone } = req.body;

  if (!nama || !email || !password || !role || !departemen || !phone) {
    return res.status(400).json({ message: 'Semua kolom wajib diisi!' });
  }

  try {
    // Check if email already exists
    const emailCheck = await dbQuery('SELECT id FROM users WHERE email = ?', [email]);
    if (emailCheck.length > 0) {
      return res.status(400).json({ message: 'Email sudah digunakan oleh user lain!' });
    }

    // Resolve department IDs from department names (can be comma-separated)
    const deptNames = departemen.split(',').map(d => d.trim()).filter(Boolean);
    const deptIds = [];
    for (const name of deptNames) {
      const deptId = await getDepartmentId(name);
      deptIds.push(deptId);
    }

    const joinDate = new Date().toISOString().split('T')[0];

    // 1. Insert user (without any departemen_id column)
    const insertSql = `
      INSERT INTO users (nama, email, password, role, phone, join_date)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const result = await dbQuery(insertSql, [nama, email, password, role, phone, joinDate]);
    const insertId = result.insertId;

    // 2. Link user to departments in user_departments
    const uniqueDeptIds = [...new Set(deptIds)];
    for (const deptId of uniqueDeptIds) {
      await dbQuery(
        'INSERT INTO user_departments (user_id, department_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE user_id = user_id',
        [insertId, deptId]
      );
    }

    // 3. Link user to role in user_roles table if role exists
    const roleResults = await dbQuery('SELECT id FROM roles WHERE nama = ?', [role]);
    if (roleResults.length > 0) {
      await dbQuery('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE user_id=user_id', [insertId, roleResults[0].id]);
    }

    // Return the newly created user object
    res.status(201).json({
      id: insertId,
      nama,
      email,
      password,
      role,
      departemen,
      phone,
      joinDate
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ message: 'Gagal menambahkan user baru', error: error.message });
  }
});

// 3. PUT: Update an existing user
app.put('/api/users/:id', async (req, res) => {
  const userId = parseInt(req.params.id);
  const { nama, email, password, role, departemen, phone } = req.body;

  if (!nama || !email || !password || !role || !departemen || !phone) {
    return res.status(400).json({ message: 'Semua kolom wajib diisi!' });
  }

  try {
    // Check if email already exists for another user
    const emailCheck = await dbQuery('SELECT id FROM users WHERE email = ? AND id != ?', [email, userId]);
    if (emailCheck.length > 0) {
      return res.status(400).json({ message: 'Email sudah digunakan oleh user lain!' });
    }

    // Resolve department IDs
    const deptNames = departemen.split(',').map(d => d.trim()).filter(Boolean);
    const deptIds = [];
    for (const name of deptNames) {
      const deptId = await getDepartmentId(name);
      deptIds.push(deptId);
    }

    // 1. Update user details (no departemen_id column)
    const updateSql = `
      UPDATE users 
      SET nama = ?, email = ?, password = ?, role = ?, phone = ?
      WHERE id = ?
    `;
    await dbQuery(updateSql, [nama, email, password, role, phone, userId]);

    // 2. Update department links: delete existing and insert new
    await dbQuery('DELETE FROM user_departments WHERE user_id = ?', [userId]);
    const uniqueDeptIds = [...new Set(deptIds)];
    for (const deptId of uniqueDeptIds) {
      await dbQuery(
        'INSERT INTO user_departments (user_id, department_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE user_id = user_id',
        [userId, deptId]
      );
    }

    // Retrieve the updated user's joinDate
    const userResult = await dbQuery("SELECT DATE_FORMAT(join_date, '%Y-%m-%d') as joinDate FROM users WHERE id = ?", [userId]);
    const joinDate = userResult.length > 0 ? userResult[0].joinDate : new Date().toISOString().split('T')[0];

    res.json({
      id: userId,
      nama,
      email,
      password,
      role,
      departemen,
      phone,
      joinDate
    });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ message: 'Gagal memperbarui data user', error: error.message });
  }
});

// 4. DELETE: Delete a user
app.delete('/api/users/:id', async (req, res) => {
  const userId = parseInt(req.params.id);

  try {
    await dbQuery('DELETE FROM users WHERE id = ?', [userId]);
    res.json({ message: `User dengan ID ${userId} berhasil dihapus.` });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ message: 'Gagal menghapus user', error: error.message });
  }
});

// 5. GET: Fetch all roles
app.get('/api/roles', async (req, res) => {
  try {
    const roles = await dbQuery('SELECT * FROM roles ORDER BY id ASC');
    res.json(roles);
  } catch (error) {
    console.error('Error fetching roles:', error);
    res.status(500).json({ message: 'Gagal mengambil data role', error: error.message });
  }
});

// 6. POST: Create a new role
app.post('/api/roles', async (req, res) => {
  const { nama } = req.body;
  if (!nama) {
    return res.status(400).json({ message: 'Nama role wajib diisi!' });
  }
  try {
    const check = await dbQuery('SELECT id FROM roles WHERE nama = ?', [nama]);
    if (check.length > 0) {
      return res.status(400).json({ message: 'Role dengan nama tersebut sudah ada!' });
    }
    const result = await dbQuery('INSERT INTO roles (nama) VALUES (?)', [nama]);
    res.status(201).json({ id: result.insertId, nama });
  } catch (error) {
    console.error('Error creating role:', error);
    res.status(500).json({ message: 'Gagal menambahkan role baru', error: error.message });
  }
});

// 7. GET: Fetch all user-role mappings
app.get('/api/user-roles', async (req, res) => {
  try {
    const userRoles = await dbQuery('SELECT user_id, role_id FROM user_roles');
    res.json(userRoles);
  } catch (error) {
    console.error('Error fetching user roles:', error);
    res.status(500).json({ message: 'Gagal mengambil data pemetaan user role', error: error.message });
  }
});

// 8. POST: Link a user to a role (check checkbox)
app.post('/api/user-roles', async (req, res) => {
  const { userId, roleId } = req.body;
  if (!userId || !roleId) {
    return res.status(400).json({ message: 'userId dan roleId wajib diisi!' });
  }
  try {
    await dbQuery('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE user_id = user_id', [userId, roleId]);
    res.json({ message: 'Role berhasil dikaitkan ke user.', userId, roleId });
  } catch (error) {
    console.error('Error assigning role:', error);
    res.status(500).json({ message: 'Gagal mengaitkan role ke user', error: error.message });
  }
});

// 9. DELETE: Unlink a user from a role (uncheck checkbox)
app.delete('/api/user-roles', async (req, res) => {
  const userId = parseInt(req.body.userId || req.query.userId);
  const roleId = parseInt(req.body.roleId || req.query.roleId);
  if (!userId || !roleId) {
    return res.status(400).json({ message: 'userId dan roleId wajib diisi!' });
  }
  try {
    await dbQuery('DELETE FROM user_roles WHERE user_id = ? AND role_id = ?', [userId, roleId]);
    res.json({ message: 'Role berhasil dilepas dari user.', userId, roleId });
  } catch (error) {
    console.error('Error removing role:', error);
    res.status(500).json({ message: 'Gagal melepas role dari user', error: error.message });
  }
});

// ─── Purchase Order Endpoints ─────────────────────────────────────────────────

// 10. GET: Fetch all purchase orders with items
app.get('/api/purchase-orders', async (req, res) => {
  try {
    const poSql = `
      SELECT po.id, po.nomor_po AS nomorPO, po.nama_kegiatan AS namaKegiatan,
             d.nama AS departemen, COALESCE(ba.name, 'off_budget') AS budgetCategory,
             po.is_off_budget AS isOffBudget, po.keterangan,
             po.total_nilai AS totalNilai, u.nama AS submittedBy,
             po.submitted_at AS submittedAt, po.status, po.rejection_reason AS rejectionReason,
             po.transfer_proof_name AS transferProofName
      FROM purchase_orders po
      JOIN departments d ON po.department_id = d.id
      JOIN users u ON po.submitted_by = u.id
      LEFT JOIN budget_allocations ba ON po.budget_allocation_id = ba.id
      ORDER BY po.submitted_at DESC
    `;
    const pos = await dbQuery(poSql);

    // Fetch items for each PO
    for (const po of pos) {
      const itemsSql = `
        SELECT id, nama_barang AS namaBarang, jumlah, harga_satuan AS hargaSatuan,
               total_harga AS totalHarga, rekening_supplier AS rekeningSupplier,
               bank_pemilik AS bankPemilik
        FROM po_items WHERE po_id = ?
      `;
      po.items = await dbQuery(itemsSql, [po.id]);
      po.isOffBudget = !!po.isOffBudget;

      // Fetch approval logs for this PO
      const logsSql = `
        SELECT step, approver_name AS approverName, approver_email AS approverEmail,
               action, DATE_FORMAT(action_at, '%Y-%m-%dT%H:%i:%s') AS actionAt
        FROM po_approval_logs
        WHERE po_id = ?
        ORDER BY step ASC, action_at ASC
      `;
      po.approvalLogs = await dbQuery(logsSql, [po.id]);
    }

    res.json(pos);
  } catch (error) {
    console.error('Error fetching purchase orders:', error);
    res.status(500).json({ message: 'Gagal mengambil data PO', error: error.message });
  }
});

// 11. POST: Create a purchase order + send email to approvers
app.post('/api/purchase-orders', async (req, res) => {
  const { namaKegiatan, departemen, budgetCategory, isOffBudget, keterangan, items, submittedBy } = req.body;

  if (!namaKegiatan || !departemen || !keterangan || !items || items.length === 0 || !submittedBy) {
    return res.status(400).json({ message: 'Semua kolom wajib diisi dan minimal 1 item!' });
  }

  try {
    // Resolve department ID
    const departemenId = await getDepartmentId(departemen);

    // Resolve budget allocation ID (null if off-budget)
    let budgetAllocationId = null;
    if (!isOffBudget && budgetCategory && budgetCategory !== 'off_budget') {
      const baResult = await dbQuery(
        'SELECT id FROM budget_allocations WHERE department_id = ? AND name = ?',
        [departemenId, budgetCategory]
      );
      if (baResult.length > 0) budgetAllocationId = baResult[0].id;
    }

    // Generate PO number
    const year = new Date().getFullYear();
    const countResult = await dbQuery('SELECT COUNT(*) AS total FROM purchase_orders');
    const poNumber = `PO-${year}-${String((countResult[0].total || 0) + 1).padStart(3, '0')}`;

    // Calculate total
    const totalNilai = items.reduce((sum, item) => sum + (item.jumlah * item.hargaSatuan), 0);

    // Resolve submittedBy user ID
    const userResult = await dbQuery('SELECT id FROM users WHERE nama = ?', [submittedBy]);
    if (userResult.length === 0) {
      return res.status(400).json({ message: 'User pengirim tidak ditemukan!' });
    }
    const submittedById = userResult[0].id;

    const submittedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');

    // Insert PO
    const insertPO = `
      INSERT INTO purchase_orders (nomor_po, nama_kegiatan, department_id, budget_allocation_id, is_off_budget, keterangan, total_nilai, submitted_by, submitted_at, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_1')
    `;
    const poResult = await dbQuery(insertPO, [
      poNumber, namaKegiatan, departemenId, budgetAllocationId,
      isOffBudget ? 1 : 0, keterangan, totalNilai, submittedById, submittedAt
    ]);
    const poId = poResult.insertId;

    // Insert PO items
    for (const item of items) {
      const totalHarga = item.jumlah * item.hargaSatuan;
      await dbQuery(
        'INSERT INTO po_items (po_id, nama_barang, jumlah, harga_satuan, total_harga, rekening_supplier, bank_pemilik) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [poId, item.namaBarang, item.jumlah, item.hargaSatuan, totalHarga, item.rekeningSupplier, item.bankPemilik || '']
      );
    }

    console.log(`✓ PO ${poNumber} created (ID: ${poId})`);

    // Kirim notifikasi ke penerima pertama dalam approval chain (Step 1)
    const firstStep = APPROVAL_CHAIN[0];
    console.log(`  Sending PO notification to Step 1: ${firstStep.email}`);
    const emailResult = await sendApproverEmails([{ nama: firstStep.nama, email: firstStep.email }], {
      nomorPO: poNumber,
      namaKegiatan,
      departemen,
      submittedBy,
    });

    // Return created PO
    res.status(201).json({
      id: poId,
      nomorPO: poNumber,
      namaKegiatan,
      departemen,
      budgetCategory: isOffBudget ? 'off_budget' : budgetCategory,
      isOffBudget: !!isOffBudget,
      keterangan,
      items: items.map((item, idx) => ({
        id: idx + 1,
        namaBarang: item.namaBarang,
        jumlah: item.jumlah,
        hargaSatuan: item.hargaSatuan,
        totalHarga: item.jumlah * item.hargaSatuan,
        rekeningSupplier: item.rekeningSupplier,
        bankPemilik: item.bankPemilik || '',
      })),
      totalNilai,
      submittedBy,
      submittedAt,
      status: 'pending_1',
      emailNotification: {
        approversFound: 1,
        ...emailResult,
      },
    });
  } catch (error) {
    console.error('Error creating purchase order:', error);
    res.status(500).json({ message: 'Gagal membuat Purchase Order', error: error.message });
  }
});

// 12. PUT: Update PO status (approve / reject)
app.put('/api/purchase-orders/:id/status', async (req, res) => {
  const poId = parseInt(req.params.id);
  const { status, rejectionReason, approverName } = req.body;

  try {
    // Get current PO data
    const poResult = await dbQuery(`
      SELECT po.status, po.total_nilai, po.department_id, po.is_off_budget, po.nomor_po AS nomorPO, 
             po.nama_kegiatan AS namaKegiatan, d.nama AS departmentName, u.nama AS submittedBy, u.email AS submitterEmail
      FROM purchase_orders po
      JOIN departments d ON po.department_id = d.id
      JOIN users u ON po.submitted_by = u.id
      WHERE po.id = ?
    `, [poId]);

    if (poResult.length === 0) {
      return res.status(404).json({ message: 'Purchase Order tidak ditemukan!' });
    }

    const po = poResult[0];

    if (status === 'rejected') {
      if (!rejectionReason) {
        return res.status(400).json({ message: 'Alasan penolakan (rejectionReason) wajib diisi!' });
      }

      // Determine which step rejected it based on current PO status (e.g., pending_2 -> rejected_2)
      let newStatus = 'rejected';
      let rejectedStep = 1;
      if (po.status && po.status.startsWith('pending_')) {
        const stepNum = po.status.split('_')[1];
        newStatus = `rejected_${stepNum}`;
        rejectedStep = parseInt(stepNum, 10);
      }

      const actionAt = new Date().toISOString().slice(0, 19).replace('T', ' ');

      await dbQuery('UPDATE purchase_orders SET status = ?, rejection_reason = ? WHERE id = ?', [newStatus, rejectionReason, poId]);

      // Find the approver's email from the chain for this step
      const chainStep = APPROVAL_CHAIN.find(s => s.step === rejectedStep);
      const approverEmail = chainStep ? chainStep.email : '';

      // Insert approval log
      await dbQuery(
        'INSERT INTO po_approval_logs (po_id, step, approver_name, approver_email, action, action_at) VALUES (?, ?, ?, ?, \'rejected\', ?)',
        [poId, rejectedStep, approverName || 'Approver', approverEmail, actionAt]
      );

      // Send rejection email to submitter
      const emailResult = await sendSubmitterEmail(
        { nama: po.submittedBy, email: po.submitterEmail },
        { nomorPO: po.nomorPO, namaKegiatan: po.namaKegiatan, departemen: po.departmentName },
        'rejected',
        rejectionReason,
        approverName || 'Approver'
      );

      console.log(`  PO ${poId} rejected at step ${newStatus}: Email notification sent to submitter`);
      return res.json({
        message: 'PO berhasil ditolak.',
        poId,
        status: newStatus,
        emailNotification: emailResult
      });
    }

    if (status === 'approved') {
      // Cek apakah ada step berikutnya dalam approval chain
      const nextStep = getNextApprovalStep(po.status);

      // Determine current step number being approved
      const currentStepNum = APPROVAL_CHAIN.findIndex(s => s.status === po.status) + 1;
      const currentChainStep = APPROVAL_CHAIN.find(s => s.status === po.status);
      const actionAt = new Date().toISOString().slice(0, 19).replace('T', ' ');

      // Insert approval log for the current approver
      await dbQuery(
        'INSERT INTO po_approval_logs (po_id, step, approver_name, approver_email, action, action_at) VALUES (?, ?, ?, ?, \'approved\', ?)',
        [poId, currentStepNum, approverName || 'Approver', currentChainStep ? currentChainStep.email : '', actionAt]
      );

      if (nextStep) {
        // Masih ada approver berikutnya — update status ke pending berikutnya & kirim email
        await dbQuery('UPDATE purchase_orders SET status = ? WHERE id = ?', [nextStep.status, poId]);
        console.log(`  PO ${poId}: ${po.status} \u2192 ${nextStep.status}, notifying ${nextStep.email}`);

        const emailResult = await sendApproverEmails(
          [{ nama: nextStep.nama, email: nextStep.email }],
          { nomorPO: po.nomorPO, namaKegiatan: po.namaKegiatan, departemen: po.departmentName, submittedBy: po.submittedBy }
        );

        return res.json({
          message: `PO disetujui, dilanjutkan ke Step ${nextStep.step} (${nextStep.email}).`,
          poId,
          status: nextStep.status,
          emailNotification: emailResult,
        });
      } else {
        // Sudah di step terakhir — PO fully approved, update budget & send email to submitter
        await dbQuery('UPDATE purchase_orders SET status = ? WHERE id = ?', ['approved', poId]);

        if (po.is_off_budget) {
          await dbQuery('UPDATE departments SET off_budget = off_budget + ? WHERE id = ?', [po.total_nilai, po.department_id]);
        } else {
          await dbQuery('UPDATE departments SET on_budget = on_budget + ?, total_budget = total_budget - ? WHERE id = ?', [po.total_nilai, po.total_nilai, po.department_id]);
        }

        // Send approval completion email to submitter
        const emailResult = await sendSubmitterEmail(
          { nama: po.submittedBy, email: po.submitterEmail },
          { nomorPO: po.nomorPO, namaKegiatan: po.namaKegiatan, departemen: po.departmentName },
          'approved'
        );

        console.log(`  PO ${poId} fully approved: Email notification sent to submitter`);
        return res.json({
          message: 'PO berhasil disetujui sepenuhnya (Approved).',
          poId,
          status: 'approved',
          emailNotification: emailResult
        });
      }
    }

    return res.status(400).json({ message: 'Aksi status tidak valid!' });
  } catch (error) {
    console.error('Error updating PO status:', error);
    res.status(500).json({ message: 'Gagal mengubah status PO', error: error.message });
  }
});

// 13. POST: Upload bukti transfer for approved PO (Budget Manager, Admin, Super Admin only)
app.post('/api/purchase-orders/:id/transfer-proof', async (req, res) => {
  const poId = parseInt(req.params.id, 10);
  const { fileName, fileData, uploadedByRole } = req.body;

  const allowedRoles = ['budget manager', 'admin', 'super admin'];
  if (!uploadedByRole || !allowedRoles.includes(String(uploadedByRole).trim().toLowerCase())) {
    return res.status(403).json({
      message: 'Hanya Budget Manager, Admin, dan Super Admin yang dapat mengupload bukti transfer.',
    });
  }

  if (!fileName || !fileData) {
    return res.status(400).json({ message: 'File bukti transfer wajib disertakan!' });
  }

  try {
    const poResult = await dbQuery('SELECT id, status FROM purchase_orders WHERE id = ?', [poId]);
    if (poResult.length === 0) {
      return res.status(404).json({ message: 'Purchase Order tidak ditemukan!' });
    }
    if (poResult[0].status !== 'approved') {
      return res.status(400).json({ message: 'Bukti transfer hanya dapat diupload untuk PO yang sudah disetujui!' });
    }

    await dbQuery(
      'UPDATE purchase_orders SET transfer_proof_name = ?, transfer_proof_data = ? WHERE id = ?',
      [fileName, fileData, poId]
    );

    res.json({
      message: 'Bukti transfer berhasil diupload.',
      id: poId,
      transferProofName: fileName,
    });
  } catch (error) {
    console.error('Error uploading transfer proof:', error);
    res.status(500).json({ message: 'Gagal mengupload bukti transfer', error: error.message });
  }
});

// 14. GET: Fetch bukti transfer file for a PO
app.get('/api/purchase-orders/:id/transfer-proof', async (req, res) => {
  const poId = parseInt(req.params.id, 10);
  try {
    const rows = await dbQuery(
      'SELECT transfer_proof_name AS fileName, transfer_proof_data AS fileData FROM purchase_orders WHERE id = ?',
      [poId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Purchase Order tidak ditemukan!' });
    }
    if (!rows[0].fileData) {
      return res.status(404).json({ message: 'Bukti transfer belum tersedia untuk PO ini.' });
    }
    res.json({
      fileName: rows[0].fileName,
      fileData: rows[0].fileData,
    });
  } catch (error) {
    console.error('Error fetching transfer proof:', error);
    res.status(500).json({ message: 'Gagal mengambil bukti transfer', error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});