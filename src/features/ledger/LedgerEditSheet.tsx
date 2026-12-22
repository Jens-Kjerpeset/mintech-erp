import { useEffect, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSave, faSpinner, faTrash } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency, formatDate } from '../../lib/format';
import { cn } from '../../lib/utils';
import type { Transaction } from '../../types/schema';

const editSchema = z.object({
  description: z.string(),
  category: z.string().min(2, 'Kategori kreves'),
  status: z.string().min(2, 'Status kreves'),
});

type EditFormValues = z.infer<typeof editSchema>;

export function LedgerEditSheet({
  transaction,
  onClose,
}: {
  transaction: Transaction | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { t, language } = useTranslation();
  const idPrefix = useId();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
  });

  useEffect(() => {
    if (transaction) {
      reset({
        description: transaction.description ?? '',
        category: transaction.category,
        status: transaction.status,
      });
    }
  }, [transaction, reset]);

  const handleClose = () => {
    setConfirmDelete(false);
    onClose();
  };

  const updateMutation = useMutation({
    mutationFn: async (data: EditFormValues) => {
      if (!transaction) return;
      await api.transactions.update(transaction.id, data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      handleClose();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.transactions.delete(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      handleClose();
    },
  });

  const onSubmit = (data: EditFormValues) => {
    updateMutation.mutate(data);
  };

  const handleDelete = () => {
    if (!transaction) return;
    if (confirmDelete) {
      deleteMutation.mutate(transaction.id);
    } else {
      setConfirmDelete(true);
    }
  };

  const inputClass =
    'w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-bold text-lg bg-[var(--card-bg)] text-[var(--text-base)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]';

  return (
    <Sheet
      open={Boolean(transaction)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleClose();
      }}
      title={t('ledger_edit.title')}
    >
      {transaction && (
        <form
          onSubmit={(e) => {
            void handleSubmit(onSubmit)(e);
          }}
          className="space-y-6"
        >
          <div className="bg-[var(--muted-bg)] p-4 border-4 border-[var(--border-brutal)] text-[var(--text-base)]">
            <span className="block font-bold text-sm text-[var(--text-muted)] tracking-widest">
              {formatDate(transaction.date, language)}
            </span>
            <span className="block font-black text-xl truncate">
              {transaction.description || t('ledger.no_description')}
            </span>
            <span
              className={cn(
                'block font-black text-3xl mt-2 font-mono',
                transaction.type === 'income'
                  ? 'text-green-600 dark:text-green-400'
                  : 'text-red-600 dark:text-red-400'
              )}
            >
              {transaction.type === 'income' ? '+' : '-'}
              {formatCurrency(transaction.amount, language)}
            </span>
          </div>

          <div className="space-y-2">
            <label htmlFor={`${idPrefix}-desc`} className="block font-bold text-sm tracking-wider">
              {t('ledger_edit.description')}
            </label>
            <input id={`${idPrefix}-desc`} {...register('description')} className={inputClass} />
          </div>

          <div className="space-y-2">
            <label htmlFor={`${idPrefix}-category`} className="block font-bold text-sm tracking-wider">
              {t('ledger_edit.category')}
            </label>
            <input id={`${idPrefix}-category`} {...register('category')} className={inputClass} />
            {errors.category && (
              <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                {errors.category.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor={`${idPrefix}-status`} className="block font-bold text-sm tracking-wider">
              {t('ledger_edit.status')}
            </label>
            <input id={`${idPrefix}-status`} {...register('status')} className={inputClass} />
            {errors.status && (
              <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                {errors.status.message}
              </p>
            )}
          </div>

          <div className="space-y-3 pt-2">
            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={updateMutation.isPending || deleteMutation.isPending}
            >
              {updateMutation.isPending ? (
                <>
                  <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
                  {t('ledger_edit.saving')}
                </>
              ) : (
                <>
                  <FontAwesomeIcon icon={faSave} className="mr-2" aria-hidden="true" />
                  {t('ledger_edit.update_btn')}
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="destructive"
              size="lg"
              onClick={handleDelete}
              disabled={deleteMutation.isPending || updateMutation.isPending}
              className="w-full border-2 border-red-600 bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
            >
              {deleteMutation.isPending ? (
                <>
                  <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
                  {t('ledger_edit.deleting')}
                </>
              ) : confirmDelete ? (
                <>
                  <FontAwesomeIcon icon={faTrash} className="mr-2" aria-hidden="true" />
                  {t('ledger_edit.confirm_delete')}
                </>
              ) : (
                <>
                  <FontAwesomeIcon icon={faTrash} className="mr-2" aria-hidden="true" />
                  {t('ledger_edit.delete')}
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
