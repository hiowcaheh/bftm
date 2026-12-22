/**
 * Wspólna konwencja kluczy cache TanStack Query.
 * KAŻDY moduł czyta i inwaliduje klucze WYŁĄCZNIE przez ten plik —
 * dzięki temu mutacja w jednym module może odświeżyć widoki pozostałych
 * (np. dodanie godzin → pulpit + karta projektu + raporty).
 *
 * Konwencja: qk.<moduł>.<zapytanie>(...parametry)
 * Do inwalidacji „wszystkiego z modułu" służy qk.<moduł>.all.
 */
export const qk = {
  settings: {
    all: ['settings'] as const,
    public: () => ['settings', 'public'] as const,
    byKey: (key: string) => ['settings', 'key', key] as const,
  },
  profile: {
    all: ['profile'] as const,
    me: () => ['profile', 'me'] as const,
    private: () => ['profile', 'private'] as const,
  },
  results: {
    all: ['results'] as const,
    year: (year: number) => ['results', 'year', year] as const,
  },
  finance: {
    all: ['finance'] as const,
    summary: (from: string, to: string) => ['finance', 'summary', from, to] as const,
    daily: (from: string, to: string) => ['finance', 'daily', from, to] as const,
    invoices: (projectId: string) => ['finance', 'invoices', projectId] as const,
    invoicesAll: () => ['finance', 'invoices-all'] as const,
    suggestions: () => ['finance', 'invoice-suggestions'] as const,
    uninvoiced: (projectId: string, from: string, to: string) =>
      ['finance', 'uninvoiced', projectId, from, to] as const,
    projectWorkers: (projectId: string, from: string, to: string) =>
      ['finance', 'project-workers', projectId, from, to] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: () => ['notifications', 'list'] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    kpi: () => ['dashboard', 'kpi'] as const,
    today: () => ['dashboard', 'today'] as const,
    recent: () => ['dashboard', 'recent'] as const,
  },
  clients: {
    all: ['clients'] as const,
    list: () => ['clients', 'list'] as const,
    detail: (id: string) => ['clients', 'detail', id] as const,
  },
  projects: {
    all: ['projects'] as const,
    list: (status?: string) => ['projects', 'list', status ?? 'all'] as const,
    detail: (id: string) => ['projects', 'detail', id] as const,
    photos: (id: string) => ['projects', 'photos', id] as const,
    activities: (id: string) => ['projects', 'activities', id] as const,
    lastHours: () => ['projects', 'last-hours'] as const,
  },
  workHours: {
    all: ['workHours'] as const,
    list: (filters?: Record<string, unknown>) =>
      ['workHours', 'list', filters ?? {}] as const,
    byProject: (projectId: string) =>
      ['workHours', 'project', projectId] as const,
    byEmployee: (employeeId: string) =>
      ['workHours', 'employee', employeeId] as const,
    lastOwn: (employeeId: string, today: string) =>
      ['workHours', 'last-own', employeeId, today] as const,
    journal: (from: string, to: string) =>
      ['workHours', 'journal', from, to] as const,
  },
  absences: {
    all: ['absences'] as const,
    list: (from?: string, to?: string) =>
      ['absences', 'list', from ?? '', to ?? ''] as const,
  },
  employees: {
    all: ['employees'] as const,
    list: () => ['employees', 'list'] as const,
    detail: (id: string) => ['employees', 'detail', id] as const,
    compensation: (id: string) => ['employees', 'compensation', id] as const,
    pushStatus: () => ['employees', 'push-status'] as const,
  },
  orzeszki: {
    all: ['orzeszki'] as const,
    list: () => ['orzeszki', 'list'] as const,
    month: (month: string) => ['orzeszki', 'month', month] as const,
    outstanding: () => ['orzeszki', 'outstanding'] as const,
    days: (profileId: string, month: string) => ['orzeszki', 'days', profileId, month] as const,
    paid: (from: string, to: string) => ['orzeszki', 'paid', from, to] as const,
  },
  expenses: {
    all: ['expenses'] as const,
    list: (filters?: Record<string, unknown>) =>
      ['expenses', 'list', filters ?? {}] as const,
    byProject: (projectId: string) =>
      ['expenses', 'project', projectId] as const,
  },
  costs: {
    all: ['costs'] as const,
    pending: () => ['costs', 'pending'] as const,
    range: (from: string, to: string) => ['costs', 'range', from, to] as const,
    detail: (id: string) => ['costs', 'detail', id] as const,
    byProject: (projectId: string) => ['costs', 'project', projectId] as const,
    vat: () => ['costs', 'vat-months'] as const,
    twin: (number: string, date: string, exceptId: string) =>
      ['costs', 'twin', number, date, exceptId] as const,
  },
  additionalWorks: {
    all: ['additionalWorks'] as const,
    byProject: (projectId: string) =>
      ['additionalWorks', 'project', projectId] as const,
  },
  offers: {
    all: ['offers'] as const,
    list: (status?: string) => ['offers', 'list', status ?? 'all'] as const,
    detail: (id: string) => ['offers', 'detail', id] as const,
  },
  visualizations: {
    all: ['visualizations'] as const,
    list: () => ['visualizations', 'list'] as const,
    detail: (id: string) => ['visualizations', 'detail', id] as const,
    points: (id: string) => ['visualizations', 'points', id] as const,
  },
  reports: {
    all: ['reports'] as const,
    hours: (from: string, to: string) => ['reports', 'hours', from, to] as const,
  },
  payslips: {
    all: ['payslips'] as const,
    list: (employeeId?: string) => ['payslips', 'list', employeeId ?? 'me'] as const,
    file: (path: string) => ['payslips', 'file', path] as const,
  },
  invoiceSpecs: {
    all: ['invoiceSpecs'] as const,
    list: () => ['invoiceSpecs', 'list'] as const,
    items: (projectId: string, from: string, to: string) =>
      ['invoiceSpecs', 'items', projectId, from, to] as const,
  },
  checklist: {
    all: ['checklist'] as const,
    list: (scope: string) => ['checklist', 'list', scope] as const,
  },
} as const;
