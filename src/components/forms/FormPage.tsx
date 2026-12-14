import { motion } from 'framer-motion';
import { useId, type CSSProperties } from 'react';
import { useI18n } from '../../i18n';
import type { PdfPages } from '../drop/preview';
import { usePageImage, usePageSize } from '../pages/pageView';
import {
  badChars,
  isFilled,
  textSize,
  type FieldBox,
  type FieldValue,
  type FormField,
  type FormValues,
} from '../../lib/pdf/form-fields';
import { useStillMotion } from '../../useStillMotion';
import type { Accent } from '../ui/accent';
import { OptionBoxes } from './OptionBoxes';

const PAGE_WIDTH = 820;
const INK = '#1c1830';

interface FormPageProps {
  pages: PdfPages;
  /** 1-based. */
  page: number;
  fields: readonly FormField[];
  values: FormValues;
  accent: Accent;
  onChange: (name: string, value: FieldValue) => void;
  onFocus: (name: string) => void;
}

/**
 * One page of the form as it looks on paper, with its fields live on top:
 * type straight onto the page. Text is sized in page points, so what you see
 * is about what gets saved.
 */
export function FormPage({
  pages,
  page,
  fields,
  values,
  accent,
  onChange,
  onFocus,
}: FormPageProps) {
  const { t } = useI18n();
  const size = usePageSize(pages, page);
  const url = usePageImage(pages, page, PAGE_WIDTH);
  return (
    <div
      data-testid="form-page"
      data-page={page}
      className="relative mx-auto w-full overflow-hidden rounded-md bg-white shadow-[0_1px_2px_rgba(20,16,42,0.2),0_18px_40px_-18px_rgba(20,16,42,0.55)] ring-1 ring-black/10"
      style={
        {
          aspectRatio: `${size.width} / ${size.height}`,
          containerType: 'inline-size',
          colorScheme: 'light',
          color: INK,
          '--field': `color-mix(in srgb, var(--${accent}) 20%, white)`,
          '--rim': `color-mix(in srgb, var(--${accent}) 75%, #2b2440)`,
        } as CSSProperties
      }
    >
      {url ? (
        <img
          src={url}
          alt={t('forms.page', { page })}
          className="absolute inset-0 size-full"
          draggable={false}
        />
      ) : (
        <div className="absolute inset-0 animate-pulse bg-black/5" />
      )}
      {fields.flatMap((field) =>
        field.boxes.map((box, i) =>
          box.page === page ? (
            <PlacedField
              key={`${field.name}|${i}`}
              field={field}
              box={box}
              index={i}
              size={size}
              value={values[field.name]}
              onChange={(v) => onChange(field.name, v)}
              onFocus={() => onFocus(field.name)}
            />
          ) : null,
        ),
      )}
    </div>
  );
}

function PlacedField({
  field,
  box,
  index,
  size,
  value,
  onChange,
  onFocus,
}: {
  field: FormField;
  box: FieldBox;
  index: number;
  size: { width: number; height: number };
  value: FieldValue | undefined;
  onChange: (value: FieldValue) => void;
  onFocus: () => void;
}) {
  const still = useStillMotion();
  const group = useId();
  const listId = useId();
  const boxH = box.h * size.height;
  const boxW = box.w * size.width;
  const points = textSize(field.fontSize, boxH, field.multiline || field.kind === 'list');
  const cq = (pt: number) => `${(pt / size.width) * 100}cqw`;
  const bad = badChars(value).length > 0;
  const filled = isFilled(value);
  const round = field.kind === 'radio' && Math.abs(boxW - boxH) < Math.max(boxW, boxH) * 0.35;

  const place: CSSProperties = {
    left: `${box.x * 100}%`,
    top: `${box.y * 100}%`,
    width: `${box.w * 100}%`,
    height: `${box.h * 100}%`,
    fontSize: cq(points),
    borderRadius: round ? '999px' : cq(2),
  };
  const shell = `absolute transition-[background-color,box-shadow] duration-200 ${
    field.readOnly
      ? 'bg-black/[0.04]'
      : bad
        ? 'bg-[#ffe3e3] shadow-[inset_0_0_0_1.5px_#c62840]'
        : filled
          ? 'bg-[color-mix(in_srgb,var(--field)_45%,white)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--rim)_35%,transparent)]'
          : 'bg-[var(--field)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--rim)_55%,transparent)] hover:shadow-[inset_0_0_0_1.5px_var(--rim)]'
  } focus-within:z-10 focus-within:bg-white focus-within:shadow-[inset_0_0_0_1px_var(--rim),0_0_0_3px_color-mix(in_srgb,var(--rim)_80%,white)]`;
  const inner =
    'size-full border-0 bg-transparent font-[Helvetica,Arial,sans-serif] leading-tight outline-none! disabled:opacity-100 disabled:cursor-not-allowed';
  // The same field can show in several places; only the first is in the tab order.
  const tab = index === 0 || field.kind === 'radio' ? undefined : -1;
  const common = {
    'data-field': field.name,
    'aria-label': field.label,
    'aria-required': field.required || undefined,
    'aria-invalid': bad || undefined,
    disabled: field.readOnly,
    tabIndex: tab,
    onFocus,
  };

  if (field.kind === 'check' || field.kind === 'radio') {
    const radio = field.kind === 'radio';
    const on = radio ? value === box.option : value === true;
    return (
      <label
        className={`${shell} grid place-items-center ${field.readOnly ? '' : 'cursor-pointer'}`}
        style={place}
        title={field.label}
      >
        <input
          {...common}
          type={radio ? 'radio' : 'checkbox'}
          name={radio ? `${group}-${field.name}` : undefined}
          aria-label={radio ? `${field.label}: ${box.option ?? ''}` : field.label}
          checked={on}
          onChange={() => onChange(radio ? (box.option ?? '') : !on)}
          onClick={() => {
            // A second click on the picked one takes the answer back.
            if (radio && on) onChange('');
          }}
          className="absolute inset-0 size-full cursor-[inherit] opacity-0"
        />
        {on ? (
          <motion.svg
            viewBox="0 0 20 20"
            className="pointer-events-none size-[86%]"
            aria-hidden="true"
            initial={still ? false : { scale: 0.2, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 620, damping: 20 }}
          >
            {round ? (
              <circle cx="10" cy="10" r="5.2" fill={INK} />
            ) : (
              <path
                d="M4 10.5 L8.4 15 L16.5 4.5"
                stroke={INK}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            )}
          </motion.svg>
        ) : null}
      </label>
    );
  }

  if (field.kind === 'list') {
    return (
      <div className={shell} style={place} title={field.label}>
        <OptionBoxes
          field={field}
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          className="size-full overflow-auto px-[0.3em] font-[Helvetica,Arial,sans-serif] leading-[1.4]"
          compact
        />
      </div>
    );
  }

  const text = typeof value === 'string' ? value : '';
  if (field.kind === 'select' && !field.editable) {
    return (
      <div className={shell} style={place} title={field.label}>
        <select
          {...common}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          className={`${inner} cursor-pointer px-[0.2em]`}
        >
          <option value="" />
          {text && !field.options.includes(text) ? <option value={text}>{text}</option> : null}
          {field.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (field.multiline) {
    return (
      <div className={shell} style={place} title={field.label}>
        <textarea
          {...common}
          value={text}
          maxLength={field.maxLength ?? undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`${inner} block resize-none px-[0.2em] py-[0.15em]`}
        />
      </div>
    );
  }

  const comb: CSSProperties =
    field.comb && field.maxLength
      ? {
          fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
          letterSpacing: `calc(${cq(boxW / field.maxLength)} - 1ch)`,
          paddingLeft: `calc((${cq(boxW / field.maxLength)} - 1ch) / 2)`,
        }
      : {};
  return (
    <div className={shell} style={place} title={field.label}>
      <input
        {...common}
        type={field.password ? 'password' : 'text'}
        autoComplete="off"
        value={text}
        maxLength={field.maxLength ?? undefined}
        list={field.kind === 'select' ? listId : undefined}
        onChange={(e) => onChange(e.target.value)}
        style={comb}
        className={`${inner} px-[0.2em]`}
      />
      {field.kind === 'select' ? (
        <datalist id={listId}>
          {field.options.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      ) : null}
    </div>
  );
}
