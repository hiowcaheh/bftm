import type { Tables, TablesInsert } from '@/types/database';

export type Cost = Tables<'expenses'>;
export type CostInsert = TablesInsert<'expenses'>;

export interface CostWithProject extends Cost {
  project: { id: string; name: string; number: string | null; color: string | null } | null;
  approver: { full_name: string } | null;
  editor: { full_name: string } | null;
}

/** Pola, które odczyt oznacza jako niepewne (`needs_check`). */
export type CheckField =
  | 'project'
  | 'supplier'
  | 'invoice_number'
  | 'date'
  | 'due_date'
  | 'amounts'
  | 'category';

/** Wynik odczytu faktury z Edge Function `invoice-mail` (tryb `read`). */
export interface ReadResult {
  isCost: boolean;
  docType: string;
  supplier: string;
  supplierOrgNr: string | null;
  invoiceNumber: string | null;
  date: string | null;
  dueDate: string | null;
  currency: string;
  net: number;
  vat: number;
  total: number;
  description: string;
  category: Cost['category'];
  projectId: string | null;
  matchKind: Cost['match_kind'];
  matchText: string | null;
  pages: number;
  check: CheckField[];
}

/** Kolory kategorii na pasku w projekcie. */
export const COST_CATEGORY_COLORS: Record<Cost['category'], string> = {
  materials: '#cc0000',
  equipment: '#5b6477',
  waste: '#8a6d3b',
  fuel: '#e65100',
  subcontractor: '#1565c0',
  administration: '#6b4fa0',
  other: '#a3a9b5',
};
