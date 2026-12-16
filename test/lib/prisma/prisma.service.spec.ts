import { withDefaultConnectionLimit } from '../../../src/lib/prisma/prisma.service';

describe('withDefaultConnectionLimit', () => {
  it('limits the Prisma pool to three connections by default', () => {
    const url = new URL(
      withDefaultConnectionLimit('postgresql://localhost/app?schema=public'),
    );

    expect(url.searchParams.get('connection_limit')).toBe('3');
    expect(url.searchParams.get('schema')).toBe('public');
  });

  it('preserves an explicitly configured connection limit', () => {
    const url = new URL(
      withDefaultConnectionLimit(
        'postgresql://localhost/app?connection_limit=7',
      ),
    );

    expect(url.searchParams.get('connection_limit')).toBe('7');
  });
});
