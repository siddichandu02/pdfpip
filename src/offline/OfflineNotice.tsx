import { useEffect, useRef } from 'react';
import { useToast } from '../components/ui';
import { useI18n } from '../i18n';
import { useOfflineState, wasJustSaved } from './offline';

/** Says once, on the first visit, that the tools now work with no connection. */
export function OfflineNotice() {
  const state = useOfflineState();
  const { toast } = useToast();
  const told = useRef(false);
  const { t } = useI18n();
  useEffect(() => {
    if (state !== 'ready' || told.current || !wasJustSaved()) return;
    told.current = true;
    toast({
      title: t('errors.offlineTitle'),
      description: t('errors.offlineLine'),
      tone: 'success',
    });
  }, [state, toast, t]);
  return null;
}
