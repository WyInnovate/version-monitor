import { useState } from 'react';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus } from 'lucide-react';
import { useI18nStore } from '@/i18n';
import { Checkbox } from '@/components/ui/checkbox';

interface AddRepoDialogProps {
  onSubmit: (owner: string, repo: string, useGlobalCron: boolean, cronExpression: string) => Promise<void>;
  globalCron: string;
}

export function AddRepoDialog({ onSubmit, globalCron }: AddRepoDialogProps) {
  const { t } = useI18nStore();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');
  const [useGlobalCron, setUseGlobalCron] = useState(true);
  const [cronExpression, setCronExpression] = useState('0 */6 * * *');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await onSubmit(owner, repo, useGlobalCron, useGlobalCron ? globalCron : cronExpression);
      setOpen(false);
      setOwner('');
      setRepo('');
      setUseGlobalCron(true);
      setCronExpression('0 */6 * * *');
    } catch (err: any) {
      setError(err.message || t('repos.addFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        {t('repos.addRepo')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{t('addRepoDialog.title')}</DialogTitle>
            <DialogDescription>{t('addRepoDialog.description')}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="owner">{t('addRepoDialog.owner')}</Label>
                <Input
                  id="owner"
                  name="owner"
                  placeholder={t('addRepoDialog.ownerPlaceholder')}
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="repo">{t('addRepoDialog.repo')}</Label>
                <Input
                  id="repo"
                  name="repo"
                  placeholder={t('addRepoDialog.repoPlaceholder')}
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="useGlobalCron"
                checked={useGlobalCron}
                onCheckedChange={(checked) => setUseGlobalCron(checked === true)}
              />
              <Label htmlFor="useGlobalCron" className="cursor-pointer">{t('addRepoDialog.useGlobalCron')}</Label>
            </div>
            {!useGlobalCron && (
              <div className="space-y-2">
                <Label htmlFor="cron">{t('addRepoDialog.cronExpression')}</Label>
                <Input
                  id="cron"
                  name="cron"
                  placeholder="0 */6 * * *"
                  value={cronExpression}
                  onChange={(e) => setCronExpression(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  {t('addRepoDialog.cronHelp').split('{link}')[0]}
                  <a
                    href="https://crontab.guru"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    crontab.guru
                  </a>
                  {t('addRepoDialog.cronHelp').split('{link}')[1]}
                </p>
              </div>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? t('addRepoDialog.adding') : t('addRepoDialog.add')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </>
  );
}
