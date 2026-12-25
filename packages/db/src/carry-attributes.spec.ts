import { carryAttributes } from './carry-attributes';

const field = (key: string, extra: object = {}) =>
  ({ key, label: key, category: 'general', valueType: 'text' as const, visibility: 'members' as const, ...extra });
const newKey = () => 'f_new';

describe('carryAttributes', () => {
  it('defines a field the destination lacks, only if the person has a value for it', () => {
    const work = field('work');
    expect(carryAttributes({ work: 'Siam Bank', food: '' }, [work, field('food'), field('pet')], [], newKey)).toEqual({
      attributes: { work: 'Siam Bank' },
      create: [work],
    });
  });

  it('uses the field with the same key, or else the same label and category', () => {
    const from = [field('work'), field('f_1', { label: 'Hobby' })];
    const to = [field('work', { label: 'Job' }), field('f_9', { label: ' hobby' })];
    expect(carryAttributes({ work: 'Bank', f_1: 'Chess' }, from, to, newKey)).toEqual({
      attributes: { work: 'Bank', f_9: 'Chess' },
      create: [],
    });
  });

  it('makes a separate field when the one with this key holds another type of value', () => {
    const result = carryAttributes({ age: 'about forty' }, [field('age')], [field('age', { valueType: 'number' })], newKey);
    expect(result).toEqual({ attributes: { f_new: 'about forty' }, create: [field('f_new', { label: 'age' })] });
  });

  it('never puts a restricted value in a field viewers can read', () => {
    const secret = field('note', { visibility: 'restricted' });
    const result = carryAttributes({ note: 'private' }, [secret], [field('note')], newKey);
    expect(result.attributes).toEqual({ f_new: 'private' });
    expect(result.create).toEqual([field('f_new', { label: 'note', visibility: 'restricted' })]);
  });
});
