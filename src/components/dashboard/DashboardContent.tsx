'use client';

import React, { useState } from 'react';
import {
  Building2, Clock, TrendingUp, TrendingDown, CheckCircle2,
  XCircle, Eye, Lock, Edit2, X, Save
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatRupiah, getPercentage } from '@/lib/utils';

// Role yang memiliki akses penuh ke semua data budget
const ADMIN_ROLES = ['Super Admin', 'Admin', 'Budget Manager'];

export function DashboardContent() {
  const {
    selectedDepartment,
    setSelectedDepartment,
    showDepartmentModal,
    setShowDepartmentModal,
    currentUser,
    departmentsData,
    updateDepartmentBudget,
    submittedPOs,
  } = useApp();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editDept, setEditDept] = useState('');
  const [editTotal, setEditTotal] = useState(0);
  const [editOnBudget, setEditOnBudget] = useState(0);
  const [editOffBudget, setEditOffBudget] = useState(0);
  const [searchTx, setSearchTx] = useState('');
  const [filterDateTx, setFilterDateTx] = useState('');

  const userRole = currentUser?.role ?? '';
  const isAdminRole = ADMIN_ROLES.includes(userRole);

  // Parse user departments list and choose active dashboard department
  const userDepts = currentUser?.departemen ? currentUser.departemen.split(',').map(d => d.trim()).filter(Boolean) : [];

  // Untuk user biasa yang punya 2+ departemen, perbolehkan beralih ke departemen lain di userDepts
  const activeDepartment = isAdminRole
    ? selectedDepartment
    : (userDepts.includes(selectedDepartment) ? selectedDepartment : (userDepts[0] ?? selectedDepartment));

  const currentBudget = departmentsData[activeDepartment] ?? departmentsData[selectedDepartment] ?? Object.values(departmentsData)[0];
  const totalAll = Object.values(departmentsData).reduce((s, d) => s + d.total, 0);
  const onBudgetAll = Object.values(departmentsData).reduce((s, d) => s + d.onBudget, 0);
  const offBudgetAll = Object.values(departmentsData).reduce((s, d) => s + d.offBudget, 0);

  // Buat daftar transaksi dari PO yang sudah disetujui
  const transactions = (submittedPOs || [])
    .filter(po => po.status === 'approved')
    .map(po => ({
      id: po.id,
      name: po.namaKegiatan,
      amount: po.totalNilai,
      detail: po.keterangan,
      type: po.isOffBudget ? 'off' : 'on',
      date: po.submittedAt ? po.submittedAt.split('T')[0] : '',
      category: po.departemen,
    }));

  // Filter transaksi: admin lihat semua, user biasa hanya departemen yang sedang aktif
  let visibleTransactions = isAdminRole
    ? transactions
    : transactions.filter((tx) => tx.category === activeDepartment || !tx.category);

  if (searchTx) {
    visibleTransactions = visibleTransactions.filter(tx =>
      tx.name.toLowerCase().includes(searchTx.toLowerCase()) ||
      tx.detail.toLowerCase().includes(searchTx.toLowerCase())
    );
  }
  if (filterDateTx) {
    visibleTransactions = visibleTransactions.filter(tx => tx.date.startsWith(filterDateTx));
  }

  return (
    <>
      {/* Header */}
      <div style={{ marginBottom: '32px', animation: 'slideUp 0.4s ease-out' }}>
        <h1 style={{
          fontSize: '28px',
          fontWeight: '700',
          color: '#0f172a',
          marginBottom: '8px',
          letterSpacing: '-0.02em',
        }}>
          Dashboard Budget
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#64748b', flexWrap: 'wrap' }}>
          <Building2 size={16} />
          <span style={{ fontWeight: '500' }}>Departemen {activeDepartment}</span>
          {userDepts.length >= 2 && (
            <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '600' }}>
              {userDepts.length} Departemen Ter-assign
            </span>
          )}
          <span style={{ color: '#cbd5e1' }}>•</span>
          <Clock size={16} />
          <span>{new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
        </div>
      </div>

      {/* ── ADMIN VIEW: Total Budget Perusahaan ── */}
      {isAdminRole && (
        <div style={{ marginBottom: '32px', animation: 'slideUp 0.4s ease-out 0.05s backwards' }}>
          <div style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            padding: '32px',
            boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '24px' }}>
              {/* Left: totals */}
              <div style={{ flex: '1', minWidth: '280px' }}>
                <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px', letterSpacing: '0.05em', textTransform: 'uppercase', fontWeight: '600' }}>
                  Total Budget Perusahaan
                </div>
                <div style={{ fontSize: '36px', fontWeight: '700', color: '#0f172a', marginBottom: '12px', letterSpacing: '-0.02em' }}>
                  {formatRupiah(totalAll)}
                </div>
                <div style={{ fontSize: '13px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '24px' }}>
                  <Building2 size={16} />
                  <span>Konsolidasi dari {Object.keys(departmentsData).length} departemen</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '16px' }}>
                    <div style={{ fontSize: '11px', color: '#166534', marginBottom: '4px', textTransform: 'uppercase', fontWeight: '600' }}>Total On Budget</div>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#15803d', marginBottom: '4px' }}>{formatRupiah(onBudgetAll)}</div>
                    <span style={{ background: '#dcfce7', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '600', color: '#166534' }}>{getPercentage(onBudgetAll, totalAll)}%</span>
                  </div>
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '16px' }}>
                    <div style={{ fontSize: '11px', color: '#991b1b', marginBottom: '4px', textTransform: 'uppercase', fontWeight: '600' }}>Total Off Budget</div>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#b91c1c', marginBottom: '4px' }}>{formatRupiah(offBudgetAll)}</div>
                    <span style={{ background: '#fee2e2', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '600', color: '#991b1b' }}>{getPercentage(offBudgetAll, totalAll)}%</span>
                  </div>
                </div>
              </div>

              {/* Right: dept breakdown */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px', minWidth: '300px' }}>
                <h4 style={{ fontSize: '12px', fontWeight: '600', color: '#334155', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Breakdown Departemen</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {Object.entries(departmentsData).map(([name, budget]) => (
                    <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>{name}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>{getPercentage(budget.total, totalAll)}% porsi</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>{formatRupiah(budget.total)}</span>
                        <button
                          onClick={() => {
                            setEditDept(name);
                            setEditTotal(budget.total);
                            setEditOnBudget(budget.onBudget);
                            setEditOffBudget(budget.offBudget);
                            setIsEditModalOpen(true);
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#64748b',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '4px',
                            transition: 'all 0.2s',
                          }}
                          onMouseEnter={(e) => {
                            (e.currentTarget as HTMLButtonElement).style.background = '#e2e8f0';
                            (e.currentTarget as HTMLButtonElement).style.color = '#0f172a';
                          }}
                          onMouseLeave={(e) => {
                            (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                            (e.currentTarget as HTMLButtonElement).style.color = '#64748b';
                          }}
                          title="Edit Budget"
                        >
                          <Edit2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── USER VIEW: Info bahwa budget dibatasi & Switcher untuk user dengan 2+ departemen ── */}
      {!isAdminRole && (
        <div style={{ marginBottom: '24px', animation: 'slideUp 0.4s ease-out 0.05s backwards' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            padding: '16px 20px',
            background: '#f0f9ff',
            border: '1px solid #bae6fd',
            borderRadius: '12px',
            flexWrap: 'wrap',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1', minWidth: '260px' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: '#0ea5e9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <Lock size={18} color="#ffffff" />
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: '600', color: '#0369a1', marginBottom: '2px' }}>
                  {userDepts.length >= 2 ? `Akses Budget (${userDepts.length} Departemen Ter-assign)` : 'Akses Budget Terbatas'}
                </div>
                <div style={{ fontSize: '12px', color: '#0284c7' }}>
                  {userDepts.length >= 2 ? (
                    <>Menampilkan data budget <strong>{activeDepartment}</strong>. Klik tombol departemen di samping untuk melihat data departemen lain.</>
                  ) : (
                    <>Anda hanya dapat melihat data budget <strong>{activeDepartment}</strong>. Hubungi Admin untuk akses lebih luas.</>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Switcher Buttons for users with 2+ assigned departments */}
            {userDepts.length >= 2 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#0369a1', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Building2 size={14} />
                  Pilih:
                </span>
                {userDepts.map((d) => {
                  const isActive = activeDepartment === d;
                  return (
                    <button
                      key={d}
                      onClick={() => setSelectedDepartment(d)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '600',
                        border: isActive ? '1px solid #0284c7' : '1px solid #cbd5e1',
                        background: isActive ? '#0ea5e9' : '#ffffff',
                        color: isActive ? '#ffffff' : '#334155',
                        cursor: 'pointer',
                        boxShadow: isActive ? '0 2px 4px rgba(14, 165, 233, 0.3)' : '0 1px 2px rgba(0, 0, 0, 0.05)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Budget Cards: Total / On / Off per dept */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '32px', animation: 'slideUp 0.4s ease-out 0.1s backwards' }}>
        {[
          { label: 'Total Budget', value: currentBudget.total, color: '#2563eb', bg: '#ffffff', border: '#e2e8f0', pct: null },
          { label: 'On Budget', value: currentBudget.onBudget, color: '#16a34a', bg: '#ffffff', border: '#e2e8f0', pct: getPercentage(currentBudget.onBudget, currentBudget.total) },
          { label: 'Off Budget', value: currentBudget.offBudget, color: '#dc2626', bg: '#ffffff', border: '#e2e8f0', pct: getPercentage(currentBudget.offBudget, currentBudget.total) },
        ].map(({ label, value, color, bg, border, pct }) => (
          <div key={label} className="card-hover" style={{ background: bg, border: `1px solid ${border}`, borderRadius: '12px', padding: '24px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
            <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px', letterSpacing: '0.05em', textTransform: 'uppercase', fontWeight: '600' }}>{label}</div>
            <div style={{ fontSize: '24px', fontWeight: '700', color, marginBottom: '8px' }}>{formatRupiah(value)}</div>
            {pct && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b' }}>
                <span style={{ background: label === 'On Budget' ? '#f0fdf4' : '#fef2f2', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '600', color, border: `1px solid ${label === 'On Budget' ? '#bbf7d0' : '#fecaca'}` }}>{pct}%</span>
                <span>{label === 'On Budget' ? 'Sesuai rencana' : 'Di luar rencana'}</span>
              </div>
            )}
            {!pct && (
              <div style={{ fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <TrendingUp size={14} />
                <span>Alokasi departemen {activeDepartment}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Button: Pilih Departemen (untuk Admin atau User dengan 2+ Departemen) */}
      {(isAdminRole || userDepts.length >= 2) && (
        <div style={{ marginBottom: '32px', animation: 'slideUp 0.4s ease-out 0.15s backwards' }}>
          <button
            onClick={() => setShowDepartmentModal(!showDepartmentModal)}
            style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 16px', color: '#334155', fontSize: '14px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s ease', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = '#f8fafc'; (e.currentTarget as HTMLButtonElement).style.borderColor = '#94a3b8'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = '#ffffff'; (e.currentTarget as HTMLButtonElement).style.borderColor = '#cbd5e1'; }}
          >
            <Eye size={16} />
            {isAdminRole ? 'Pilih Departemen Lain' : `Pilih Departemen Ter-assign (${userDepts.length} Departemen)`}
          </button>
        </div>
      )}

      {/* Department Modal */}
      {(isAdminRole || userDepts.length >= 2) && showDepartmentModal && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '24px', marginBottom: '32px', animation: 'fadeIn 0.2s ease-out', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#0f172a' }}>Pilih Departemen</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            {Object.entries(departmentsData)
              .filter(([name]) => isAdminRole || userDepts.includes(name))
              .map(([name, budget]) => (
                <div
                  key={name}
                  onClick={() => { setSelectedDepartment(name); setShowDepartmentModal(false); }}
                  style={{ background: activeDepartment === name ? '#f0f5ff' : '#ffffff', border: activeDepartment === name ? '1px solid #bfdbfe' : '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', cursor: 'pointer', transition: 'all 0.2s ease' }}
                  onMouseEnter={(e) => { if (activeDepartment !== name) (e.currentTarget as HTMLDivElement).style.background = '#f8fafc'; }}
                  onMouseLeave={(e) => { if (activeDepartment !== name) (e.currentTarget as HTMLDivElement).style.background = '#ffffff'; }}
                >
                  <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '6px', color: activeDepartment === name ? '#2563eb' : '#0f172a' }}>{name}</div>
                  <div style={{ fontSize: '16px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>{formatRupiah(budget.total)}</div>
                  <div style={{ display: 'flex', gap: '8px', fontSize: '11px' }}>
                    <span style={{ color: '#16a34a' }}>On: {getPercentage(budget.onBudget, budget.total)}%</span>
                    <span style={{ color: '#dc2626' }}>Off: {getPercentage(budget.offBudget, budget.total)}%</span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div style={{ animation: 'slideUp 0.4s ease-out 0.2s backwards' }}>
        <h2 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '3px', height: '16px', background: '#2563eb', borderRadius: '2px' }} />
          Riwayat Transaksi {!isAdminRole && <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '400' }}>— Departemen {activeDepartment}</span>}
        </h2>

        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Cari transaksi..."
            value={searchTx}
            onChange={(e) => setSearchTx(e.target.value)}
            style={{ flex: '1', minWidth: '200px', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
          />
          <input
            type="date"
            value={filterDateTx}
            onChange={(e) => setFilterDateTx(e.target.value)}
            style={{ width: '150px', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
          />
        </div>

        {visibleTransactions.length === 0 ? (
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '40px', textAlign: 'center', color: '#94a3b8', fontSize: '14px' }}>
            Tidak ada transaksi untuk departemen {activeDepartment}
          </div>
        ) : (
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
            {visibleTransactions.map((tx, index) => (
              <div key={tx.id} style={{ padding: '16px 20px', borderBottom: index < visibleTransactions.length - 1 ? '1px solid #f1f5f9' : 'none', display: 'grid', gridTemplateColumns: '1fr auto', gap: '20px', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: tx.type === 'on' ? '#f0fdf4' : '#fef2f2', border: `1px solid ${tx.type === 'on' ? '#bbf7d0' : '#fecaca'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {tx.type === 'on' ? <CheckCircle2 size={18} color="#16a34a" /> : <XCircle size={18} color="#dc2626" />}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>{tx.name}</h3>
                      <span style={{ background: tx.type === 'on' ? '#f0fdf4' : '#fef2f2', color: tx.type === 'on' ? '#16a34a' : '#dc2626', padding: '2px 6px', borderRadius: '4px', fontSize: '10px', fontWeight: '600', textTransform: 'uppercase', border: `1px solid ${tx.type === 'on' ? '#bbf7d0' : '#fecaca'}` }}>
                        {tx.type === 'on' ? 'On Budget' : 'Off Budget'}
                      </span>
                    </div>
                    <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '4px' }}>{tx.detail}</p>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>{new Date(tx.date).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' })}</div>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '16px', fontWeight: '700', color: tx.type === 'on' ? '#16a34a' : '#dc2626', marginBottom: '2px' }}>{formatRupiah(tx.amount)}</div>
                  <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                    {tx.type === 'on' ? <TrendingDown size={12} color="#16a34a" /> : <TrendingUp size={12} color="#dc2626" />}
                    <span>{tx.category}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ marginTop: '20px', padding: '16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ fontSize: '12px', color: '#64748b' }}>Total {visibleTransactions.length} transaksi</div>
          <div style={{ display: 'flex', gap: '16px', fontSize: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '8px', height: '8px', background: '#16a34a', borderRadius: '50%' }} />
              <span style={{ color: '#64748b' }}>{visibleTransactions.filter(t => t.type === 'on').length} On Budget</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '8px', height: '8px', background: '#dc2626', borderRadius: '50%' }} />
              <span style={{ color: '#64748b' }}>{visibleTransactions.filter(t => t.type === 'off').length} Off Budget</span>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Budget Modal */}
      {isEditModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, animation: 'fadeIn 0.2s ease-out' }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '400px', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', animation: 'slideUp 0.3s ease-out' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#0f172a' }}>Edit Budget {editDept}</h3>
              <button
                onClick={() => setIsEditModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px', transition: 'all 0.2s' }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = '#f1f5f9'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={(e) => {
              e.preventDefault();
              updateDepartmentBudget(editDept, editTotal, editOnBudget, editOffBudget);
              setIsEditModalOpen(false);
              alert('Budget berhasil diperbarui!');
            }} style={{ padding: '24px' }}>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#334155', marginBottom: '8px' }}>Total Budget (Rp)</label>
                <input
                  type="number"
                  required
                  value={editTotal}
                  onChange={(e) => setEditTotal(Number(e.target.value))}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', transition: 'all 0.2s' }}
                  onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = '#cbd5e1'}
                />
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#334155', marginBottom: '8px' }}>Total On Budget (Rp)</label>
                <input
                  type="number"
                  required
                  value={editOnBudget}
                  onChange={(e) => setEditOnBudget(Number(e.target.value))}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', transition: 'all 0.2s' }}
                  onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = '#cbd5e1'}
                />
              </div>
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', color: '#334155', marginBottom: '8px' }}>Total Off Budget (Rp)</label>
                <input
                  type="number"
                  required
                  value={editOffBudget}
                  onChange={(e) => setEditOffBudget(Number(e.target.value))}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', transition: 'all 0.2s' }}
                  onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                  onBlur={(e) => e.target.style.borderColor = '#cbd5e1'}
                />
                {(editOnBudget + editOffBudget !== editTotal) && (
                  <div style={{ fontSize: '12px', color: '#ef4444', marginTop: '8px' }}>
                    * Peringatan: Total On Budget + Off Budget tidak sama dengan Total Budget.
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#ffffff', color: '#475569', fontSize: '14px', fontWeight: '500', cursor: 'pointer' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  style={{ padding: '10px 16px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#ffffff', fontSize: '14px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <Save size={16} />
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
