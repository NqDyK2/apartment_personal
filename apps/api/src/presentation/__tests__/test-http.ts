import { Socket } from 'node:net';
import http from 'node:http';
import type { Express } from 'express';

export interface TestHttpRequestOptions {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}

export interface TestHttpResponse<T = unknown> {
  status: number;
  headers: http.OutgoingHttpHeaders;
  text: string;
  body: T;
}

/**
 * Invokes an Express application directly in-memory without binding a TCP port.
 * Ensures 100% deterministic API integration testing inside network-isolated sandboxes.
 */
export async function invokeExpressApp<T = Record<string, unknown>>(
  app: Express,
  options: TestHttpRequestOptions
): Promise<TestHttpResponse<T>> {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    const req = new http.IncomingMessage(socket);
    req.method = (options.method || 'GET').toUpperCase();
    req.url = options.url;

    const rawBody =
      options.body !== undefined
        ? typeof options.body === 'string'
          ? options.body
          : JSON.stringify(options.body)
        : null;

    const headers: Record<string, string> = { ...(options.headers || {}) };
    if (rawBody !== null && !headers['content-type']) {
      headers['content-type'] = 'application/json';
    }
    if (rawBody !== null) {
      headers['content-length'] = String(Buffer.byteLength(rawBody, 'utf8'));
    }
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];

    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);

    res.write = ((chunk: unknown, encoding?: BufferEncoding, cb?: (error?: Error | null) => void) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding));
      }
      return originalWrite(chunk as never, encoding as never, cb as never);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, encoding?: BufferEncoding, cb?: () => void) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding));
      }
      const result = originalEnd(chunk as never, encoding as never, cb as never);
      const fullBuffer = Buffer.concat(chunks);
      // Strip raw HTTP header prefix written to ServerResponse internal buffer if present
      const rawOutput = fullBuffer.toString('utf8');
      const headerSplitIdx = rawOutput.indexOf('\r\n\r\n');
      const text = headerSplitIdx >= 0 ? rawOutput.slice(headerSplitIdx + 4) : rawOutput;

      let parsedBody: unknown = text;
      try {
        parsedBody = text ? JSON.parse(text) : null;
      } catch {
        // Keep raw text when response is not JSON
      }

      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        text,
        body: parsedBody as T,
      });
      return result;
    }) as typeof res.end;

    try {
      app(req, res);
      if (rawBody !== null) {
        req.push(Buffer.from(rawBody, 'utf8'));
      }
      req.push(null);
    } catch (err) {
      reject(err);
    }
  });
}
