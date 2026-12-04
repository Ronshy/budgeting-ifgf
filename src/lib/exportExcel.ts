import * as XLSX from 'xlsx';
import type { PurchaseOrder } from './types';

export interface ExportPeriodOption {
  label: string;
  startDate: Date;
  endDate: Date;
}

export function getSixMonthPeriods(): ExportPeriodOption[] {
  const now = new Date();
  const currentYear = now.getFullYear();

  // 6 Bulan Terakhir
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const endOfThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  return [
    {
      label: `6 Bulan Terakhir (${sixMonthsAgo.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })} - ${now.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })})`,
      startDate: sixMonthsAgo,
      endDate: endOfThisMonth,
    },
    {
      label: `Semester 1 ${currentYear} (Jan - Jun ${currentYear})`,
      startDate: new Date(currentYear, 0, 1),
      endDate: new Date(currentYear, 5, 30, 23, 59, 59),
    },
    {
      label: `Semester 2 ${currentYear} (Jul - Des ${currentYear})`,
      startDate: new Date(currentYear, 6, 1),
      endDate: new Date(currentYear, 11, 31, 23, 59, 59),
    },
    {
      label: `Semester 2 ${currentYear - 1} (Jul - Des ${currentYear - 1})`,
      startDate: new Date(currentYear - 1, 6, 1),
      endDate: new Date(currentYear - 1, 11, 31, 23, 59, 59),
    },
    {
      label: `Semester 1 ${currentYear - 1} (Jan - Jun ${currentYear - 1})`,
      startDate: new Date(currentYear - 1, 0, 1),
      endDate: new Date(currentYear - 1, 5, 30, 23, 59, 59),
    },
  ];
}

export function exportTransactionsToExcel(
  allApprovedPOs: PurchaseOrder[],
  period: ExportPeriodOption
) {
  // Filter POs within the selected period
  const filtered = allApprovedPOs.filter((po) => {
    if (!po.submittedAt) return false;
    const poDate = new Date(po.submittedAt);
    return poDate >= period.startDate && poDate <= period.endDate;
  });

  // Sheet 1: Ringkasan Transaksi
  const summaryRows = filtered.map((po, idx) => ({
    'No': idx + 1,
    'Nomor PO': po.nomorPO,
    'Tanggal Pengajuan': po.submittedAt ? po.submittedAt.split('T')[0] : '',
    'Departemen': po.departemen,
    'Nama Kegiatan': po.namaKegiatan,
    'Tipe Budget': po.isOffBudget ? 'Off Budget' : 'On Budget',
    'Kategori Budget': po.budgetCategory || '-',
    'Total Nilai (Rp)': po.totalNilai,
    'Diajukan Oleh': po.submittedBy,
    'Status': 'Approved / Selesai',
    'Keterangan': po.keterangan || '-',
    'Jumlah Item': (po.items || []).length,
  }));

  // Sheet 2: Rincian Item Barang
  const itemRows: Record<string, any>[] = [];
  let itemCounter = 1;
  filtered.forEach((po) => {
    (po.items || []).forEach((item) => {
      itemRows.push({
        'No': itemCounter++,
        'Nomor PO': po.nomorPO,
        'Departemen': po.departemen,
        'Nama Kegiatan': po.namaKegiatan,
        'Nama Barang / Jasa': item.namaBarang,
        'Qty': item.jumlah,
        'Harga Satuan (Rp)': item.hargaSatuan,
        'Total Harga (Rp)': item.totalHarga || (item.jumlah * item.hargaSatuan),
        'Rekening Supplier': item.rekeningSupplier || '-',
        'Nama Pemilik Rekening & Bank': item.bankPemilik || '-',
      });
    });
  });

  // Create Workbook
  const wb = XLSX.utils.book_new();

  // Convert Sheet 1
  const wsSummary = summaryRows.length > 0 
    ? XLSX.utils.json_to_sheet(summaryRows)
    : XLSX.utils.aoa_to_sheet([['Belum ada transaksi approved pada periode ini.']]);

  // Set column widths for Sheet 1
  wsSummary['!cols'] = [
    { wch: 5 },  // No
    { wch: 16 }, // Nomor PO
    { wch: 18 }, // Tanggal
    { wch: 16 }, // Departemen
    { wch: 30 }, // Nama Kegiatan
    { wch: 14 }, // Tipe Budget
    { wch: 20 }, // Kategori Budget
    { wch: 18 }, // Total Nilai
    { wch: 18 }, // Diajukan Oleh
    { wch: 18 }, // Status
    { wch: 35 }, // Keterangan
    { wch: 12 }, // Jumlah Item
  ];

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Transaksi');

  // Convert Sheet 2
  if (itemRows.length > 0) {
    const wsItems = XLSX.utils.json_to_sheet(itemRows);
    wsItems['!cols'] = [
      { wch: 5 },  // No
      { wch: 16 }, // Nomor PO
      { wch: 16 }, // Departemen
      { wch: 25 }, // Nama Kegiatan
      { wch: 30 }, // Nama Barang
      { wch: 8 },  // Qty
      { wch: 16 }, // Harga Satuan
      { wch: 18 }, // Total Harga
      { wch: 22 }, // Rekening Supplier
      { wch: 30 }, // Bank & Pemilik
    ];
    XLSX.utils.book_append_sheet(wb, wsItems, 'Rincian Item');
  }

  // Generate clean filename
  const cleanLabel = period.label.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  const fileName = `Riwayat_Transaksi_${cleanLabel}.xlsx`;

  // Download
  XLSX.writeFile(wb, fileName);
  return filtered.length;
}
