import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrash, faPlus, faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency, round2 } from '../../lib/format';
import type { Invoice } from '../../types/schema';

const invoiceItemSchema = z.object({
  productId: z.string(),
  description: z.string().min(1, 'Beskrivelse påkrevd'),
  quantity: z.number().min(1, 'Må være > 0'),
  price: z.number().min(0, 'Ugyldig pris'),
  vatRate: z.number().min(0, 'Ugyldig MVA'),
});

const invoiceSchema = z.object({
  contactId: z.string().min(1, 'Du må velge en kunde'),
  clientName: z.string().min(1, 'Kundenavn mangler fra register'),
  clientEmail: z.string().email('Ugyldig e-post').or(z.literal('')),
  issueDate: z.string().min(10, 'Gyldig dato påkrevd'),
  dueDate: z.string().min(10, 'Gyldig dato påkrevd'),
  status: z.enum(['sent', 'paid', 'overdue']),
  notes: z.string(),
  items: z.array(invoiceItemSchema).min(1, 'Minst én vare påkrevd'),
});

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

const toNumber = (val: unknown): number => {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

const createDefaultInvoiceValues = (): InvoiceFormValues => {
  const now = new Date();
  const due = new Date(now);
  due.setDate(due.getDate() + 14);
  return {
    contactId: '',
    clientName: '',
    clientEmail: '',
    issueDate: now.toISOString().split('T')[0],
    dueDate: due.toISOString().split('T')[0],
    status: 'sent',
    notes: '',
    items: [{ productId: '', description: '', quantity: 1, price: 0, vatRate: 25 }],
  };
};

export function InvoiceForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t, language } = useTranslation();
  const [initialDefaults] = useState<InvoiceFormValues>(createDefaultInvoiceValues);

  const { data: contacts } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => api.contacts.list(),
  });

  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: () => api.products.list(),
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: initialDefaults,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const selectedContactId = useWatch({ control, name: 'contactId' });
  const issueDateStr = useWatch({ control, name: 'issueDate' });

  useEffect(() => {
    if (selectedContactId && contacts) {
      const contact = contacts.find((c) => c.id === selectedContactId);
      if (contact) {
        setValue('clientName', contact.name, { shouldValidate: true });
        setValue('clientEmail', contact.email ?? '');

        const terms = contact.paymentTermsDays ?? 14;
        const issue = new Date(issueDateStr);
        if (!Number.isNaN(issue.getTime())) {
          const due = new Date(issue.getTime() + terms * 86400000);
          setValue('dueDate', due.toISOString().split('T')[0]);
        }
      }
    }
  }, [selectedContactId, issueDateStr, contacts, setValue]);

  const watchedItems = useWatch({ control, name: 'items' });
  const items = watchedItems ?? [];
  const subtotal = round2(
    items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.price || 0), 0)
  );
  const totalVat = round2(
    items.reduce(
      (sum, item) =>
        sum + Number(item.quantity || 0) * Number(item.price || 0) * (Number(item.vatRate || 0) / 100),
      0
    )
  );
  const total = round2(subtotal + totalVat);

  const createMutation = useMutation({
    mutationFn: (payload: Omit<Invoice, 'id'>) => api.invoices.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void navigate('/invoices');
    },
  });

  const handleProductSelect = (index: number, productId: string) => {
    setValue(`items.${index}.productId`, productId);
    if (!productId || !products) return;
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const priceExVat = round2(product.salesPriceIncVat / (1 + product.vatRate / 100));
    setValue(`items.${index}.description`, product.name, { shouldValidate: true });
    setValue(`items.${index}.price`, priceExVat, { shouldValidate: true });
    setValue(`items.${index}.vatRate`, product.vatRate, { shouldValidate: true });
  };

  const onSubmit = (data: InvoiceFormValues) => {
    createMutation.mutate({
      clientName: data.clientName,
      clientEmail: data.clientEmail || undefined,
      issueDate: data.issueDate,
      dueDate: data.dueDate,
      status: data.status,
      notes: data.notes || undefined,
      subtotal,
      taxRate: data.items.length > 0 ? Math.max(...data.items.map((i) => i.vatRate)) : 25,
      total,
      items: data.items.map((i) => ({
        ...i,
        id: crypto.randomUUID(),
        productId: i.productId || crypto.randomUUID(),
      })),
    });
  };

  const fieldClass =
    'w-full border-2 border-[var(--border-brutal)] px-4 py-2 font-bold bg-[var(--card-bg)] text-[var(--text-base)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 pt-2">
      <div className="flex flex-col items-start gap-4 border-b-4 border-[var(--border-brutal)] pb-4">
        <button
          onClick={() => {
            void navigate(-1);
          }}
          type="button"
          className="flex items-center gap-2 font-bold tracking-widest text-[var(--text-muted)] hover:text-[var(--text-base)] transition-colors min-h-[44px] min-w-[44px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
        >
          <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
          {t('invoice_form.back')}
        </button>

        <h1 className="text-3xl font-black tracking-widest">{t('invoice_form.title')}</h1>
      </div>

      <form
        onSubmit={(e) => {
          void handleSubmit(onSubmit)(e);
        }}
        className="space-y-6"
      >
        <Card>
          <CardHeader>
            <CardTitle>{t('invoice_form.client_details')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 col-span-full md:col-span-1">
              <label htmlFor="invoice-contactId" className="block font-bold text-sm tracking-wider">
                {t('invoice_form.select_client')}
              </label>
              <select id="invoice-contactId" {...register('contactId')} className={fieldClass}>
                <option value="">{t('invoice_form.select_placeholder')}</option>
                {contacts
                  ?.filter((c) => c.relationType === 'Kunde' || c.relationType === 'Alle')
                  .map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.name} ({contact.orgNumber || t('invoice_form.no_org')})
                    </option>
                  ))}
              </select>
              {errors.contactId && (
                <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                  {errors.contactId.message}
                </p>
              )}

              <input type="hidden" {...register('clientName')} />
              <input type="hidden" {...register('clientEmail')} />
            </div>

            <div className="space-y-2 hidden md:block" />

            <div className="space-y-2">
              <label htmlFor="invoice-issueDate" className="block font-bold text-sm tracking-wider">
                {t('invoice_form.issue_date')}
              </label>
              <input id="invoice-issueDate" type="date" {...register('issueDate')} className={fieldClass} />
            </div>
            <div className="space-y-2">
              <label htmlFor="invoice-dueDate" className="block font-bold text-sm tracking-wider">
                {t('invoice_form.due_date_auto')}
              </label>
              <input
                id="invoice-dueDate"
                type="date"
                {...register('dueDate')}
                className="w-full border-2 border-[var(--border-brutal)] px-4 py-2 font-bold bg-[var(--muted-bg)] text-[var(--text-base)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
                readOnly
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row justify-between items-center space-y-0">
            <CardTitle>{t('invoice_form.line_items')}</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                append({ productId: '', description: '', quantity: 1, price: 0, vatRate: 25 })
              }
            >
              <FontAwesomeIcon icon={faPlus} className="mr-2" aria-hidden="true" />
              {t('invoice_form.add_item')}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="flex flex-col gap-3 bg-[var(--muted-bg)] p-4 border-2 border-[var(--border-brutal)]"
              >
                {/* Inventory Product Picker */}
                {products && products.length > 0 && (
                  <div className="space-y-1">
                    <label
                      htmlFor={`item-product-${index}`}
                      className="block text-xs font-bold tracking-wider text-[var(--text-muted)]"
                    >
                      {t('invoice_form.pick_product')}
                    </label>
                    <select
                      id={`item-product-${index}`}
                      value={items[index]?.productId ?? ''}
                      onChange={(e) => handleProductSelect(index, e.target.value)}
                      className={fieldClass}
                    >
                      <option value="">{t('invoice_form.custom_item')}</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.sku} — {product.name} ({formatCurrency(product.salesPriceIncVat, language)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-end">
                  <div className="flex-1 space-y-1">
                    <label
                      htmlFor={`item-desc-${index}`}
                      className="block text-xs font-bold tracking-wider text-[var(--text-muted)]"
                    >
                      {t('invoice_form.desc_label')}
                    </label>
                    <input
                      id={`item-desc-${index}`}
                      placeholder={t('invoice_form.desc_placeholder')}
                      {...register(`items.${index}.description`)}
                      className={fieldClass}
                    />
                    {errors.items?.[index]?.description && (
                      <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                        {errors.items[index]?.description?.message}
                      </p>
                    )}
                  </div>

                  <div className="w-full md:w-24 space-y-1">
                    <label
                      htmlFor={`item-qty-${index}`}
                      className="block text-xs font-bold tracking-wider text-[var(--text-muted)]"
                    >
                      {t('invoice_form.qty_label')}
                    </label>
                    <input
                      id={`item-qty-${index}`}
                      type="number"
                      min={1}
                      placeholder={t('invoice_form.qty_placeholder')}
                      {...register(`items.${index}.quantity`, { setValueAs: toNumber })}
                      className={fieldClass}
                    />
                  </div>

                  <div className="w-full md:w-36 space-y-1">
                    <label
                      htmlFor={`item-price-${index}`}
                      className="block text-xs font-bold tracking-wider text-[var(--text-muted)]"
                    >
                      {t('invoice_form.price_label')}
                    </label>
                    <input
                      id={`item-price-${index}`}
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder={t('invoice_form.price_placeholder')}
                      {...register(`items.${index}.price`, { setValueAs: toNumber })}
                      className={fieldClass}
                    />
                  </div>

                  <div className="w-full md:w-24 space-y-1">
                    <label
                      htmlFor={`item-vat-${index}`}
                      className="block text-xs font-bold tracking-wider text-[var(--text-muted)]"
                    >
                      {t('invoice_form.vat_label')}
                    </label>
                    <select
                      id={`item-vat-${index}`}
                      {...register(`items.${index}.vatRate`, { setValueAs: toNumber })}
                      className={fieldClass}
                    >
                      <option value={25}>25%</option>
                      <option value={15}>15%</option>
                      <option value={0}>0%</option>
                    </select>
                  </div>

                  <Button
                    type="button"
                    variant="destructive"
                    size="icon"
                    onClick={() => remove(index)}
                    disabled={fields.length <= 1}
                    aria-label={t('invoice_form.remove_item')}
                    className="w-full md:w-11 h-[44px] shrink-0"
                  >
                    <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
            {errors.items?.root && (
              <p className="text-red-600 dark:text-red-400 font-bold text-sm tracking-wider mt-2">
                {errors.items.root.message}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-[var(--text-base)] text-[var(--bg-base)]">
          <CardContent className="p-6">
            <div className="flex justify-between items-center border-b border-[var(--bg-base)]/20 pb-4 mb-4">
              <span className="font-bold tracking-widest opacity-70">
                {t('invoice_detail.subtotal')}
              </span>
              <span className="font-black font-mono text-xl">
                {formatCurrency(subtotal, language)}
              </span>
            </div>
            <div className="flex justify-between items-center border-b border-[var(--bg-base)]/20 pb-4 mb-4">
              <span className="font-bold tracking-widest opacity-70">
                {t('invoice_detail.vat')}
              </span>
              <span className="font-black font-mono text-xl">
                {formatCurrency(totalVat, language)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="font-black tracking-widest text-2xl">
                {t('invoice_detail.total')}
              </span>
              <span className="font-black font-mono text-4xl">
                {formatCurrency(total, language)}
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4 mt-8">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            onClick={() => {
              void navigate(-1);
            }}
          >
            {t('invoice_form.cancel')}
          </Button>
          <Button type="submit" className="min-h-[44px]" disabled={createMutation.isPending}>
            {createMutation.isPending ? t('invoice_form.saving') : t('invoice_form.create_btn')}
          </Button>
        </div>
      </form>
    </div>
  );
}
