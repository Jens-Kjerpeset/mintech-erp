import { useEffect, useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSave, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import type { Product } from '../../types/schema';

const productSchema = z.object({
  type: z.enum(['physical', 'service']),
  name: z.string().min(2, 'Navn kreves'),
  sku: z.string().min(1, 'SKU kreves'),
  unit: z.string().min(1, 'Enhet kreves'),
  costPriceExVat: z.number().min(0, 'Ugyldig pris'),
  salesPriceIncVat: z.number().min(0, 'Ugyldig pris'),
  vatRate: z.number().min(0),
  stockQuantity: z.number().nullable(),
  warningLimit: z.number().nullable(),
  supplierId: z.string(),
});

type ProductFormValues = z.infer<typeof productSchema>;

const toNumber = (val: unknown): number => {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

const toNullableNumber = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null;
  const parsed = Number(val);
  return Number.isNaN(parsed) ? null : parsed;
};

export function ProductForm({
  onSuccess,
  initialData,
}: {
  onSuccess?: () => void;
  initialData?: Product;
}) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const idPrefix = useId();

  const { data: contacts } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => api.contacts.list(),
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      type: initialData?.type === 'service' ? 'service' : 'physical',
      name: initialData?.name ?? '',
      sku: initialData?.sku ?? '',
      unit: initialData?.unit ?? 'stk',
      costPriceExVat: initialData?.costPriceExVat ?? 0,
      salesPriceIncVat: initialData?.salesPriceIncVat ?? 0,
      vatRate: initialData?.vatRate ?? 25,
      stockQuantity: initialData ? initialData.stockQuantity : 0,
      warningLimit: initialData ? initialData.warningLimit : 5,
      supplierId: initialData?.supplierId ?? '',
    },
  });

  const selectedType = useWatch({ control, name: 'type' });

  useEffect(() => {
    if (selectedType === 'service') {
      setValue('stockQuantity', null);
      setValue('warningLimit', null);
    } else if (selectedType === 'physical' && initialData?.stockQuantity === undefined) {
      setValue('stockQuantity', 0);
      setValue('warningLimit', 5);
    }
  }, [selectedType, setValue, initialData]);

  const saveMutation = useMutation({
    mutationFn: async (data: ProductFormValues) => {
      if (initialData?.id) {
        await api.products.update(initialData.id, data);
      } else {
        await api.products.create(data);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      onSuccess?.();
    },
  });

  const onSubmit = (data: ProductFormValues) => {
    saveMutation.mutate(data);
  };

  const inputClass =
    'w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-bold bg-[var(--card-bg)] text-[var(--text-base)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]';

  return (
    <form
      onSubmit={(e) => {
        void handleSubmit(onSubmit)(e);
      }}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[var(--muted-bg)] p-4 border-2 border-[var(--border-brutal)]">
        <div className="space-y-2 col-span-full mb-2">
          <label htmlFor={`${idPrefix}-type`} className="block font-bold text-sm tracking-wider">
            {t('product_form.type')}
          </label>
          <select id={`${idPrefix}-type`} {...register('type')} className={`${inputClass} tracking-widest text-sm`}>
            <option value="physical">{t('product_form.type_physical')}</option>
            <option value="service">{t('product_form.type_service')}</option>
          </select>
        </div>

        <div className="space-y-2 col-span-full">
          <label htmlFor={`${idPrefix}-name`} className="block font-bold text-sm tracking-wider">
            {t('product_form.name')}
          </label>
          <input id={`${idPrefix}-name`} {...register('name')} className={inputClass} />
          {errors.name && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-sku`} className="block font-bold text-sm tracking-wider">
            {t('product_form.sku')}
          </label>
          <input id={`${idPrefix}-sku`} {...register('sku')} className={`${inputClass} font-mono`} />
          {errors.sku && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">{errors.sku.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-unit`} className="block font-bold text-sm tracking-wider">
            {t('product_form.unit')}
          </label>
          <input
            id={`${idPrefix}-unit`}
            {...register('unit')}
            placeholder={t('product_form.unit_placeholder')}
            className={inputClass}
          />
          {errors.unit && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">{errors.unit.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-costPrice`} className="block font-bold text-sm tracking-wider">
            {t('product_form.cost_price')}
          </label>
          <input
            id={`${idPrefix}-costPrice`}
            type="number"
            step="0.01"
            min={0}
            {...register('costPriceExVat', { setValueAs: toNumber })}
            className={`${inputClass} font-mono`}
          />
          {errors.costPriceExVat && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.costPriceExVat.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-salesPrice`} className="block font-bold text-sm tracking-wider">
            {t('product_form.sales_price')}
          </label>
          <input
            id={`${idPrefix}-salesPrice`}
            type="number"
            step="0.01"
            min={0}
            {...register('salesPriceIncVat', { setValueAs: toNumber })}
            className={`${inputClass} font-mono`}
          />
          {errors.salesPriceIncVat && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.salesPriceIncVat.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-vatRate`} className="block font-bold text-sm tracking-wider">
            {t('product_form.vat_rate')}
          </label>
          <select
            id={`${idPrefix}-vatRate`}
            {...register('vatRate', { setValueAs: toNumber })}
            className={`${inputClass} font-mono`}
          >
            <option value={25}>{t('product_form.vat_25')}</option>
            <option value={15}>{t('product_form.vat_15')}</option>
            <option value={12}>{t('product_form.vat_12')}</option>
            <option value={0}>{t('product_form.vat_0')}</option>
          </select>
          {errors.vatRate && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.vatRate.message}
            </p>
          )}
        </div>

        <div className="space-y-2 col-span-full">
          <label htmlFor={`${idPrefix}-supplier`} className="block font-bold text-sm tracking-wider">
            {t('product_form.supplier')}
          </label>
          <select id={`${idPrefix}-supplier`} {...register('supplierId')} className={inputClass}>
            <option value="">{t('product_form.supplier_none')}</option>
            {contacts
              ?.filter((c) => c.relationType === 'Leverandør')
              .map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contact.name} ({contact.orgNumber})
                </option>
              ))}
          </select>
        </div>

        {selectedType === 'physical' && (
          <>
            <div className="space-y-2">
              <label htmlFor={`${idPrefix}-stock`} className="block font-bold text-sm tracking-wider">
                {t('product_form.active_stock')}
              </label>
              <input
                id={`${idPrefix}-stock`}
                type="number"
                min={0}
                {...register('stockQuantity', { setValueAs: toNullableNumber })}
                className={`${inputClass} font-mono font-black text-xl`}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor={`${idPrefix}-warning`} className="block font-bold text-sm tracking-wider">
                {t('product_form.warning_limit')}
              </label>
              <input
                id={`${idPrefix}-warning`}
                type="number"
                min={0}
                {...register('warningLimit', { setValueAs: toNullableNumber })}
                className={`${inputClass} font-mono`}
              />
            </div>
          </>
        )}
      </div>

      <div className="mt-8 flex justify-end">
        <Button type="submit" disabled={saveMutation.isPending} className="w-full sm:w-auto min-h-[50px] text-lg px-8">
          {saveMutation.isPending ? (
            <>
              <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
              {t('product_form.saving')}
            </>
          ) : (
            <>
              <FontAwesomeIcon icon={faSave} className="mr-2" aria-hidden="true" />
              {t('product_form.save_btn')}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
