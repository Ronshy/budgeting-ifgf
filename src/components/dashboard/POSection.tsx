'use client';

import React, { useState } from 'react';
import { FileText, File, Trash2, CheckCircle2, XCircle, Plus, X, Clock, User, ChevronRight, ArrowRight } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatRupiah } from '@/lib/utils';
import { PurchaseOrder } from '@/lib/types';

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '10px 14px', fontSize: '14px',
  background: '#ffffff', border: '1px solid #cbd5e1',
  borderRadius: '8px', color: '#0f172a', outline: 'none',
  transition: 'all 0.2s ease', boxSizing: 'border-box',
};
const focusBorder = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
  e.target.style.border = '1px solid #2563eb';
  e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)';
};
const blurBorder = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
  e.target.style.border = '1px solid #cbd5e1';
  e.target.style.boxShadow = 'none';
};

export function POSection() {
  const {
    poForm, handlePOFormChange,
    newItem, handleNewItemChange,
    addItemToPO, deleteItemFromPO,
    calculateTotalPO, handlePOSubmit,
    handleRejectPO, handleApprovePO,
    submittedPOs,
    departmentsData,
    currentUser,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'create' | 'list' | 'approve'>('create');
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [searchPO, setSearchPO] = useState('');
  const [filterDatePO, setFilterDatePO] = useState('');
  const [filterDeptPO, setFilterDeptPO] = useState('');

  const currentUserName = (currentUser?.nama || '').trim().toLowerCase();
  const myPOs = submittedPOs.filter(
    (po) => !currentUserName || (po.submittedBy || '').trim().toLowerCase() === currentUserName
  );

  // Urutan penerima notifikasi email (harus sinkron dengan backend APPROVAL_CHAIN)
  const APPROVAL_CHAIN_EMAILS = [
    { status: 'pending_1', email: 'drew.handsome@gmail.com' },
    { status: 'pending_2', email: 'saptomoandre@gmail.com' },
    { status: 'pending_3', email: 'andre.saptomo@ifgfsemarang.org' },
    { status: 'pending_4', email: 'registration@ifgfsemarang.org' },
  ];

  const PENDING_STATUSES = ['pending', 'pending_1', 'pending_2', 'pending_3', 'pending_4'];

  // Check if current user is an approver (by role or by email in chain)
  const userEmail = currentUser?.email?.toLowerCase() ?? '';
  const isApprover = currentUser?.role &&
    (['Approval', 'Approval 1', 'Approval 2', 'Approval 3'].includes(currentUser.role) ||
      APPROVAL_CHAIN_EMAILS.some(c => c.email.toLowerCase() === userEmail));
  const userDepts = currentUser?.departemen ? currentUser.departemen.split(',').map((d) => d.trim()).filter(Boolean) : [];

  // Check if a PO is pending current user's approval
  // A user can approve if the PO's current status matches the step for their email
  const isPendingMyApproval = (po: PurchaseOrder) => {
    if (!PENDING_STATUSES.includes(po.status)) return false;

    // Match by email in APPROVAL_CHAIN
    const chainStep = APPROVAL_CHAIN_EMAILS.find(c => c.email.toLowerCase() === userEmail);
    if (chainStep) {
      return po.status === chainStep.status;
    }

    // Fallback: role-based matching (Approval role can approve any pending PO in their dept)
    if (['Approval', 'Approval 1', 'Approval 2', 'Approval 3'].includes(currentUser?.role || '')) {
      return userDepts.length === 0 || userDepts.includes(po.departemen);
    }
    return false;
  };

  const pendingApprovals = submittedPOs.filter(isPendingMyApproval);
  const deptAllocation = departmentsData[poForm.departemen]?.allocation ?? [];

  const APPROVAL_STEPS = [
    { step: 1, name: 'Drew Handsome', email: 'drew.handsome@gmail.com', key: 'pending_1' },
    { step: 2, name: 'Andre Saptomo', email: 'saptomoandre@gmail.com', key: 'pending_2' },
    { step: 3, name: 'Andre Saptomo (IFGF)', email: 'andre.saptomo@ifgfsemarang.org', key: 'pending_3' },
    { step: 4, name: 'Registration IFGF', email: 'registration@ifgfsemarang.org', key: 'pending_4' },
  ];

  const getStepStatus = (stepNum: number, poStatus: string) => {
    if (poStatus === 'approved') return 'approved';

    let isRejected = false;
    let rejectedStepNum = 0;

    if (poStatus === 'rejected') {
      isRejected = true;
      rejectedStepNum = 1; // Fallback untuk data lama
    } else if (poStatus.startsWith('rejected_')) {
      isRejected = true;
      rejectedStepNum = parseInt(poStatus.split('_')[1], 10);
    }

    if (isRejected) {
      if (stepNum < rejectedStepNum) return 'approved';
      if (stepNum === rejectedStepNum) return 'rejected';
      return 'waiting';
    }

    const currentStepNum =
      poStatus === 'pending_1' ? 1 :
        poStatus === 'pending_2' ? 2 :
          poStatus === 'pending_3' ? 3 :
            poStatus === 'pending_4' ? 4 : 5;

    if (stepNum < currentStepNum) return 'approved';
    if (stepNum === currentStepNum) return 'in_progress';
    return 'waiting';
  };

  const renderApprovalTimeline = (po: PurchaseOrder) => {
    return (
      <div style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '24px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={16} color="#2563eb" />
            Status Urutan Approval (Persetujuan Berjenjang)
          </h4>
          <span style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>
            {po.status === 'approved' ? '✓ 4 / 4 Disetujui Sepenuhnya' :
              po.status.startsWith('rejected') ? '✗ Ditolak' :
                po.status === 'pending_1' ? 'Menunggu Step 1 (Drew)' :
                  po.status === 'pending_2' ? 'Menunggu Step 2 (Andre)' :
                    po.status === 'pending_3' ? 'Menunggu Step 3 (Andre IFGF)' :
                      po.status === 'pending_4' ? 'Menunggu Step 4 (Registration)' : 'Menunggu Approval'}
          </span>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'stretch',
          gap: '8px',
          flexWrap: 'wrap',
        }}>
          {APPROVAL_STEPS.map((s, idx) => {
            const state = getStepStatus(s.step, po.status);

            let bg = '#f8fafc';
            let border = '#e2e8f0';
            let textColor = '#64748b';
            let badgeBg = '#f1f5f9';
            let badgeText = '#64748b';
            let statusText = 'Belum Giliran';

            if (state === 'approved') {
              bg = '#f0fdf4';
              border = '#bbf7d0';
              textColor = '#14532d';
              badgeBg = '#dcfce7';
              badgeText = '#166534';
              statusText = '✓ Disetujui';
            } else if (state === 'in_progress') {
              bg = '#fffbeb';
              border = '#fde68a';
              textColor = '#78350f';
              badgeBg = '#fef3c7';
              badgeText = '#b45309';
              statusText = '⏳ Menunggu';
            } else if (state === 'rejected') {
              bg = '#fef2f2';
              border = '#fecaca';
              textColor = '#7f1d1d';
              badgeBg = '#fee2e2';
              badgeText = '#991b1b';
              statusText = '✗ Ditolak';
            }

            // Find the corresponding log entry for this step
            const log = po.approvalLogs?.find(l => l.step === s.step);

            return (
              <React.Fragment key={s.step}>
                <div
                  style={{
                    flex: '1 1 130px',
                    minWidth: '130px',
                    background: bg,
                    border: `1px solid ${border}`,
                    borderRadius: '10px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '10px', fontWeight: '700', color: textColor, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Step {s.step}
                      </span>
                      <span style={{ fontSize: '10px', fontWeight: '700', padding: '2px 6px', borderRadius: '4px', background: badgeBg, color: badgeText }}>
                        {statusText}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: textColor, marginBottom: '2px' }}>
                      {s.name}
                    </div>
                    <div style={{ fontSize: '11px', color: textColor, opacity: 0.8, wordBreak: 'break-all' }}>
                      {s.email}
                    </div>
                  </div>
                  {/* Timestamp — only shown when step has been acted on */}
                  {log && (
                    <div style={{
                      marginTop: '10px',
                      paddingTop: '8px',
                      borderTop: `1px solid ${border}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}>
                      <Clock size={10} color={textColor} style={{ opacity: 0.7, flexShrink: 0 }} />
                      <span style={{ fontSize: '10px', color: textColor, opacity: 0.8, lineHeight: '1.3' }}>
                        {new Date(log.actionAt).toLocaleDateString('id-ID', {
                          day: '2-digit', month: 'short', year: 'numeric'
                        })}{' '}
                        {new Date(log.actionAt).toLocaleTimeString('id-ID', {
                          hour: '2-digit', minute: '2-digit'
                        })}
                      </span>
                    </div>
                  )}
                </div>
                {idx < APPROVAL_STEPS.length - 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <ArrowRight
                      size={18}
                      color={state === 'approved' ? '#16a34a' : '#94a3b8'}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  };

  const renderCompactTimeline = (poStatus: string) => {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '8px 12px',
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '8px',
        marginBottom: '12px',
        flexWrap: 'wrap',
        fontSize: '11px'
      }}>
        <span style={{ fontWeight: '600', color: '#475569', marginRight: '2px' }}>Progress Approval:</span>
        {APPROVAL_STEPS.map((s, idx) => {
          const state = getStepStatus(s.step, poStatus);
          let color = '#64748b';
          let bg = '#f1f5f9';
          let border = '#e2e8f0';
          let icon = '⚪';

          if (state === 'approved') {
            color = '#166534';
            bg = '#dcfce7';
            border = '#bbf7d0';
            icon = '✓';
          } else if (state === 'in_progress') {
            color = '#b45309';
            bg = '#fef3c7';
            border = '#fde68a';
            icon = '⏳';
          } else if (state === 'rejected') {
            color = '#991b1b';
            bg = '#fee2e2';
            border = '#fecaca';
            icon = '✗';
          }

          return (
            <React.Fragment key={s.step}>
              <span style={{
                padding: '2px 8px',
                borderRadius: '6px',
                background: bg,
                border: `1px solid ${border}`,
                color: color,
                fontWeight: '600',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                <span>{icon}</span>
                <span>{s.name.split(' ')[0]}</span>
              </span>
              {idx < APPROVAL_STEPS.length - 1 && (
                <span style={{ color: '#cbd5e1', fontWeight: 'bold' }}>➔</span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  const handleModalClose = () => {
    setSelectedPO(null);
    setShowRejectForm(false);
    setRejectionReason('');
  };

  const handleApproveAction = async (poId: number) => {
    await handleApprovePO(poId, currentUser?.nama);
    handleModalClose();
  };

  const handleRejectAction = async (e: React.FormEvent, poId: number) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      alert('Mohon isi alasan penolakan!');
      return;
    }
    try {
      await handleRejectPO(poId, rejectionReason, currentUser?.nama);
      handleModalClose();
    } catch (err) {
      console.error(err);
      alert('Gagal mengirim keputusan.');
    }
  };

  const getStatusBadge = (status: string) => {
    let color = '#d97706';
    let bg = '#fffbeb';
    let border = '#fef3c7';
    let label = 'Menunggu Approval';

    if (status === 'approved') {
      color = '#16a34a';
      bg = '#f0fdf4';
      border = '#bbf7d0';
      label = 'Disetujui';
    } else if (status === 'rejected' || status.startsWith('rejected')) {
      color = '#dc2626';
      bg = '#fef2f2';
      border = '#fecaca';
      label = 'Ditolak';
    } else if (status === 'pending_1') {
      label = 'Menunggu Approval (Step 1)';
    } else if (status === 'pending_2') {
      label = 'Menunggu Approval (Step 2)';
    } else if (status === 'pending_3') {
      label = 'Menunggu Approval (Step 3)';
    } else if (status === 'pending_4') {
      label = 'Menunggu Approval (Step 4)';
    }

    return (
      <span style={{ padding: '3px 8px', background: bg, border: `1px solid ${border}`, borderRadius: '4px', fontSize: '11px', fontWeight: '600', color }}>
        {label}
      </span>
    );
  };

  return (
    <div style={{ animation: 'slideUp 0.4s ease-out' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: '700', color: '#0f172a', marginBottom: '8px', letterSpacing: '-0.02em' }}>Purchase Order</h1>
        <p style={{ fontSize: '15px', color: '#64748b' }}>Kelola dan ajukan dokumen pembelian barang/jasa departemen</p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '16px', borderBottom: '1px solid #e2e8f0', marginBottom: '28px' }}>
        <button
          onClick={() => setActiveTab('create')}
          style={{
            padding: '12px 16px',
            fontSize: '14px',
            fontWeight: '600',
            color: activeTab === 'create' ? '#2563eb' : '#64748b',
            borderBottom: activeTab === 'create' ? '2px solid #2563eb' : '2px solid transparent',
            background: 'none',
            borderLeft: 'none',
            borderRight: 'none',
            borderTop: 'none',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          Buat Pengajuan PO
        </button>
        <button
          onClick={() => setActiveTab('list')}
          style={{
            padding: '12px 16px',
            fontSize: '14px',
            fontWeight: '600',
            color: activeTab === 'list' ? '#2563eb' : '#64748b',
            borderBottom: activeTab === 'list' ? '2px solid #2563eb' : '2px solid transparent',
            background: 'none',
            borderLeft: 'none',
            borderRight: 'none',
            borderTop: 'none',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'all 0.2s ease',
          }}
        >
          Daftar PO
          {myPOs.length > 0 && (
            <span style={{
              background: '#f1f5f9',
              color: '#475569',
              fontSize: '11px',
              fontWeight: '700',
              padding: '2px 6px',
              borderRadius: '10px',
              lineHeight: '1',
              border: '1px solid #e2e8f0',
            }}>
              {myPOs.length}
            </span>
          )}
        </button>
        {isApprover && (
          <button
            onClick={() => setActiveTab('approve')}
            style={{
              padding: '12px 16px',
              fontSize: '14px',
              fontWeight: '600',
              color: activeTab === 'approve' ? '#2563eb' : '#64748b',
              borderBottom: activeTab === 'approve' ? '2px solid #2563eb' : '2px solid transparent',
              background: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              borderTop: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s ease',
            }}
          >
            Persetujuan PO
            {pendingApprovals.length > 0 && (
              <span style={{
                background: '#ef4444',
                color: 'white',
                fontSize: '11px',
                fontWeight: '700',
                padding: '2px 6px',
                borderRadius: '10px',
                lineHeight: '1',
              }}>
                {pendingApprovals.length}
              </span>
            )}
          </button>
        )}
      </div>

      {activeTab === 'create' && (
        /* Form Card */
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', maxWidth: '800px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
          <form onSubmit={handlePOSubmit}>
            {/* Nama Kegiatan */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '8px' }}>Nama Kegiatan <span style={{ color: '#dc2626' }}>*</span></label>
              <input type="text" required value={poForm.nama} onChange={e => handlePOFormChange('nama', e.target.value)} placeholder="Contoh: Kampanye Digital Q2" style={inputStyle} onFocus={focusBorder} onBlur={blurBorder} />
            </div>

            {/* Departemen */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '8px' }}>Departemen <span style={{ color: '#dc2626' }}>*</span></label>
              <select required value={poForm.departemen} onChange={e => handlePOFormChange('departemen', e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }} onFocus={focusBorder} onBlur={blurBorder}>
                {Object.keys(departmentsData).map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            {/* Kategori Budget */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '8px' }}>Status Budget <span style={{ color: '#dc2626' }}>*</span></label>
              <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>Pilih status alokasi anggaran yang sesuai dari departemen {poForm.departemen}.</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>

                {/* === PILIHAN 1: BUDGET (ON-BUDGET) === */}
                <div
                  onClick={() => handlePOFormChange('budgetCategory', 'on_budget')}
                  style={{
                    padding: '14px',
                    background: poForm.budgetCategory === 'on_budget' ? '#f0f5ff' : '#ffffff',
                    border: poForm.budgetCategory === 'on_budget' ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={e => { if (poForm.budgetCategory !== 'on_budget') (e.currentTarget as HTMLDivElement).style.background = '#f8fafc'; }}
                  onMouseLeave={e => { if (poForm.budgetCategory !== 'on_budget') (e.currentTarget as HTMLDivElement).style.background = '#ffffff'; }}
                >
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <div style={{
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      border: poForm.budgetCategory === 'on_budget' ? '4px solid #2563eb' : '2px solid #cbd5e1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '2px',
                      background: '#ffffff'
                    }} />
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '2px' }}>Budget (On-Budget)</div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Masuk dalam alokasi anggaran departemen</div>
                      <span style={{ fontSize: '10px', padding: '1px 5px', background: '#e2f0d9', borderRadius: '4px', color: '#385723', fontWeight: '600' }}>On Budget</span>
                    </div>
                  </div>
                </div>

                {/* === PILIHAN 2: OFF-BUDGET === */}
                <div
                  onClick={() => handlePOFormChange('budgetCategory', 'off_budget')}
                  style={{
                    padding: '14px',
                    background: poForm.budgetCategory === 'off_budget' ? '#fef2f2' : '#ffffff',
                    border: poForm.budgetCategory === 'off_budget' ? '1px solid #fecaca' : '1px solid #e2e8f0',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={e => { if (poForm.budgetCategory !== 'off_budget') (e.currentTarget as HTMLDivElement).style.background = '#f8fafc'; }}
                  onMouseLeave={e => { if (poForm.budgetCategory !== 'off_budget') (e.currentTarget as HTMLDivElement).style.background = '#ffffff'; }}
                >
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <div style={{
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      border: poForm.budgetCategory === 'off_budget' ? '4px solid #dc2626' : '2px solid #cbd5e1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '2px',
                      background: '#ffffff'
                    }} />
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '2px' }}>Off Budget</div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Tidak masuk alokasi di atas</div>
                      <span style={{ fontSize: '10px', padding: '1px 5px', background: '#fee2e2', borderRadius: '4px', color: '#991b1b', fontWeight: '600' }}>Off Budget</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {/* Keterangan */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '8px' }}>Keterangan / Detail <span style={{ color: '#dc2626' }}>*</span></label>
              <textarea required value={poForm.keterangan} onChange={e => handlePOFormChange('keterangan', e.target.value)} placeholder="Jelaskan kebutuhan dan justifikasi pembelian..." rows={3}
                style={{ ...inputStyle, resize: 'vertical', lineHeight: '1.5' }}
                onFocus={focusBorder}
                onBlur={blurBorder}
              />
            </div>

            {/* Items */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '8px' }}>Daftar Barang/Jasa <span style={{ color: '#dc2626' }}>*</span></label>
              {/* Add Item Box */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', marginBottom: '12px' }}>
                <h4 style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '12px' }}>Tambah Item</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', marginBottom: '12px' }}>
                  {[
                    { field: 'namaBarang' as const, placeholder: 'Nama Barang/Jasa', type: 'text' },
                    { field: 'jumlah' as const, placeholder: 'Jumlah', type: 'number' },
                    { field: 'hargaSatuan' as const, placeholder: 'Harga Satuan (Rp)', type: 'number' },
                    { field: 'rekeningSupplier' as const, placeholder: 'No. Rekening Supplier', type: 'text' },
                    { field: 'bankPemilik' as const, placeholder: 'Nama Pemilik & Bank', type: 'text' },
                  ].map(({ field, placeholder, type }) => (
                    <input key={field} type={type} min={type === 'number' ? '0' : undefined} value={newItem[field]} onChange={e => handleNewItemChange(field, e.target.value)} placeholder={placeholder}
                      style={{ padding: '8px 12px', fontSize: '13px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#0f172a', outline: 'none', boxSizing: 'border-box' }}
                      onFocus={e => { e.target.style.border = '1px solid #2563eb'; }}
                      onBlur={e => { e.target.style.border = '1px solid #cbd5e1'; }}
                    />
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                  {newItem.jumlah && newItem.hargaSatuan && (
                    <div style={{ fontSize: '13px', color: '#2563eb', fontWeight: '600' }}>
                      Estimasi: {formatRupiah(parseInt(newItem.jumlah || '0') * parseInt(newItem.hargaSatuan || '0'))}
                    </div>
                  )}
                  <button type="button" onClick={addItemToPO}
                    style={{ background: '#2563eb', border: 'none', borderRadius: '6px', padding: '8px 14px', color: 'white', fontSize: '13px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto', transition: 'all 0.2s ease' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#1d4ed8'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#2563eb'; }}
                  >
                    <Plus size={14} /> Tambahkan
                  </button>
                </div>
              </div>

              {/* Items Table */}
              {poForm.items.length > 0 ? (
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        {['No', 'Barang/Jasa', 'Qty', 'Harga Satuan', 'Subtotal', 'No. Rekening', 'Pemilik & Bank', 'Aksi'].map(h => (
                          <th key={h} style={{ padding: '10px 12px', textAlign: h === 'Aksi' ? 'center' : h === 'Qty' ? 'center' : ['Harga Satuan', 'Subtotal'].includes(h) ? 'right' : 'left', color: '#475569', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {poForm.items.map((item, idx) => (
                        <tr key={item.id} style={{ borderBottom: idx < poForm.items.length - 1 ? '1px solid #f1f5f9' : 'none', background: '#ffffff' }}>
                          <td style={{ padding: '10px 12px', color: '#64748b' }}>{idx + 1}</td>
                          <td style={{ padding: '10px 12px', color: '#0f172a', fontWeight: '500' }}>{item.namaBarang}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', color: '#64748b' }}>{item.jumlah}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', color: '#64748b' }}>{formatRupiah(item.hargaSatuan)}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '600' }}>{formatRupiah(item.totalHarga)}</td>
                          <td style={{ padding: '10px 12px', color: '#64748b', fontSize: '11px' }}>{item.rekeningSupplier}</td>
                          <td style={{ padding: '10px 12px', color: '#64748b', fontSize: '11px' }}>{item.bankPemilik || '-'}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                            <button type="button" onClick={() => deleteItemFromPO(item.id)}
                              style={{ background: '#fff1f2', border: '1px solid #ffe4e6', borderRadius: '4px', padding: '4px', color: '#e11d48', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s ease' }}
                              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#ffe4e6'; }}
                              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = '#fff1f2'; }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#f8fafc', borderTop: '2px solid #e2e8f0' }}>
                        <td colSpan={4} style={{ padding: '12px', textAlign: 'right', color: '#334155', fontWeight: '600' }}>Total Keseluruhan:</td>
                        <td style={{ padding: '12px', textAlign: 'right', color: '#2563eb', fontWeight: '700', fontSize: '15px' }}>{formatRupiah(calculateTotalPO())}</td>
                        <td colSpan={3} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <div style={{ padding: '32px 16px', textAlign: 'center', background: '#ffffff', border: '1px dashed #cbd5e1', borderRadius: '8px', color: '#64748b' }}>
                  <File size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                  <p style={{ fontSize: '13px' }}>Belum ada item ditambahkan.</p>
                </div>
              )}
            </div>

            {/* Submit */}
            <div style={{ display: 'flex', gap: '12px' }}>
              <button type="submit" style={{ flex: 1, background: '#2563eb', border: 'none', borderRadius: '8px', padding: '12px 24px', color: 'white', fontSize: '14px', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s ease' }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#1d4ed8'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#2563eb'; }}
              >Ajukan Purchase Order</button>
              <button type="button" style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 24px', color: '#475569', fontSize: '14px', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s ease' }}
                onClick={() => { handlePOFormChange('nama', ''); handlePOFormChange('keterangan', ''); handlePOFormChange('budgetCategory', ''); }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#e2e8f0'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = '#f1f5f9'; }}
              >Batal</button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'list' && (
        /* Submitted POs List */
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a' }}>Daftar Pengajuan PO Anda</h3>
            <div style={{ fontSize: '12px', padding: '4px 10px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '6px', color: '#475569', fontWeight: '600' }}>
              {(() => {
                let visible = myPOs;
                if (searchPO) {
                  visible = visible.filter(po => po.namaKegiatan.toLowerCase().includes(searchPO.toLowerCase()) || po.nomorPO.toLowerCase().includes(searchPO.toLowerCase()));
                }
                if (filterDeptPO) {
                  visible = visible.filter(po => po.departemen === filterDeptPO);
                }
                if (filterDatePO) {
                  visible = visible.filter(po => po.submittedAt && po.submittedAt.startsWith(filterDatePO));
                }
                return visible.length;
              })()} Pengajuan
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="Cari PO (Nama/Nomor)..."
              value={searchPO}
              onChange={(e) => setSearchPO(e.target.value)}
              style={{ flex: '1', minWidth: '200px', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
            />
            <select
              value={filterDeptPO}
              onChange={(e) => setFilterDeptPO(e.target.value)}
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
              value={filterDatePO}
              onChange={(e) => setFilterDatePO(e.target.value)}
              style={{ width: '150px', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
            />
          </div>

          {(() => {
            let visible = myPOs;
            if (searchPO) {
              visible = visible.filter(po => po.namaKegiatan.toLowerCase().includes(searchPO.toLowerCase()) || po.nomorPO.toLowerCase().includes(searchPO.toLowerCase()));
            }
            if (filterDeptPO) {
              visible = visible.filter(po => po.departemen === filterDeptPO);
            }
            if (filterDatePO) {
              visible = visible.filter(po => po.submittedAt && po.submittedAt.startsWith(filterDatePO));
            }

            if (visible.length === 0) {
              return (
                <div style={{ textAlign: 'center', padding: '48px 16px', color: '#64748b' }}>
                  <FileText size={36} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
                  <p style={{ fontSize: '14px' }}>Belum ada pengajuan PO</p>
                </div>
              );
            }

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {visible.map((po) => (
                  <div key={po.id}
                    onClick={() => setSelectedPO(po)}
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '20px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.borderColor = '#2563eb';
                      e.currentTarget.style.transform = 'translateY(-1px)';
                      e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.05)';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.borderColor = '#e2e8f0';
                      e.currentTarget.style.transform = 'none';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', gap: '16px', flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: '200px' }}>
                        <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '2px', textTransform: 'uppercase', fontWeight: '600' }}>Nomor PO</div>
                        <div style={{ fontSize: '16px', fontWeight: '700', color: '#2563eb', marginBottom: '6px' }}>{po.nomorPO}</div>
                        <div style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a', marginBottom: '2px' }}>{po.namaKegiatan}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{po.keterangan}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        {getStatusBadge(po.status)}
                        <div style={{ padding: '3px 8px', background: po.isOffBudget ? '#fef2f2' : '#f0fdf4', border: `1px solid ${po.isOffBudget ? '#fecaca' : '#bbf7d0'}`, borderRadius: '4px', fontSize: '11px', fontWeight: '600', color: po.isOffBudget ? '#dc2626' : '#16a34a' }}>
                          {po.isOffBudget ? 'Off Budget' : 'On Budget'}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', marginBottom: '12px', padding: '12px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                      {[
                        { label: 'Departemen', value: po.departemen },
                        { label: 'Pemohon', value: po.submittedBy },
                        { label: 'Tanggal', value: new Date(po.submittedAt).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' }) },
                        { label: 'Rincian', value: `${po.items.length} Item` },
                      ].map(({ label, value }) => (
                        <div key={label}>
                          <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '2px', textTransform: 'uppercase', fontWeight: '600' }}>{label}</div>
                          <div style={{ fontSize: '13px', fontWeight: '500', color: '#334155' }}>{value}</div>
                        </div>
                      ))}
                    </div>
                    {renderCompactTimeline(po.status)}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '12px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>Total Nilai PO</span>
                      <span style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>{formatRupiah(po.totalNilai)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: '600', color: '#2563eb' }}>
                        See Details <ChevronRight size={15} />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {activeTab === 'approve' && (
        /* PERSATUJUAN TAB */
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '4px' }}>Daftar Persetujuan Pending</h3>
              <p style={{ fontSize: '13px', color: '#64748b' }}>Klik pada PO untuk melihat rincian formulir pengajuan dan menyetujui / menolak</p>
            </div>
            <div style={{ fontSize: '12px', padding: '4px 10px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '6px', color: '#475569', fontWeight: '600' }}>{pendingApprovals.length} Menunggu Keputusan</div>
          </div>

          {pendingApprovals.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '64px 16px', color: '#64748b' }}>
              <CheckCircle2 size={36} color="#16a34a" style={{ margin: '0 auto 12px' }} />
              <p style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a', marginBottom: '4px' }}>Semua PO Bersih!</p>
              <p style={{ fontSize: '13px', color: '#64748b' }}>Tidak ada pengajuan PO yang membutuhkan persetujuan Anda saat ini.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {pendingApprovals.map((po) => (
                <div
                  key={po.id}
                  onClick={() => setSelectedPO(po)}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '20px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.borderColor = '#2563eb';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.05)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = '#e2e8f0';
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', gap: '16px', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '2px', textTransform: 'uppercase', fontWeight: '600' }}>Nomor PO</div>
                      <div style={{ fontSize: '16px', fontWeight: '700', color: '#2563eb', marginBottom: '6px' }}>{po.nomorPO}</div>
                      <div style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a', marginBottom: '2px' }}>{po.namaKegiatan}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{po.keterangan}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <span style={{ padding: '3px 8px', background: '#ffeef0', border: '1px solid #fecaca', borderRadius: '4px', fontSize: '11px', fontWeight: '700', color: '#e11d48' }}>
                        Butuh Persetujuan
                      </span>
                      <div style={{ padding: '3px 8px', background: po.isOffBudget ? '#fef2f2' : '#f0fdf4', border: `1px solid ${po.isOffBudget ? '#fecaca' : '#bbf7d0'}`, borderRadius: '4px', fontSize: '11px', fontWeight: '600', color: po.isOffBudget ? '#dc2626' : '#16a34a' }}>
                        {po.isOffBudget ? 'Off Budget' : 'On Budget'}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', marginBottom: '12px', padding: '12px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    {[
                      { label: 'Departemen', value: po.departemen },
                      { label: 'Pemohon', value: po.submittedBy },
                      { label: 'Tanggal', value: new Date(po.submittedAt).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' }) },
                      { label: 'Rincian', value: `${po.items.length} Item` },
                    ].map(({ label, value }) => (
                      <div key={label}>
                        <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '2px', textTransform: 'uppercase', fontWeight: '600' }}>{label}</div>
                        <div style={{ fontSize: '13px', fontWeight: '500', color: '#334155' }}>{value}</div>
                      </div>
                    ))}
                  </div>
                  {renderCompactTimeline(po.status)}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#e0e7ff', border: '1px solid #c7d2fe', borderRadius: '8px', marginBottom: '12px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#4338ca' }}>Nilai Pengajuan</span>
                    <span style={{ fontSize: '16px', fontWeight: '800', color: '#312e81' }}>{formatRupiah(po.totalNilai)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: '600', color: '#2563eb' }}>
                      See Details <ChevronRight size={15} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* GORGEOUS PO DETAIL MODAL */}
      {selectedPO && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 2000, padding: '20px', animation: 'fadeIn 0.2s ease-out',
        }}>
          <div style={{
            background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px',
            width: '100%', maxWidth: '750px', maxHeight: '90vh', overflowY: 'auto',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
            animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
          }}>
            {/* Modal Header */}
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', textTransform: 'uppercase' }}>Purchase Order Details</span>
                <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                  {selectedPO.nomorPO}
                  {getStatusBadge(selectedPO.status)}
                </h3>
              </div>
              <button onClick={handleModalClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            {/* Modal Content */}
            <div style={{ padding: '24px' }}>
              {/* Approval Timeline Tracker Component */}
              {renderApprovalTimeline(selectedPO)}

              {/* Info Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px', background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '600', marginBottom: '4px' }}>
                    <User size={12} /> Diajukan Oleh
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: '#334155' }}>{selectedPO.submittedBy}</div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '600', marginBottom: '4px' }}>
                    <Clock size={12} /> Tanggal Pengajuan
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: '#334155' }}>
                    {new Date(selectedPO.submittedAt).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '600', marginBottom: '4px' }}>Departemen</div>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: '#334155' }}>{selectedPO.departemen}</div>
                </div>
              </div>

              {/* Title & Description */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a', marginBottom: '6px' }}>{selectedPO.namaKegiatan}</h4>
                <p style={{ fontSize: '13px', color: '#475569', lineHeight: '1.6', whiteSpace: 'pre-line', background: '#fafafa', padding: '12px', border: '1px dashed #e2e8f0', borderRadius: '8px' }}>{selectedPO.keterangan}</p>
              </div>

              {/* Items Table */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a', marginBottom: '10px' }}>Rincian Anggaran Barang/Jasa</h4>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        {['No', 'Barang / Jasa', 'Qty', 'Harga Satuan', 'Subtotal', 'No. Rekening', 'Pemilik & Bank'].map(h => (
                          <th key={h} style={{ padding: '8px 12px', textAlign: h === 'Qty' ? 'center' : ['Harga Satuan', 'Subtotal'].includes(h) ? 'right' : 'left', color: '#475569', fontWeight: '600', fontSize: '11px' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {selectedPO.items.map((item, idx) => (
                        <tr key={item.id} style={{ borderBottom: idx < selectedPO.items.length - 1 ? '1px solid #f1f5f9' : 'none', background: '#ffffff' }}>
                          <td style={{ padding: '8px 12px', color: '#94a3b8' }}>{idx + 1}</td>
                          <td style={{ padding: '8px 12px', color: '#0f172a', fontWeight: '500' }}>{item.namaBarang}</td>
                          <td style={{ padding: '8px 12px', textAlign: 'center', color: '#475569' }}>{item.jumlah}</td>
                          <td style={{ padding: '8px 12px', textAlign: 'right', color: '#475569' }}>{formatRupiah(item.hargaSatuan)}</td>
                          <td style={{ padding: '8px 12px', textAlign: 'right', color: '#0f172a', fontWeight: '600' }}>{formatRupiah(item.totalHarga)}</td>
                          <td style={{ padding: '8px 12px', color: '#64748b', fontSize: '11px' }}>{item.rekeningSupplier}</td>
                          <td style={{ padding: '8px 12px', color: '#64748b', fontSize: '11px' }}>{item.bankPemilik || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#f8fafc', borderTop: '2px solid #e2e8f0' }}>
                        <td colSpan={4} style={{ padding: '12px', textAlign: 'right', color: '#475569', fontWeight: '600' }}>Total Anggaran PO:</td>
                        <td style={{ padding: '12px', textAlign: 'right', color: '#2563eb', fontWeight: '700', fontSize: '15px' }}>{formatRupiah(selectedPO.totalNilai)}</td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Rejection Alert Box */}
              {(selectedPO.status === 'rejected' || selectedPO.status.startsWith('rejected')) && selectedPO.rejectionReason && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '16px', borderRadius: '8px', color: '#991b1b', marginBottom: '24px' }}>
                  <div style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>Alasan Penolakan:</div>
                  <div style={{ fontSize: '13px' }}>"{selectedPO.rejectionReason}"</div>
                </div>
              )}

              {/* Rejection Input Form inside Modal */}
              {showRejectForm && (
                <form onSubmit={(e) => handleRejectAction(e, selectedPO.id)} style={{ borderTop: '1px solid #f1f5f9', paddingTop: '20px', marginBottom: '20px' }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#e11d48', marginBottom: '8px' }}>Alasan Penolakan / Feedback:</label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Tuliskan feedback atau alasan kenapa Anda menolak pengajuan anggaran ini..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    style={{ ...inputStyle, border: '1px solid #fca5a5' }}
                  />
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '12px' }}>
                    <button type="button" onClick={() => setShowRejectForm(false)} style={{ padding: '8px 14px', fontSize: '13px', fontWeight: '600', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#475569', cursor: 'pointer' }}>Batal</button>
                    <button type="submit" style={{ padding: '8px 14px', fontSize: '13px', fontWeight: '600', background: '#dc2626', border: 'none', borderRadius: '6px', color: '#ffffff', cursor: 'pointer' }}>Konfirmasi Tolak (Reject)</button>
                  </div>
                </form>
              )}

              {/* Approval Decisions */}
              {isPendingMyApproval(selectedPO) && !showRejectForm && (
                <div style={{
                  display: 'flex',
                  gap: '12px',
                  borderTop: '1px solid #f1f5f9',
                  paddingTop: '24px',
                  marginTop: '12px',
                }}>
                  <button
                    onClick={() => handleApproveAction(selectedPO.id)}
                    style={{
                      flex: 1,
                      background: '#16a34a',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '12px 20px',
                      color: 'white',
                      fontSize: '14px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 4px 12px rgba(22, 163, 74, 0.15)',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#15803d'; }}
                    onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#16a34a'; }}
                  >
                    <CheckCircle2 size={16} /> Setujui (Accept)
                  </button>
                  <button
                    onClick={() => setShowRejectForm(true)}
                    style={{
                      flex: 1,
                      background: '#dc2626',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '12px 20px',
                      color: 'white',
                      fontSize: '14px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 4px 12px rgba(220, 38, 38, 0.15)',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#b91c1c'; }}
                    onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#dc2626'; }}
                  >
                    <XCircle size={16} /> Tolak (Reject)
                  </button>
                </div>
              )}
            </div>

            {/* Modal Footer (only visible when not deciding) */}
            {(!isPendingMyApproval(selectedPO) || showRejectForm) && (
              <div style={{ padding: '16px 24px', background: '#f8fafc', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', borderBottomLeftRadius: '16px', borderBottomRightRadius: '16px' }}>
                <button onClick={handleModalClose} style={{ padding: '8px 16px', fontSize: '13px', fontWeight: '600', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#ffffff', cursor: 'pointer' }}>Tutup</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
