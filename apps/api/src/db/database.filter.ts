import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import type { Response } from "express";

import { isDatabaseUnavailable } from "./unavailable.js";

@Catch()
export class DatabaseExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      response.status(status).json(typeof body === "string" ? { statusCode: status, message: body } : body);
      return;
    }
    if (isDatabaseUnavailable(exception)) {
      response.status(503).json({ statusCode: 503, message: "Database unavailable" });
      return;
    }
    response.status(500).json({ statusCode: 500, message: "Internal server error" });
  }
}
