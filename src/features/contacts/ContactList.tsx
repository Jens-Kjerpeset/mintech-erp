import React, { useState } from'react';
import { useQuery } from'@tanstack/react-query';
import { api } from'../../lib/api';
import { Card, CardContent } from'../../components/ui/card';
import { Button } from'../../components/ui/button';
import { FontAwesomeIcon } from'@fortawesome/react-fontawesome';
import { faPlus, faBuilding, faUser, faTimes } from'@fortawesome/free-solid-svg-icons';
import * as Dialog from'@radix-ui/react-dialog';
import { ContactForm } from'./ContactForm';
import { ContactDetailSheet } from'./ContactDetailSheet';
import { useTranslation } from '../../lib/i18n';
import { cn } from'../../lib/utils';
import { Contact } from'../../types/schema';

export function ContactList() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filter, setFilter] = useState<'Alle' |'Kunde' |'Leverandør'>('Alle');
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const { t } = useTranslation();

  const { data: contacts, isLoading } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => api.contacts.list()
  });

  const filteredContacts = contacts?.filter(c => filter ==='Alle' || c.relationType === filter) || [];

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b-4 border-[var(--border-brutal)] pb-4 gap-4">
        <h1 className="text-3xl font-black tracking-widest">{t('contacts.title')}</h1>
        
        <Dialog.Root open={isModalOpen} onOpenChange={setIsModalOpen}>
          <Dialog.Trigger asChild>
            <Button className="w-full sm:w-auto h-12 text-lg px-8">
              <FontAwesomeIcon icon={faPlus} className="mr-2" /> {t('contacts.new_contact')}
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
            <Dialog.Content className="fixed left-[50%] top-[50%] z-50 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] bg-[var(--card-bg)] border-4 border-[var(--border-brutal)] p-6 shadow-[8px_8px_0_0_rgba(0,0,0,1)] dark:shadow-[8px_8px_0_0_rgba(24,24,27,1)] max-h-[90vh] overflow-y-auto outline-none text-[var(--text-base)]">
                <div className="flex justify-between items-center mb-6 border-b-2 border-[var(--border-brutal)] pb-2">
                  <Dialog.Title className="text-2xl font-black tracking-widest">{t('contacts.new_contact')}</Dialog.Title>
                  <Dialog.Close asChild>
                    <Button variant="outline" size="icon">
                      <FontAwesomeIcon icon={faTimes} />
                    </Button>
                  </Dialog.Close>
                </div>
                <ContactForm onSuccess={() => setIsModalOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {/* Brutalist Custom Toggle Group Filter */}
      <div className="flex bg-[var(--card-bg)] border-4 border-[var(--border-brutal)] rounded-none shadow-[4px_4px_0_0_rgba(0,0,0,1)] dark:shadow-[4px_4px_0_0_rgba(24,24,27,1)] hover:shadow-none transition-shadow mb-6">
         {[
           { val: 'Alle', label: t('contacts.filter_all') },
           { val: 'Kunde', label: t('contacts.filter_customer') },
           { val: 'Leverandør', label: t('contacts.filter_vendor') }
         ].map((tab) => (
            <button
               key={tab.val}
               onClick={() => setFilter(tab.val as any)}
               className={cn("flex-1 py-3 font-black tracking-widest text-sm transition-colors border-r-4 border-[var(--border-brutal)] last:border-r-0 focus:outline-none",
                 filter === tab.val ?"bg-[var(--text-base)] text-[var(--bg-base)]" :"bg-[var(--card-bg)] text-[var(--text-base)] hover:bg-[var(--muted-bg)]"
               )}
            >
               {tab.label}
            </button>
         ))}
      </div>

      {isLoading ? (
         <div className="text-xl font-bold animate-pulse">{t('contacts.loading')}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredContacts.map((contact) => (
            <button
               key={contact.id}
               onClick={() => setSelectedContact(contact)}
               className="w-full text-left active:scale-[0.98] transition-transform duration-100 ease-in-out focus:outline-none block"
            >
               <Card className="hover:bg-[var(--muted-bg)] transition-colors border-2 border-[var(--border-brutal)] w-full min-h-[96px]">
                 <CardContent className="p-5 flex flex-col gap-3">
                   {/* Top Row: Name and Icon */}
                   <div className="flex items-start gap-3">
                     <div className="shrink-0 pt-0.5">
                       <FontAwesomeIcon icon={contact.relationType ==='Leverandør' ? faBuilding : faUser} className="text-2xl text-zinc-400" />
                     </div>
                     <div className="w-full truncate">
                        <h3 className="font-bold text-xl leading-tight truncate text-[var(--text-base)]">{contact.name}</h3>
                     </div>
                   </div>
 
                   {/* Bottom Row / Chips: Type and OrgNumber */}
                   <div className="flex flex-wrap gap-2 pl-[42px] mt-1">
                     <span className="font-bold text-[11px] tracking-widest bg-[var(--text-base)] text-[var(--bg-base)] px-2 py-1 leading-none rounded-sm">
                        {contact.relationType === 'Kunde' ? t('contacts.filter_customer') : contact.relationType === 'Leverandør' ? t('contacts.filter_vendor') : contact.relationType}
                     </span>
                     {contact.orgNumber && (
                        <span className="font-mono font-bold text-[11px] tracking-widest border-2 border-[var(--border-brutal)] px-2 py-0.5 leading-none rounded-sm text-zinc-600 dark:text-zinc-400 bg-[var(--card-bg)]">
                          {t('contacts.org')} {contact.orgNumber}
                        </span>
                     )}
                   </div>
                 </CardContent>
               </Card>
            </button>
          ))}
          
          {filteredContacts.length === 0 && (
            <div className="col-span-full p-8 text-center border-4 border-[var(--border-brutal)] border-dashed font-black text-xl text-zinc-400 tracking-widest">
              {t('contacts.no_contacts')}
            </div>
          )}
        </div>
      )}

      <ContactDetailSheet
        contact={selectedContact}
        onClose={() => setSelectedContact(null)}
      />
    </div>
  );
}
