'use client';

import React, { useState } from 'react';
import {
  Building2, Clock, TrendingUp, TrendingDown, CheckCircle2,
  XCircle, Eye, Lock, Edit2, X, Save, FileSpreadsheet, Download, Upload, FileText
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatRupiah, getPercentage } from '@/lib/utils';
import { getSixMonthPeriods, exportTransactionsToExcel, type ExportPeriodOption } from '@/lib/exportExcel';

// Role yang memiliki akses penuh ke semua data budget
const ADMIN_ROLES = ['Super Admin', 'Admin', 'Budget Manager'];

export function DashboardContent() {
  const {
    selectedDepartment,
    setSelectedDepartment,
    currentUser,
    departmentsData,
    updateDepartmentBudget,
    submittedPOs,
    uploadTransferProof,
    fetchTransferProof,
  } = useApp();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editDept, setEditDept] = useState('');
  const [editTotal, setEditTotal] = useState(0);
  const [searchTx, setSearchTx] = useState('');
  const [filterDateTx, setFilterDateTx] = useState('');
  const [filterDeptTx, setFilterDeptTx] = useState('');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [selectedPeriodIndex, setSelectedPeriodIndex] = useState(0);
  const [uploadingPoId, setUploadingPoId] = useState<number | null>(null);
  const [proofPreviewModal, setProofPreviewModal] = useState<{ fileName: string; fileData: string } | null>(null);

  const handleUploadProof = async (poId: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPoId(poId);
    await uploadTransferProof(poId, file);
    setUploadingPoId(null);
  };

  const handleOpenProof = async (poId: number) => {
    const proof = await fetchTransferProof(poId);
    if (proof) {
      setProofPreviewModal(proof);
    }
  };

  const periodOptions = getSixMonthPeriods();

  const handleExportExcel = () => {
    const selectedPeriod = periodOptions[selectedPeriodIndex];
    const approvedPOs = (submittedPOs || []).filter(po => po.status === 'approved');
    const count = exportTransactionsToExcel(approvedPOs, selectedPeriod);
    setIsExportModalOpen(false);
    alert(`Berhasil mengekspor ${count} transaksi untuk ${selectedPeriod.label} ke file Excel (.xlsx).`);
  };

  const userRole = (currentUser?.role ?? '').trim().toLowerCase();
  const isAdminRole = ADMIN_ROLES.some((r) => r.toLowerCase() === userRole);

  // Parse user departments list and choose active dashboard department
  const userDepts = currentUser?.departemen ? currentUser.departemen.split(',').map(d => d.trim()).filter(Boolean) : [];

  // Departemen aktif di dashboard (dapat dipilih oleh semua user)
  const activeDepartment = selectedDepartment || userDepts[0] || Object.keys(departmentsData)[0] || 'Departemen 1';

  const computeDeptBudget = (deptName: string) => {
    const dept = departmentsData[deptName] ?? { total: 0 };
    const approvedPOs = submittedPOs.filter(po => po.status === 'approved' && po.departemen === deptName);
    const on = approvedPOs.filter(po => !po.isOffBudget).reduce((s, po) => s + po.totalNilai, 0);
    const off = approvedPOs.filter(po => po.isOffBudget).reduce((s, po) => s + po.totalNilai, 0);
    return { total: dept.total, onBudget: on, offBudget: off };
  };

  // Current department budget (on/off derived from PO history)
  const currentBudget = computeDeptBudget(activeDepartment);

  // Aggregate totals for the whole company
  const totalAll = Object.values(departmentsData).reduce((s, d) => s + d.total, 0);
  let onBudgetAll = 0;
  let offBudgetAll = 0;
  Object.entries(departmentsData).forEach(([name]) => {
    const approved = submittedPOs.filter(po => po.status === 'approved' && po.departemen === name);
    onBudgetAll += approved.filter(po => !po.isOffBudget).reduce((s, po) => s + po.totalNilai, 0);
    offBudgetAll += approved.filter(po => po.isOffBudget).reduce((s, po) => s + po.totalNilai, 0);
  });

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
      submittedBy: po.submittedBy,
      transferProofName: po.transferProofName,
    }));

  // Filter transaksi:
  // - Budget Manager / Admin / Super Admin: tampil semua transaksi semua user
  // - Role lainnya: hanya tampil transaksi milik user itu sendiri
  const currentUserName = (currentUser?.nama || '').trim().toLowerCase();
  let visibleTransactions = isAdminRole
    ? transactions
    : transactions.filter((tx) =>
        !currentUserName || (tx.submittedBy || '').trim().toLowerCase() === currentUserName
      );

  if (searchTx) {
    visibleTransactions = visibleTransactions.filter(tx =>
      tx.name.toLowerCase().includes(searchTx.toLowerCase()) ||
      tx.detail.toLowerCase().includes(searchTx.toLowerCase())
    );
  }
  if (filterDeptTx) {
    visibleTransactions = visibleTransactions.filter(tx => tx.category === filterDeptTx);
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

                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>{formatRupiah(budget.total)}</span>
                        <button
                          onClick={() => {
                            setEditDept(name);
                            setEditTotal(budget.total);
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

      {/* Daftar Budget Semua Departemen */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '24px', marginBottom: '32px', animation: 'slideUp 0.4s ease-out 0.15s backwards', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '2px' }}>Budget Departemen</h3>
            <p style={{ fontSize: '12px', color: '#64748b' }}>Klik departemen untuk melihat rincian alokasi dan realisasinya</p>
          </div>
          <span style={{ fontSize: '12px', padding: '4px 10px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '6px', color: '#475569', fontWeight: '600' }}>
            {Object.keys(departmentsData).length} Departemen
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          {Object.entries(departmentsData).map(([name]) => {
            const deptBudget = computeDeptBudget(name);
            const isSelected = activeDepartment === name;
            return (
              <div
                key={name}
                onClick={() => setSelectedDepartment(name)}
                style={{
                  background: isSelected ? '#f0f5ff' : '#ffffff',
                  border: isSelected ? '2px solid #2563eb' : '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '16px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: isSelected ? '0 4px 6px -1px rgba(37, 99, 235, 0.1)' : '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = '#ffffff';
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: isSelected ? '#2563eb' : '#0f172a' }}>{name}</div>
                  {isSelected && (
                    <span style={{ fontSize: '10px', fontWeight: '700', background: '#dbeafe', color: '#1d4ed8', padding: '2px 6px', borderRadius: '4px' }}>
                      Aktif
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '16px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>
                  {formatRupiah(deptBudget.total)}
                </div>
                <div style={{ display: 'flex', gap: '8px', fontSize: '11px', flexWrap: 'wrap' }}>
                  <span style={{ color: '#16a34a', fontWeight: '600' }}>On: {getPercentage(deptBudget.onBudget, deptBudget.total)}%</span>
                  <span style={{ color: '#dc2626', fontWeight: '600' }}>Off: {getPercentage(deptBudget.offBudget, deptBudget.total)}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transaction History */}
      <div style={{ animation: 'slideUp 0.4s ease-out 0.2s backwards' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '600', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            <div style={{ width: '3px', height: '16px', background: '#2563eb', borderRadius: '2px' }} />
            Riwayat Transaksi {!isAdminRole && <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '400' }}>— Pengajuan Saya</span>}
          </h2>

          {isAdminRole && (
            <button
              onClick={() => setIsExportModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 16px',
                borderRadius: '8px',
                background: '#16a34a',
                color: '#ffffff',
                border: 'none',
                fontSize: '13px',
                fontWeight: '600',
                cursor: 'pointer',
                boxShadow: '0 2px 4px rgba(22, 163, 74, 0.2)',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = '#15803d')}
              onMouseLeave={(e) => (e.currentTarget.style.background = '#16a34a')}
            >
              <FileSpreadsheet size={16} />
              <span>Ekspor Excel (6 Bulan)</span>
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Cari transaksi..."
            value={searchTx}
            onChange={(e) => setSearchTx(e.target.value)}
            style={{ flex: '1', minWidth: '200px', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
          />
          <select
            value={filterDeptTx}
            onChange={(e) => setFilterDeptTx(e.target.value)}
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '13px',
              outline: 'none',
              background: '#ffffff',
              color: '#0f172a',
              cursor: 'pointer',
              minWidth: '160px',
            }}
          >
            <option value="">Semua Departemen</option>
            {Object.keys(departmentsData).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={filterDateTx}
            onChange={(e) => setFilterDateTx(e.target.value)}
            style={{ width: '150px', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
          />
        </div>

        {visibleTransactions.length === 0 ? (
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '40px', textAlign: 'center', color: '#94a3b8', fontSize: '14px' }}>
            {isAdminRole
              ? 'Belum ada transaksi yang tercatat.'
              : 'Belum ada transaksi pengajuan Anda yang disetujui.'}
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '16px', fontWeight: '700', color: tx.type === 'on' ? '#16a34a' : '#dc2626', marginBottom: '2px' }}>{formatRupiah(tx.amount)}</div>
                    <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                      {tx.type === 'on' ? <TrendingDown size={12} color="#16a34a" /> : <TrendingUp size={12} color="#dc2626" />}
                      <span>{tx.category}</span>
                    </div>
                  </div>

                  {/* Bukti Transfer Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {tx.transferProofName ? (
                      <button
                        type="button"
                        onClick={() => handleOpenProof(tx.id)}
                        title={`Buka file: ${tx.transferProofName}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          background: '#eff6ff',
                          border: '1px solid #bfdbfe',
                          color: '#1d4ed8',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <FileText size={14} />
                        <span>Lihat Bukti</span>
                      </button>
                    ) : (
                      !isAdminRole && (
                        <span style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic', whiteSpace: 'nowrap' }}>
                          Belum ada bukti
                        </span>
                      )
                    )}

                    {isAdminRole && (
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          background: tx.transferProofName ? '#f8fafc' : '#2563eb',
                          border: tx.transferProofName ? '1px solid #cbd5e1' : 'none',
                          color: tx.transferProofName ? '#334155' : '#ffffff',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: uploadingPoId === tx.id ? 'not-allowed' : 'pointer',
                          opacity: uploadingPoId === tx.id ? 0.6 : 1,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <Upload size={14} />
                        <span>
                          {uploadingPoId === tx.id
                            ? 'Mengupload...'
                            : tx.transferProofName
                              ? 'Ganti Bukti'
                              : 'Upload Bukti Transfer'}
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          disabled={uploadingPoId === tx.id}
                          onChange={(e) => handleUploadProof(tx.id, e)}
                          style={{ display: 'none' }}
                        />
                      </label>
                    )}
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
              updateDepartmentBudget(editDept, editTotal);
              setIsEditModalOpen(false);
              alert('Budget berhasil diperbarui!');
            }} style={{ padding: '24px' }}>
              <div style={{ marginBottom: '8px' }}>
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
              <div style={{ marginBottom: '24px' }}>
                <p style={{ fontSize: '12px', color: '#94a3b8', margin: '8px 0 0' }}>
                  * Nilai On Budget dan Off Budget dihitung otomatis dari PO yang telah disetujui.
                </p>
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

      {/* Export Excel 6 Bulan Modal */}
      {isExportModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, animation: 'fadeIn 0.2s ease-out' }}>
          <div style={{ background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '480px', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', animation: 'slideUp 0.3s ease-out' }}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}>
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: 0 }}>Ekspor Riwayat Transaksi</h3>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>Format Microsoft Excel (.xlsx)</p>
                </div>
              </div>
              <button
                onClick={() => setIsExportModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px', transition: 'all 0.2s' }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = '#f1f5f9'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '24px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '8px' }}>
                Pilih Periode Transaksi (Per 6 Bulan)
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
                {periodOptions.map((opt, idx) => {
                  const isSelected = selectedPeriodIndex === idx;
                  const approvedPOs = (submittedPOs || []).filter(po => po.status === 'approved');
                  const countInPeriod = approvedPOs.filter((po) => {
                    if (!po.submittedAt) return false;
                    const d = new Date(po.submittedAt);
                    return d >= opt.startDate && d <= opt.endDate;
                  }).length;

                  return (
                    <div
                      key={idx}
                      onClick={() => setSelectedPeriodIndex(idx)}
                      style={{
                        padding: '12px 16px',
                        borderRadius: '10px',
                        border: `1.5px solid ${isSelected ? '#16a34a' : '#e2e8f0'}`,
                        background: isSelected ? '#f0fdf4' : '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '50%',
                          border: `2px solid ${isSelected ? '#16a34a' : '#cbd5e1'}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                          {isSelected && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#16a34a' }} />}
                        </div>
                        <span style={{ fontSize: '13px', fontWeight: isSelected ? '600' : '500', color: isSelected ? '#166534' : '#334155' }}>
                          {opt.label}
                        </span>
                      </div>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: '600',
                        padding: '2px 8px',
                        borderRadius: '12px',
                        background: isSelected ? '#dcfce7' : '#f1f5f9',
                        color: isSelected ? '#15803d' : '#64748b'
                      }}>
                        {countInPeriod} Transaksi
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', marginBottom: '24px' }}>
                <p style={{ fontSize: '12px', color: '#64748b', margin: 0, lineHeight: '1.5' }}>
                  📊 <strong>Isi File:</strong> File Excel akan berisi 2 sheet: <em>Ringkasan Transaksi</em> dan <em>Rincian Item & Rekening</em> untuk seluruh departemen pada periode yang dipilih.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(false)}
                  style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#ffffff', color: '#475569', fontSize: '14px', fontWeight: '500', cursor: 'pointer' }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#16a34a',
                    color: '#ffffff',
                    fontSize: '14px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#15803d')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '#16a34a')}
                >
                  <Download size={16} />
                  <span>Unduh File Excel</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview Bukti Transfer Modal */}
      {proofPreviewModal && (
        <div
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, padding: '16px', animation: 'fadeIn 0.2s ease-out',
          }}
        >
          <div
            style={{
              background: '#ffffff', borderRadius: '16px', width: '100%', maxWidth: '680px',
              maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)', animation: 'slideUp 0.25s ease-out',
            }}
          >
            <div style={{ padding: '18px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <FileText size={18} color="#2563eb" style={{ flexShrink: 0 }} />
                <h3 style={{ fontSize: '15px', fontWeight: '600', color: '#0f172a', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Bukti Transfer — {proofPreviewModal.fileName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProofPreviewModal(null)}
                style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px', overflowY: 'auto', flex: 1, background: '#f8fafc', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              {proofPreviewModal.fileData.startsWith('data:image/') ? (
                <img
                  src={proofPreviewModal.fileData}
                  alt={proofPreviewModal.fileName}
                  style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: '8px', border: '1px solid #e2e8f0', objectFit: 'contain' }}
                />
              ) : proofPreviewModal.fileData.startsWith('data:application/pdf') ? (
                <iframe
                  src={proofPreviewModal.fileData}
                  title={proofPreviewModal.fileName}
                  style={{ width: '100%', height: '60vh', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#ffffff' }}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                  <FileText size={40} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                  <p style={{ fontSize: '14px' }}>Pratinjau tidak tersedia untuk format file ini. Silakan unduh file di bawah.</p>
                </div>
              )}
            </div>

            <div style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: '#ffffff' }}>
              <a
                href={proofPreviewModal.fileData}
                download={proofPreviewModal.fileName}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                  padding: '9px 16px', borderRadius: '8px', background: '#2563eb',
                  color: '#ffffff', fontSize: '13px', fontWeight: '600', textDecoration: 'none',
                }}
              >
                <Download size={15} />
                <span>Unduh File</span>
              </a>
              <button
                type="button"
                onClick={() => setProofPreviewModal(null)}
                style={{
                  padding: '9px 16px', borderRadius: '8px', border: '1px solid #cbd5e1',
                  background: '#ffffff', color: '#475569', fontSize: '13px', fontWeight: '600', cursor: 'pointer',
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
