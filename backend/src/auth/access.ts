import { applyDecorators, ForbiddenException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthRequest } from 'src/utils/types';
import { AdminGuard } from './guards/admin.guard';
import { AuthorizedGuard } from './guards/authorized.guard';

export const Authenticated = () =>
  applyDecorators(UseGuards(AuthorizedGuard), ApiBearerAuth('JWT-auth'));

export const AdminOnly = () =>
  applyDecorators(
    UseGuards(AuthorizedGuard, AdminGuard),
    ApiBearerAuth('JWT-auth'),
  );

export function currentUserId(request: AuthRequest): string {
  return request.userId.toHexString();
}

export function assertOwner(request: AuthRequest, ownerId: string): void {
  if (currentUserId(request) !== String(ownerId)) {
    throw new ForbiddenException();
  }
}
