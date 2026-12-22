import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import type { SessionResponseDTO } from '@skemic/shared';
import { isGoogleOAuthConfigured, type AuthSession } from './auth.config.js';
import { AuthGuard } from './auth.guard.js';
import { CurrentSession } from './current-user.decorator.js';

@Controller('api')
export class AuthController {
  @Get('config/auth')
  @Header('Cache-Control', 'no-store')
  getAuthConfig() {
    return {
      googleEnabled: isGoogleOAuthConfigured,
      emailPasswordEnabled: true,
    };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  getMe(@CurrentSession() session: AuthSession): SessionResponseDTO {
    return {
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image ?? null,
        emailVerified: session.user.emailVerified,
        createdAt:
          session.user.createdAt instanceof Date
            ? session.user.createdAt.toISOString()
            : String(session.user.createdAt),
      },
      session: {
        id: session.session.id,
        expiresAt:
          session.session.expiresAt instanceof Date
            ? session.session.expiresAt.toISOString()
            : String(session.session.expiresAt),
      },
    };
  }
}
