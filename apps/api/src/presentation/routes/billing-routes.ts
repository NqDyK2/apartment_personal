import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  BillingMonthSchema,
  IssueMonthlyInvoiceSchema,
  UpdateInvoicePaymentStatusSchema,
} from '@motel/shared';
import { Router } from 'express';
import multer from 'multer';
import { ApplicationError } from '../../application/errors/application-error';
import type { BillingRepositoryPort, MeterOcrPort } from '../../application/ports/billing-ports';
import type {
  GetBillingDraftUseCase,
  IssueMonthlyInvoiceUseCase,
  ListMonthlyInvoicesUseCase,
  UpdateInvoicePaymentStatusUseCase,
} from '../../application/use-cases/billing-use-cases';
import { getCurrentBillingMonth } from '../../domain/services/tenancy-turnover';
import { requireRole, type AuthenticatedRequest } from '../middlewares/auth-middleware';

export interface BillingRouterDeps {
  getBillingDraft: GetBillingDraftUseCase;
  issueMonthlyInvoice: IssueMonthlyInvoiceUseCase;
  listMonthlyInvoices: ListMonthlyInvoicesUseCase;
  updateInvoicePaymentStatus: UpdateInvoicePaymentStatusUseCase;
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

export function createBillingRouter(deps: BillingRouterDeps): Router {
  const router = Router();
  const upload = createMeterUploadMiddleware();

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
    upload.single('photo'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          throw new ApplicationError('MISSING_PHOTO', 'Vui lòng chọn ảnh đồng hồ cần tải lên.', 400);
        }
        const relMonth = path.basename(path.dirname(req.file.path));
        const filename = path.basename(req.file.path);
        const photoPath = `${relMonth}/${filename}`;
        const ocr = await deps.meterOcr.scanMeterImage(req.file.path);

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

  router.post('/billing/invoices', requireRole('LANDLORD'), async (req, res, next) => {
    try {
      const input = IssueMonthlyInvoiceSchema.parse(req.body);
      const invoice = await deps.issueMonthlyInvoice.execute(input);
      res.status(200).json({ invoice });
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

      const fullPath = path.join(UPLOADS_ROOT, month, filename);
      if (!fs.existsSync(fullPath)) {
        throw new ApplicationError('PHOTO_NOT_FOUND', 'Không tìm thấy tệp ảnh đồng hồ.', 404);
      }

      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.sendFile(fullPath);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
