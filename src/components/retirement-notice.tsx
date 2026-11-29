import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { useT } from '@/i18n/language-preference';
import { useSync } from '@/sync/sync-context';

/** Avancement du retrait de l'ancien coffre ; rien quand il n'y en a pas. */
export function RetirementNotice() {
  const { retirement, retryRetirement } = useSync();
  const t = useT();

  switch (retirement.state) {
    case 'none':
      return null;
    case 'waiting':
      return (
        <Notice tone="info" title={t('retirement.waiting')}>
          {retirement.detail}
        </Notice>
      );
    case 'running':
      return <Notice tone="info" title={t('retirement.running')} />;
    case 'error':
      return (
        <Notice
          tone="danger"
          title={t('retirement.failed')}
          action={<Button size="sm" label={t('retirement.retry')} onPress={retryRetirement} />}>
          {t('retirement.failed.message', { error: retirement.error })}
        </Notice>
      );
    case 'done': {
      const { sharesMoved, sharesRevoked } = retirement.report;
      return (
        <Notice tone="success" title={t('retirement.done')}>
          {t('retirement.done.message')}
          {sharesMoved > 0 && ' ' + t('retirement.done.moved', { count: sharesMoved })}
          {sharesRevoked > 0 && ' ' + t('retirement.done.revoked', { count: sharesRevoked })}
        </Notice>
      );
    }
  }
}
