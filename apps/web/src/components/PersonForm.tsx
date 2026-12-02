import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Camera, Trash2, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { FieldDefinition, Gender, Person } from '@wongsorn-labs/atlas-lineage-shared';
import { toBuddhistYear, toGregorianYear } from '@/lib/formatPartialDate';
import { PhotoCropper } from './PhotoCropper';

const GENDERS: Gender[] = ['male', 'female', 'unspecified'];

const toNum = (v: unknown) => (v === '' || v == null ? undefined : Number(v));
const toUndefIfEmpty = (v: unknown) => (v === '' || v == null ? undefined : v);

const schema = z.object({
  nickname: z.string().trim().min(1, 'Nickname is required'),
  name: z.string().optional(),
  attributes: z.record(z.string(), z.string().nullable()).optional(),
  gender: z.enum(['male', 'female', 'unspecified']).nullable().optional(),
  birthYear: z.preprocess(toNum, z.number().int().positive().nullable().optional()),
  birthMonth: z.preprocess(toNum, z.number().int().min(1).max(12).nullable().optional()),
  birthDay: z.preprocess(toNum, z.number().int().min(1).max(31).nullable().optional()),
  birthTime: z.preprocess(toUndefIfEmpty, z.string().optional()),
  deathYear: z.preprocess(toNum, z.number().int().positive().nullable().optional()),
  deathMonth: z.preprocess(toNum, z.number().int().min(1).max(12).nullable().optional()),
  deathDay: z.preprocess(toNum, z.number().int().min(1).max(31).nullable().optional()),
  deathTime: z.preprocess(toUndefIfEmpty, z.string().optional()),
  birthLat: z.preprocess(toNum, z.number().min(-90).max(90).nullable().optional()),
  birthLng: z.preprocess(toNum, z.number().min(-180).max(180).nullable().optional()),
  birthPlace: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface PersonFormProps {
  initial?: Person;
  fieldDefinitions?: FieldDefinition[];
  onSubmit: (values: FormValues & { photo: string | null }) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export function PersonForm({ initial, fieldDefinitions = [], onSubmit, onCancel, isLoading }: PersonFormProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const displayYear = (y: number | null | undefined) => (y == null ? undefined : buddhistEra ? toBuddhistYear(y) : y);
  const [hasDeathYear, setHasDeathYear] = useState(initial?.deathYear != null);
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null);
  const [pendingSrc, setPendingSrc] = useState<string | null>(null);
  const { register, handleSubmit, setValue, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial
      ? {
          nickname: initial.nickname ?? initial.name,
          name: initial.name,
          attributes: Object.fromEntries(
            Object.entries(initial.attributes ?? {}).map(([k, v]) => [k, v == null ? null : String(v)]),
          ),
          gender: initial.gender ?? 'unspecified',
          birthYear: displayYear(initial.birthYear),
          birthMonth: initial.birthMonth ?? undefined,
          birthDay: initial.birthDay ?? undefined,
          birthTime: initial.birthTime?.slice(0, 5) ?? '',
          deathYear: displayYear(initial.deathYear),
          deathMonth: initial.deathMonth ?? undefined,
          deathDay: initial.deathDay ?? undefined,
          deathTime: initial.deathTime?.slice(0, 5) ?? '',
          birthLat: initial.birthLat ?? undefined,
          birthLng: initial.birthLng ?? undefined,
          birthPlace: initial.birthPlace ?? '',
          notes: initial.notes ?? '',
        }
      : { gender: 'unspecified' },
  });

  const handleFormSubmit = (values: FormValues) => {
    const converted = buddhistEra
      ? {
          ...values,
          birthYear: values.birthYear != null ? toGregorianYear(values.birthYear) : values.birthYear,
          deathYear: values.deathYear != null ? toGregorianYear(values.deathYear) : values.deathYear,
        }
      : values;
    onSubmit({ ...converted, photo });
  };

  const handleFileChosen = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPendingSrc(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="min-w-0 space-y-3">
      <div>
        <Label htmlFor="nickname">{t('person.nickname')} *</Label>
        <Input id="nickname" data-testid="nickname-input" {...register('nickname')} placeholder={t('person.nicknamePlaceholder')} />
        {errors.nickname && <p className="text-xs text-red-500 mt-1">{errors.nickname.message}</p>}
      </div>

      <div className="space-y-2">
        <Label>{t('photo.label')}</Label>
        {pendingSrc ? (
          <PhotoCropper
            key={pendingSrc}
            src={pendingSrc}
            onConfirm={(dataUrl) => {
              setPhoto(dataUrl);
              setPendingSrc(null);
            }}
            onCancel={() => setPendingSrc(null)}
          />
        ) : (
          <div className="flex items-center gap-3">
            <div className="relative size-16 shrink-0">
              {photo ? (
                <img src={photo} alt="" data-testid="photo-preview" className="size-16 rounded-full object-cover" />
              ) : (
                <span className="flex size-16 items-center justify-center rounded-full bg-(--muted) text-muted-foreground" aria-hidden="true">
                  <User className="size-7" />
                </span>
              )}
              <label
                htmlFor="photo-file"
                aria-label={t('photo.choose')}
                title={t('photo.choose')}
                className="absolute -bottom-0.5 -right-0.5 flex size-7 cursor-pointer items-center justify-center rounded-full border border-(--border) bg-(--card) text-foreground shadow-sm transition-transform hover:bg-(--muted) active:scale-95 focus-within:ring-[3px] focus-within:ring-ring/50"
              >
                <Camera className="size-3.5" aria-hidden="true" />
                <input
                  id="photo-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  data-testid="photo-input"
                  className="sr-only"
                  onChange={(e) => {
                    handleFileChosen(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {photo && (
              <button
                type="button"
                data-testid="photo-remove"
                aria-label={t('photo.remove')}
                title={t('photo.remove')}
                className="flex size-8 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-(--muted) focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none"
                onClick={() => setPhoto(null)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      <div>
        <Label htmlFor="name">{t('person.name')}</Label>
        <Input id="name" data-testid="name-input" {...register('name')} placeholder={t('person.namePlaceholder')} />
      </div>

      <div>
        <Label>{t('person.gender')}</Label>
        <Controller
          name="gender"
          control={control}
          render={({ field }) => (
            <Select onValueChange={field.onChange} value={field.value ?? 'unspecified'}>
              <SelectTrigger data-testid="gender-select">
                <SelectValue placeholder={t('person.gender')}>
                  {(value: Gender | null) => t(`person.genders.${value ?? 'unspecified'}`)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {GENDERS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {t(`person.genders.${g}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>

      <div>
        <Label htmlFor="birthYear">{t('person.birthYear')} {buddhistEra && '(พ.ศ.)'}</Label>
        <div className="grid min-w-0 grid-cols-[repeat(4,minmax(0,1fr))] gap-2">
          <Input id="birthYear" data-testid="birth-year-input" type="number" {...register('birthYear')} placeholder={buddhistEra ? '2443' : '1900'} />
          <Input data-testid="birth-month-input" type="number" min={1} max={12} {...register('birthMonth')} placeholder={t('person.month')} />
          <Input data-testid="birth-day-input" type="number" min={1} max={31} {...register('birthDay')} placeholder={t('person.day')} />
          <Input data-testid="birth-time-input" type="time" {...register('birthTime')} />
        </div>
        {errors.birthYear && <p className="text-xs text-red-500 mt-1">{t('person.birthYearRequired')}</p>}
      </div>

      <div>
        <div className="flex h-5 items-center gap-2">
          <Checkbox
            id="hasDeathYear"
            data-testid="has-death-year-checkbox"
            checked={hasDeathYear}
            onCheckedChange={(checked) => {
              const isChecked = checked === true;
              setHasDeathYear(isChecked);
              if (!isChecked) {
                setValue('deathYear', undefined);
                setValue('deathMonth', undefined);
                setValue('deathDay', undefined);
                setValue('deathTime', '');
              }
            }}
          />
          <Label htmlFor="hasDeathYear" className="mb-0 cursor-pointer">{t('person.deathYear')} {buddhistEra && '(พ.ศ.)'}</Label>
        </div>
        {hasDeathYear && (
          <div className="grid min-w-0 grid-cols-[repeat(4,minmax(0,1fr))] gap-2 mt-1.5">
            <Input id="deathYear" data-testid="death-year-input" type="number" {...register('deathYear')} placeholder={buddhistEra ? '2523' : '1980'} />
            <Input data-testid="death-month-input" type="number" min={1} max={12} {...register('deathMonth')} placeholder={t('person.month')} />
            <Input data-testid="death-day-input" type="number" min={1} max={31} {...register('deathDay')} placeholder={t('person.day')} />
            <Input data-testid="death-time-input" type="time" {...register('deathTime')} />
          </div>
        )}
      </div>

      <div className="grid min-w-0 grid-cols-2 gap-3">
        <div>
          <Label htmlFor="birthLat">{t('person.latitude')}</Label>
          <Input id="birthLat" data-testid="birth-lat-input" type="number" step="any" {...register('birthLat')} placeholder="48.8566" />
          {errors.birthLat && <p className="text-xs text-red-500 mt-1">{errors.birthLat.message}</p>}
        </div>
        <div>
          <Label htmlFor="birthLng">{t('person.longitude')}</Label>
          <Input id="birthLng" data-testid="birth-lng-input" type="number" step="any" {...register('birthLng')} placeholder="2.3522" />
          {errors.birthLng && <p className="text-xs text-red-500 mt-1">{errors.birthLng.message}</p>}
        </div>
      </div>

      {fieldDefinitions.length > 0 && (
        <div className="space-y-3 rounded-lg border border-(--border) p-3" data-testid="attribute-fields">
          {fieldDefinitions.map((def) => (
            <div key={def.key}>
              <Label htmlFor={`attr-${def.key}`}>
                {def.label} <span className="text-xs text-(--text-muted)">({def.category})</span>
              </Label>
              {def.valueType === 'longtext' ? (
                <Textarea id={`attr-${def.key}`} rows={2} {...register(`attributes.${def.key}`)} />
              ) : (
                <Input
                  id={`attr-${def.key}`}
                  type={def.valueType === 'number' ? 'number' : 'text'}
                  placeholder={def.valueType === 'date' ? 'YYYY หรือ YYYY-MM-DD' : undefined}
                  {...register(`attributes.${def.key}`)}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <div>
        <Label htmlFor="birthPlace">{t('person.birthPlace')}</Label>
        <Input id="birthPlace" data-testid="birth-place-input" {...register('birthPlace')} placeholder="Paris, France" />
      </div>

      <div>
        <Label htmlFor="notes">{t('person.notes')}</Label>
        <Textarea id="notes" data-testid="notes-input" {...register('notes')} placeholder="Additional details…" rows={3} />
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 bg-popover px-4 pt-2 pb-3">
        <Button type="submit" disabled={isLoading} className="flex-1">
          {isLoading ? t('saving') : initial ? t('person.updateButton') : t('person.addButton')}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('person.cancel')}
        </Button>
      </div>
    </form>
  );
}
