import type { AuthSession, LandlordLoginInput, TenantRoomLoginInput } from '@motel/shared';
import { normalizeTenantPhone } from '../../domain/services/phone-normalizer';
import { ApplicationError } from '../errors/application-error';
import type {
  LandlordRepositoryPort,
  PasswordHasherPort,
  SessionTokenPort,
} from '../ports/auth-ports';
import type { RoomRepositoryPort } from '../ports/room-tenancy-ports';

export interface LoginResult {
  token: string;
  session: AuthSession;
}

export class LoginLandlordUseCase {
  constructor(
    private readonly landlordRepo: LandlordRepositoryPort,
    private readonly hasher: PasswordHasherPort,
    private readonly tokenService: SessionTokenPort
  ) {}

  async execute(input: LandlordLoginInput): Promise<LoginResult> {
    const account = await this.landlordRepo.findByUsername(input.username.trim());
    if (!account || !this.hasher.verify(input.password, account.passwordHash)) {
      throw new ApplicationError(
        'INVALID_LANDLORD_CREDENTIALS',
        'Tên đăng nhập hoặc mật khẩu chủ trọ không chính xác.',
        401
      );
    }

    const session: AuthSession = {
      role: 'LANDLORD',
      username: account.username,
      displayName: account.displayName,
    };

    return {
      token: this.tokenService.sign(session),
      session,
    };
  }
}

export class LoginTenantUseCase {
  constructor(
    private readonly roomRepo: RoomRepositoryPort,
    private readonly tokenService: SessionTokenPort
  ) {}

  async execute(input: TenantRoomLoginInput): Promise<LoginResult> {
    let normalizedPhone: string;
    try {
      normalizedPhone = normalizeTenantPhone(input.phone);
    } catch {
      throw new ApplicationError(
        'INVALID_ROOM_CREDENTIALS',
        'Số điện thoại không khớp với phòng đã chọn.',
        401
      );
    }

    const match = await this.roomRepo.findActiveTenancyForLogin(input.roomId, normalizedPhone);
    if (!match) {
      throw new ApplicationError(
        'INVALID_ROOM_CREDENTIALS',
        'Số điện thoại không khớp với phòng đã chọn.',
        401
      );
    }

    const session: AuthSession = {
      role: 'TENANT',
      roomId: match.room.id,
      roomCode: match.room.code,
      roomName: match.room.name,
      tenancyId: match.tenancy.id,
      tenantName: match.loggedInName,
      isPrimaryTenant: match.isPrimaryTenant,
      coTenantId: match.coTenantId,
    };

    return {
      token: this.tokenService.sign(session),
      session,
    };
  }
}
