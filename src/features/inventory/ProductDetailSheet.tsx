import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEdit, faTrash, faSpinner, faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import type { Product } from '../../types/schema';
import { ProductForm } from './ProductForm';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency } from '../../lib/format';

export function ProductDetailSheet({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { t, language } = useTranslation();

  const handleClose = () => {
    setIsEditing(false);
    setIsDeleting(false);
    onClose();
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.products.delete(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      handleClose();
    },
  });

  const handleDelete = () => {
    if (isDeleting && product) {
      deleteMutation.mutate(product.id);
    } else {
      setIsDeleting(true);
    }
  };

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Product> }) => {
      await api.products.update(id, data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const handleAdjustStock = (delta: number) => {
    if (!product || product.type === 'service' || updateMutation.isPending) return;
    const newStock = Math.max(0, (product.stockQuantity ?? 0) + delta);
    updateMutation.mutate({ id: product.id, data: { stockQuantity: newStock } });
  };

  return (
    <Sheet
      open={Boolean(product)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleClose();
      }}
      title={product?.name ?? ''}
      disableDrag={isEditing}
      headerExtra={
        product && (
          <div className="flex items-center gap-3">
            <span className="font-bold text-sm bg-[var(--muted-bg)] text-[var(--text-base)] border border-[var(--border-brutal)]/40 px-2 py-0.5 tracking-widest font-mono">
              SKU: {product.sku}
            </span>
            <span className="font-bold text-xs bg-[var(--text-base)] text-[var(--bg-base)] px-2 py-1 tracking-widest">
              {product.type === 'service' ? t('product_detail.service') : t('product_detail.physical')}
            </span>
          </div>
        )
      }
      footer={
        product && !isEditing ? (
          <div className="flex gap-4">
            <Button
              type="button"
              className="flex-1 h-14 text-lg"
              onClick={() => setIsEditing(true)}
            >
              <FontAwesomeIcon icon={faEdit} className="mr-2" aria-hidden="true" />
              {t('product_detail.edit')}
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
                  {t('product_detail.deleting')}
                </>
              ) : isDeleting ? (
                <>
                  <FontAwesomeIcon icon={faTrash} className="mr-2" aria-hidden="true" />
                  {t('product_detail.confirm_delete')}
                </>
              ) : (
                <>
                  <FontAwesomeIcon icon={faTrash} className="mr-2" aria-hidden="true" />
                  {t('product_detail.delete')}
                </>
              )}
            </Button>
          </div>
        ) : undefined
      }
    >
      {product &&
        (isEditing ? (
          <ProductForm initialData={product} onSuccess={() => setIsEditing(false)} />
        ) : (
          <div className="space-y-6">
            {product.type !== 'service' && (
              <div className="bg-[var(--text-base)] p-4 text-[var(--bg-base)] flex flex-col items-center gap-4">
                <span className="font-bold tracking-widest text-sm opacity-80">
                  {t('product_detail.active_stock')}
                </span>
                <div className="flex items-center justify-between w-full max-w-[250px] bg-[var(--card-bg)] text-[var(--text-base)] p-1 border-2 border-[var(--border-brutal)]">
                  <button
                    type="button"
                    onClick={() => handleAdjustStock(-1)}
                    disabled={(product.stockQuantity ?? 0) <= 0 || updateMutation.isPending}
                    aria-label={t('product_detail.decrease_stock')}
                    className="w-14 h-14 bg-[var(--muted-bg)] hover:opacity-80 disabled:opacity-40 flex items-center justify-center border-r-2 border-[var(--border-brutal)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--text-base)]"
                  >
                    <FontAwesomeIcon icon={faMinus} className="text-xl" aria-hidden="true" />
                  </button>

                  <div className="text-3xl font-black font-mono px-4 text-center" aria-live="polite">
                    {updateMutation.isPending ? '...' : (product.stockQuantity ?? 0)}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdjustStock(1)}
                    disabled={updateMutation.isPending}
                    aria-label={t('product_detail.increase_stock')}
                    className="w-14 h-14 bg-[var(--muted-bg)] hover:opacity-80 disabled:opacity-40 flex items-center justify-center border-l-2 border-[var(--border-brutal)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--text-base)]"
                  >
                    <FontAwesomeIcon icon={faPlus} className="text-xl" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-[var(--muted-bg)] p-4 border-2 border-[var(--border-brutal)] text-center">
                <div className="font-bold text-xs text-[var(--text-muted)] tracking-widest mb-1">
                  {t('product_detail.sales_price')}
                </div>
                <div className="font-mono font-black text-xl">
                  {formatCurrency(product.salesPriceIncVat, language)}
                </div>
              </div>
              <div className="bg-[var(--muted-bg)] p-4 border-2 border-[var(--border-brutal)] text-center">
                <div className="font-bold text-xs text-[var(--text-muted)] tracking-widest mb-1">
                  {t('product_detail.cost_price')}
                </div>
                <div className="font-mono font-bold text-lg">
                  {formatCurrency(product.costPriceExVat, language)}
                </div>
              </div>
            </div>

            <div className="bg-[var(--muted-bg)] p-4 border-2 border-[var(--border-brutal)] space-y-4">
              <div className="flex justify-between items-center border-b border-[var(--border-brutal)]/20 pb-2">
                <span className="font-bold text-xs text-[var(--text-muted)] tracking-widest">
                  {t('product_detail.vat_rate')}
                </span>
                <span className="font-mono font-bold text-lg">{product.vatRate}%</span>
              </div>
              <div className="flex justify-between items-center border-b border-[var(--border-brutal)]/20 pb-2">
                <span className="font-bold text-xs text-[var(--text-muted)] tracking-widest">
                  {t('product_detail.unit')}
                </span>
                <span className="font-bold text-lg">
                  {product.unit || t('inventory.unit_default')}
                </span>
              </div>
              {product.type !== 'service' && (
                <div className="flex justify-between items-center text-red-600 dark:text-red-400">
                  <span className="font-bold text-xs tracking-widest">
                    {t('product_detail.warning_limit')}
                  </span>
                  <span className="font-mono font-bold text-lg">{product.warningLimit ?? 0}</span>
                </div>
              )}
            </div>
          </div>
        ))}
    </Sheet>
  );
}
