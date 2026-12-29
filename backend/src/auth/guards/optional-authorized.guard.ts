import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ObjectId } from 'mongodb';
import { isObjectId } from 'src/utils/object-id';
import { AuthRequest } from 'src/utils/types';
import { jwtPayload } from './authorized.guard';

/** Attaches the user when a valid access token is present. */
@Injectable()
export class OptionalAuthorizedGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request: AuthRequest = context.switchToHttp().getRequest();
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    if (type !== 'Bearer' || !token) return true;
    try {
      const payload: jwtPayload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });
      if (!payload.resetPassword && isObjectId(payload.userId)) {
        request.userId = new ObjectId(payload.userId);
        request.username = payload.username;
      }
    } catch {
      return true;
    }
    return true;
  }
}
