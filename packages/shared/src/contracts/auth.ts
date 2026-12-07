import { z } from 'zod';

export const UserRoleSchema = z.enum(['LANDLORD', 'TENANT']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const LandlordLoginSchema = z.object({
  username: z.string().trim().min(1, 'Vui lòng nhập tên đăng nhập.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
});
export type LandlordLoginInput = z.infer<typeof LandlordLoginSchema>;

export const TenantRoomLoginSchema = z.object({
  roomId: z.coerce.number().int().positive('Vui lòng chọn phòng đang ở.'),
  phone: z.string().trim().min(6, 'Vui lòng nhập số điện thoại.'),
});
export type TenantRoomLoginInput = z.infer<typeof TenantRoomLoginSchema>;

export const LandlordSessionSchema = z.object({
  role: z.literal('LANDLORD'),
  username: z.string(),
  displayName: z.string(),
});

export const TenantSessionSchema = z.object({
  role: z.literal('TENANT'),
  roomId: z.number().int().positive(),
  roomCode: z.string(),
  roomName: z.string(),
  tenancyId: z.number().int().positive(),
  tenantName: z.string(),
  isPrimaryTenant: z.boolean().default(true),
  coTenantId: z.number().int().positive().nullable().default(null),
});

export const AuthSessionSchema = z.discriminatedUnion('role', [
  LandlordSessionSchema,
  TenantSessionSchema,
]);
export type AuthSession = z.infer<typeof AuthSessionSchema>;

export const PublicRoomOptionSchema = z.object({
  id: z.number().int().positive(),
  code: z.string(),
  name: z.string(),
});
export type PublicRoomOption = z.infer<typeof PublicRoomOptionSchema>;
