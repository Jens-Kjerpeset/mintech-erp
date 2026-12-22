import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEdit, faTrash, faSpinner } from '@fortawesome/free-solid-svg-icons';
import type { Contact } from '../../types/schema';
import { ContactForm } from './ContactForm';
import { useTranslation } from '../../lib/i18n';

export function ContactDetailSheet({
  contact,
  onClose,
}: {
  contact: Contact | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleClose = () => {
    setIsEditing(false);
    setIsDeleting(false);
    onClose();
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.contacts.delete(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      handleClose();
    },
  });

  const handleDelete = () => {
    if (isDeleting && contact) {
      deleteMutation.mutate(contact.id);
    } else {
      setIsDeleting(true);
    }
  };

  const localizedRelation = contact
    ? contact.relationType === 'Kunde'
      ? t('contacts.filter_customer')
      : contact.relationType === 'Leverandør'
        ? t('contacts.filter_vendor')
        : contact.relationType
    : '';

  return (
    <Sheet
      open={Boolean(contact)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleClose();
      }}
      title={contact?.name ?? ''}
      disableDrag={isEditing}
      headerExtra={
        contact && (
          <span className="inline-block font-bold text-xs bg-[var(--text-base)] text-[var(--bg-base)] px-2 py-1 tracking-widest">
            {localizedRelation}
          </span>
        )
      }
      footer={
        contact && !isEditing ? (
          <div className="flex gap-4">
            <Button
              type="button"
              className="flex-1 h-14 text-lg"
              onClick={() => setIsEditing(true)}
            >
              <FontAwesomeIcon icon={faEdit} className="mr-2" aria-hidden="true" />
              {t('contact_detail.edit')}
            </Button>

            <Button
              type="button"
              variant="destructive"
              className="flex-1 h-14 text-lg border-2 border-red-600 bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <>
                  <FontAwesomeIcon icon={faSpinner} className="animate-spin mr-2" aria-hidden="true" />
                  {t('contact_detail.deleting')}
                </>
              ) : isDeleting ? (
                <>
                  <FontAwesomeIcon icon={faTrash} className="mr-2" aria-hidden="true" />
                  {t('contact_detail.confirm_delete')}
                </>
              ) : (
                <>
                  <FontAwesomeIcon icon={faTrash} className="mr-2" aria-hidden="true" />
                  {t('contact_detail.delete')}
                </>
              )}
            </Button>
          </div>
        ) : undefined
      }
    >
      {contact &&
        (isEditing ? (
          <ContactForm initialData={contact} onSuccess={() => setIsEditing(false)} />
        ) : (
          <div className="bg-[var(--muted-bg)] p-6 border-2 border-[var(--border-brutal)] space-y-4">
            <div>
              <div className="font-bold text-xs text-[var(--text-muted)] tracking-widest mb-1">
                {t('contact_detail.type')}
              </div>
              <div className="font-black text-lg">{localizedRelation}</div>
            </div>
            {contact.orgNumber && (
              <div>
                <div className="font-bold text-xs text-[var(--text-muted)] tracking-widest mb-1">
                  {t('contact_detail.org_number')}
                </div>
                <div className="font-mono font-black text-lg">{contact.orgNumber}</div>
              </div>
            )}
            <div>
              <div className="font-bold text-xs text-[var(--text-muted)] tracking-widest mb-1">
                {t('contact_detail.email')}
              </div>
              <div className="font-black text-lg break-all">{contact.email || '-'}</div>
            </div>
            <div>
              <div className="font-bold text-xs text-[var(--text-muted)] tracking-widest mb-1">
                {t('contact_detail.credit_days')}
              </div>
              <div className="font-black text-lg">
                {contact.paymentTermsDays ?? 14} {t('contact_detail.days')}
              </div>
            </div>
          </div>
        ))}
    </Sheet>
  );
}
