import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { Query } from "@nestjs/common";
import { IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateAccountDto } from "./dto/create-account.dto";
import { ImportAccountsDto } from "./dto/import-accounts.dto";
import { UpsertAccountDto } from "./dto/upsert-account.dto";
import { UpdateAccountDto } from "./dto/update-account.dto";
import { AccountsService } from "./accounts.service";

class ListAccountsQueryDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  geography?: string;

  @IsOptional()
  @IsString()
  fitStatus?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("accounts")
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  listAccounts(@Query() query: ListAccountsQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.accountsService.listAccounts({
      clientId: query?.clientId,
      q: query?.q,
      geography: query?.geography,
      fitStatus: query?.fitStatus,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined
    });
  }

  @Get(":accountId")
  getAccount(@Param("accountId") accountId: string) {
    return this.accountsService.getAccount(accountId);
  }

  @Post()
  createAccount(@Body() dto: CreateAccountDto, @RequestContext() context: TenantRequestContext) {
    return this.accountsService.createAccount(dto, context);
  }

  @Post("upsert")
  upsertAccount(@Body() dto: UpsertAccountDto, @RequestContext() context: TenantRequestContext) {
    return this.accountsService.upsertAccount(dto, context);
  }

  @Post("import")
  importAccounts(@Body() dto: ImportAccountsDto, @RequestContext() context: TenantRequestContext) {
    return this.accountsService.importAccounts(dto, context);
  }

  @Patch(":accountId")
  updateAccount(
    @Param("accountId") accountId: string,
    @Body() dto: UpdateAccountDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.accountsService.updateAccount(accountId, dto, context);
  }

  @Delete(":accountId")
  deleteAccount(@Param("accountId") accountId: string, @RequestContext() context: TenantRequestContext) {
    return this.accountsService.deleteAccount(accountId, context);
  }
}
