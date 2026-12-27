import { Info } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { categoriesService } from '../../services/categoriesService';
import { productsService } from '../../services/productsService';
import type { OrderStatus } from '../../types/commerce';
import { formatDateTime, formatDemoPrice, formatNumber } from '../../utils/format';

export type AdminTabKey =
  | 'quotes'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'content';

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'pending_confirmation',
  'under_review',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
];

export function AdminSecondaryTab({ tab }: { tab: Exclude<AdminTabKey, 'quotes'> }) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { orders, updateDemoOrderStatus } = useStore();

  const products = productsService.getAllSync();
  const categories = categoriesService.getAllSync();

  if (tab === 'products') {
    return (
      <div className="space-y-6">
        <div className="flex items-start gap-2.5 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[13px] text-[#3F392F]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" strokeWidth={1.6} />
          <p>{st.adminTabs.demoNoticeProducts}</p>
        </div>

        <div className="overflow-x-auto border border-[#D6D1C6] bg-[#FAF9F6]">
          <table className="w-full border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#D6D1C6] bg-[#ECE9E2]/60 text-[#4F4B44]">
                <th className="px-4 py-3 text-start font-medium">{st.adminTabs.skuLabel}</th>
                <th className="px-4 py-3 text-start font-medium">{st.adminTabs.products}</th>
                <th className="px-4 py-3 text-start font-medium">{st.product.dimensionsLabel}</th>
                <th className="px-4 py-3 text-start font-medium">{st.adminTabs.priceLabel}</th>
                <th className="px-4 py-3 text-start font-medium">{st.adminTabs.stockLabel}</th>
                <th className="px-4 py-3 text-start font-medium">{st.product.availabilityLabel}</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-b border-[#E5E1D8] last:border-b-0">
                  <td dir="ltr" className="tabular-nums px-4 py-3 text-start font-mono text-[12px]">
                    {product.sku}
                  </td>
                  <td className="flex items-center gap-3 px-4 py-3 font-medium">
                    <img
                      src={product.mainImageUrl}
                      alt={product.name[locale]}
                      className="h-10 w-8 shrink-0 border border-[#D6D1C6] object-cover"
                    />
                    <span>{product.name[locale]}</span>
                  </td>
                  <td dir="ltr" className="tabular-nums px-4 py-3 text-start text-[#58554F]">
                    {product.dimensionsLabel}
                  </td>
                  <td className="tabular-nums px-4 py-3 font-medium">
                    {formatDemoPrice(product.priceUsd, locale)}
                  </td>
                  <td className="tabular-nums px-4 py-3">
                    {formatNumber(product.stockQuantity, locale)}
                  </td>
                  <td className="px-4 py-3 text-[12px] text-[#58554F]">
                    {st.shop.availability[product.availability]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (tab === 'categories') {
    return (
      <div className="space-y-6">
        <div className="flex items-start gap-2.5 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[13px] text-[#3F392F]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" strokeWidth={1.6} />
          <p>{st.adminTabs.demoNoticeProducts}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <div key={cat.id} className="flex gap-4 border border-[#D6D1C6] bg-[#FAF9F6] p-4">
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name[locale]}
                    className="h-20 w-16 shrink-0 border border-[#D6D1C6] object-cover"
                  />
                )}
                <div>
                  <h3 className="font-display text-[20px] text-[#141413]">{cat.name[locale]}</h3>
                  <p className="mt-1 text-[12px] text-[#58554F]">{cat.description[locale]}</p>
                  <p className="tabular-nums mt-2 text-[11px] font-medium text-[#7B6343]">
                    {formatNumber(count, locale)} {st.shop.resultsCountLabel}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (tab === 'orders') {
    return (
      <div className="space-y-6">
        <div className="flex items-start gap-2.5 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[13px] text-[#3F392F]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" strokeWidth={1.6} />
          <p>{st.adminTabs.demoNoticeOrders}</p>
        </div>

        {orders.length === 0 ? (
          <div className="border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-12 text-center text-[14px] text-[#58554F]">
            {st.orders.emptyTitle}
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#D6D1C6] bg-[#FAF9F6]">
            <table className="w-full border-collapse text-start text-[13px]">
              <thead>
                <tr className="border-b border-[#D6D1C6] bg-[#ECE9E2]/60 text-[#4F4B44]">
                  <th className="px-4 py-3 text-start font-medium">{st.orders.referenceLabel}</th>
                  <th className="px-4 py-3 text-start font-medium">{st.checkout.customerHeading}</th>
                  <th className="px-4 py-3 text-start font-medium">{st.orders.dateLabel}</th>
                  <th className="px-4 py-3 text-start font-medium">{st.orders.totalLabel}</th>
                  <th className="px-4 py-3 text-start font-medium">{st.adminTabs.updateStatusLabel}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b border-[#E5E1D8] last:border-b-0">
                    <td dir="ltr" className="tabular-nums px-4 py-3 text-start font-mono text-[12px]">
                      {order.referenceNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">
                        {order.customerFirstName} {order.customerLastName}
                      </p>
                      <p dir="ltr" className="text-[12px] text-[#58554F]">
                        {order.phoneNumber}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[#58554F]">
                      {formatDateTime(order.createdAt, locale)}
                    </td>
                    <td className="tabular-nums px-4 py-3 font-medium">
                      {formatDemoPrice(order.totalUsd, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          updateDemoOrderStatus(order.id, e.target.value as OrderStatus)
                        }
                        className="border border-[#D6D1C6] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] focus:border-[#9C815D] focus:outline-none"
                      >
                        {ALL_ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {st.orders.statuses[status]}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="border border-[#D6D1C6] bg-[#FAF9F6] p-8 text-[14px] leading-[1.85] text-[#4F4B44]">
      <div className="flex items-start gap-3">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#7B6343]" strokeWidth={1.6} />
        <p>
          {tab === 'customers' ? st.adminTabs.demoNoticeCustomers : st.adminTabs.demoNoticeContent}
        </p>
      </div>
    </div>
  );
}
