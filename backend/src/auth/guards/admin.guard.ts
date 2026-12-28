import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { UserService } from 'src/user/user.service';
import { AuthRequest, UserRole } from 'src/utils/types';

/** Must run after AuthorizedGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly userService: UserService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request: AuthRequest = context.switchToHttp().getRequest();
    const user = await this.userService.findOneById(request.userId);
    if (user.role !== UserRole.ADMIN) throw new ForbiddenException();
    return true;
  }
}
