import { Module, type DynamicModule } from "@nestjs/common";

import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";

@Module({})
export class AuthModule {
  static register(auth: AuthService): DynamicModule {
    return {
      module: AuthModule,
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: auth }],
    };
  }
}
