import type { ApiErrorResponse } from '@motel/shared';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApplicationError } from '../../application/errors/application-error';
import { DomainError } from '../../domain/errors/domain-error';
import { logger } from '../../infrastructure/logger/logger';

export function notFoundHandler(req: Request, res: Response<ApiErrorResponse>): void {
  res.status(404).json({
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Không tìm thấy đường dẫn API: ${req.method} ${req.originalUrl}`,
    },
  });
}

export function globalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response<ApiErrorResponse>,
  _next: NextFunction
): void {
  if (err instanceof ApplicationError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  if (err instanceof DomainError) {
    res.status(422).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dữ liệu đầu vào không hợp lệ.',
        details: err.flatten(),
      },
    });
    return;
  }

  logger.error({ err }, 'Unhandled application error');
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Đã xảy ra lỗi hệ thống ngoài dự kiến.',
    },
  });
}
