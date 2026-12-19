import { Module, type DynamicModule } from "@nestjs/common";

import { DirectoryStore } from "../directory/directory.store.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";

@Module({})
export class AuthModule {
  static register(auth: AuthService, directory: DirectoryStore): DynamicModule {
    return {
      module: AuthModule,
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: DirectoryStore, useValue: directory },
      ],
    };
  }
}
