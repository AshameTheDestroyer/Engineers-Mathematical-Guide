import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthRequest } from 'src/utils/types';
import { isObjectId } from 'src/utils/object-id';
import { ObjectId } from 'mongodb';

export type jwtPayload = { userId: string; resetPassword: boolean };

@Injectable()
export class ResetPasswordGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request: AuthRequest = context.switchToHttp().getRequest();

    const token = request.params.token;
    if (!token) {
      throw new UnauthorizedException();
    }
    try {
      const payload: jwtPayload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });

      if (payload.resetPassword !== true || !isObjectId(payload.userId)) {
        throw new UnauthorizedException();
      }

      // We're assigning the payload to the request object here
      request.userId = new ObjectId(payload.userId);
    } catch {
      throw new UnauthorizedException();
    }
    return true;
  }
}
