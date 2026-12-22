import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSave, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency, round2 } from '../../lib/format';

const ledgerFormSchema = z.object({
  type: z.enum(['expense', 'income']),
  date: z.string().min(10, 'Dato kreves'),
  description: z.string().min(2, 'Beskrivelse kreves'),
  category: z.string().min(2, 'Kategori kreves'),
  amount: z.number().positive('Beløp må være større enn 0'),
  vatRate: z.number().min(0),
});

type LedgerFormValues = z.infer<typeof ledgerFormSchema>;

const toNumber = (val: unknown): number => {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

export function LedgerForm({ onSuccess }: { onSuccess?: () => void }) {
  const queryClient = useQueryClient();
  const { t, language } = useTranslation();
  const idPrefix = useId();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LedgerFormValues>({
    resolver: zodResolver(ledgerFormSchema),
    defaultValues: {
      type: 'expense',
      date: new Date().toISOString().split('T')[0],
      description: '',
      category: 'Varekjøp',
      amount: 0,
      vatRate: 25,
    },
  });

  const amount = useWatch({ control, name: 'amount' }) || 0;
  const vatRate = useWatch({ control, name: 'vatRate' }) || 0;
  const calculatedVat = round2(amount * (vatRate / (100 + vatRate)));

  const createMutation = useMutation({
    mutationFn: async (data: LedgerFormValues) => {
      const vatAmount = round2(data.amount * (data.vatRate / (100 + data.vatRate)));
      await api.transactions.create({
        type: data.type,
        date: new Date(data.date).toISOString(),
        description: data.description,
        category: data.category,
        amount: round2(data.amount),
        vatRate: data.vatRate,
        vatAmount,
        status: 'completed',
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onSuccess?.();
    },
  });

  const onSubmit = (data: LedgerFormValues) => {
    createMutation.mutate(data);
  };

  const inputClass =
    'w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-bold bg-[var(--card-bg)] text-[var(--text-base)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]';

  return (
    <form
      onSubmit={(e) => {
        void handleSubmit(onSubmit)(e);
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-type`} className="block font-bold text-sm tracking-wider">
            {t('ledger_form.type')}
          </label>
          <select id={`${idPrefix}-type`} {...register('type')} className={inputClass}>
            <option value="expense">{t('ledger_form.expense')}</option>
            <option value="income">{t('ledger_form.income')}</option>
          </select>
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-date`} className="block font-bold text-sm tracking-wider">
            {t('ledger_form.date')}
          </label>
          <input id={`${idPrefix}-date`} type="date" {...register('date')} className={inputClass} />
          {errors.date && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">{errors.date.message}</p>
          )}
        </div>

        <div className="space-y-2 col-span-full">
          <label htmlFor={`${idPrefix}-desc`} className="block font-bold text-sm tracking-wider">
            {t('ledger_form.description')}
          </label>
          <input
            id={`${idPrefix}-desc`}
            placeholder={t('ledger_form.description_placeholder')}
            {...register('description')}
            className={inputClass}
          />
          {errors.description && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="space-y-2 col-span-full">
          <label htmlFor={`${idPrefix}-category`} className="block font-bold text-sm tracking-wider">
            {t('ledger_form.category')}
          </label>
          <input
            id={`${idPrefix}-category`}
            placeholder={t('ledger_form.category_placeholder')}
            {...register('category')}
            className={inputClass}
          />
          {errors.category && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.category.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-amount`} className="block font-bold text-sm tracking-wider">
            {t('ledger_form.amount')}
          </label>
          <input
            id={`${idPrefix}-amount`}
            type="number"
            step="0.01"
            min={0}
            {...register('amount', { setValueAs: toNumber })}
            className={`${inputClass} font-mono`}
          />
          {errors.amount && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.amount.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-vatRate`} className="block font-bold text-sm tracking-wider">
            {t('ledger_form.vat_rate')}
          </label>
          <select
            id={`${idPrefix}-vatRate`}
            {...register('vatRate', { setValueAs: toNumber })}
            className={`${inputClass} font-mono`}
          >
            <option value={25}>25%</option>
            <option value={15}>15%</option>
            <option value={12}>12%</option>
            <option value={0}>0%</option>
          </select>
        </div>
      </div>

      <div className="bg-[var(--muted-bg)] border-2 border-[var(--border-brutal)] p-3 flex justify-between items-center text-sm font-bold">
        <span className="text-[var(--text-muted)]">{t('ledger_form.calculated_vat')}</span>
        <span className="font-mono">{formatCurrency(calculatedVat, language)}</span>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={createMutation.isPending} className="w-full sm:w-auto" size="lg">
          {createMutation.isPending ? (
            <>
              <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
              {t('ledger_form.saving')}
            </>
          ) : (
            <>
              <FontAwesomeIcon icon={faSave} className="mr-2" aria-hidden="true" />
              {t('ledger_form.save_btn')}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
