import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BillingMonthSchema,
  Cluster702SplitRequestSchema,
  IssueMonthlyInvoiceSchema,
  MeterKindSchema,
  UpdateInvoicePaymentStatusSchema,
} from '@motel/shared';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { ApplicationError } from '../../application/errors/application-error';
import type { BillingRepositoryPort, MeterOcrPort } from '../../application/ports/billing-ports';
import type {
  GetBillingDraftUseCase,
  IssueMonthlyInvoiceUseCase,
  ListMonthlyInvoicesUseCase,
  UpdateInvoicePaymentStatusUseCase,
} from '../../application/use-cases/billing-use-cases';
import type { ListRoomsUseCase } from '../../application/use-cases/room-tenancy-use-cases';
import { calculateCluster702Split } from '../../domain/services/cluster-702-billing';
import { getCurrentBillingMonth } from '../../domain/services/tenancy-turnover';
import { env } from '../../infrastructure/config/env';
import { requireRole, type AuthenticatedRequest } from '../middlewares/auth-middleware';
import { createRateLimiter } from '../middlewares/rate-limiter';

export interface BillingRouterDeps {
  getBillingDraft: GetBillingDraftUseCase;
  issueMonthlyInvoice: IssueMonthlyInvoiceUseCase;
  listMonthlyInvoices: ListMonthlyInvoicesUseCase;
  updateInvoicePaymentStatus: UpdateInvoicePaymentStatusUseCase;
  listRooms: ListRoomsUseCase;
  billingRepo: BillingRepositoryPort;
  meterOcr: MeterOcrPort;
}

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads', 'meters');
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

function parsePositiveInt(raw: string | undefined, label: string): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new ApplicationError('INVALID_ID', `${label} không hợp lệ.`, 400);
  }
  return num;
}

function createMeterUploadMiddleware() {
  const storage = multer.diskStorage({
    destination: (req, _file, cb) => {
      const rawMonth = typeof req.query.month === 'string' ? req.query.month : getCurrentBillingMonth();
      const safeMonth = BillingMonthSchema.safeParse(rawMonth).success
        ? rawMonth
        : getCurrentBillingMonth();
      const dest = path.join(UPLOADS_ROOT, safeMonth);
      fs.mkdirSync(dest, { recursive: true });
      cb(null, dest);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME.has(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new ApplicationError('INVALID_IMAGE_TYPE', 'Chỉ chấp nhận tệp ảnh JPG, PNG hoặc WebP.', 400));
      }
    },
  });
}

async function compressStoredMeterPhoto(filePath: string): Promise<void> {
  try {
    const compressed = await sharp(filePath)
      .rotate()
      .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    fs.writeFileSync(filePath, compressed);
  } catch {
    // Keep original file if compression fails for any unexpected format
  }
}

export function createBillingRouter(deps: BillingRouterDeps): Router {
  const router = Router();
  const upload = createMeterUploadMiddleware();
  const uploadLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    maxRequests: 50,
    keyPrefix: 'meter-upload',
    message: 'Bạn tải ảnh quá nhanh. Vui lòng chờ vài phút rồi thử lại.',
    skip: () => env.NODE_ENV === 'test',
  });

  router.get('/billing/invoices', requireRole('LANDLORD'), async (req, res, next) => {
    try {
      const monthParam = typeof req.query.month === 'string' ? req.query.month : getCurrentBillingMonth();
      const billingMonth = BillingMonthSchema.parse(monthParam);
      const invoices = await deps.listMonthlyInvoices.execute(billingMonth);
      res.status(200).json({ billingMonth, invoices });
    } catch (err) {
      next(err);
    }
  });

  router.get('/billing/rooms/:roomId/draft', requireRole('LANDLORD'), async (req, res, next) => {
    try {
      const roomId = parsePositiveInt(req.params.roomId, 'Mã phòng');
      const monthParam = typeof req.query.month === 'string' ? req.query.month : getCurrentBillingMonth();
      const billingMonth = BillingMonthSchema.parse(monthParam);
      const draft = await deps.getBillingDraft.execute(roomId, billingMonth);
      res.status(200).json({ draft });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/billing/upload-meter-photo',
    requireRole('LANDLORD'),
    uploadLimiter,
    upload.single('photo'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          throw new ApplicationError('MISSING_PHOTO', 'Vui lòng chọn ảnh đồng hồ cần tải lên.', 400);
        }
        const relMonth = path.basename(path.dirname(req.file.path));
        const filename = path.basename(req.file.path);
        const photoPath = `${relMonth}/${filename}`;

        const rawMeterType =
          typeof req.query.meterType === 'string' ? req.query.meterType.toUpperCase() : undefined;
        const parsedMeterType = MeterKindSchema.safeParse(rawMeterType);
        const rawPrev = typeof req.query.previousIndex === 'string' ? Number(req.query.previousIndex) : NaN;
        const previousIndex = Number.isInteger(rawPrev) && rawPrev >= 0 ? rawPrev : undefined;

        const ocr = await deps.meterOcr.scanMeterImage(req.file.path, {
          meterType: parsedMeterType.success ? parsedMeterType.data : 'ELECTRIC',
          previousIndex,
        });
        await compressStoredMeterPhoto(req.file.path);

        res.status(200).json({
          photoPath,
          photoUrl: `/api/v1/uploads/meters/${photoPath}`,
          ocr,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/billing/upload-electric-panel',
    requireRole('LANDLORD'),
    uploadLimiter,
    upload.single('photo'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          throw new ApplicationError('MISSING_PHOTO', 'Vui lòng chọn ảnh chụp 3 đồng hồ điện cần tải lên.', 400);
        }
        const outputDir = path.dirname(req.file.path);
        const relMonth = path.basename(outputDir);
        const filename = path.basename(req.file.path);
        const panelPhotoPath = `${relMonth}/${filename}`;

        if (!deps.meterOcr.scanElectricPanelImage) {
          throw new ApplicationError('OCR_PANEL_UNSUPPORTED', 'Chức năng quét ảnh nhiều đồng hồ chưa được bật.', 501);
        }

        const requestedFloor = typeof req.query.floor === 'string' ? Number(req.query.floor) : NaN;
        const hasExplicitFloor =
          Number.isInteger(requestedFloor) && requestedFloor >= 1 && requestedFloor <= 9;

        const rawScan = await deps.meterOcr.scanElectricPanelImage({
          filePath: req.file.path,
          outputDir,
          relMonth,
          slotCount: 3,
          skipFloorDetection: hasExplicitFloor,
        });

        const targetFloor = hasExplicitFloor ? requestedFloor : rawScan.detectedFloor;

        const allRooms = await deps.listRooms.execute();
        const floorRooms = targetFloor
          ? allRooms
              .filter((r) => r.floor === targetFloor)
              .sort((a, b) => a.code.localeCompare(b.code, 'vi'))
          : [];

        const slots = rawScan.slots.map((slot, idx) => {
          const matchedRoom = floorRooms[idx] ?? null;
          return {
            slotIndex: slot.slotIndex,
            suggestedRoomId: matchedRoom?.id ?? null,
            suggestedRoomCode: matchedRoom?.code ?? null,
            croppedPhotoPath: slot.croppedPhotoPath,
            croppedPhotoUrl: `/api/v1/uploads/meters/${slot.croppedPhotoPath}`,
            ocr: slot.ocr,
          };
        });

        res.status(200).json({
          panelPhotoPath,
          panelPhotoUrl: `/api/v1/uploads/meters/${panelPhotoPath}`,
          detectedFloor: targetFloor ?? null,
          slots,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/billing/invoices', requireRole('LANDLORD'), async (req, res, next) => {
    try {
      const input = IssueMonthlyInvoiceSchema.parse(req.body);
      const invoice = await deps.issueMonthlyInvoice.execute(input);
      res.status(200).json({ invoice });
    } catch (err) {
      next(err);
    }
  });

  router.post('/billing/cluster-702/calculate', requireRole('LANDLORD'), (req, res, next) => {
    try {
      const input = Cluster702SplitRequestSchema.parse(req.body);
      const split = calculateCluster702Split(input);
      res.status(200).json({ split });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/billing/invoices/:id/payment-status', requireRole('LANDLORD'), async (req, res, next) => {
    try {
      const invoiceId = parsePositiveInt(req.params.id, 'Mã hóa đơn');
      const input = UpdateInvoicePaymentStatusSchema.parse(req.body);
      const invoice = await deps.updateInvoicePaymentStatus.execute(invoiceId, input.paymentStatus);
      res.status(200).json({ invoice });
    } catch (err) {
      next(err);
    }
  });

  router.get('/uploads/meters/:month/:filename', async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authSession) {
        throw new ApplicationError('UNAUTHENTICATED', 'Vui lòng đăng nhập để xem ảnh đồng hồ.', 401);
      }

      const month = BillingMonthSchema.parse(req.params.month);
      const filename = path.basename(req.params.filename || '');
      const photoPath = `${month}/${filename}`;

      if (req.authSession.role === 'TENANT') {
        const inv = await deps.billingRepo.findInvoiceByPhotoPath(photoPath);
        if (!inv || inv.tenancyId !== req.authSession.tenancyId) {
          throw new ApplicationError('FORBIDDEN', 'Bạn không có quyền xem ảnh đồng hồ này.', 403);
        }
      }

      const fullPath = path.resolve(UPLOADS_ROOT, month, filename);
      if (!fullPath.startsWith(`${path.resolve(UPLOADS_ROOT)}${path.sep}`)) {
        throw new ApplicationError('FORBIDDEN', 'Đường dẫn tệp ảnh không hợp lệ.', 403);
      }
      if (!fs.existsSync(fullPath)) {
        throw new ApplicationError('PHOTO_NOT_FOUND', 'Không tìm thấy tệp ảnh đồng hồ.', 404);
      }

      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'private, max-age=604800, immutable');
      res.sendFile(fullPath);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
