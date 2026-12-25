import type { FieldDefinition, PersonAttributes } from '@wongsorn-labs/atlas-lineage-shared';

type CarriedField = Pick<FieldDefinition, 'key' | 'label' | 'category' | 'valueType' | 'visibility'>;

export interface CarriedAttributes {
  /** The person's values under the keys of the tree they are moving to. */
  attributes: PersonAttributes;
  /** Fields to define there first, because it has none that fits. */
  create: CarriedField[];
}

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Fits a person's custom field values to another tree's fields, so that a move keeps them
 * all. A value goes to the field with the same key or the same label and category, unless
 * that field holds another type of value or is open to viewers while this one is not. A
 * value left over from a deleted field, which nobody could see, is dropped.
 */
export function carryAttributes(
  attributes: PersonAttributes,
  from: CarriedField[],
  to: CarriedField[],
  newKey: () => string,
): CarriedAttributes {
  const carried: PersonAttributes = {};
  const create: CarriedField[] = [];
  const fields = from.filter(({ key }) => attributes[key] != null && attributes[key] !== '');
  for (const field of fields) {
    const fits = (other: CarriedField) =>
      other.valueType === field.valueType
      && !(field.visibility === 'restricted' && other.visibility !== 'restricted')
      && !(other.key in carried);
    let target = to.find((other) => other.key === field.key && fits(other))
      ?? to.find((other) => sameText(other.label, field.label) && sameText(other.category, field.category) && fits(other));
    if (!target) {
      const taken = [...to, ...create].some((other) => other.key === field.key);
      const { label, category, valueType, visibility } = field;
      target = { key: taken ? newKey() : field.key, label, category, valueType, visibility };
      create.push(target);
    }
    carried[target.key] = attributes[field.key];
  }
  return { attributes: carried, create };
}
