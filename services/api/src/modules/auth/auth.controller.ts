import { Body, Controller, Get, Post, Req, Res } from "@nestjs/common";
import type { Response } from "express";
import type { Request } from "express";
import { Public } from "../../common/decorators/public.decorator";
import { AuthService } from "./auth.service";
import { SessionLoginDto } from "./dto/session-login.dto";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post("login")
  async login(
    @Body() dto: SessionLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    return this.authService.login(dto, req, res);
  }

  @Get("session")
  getSession(@Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }) {
    return this.authService.getSessionEnvelope(req.authContext);
  }

  @Get("me")
  getMe(@Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } }) {
    return this.authService.getMe(req.authContext);
  }

  @Post("logout")
  async logout(
    @Req() req: Request & { authContext?: { userId: string; role: "ADMIN"; sessionId: string } },
    @Res({ passthrough: true }) res: Response
  ) {
    return this.authService.logout(req, res, req.authContext);
  }
}

