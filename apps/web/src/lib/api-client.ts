import {
  type AddCoTenantInput,
  type AnnualRevenueAnalyticsResponse,
  type AssignNewTenantInput,
  type AssignTenantResult,
  type AuthSession,
  type BillingDraftResponse,
  type BulkUpdateRoomPricesInput,
  type Cluster702SplitRequest,
  type Cluster702SplitResponse,
  type CoTenantDto,
  type CreateRoomInput,
  HealthResponseSchema,
  type HealthResponse,
  type InvoiceDto,
  type IssueMonthlyInvoiceInput,
  type LandlordInvoiceItem,
  type LandlordLoginInput,
  type PaymentStatus,
  type PublicRoomOption,
  type RoomDto,
  type TenantRoomLoginInput,
  type UpdateRoomInput,
  type UploadElectricPanelResponse,
  type UploadMeterPhotoResponse,
} from '@motel/shared';

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return (
      process.env.API_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      'http://localhost:4000'
    );
  }
  return process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000';
}

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const payload = (await res.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string };
  };

  if (!res.ok) {
    throw new ApiClientError(
      payload.error?.code || 'REQUEST_FAILED',
      payload.error?.message || 'Yêu cầu thất bại. Vui lòng thử lại.',
      res.status
    );
  }

  return payload as T;
}

export async function fetchApiHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/v1/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const parsed = HealthResponseSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function fetchPublicOccupiedRooms(): Promise<PublicRoomOption[]> {
  const data = await requestJson<{ rooms: PublicRoomOption[] }>('/api/v1/public/rooms', {
    cache: 'no-store',
  });
  return data.rooms;
}

export async function loginLandlord(input: LandlordLoginInput): Promise<AuthSession> {
  const data = await requestJson<{ session: AuthSession }>('/api/v1/auth/landlord/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.session;
}

export async function loginTenant(input: TenantRoomLoginInput): Promise<AuthSession> {
  const data = await requestJson<{ session: AuthSession }>('/api/v1/auth/tenant/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.session;
}

export async function logoutSession(): Promise<void> {
  await requestJson<{ ok: boolean }>('/api/v1/auth/logout', { method: 'POST' });
}

export async function fetchCurrentSession(): Promise<AuthSession | null> {
  try {
    const data = await requestJson<{ session: AuthSession }>('/api/v1/auth/me', {
      cache: 'no-store',
    });
    return data.session;
  } catch {
    return null;
  }
}

export async function fetchLandlordRooms(): Promise<RoomDto[]> {
  const data = await requestJson<{ rooms: RoomDto[] }>('/api/v1/rooms', {
    cache: 'no-store',
  });
  return data.rooms;
}

export async function createRoom(input: CreateRoomInput): Promise<RoomDto> {
  const data = await requestJson<{ room: RoomDto }>('/api/v1/rooms', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.room;
}

export async function updateRoom(roomId: number, input: UpdateRoomInput): Promise<RoomDto> {
  const data = await requestJson<{ room: RoomDto }>(`/api/v1/rooms/${roomId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.room;
}

export async function seedPresetRooms(): Promise<{ createdCount: number; rooms: RoomDto[] }> {
  return requestJson<{ createdCount: number; rooms: RoomDto[] }>('/api/v1/rooms/seed-preset', {
    method: 'POST',
  });
}

export async function bulkUpdateRoomPrices(
  input: BulkUpdateRoomPricesInput
): Promise<{ updatedCount: number; rooms: RoomDto[] }> {
  return requestJson<{ updatedCount: number; rooms: RoomDto[] }>('/api/v1/rooms/bulk-prices', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function assignNewTenant(
  roomId: number,
  input: AssignNewTenantInput
): Promise<AssignTenantResult> {
  return requestJson<AssignTenantResult>(`/api/v1/rooms/${roomId}/assign-tenant`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchTenantInvoices(): Promise<{
  session: Extract<AuthSession, { role: 'TENANT' }>;
  invoices: InvoiceDto[];
}> {
  return requestJson('/api/v1/tenant/invoices', { cache: 'no-store' });
}

export function getMeterPhotoUrl(photoPath: string): string {
  return `${getApiBaseUrl()}/api/v1/uploads/meters/${photoPath}`;
}

export async function fetchMonthlyInvoices(
  billingMonth: string
): Promise<{ billingMonth: string; invoices: LandlordInvoiceItem[] }> {
  return requestJson(`/api/v1/billing/invoices?month=${encodeURIComponent(billingMonth)}`, {
    cache: 'no-store',
  });
}

export async function fetchBillingDraft(
  roomId: number,
  billingMonth: string
): Promise<BillingDraftResponse> {
  const data = await requestJson<{ draft: BillingDraftResponse }>(
    `/api/v1/billing/rooms/${roomId}/draft?month=${encodeURIComponent(billingMonth)}`,
    { cache: 'no-store' }
  );
  return data.draft;
}

export async function uploadMeterPhoto(
  file: File,
  billingMonth: string,
  options?: { meterType?: 'ELECTRIC' | 'WATER'; previousIndex?: number }
): Promise<UploadMeterPhotoResponse> {
  const form = new FormData();
  form.append('photo', file);
  const params = new URLSearchParams({ month: billingMonth });
  if (options?.meterType) {
    params.set('meterType', options.meterType);
  }
  if (
    typeof options?.previousIndex === 'number' &&
    Number.isInteger(options.previousIndex) &&
    options.previousIndex >= 0
  ) {
    params.set('previousIndex', String(options.previousIndex));
  }
  const res = await fetch(
    `${getApiBaseUrl()}/api/v1/billing/upload-meter-photo?${params.toString()}`,
    {
      method: 'POST',
      credentials: 'include',
      body: form,
    }
  );
  const payload = (await res.json().catch(() => ({}))) as UploadMeterPhotoResponse & {
    error?: { code?: string; message?: string };
  };
  if (!res.ok) {
    throw new ApiClientError(
      payload.error?.code || 'UPLOAD_FAILED',
      payload.error?.message || 'Không thể tải ảnh đồng hồ lên.',
      res.status
    );
  }
  return payload;
}

export async function calculateCluster702SplitApi(
  input: Cluster702SplitRequest
): Promise<Cluster702SplitResponse> {
  const data = await requestJson<{ split: Cluster702SplitResponse }>(
    '/api/v1/billing/cluster-702/calculate',
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
  return data.split;
}

export async function uploadElectricPanelPhoto(
  file: File,
  billingMonth: string,
  floor?: number
): Promise<UploadElectricPanelResponse> {
  const form = new FormData();
  form.append('photo', file);
  const params = new URLSearchParams({ month: billingMonth });
  if (typeof floor === 'number' && Number.isInteger(floor) && floor >= 1) {
    params.set('floor', String(floor));
  }
  const res = await fetch(
    `${getApiBaseUrl()}/api/v1/billing/upload-electric-panel?${params.toString()}`,
    {
      method: 'POST',
      credentials: 'include',
      body: form,
    }
  );
  const payload = (await res.json().catch(() => ({}))) as UploadElectricPanelResponse & {
    error?: { code?: string; message?: string };
  };
  if (!res.ok) {
    throw new ApiClientError(
      payload.error?.code || 'PANEL_UPLOAD_FAILED',
      payload.error?.message || 'Không thể tải và quét ảnh bảng 3 đồng hồ điện.',
      res.status
    );
  }
  return payload;
}

export async function issueMonthlyInvoice(input: IssueMonthlyInvoiceInput): Promise<InvoiceDto> {
  const data = await requestJson<{ invoice: InvoiceDto }>('/api/v1/billing/invoices', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.invoice;
}

export async function updateInvoicePaymentStatus(
  invoiceId: number,
  paymentStatus: PaymentStatus
): Promise<InvoiceDto> {
  const data = await requestJson<{ invoice: InvoiceDto }>(
    `/api/v1/billing/invoices/${invoiceId}/payment-status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ paymentStatus }),
    }
  );
  return data.invoice;
}

export async function fetchAnnualRevenueAnalytics(
  year: number
): Promise<AnnualRevenueAnalyticsResponse> {
  return requestJson<AnnualRevenueAnalyticsResponse>(
    `/api/v1/analytics/revenue?year=${encodeURIComponent(String(year))}`,
    { cache: 'no-store' }
  );
}

export async function addCoTenantAsLandlord(
  roomId: number,
  input: AddCoTenantInput
): Promise<CoTenantDto> {
  const data = await requestJson<{ coTenant: CoTenantDto }>(`/api/v1/rooms/${roomId}/co-tenants`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.coTenant;
}

export async function removeCoTenantAsLandlord(roomId: number, coTenantId: number): Promise<void> {
  await requestJson<{ ok: boolean }>(`/api/v1/rooms/${roomId}/co-tenants/${coTenantId}`, {
    method: 'DELETE',
  });
}

export async function fetchCoTenantsAsTenant(): Promise<{
  primaryTenant: { fullName: string; phone: string } | null;
  coTenants: CoTenantDto[];
}> {
  return requestJson('/api/v1/tenant/co-tenants', {
    cache: 'no-store',
  });
}

export async function addCoTenantAsTenant(input: AddCoTenantInput): Promise<CoTenantDto> {
  const data = await requestJson<{ coTenant: CoTenantDto }>('/api/v1/tenant/co-tenants', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.coTenant;
}

export async function removeCoTenantAsTenant(coTenantId: number): Promise<void> {
  await requestJson<{ ok: boolean }>(`/api/v1/tenant/co-tenants/${coTenantId}`, {
    method: 'DELETE',
  });
}
