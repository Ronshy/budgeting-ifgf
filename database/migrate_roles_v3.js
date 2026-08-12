/**
 * migrate_roles_v3.js
 * Combine Approval 1, Approval 2, Approval 3 roles into a single 'Approval' role.
 * Update users table, roles table, and clean up orphaned user_roles.
 * Run: node database/migrate_roles_v3.js
 */

const path = require('path');
module.paths.push(path.resolve(__dirname, '../backend/node_modules'));

const mysql = require('mysql');
require('dotenv').config({ path: path.resolve(__dirname, '../backend/.env') });

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'budgeting_db',
  port: parseInt(process.env.DB_PORT || '3306'),
});

function dbQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    pool.query(sql, params, (err, results) => {
      if (err) return reject(err);
      resolve(results);
    });
  });
}

// 5 core roles
const NEW_ROLES = [
  'Super Admin',
  'Admin',
  'Budget Manager',
  'Approval',
  'Requester',
];

const ROLES_TO_CONVERT = [
  'Approval 1',
  'Approval 2',
  'Approval 3',
  'Approver',
  'Approver 1',
  'Approver 2',
  'Approver 3',
];

async function migrate() {
  console.log('=== Migrasi Role Approval (v3) Database ===\n');

  try {
    // 1. Update role di tabel users
    console.log('1. Update users yang memiliki role Approval 1/2/3 -> Approval...');
    const updateResult = await dbQuery(
      `UPDATE users SET role = 'Approval' WHERE role IN (?)`,
      [ROLES_TO_CONVERT]
    );
    console.log(`   ✓ ${updateResult.affectedRows} user diupdate ke role 'Approval'`);

    // 2. Insert/update role 'Approval' dan role lainnya di tabel roles
    console.log('\n2. Update tabel roles...');
    for (let i = 0; i < NEW_ROLES.length; i++) {
      await dbQuery(
        'INSERT INTO roles (id, nama) VALUES (?, ?) ON DUPLICATE KEY UPDATE nama = VALUES(nama)',
        [i + 1, NEW_ROLES[i]]
      );
      console.log(`   ✓ (${i + 1}) ${NEW_ROLES[i]}`);
    }

    // 3. Hapus role yang sudah tidak dipakai (misal Approval 1, Approval 2, Approval 3)
    console.log('\n3. Hapus role lama dari tabel roles...');
    await dbQuery('DELETE FROM roles WHERE nama NOT IN (?)', [NEW_ROLES]);
    console.log('   ✓ Role lama dihapus');

    // 4. Hapus user_roles yang merujuk ke role ID yang sudah dihapus
    console.log('\n4. Bersihkan user_roles yang tidak valid...');
    await dbQuery(
      'DELETE ur FROM user_roles ur LEFT JOIN roles r ON ur.role_id = r.id WHERE r.id IS NULL'
    );
    console.log('   ✓ user_roles dibersihkan');

    // 5. Tampilkan hasil akhir
    const roles = await dbQuery('SELECT * FROM roles ORDER BY id');
    const users = await dbQuery('SELECT nama, role FROM users ORDER BY id');

    console.log('\n=== ROLES SEKARANG ===');
    roles.forEach(r => console.log(`  [${r.id}] ${r.nama}`));

    console.log('\n=== USERS & ROLE SEKARANG ===');
    users.forEach(u => console.log(`  ${u.nama.padEnd(40)} → ${u.role}`));

    console.log('\n✅ Migrasi Approval v3 selesai!');
  } catch (err) {
    console.error('❌ Error:', err.message);
  } finally {
    pool.end();
  }
}

migrate();
