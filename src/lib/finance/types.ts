// "online" fica de fora do formulário manual: pagamento online entra com o gateway (PROMPT 11).
export const MANUAL_PAYMENT_METHODS = [
  "cash",
  "pix",
  "debit_card",
  "credit_card",
  "other",
] as const;
export type ManualPaymentMethod = (typeof MANUAL_PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<
  ManualPaymentMethod | "online",
  string
> = {
  cash: "Dinheiro",
  pix: "Pix",
  debit_card: "Cartão de débito",
  credit_card: "Cartão de crédito",
  other: "Outro",
  online: "Pagamento online",
};

export const MAX_PAYMENT_LINES = 2;

export const EXPENSE_CATEGORIES = [
  "rent",
  "water",
  "energy",
  "products",
  "maintenance",
  "marketing",
  "other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_LABELS: Record<
  ExpenseCategory | "refund",
  string
> = {
  rent: "Aluguel",
  water: "Água",
  energy: "Energia",
  products: "Produtos",
  maintenance: "Manutenção",
  marketing: "Marketing",
  other: "Outras despesas",
  refund: "Estorno",
};

export type FinanceFormState = {
  error?: string;
  success?: string;
  // Muda a cada resultado para que a UI reinicie chaves de idempotência e campos.
  done?: boolean;
};

export const INITIAL_FINANCE_STATE: FinanceFormState = {};

export type OpenCashRegister = {
  id: string;
  openedAt: string;
  openingAmount: number;
  cashIn: number;
  cashOut: number;
  expectedAmount: number;
};

export type PayableAppointment = {
  id: string;
  startAt: string;
  clientName: string;
  serviceName: string;
  price: number;
  paid: number;
  balanceDue: number;
  status: "confirmed" | "in_service" | "completed";
};

export type TransactionItem = {
  id: string;
  createdAt: string;
  type: "income" | "expense";
  description: string;
  category: string;
  amount: number;
  method: string | null;
  // Só pagamentos ainda efetivados podem ser estornados.
  refundablePaymentId: string | null;
  isRefund: boolean;
  // Preenchidos quando o lançamento está ligado a um atendimento.
  clientName: string | null;
  barberName: string | null;
};

export type FinanceSnapshot = {
  register: OpenCashRegister | null;
  payable: PayableAppointment[];
  transactions: TransactionItem[];
};
