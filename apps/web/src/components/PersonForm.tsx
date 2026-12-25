import { useId, useRef, useState, type ReactNode } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Camera, ChevronDown, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  CONTACT_CHANNELS_MAX, CONTACT_CHANNEL_TYPES, CONTACT_LABEL_MAX, CONTACT_VALUE_MAX, JOB_TITLE_MAX, PERIOD_MAX_YEAR, PERIOD_MIN_YEAR,
  hasRequiredLink,
} from '@wongsorn-labs/atlas-lineage-shared';
import type { ContactChannel, FieldDefinition, Gender, Person } from '@wongsorn-labs/atlas-lineage-shared';
import { toBuddhistYear, toGregorianYear } from '@/lib/formatPartialDate';
import { THAI_PROVINCES, findThaiProvince, pinForBirthPlace } from '@wongsorn-labs/atlas-lineage-shared';
import { cn } from '@/lib/utils';
import { ContactChannelFields } from './ContactChannelFields';
import { PhotoCropper } from './PhotoCropper';

const GENDERS: Gender[] = ['male', 'female', 'unspecified'];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

// An emptied field is null, so an update clears it; undefined would leave the old value.
const toNum = (v: unknown) => (v === '' || v === null ? null : v === undefined ? undefined : Number(v));
const toNullIfEmpty = (v: unknown) => (v === '' ? null : v);

// Messages are looked up by field when shown, so they follow the app's language.
const schema = z.object({
  nickname: z.string().trim().min(1),
  name: z.string().optional(),
  attributes: z.record(z.string(), z.string().nullable()).optional(),
  jobTitle: z.string().trim().max(JOB_TITLE_MAX).optional(),
  contactChannels: z.array(z.object({
    type: z.enum(CONTACT_CHANNEL_TYPES),
    value: z.string().trim().max(CONTACT_VALUE_MAX),
    label: z.string().trim().max(CONTACT_LABEL_MAX),
  }).refine((c) => c.value === '' || hasRequiredLink(c), { path: ['value'] })).max(CONTACT_CHANNELS_MAX),
  gender: z.enum(['male', 'female', 'unspecified']).nullable().optional(),
  birthYear: z.preprocess(toNum, z.number().int().positive().nullable().optional()),
  birthMonth: z.preprocess(toNum, z.number().int().min(1).max(12).nullable().optional()),
  birthDay: z.preprocess(toNum, z.number().int().min(1).max(31).nullable().optional()),
  birthTime: z.preprocess(toNullIfEmpty, z.string().nullable().optional()),
  deathYear: z.preprocess(toNum, z.number().int().positive().nullable().optional()),
  deathMonth: z.preprocess(toNum, z.number().int().min(1).max(12).nullable().optional()),
  deathDay: z.preprocess(toNum, z.number().int().min(1).max(31).nullable().optional()),
  deathTime: z.preprocess(toNullIfEmpty, z.string().nullable().optional()),
  birthLat: z.preprocess(toNum, z.number().min(-90).max(90).nullable().optional()),
  birthLng: z.preprocess(toNum, z.number().min(-180).max(180).nullable().optional()),
  birthPlace: z.string().optional(),
  notes: z.string().optional(),
});

export type FormValues = z.infer<typeof schema>;
export type PersonFormValues = Omit<FormValues, 'contactChannels'> & { contactChannels: ContactChannel[]; photo: string | null };

/** The group a new person is known through, and since which (Gregorian) year. */
export interface KnownThrough {
  groupName: string;
  fromYear: number;
}

interface PersonFormProps {
  initial?: Person;
  fieldDefinitions?: FieldDefinition[];
  /** The tree's groups. When given, the form also asks how you know the person. */
  groupNames?: string[];
  /** A rejected promise keeps the form open with a "could not save" message. */
  onSubmit: (values: PersonFormValues, known: KnownThrough | null) => void | Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

function ErrorText({ children }: { children: ReactNode }) {
  return <p role="alert" className="mt-1 text-xs text-destructive">{children}</p>;
}

/** An optional part of the form. It opens by itself when something inside needs fixing. */
function Fold({ title, hint, defaultOpen, hasError, children }: {
  title: string;
  hint?: string;
  defaultOpen: boolean;
  hasError?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const shown = open || Boolean(hasError);
  return (
    <section className="border-t border-border">
      <button
        type="button"
        aria-expanded={shown}
        aria-controls={id}
        onClick={() => setOpen(!shown)}
        className="flex min-h-12 w-full items-center gap-2 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="shrink-0 text-sm font-semibold">{title}</span>
        <span className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground">{shown ? '' : hint}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', shown && 'rotate-180')} aria-hidden="true" />
      </button>
      {/* Hidden, not unmounted: values typed here must survive closing the section. */}
      <div id={id} hidden={!shown} className="space-y-3 pb-4">{children}</div>
    </section>
  );
}

const FIELD = 'h-11 md:h-9';
const NATIVE_SELECT = `${FIELD} w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm`;

export function PersonForm({ initial, fieldDefinitions = [], groupNames, onSubmit, onCancel, isLoading }: PersonFormProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const displayYear = (y: number | null | undefined) => (y == null ? undefined : buddhistEra ? toBuddhistYear(y) : y);
  const [hasDeathYear, setHasDeathYear] = useState(initial?.deathYear != null);
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null);
  const [pendingSrc, setPendingSrc] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [group, setGroup] = useState<string | null>(null);
  const [newGroup, setNewGroup] = useState(false);
  const [knownYear, setKnownYear] = useState('');
  const [knownError, setKnownError] = useState(false);
  const { register, handleSubmit, setValue, watch, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial
      ? {
          nickname: initial.nickname ?? initial.name,
          name: initial.name,
          attributes: Object.fromEntries(
            Object.entries(initial.attributes ?? {}).map(([k, v]) => [k, v == null ? null : String(v)]),
          ),
          jobTitle: initial.jobTitle ?? '',
          contactChannels: (initial.contactChannels ?? []).map((c) => ({ ...c, label: c.label ?? '' })),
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
      : { gender: 'unspecified', contactChannels: [] },
  });

  const [birthPlace, birthLat, birthLng] = watch(['birthPlace', 'birthLat', 'birthLng']);
  const province = findThaiProvince(birthPlace ?? '');
  const pinnedAt = (p: typeof province) => p != null && Number(birthLat) === p.lat && Number(birthLng) === p.lng;

  const handlePlaceChange = (text: string) => {
    const pin = pinForBirthPlace(text, birthPlace ?? '', { birthLat: Number(birthLat), birthLng: Number(birthLng) });
    if (!pin) return;
    setValue('birthLat', pin.birthLat);
    setValue('birthLng', pin.birthLng);
  };

  const minYear = buddhistEra ? toBuddhistYear(PERIOD_MIN_YEAR) : PERIOD_MIN_YEAR;
  const maxYear = buddhistEra ? toBuddhistYear(PERIOD_MAX_YEAR) : PERIOD_MAX_YEAR;

  const readKnown = (): KnownThrough | null | 'invalid' => {
    if (group == null) return null;
    const year = Number(knownYear);
    if (!group.trim() || !Number.isInteger(year) || year < minYear || year > maxYear) return 'invalid';
    return { groupName: group.trim(), fromYear: buddhistEra ? toGregorianYear(year) : year };
  };

  const handleFormSubmit = async (values: FormValues) => {
    const known = readKnown();
    setKnownError(known === 'invalid');
    if (known === 'invalid') return;
    const converted = buddhistEra
      ? {
          ...values,
          birthYear: values.birthYear != null ? toGregorianYear(values.birthYear) : values.birthYear,
          deathYear: values.deathYear != null ? toGregorianYear(values.deathYear) : values.deathYear,
        }
      : values;
    const contactChannels = values.contactChannels
      .filter((c) => c.value !== '')
      .map((c) => ({ ...c, label: c.label || null }));
    setSaveFailed(false);
    try {
      await onSubmit({ ...converted, contactChannels, photo }, known);
    } catch {
      setSaveFailed(true);
    }
  };

  const handleFileChosen = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPendingSrc(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const pickGroup = (name: string | null, isNew = false) => {
    setGroup(name);
    setNewGroup(isNew);
    setKnownError(false);
  };

  const monthName = (month: number) =>
    new Date(2000, month - 1, 1).toLocaleDateString(i18n.language, { month: 'long' });

  const dateFields = (kind: 'birth' | 'death') => {
    const bad = errors[`${kind}Year`] || errors[`${kind}Month`] || errors[`${kind}Day`];
    return (
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium leading-none">{t(`person.${kind}Date`)}</legend>
        <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
          <Input data-testid={`${kind}-day-input`} type="number" inputMode="numeric" min={1} max={31} className={FIELD} aria-label={t('person.dayPlaceholder')} placeholder={t('person.dayPlaceholder')} {...register(`${kind}Day`)} />
          <select data-testid={`${kind}-month-input`} className={NATIVE_SELECT} aria-label={t('person.monthPlaceholder')} {...register(`${kind}Month`)}>
            <option value="">{t('person.monthPlaceholder')}</option>
            {MONTHS.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </select>
          <Input data-testid={`${kind}-year-input`} type="number" inputMode="numeric" className={FIELD} aria-label={t('person.yearPlaceholder')} placeholder={t('person.yearPlaceholder')} {...register(`${kind}Year`)} />
        </div>
        {bad && <ErrorText>{t('person.dateInvalid')}</ErrorText>}
        <label className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
          {t(`person.${kind}Time`)}
          <Input data-testid={`${kind}-time-input`} type="time" className={cn(FIELD, 'w-36 text-foreground')} {...register(`${kind}Time`)} />
        </label>
      </fieldset>
    );
  };

  const lifeError = ['birthYear', 'birthMonth', 'birthDay', 'deathYear', 'deathMonth', 'deathDay', 'birthLat', 'birthLng'].some((k) => k in errors);
  const coordinatesError = Boolean(errors.birthLat || errors.birthLng);
  const hasFieldValue = Object.values(initial?.attributes ?? {}).some((v) => v != null && v !== '');

  return (
    // noValidate: a browser message on a field inside a closed section could not be shown.
    <form noValidate onSubmit={handleSubmit(handleFormSubmit)}>
      {pendingSrc && (
        <div className="pb-4">
          <PhotoCropper
            key={pendingSrc}
            src={pendingSrc}
            onConfirm={(dataUrl) => {
              setPhoto(dataUrl);
              setPendingSrc(null);
            }}
            onCancel={() => setPendingSrc(null)}
          />
        </div>
      )}

      <div className="flex items-start gap-4 pb-4">
        <div className="shrink-0 text-center">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            aria-label={photo ? t('photo.change') : t('photo.add')}
            className="flex size-20 flex-col items-center justify-center gap-1 overflow-hidden rounded-full bg-muted text-xs text-secondary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {photo ? (
              <img src={photo} alt="" data-testid="photo-preview" className="size-full object-cover" />
            ) : (
              <>
                <Camera className="size-5" aria-hidden="true" />
                {t('photo.add')}
              </>
            )}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            data-testid="photo-input"
            aria-label={t('photo.label')}
            className="hidden"
            onChange={(e) => {
              handleFileChosen(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {photo && (
            <button type="button" data-testid="photo-remove" className="min-h-10 px-2 text-xs text-destructive" onClick={() => setPhoto(null)}>
              {t('photo.remove')}
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1 pt-2">
          <Label htmlFor="nickname">{t('person.nickname')} *</Label>
          <Input
            id="nickname"
            data-testid="nickname-input"
            className={FIELD}
            aria-invalid={errors.nickname ? true : undefined}
            {...register('nickname')}
            placeholder={t('person.nicknamePlaceholder')}
          />
          {errors.nickname && <ErrorText>{t('person.nicknameRequired')}</ErrorText>}
        </div>
      </div>

      {groupNames && (
        <div className="pb-4" role="group" aria-labelledby="known-through" data-testid="known-through">
          <p id="known-through" className="pb-2 text-sm font-medium">{t('person.known')}</p>
          <div className="flex flex-wrap gap-2">
            {groupNames.map((name) => {
              const on = !newGroup && group === name;
              return (
                <button key={name} type="button" aria-pressed={on} onClick={() => pickGroup(on ? null : name)} className={cn('min-h-10 rounded-full border px-3.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50', on ? 'border-transparent bg-primary text-primary-foreground' : 'border-border hover:bg-muted')}>
                  {name}
                </button>
              );
            })}
            <button type="button" aria-pressed={newGroup} onClick={() => (newGroup ? pickGroup(null) : pickGroup('', true))} className={cn('min-h-10 rounded-full border border-dashed px-3.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50', newGroup ? 'border-primary text-primary' : 'border-border text-muted-foreground hover:bg-muted')}>
              + {t('person.knownNew')}
            </button>
          </div>
          {group != null && (
            <div className="flex flex-wrap items-end gap-2 pt-3">
              {newGroup && (
                <Input data-testid="known-group-input" className={cn(FIELD, 'min-w-40 flex-1')} aria-label={t('person.knownNew')} placeholder={t('person.knownNewPlaceholder')} value={group} onChange={(e) => setGroup(e.target.value)} />
              )}
              <label className="flex items-center gap-3 text-sm">
                {t('person.knownFrom')}
                <Input data-testid="known-year-input" type="number" inputMode="numeric" className={cn(FIELD, 'w-24')} placeholder={String(displayYear(new Date().getFullYear()))} value={knownYear} onChange={(e) => setKnownYear(e.target.value)} />
              </label>
            </div>
          )}
          {knownError && <ErrorText>{t('person.knownInvalid', { min: minYear, max: maxYear })}</ErrorText>}
        </div>
      )}

      <Fold
        title={t('person.foldContact')}
        hint={t('person.foldContactHint')}
        defaultOpen={Boolean(initial && (initial.jobTitle || initial.contactChannels?.length))}
        hasError={Boolean(errors.jobTitle || errors.contactChannels)}
      >
        <div>
          <Label htmlFor="jobTitle">{t('person.jobTitle')}</Label>
          <Input id="jobTitle" data-testid="job-title-input" className={FIELD} maxLength={JOB_TITLE_MAX} placeholder={t('person.jobTitlePlaceholder')} {...register('jobTitle')} />
        </div>
        <ContactChannelFields
          control={control}
          register={register}
          invalid={(index) => Boolean(errors.contactChannels?.[index]?.value)}
          types={(watch('contactChannels') ?? []).map((c) => c.type)}
          fieldClass={FIELD}
          selectClass={NATIVE_SELECT}
        />
      </Fold>

      <Fold
        title={t('person.foldLife')}
        hint={t('person.birthPlacePlaceholder')}
        defaultOpen={Boolean(initial && (initial.birthYear || initial.deathYear || initial.birthPlace || initial.birthLat != null))}
        hasError={lifeError}
      >
        {dateFields('birth')}
        <div>
          <Label htmlFor="birthPlace">{t('person.birthPlace')}</Label>
          <Input
            id="birthPlace"
            data-testid="birth-place-input"
            className={FIELD}
            list="thai-provinces"
            autoComplete="off"
            placeholder={t('person.birthPlacePlaceholder')}
            {...register('birthPlace', { onChange: (e) => handlePlaceChange(e.target.value) })}
          />
          <datalist id="thai-provinces">
            {THAI_PROVINCES.map((p) => <option key={p.en} value={buddhistEra ? p.th : p.en} />)}
          </datalist>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="place-status">
            {pinnedAt(province) && <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />}
            {pinnedAt(province) ? t('person.placePinned', { place: buddhistEra ? province!.th : province!.en }) : t('person.placeHint')}
          </p>
          <details open={coordinatesError || undefined} className="mt-1">
            <summary className="flex min-h-10 cursor-pointer items-center text-xs text-muted-foreground underline underline-offset-4">{t('person.coordinates')}</summary>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="birthLat">{t('person.latitude')}</Label>
                <Input id="birthLat" data-testid="birth-lat-input" type="number" step="any" className={FIELD} {...register('birthLat')} placeholder="13.7563" />
              </div>
              <div>
                <Label htmlFor="birthLng">{t('person.longitude')}</Label>
                <Input id="birthLng" data-testid="birth-lng-input" type="number" step="any" className={FIELD} {...register('birthLng')} placeholder="100.5018" />
              </div>
            </div>
            {coordinatesError && <ErrorText>{t('person.coordinatesInvalid')}</ErrorText>}
          </details>
        </div>
        <div>
          <div className="flex min-h-10 items-center gap-2">
            <Checkbox
              id="hasDeathYear"
              data-testid="has-death-year-checkbox"
              checked={hasDeathYear}
              onCheckedChange={(checked) => {
                const isChecked = checked === true;
                setHasDeathYear(isChecked);
                if (!isChecked) {
                  setValue('deathYear', null);
                  setValue('deathMonth', null);
                  setValue('deathDay', null);
                  setValue('deathTime', '');
                }
              }}
            />
            <Label htmlFor="hasDeathYear" className="mb-0 cursor-pointer">{t('person.hasDied')}</Label>
          </div>
          {hasDeathYear && dateFields('death')}
        </div>
      </Fold>

      <Fold
        title={t('person.foldName')}
        hint={t('person.namePlaceholder')}
        defaultOpen={Boolean(initial && (initial.name !== initial.nickname || (initial.gender && initial.gender !== 'unspecified')))}
      >
        <div>
          <Label htmlFor="name">{t('person.name')}</Label>
          <Input id="name" data-testid="name-input" className={FIELD} {...register('name')} placeholder={t('person.namePlaceholder')} />
        </div>
        <div>
          <Label>{t('person.gender')}</Label>
          <Controller
            name="gender"
            control={control}
            render={({ field }) => (
              <Select onValueChange={field.onChange} value={field.value ?? 'unspecified'}>
                <SelectTrigger data-testid="gender-select" className={FIELD}>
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
      </Fold>

      {fieldDefinitions.length > 0 && (
        <Fold title={t('person.foldFields')} hint={fieldDefinitions.map((d) => d.label).join(' · ')} defaultOpen={hasFieldValue}>
          <div className="space-y-3" data-testid="attribute-fields">
            {fieldDefinitions.map((def) => (
              <div key={def.key}>
                <Label htmlFor={`attr-${def.key}`}>
                  {/* "general" is the stored default, not something the owner wrote. */}
                  {def.label} {def.category !== 'general' && <span className="text-xs text-muted-foreground">({def.category})</span>}
                </Label>
                {def.valueType === 'longtext' ? (
                  <Textarea id={`attr-${def.key}`} rows={2} {...register(`attributes.${def.key}`)} />
                ) : (
                  <Input
                    id={`attr-${def.key}`}
                    className={FIELD}
                    type={def.valueType === 'number' ? 'number' : 'text'}
                    placeholder={def.valueType === 'date' ? t('person.fieldDatePlaceholder') : undefined}
                    {...register(`attributes.${def.key}`)}
                  />
                )}
              </div>
            ))}
          </div>
        </Fold>
      )}

      <Fold title={t('person.notes')} hint={t('person.notesPlaceholder')} defaultOpen={Boolean(initial?.notes)}>
        <Textarea id="notes" data-testid="notes-input" aria-label={t('person.notes')} {...register('notes')} placeholder={t('person.notesPlaceholder')} rows={3} />
      </Fold>

      <DialogFooter className="flex-wrap">
        {saveFailed && <p role="alert" className="w-full text-sm text-destructive">{t('person.saveFailed')}</p>}
        <Button type="button" variant="outline" className="h-11 px-4 md:h-9" onClick={onCancel}>
          {t('person.cancel')}
        </Button>
        <Button type="submit" disabled={isLoading} className="h-11 flex-1 md:h-9">
          {isLoading ? t('saving') : initial ? t('person.updateButton') : t('person.addButton')}
        </Button>
      </DialogFooter>
    </form>
  );
}
