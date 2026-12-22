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
import type { Contact } from '../../types/schema';

const contactSchema = z.object({
  name: z.string().min(2, 'Navn må ha minst 2 tegn'),
  relationType: z.enum(['Kunde', 'Leverandør']),
  orgNumber: z
    .string()
    .refine(
      (val) => !val || /^[0-9\s]+(\s?MVA)?$/i.test(val),
      'Ugyldig, f.eks "123 456 789 MVA" for B2B'
    ),
  email: z.string().email('Ugyldig e-post').or(z.literal('')),
  paymentTermsDays: z.number().min(0, 'Må være 0 eller større'),
  contactPerson: z.string(),
});

type ContactFormValues = z.infer<typeof contactSchema>;

const toNumber = (val: unknown): number => {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

export function ContactForm({
  onSuccess,
  initialData,
}: {
  onSuccess?: () => void;
  initialData?: Contact;
}) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const idPrefix = useId();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: initialData?.name ?? '',
      relationType: initialData?.relationType === 'Leverandør' ? 'Leverandør' : 'Kunde',
      orgNumber: initialData?.orgNumber ?? '',
      email: initialData?.email ?? '',
      paymentTermsDays: initialData?.paymentTermsDays ?? 14,
      contactPerson: initialData?.contactPerson ?? '',
    },
  });

  const relationType = useWatch({ control, name: 'relationType' });

  const saveMutation = useMutation({
    mutationFn: async (data: ContactFormValues) => {
      if (initialData?.id) {
        await api.contacts.update(initialData.id, data);
      } else {
        await api.contacts.create(data);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      onSuccess?.();
    },
  });

  const onSubmit = (data: ContactFormValues) => {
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2 col-span-full">
          <label htmlFor={`${idPrefix}-relationType`} className="block font-bold text-sm tracking-wider">
            {t('contact_form.relation_type')}
          </label>
          <select id={`${idPrefix}-relationType`} {...register('relationType')} className={inputClass}>
            <option value="Kunde">{t('contact_form.customer')}</option>
            <option value="Leverandør">{t('contact_form.vendor')}</option>
          </select>
        </div>

        <div className="space-y-2 col-span-full">
          <label htmlFor={`${idPrefix}-name`} className="block font-bold text-sm tracking-wider">
            {t('contact_form.name')}
          </label>
          <input
            id={`${idPrefix}-name`}
            autoComplete="organization"
            {...register('name')}
            className={inputClass}
          />
          {errors.name && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-orgNumber`} className="block font-bold text-sm tracking-wider">
            {t('contact_form.org_number')}{' '}
            {relationType === 'Leverandør' ? '*' : t('contact_form.org_b2b_hint')}
          </label>
          <input
            id={`${idPrefix}-orgNumber`}
            {...register('orgNumber')}
            className={`${inputClass} font-mono`}
          />
          {errors.orgNumber && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.orgNumber.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-email`} className="block font-bold text-sm tracking-wider">
            {t('contact_form.email')}
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            autoComplete="email"
            {...register('email')}
            className={inputClass}
          />
          {errors.email && (
            <p className="text-red-600 dark:text-red-400 font-bold text-xs">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor={`${idPrefix}-creditDays`} className="block font-bold text-sm tracking-wider">
            {t('contact_form.credit_days')}
          </label>
          <input
            id={`${idPrefix}-creditDays`}
            type="number"
            min={0}
            {...register('paymentTermsDays', { setValueAs: toNumber })}
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-8 flex justify-end">
        <Button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? (
            <>
              <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
              {t('contact_form.saving')}
            </>
          ) : (
            <>
              <FontAwesomeIcon icon={faSave} className="mr-2" aria-hidden="true" />
              {t('contact_form.save_btn')}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
