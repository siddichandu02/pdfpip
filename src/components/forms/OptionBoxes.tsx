import { useId } from 'react';
import { useI18n } from '../../i18n';
import type { FieldValue, FormField } from '../../lib/pdf/form-fields';

/** Every option of a list or a set of radio buttons, each with its own box. */
export function OptionBoxes({
  field,
  value,
  onChange,
  onFocus,
  className = '',
  compact = false,
}: {
  field: FormField;
  value: FieldValue | undefined;
  onChange: (value: FieldValue) => void;
  onFocus: () => void;
  className?: string;
  /** Small and plain, for use on the page itself. */
  compact?: boolean;
}) {
  const { t } = useI18n();
  const group = useId();
  const many = field.kind === 'list' && field.multi;
  const on = Array.isArray(value) ? value : typeof value === 'string' && value ? [value] : [];
  const put = (option: string, checked: boolean) => {
    if (field.kind === 'radio') onChange(checked ? option : '');
    else if (!many) onChange(checked ? [option] : []);
    // Keep the form's own order, whatever order they were tapped in.
    else onChange(field.options.filter((o) => (o === option ? checked : on.includes(o))));
  };
  return (
    <div role={many ? 'group' : 'radiogroup'} aria-label={field.label} className={className}>
      {field.options.map((option) => {
        const checked = on.includes(option);
        return (
          <label
            key={option}
            className={
              compact
                ? `flex cursor-pointer items-center gap-[0.4em] ${checked ? 'font-bold' : ''}`
                : `flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--pick)] ${
                    checked
                      ? 'border-[var(--pick)] bg-[color-mix(in_srgb,var(--pick)_16%,transparent)] font-semibold'
                      : 'border-line bg-canvas/60 hover:border-line-strong'
                  }`
            }
          >
            <input
              type={many ? 'checkbox' : 'radio'}
              name={group}
              data-field={field.name}
              checked={checked}
              disabled={field.readOnly}
              onFocus={onFocus}
              onChange={() => put(option, many ? !checked : true)}
              onClick={() => {
                if (!many && checked) put(option, false);
              }}
              className="size-[1em] shrink-0 accent-[var(--pick,var(--rim))] outline-none"
            />
            {/^\d+$/.test(option) && !compact ? t('forms.choice', { option }) : option}
          </label>
        );
      })}
    </div>
  );
}
