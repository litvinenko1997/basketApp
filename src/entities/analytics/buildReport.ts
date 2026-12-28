import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { AnalyticsTab } from '@/types/AnalyticsTab'
import type { Report } from '@/types/Report'
import { overviewReport } from '@/entities/analytics/overviewReport'
import { clientReport } from '@/entities/analytics/clientReport'
import { productReport } from '@/entities/analytics/productReport'
import { orderReport } from '@/entities/analytics/orderReport'
import { paymentReport } from '@/entities/analytics/paymentReport'
import { returnsReport } from '@/entities/analytics/returnsReport'
import { stockReport } from '@/entities/analytics/stockReport'
import { contactsReport } from '@/entities/analytics/contactsReport'
import { salesReport } from './salesReport'
export function buildReport(tab: AnalyticsTab, mode: string, s: AnalyticsScope): Report {
  switch (tab) {
    case 'Обзор':
      return overviewReport(s)
    case 'Продажи':
      return salesReport(s, mode)
    case 'Клиенты':
      return clientReport(s, mode)
    case 'Товары':
      return productReport(s, mode)
    case 'Заявки':
      return orderReport(s, mode)
    case 'Оплаты':
      return paymentReport(s, mode)
    case 'Возвраты':
      return returnsReport(s, mode)
    case 'Склад':
      return stockReport(s, mode)
    case 'Контакты':
      return contactsReport(s, mode)
  }
}
