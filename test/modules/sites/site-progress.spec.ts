import { calculateWorkProgress } from '../../../src/modules/sites/domain/site-progress';

describe('calculateWorkProgress', () => {
  it('averages latest task progress and counts completed tasks as 100%', () => {
    expect(
      calculateWorkProgress([
        { status: 'EN_COURS', progress: [{ progressPercent: 40 }] },
        { status: 'TERMINEE', progress: [{ progressPercent: 60 }] },
        { status: 'EN_ATTENTE', progress: [] },
        { status: 'ANNULEE', progress: [{ progressPercent: 90 }] },
      ]),
    ).toBe(47);
  });

  it('returns null when no task contributes to progress', () => {
    expect(
      calculateWorkProgress([
        { status: 'ANNULEE', progress: [{ progressPercent: 100 }] },
      ]),
    ).toBeNull();
    expect(calculateWorkProgress([])).toBeNull();
  });
});
