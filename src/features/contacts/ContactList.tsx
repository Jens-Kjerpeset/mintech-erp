import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { ModalDialog } from '../../components/ui/sheet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faBuilding, faUser } from '@fortawesome/free-solid-svg-icons';
import { ContactForm } from './ContactForm';
import { ContactDetailSheet } from './ContactDetailSheet';
import { useTranslation } from '../../lib/i18n';
import { cn } from '../../lib/utils';

type ContactFilter = 'Alle' | 'Kunde' | 'Leverandør';

export function ContactList() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filter, setFilter] = useState<ContactFilter>('Alle');
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const { t } = useTranslation();

  const { data: contacts, isLoading } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => api.contacts.list(),
  });

  const selectedContact = useMemo(
    () => contacts?.find((c) => c.id === selectedContactId) ?? null,
    [contacts, selectedContactId]
  );

  const filteredContacts =
    contacts?.filter((c) => filter === 'Alle' || c.relationType === filter) ?? [];

  const tabs: Array<{ val: ContactFilter; label: string }> = [
    { val: 'Alle', label: t('contacts.filter_all') },
    { val: 'Kunde', label: t('contacts.filter_customer') },
    { val: 'Leverandør', label: t('contacts.filter_vendor') },
  ];

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b-4 border-[var(--border-brutal)] pb-4 gap-4">
        <h1 className="text-3xl font-black tracking-widest">{t('contacts.title')}</h1>

        <Button
          type="button"
          className="w-full sm:w-auto h-12 text-lg px-8"
          onClick={() => setIsModalOpen(true)}
        >
          <FontAwesomeIcon icon={faPlus} className="mr-2" aria-hidden="true" />
          {t('contacts.new_contact')}
        </Button>

        <ModalDialog
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          title={t('contacts.new_contact')}
        >
          <ContactForm onSuccess={() => setIsModalOpen(false)} />
        </ModalDialog>
      </div>

      {/* Brutalist Filter Group */}
      <div className="flex bg-[var(--card-bg)] border-4 border-[var(--border-brutal)] shadow-[4px_4px_0_0_var(--shadow-brutal)] mb-6">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.val}
            aria-pressed={filter === tab.val}
            onClick={() => setFilter(tab.val)}
            className={cn(
              'flex-1 py-3 font-black tracking-widest text-sm transition-colors border-r-4 border-[var(--border-brutal)] last:border-r-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--text-base)]',
              filter === tab.val
                ? 'bg-[var(--text-base)] text-[var(--bg-base)]'
                : 'bg-[var(--card-bg)] text-[var(--text-base)] hover:bg-[var(--muted-bg)]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-xl font-bold animate-pulse" role="status">
          {t('contacts.loading')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredContacts.map((contact) => (
            <button
              type="button"
              key={contact.id}
              onClick={() => setSelectedContactId(contact.id)}
              className="w-full text-left active:scale-[0.98] transition-transform duration-100 ease-in-out block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
            >
              <Card className="hover:bg-[var(--muted-bg)] transition-colors border-2 border-[var(--border-brutal)] w-full min-h-[96px]">
                <CardContent className="p-5 flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 pt-0.5">
                      <FontAwesomeIcon
                        icon={contact.relationType === 'Leverandør' ? faBuilding : faUser}
                        className="text-2xl text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="w-full truncate">
                      <h2 className="font-bold text-xl leading-tight truncate text-[var(--text-base)]">
                        {contact.name}
                      </h2>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pl-[42px] mt-1">
                    <span className="font-bold text-[11px] tracking-widest bg-[var(--text-base)] text-[var(--bg-base)] px-2 py-1 leading-none rounded-sm">
                      {contact.relationType === 'Kunde'
                        ? t('contacts.filter_customer')
                        : contact.relationType === 'Leverandør'
                          ? t('contacts.filter_vendor')
                          : contact.relationType}
                    </span>
                    {contact.orgNumber && (
                      <span className="font-mono font-bold text-[11px] tracking-widest border-2 border-[var(--border-brutal)] px-2 py-0.5 leading-none rounded-sm text-[var(--text-muted)] bg-[var(--card-bg)]">
                        {t('contacts.org')} {contact.orgNumber}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}

          {filteredContacts.length === 0 && (
            <div className="col-span-full p-8 text-center border-4 border-[var(--border-brutal)] border-dashed font-black text-xl text-[var(--text-muted)] tracking-widest">
              {t('contacts.no_contacts')}
            </div>
          )}
        </div>
      )}

      <ContactDetailSheet
        contact={selectedContact}
        onClose={() => setSelectedContactId(null)}
      />
    </div>
  );
}
