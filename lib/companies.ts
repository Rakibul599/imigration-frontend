export type UploadedFileInfo = {
  fileName: string;
  fileSize?: string;
  fileType?: string;
  fileData: string; // Base64 Data URL or server /storage/ path
};

/**
 * Resolves a company logo or file URL to an accessible browser path.
 * If the path is a Laravel relative storage path (/storage/...), it prepends the backend base domain
 * so that it loads cleanly in all contexts.
 */
export function resolveFileUrl(path?: string): string {
  if (!path) return '';
  if (
    path.startsWith('data:') ||
    path.startsWith('blob:') ||
    path.startsWith('http://') ||
    path.startsWith('https://')
  ) {
    return path;
  }
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (clean.startsWith('/storage/')) {
    const backendBase = (process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api/student')
      .replace(/\/api\/student\/?$/, '');
    // Student uploads are kept in their own folder: /storage/x is served from /storage/student/x
    return `${backendBase}${clean.replace('/storage/', '/storage/student/')}`;
  }
  return clean;
}

export type DirectorDocument = {
  id: string;
  name: string; // Document title / remark
  fileName: string;
  fileSize?: string;
  fileType?: string;
  fileData: string; // Base64 Data URL
  uploadedAt: string;
};

export type DirectorExcelDocument = {
  id: string;
  name: string; // Document title / remark
  fileName: string;
  fileSize?: string;
  fileType?: string;
  fileData?: string; // Data URL or storage URL
  category?: 'excel' | 'word'; // 'excel' | 'word'
  htmlContent?: string; // Formatted HTML extracted from Word (.docx)
  headers?: string[]; // e.g. ["Item", "Cost", "Quantity"] (Excel)
  rows?: string[][]; // e.g. [["Permit Renewal", "1200", "5"]] (Excel)
  updatedAt: string;
};

export type DirectorCar = {
  id?: string;
  plateNo: string;
  purchaseType: 'cash' | 'emi' | '';
  depositAmount?: string | number; // First Deposit Amount
  emiPeriod?: string | number; // EMI Period (Months)
  amount: string | number; // EMI/Cash Monthly Amount
  totalPayment?: string | number; // Total Payment (only for EMI scheme)
};

export type CompanyDirector = {
  id: string;
  name: string;
  nidNo: string;
  nidFile?: UploadedFileInfo;
  passportNo: string;
  passportFile?: UploadedFileInfo;
  phone: string;
  email: string;
  socsoNo: string;
  epfNo: string;
  carPlateNo: string;
  carPlates?: string[]; // Multiple car plate numbers (+add)
  carPurchaseType: 'cash' | 'emi' | ''; // EMI or Cash
  carDepositAmount?: string | number; // First Deposit Amount
  carEmiPeriod?: string | number; // EMI Period (Months)
  carAmount: string | number; // EMI/Cash Monthly Amount
  carTotalPayment?: string | number; // Total Payment (only for EMI scheme)
  cars?: DirectorCar[]; // Multiple assigned cars with individual plate, scheme, EMI, total payment
  basicSalary: string | number; // Basic Salary
  otherDocuments: DirectorDocument[]; // Multiple documents (name + file upload)
  excelDocuments?: DirectorExcelDocument[]; // Excel spreadsheets (upload / create / edit)
};

export type CompanyBankAccount = {
  id?: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNo: string;
};

export type Company = {
  id: string;
  db_id?: number | string;
  name: string;
  roc: string; // Registration of Companies number
  sector: string;
  sectors?: string[];
  program_id?: string;
  program_name?: string;
  program_ids?: string[]; // All assigned programs (multi-select); program_id holds the first
  program_names?: string[];
  description: string;
  logo: string;
  tag?: string;
  totalWorkers: number;

  // Foreign Worker & Wallet Metrics
  wallet_balance?: number; // Company Main Account / Wallet Balance (MYR)
  wallet_account_no?: string; // Company Account / Wallet Number
  activeWorkers?: number; // Total active foreign workers
  inactiveWorkers?: number; // Total inactive foreign workers
  incomeWallet?: number; // Total Income Wallet (MYR)
  costWallet?: number; // Total Cost Wallet (MYR)
  profitWallet?: number; // Total Profit Wallet (MYR)
  workerWallet?: number; // Foreign Worker Wallet (MYR)
  pendingWallet?: number; // Total Foreigner Pending Wallet (MYR)
  invoice_due?: number; // Total Invoice Balance Due (MYR)
  customer_due?: number; // Total Customer Pending Amounts (MYR)
  total_due?: number; // Total Combined Outstanding Due (MYR)

  // Additional comprehensive company fields
  address?: string; // Company Address
  phone?: string; // Phone number
  telephone?: string; // Telephone number
  email?: string; // Email address
  currency?: string; // Currency selection (e.g. MYR, USD)
  language?: string; // Language selection (e.g. English, Malay)
  bankName?: string; // Bank name
  bankAccountName?: string; // Company Account Name
  bankAccountNo?: string; // Company Bank Account No
  bankAccounts?: CompanyBankAccount[]; // Multiple company bank accounts
  directors?: CompanyDirector[]; // Multiple Directors / CEOs
  status?: 'active' | 'inactive' | 'suspended' | 'pending' | 'rejected' | string;
  auto_deactivate_at?: string | null; // ISO datetime when company auto turns inactive
  deactivated_at?: string | null;
  deactivation_reason?: string | null;
  deactivation_duration?: string | null;
  subscription_plan_key?: string | null;
  subscription_plan_price?: number | null;
  subscription_plan_name?: string | null;
  subscription_is_free?: boolean; // Resolved by backend from the plan's is_free_plan / price
  subscription_starts_at?: string | null;
  subscription_expires_at?: string | null;
  subscription_status?: string | null;
  subscription_trial_days?: number;
  subscription_notes?: string | null;
  auto_renewal?: boolean;
  last_auto_renewed_at?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

// Helper utilities to retrieve or realistically compute active/inactive workers and wallet balances
export function getCompanyActiveWorkers(c: Company): number {
  if (typeof c.activeWorkers === 'number') return c.activeWorkers;
  const total = c.totalWorkers || 0;
  return Math.round(total * 0.9);
}

export function getCompanyInactiveWorkers(c: Company): number {
  if (typeof c.inactiveWorkers === 'number') return c.inactiveWorkers;
  const total = c.totalWorkers || 0;
  return Math.max(0, total - getCompanyActiveWorkers(c));
}

export function getCompanySubscriptionPlanPrice(c: Company): number {
  if (typeof c.subscription_plan_price === 'number' && c.subscription_plan_price >= 0) {
    return c.subscription_plan_price;
  }
  const key = (c.subscription_plan_key || '').toLowerCase().trim();
  if (key === '1year' || key === '1_year' || key === '12 month' || key === '12month' || key === '1_month' || key === '1month') {
    return 999;
  }
  if (key === '3_months' || key === '3months') return 499;
  if (key === '6_months' || key === '6months') return 799;

  // Check localStorage if in browser
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem('agency_subscription_plans');
      if (raw) {
        const plans = JSON.parse(raw);
        if (Array.isArray(plans)) {
          const match = plans.find(
            (p: any) =>
              (p.plan_key && p.plan_key.toLowerCase() === key) ||
              (p.name && p.name.toLowerCase() === key)
          );
          if (match && Number(match.price) > 0) {
            return Number(match.price);
          }
          if (plans.length === 1 && Number(plans[0].price) > 0) {
            return Number(plans[0].price);
          }
        }
      }
    } catch {}
  }

  if (key) return 999;
  return 0;
}

export function getCompanyIncomeWallet(c: Company): number {
  if (typeof c.incomeWallet === 'number') return c.incomeWallet;
  const active = getCompanyActiveWorkers(c);
  const planFee = getCompanySubscriptionPlanPrice(c);
  // When no active workers, income reflects the company's purchased subscription plan fee
  // When active workers exist, income is (active * 450) + planFee
  return active * 450 + planFee;
}

export function getCompanyCostWallet(c: Company): number {
  if (typeof c.costWallet === 'number') return c.costWallet;
  const active = getCompanyActiveWorkers(c);
  // Worker-based operational cost without arbitrary baseline
  return active * 180;
}

export function getCompanyProfitWallet(c: Company): number {
  if (typeof c.profitWallet === 'number') return c.profitWallet;
  return Math.max(0, getCompanyIncomeWallet(c) - getCompanyCostWallet(c));
}

export function getCompanyWorkerWallet(c: Company): number {
  if (typeof c.workerWallet === 'number') return c.workerWallet;
  const active = getCompanyActiveWorkers(c);
  return active * 135;
}

export function getCompanyPendingWallet(c: Company): number {
  if (typeof c.pendingWallet === 'number') return c.pendingWallet;
  return 0;
}

export const companies: Company[] = [
  {
    id: 'natasha-construction',
    name: 'NATASHA CONSTRUCTION SDN. BHD.',
    roc: 'ROC-201801045921',
    sector: 'Civil & Building Construction',
    description: 'Specialized structural engineering, residential construction, and infrastructure projects.',
    logo: '/images/companies/gamuda.svg',
    tag: 'Verified Entity',
    totalWorkers: 3450,
  },
  {
    id: 'sime-darby',
    name: 'Sime Darby Plantation Berhad',
    roc: 'ROC-197001000284',
    sector: 'Agriculture & Plantation',
    description: 'Premier Malaysian agri-business and sustainable palm oil producer.',
    logo: '/images/companies/sime-darby.svg',
    tag: 'Govt Certified',
    totalWorkers: 14250,
  },
  {
    id: 'gamuda',
    name: 'Gamuda Berhad',
    roc: 'ROC-197601003632',
    sector: 'Infrastructure & Construction',
    description: 'Leading regional infrastructure, tunneling, and mass transit engineering group.',
    logo: '/images/companies/gamuda.svg',
    tag: 'Tier 1 Employer',
    totalWorkers: 8640,
  },
  {
    id: 'top-glove',
    name: 'Top Glove Corporation Bhd',
    roc: 'ROC-199801018294',
    sector: 'Manufacturing & Healthcare',
    description: 'World’s largest personal protection equipment and glove manufacturer.',
    logo: '/images/companies/top-glove.svg',
    tag: 'Verified JIM',
    totalWorkers: 11800,
  },
  {
    id: 'genting',
    name: 'Genting Malaysia Berhad',
    roc: 'ROC-198001004238',
    sector: 'Hospitality & Services',
    description: 'Integrated leisure, resort entertainment, and premier hospitality operations.',
    logo: '/images/companies/genting.svg',
    tag: 'Major Sponsor',
    totalWorkers: 7920,
  },
  {
    id: 'ioi-group',
    name: 'IOI Corporation Berhad',
    roc: 'ROC-196901000889',
    sector: 'Agri-Commodity & Processing',
    description: 'Leading international palm oil processing and resource-based industrial group.',
    logo: '/images/companies/ioi-group.svg',
    tag: 'Verified Entity',
    totalWorkers: 9450,
  },
  {
    id: 'sunway',
    name: 'Sunway Construction Group',
    roc: 'ROC-201401032422',
    sector: 'Engineering & Development',
    description: 'Leading civil engineering, building contractor, and smart township developer.',
    logo: '/images/companies/sunway.svg',
    tag: 'Verified JIM',
    totalWorkers: 6830,
  },
];
