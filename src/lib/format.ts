export const SAR_TO_EGP = 14.7

export type OrderCurrency = 'EGP' | 'SAR'

export function getOrderRate(exchangeRate?: number): number {
  return exchangeRate && exchangeRate > 0 ? exchangeRate : SAR_TO_EGP
}

export function egpToSar(egpAmount: number, rate = SAR_TO_EGP): number {
  const safeRate = rate > 0 ? rate : SAR_TO_EGP
  return (Number(egpAmount) || 0) / safeRate
}

export function getOrderDisplayAmounts(order: {
  currency?: OrderCurrency
  exchangeRate?: number
  totalPrice: number
  deposit: number
  remaining: number
  shippingCost: number
  executorPrice: number
  executorDeposit: number
  executorRemaining: number
  netProfit: number
  sarTotalPrice?: number
  sarDeposit?: number
  sarShippingCost?: number
}) {
  const isSar = order.currency === 'SAR'
  const rate = getOrderRate(order.exchangeRate)
  if (!isSar) {
    return {
      currency: 'EGP' as OrderCurrency,
      rate: 1,
      totalPrice: order.totalPrice,
      deposit: order.deposit,
      remaining: order.remaining,
      shippingCost: order.shippingCost,
      executorPrice: order.executorPrice,
      executorDeposit: order.executorDeposit,
      executorRemaining: order.executorRemaining,
      netProfit: order.netProfit,
    }
  }
  const totalPrice = order.sarTotalPrice ?? egpToSar(order.totalPrice, rate)
  const deposit = order.sarDeposit ?? egpToSar(order.deposit, rate)
  const shippingCost = order.sarShippingCost ?? egpToSar(order.shippingCost, rate)
  return {
    currency: 'SAR' as OrderCurrency,
    rate,
    totalPrice,
    deposit,
    remaining: totalPrice - deposit,
    shippingCost,
    executorPrice: egpToSar(order.executorPrice, rate),
    executorDeposit: egpToSar(order.executorDeposit, rate),
    executorRemaining: egpToSar(order.executorRemaining, rate),
    netProfit: egpToSar(order.netProfit, rate),
  }
}

export function formatCurrency(amount: number, currency: OrderCurrency = 'EGP'): string {
  const safeAmount = Number(amount) || 0
  if (currency === 'SAR') {
    return (
      new Intl.NumberFormat('ar-EG', {
        style: 'decimal',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(safeAmount) + ' ر.س'
    )
  }
  return (
    new Intl.NumberFormat('ar-EG', {
      style: 'decimal',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(safeAmount) + ' ج.م'
  )
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
