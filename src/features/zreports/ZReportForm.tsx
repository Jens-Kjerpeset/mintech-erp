import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { calculateInclusiveVat } from '../../lib/vat';
import { formatCurrency, round2 } from '../../lib/format';
import { Button } from '../../components/ui/button';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSave, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import { cn } from '../../lib/utils';

const zReportSchema = z
  .object({
    cardSales: z.number().min(0, 'Må være 0 eller større'),
    vippsSales: z.number().min(0, 'Må være 0 eller større'),
    expectedCash: z.number().min(0, 'Må være 0 eller større'),
    actualCash: z.number().min(0, 'Må være 0 eller større'),
    vat25Share: z.number().min(0).max(100),
    vat15Share: z.number().min(0).max(100),
    vat0Share: z.number().min(0).max(100),
  })
  .refine(
    (data) => Math.abs(data.vat25Share + data.vat15Share + data.vat0Share - 100) < 0.01,
    {
      message: 'MVA-andeler må summere til 100%',
      path: ['vat0Share'],
    }
  );

type ZReportFormValues = z.infer<typeof zReportSchema>;

const toNumber = (val: unknown): number => {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

export function ZReportForm({ onSuccess }: { onSuccess?: () => void }) {
  const queryClient = useQueryClient();
  const { t, language } = useTranslation();
  const idPrefix = useId();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ZReportFormValues>({
    resolver: zodResolver(zReportSchema),
    defaultValues: {
      cardSales: 0,
      vippsSales: 0,
      expectedCash: 0,
      actualCash: 0,
      vat25Share: 20,
      vat15Share: 80,
      vat0Share: 0,
    },
  });

  const [cardSales = 0, vippsSales = 0, expectedCash = 0, actualCash = 0, vat25Share = 20, vat15Share = 80, vat0Share = 0] =
    useWatch({
      control,
      name: [
        'cardSales',
        'vippsSales',
        'expectedCash',
        'actualCash',
        'vat25Share',
        'vat15Share',
        'vat0Share',
      ],
    });

  // POS registered gross sales = Card + Vipps + Expected Cash
  const grossSales = round2(Number(cardSales) + Number(vippsSales) + Number(expectedCash));
  const cashDifference = round2(Number(actualCash) - Number(expectedCash));
  const vatBreakdown = calculateInclusiveVat(grossSales, vat25Share, vat15Share, vat0Share);

  const createMutation = useMutation({
    mutationFn: async (data: ZReportFormValues) => {
      const registeredGross = round2(data.cardSales + data.vippsSales + data.expectedCash);
      const diff = round2(data.actualCash - data.expectedCash);
      const vat = calculateInclusiveVat(
        registeredGross,
        data.vat25Share,
        data.vat15Share,
        data.vat0Share
      );

      await api.zreports.create({
        date: new Date().toISOString(),
        grossSales: registeredGross,
        cardSales: round2(data.cardSales),
        vippsSales: round2(data.vippsSales),
        cashSales: round2(data.expectedCash),
        vat25: vat.vat25,
        vat15: vat.vat15,
        vat0: vat.vat0,
        expectedCash: round2(data.expectedCash),
        actualCash: round2(data.actualCash),
        cashDifference: diff,
        receiptUrl: '',
        status: 'completed',
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['zreports'] });
      void queryClient.invalidateQueries({ queryKey: ['transactions'] });
      onSuccess?.();
    },
  });

  const onSubmit = (data: ZReportFormValues) => {
    createMutation.mutate(data);
  };

  const inputClass =
    'w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-mono font-bold bg-[var(--card-bg)] text-[var(--text-base)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]';

  return (
    <form
      onSubmit={(e) => {
        void handleSubmit(onSubmit)(e);
      }}
      className="space-y-6"
    >
      <p className="text-xs font-bold tracking-widest text-[var(--text-muted)] border-l-4 border-[var(--border-brutal)] pl-3 py-1">
        {t('zreport_form.info_text')}
      </p>

      {cashDifference !== 0 && (
        <div
          className={cn(
            'p-4 border-4 border-[var(--border-brutal)] font-black tracking-widest text-lg flex justify-between items-center',
            cashDifference < 0 ? 'bg-red-600 text-white' : 'bg-yellow-400 text-zinc-950'
          )}
        >
          <span>{cashDifference < 0 ? t('zreports.shortage') : t('zreports.surplus')}</span>
          <span className="font-mono">
            {cashDifference > 0 ? '+' : ''}
            {formatCurrency(cashDifference, language)}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[var(--muted-bg)] p-4 border-4 border-[var(--border-brutal)]">
        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-cardSales`} className="block font-bold text-sm tracking-wider">
            {t('zreport_form.card_sales')}
          </label>
          <input
            id={`${idPrefix}-cardSales`}
            type="number"
            step="0.01"
            min={0}
            {...register('cardSales', { setValueAs: toNumber })}
            className={inputClass}
          />
          {errors.cardSales && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.cardSales.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-vippsSales`} className="block font-bold text-sm tracking-wider">
            {t('zreport_form.vipps_sales')}
          </label>
          <input
            id={`${idPrefix}-vippsSales`}
            type="number"
            step="0.01"
            min={0}
            {...register('vippsSales', { setValueAs: toNumber })}
            className={inputClass}
          />
          {errors.vippsSales && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.vippsSales.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor={`${idPrefix}-expectedCash`}
            className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
          >
            {t('zreport_form.expected_cash')}
          </label>
          <input
            id={`${idPrefix}-expectedCash`}
            type="number"
            step="0.01"
            min={0}
            {...register('expectedCash', { setValueAs: toNumber })}
            className={inputClass}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-actualCash`} className="block font-bold text-sm tracking-wider">
            {t('zreport_form.actual_cash')}
          </label>
          <input
            id={`${idPrefix}-actualCash`}
            type="number"
            step="0.01"
            min={0}
            {...register('actualCash', { setValueAs: toNumber })}
            className={`${inputClass} font-black text-xl`}
          />
        </div>
      </div>

      {/* Configurable Inclusive VAT Splits (25% / 15% / 0%) */}
      <div className="bg-[var(--muted-bg)] p-4 border-2 border-[var(--border-brutal)] space-y-4">
        <div className="font-black text-sm tracking-widest border-b-2 border-[var(--border-brutal)] pb-2">
          {t('zreport_form.vat_split_title')}
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor={`${idPrefix}-vat25`} className="block text-xs font-bold tracking-wider">
              {t('zreport_form.vat_25_share')}
            </label>
            <input
              id={`${idPrefix}-vat25`}
              type="number"
              min={0}
              max={100}
              {...register('vat25Share', { setValueAs: toNumber })}
              className={inputClass}
            />
            <div className="text-xs font-mono text-[var(--text-muted)]">
              MVA: {formatCurrency(vatBreakdown.vat25, language)}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor={`${idPrefix}-vat15`} className="block text-xs font-bold tracking-wider">
              {t('zreport_form.vat_15_share')}
            </label>
            <input
              id={`${idPrefix}-vat15`}
              type="number"
              min={0}
              max={100}
              {...register('vat15Share', { setValueAs: toNumber })}
              className={inputClass}
            />
            <div className="text-xs font-mono text-[var(--text-muted)]">
              MVA: {formatCurrency(vatBreakdown.vat15, language)}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor={`${idPrefix}-vat0`} className="block text-xs font-bold tracking-wider">
              {t('zreport_form.vat_0_share')}
            </label>
            <input
              id={`${idPrefix}-vat0`}
              type="number"
              min={0}
              max={100}
              {...register('vat0Share', { setValueAs: toNumber })}
              className={inputClass}
            />
            <div className="text-xs font-mono text-[var(--text-muted)]">
              Net: {formatCurrency(vatBreakdown.net0, language)}
            </div>
          </div>
        </div>
        {errors.vat0Share && (
          <p className="text-red-600 dark:text-red-400 font-bold text-xs">
            {t('zreport_form.vat_split_error')}
          </p>
        )}
      </div>

      <div className="bg-[var(--text-base)] text-[var(--bg-base)] p-4 flex justify-between items-center text-xl tracking-widest font-black border-2 border-[var(--border-brutal)]">
        <span>{t('zreport_form.gross_sales')}</span>
        <span className="font-mono">{formatCurrency(grossSales, language)}</span>
      </div>

      <div className="mt-8 flex justify-end">
        <Button type="submit" disabled={createMutation.isPending} className="w-full sm:w-auto" size="lg">
          {createMutation.isPending ? (
            <>
              <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
              {t('zreport_form.saving')}
            </>
          ) : (
            <>
              <FontAwesomeIcon icon={faSave} className="mr-2" aria-hidden="true" />
              {t('zreport_form.save_btn')}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
