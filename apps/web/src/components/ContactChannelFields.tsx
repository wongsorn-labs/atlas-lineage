import { useFieldArray, type Control, type UseFormRegister } from 'react-hook-form';
import { Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  CONTACT_CHANNELS_MAX, CONTACT_CHANNEL_TYPES, CONTACT_LABEL_MAX, CONTACT_VALUE_MAX,
} from '@wongsorn-labs/atlas-lineage-shared';
import type { ContactChannelType } from '@wongsorn-labs/atlas-lineage-shared';
import { Input } from '@/components/ui/input';
import type { FormValues } from './PersonForm';

/** What each "add" button starts with; the type can still be changed in the row. */
const ADD: { type: ContactChannelType; label: string }[] = [
  { type: 'phone', label: 'contactChannel.addPhone' },
  { type: 'email', label: 'contactChannel.addEmail' },
  { type: 'line', label: 'contactChannel.types.line' },
  { type: 'facebook', label: 'contactChannel.addSocial' },
];

const INPUT_MODE: Partial<Record<ContactChannelType, 'tel' | 'email' | 'text'>> = { phone: 'tel', whatsapp: 'tel', email: 'email', line: 'text', other: 'text' };

/** Shows what a profile link looks like. The same in every language. */
const LINK_EXAMPLE: Partial<Record<ContactChannelType, string>> = {
  facebook: 'https://www.facebook.com/…',
  instagram: 'https://www.instagram.com/…',
  x: 'https://x.com/…',
  tiktok: 'https://www.tiktok.com/@…',
  youtube: 'https://www.youtube.com/@…',
  linkedin: 'https://www.linkedin.com/in/…',
  telegram: 'https://t.me/…',
};

interface ContactChannelFieldsProps {
  control: Control<FormValues>;
  register: UseFormRegister<FormValues>;
  /** Whether the value in a row needs fixing: a social account that is not a link. */
  invalid: (index: number) => boolean;
  types: (ContactChannelType | undefined)[];
  fieldClass: string;
  selectClass: string;
}

/** Phones, emails and social accounts, one row each. A row left empty is not saved. */
export function ContactChannelFields({ control, register, invalid, types, fieldClass, selectClass }: ContactChannelFieldsProps) {
  const { t } = useTranslation();
  const { fields, append, remove } = useFieldArray({ control, name: 'contactChannels' });

  return (
    <div className="space-y-3">
      {fields.map((row, index) => {
        const type = types[index] ?? row.type;
        const name = t(`contactChannel.types.${type}`);
        return (
          <div
            key={row.id}
            role="group"
            aria-label={`${name} ${index + 1}`}
            data-testid="contact-channel-row"
            className="grid grid-cols-[1fr_1fr_2.75rem] gap-2 rounded-lg bg-muted/50 p-2"
          >
            <select className={selectClass} aria-label={t('contactChannel.type')} {...register(`contactChannels.${index}.type`)}>
              {CONTACT_CHANNEL_TYPES.map((option) => <option key={option} value={option}>{t(`contactChannel.types.${option}`)}</option>)}
            </select>
            <Input
              className={fieldClass}
              maxLength={CONTACT_LABEL_MAX}
              aria-label={t('contactChannel.label')}
              placeholder={t('contactChannel.labelPlaceholder')}
              {...register(`contactChannels.${index}.label`)}
            />
            <button
              type="button"
              onClick={() => remove(index)}
              aria-label={t('contactChannel.remove', { name })}
              className="flex items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            <Input
              className={`${fieldClass} col-span-3`}
              maxLength={CONTACT_VALUE_MAX}
              inputMode={INPUT_MODE[type] ?? 'url'}
              aria-invalid={invalid(index) || undefined}
              autoComplete="off"
              autoCapitalize="none"
              aria-label={name}
              placeholder={LINK_EXAMPLE[type] ?? t(`contactChannel.placeholders.${type}`)}
              {...register(`contactChannels.${index}.value`)}
            />
            {invalid(index) && <p role="alert" className="col-span-3 text-xs text-destructive">{t('contactChannel.linkRequired', { name })}</p>}
          </div>
        );
      })}
      {fields.length < CONTACT_CHANNELS_MAX && (
        <div className="flex flex-wrap gap-2">
          {ADD.map(({ type, label }) => (
            <button
              key={type}
              type="button"
              onClick={() => append({ type, value: '', label: '' }, { focusName: `contactChannels.${fields.length}.value` })}
              className="flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-border px-3.5 text-sm text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Plus className="size-4" aria-hidden="true" />
              {t(label)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
