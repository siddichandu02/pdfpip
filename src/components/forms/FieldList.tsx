import { useId, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import {
  badChars,
  type FieldValue,
  type FormField,
  type FormValues,
} from '../../lib/pdf/form-fields';
import { OptionBoxes } from './OptionBoxes';

const box =
  'w-full rounded-xl border border-line bg-canvas/60 px-4 py-2.5 transition-colors outline-none focus-visible:border-[var(--pick)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)] disabled:opacity-60';

/** The form as plain questions, page by page. Easier on a phone than tiny boxes. */
export function FieldList({
  fields,
  values,
  pages,
  onChange,
  onFocus,
}: {
  fields: readonly FormField[];
  values: FormValues;
  pages: number;
  onChange: (name: string, value: FieldValue) => void;
  onFocus: (name: string) => void;
}) {
  const { t } = useI18n();
  const groups = Array.from({ length: pages }, (_, i) => i + 1)
    .map((page) => ({ page, list: fields.filter((f) => f.boxes[0]?.page === page) }))
    .filter((g) => g.list.length > 0);
  return (
    <div className="mx-auto grid max-w-2xl gap-8" data-testid="field-list">
      {groups.map(({ page, list }) => (
        <section key={page} aria-label={t('forms.page', { page })}>
          {pages > 1 ? (
            <h3 className="mb-4 border-b border-line pb-2 font-display text-lg font-bold">
              {t('forms.page', { page })}
            </h3>
          ) : null}
          <div className="grid gap-5">
            {list.map((f) => (
              <Question
                key={f.name}
                field={f}
                value={values[f.name]}
                onChange={(v) => onChange(f.name, v)}
                onFocus={() => onFocus(f.name)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Question({
  field,
  value,
  onChange,
  onFocus,
}: {
  field: FormField;
  value: FieldValue | undefined;
  onChange: (value: FieldValue) => void;
  onFocus: () => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const text = typeof value === 'string' ? value : '';
  const bad = badChars(value);
  const label: ReactNode = (
    <>
      {field.label}
      {field.required ? <span className="font-normal"> {t('forms.required')}</span> : null}
      {field.readOnly ? <span className="font-normal"> {t('forms.setByForm')}</span> : null}
    </>
  );
  const common = {
    id,
    'data-field': field.name,
    disabled: field.readOnly,
    'aria-required': field.required || undefined,
    'aria-invalid': bad.length > 0 || undefined,
    'aria-describedby': bad.length ? `${id}-bad` : undefined,
    onFocus,
  };

  if (field.kind === 'check') {
    return (
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-canvas/60 px-4 py-2.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--pick)]">
        <input
          {...common}
          type="checkbox"
          checked={value === true}
          onChange={(e) => onChange(e.target.checked)}
          className="size-5 shrink-0 accent-[var(--pick)] outline-none"
        />
        <span className="min-w-0 font-semibold break-words">{label}</span>
      </label>
    );
  }
  if (field.kind === 'radio' || field.kind === 'list') {
    return (
      <div>
        <p className="mb-1.5 text-sm font-semibold break-words text-muted">{label}</p>
        <OptionBoxes
          field={field}
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          className="flex flex-wrap gap-2"
        />
      </div>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold break-words text-muted">
        {label}
      </label>
      {field.kind === 'select' && !field.editable ? (
        <select
          {...common}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          className={`${box} [&>option]:bg-canvas-raised`}
        >
          <option value="">{t('forms.chooseOne')}</option>
          {text && !field.options.includes(text) ? <option value={text}>{text}</option> : null}
          {field.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : field.multiline ? (
        <textarea
          {...common}
          rows={4}
          value={text}
          maxLength={field.maxLength ?? undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`${box} block`}
        />
      ) : (
        <>
          <input
            {...common}
            type={field.password ? 'password' : 'text'}
            autoComplete="off"
            value={text}
            maxLength={field.maxLength ?? undefined}
            list={field.kind === 'select' ? `${id}-options` : undefined}
            onChange={(e) => onChange(e.target.value)}
            className={box}
          />
          {field.kind === 'select' ? (
            <datalist id={`${id}-options`}>
              {field.options.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          ) : null}
        </>
      )}
      {field.maxLength && typeof value === 'string' && !bad.length ? (
        <p className="mt-1 text-xs text-muted">
          {t('forms.characters', { count: text.length, max: field.maxLength })}
        </p>
      ) : null}
      {bad.length ? (
        <p id={`${id}-bad`} className="mt-1 text-sm font-semibold text-coral">
          {t('forms.fontCant', { chars: bad.slice(0, 4).join(' ') })}
        </p>
      ) : null}
    </div>
  );
}
