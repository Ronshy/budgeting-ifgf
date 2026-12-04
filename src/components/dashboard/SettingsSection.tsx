'use client';

import React, { useState } from 'react';
import { User, Settings, LogOut, Building2, Plus, Edit2, Trash2, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatRupiah } from '@/lib/utils';

const ALLOWED_DEPT_ROLES = ['Budget Manager', 'Admin', 'Super Admin'];

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 14px',
  fontSize: '14px',
  background: '#ffffff',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  color: '#0f172a',
  outline: 'none',
  transition: 'all 0.2s ease',
  boxSizing: 'border-box',
};

export function SettingsSection() {
  const {
    userProfile,
    currentUser,
    handleLogout,
    departmentsData,
    addDepartment,
    updateDepartment,
    deleteDepartment,
  } = useApp();

  const activeRole = (currentUser?.role || userProfile.role || '').trim().toLowerCase();
  const canManageDepartments = ALLOWED_DEPT_ROLES.some((r) => r.toLowerCase() === activeRole);

  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<{ id: number; name: string } | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptTotalBudget, setDeptTotalBudget] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openAddDeptModal = () => {
    setEditingDept(null);
    setDeptName('');
    setDeptTotalBudget('');
    setIsDeptModalOpen(true);
  };

  const openEditDeptModal = (name: string, id: number | undefined, total: number) => {
    if (!id) {
      alert('ID departemen tidak ditemukan. Pastikan backend database terhubung.');
      return;
    }
    setEditingDept({ id, name });
    setDeptName(name);
    setDeptTotalBudget(String(total));
    setIsDeptModalOpen(true);
  };

  const handleDeptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = deptName.trim();
    const budget = Number(deptTotalBudget || 0);
    if (!trimmed) {
      alert('Nama departemen wajib diisi!');
      return;
    }
    if (Number.isNaN(budget) || budget < 0) {
      alert('Total budget harus berupa angka >= 0!');
      return;
    }

    setIsSubmitting(true);
    let success = false;
    if (editingDept) {
      success = await updateDepartment(editingDept.id, editingDept.name, trimmed, budget);
    } else {
      success = await addDepartment(trimmed, budget);
    }
    setIsSubmitting(false);

    if (success) {
      setIsDeptModalOpen(false);
    }
  };

  const handleDeleteDept = async (name: string, id?: number) => {
    if (!id) {
      alert('ID departemen tidak ditemukan. Pastikan backend database terhubung.');
      return;
    }
    if (!confirm(`Apakah Anda yakin ingin menghapus departemen "${name}"?`)) {
      return;
    }
    await deleteDepartment(id, name);
  };

  const departmentEntries = Object.entries(departmentsData);

  return (
    <div style={{ animation: 'slideUp 0.4s ease-out' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: '700', color: '#0f172a', marginBottom: '8px', letterSpacing: '-0.02em' }}>General Settings</h1>
        <p style={{ fontSize: '15px', color: '#64748b' }}>Pengaturan umum aplikasi dan akun</p>
      </div>

      <div style={{ maxWidth: '820px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Account Info */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <User size={20} color="#2563eb" /> Akun
          </h3>
          <div style={{ padding: '16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[
              { label: 'Nama', value: userProfile.nama },
              { label: 'Email', value: userProfile.email },
              { label: 'Role', value: userProfile.role },
              { label: 'Departemen', value: userProfile.departemen },
            ].map(({ label, value }) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>{label}</span>
                <span style={{ fontSize: '13px', color: '#64748b' }}>{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CRUD Departemen (Hanya untuk Budget Manager, Admin, Super Admin) */}
        {canManageDepartments && (
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Building2 size={20} color="#2563eb" /> Manajemen Departemen
                </h3>
                <p style={{ fontSize: '13px', color: '#64748b' }}>Tambah, ubah, atau hapus data departemen dan total budget</p>
              </div>
              <button
                type="button"
                onClick={openAddDeptModal}
                style={{
                  background: '#2563eb',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 16px',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#1d4ed8'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#2563eb'; }}
              >
                <Plus size={16} /> Tambah Departemen
              </button>
            </div>

            {departmentEntries.length === 0 ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#94a3b8', border: '1px dashed #cbd5e1', borderRadius: '12px' }}>
                <Building2 size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                <p style={{ fontSize: '13px' }}>Belum ada data departemen.</p>
              </div>
            ) : (
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '12px 16px', textAlign: 'left', color: '#475569', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase' }}>No</th>
                      <th style={{ padding: '12px 16px', textAlign: 'left', color: '#475569', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase' }}>Nama Departemen</th>
                      <th style={{ padding: '12px 16px', textAlign: 'right', color: '#475569', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase' }}>Total Budget</th>
                      <th style={{ padding: '12px 16px', textAlign: 'right', color: '#475569', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase' }}>On Budget</th>
                      <th style={{ padding: '12px 16px', textAlign: 'right', color: '#475569', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase' }}>Off Budget</th>
                      <th style={{ padding: '12px 16px', textAlign: 'center', color: '#475569', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {departmentEntries.map(([name, dept], idx) => (
                      <tr key={name} style={{ borderBottom: idx < departmentEntries.length - 1 ? '1px solid #f1f5f9' : 'none', background: '#ffffff' }}>
                        <td style={{ padding: '12px 16px', color: '#64748b' }}>{idx + 1}</td>
                        <td style={{ padding: '12px 16px', color: '#0f172a', fontWeight: '600' }}>{name}</td>
                        <td style={{ padding: '12px 16px', textAlign: 'right', color: '#0f172a', fontWeight: '600' }}>{formatRupiah(dept.total)}</td>
                        <td style={{ padding: '12px 16px', textAlign: 'right', color: '#16a34a', fontWeight: '500' }}>{formatRupiah(dept.onBudget)}</td>
                        <td style={{ padding: '12px 16px', textAlign: 'right', color: '#dc2626', fontWeight: '500' }}>{formatRupiah(dept.offBudget)}</td>
                        <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              type="button"
                              onClick={() => openEditDeptModal(name, dept.id, dept.total)}
                              title="Edit Departemen"
                              style={{
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                borderRadius: '6px',
                                padding: '6px',
                                color: '#2563eb',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDept(name, dept.id)}
                              title="Hapus Departemen"
                              style={{
                                background: '#fff1f2',
                                border: '1px solid #fecdd3',
                                borderRadius: '6px',
                                padding: '6px',
                                color: '#e11d48',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Preferences placeholder */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={20} color="#64748b" /> Preferensi
          </h3>
          <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', border: '1px dashed #cbd5e1', borderRadius: '8px' }}>
            <Settings size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
            <p style={{ fontSize: '13px' }}>Pengaturan preferensi akan segera tersedia</p>
          </div>
        </div>

        {/* Logout */}
        <div style={{ background: '#ffffff', border: '1px solid #fecaca', borderRadius: '16px', padding: '32px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#991b1b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <LogOut size={20} color="#dc2626" /> Keluar Aplikasi
          </h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '20px' }}>Anda akan keluar dari sesi ini. Data yang belum dikirim ke server akan disetel ulang.</p>
          <button onClick={handleLogout}
            style={{ background: '#dc2626', border: 'none', borderRadius: '8px', padding: '10px 20px', color: 'white', fontSize: '13px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s ease' }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#b91c1c'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#dc2626'; }}
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      </div>

      {/* Modal Tambah / Edit Departemen */}
      {isDeptModalOpen && canManageDepartments && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '16px', animation: 'fadeIn 0.2s ease-out',
        }}>
          <div style={{
            background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '440px',
            overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', animation: 'slideUp 0.25s ease-out',
          }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '17px', fontWeight: '600', color: '#0f172a' }}>
                {editingDept ? 'Edit Departemen' : 'Tambah Departemen Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsDeptModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleDeptSubmit} style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '6px' }}>
                  Nama Departemen <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="Contoh: Departemen Kreatif"
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '6px' }}>
                  Total Budget (Rp) <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={deptTotalBudget}
                  onChange={(e) => setDeptTotalBudget(e.target.value)}
                  placeholder="Contoh: 250000000"
                  style={inputStyle}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setIsDeptModalOpen(false)}
                  style={{ padding: '10px 16px', fontSize: '13px', fontWeight: '600', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#475569', cursor: 'pointer' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{ padding: '10px 18px', fontSize: '13px', fontWeight: '600', background: '#2563eb', border: 'none', borderRadius: '8px', color: '#ffffff', cursor: isSubmitting ? 'not-allowed' : 'pointer', opacity: isSubmitting ? 0.7 : 1 }}
                >
                  {isSubmitting ? 'Menyimpan...' : editingDept ? 'Simpan Perubahan' : 'Tambah Departemen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
