import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSave, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from '../../lib/i18n';

const contactSchema = z.object({
  name: z.string().min(2, 'Navn må ha minst 2 tegn'),
  relationType: z.enum(['Kunde', 'Leverandør']),
  orgNumber: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => {
       if (!val) return true;
       return /^[0-9\s]+(\s?MVA)?$/i.test(val);
    }, 'Ugyldig, f.eks "123 456 789 MVA" for B2B'),
  email: z.string().email('Ugyldig e-post').optional().or(z.literal('')),
  paymentTermsDays: z.coerce.number().min(0).default(14),
  contactPerson: z.string().optional().default(''),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactForm({ onSuccess, initialData }: { onSuccess?: () => void, initialData?: any }) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const { register, handleSubmit, watch, formState: { errors } } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: initialData || {
      relationType: 'Kunde',
      paymentTermsDays: 14,
      orgNumber: '',
      email: '',
      contactPerson: ''
    }
  });

  const relationType = watch('relationType');

  const createMutation = useMutation({
    mutationFn: async (data: ContactFormValues) => {
      if (initialData?.id) {
         await api.contacts.update(initialData.id, data);
      } else {
         await api.contacts.create(data as any);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      onSuccess?.();
    }
  });

  const onSubmit = (data: ContactFormValues) => {
    createMutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2 col-span-full">
          <label className="font-bold text-sm tracking-wider">{t('contact_form.relation_type')}</label>
          <select 
            {...register('relationType')} 
            className="w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-[var(--border-brutal)] bg-[var(--card-bg)] text-[var(--text-base)]"
          >
            <option value="Kunde" className="bg-[var(--card-bg)] text-[var(--text-base)]">{t('contact_form.customer')}</option>
            <option value="Leverandør" className="bg-[var(--card-bg)] text-[var(--text-base)]">{t('contact_form.vendor')}</option>
          </select>
        </div>

        <div className="space-y-2 col-span-full">
          <label className="font-bold text-sm tracking-wider">{t('contact_form.name')}</label>
          <input 
            {...register('name')} 
            className="w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-[var(--border-brutal)] bg-[var(--card-bg)] text-[var(--text-base)]"
          />
          {errors.name && <p className="text-red-600 font-bold text-xs">{errors.name.message}</p>}
        </div>

        <div className="space-y-2">
          <label className="font-bold text-sm tracking-wider">{t('contact_form.org_number')} {relationType === 'Leverandør' ? '*' : '(For B2B)'}</label>
          <input 
            {...register('orgNumber')} 
            className="w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[var(--border-brutal)] bg-[var(--card-bg)] text-[var(--text-base)]"
          />
          {errors.orgNumber && <p className="text-red-600 font-bold text-xs">{errors.orgNumber.message}</p>}
        </div>

        <div className="space-y-2">
          <label className="font-bold text-sm tracking-wider">{t('contact_form.email')}</label>
          <input 
            {...register('email')} 
            className="w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-[var(--border-brutal)] bg-[var(--card-bg)] text-[var(--text-base)]"
          />
          {errors.email && <p className="text-red-600 font-bold text-xs">{errors.email.message}</p>}
        </div>

        <div className="space-y-2">
          <label className="font-bold text-sm tracking-wider">{t('contact_form.credit_days')}</label>
          <input 
            type="number"
            {...register('paymentTermsDays')} 
            className="w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-bold focus:outline-none focus:ring-2 focus:ring-[var(--border-brutal)] bg-[var(--card-bg)] text-[var(--text-base)] relative z-10"
          />
        </div>
      </div>

      <div className="mt-8 flex justify-end">
        <Button 
          type="submit" 
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? (
            <><FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" /> {t('contact_form.saving')}</>
          ) : (
            <><FontAwesomeIcon icon={faSave} className="mr-2" /> {t('contact_form.save_btn')}</>
          )}
        </Button>
      </div>
    </form>
  );
}
