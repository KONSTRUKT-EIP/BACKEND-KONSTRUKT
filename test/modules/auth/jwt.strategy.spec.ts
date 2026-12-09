import { UserRole } from '../../../src/shared/types/roles.enum';
import { JwtStrategy } from '../../../src/modules/auth/jwt.strategy';
import { PrismaService } from '../../../src/lib/prisma/prisma.service';

describe('JwtStrategy', () => {
  it('takes organization context from the authenticated user record, not JWT claims', async () => {
    const findUnique = jest.fn().mockResolvedValue({
      organizationId: 'org-from-auth',
      role: UserRole.ADMIN_ORGANIZATION,
      isActive: true,
    });
    const strategy = new JwtStrategy({
      user: { findUnique },
    } as unknown as PrismaService);

    await expect(
      strategy.validate({
        userId: 'user-1',
        organizationId: 'org-from-token',
        role: UserRole.OWNER,
      }),
    ).resolves.toEqual({
      userId: 'user-1',
      organizationId: 'org-from-auth',
      role: UserRole.ADMIN_ORGANIZATION,
    });
  });
});
