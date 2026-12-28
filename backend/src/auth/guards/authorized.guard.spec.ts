import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ObjectId } from 'mongodb';
import { assertOwner } from '../access';
import { AuthorizedGuard } from './authorized.guard';
import { ResetPasswordGuard } from './resetPassword.guard';

describe('Auth guards', () => {
  const secret = 'test-secret';
  const jwt = new JwtService({ secret });
  const config: any = { get: () => secret };
  const userId = new ObjectId().toHexString();
  const context = (request: any): any => ({
    switchToHttp: () => ({ getRequest: () => request }),
  });

  it('accepts a Bearer access token', async () => {
    const token = await jwt.signAsync({ userId, username: 'tester' });
    const request: any = { headers: { authorization: `Bearer ${token}` } };
    await expect(new AuthorizedGuard(jwt, config).canActivate(context(request))).resolves.toBe(true);
    expect(request.userId.toHexString()).toBe(userId);
  });

  it('rejects a missing token and a reset token', async () => {
    const guard = new AuthorizedGuard(jwt, config);
    await expect(guard.canActivate(context({ headers: {} }))).rejects.toThrow(UnauthorizedException);
    const token = await jwt.signAsync({ userId, resetPassword: true });
    await expect(
      guard.canActivate(context({ headers: { authorization: `Bearer ${token}` } })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('accepts only reset tokens on the reset route', async () => {
    const guard = new ResetPasswordGuard(jwt, config);
    const reset = await jwt.signAsync({ userId, resetPassword: true });
    await expect(guard.canActivate(context({ params: { token: reset } }))).resolves.toBe(true);
    const access = await jwt.signAsync({ userId, username: 'tester' });
    await expect(guard.canActivate(context({ params: { token: access } }))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('allows only the owner', () => {
    const request: any = { userId: new ObjectId(userId) };
    expect(() => assertOwner(request, userId)).not.toThrow();
    expect(() => assertOwner(request, new ObjectId().toHexString())).toThrow(ForbiddenException);
  });
});
