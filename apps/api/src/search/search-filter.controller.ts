import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
} from "@nestjs/common";
import { searchFilterWriteSchema } from "@qamelot/contracts";

import { AuthService } from "../auth/auth.service.js";
import { requireSession } from "../auth/session.js";
import { SearchFilterStore } from "./search-filter.store.js";

@Controller("search-filters")
export class SearchFilterController {
  constructor(
    private readonly auth: AuthService,
    private readonly filters: SearchFilterStore,
  ) {}

  @Post()
  async create(@Headers("cookie") cookie: string | undefined, @Body() body: unknown) {
    const session = await requireSession(this.auth, cookie);
    const parsed = searchFilterWriteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException("Invalid request");
    }
    if (parsed.data.scope === "logs" && !session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    return this.filters.create(session.userId, parsed.data);
  }

  @Get(":id")
  async get(@Headers("cookie") cookie: string | undefined, @Param("id") id: string) {
    const session = await requireSession(this.auth, cookie);
    const filter = await this.filters.get(id);
    if (!filter) {
      throw new NotFoundException("Filter not found");
    }
    if (filter.scope === "logs" && !session.user.access.globalAdmin) {
      throw new ForbiddenException("Global admin only");
    }
    return filter;
  }
}
