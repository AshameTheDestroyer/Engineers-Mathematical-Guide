import { ArgumentsHost, CallHandler, Catch, ExecutionContext, HttpException, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Observable } from 'rxjs';
import { refusalsInArabic } from './arabic';
import { rememberTitles, Titles } from './titles';

/** Sent by the Arabic dashboard to get refusals in Arabic. */
export const REFUSAL_HEADER = 'x-refusal-language';

export const wantsArabic = (request: { headers?: Record<string, any> }) => request?.headers?.[REFUSAL_HEADER] === 'ar';

@Injectable()
export class TitlesInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    if (!wantsArabic(request)) return next.handle();
    const titles: Titles = new Map();
    request.titles = titles;
    return new Observable((subscriber) => rememberTitles(titles, () => next.handle().subscribe(subscriber)));
  }
}

@Catch()
export class RefusalFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse();
    if (!wantsArabic(request) || response.headersSent) return super.catch(exception, host);
    let status = 500;
    let fields: Record<string, any> = {};
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body: any = exception.getResponse();
      fields = typeof body === 'object' ? body : { message: body };
    } else if (this.isHttpError(exception)) {
      status = exception.statusCode;
      fields = { message: exception.message };
    } else {
      Logger.error(exception);
    }
    response.status(status).json({ ...fields, statusCode: status, message: refusalsInArabic(fields.message, status, request.titles) });
  }
}
