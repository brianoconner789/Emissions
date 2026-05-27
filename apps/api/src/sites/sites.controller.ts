import { Body, Controller, Get, Post } from "@nestjs/common";
import { createSiteSchema, CreateSiteInput } from "@emissions/shared";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { SitesService } from "./sites.service";

@Controller("v1/sites")
export class SitesController {
  constructor(private readonly sitesService: SitesService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createSiteSchema)) body: CreateSiteInput,
  ) {
    return this.sitesService.create(body);
  }

  @Get()
  findAll() {
    return this.sitesService.findAll();
  }
}
