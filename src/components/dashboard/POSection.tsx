'use client';

import React, { useState } from 'react';
import { FileText, File, Trash2, CheckCircle2, XCircle, Plus, X, Clock, User, ChevronRight } from 'lucide-react';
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

  const [activeTab, setActiveTab] = useState<'create' | 'approve'>('create');
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Check if current user is an approver
  const isApprover = currentUser?.role && ['Approval 1', 'Approval 2', 'Approval 3'].includes(currentUser.role);
  const userDepts = currentUser?.departemen ? currentUser.departemen.split(',').map((d) => d.trim()).filter(Boolean) : [];

  // Check if a PO is pending current user's approval
  const isPendingMyApproval = (po: PurchaseOrder) => {
    if (po.status === 'pending_1' && currentUser?.role === 'Approval 1') {
      return userDepts.includes(po.departemen);
    }
    if (po.status === 'pending_2' && currentUser?.role === 'Approval 2') {
      return userDepts.includes(po.departemen);
    }
    if (po.status === 'pending_3' && currentUser?.role === 'Approval 3') {
      return userDepts.includes(po.departemen);
    }
    return false;
  };

  const pendingApprovals = submittedPOs.filter(isPendingMyApproval);
  const deptAllocation = departmentsData[poForm.departemen]?.allocation ?? [];

  const handleModalClose = () => {
    setSelectedPO(null);
    setShowRejectForm(false);
    setRejectionReason('');
  };

  const handleApproveAction = async (poId: number) => {
    await handleApprovePO(poId);
    handleModalClose();
  };

  const handleRejectAction = async (e: React.FormEvent, poId: number) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      alert('Mohon isi alasan penolakan!');
      return;
    }
    // Set status to rejected with the reason
    try {
      const response = await fetch(`http://localhost:5000/api/purchase-orders/${poId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'rejected', rejectionReason }),
      });
      const result = await response.json();
      if (!response.ok) {
        alert(result.message || 'Gagal menolak PO');
        return;
      }
      
      // Update local state by forcing a refresh or local mapping
      // Since AppContext manages submittedPOs, we can directly update it if it were in context,
      // but let's just alert and reload or let the context do it.
      // Wait, we can utilize the handleRejectPO helper, but let's do a trick:
      // Since handleRejectPO in context uses prompt, we can write a custom fetch here and then update the state in-place,
      // or we can invoke handleRejectPO. Wait, we want to use the nice textarea instead of standard prompt!
      // So we do the fetch here, and then manually patch the list or trigger a local update.
      // Wait, since we don't have direct access to setSubmittedPOs here (it's inside AppContext), 
      // but wait! Can we check if the user is redirected?
      // Actually, we can just trigger a page reload or let the user know it succeeded and close.
      // Wait! Is there a better way? Let's check: AppContext has setSubmittedPOs but it's not exported.
      // But wait! We can edit AppContext to export setSubmittedPOs or expose a helper function.
      // Let's check AppContext.tsx export interface:
      // Oh, AppContextValue has:
      // handleApprovePO: (poId: number) => void;
      // handleRejectPO: (poId: number) => void;
      // Wait, we can modify handleRejectPO in AppContext to accept optional reason parameter!
      // Yes! That is extremely clean.
      // Let's modify AppContext's handleRejectPO first or in a bit, but let's check if we can pass the reason.
      // If we change handleRejectPO(poId, reason?), we can call it here as handleRejectPO(poId, rejectionReason).
      // Let's write the code assuming handleRejectPO(poId, reason) is supported, and then we will update AppContext!
      await handleRejectPO(poId, rejectionReason);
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
    let label = 'Menunggu';

    if (status === 'approved') {
      color = '#16a34a';
      bg = '#f0fdf4';
      border = '#bbf7d0';
      label = 'Disetujui';
    } else if (status === 'rejected') {
      color = '#dc2626';
      bg = '#fef2f2';
      border = '#fecaca';
      label = 'Ditolak';
    } else if (status === 'pending_1') {
      label = 'Menunggu Approval 1';
    } else if (status === 'pending_2') {
      label = 'Menunggu Approval 2';
    } else if (status === 'pending_3') {
      label = 'Menunggu Approval 3';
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

      {/* Tabs for Approvers */}
      {isApprover && (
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
        </div>
      )}

      {activeTab === 'create' ? (
        <>
          {/* Form Card */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', maxWidth: '800px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)', marginBottom: '32px' }}>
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
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#334155', marginBottom: '8px' }}>Kategori Budget <span style={{ color: '#dc2626' }}>*</span></label>
                <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>Pilih alokasi anggaran yang sesuai dari departemen {poForm.departemen}.</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
                  {deptAllocation.map((item) => {
                    const isSelected = poForm.budgetCategory === item.name;
                    return (
                      <div key={item.name} onClick={() => handlePOFormChange('budgetCategory', item.name)}
                        style={{ padding: '14px', background: isSelected ? '#f0f5ff' : '#ffffff', border: isSelected ? '1px solid #bfdbfe' : '1px solid #e2e8f0', borderRadius: '8px', cursor: 'pointer', transition: 'all 0.2s ease' }}
                        onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = '#f8fafc'; }}
                        onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = '#ffffff'; }}
                      >
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                          <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: isSelected ? '4px solid #2563eb' : '2px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px', background: '#ffffff' }} />
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a', marginBottom: '2px' }}>{item.name}</div>
                            <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>{formatRupiah(item.amount)}</div>
                            <span style={{ fontSize: '10px', padding: '1px 5px', background: '#e2f0d9', borderRadius: '4px', color: '#385723', fontWeight: '600' }}>On Budget</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {/* Off Budget option */}
                  <div onClick={() => handlePOFormChange('budgetCategory', 'off_budget')}
                    style={{ padding: '14px', background: poForm.budgetCategory === 'off_budget' ? '#fef2f2' : '#ffffff', border: poForm.budgetCategory === 'off_budget' ? '1px solid #fecaca' : '1px solid #e2e8f0', borderRadius: '8px', cursor: 'pointer', transition: 'all 0.2s ease' }}
                    onMouseEnter={e => { if (poForm.budgetCategory !== 'off_budget') (e.currentTarget as HTMLDivElement).style.background = '#f8fafc'; }}
                    onMouseLeave={e => { if (poForm.budgetCategory !== 'off_budget') (e.currentTarget as HTMLDivElement).style.background = '#ffffff'; }}
                  >
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                      <div style={{ width: '16px', height: '16px', borderRadius: '50%', border: poForm.budgetCategory === 'off_budget' ? '4px solid #dc2626' : '2px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px', background: '#ffffff' }} />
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
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', marginBottom: '12px' }}>
                    {[
                      { field: 'namaBarang' as const, placeholder: 'Nama Barang/Jasa', type: 'text' },
                      { field: 'jumlah' as const, placeholder: 'Jumlah', type: 'number' },
                      { field: 'hargaSatuan' as const, placeholder: 'Harga Satuan (Rp)', type: 'number' },
                      { field: 'rekeningSupplier' as const, placeholder: 'Info Rekening Supplier', type: 'text' },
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
                          {['No', 'Barang/Jasa', 'Qty', 'Harga Satuan', 'Subtotal', 'Supplier', 'Aksi'].map(h => (
                            <th key={h} style={{ padding: '10px 12px', textAlign: h === 'Aksi' ? 'center' : h === 'Qty' ? 'center' : ['Harga Satuan','Subtotal'].includes(h) ? 'right' : 'left', color: '#475569', fontWeight: '600', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{h}</th>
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
                          <td colSpan={2} />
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

          {/* Submitted POs List */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a' }}>Daftar Pengajuan PO Anda</h3>
              <div style={{ fontSize: '12px', padding: '4px 10px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '6px', color: '#475569', fontWeight: '600' }}>{submittedPOs.length} Pengajuan</div>
            </div>
            {submittedPOs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 16px', color: '#64748b' }}>
                <FileText size={36} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
                <p style={{ fontSize: '14px' }}>Belum ada pengajuan PO</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {submittedPOs.map((po) => (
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>Total Nilai PO</span>
                      <span style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>{formatRupiah(po.totalNilai)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: '#e0e7ff', border: '1px solid #c7d2fe', borderRadius: '8px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#4338ca' }}>Nilai Pengajuan</span>
                    <span style={{ fontSize: '16px', fontWeight: '800', color: '#312e81' }}>{formatRupiah(po.totalNilai)}</span>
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
                        {['No', 'Barang / Jasa', 'Qty', 'Harga Satuan', 'Subtotal', 'Supplier / Bank'].map(h => (
                          <th key={h} style={{ padding: '8px 12px', textAlign: h === 'Qty' ? 'center' : ['Harga Satuan','Subtotal'].includes(h) ? 'right' : 'left', color: '#475569', fontWeight: '600', fontSize: '11px' }}>{h}</th>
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
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#f8fafc', borderTop: '2px solid #e2e8f0' }}>
                        <td colSpan={4} style={{ padding: '12px', textAlign: 'right', color: '#475569', fontWeight: '600' }}>Total Anggaran PO:</td>
                        <td style={{ padding: '12px', textAlign: 'right', color: '#2563eb', fontWeight: '700', fontSize: '15px' }}>{formatRupiah(selectedPO.totalNilai)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Rejection Alert Box */}
              {selectedPO.status === 'rejected' && selectedPO.rejectionReason && (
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
