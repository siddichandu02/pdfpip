import { useId, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';
import { fullLink, type QrContent, type QrKind, type WifiSecurity } from '../../lib/qr/content';
import type { Accent } from '../ui/accent';
import { Segmented, type SegmentOption } from '../ui/Segmented';

const KINDS: readonly SegmentOption<QrKind>[] = [
  { id: 'link', label: 'Link' },
  { id: 'text', label: 'Text' },
  { id: 'wifi', label: 'Wi-Fi' },
];

const SECURITY: readonly SegmentOption<WifiSecurity>[] = [
  { id: 'WPA', label: 'WPA' },
  { id: 'WEP', label: 'WEP' },
  { id: 'nopass', label: 'No password' },
];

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
        legend="What should it open?"
        options={KINDS}
        value={kind}
        onChange={(k) => set({ kind: k })}
        accent={accent}
      />

      {kind === 'link' ? (
        <Field
          label="Link"
          value={link}
          onChange={(e) => set({ link: e.target.value })}
          inputMode="url"
          placeholder="example.com/menu"
          bad={!!problem}
          hint={
            problem ??
            (full && full !== link.trim()
              ? `Opens ${full}`
              : 'The link itself goes in the code, so it never expires and nobody counts the scans.')
          }
        />
      ) : kind === 'text' ? (
        <div>
          <label htmlFor={textId} className="mb-2 block text-sm font-semibold text-muted">
            Text
          </label>
          <textarea
            id={textId}
            value={text}
            rows={4}
            onChange={(e) => set({ text: e.target.value })}
            placeholder="A note, a phone number, a serial number"
            aria-invalid={problem ? true : undefined}
            aria-describedby={textHint}
            className={`${field} resize-y leading-relaxed`}
            // Some browsers check spelling on their own servers.
            spellCheck={false}
          />
          <p id={textHint} className={`mt-1.5 text-sm ${problem ? 'text-coral' : 'text-muted'}`}>
            {problem ?? 'Shorter text makes a simpler code that scans faster.'}
          </p>
        </div>
      ) : (
        <>
          <Field
            label="Network name"
            value={wifi.name}
            maxLength={32}
            onChange={(e) => setWifi({ name: e.target.value })}
            hint="Exactly as it appears on your phone, capitals included."
          />
          <Segmented
            legend="Security"
            options={SECURITY}
            value={wifi.security}
            onChange={(security) => setWifi({ security })}
            accent={accent}
            hint={
              wifi.security === 'WPA'
                ? 'WPA covers WPA2 and WPA3, which most routers use.'
                : undefined
            }
          />
          {wifi.security === 'nopass' ? null : (
            <Field
              label="Password"
              value={wifi.password}
              maxLength={64}
              onChange={(e) => setWifi({ password: e.target.value })}
              bad={!!problem}
              hint={problem ?? 'Anyone who scans the code can join, so share it with care.'}
            />
          )}
          <label className="tap flex w-fit cursor-pointer items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={wifi.hidden}
              onChange={(e) => setWifi({ hidden: e.target.checked })}
              className="size-5 accent-[var(--pick)]"
            />
            The network is hidden
          </label>
        </>
      )}
    </div>
  );
}
