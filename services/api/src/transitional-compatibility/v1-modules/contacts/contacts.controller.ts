import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { IsOptional, IsString } from "class-validator";
import { Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateContactDto } from "./dto/create-contact.dto";
import { ImportContactsDto } from "./dto/import-contacts.dto";
import { UpdateContactDto } from "./dto/update-contact.dto";
import { UpsertContactDto } from "./dto/upsert-contact.dto";
import { ContactsService } from "./contacts.service";

class ListContactsQueryDto {
  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  accountId?: string;

  @IsOptional()
  @IsString()
  buyerRole?: string;

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("contacts")
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  listContacts(@Query() query: ListContactsQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.contactsService.listContacts({
      clientId: query?.clientId,
      accountId: query?.accountId,
      buyerRole: query?.buyerRole,
      q: query?.q,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined
    });
  }

  @Get(":contactId")
  getContact(@Param("contactId") contactId: string) {
    return this.contactsService.getContact(contactId);
  }

  @Post()
  createContact(@Body() dto: CreateContactDto, @RequestContext() context: TenantRequestContext) {
    return this.contactsService.createContact(dto, context);
  }

  @Post("upsert")
  upsertContact(@Body() dto: UpsertContactDto, @RequestContext() context: TenantRequestContext) {
    return this.contactsService.upsertContact(dto, context);
  }

  @Post("import")
  importContacts(@Body() dto: ImportContactsDto, @RequestContext() context: TenantRequestContext) {
    return this.contactsService.importContacts(dto, context);
  }

  @Patch(":contactId")
  updateContact(
    @Param("contactId") contactId: string,
    @Body() dto: UpdateContactDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.contactsService.updateContact(contactId, dto, context);
  }

  @Delete(":contactId")
  deleteContact(@Param("contactId") contactId: string, @RequestContext() context: TenantRequestContext) {
    return this.contactsService.deleteContact(contactId, context);
  }
}
