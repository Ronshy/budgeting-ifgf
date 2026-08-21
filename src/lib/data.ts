import type { DepartmentsMap, Transaction, LPJFile, PurchaseOrder } from './types';

// ─── Department Budget Data ───────────────────────────────────────────────────

export const departments: DepartmentsMap = {
  'Departemen 1': {
    total: 500000000,
    onBudget: 320000000,
    offBudget: 180000000,
    allocation: [
      { name: 'Digital Advertising', amount: 150000000, color: '#8b5cf6' },
      { name: 'Event & Sponsorship', amount: 120000000, color: '#6366f1' },
      { name: 'Content Production', amount: 90000000, color: '#a78bfa' },
      { name: 'Brand Development', amount: 80000000, color: '#c4b5fd' },
      { name: 'Market Research', amount: 60000000, color: '#ddd6fe' },
    ],
  },
  'Departemen 2': {
    total: 750000000,
    onBudget: 680000000,
    offBudget: 70000000,
    allocation: [
      { name: 'Software License', amount: 250000000, color: '#3b82f6' },
      { name: 'Hardware & Equipment', amount: 200000000, color: '#60a5fa' },
      { name: 'Cloud Services', amount: 150000000, color: '#93c5fd' },
      { name: 'IT Maintenance', amount: 100000000, color: '#bfdbfe' },
      { name: 'Cybersecurity', amount: 50000000, color: '#dbeafe' },
    ],
  },
  'Departemen 3': {
    total: 300000000,
    onBudget: 245000000,
    offBudget: 55000000,
    allocation: [
      { name: 'Makan Siang Karyawan', amount: 90000000, color: '#10b981' },
      { name: 'Pelatihan & Training', amount: 70000000, color: '#34d399' },
      { name: 'Pembelian ATK', amount: 50000000, color: '#6ee7b7' },
      { name: 'Employee Benefits', amount: 45000000, color: '#a7f3d0' },
      { name: 'Recruitment', amount: 25000000, color: '#d1fae5' },
      { name: 'Team Building', amount: 20000000, color: '#d1fae5' },
    ],
  },
  'Departemen 4': {
    total: 400000000,
    onBudget: 380000000,
    offBudget: 20000000,
    allocation: [
      { name: 'Audit & Compliance', amount: 150000000, color: '#f59e0b' },
      { name: 'Accounting Software', amount: 100000000, color: '#fbbf24' },
      { name: 'Tax Consultation', amount: 80000000, color: '#fcd34d' },
      { name: 'Financial Reporting', amount: 50000000, color: '#fde68a' },
      { name: 'Banking Fees', amount: 20000000, color: '#fef3c7' },
    ],
  },
  'Departemen 5': {
    total: 850000000,
    onBudget: 720000000,
    offBudget: 130000000,
    allocation: [
      { name: 'Logistik & Pengiriman', amount: 300000000, color: '#ec4899' },
      { name: 'Inventori & Gudang', amount: 200000000, color: '#f472b6' },
      { name: 'Utilitas & Fasilitas', amount: 150000000, color: '#f9a8d4' },
      { name: 'Maintenance & Perbaikan', amount: 120000000, color: '#fbcfe8' },
      { name: 'Keamanan', amount: 80000000, color: '#fce7f3' },
    ],
  },
  Sekretariat: {
    total: 250000000,
    onBudget: 180000000,
    offBudget: 70000000,
    allocation: [
      { name: 'Administrasi & Surat', amount: 100000000, color: '#14b8a6' },
      { name: 'Operasional Sekretariat', amount: 80000000, color: '#2dd4bf' },
      { name: 'Pengadaan Dokumen', amount: 70000000, color: '#99f6e4' },
    ],
  },
  Ipraise: {
    total: 350000000,
    onBudget: 280000000,
    offBudget: 70000000,
    allocation: [
      { name: 'Peralatan Musik & Sound', amount: 150000000, color: '#805ad5' },
      { name: 'Tim Worship & Fellowship', amount: 100000000, color: '#b794f4' },
      { name: 'Lisensi & Hak Cipta Lagu', amount: 100000000, color: '#e9d8fd' },
    ],
  },
};

// ─── Transaction Data ─────────────────────────────────────────────────────────

export const transactions: Transaction[] = [];

// ─── Initial LPJ Files ────────────────────────────────────────────────────────

export const initialLPJFiles: LPJFile[] = [];

// ─── Initial Purchase Orders ──────────────────────────────────────────────────

export const initialPOs: PurchaseOrder[] = [];

// ─── Demo Credentials ─────────────────────────────────────────────────────────

export const demoCredentials = {
  email: 'admin@company.com',
  password: 'admin123',
};

// ─── Initial Users ────────────────────────────────────────────────────────────
import type { UserAccount } from './types';

export const initialUsers: UserAccount[] = [
  {
    id: 1,
    nama: 'Admin Budgeting',
    email: 'admin@company.com',
    password: 'admin123',
    role: 'Budget Manager',
    departemen: 'Departemen 1',
    phone: '+62 812-3456-7890',
    joinDate: '2024-01-15',
  },
  {
    id: 2,
    nama: 'Michael IT Specialist',
    email: 'michael@company.com',
    password: 'password123',
    role: 'Admin',
    departemen: 'Departemen 2',
    phone: '+62 899-8888-7777',
    joinDate: '2025-03-10',
  },
  {
    id: 3,
    nama: 'Clara Finance',
    email: 'clara@company.com',
    password: 'clara456',
    role: 'Approval',
    departemen: 'Departemen 4',
    phone: '+62 855-4433-2211',
    joinDate: '2024-11-20',
  },
];
