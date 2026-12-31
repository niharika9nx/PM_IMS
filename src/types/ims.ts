export type Role = 'admin' | 'branch';

export type Region = 'West' | 'Central' | 'East' | 'South';

export type StockHealth = 'Optimal' | 'Low Stock' | 'Critical';

export type PaymentMethod = 'Card' | 'Corporate' | 'Cash';

export type ChartPeriod = '6M' | '30D' | '7D';

export type AdminPage =
  | 'dashboard'
  | 'branches'
  | 'staff'
  | 'sales'
  | 'inventory'
  | 'documents'
  | 'entries'
  | 'reports'
  | 'settings';

export type BranchPage = 'dashboard' | 'sales' | 'inventory' | 'documents' | 'entries' | 'reports' | 'workers' | 'profile';

export interface Branch {
  code: string;
  name: string;
  shortCity: string;
  region: Region;
  manager: string;
  managerInitials: string;
  monthlySales: number;
  monthlyTarget: number;
  todaySales: number;
  todayTxCount: number;
  staffCount: number;
  stockUnits: number;
  activeSkus: number;
  lowStockCount: number;
  health: StockHealth;
  address: string;
  phone: string;
  shiftOpenSince: string;
}

export interface StaffMember {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: 'Branch Manager' | 'Shift Lead' | 'Senior Cashier' | 'Inventory Clerk' | 'Cashier';
  branchCode: string;
  branchName: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  shift: string;
  phone: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: 'POS Hardware' | 'Consumables' | 'Networking' | 'Peripherals' | 'Security';
  branchCode: string;
  qty: number;
  minQty: number;
  unitPrice: number;
  lastRestocked: string;
}

export interface Transaction {
  id: string;
  branchCode: string;
  date: string;
  time: string;
  cashier: string;
  items: number;
  payment: PaymentMethod;
  amount: number;
  status: 'Completed' | 'Refunded';
  notes?: string;
}

export interface StockTransfer {
  id: string;
  sku: string;
  itemName: string;
  fromBranchCode: string;
  toBranchCode: string;
  qty: number;
  status: 'Pending' | 'Approved' | 'In Transit' | 'Completed';
  requestedAt: string;
  requestedBy: string;
}

export interface ActivityEvent {
  id: string;
  type: 'warning' | 'transfer' | 'staff' | 'system' | 'sale' | 'branch';
  message: string;
  timestamp: string;
  sourceCode: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  severity: 'warning' | 'info' | 'success';
  branchCode?: string;
}

export interface OrganizationSettings {
  companyName: string;
  defaultCurrency: string;
  taxRatePercent: number;
  globalLowStockThreshold: number;
  autoReconcileTime: string;
  emailAlertsEnabled: boolean;
  lowStockDigestEnabled: boolean;
}

export interface UserProfile {
  name: string;
  initials: string;
  email: string;
  phone: string;
  roleLabel: string;
  shiftPreference: string;
  notifyLowStock: boolean;
  notifyDailySummary: boolean;
}

export interface IMSState {
  role: Role;
  activeBranchCode: string;
  adminPage: AdminPage;
  branchPage: BranchPage;
  branches: Branch[];
  staff: StaffMember[];
  inventory: InventoryItem[];
  transactions: Transaction[];
  transfers: StockTransfer[];
  activities: ActivityEvent[];
  notifications: NotificationItem[];
  settings: OrganizationSettings;
  adminProfile: UserProfile;
  branchProfile: UserProfile;
  totalOrdersBaseline: number;
  branchOrdersBaseline: number;
}
