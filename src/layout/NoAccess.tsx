import { Lock } from 'lucide-react';
import { useMe } from '../auth/session';
import { Button, Card } from '../components/ui';
import { t } from '../i18n';
import { useProjectChoice } from '../projects/ProjectContext';
import { Page } from './AppShell';

/** One message in place of a page full of errors, with the people to ask. */
export function NoAccess({ project, ask }: { project: string; ask: string[] }) {
  const me = useMe().data;
  const { select } = useProjectChoice();
  const people = ask.length > 0 ? ask : (me?.admins ?? []);
  return (
    <Page>
      <Card className="mx-auto mt-10 flex w-full max-w-lg flex-col items-center gap-3 p-8 text-center">
        <Lock aria-hidden className="size-6 text-ink-muted" />
        <h1 className="text-lg font-semibold text-strong">{t('You cannot open the project {0}', project)}</h1>
        {people.length > 0 && <p className="text-sm text-ink-soft">{t('Ask for access: {0}', people.join(', '))}</p>}
        {me?.personal_project && (
          <Button variant="primary" onClick={() => select(me.personal_project!)}>
            {t('Go to my project')}
          </Button>
        )}
      </Card>
    </Page>
  );
}
