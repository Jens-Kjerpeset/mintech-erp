import { useEffect, useState } from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAppStore, type ThemePreference } from '../../store/useAppStore';
import { cn } from '../../lib/utils';
import { useTranslation } from '../../lib/i18n';
import { Button } from '../../components/ui/button';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '../../components/ui/accordion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faSave,
  faSpinner,
  faBuilding,
  faCreditCard,
  faGear,
  faPalette,
  faSun,
  faMoon,
  faDesktop,
  faIdCard,
  faCheckCircle,
  faTimes,
} from '@fortawesome/free-solid-svg-icons';

const settingsSchema = z.object({
  id: z.string(),
  companyName: z.string().min(2, 'Selskapsnavn må ha minst 2 tegn'),
  orgNumber: z
    .string()
    .min(9, 'Ugyldig organisasjonsnummer')
    .regex(/^[0-9\s]+(\s?MVA)?$/i, 'Må være gyldig format, f.eks "123 456 789 MVA"'),
  companyAddress: z.string().min(2, 'Gateadresse kreves'),
  companyZipCode: z.string().min(4, 'Postnummer kreves'),
  companyCity: z.string().min(2, 'Poststed kreves'),
  bankAccount: z.string().min(5, 'Gyldig kontonummer kreves'),
  iban: z.string(),
  swift: z.string(),
  vippsNumber: z.string(),
  logoUrl: z.string(),
  defaultCreditDays: z.number().min(0, 'Må være 0 eller større'),
  nextInvoiceNumber: z.number().min(1, 'Fakturanummer må være minst 1'),
  defaultNote: z.string(),
  priceDisplay: z.string(),
  mvaTerm: z.enum(['BiMonthly', 'Yearly']),
  fiscalYear: z.string(),
  psd2Connected: z.boolean(),
  izettleConnected: z.boolean(),
  altinnConnected: z.boolean(),
  language: z.enum(['no', 'en']),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

const FIELD_TO_SECTION: Record<keyof SettingsFormValues, string> = {
  id: 'juridisk',
  companyName: 'juridisk',
  orgNumber: 'juridisk',
  companyAddress: 'juridisk',
  companyZipCode: 'juridisk',
  companyCity: 'juridisk',
  bankAccount: 'betaling',
  iban: 'betaling',
  swift: 'betaling',
  vippsNumber: 'betaling',
  defaultCreditDays: 'system',
  nextInvoiceNumber: 'system',
  priceDisplay: 'system',
  mvaTerm: 'system',
  fiscalYear: 'system',
  psd2Connected: 'system',
  izettleConnected: 'system',
  altinnConnected: 'system',
  language: 'system',
  logoUrl: 'profilering',
  defaultNote: 'profilering',
};

const EMPTY_DEFAULTS: SettingsFormValues = {
  id: 'default',
  companyName: '',
  orgNumber: '',
  companyAddress: '',
  companyZipCode: '',
  companyCity: '',
  bankAccount: '',
  iban: '',
  swift: '',
  vippsNumber: '',
  logoUrl: '',
  defaultCreditDays: 14,
  nextInvoiceNumber: 10001,
  defaultNote: '',
  priceDisplay: 'ExVat',
  mvaTerm: 'BiMonthly',
  fiscalYear: String(new Date().getFullYear()),
  psd2Connected: false,
  izettleConnected: false,
  altinnConnected: false,
  language: 'no',
};

const toNumber = (val: unknown): number => {
  if (typeof val === 'number') return Number.isNaN(val) ? 0 : val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

export function SettingsForm() {
  const queryClient = useQueryClient();
  const theme = useAppStore((state) => state.theme);
  const setTheme = useAppStore((state) => state.setTheme);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const { t } = useTranslation();
  const [openSection, setOpenSection] = useState<string | undefined>('juridisk');
  const [savedToast, setSavedToast] = useState(false);

  const { data: initialSettings, isLoading: isFetching } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.settings.get(),
  });

  const { data: invoices } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.invoices.list(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: EMPTY_DEFAULTS,
  });

  useEffect(() => {
    if (initialSettings) {
      reset({
        ...EMPTY_DEFAULTS,
        ...initialSettings,
        mvaTerm: initialSettings.mvaTerm === 'Yearly' ? 'Yearly' : 'BiMonthly',
        language: initialSettings.language === 'en' ? 'en' : 'no',
      });
    }
  }, [initialSettings, reset]);

  useEffect(() => {
    if (!savedToast) return;
    const timer = window.setTimeout(() => setSavedToast(false), 3500);
    return () => window.clearTimeout(timer);
  }, [savedToast]);

  const updateMutation = useMutation({
    mutationFn: async (data: SettingsFormValues) => {
      await api.settings.update(data);
      return data;
    },
    onSuccess: (saved) => {
      setLanguage(saved.language);
      setSavedToast(true);
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
  });

  const onSubmit = (data: SettingsFormValues) => {
    updateMutation.mutate(data);
  };

  const onInvalid = (fieldErrors: FieldErrors<SettingsFormValues>) => {
    const firstKey = Object.keys(fieldErrors)[0] as keyof SettingsFormValues | undefined;
    if (firstKey && FIELD_TO_SECTION[firstKey]) {
      setOpenSection(FIELD_TO_SECTION[firstKey]);
    }
  };

  const hasInvoices = Boolean(invoices && invoices.length > 0);

  if (isFetching) {
    return (
      <div className="text-xl font-bold animate-pulse p-4 tracking-widest" role="status">
        {t('settings.loading')}
      </div>
    );
  }

  const inputClass =
    'w-full border-2 border-[var(--border-brutal)] px-4 py-3 font-bold bg-[var(--card-bg)] text-[var(--text-base)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]';

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    icon: typeof faSun;
    swatchClass: string;
    iconClass: string;
    textClass: string;
  }> = [
    {
      value: 'system',
      label: t('settings.theme_system'),
      icon: faDesktop,
      swatchClass: 'bg-[var(--muted-bg)] border-[var(--border-brutal)]',
      iconClass: 'text-[var(--text-base)]',
      textClass: 'text-[var(--text-base)]',
    },
    {
      value: 'light',
      label: t('settings.theme_light'),
      icon: faSun,
      swatchClass: 'bg-white border-zinc-900',
      iconClass: 'text-zinc-950',
      textClass: 'text-zinc-950',
    },
    {
      value: 'dark',
      label: t('settings.theme_dark'),
      icon: faMoon,
      swatchClass: 'bg-zinc-950 border-zinc-600',
      iconClass: 'text-white',
      textClass: 'text-white',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto pb-32">
      <div className="border-b-4 border-[var(--border-brutal)] pb-2 mb-6">
        <h1 className="text-3xl font-black tracking-widest">{t('settings.title')}</h1>
      </div>

      {/* Live Save Confirmation Toast */}
      {savedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 md:top-6 right-4 z-50 flex items-center gap-3 border-4 border-[var(--border-brutal)] bg-green-600 text-white px-5 py-3 font-black tracking-wider shadow-[4px_4px_0_0_var(--shadow-brutal)]"
        >
          <FontAwesomeIcon icon={faCheckCircle} aria-hidden="true" />
          <span>{t('settings.saved_toast')}</span>
          <button
            type="button"
            onClick={() => setSavedToast(false)}
            aria-label={t('app.close')}
            className="ml-2 p-1 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
          >
            <FontAwesomeIcon icon={faTimes} aria-hidden="true" />
          </button>
        </div>
      )}

      <form
        id="settings-form"
        onSubmit={(e) => {
          void handleSubmit(onSubmit, onInvalid)(e);
        }}
      >
        <Accordion
          type="single"
          collapsible
          value={openSection}
          onValueChange={setOpenSection}
          className="space-y-6"
        >
          {/* Section 1: Legal Information */}
          <AccordionItem value="juridisk">
            <AccordionTrigger>
              <span className="flex items-center gap-3">
                <FontAwesomeIcon icon={faBuilding} className="text-[var(--text-muted)]" aria-hidden="true" />
                {t('settings.legal')}
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="input-companyName"
                  className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                >
                  {t('settings.legal_name')}
                </label>
                <input
                  id="input-companyName"
                  {...register('companyName')}
                  className={cn(inputClass, 'text-lg')}
                  placeholder="Mintech AS"
                />
                {errors.companyName && (
                  <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                    {errors.companyName.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="input-orgNumber"
                  className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                >
                  {t('settings.legal_org')}
                </label>
                <input
                  id="input-orgNumber"
                  {...register('orgNumber')}
                  className={cn(inputClass, 'font-mono')}
                  placeholder="123 456 789 MVA"
                />
                {errors.orgNumber && (
                  <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                    {errors.orgNumber.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="input-companyAddress"
                  className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                >
                  {t('settings.legal_address')}
                </label>
                <input
                  id="input-companyAddress"
                  {...register('companyAddress')}
                  className={inputClass}
                  placeholder="Storgata 1"
                />
                {errors.companyAddress && (
                  <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                    {errors.companyAddress.message}
                  </p>
                )}
              </div>

              <div className="flex flex-row gap-4">
                <div className="space-y-2 w-1/3">
                  <label
                    htmlFor="input-companyZipCode"
                    className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                  >
                    {t('settings.legal_zip')}
                  </label>
                  <input
                    id="input-companyZipCode"
                    {...register('companyZipCode')}
                    className={cn(inputClass, 'font-mono')}
                    placeholder="0000"
                  />
                  {errors.companyZipCode && (
                    <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                      {errors.companyZipCode.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2 flex-1">
                  <label
                    htmlFor="input-companyCity"
                    className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                  >
                    {t('settings.legal_city')}
                  </label>
                  <input
                    id="input-companyCity"
                    {...register('companyCity')}
                    className={inputClass}
                    placeholder="Oslo"
                  />
                  {errors.companyCity && (
                    <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                      {errors.companyCity.message}
                    </p>
                  )}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Section 2: Payment Information */}
          <AccordionItem value="betaling">
            <AccordionTrigger>
              <span className="flex items-center gap-3">
                <FontAwesomeIcon icon={faCreditCard} className="text-[var(--text-muted)]" aria-hidden="true" />
                {t('settings.payment')}
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="input-bankAccount"
                  className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                >
                  {t('settings.payment_bank')}
                </label>
                <input
                  id="input-bankAccount"
                  {...register('bankAccount')}
                  className={cn(inputClass, 'font-mono text-xl')}
                  placeholder="0000.00.00000"
                />
                {errors.bankAccount && (
                  <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                    {errors.bankAccount.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="input-vippsNumber"
                  className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                >
                  {t('settings.payment_vipps')}
                </label>
                <input
                  id="input-vippsNumber"
                  {...register('vippsNumber')}
                  className={cn(inputClass, 'font-mono')}
                  placeholder="12345"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label
                    htmlFor="input-iban"
                    className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                  >
                    {t('settings.payment_iban')}
                  </label>
                  <input id="input-iban" {...register('iban')} className={cn(inputClass, 'font-mono')} />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="input-swift"
                    className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                  >
                    {t('settings.payment_swift')}
                  </label>
                  <input id="input-swift" {...register('swift')} className={cn(inputClass, 'font-mono')} />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Section 3: System & Billing */}
          <AccordionItem value="system">
            <AccordionTrigger>
              <span className="flex items-center gap-3">
                <FontAwesomeIcon icon={faGear} className="text-[var(--text-muted)]" aria-hidden="true" />
                {t('settings.system')}
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label
                    htmlFor="input-nextInvoiceNumber"
                    className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                  >
                    {t('settings.system_next_inv')}
                  </label>
                  <input
                    id="input-nextInvoiceNumber"
                    type="number"
                    readOnly={hasInvoices}
                    aria-describedby={hasInvoices ? 'next-inv-locked-hint' : undefined}
                    {...register('nextInvoiceNumber', { setValueAs: toNumber })}
                    className={cn(
                      inputClass,
                      'font-mono',
                      hasInvoices && 'opacity-60 cursor-not-allowed bg-[var(--muted-bg)]'
                    )}
                  />
                  {hasInvoices && (
                    <p id="next-inv-locked-hint" className="text-[var(--text-muted)] font-bold text-xs">
                      {t('settings.system_next_inv_locked')}
                    </p>
                  )}
                  {errors.nextInvoiceNumber && (
                    <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                      {errors.nextInvoiceNumber.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="input-mvaTerm"
                    className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                  >
                    {t('settings.system_mva')}
                  </label>
                  <select id="input-mvaTerm" {...register('mvaTerm')} className={inputClass}>
                    <option value="BiMonthly">{t('settings.system_mva_bimo')}</option>
                    <option value="Yearly">{t('settings.system_mva_year')}</option>
                  </select>
                  {errors.mvaTerm && (
                    <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                      {errors.mvaTerm.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label
                    htmlFor="input-defaultCreditDays"
                    className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                  >
                    {t('settings.system_credit')}
                  </label>
                  <input
                    id="input-defaultCreditDays"
                    type="number"
                    {...register('defaultCreditDays', { setValueAs: toNumber })}
                    className={cn(inputClass, 'font-mono max-w-[160px]')}
                  />
                  {errors.defaultCreditDays && (
                    <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                      {errors.defaultCreditDays.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="input-language"
                    className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                  >
                    {t('settings.system_lang')}
                  </label>
                  <select id="input-language" {...register('language')} className={inputClass}>
                    <option value="no">{t('settings.system_lang_no')}</option>
                    <option value="en">{t('settings.system_lang_en')}</option>
                  </select>
                  {errors.language && (
                    <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                      {errors.language.message}
                    </p>
                  )}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Section 4: Branding */}
          <AccordionItem value="profilering">
            <AccordionTrigger>
              <span className="flex items-center gap-3">
                <FontAwesomeIcon icon={faIdCard} className="text-[var(--text-muted)]" aria-hidden="true" />
                {t('settings.profile')}
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="input-logoUrl"
                  className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                >
                  {t('settings.profile_logo')}
                </label>
                <input
                  id="input-logoUrl"
                  {...register('logoUrl')}
                  className={cn(inputClass, 'font-mono')}
                  placeholder="/logo.png"
                />
                {errors.logoUrl && (
                  <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                    {errors.logoUrl.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="input-defaultNote"
                  className="block font-bold text-sm tracking-wider text-[var(--text-muted)]"
                >
                  {t('settings.profile_note')}
                </label>
                <textarea
                  id="input-defaultNote"
                  {...register('defaultNote')}
                  rows={3}
                  className={cn(inputClass, 'resize-none')}
                  placeholder={t('settings.profile_note_placeholder')}
                />
                {errors.defaultNote && (
                  <p className="text-red-600 dark:text-red-400 font-bold text-xs">
                    {errors.defaultNote.message}
                  </p>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Section 5: Appearance & Theme */}
          <AccordionItem value="utseende">
            <AccordionTrigger>
              <span className="flex items-center gap-3">
                <FontAwesomeIcon icon={faPalette} className="text-[var(--text-muted)]" aria-hidden="true" />
                {t('settings.theme')}
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4 mt-2 p-1">
                {themeOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={theme === opt.value}
                    onClick={() => setTheme(opt.value)}
                    className={cn(
                      'aspect-square border-2 flex flex-col items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]',
                      opt.swatchClass,
                      theme === opt.value
                        ? 'ring-4 ring-offset-2 ring-[var(--text-base)] ring-offset-[var(--card-bg)]'
                        : 'opacity-80 hover:opacity-100'
                    )}
                  >
                    <FontAwesomeIcon icon={opt.icon} className={cn('text-3xl', opt.iconClass)} aria-hidden="true" />
                    <span className={cn('font-bold tracking-wider text-sm', opt.textClass)}>
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </form>

      {/* Sticky Save Footer */}
      <div className="fixed bottom-0 inset-x-0 md:left-64 z-30 bg-[var(--muted-bg)] border-t-4 border-[var(--border-brutal)] p-4 flex justify-end">
        <div className="max-w-3xl mx-auto w-full flex justify-end">
          <Button
            type="submit"
            form="settings-form"
            disabled={updateMutation.isPending}
            className="w-full sm:w-auto h-14 text-lg min-w-[250px] shadow-[4px_4px_0_0_var(--shadow-brutal)] active:translate-y-1 active:shadow-none transition-all"
          >
            {updateMutation.isPending ? (
              <>
                <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
                {t('settings.saving')}
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faSave} className="mr-2" aria-hidden="true" />
                {t('settings.save')}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
