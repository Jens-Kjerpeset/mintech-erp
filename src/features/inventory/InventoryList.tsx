import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { ModalDialog } from '../../components/ui/sheet';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBoxOpen, faPlus, faTruckFast, faTag } from '@fortawesome/free-solid-svg-icons';
import { ProductForm } from './ProductForm';
import { ProductDetailSheet } from './ProductDetailSheet';
import type { Product } from '../../types/schema';
import { useTranslation } from '../../lib/i18n';
import { formatCurrency } from '../../lib/format';
import { cn } from '../../lib/utils';

export function InventoryList() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const { t, language } = useTranslation();

  const { data: products, isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => api.products.list(),
  });

  const selectedProduct = useMemo(
    () => products?.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  if (isLoading) {
    return (
      <div className="text-xl font-bold animate-pulse" role="status">
        {t('inventory.loading')}
      </div>
    );
  }

  const getProductIcon = (product: Product) => {
    if (product.type === 'service') {
      if (product.name.toLowerCase().includes('frakt')) return faTruckFast;
      return faTag;
    }
    return faBoxOpen;
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b-4 border-[var(--border-brutal)] pb-4 gap-4">
        <h1 className="text-3xl font-black tracking-widest">{t('inventory.title')}</h1>

        <Button
          type="button"
          className="w-full sm:w-auto h-12 text-lg px-8"
          onClick={() => setIsModalOpen(true)}
        >
          <FontAwesomeIcon icon={faPlus} className="mr-2" aria-hidden="true" />
          {t('inventory.new_item')}
        </Button>

        <ModalDialog
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          title={t('inventory.new_item')}
        >
          <ProductForm onSuccess={() => setIsModalOpen(false)} />
        </ModalDialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {products?.map((product) => {
          const isService = product.type === 'service';
          const isLowStock =
            !isService && (product.stockQuantity ?? 0) <= (product.warningLimit ?? 0);

          return (
            <button
              type="button"
              key={product.id}
              onClick={() => setSelectedProductId(product.id)}
              className="w-full text-left active:scale-[0.98] transition-transform duration-100 ease-in-out block cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-base)]"
            >
              <Card
                className={cn(
                  'hover:bg-[var(--muted-bg)] border-2 border-[var(--border-brutal)] transition-colors w-full h-full',
                  isLowStock && 'border-red-600 bg-red-50/30 dark:bg-red-950/20'
                )}
              >
                <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <FontAwesomeIcon
                        icon={getProductIcon(product)}
                        className="text-2xl text-[var(--text-muted)]"
                        aria-hidden="true"
                      />
                      <span className="font-mono font-bold text-xs bg-[var(--muted-bg)] border border-[var(--border-brutal)]/30 px-2 py-1 rounded-sm text-[var(--text-base)] tracking-widest">
                        {product.sku}
                      </span>
                    </div>
                    <h2 className="font-bold text-xl leading-tight line-clamp-2 text-[var(--text-base)]">
                      {product.name}
                    </h2>
                  </div>

                  <div className="border-t-2 border-[var(--border-brutal)]/20 pt-3">
                    <div className={cn('flex items-end', isService ? 'justify-end' : 'justify-between')}>
                      {!isService && (
                        <div>
                          <div className="text-xs font-bold tracking-widest text-[var(--text-muted)] mb-1">
                            {t('inventory.stock')}
                          </div>
                          <div
                            className={cn(
                              'text-3xl font-black font-mono leading-none',
                              isLowStock ? 'text-red-600 dark:text-red-400' : 'text-[var(--text-base)]'
                            )}
                          >
                            {product.stockQuantity ?? 0}{' '}
                            <span className="text-sm font-sans tracking-tight text-[var(--text-muted)] font-bold">
                              {product.unit || t('inventory.unit_default')}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="text-right">
                        <div className="text-xs font-bold tracking-widest text-[var(--text-muted)] mb-1">
                          {t('inventory.price')}
                        </div>
                        <div className="text-xl font-bold font-mono leading-none">
                          {formatCurrency(product.salesPriceIncVat, language)}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </button>
          );
        })}

        {products?.length === 0 && (
          <div className="col-span-full p-8 text-center border-4 border-[var(--border-brutal)] border-dashed font-black text-xl text-[var(--text-muted)] tracking-widest">
            {t('inventory.no_items')}
          </div>
        )}
      </div>

      <ProductDetailSheet
        product={selectedProduct}
        onClose={() => setSelectedProductId(null)}
      />
    </div>
  );
}
