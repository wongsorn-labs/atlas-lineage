import { ageOf } from './age';

const today = new Date(2026, 11, 25);
const dates = (birth: (number | null)[], death: (number | null)[] = []) => ({
  birthYear: birth[0] ?? null, birthMonth: birth[1] ?? null, birthDay: birth[2] ?? null,
  deathYear: death[0] ?? null, deathMonth: death[1] ?? null, deathDay: death[2] ?? null,
});

describe('ageOf', () => {
  it('counts a birthday only once it has come', () => {
    expect(ageOf(dates([1990, 12, 25]), today)).toEqual({ years: 36, approximate: false });
    expect(ageOf(dates([1990, 12, 26]), today)).toEqual({ years: 35, approximate: false });
  });

  it('is approximate when the dates leave the birthday open', () => {
    expect(ageOf(dates([1990]), today)).toEqual({ years: 36, approximate: true });
    expect(ageOf(dates([1990, 12]), today)).toEqual({ years: 36, approximate: true });
    expect(ageOf(dates([1990, 5]), today)).toEqual({ years: 36, approximate: false });
  });

  it('gives the age at death for someone who has died', () => {
    expect(ageOf(dates([1938, 6, 1], [2015, 3, 9]), today)).toEqual({ years: 76, approximate: false });
    expect(ageOf(dates([1938, 6, 1], [2015]), today)).toEqual({ years: 77, approximate: true });
  });

  it('gives nothing without a birth year, or for an age that cannot be right', () => {
    expect(ageOf(dates([]), today)).toBeNull();
    expect(ageOf(dates([1850]), today)).toBeNull();
    expect(ageOf(dates([2030]), today)).toBeNull();
  });
});
