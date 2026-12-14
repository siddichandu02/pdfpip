import {
  useId,
  useMemo,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { useI18n } from '../../i18n';
import { fullLink, type QrContent, type QrKind, type WifiSecurity } from '../../lib/qr/content';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';

const field =
  'w-full rounded-xl border border-line bg-canvas/60 px-4 py-3 text-base transition-colors outline-none placeholder:text-muted focus-visible:border-[var(--pick)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pick)] aria-[invalid]:border-coral';

function Field({
  label,
  hint,
  bad,
  ...input
}: {
  label: string;
  hint?: ReactNode;
  bad?: boolean;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const hintId = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-muted">
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-invalid={bad || undefined}
        aria-describedby={hint ? hintId : undefined}
        className={field}
        {...input}
      />
      {hint ? (
        <p
          id={hintId}
          className={`mt-1.5 text-sm break-words ${bad ? 'text-coral' : 'text-muted'}`}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** What goes into the code: a link, any text, or a Wi-Fi network. */
export function ContentFields({
  content,
  onChange,
  problem,
  accent,
}: {
  content: QrContent;
  onChange: (content: QrContent) => void;
  problem: string | null;
  accent: Accent;
}) {
  const { t, locale } = useI18n();
  const [kinds, securities] = useMemo(
    (): [readonly SegmentOption<QrKind>[], readonly SegmentOption<WifiSecurity>[]] => [
      [
        { id: 'link', label: t('qr.link') },
        { id: 'text', label: t('qr.text') },
        // The name is the same in every language here.
        { id: 'wifi', label: 'Wi-Fi' },
      ],
      [
        { id: 'WPA', label: 'WPA' },
        { id: 'WEP', label: 'WEP' },
        { id: 'nopass', label: t('qr.noPassword') },
      ],
    ],
    // t changes with the language; the options only need to follow it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );
  const textId = useId();
  const textHint = useId();
  const { kind, link, text, wifi } = content;
  const set = (patch: Partial<QrContent>) => onChange({ ...content, ...patch });
  const setWifi = (patch: Partial<QrContent['wifi']>) => set({ wifi: { ...wifi, ...patch } });
  const full = fullLink(link);

  return (
    <div
      className="flex min-w-0 flex-col gap-5"
      style={{ '--pick': `var(--${accent})` } as CSSProperties}
    >
      <Segmented
        legend={t('qr.opens')}
        options={kinds}
        value={kind}
        onChange={(k) => set({ kind: k })}
        accent={accent}
      />

      {kind === 'link' ? (
        <Field
          label={t('qr.link')}
          value={link}
          onChange={(e) => set({ link: e.target.value })}
          inputMode="url"
          placeholder="example.com/menu"
          bad={!!problem}
          hint={
            problem ??
            (full && full !== link.trim() ? t('qr.linkOpens', { link: full }) : t('qr.linkHint'))
          }
        />
      ) : kind === 'text' ? (
        <div>
          <label htmlFor={textId} className="mb-2 block text-sm font-semibold text-muted">
            {t('qr.text')}
          </label>
          <textarea
            id={textId}
            value={text}
            rows={4}
            onChange={(e) => set({ text: e.target.value })}
            placeholder={t('qr.textPlaceholder')}
            aria-invalid={problem ? true : undefined}
            aria-describedby={textHint}
            className={`${field} resize-y leading-relaxed`}
            // Some browsers check spelling on their own servers.
            spellCheck={false}
          />
          <p id={textHint} className={`mt-1.5 text-sm ${problem ? 'text-coral' : 'text-muted'}`}>
            {problem ?? t('qr.textHint')}
          </p>
        </div>
      ) : (
        <>
          <Field
            label={t('qr.network')}
            value={wifi.name}
            maxLength={32}
            onChange={(e) => setWifi({ name: e.target.value })}
            hint={t('qr.networkHint')}
          />
          <Segmented
            legend={t('qr.security')}
            options={securities}
            value={wifi.security}
            onChange={(security) => setWifi({ security })}
            accent={accent}
            hint={wifi.security === 'WPA' ? t('qr.wpaHint') : undefined}
          />
          {wifi.security === 'nopass' ? null : (
            <Field
              label={t('qr.password')}
              value={wifi.password}
              maxLength={64}
              onChange={(e) => setWifi({ password: e.target.value })}
              bad={!!problem}
              hint={problem ?? t('qr.passwordHint')}
            />
          )}
          <label className="tap flex w-fit cursor-pointer items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={wifi.hidden}
              onChange={(e) => setWifi({ hidden: e.target.checked })}
              className="size-5 accent-[var(--pick)]"
            />
            {t('qr.hidden')}
          </label>
        </>
      )}
    </div>
  );
}
