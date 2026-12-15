import { useEffect, useMemo, useRef, useState } from 'react'
import { Building2, Download, Edit3, ImageIcon, Loader2, Scissors, Truck, User, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { egpToSar, formatCurrency, formatDate, getOrderDisplayAmounts } from '@/lib/format'
import { getStatusBadgeForTicket } from '@/lib/status'
import { cn } from '@/lib/utils'
import type { Order } from '@/types/ops'

type TicketTab = 'client' | 'executor' | 'execution' | 'veroula'

type ToggleKey =
  | 'clientName'
  | 'clientPhone'
  | 'address'
  | 'deliveryPeriod'
  | 'executorDeliveryDate'
  | 'executorName'
  | 'orderPrice'
  | 'deposit'
  | 'clientRemaining'
  | 'executorPrice'
  | 'executorDeposit'
  | 'executorRemaining'
  | 'moderatorCommission'
  | 'shippingCost'
  | 'grandTotal'
  | 'netProfit'
  | 'notes'

const defaultToggles: Record<ToggleKey, boolean> = {
  clientName: true,
  clientPhone: true,
  address: true,
  deliveryPeriod: true,
  executorDeliveryDate: false,
  executorName: false,
  orderPrice: true,
  deposit: true,
  clientRemaining: true,
  executorPrice: false,
  executorDeposit: false,
  executorRemaining: false,
  moderatorCommission: false,
  shippingCost: true,
  grandTotal: true,
  netProfit: false,
  notes: true,
}

const executorToggles: Record<ToggleKey, boolean> = {
  ...defaultToggles,
  executorName: true,
  executorDeliveryDate: true,
  executorPrice: true,
  executorDeposit: true,
  executorRemaining: true,
}

const executionToggles: Record<ToggleKey, boolean> = {
  clientName: false,
  clientPhone: false,
  address: false,
  deliveryPeriod: false,
  executorDeliveryDate: true,
  executorName: false,
  orderPrice: false,
  deposit: false,
  clientRemaining: false,
  executorPrice: true,
  executorDeposit: true,
  executorRemaining: false,
  moderatorCommission: false,
  shippingCost: false,
  grandTotal: false,
  netProfit: false,
  notes: true,
}

const veroulaToggles: Record<ToggleKey, boolean> = {
  ...executorToggles,
  moderatorCommission: true,
  netProfit: true,
}

function parseImages(str?: string): string[] {
  try {
    return JSON.parse(str || '[]') as string[]
  } catch {
    return []
  }
}

export function OrderTicketsModal({
  open,
  order,
  onClose,
}: {
  open: boolean
  order: Order | null
  onClose: () => void
}) {
  const [activeTicket, setActiveTicket] = useState<TicketTab>('client')
  const [downloading, setDownloading] = useState(false)
  const [clientToggles, setClientToggles] = useState(defaultToggles)
  const [executorToggleState, setExecutorToggleState] = useState(executorToggles)
  const [executionToggleState, setExecutionToggleState] = useState(executionToggles)
  const [veroulaToggleState, setVeroulaToggleState] = useState(veroulaToggles)
  const [showFieldToggles, setShowFieldToggles] = useState(false)
  const [selectedExecutorIdx, setSelectedExecutorIdx] = useState<number | 'all'>('all')
  const [selectedImageIdx, setSelectedImageIdx] = useState(0)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setActiveTicket('client')
      setShowFieldToggles(false)
      setSelectedExecutorIdx('all')
      setSelectedImageIdx(0)
    }
  }, [open, order?.id])

  useEffect(() => {
    setShowFieldToggles(false)
  }, [activeTicket])

  const parsedImages = useMemo(() => parseImages(order?.images), [order?.images])
  const disp = useMemo(() => (order ? getOrderDisplayAmounts(order) : null), [order])

  const executionData = useMemo(() => {
    if (!order || !disp) {
      return {
        images: [] as string[],
        price: 0,
        deposit: 0,
        remaining: 0,
        deliveryDate: '',
        executorName: '',
        notes: '',
      }
    }

    const isSar = disp.currency === 'SAR'
    const detail = order.executorsDetail
    if (selectedExecutorIdx !== 'all' && detail && detail[selectedExecutorIdx]) {
      const ex = detail[selectedExecutorIdx]
      const imgs =
        ex.images && ex.images.length > 0
          ? ex.images
          : parsedImages.length > 0
            ? parsedImages
            : order.product?.image
              ? [order.product.image]
              : []
      const combinedNotes = [ex.notes, order.notes].filter(Boolean).join('\n')
      return {
        images: Array.from(new Set(imgs)),
        price: isSar ? egpToSar(ex.price, disp.rate) : ex.price,
        deposit: isSar ? egpToSar(ex.deposit, disp.rate) : ex.deposit,
        remaining: isSar ? egpToSar(ex.remaining, disp.rate) : ex.remaining,
        deliveryDate: ex.deliveryPeriod || order.executorDeliveryDate || '',
        executorName: ex.executorName || '',
        notes: combinedNotes,
      }
    }

    const allDetailImages = (detail || []).flatMap((e) => e.images || [])
    const combinedImages = [...parsedImages, ...allDetailImages]
    if (combinedImages.length === 0 && order.product?.image) {
      combinedImages.push(order.product.image)
    }
    return {
      images: Array.from(new Set(combinedImages)),
      price: disp.executorPrice,
      deposit: disp.executorDeposit,
      remaining: disp.executorRemaining,
      deliveryDate: order.executorDeliveryDate || '',
      executorName: order.executor?.name || '',
      notes: order.notes || '',
    }
  }, [order, disp, parsedImages, selectedExecutorIdx])

  if (!order || !disp) return null

  const toggles =
    activeTicket === 'client'
      ? clientToggles
      : activeTicket === 'executor'
        ? executorToggleState
        : activeTicket === 'execution'
          ? executionToggleState
          : veroulaToggleState

  const setToggles =
    activeTicket === 'client'
      ? setClientToggles
      : activeTicket === 'executor'
        ? setExecutorToggleState
        : activeTicket === 'execution'
          ? setExecutionToggleState
          : setVeroulaToggleState

  const remainingPlusShipping = disp.remaining + disp.shippingCost
  const isSar = disp.currency === 'SAR'
  const activeExecutionImage =
    executionData.images[selectedImageIdx] ?? executionData.images[0] ?? ''

  const tabs: { id: TicketTab; label: string; icon: typeof User }[] = [
    { id: 'client', label: 'بطاقة العميل', icon: User },
    { id: 'executor', label: 'بطاقة المنفذ', icon: Truck },
    { id: 'execution', label: 'كارت التنفيذ', icon: Scissors },
    { id: 'veroula', label: 'بطاقة فيرولا', icon: Building2 },
  ]

  async function handleDownload() {
    const el = cardRef.current
    if (!el) return
    setDownloading(true)
    try {
      const { toPng } = await import('html-to-image')
      const dataUrl = await toPng(el, { backgroundColor: '#faf8f0', pixelRatio: 2 })
      const labels: Record<TicketTab, string> = {
        client: 'بطاقة_العميل',
        executor: 'بطاقة_المنفذ',
        execution: 'كارت_التنفيذ',
        veroula: 'بطاقة_فيرولا',
      }
      const link = document.createElement('a')
      link.download = `${labels[activeTicket]}_${order!.clientName}.png`
      link.href = dataUrl
      link.click()
      toast.success('تم تحميل البطاقة')
    } catch {
      toast.error('فشل تحميل البطاقة')
    } finally {
      setDownloading(false)
    }
  }

  function toggleField(key: ToggleKey) {
    setToggles((p) => ({ ...p, [key]: !p[key] }))
  }

  function Row({
    label,
    value,
    valueClass = '',
  }: {
    label: string
    value: string
    valueClass?: string
  }) {
    return (
      <div className="flex justify-between items-start text-xs gap-2">
        <span className="shrink-0 font-medium text-gray-600">{label}</span>
        <span className={cn('text-right font-semibold text-gray-900', valueClass)}>{value}</span>
      </div>
    )
  }

  const toggleLabels: { key: ToggleKey; label: string }[] = [
    { key: 'clientName', label: 'اسم العميل' },
    { key: 'clientPhone', label: 'الهاتف' },
    { key: 'address', label: 'العنوان' },
    { key: 'deliveryPeriod', label: 'مدة تسليم العميل' },
    { key: 'executorDeliveryDate', label: 'تاريخ الاستلام من المنفذ' },
    { key: 'executorName', label: 'المنفذ' },
    { key: 'orderPrice', label: 'سعر الأوردر' },
    { key: 'deposit', label: 'العربون' },
    { key: 'clientRemaining', label: 'المتبقي' },
    { key: 'executorPrice', label: 'سعر المنفذ' },
    { key: 'executorDeposit', label: 'عربون المنفذ' },
    { key: 'executorRemaining', label: 'متبقي المنفذ' },
    { key: 'moderatorCommission', label: 'المودريتور' },
    { key: 'shippingCost', label: 'الشحن' },
    { key: 'grandTotal', label: 'المتبقي + شحن' },
    { key: 'netProfit', label: 'صافي الربح' },
    { key: 'notes', label: 'الملاحظات' },
  ]

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-background border-border sm:max-w-md max-h-[90vh] overflow-y-auto p-4">
        <DialogHeader>
          <DialogTitle>بطاقات الأوردر — {order.clientName}</DialogTitle>
        </DialogHeader>

        <div className="flex gap-1 bg-muted/50 rounded-xl p-1">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTicket(tab.id)}
                className={cn(
                  'flex-1 flex flex-col items-center gap-0.5 py-2 rounded-lg text-[10px] transition-colors',
                  activeTicket === tab.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground',
                )}
              >
                <Icon className="size-3.5" />
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs shrink-0"
            onClick={() => setShowFieldToggles((v) => !v)}
          >
            <Edit3 className="size-3.5 ml-1" />
            {showFieldToggles ? 'إخفاء الحقول' : 'تعديل الحقول'}
          </Button>
        </div>

        {showFieldToggles && (
          <div className="grid grid-cols-2 gap-1 max-h-40 overflow-y-auto bg-card rounded-xl p-2 border border-border">
            {toggleLabels.map(({ key, label }) => (
              <label
                key={key}
                className="flex items-center gap-1.5 text-[10px] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={toggles[key]}
                  onChange={() => toggleField(key)}
                  className="accent-primary size-3"
                />
                {label}
              </label>
            ))}
          </div>
        )}

        {activeTicket === 'execution' &&
          ((order.executorsDetail && order.executorsDetail.length > 1) ||
            executionData.images.length > 1) && (
            <div className="space-y-2 bg-card/70 border border-border rounded-xl p-2.5">
              {order.executorsDetail && order.executorsDetail.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExecutorIdx('all')
                      setSelectedImageIdx(0)
                    }}
                    className={cn(
                      'shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-colors',
                      selectedExecutorIdx === 'all'
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-border',
                    )}
                  >
                    الكل
                  </button>
                  {order.executorsDetail.map((ex, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedExecutorIdx(idx)
                        setSelectedImageIdx(0)
                      }}
                      className={cn(
                        'shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-colors',
                        selectedExecutorIdx === idx
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-muted-foreground border-border',
                      )}
                    >
                      #{idx + 1} {ex.executorName || 'منفذة'}
                    </button>
                  ))}
                </div>
              )}

              {executionData.images.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  <span className="text-[10px] text-muted-foreground shrink-0">اختر الصورة:</span>
                  {executionData.images.map((img, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelectedImageIdx(i)}
                      className={cn(
                        'size-10 rounded-lg overflow-hidden border-2 shrink-0 transition-all',
                        selectedImageIdx === i
                          ? 'border-primary scale-105'
                          : 'border-border/60 opacity-70 hover:opacity-100',
                      )}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

        {activeTicket === 'execution' ? (
          <div
            ref={cardRef}
            className="bg-[#faf8f0] text-gray-900 rounded-2xl p-3 space-y-2.5 border border-gray-200 [&_*]:!text-inherit"
            style={{ color: '#111827' }}
          >
            {/* 70% of the card: Piece image */}
            <div className="relative w-full h-[370px] rounded-xl overflow-hidden bg-white border border-gray-200 flex items-center justify-center">
              {activeExecutionImage ? (
                <img
                  src={activeExecutionImage}
                  alt="صورة القطعة"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-gray-400">
                  <ImageIcon className="size-10 opacity-50" />
                  <span className="text-xs">لا توجد صورة للقطعة</span>
                </div>
              )}
              {order.isUrgent && (
                <span className="absolute top-2 left-2 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-0.5">
                  <Zap className="size-3" /> مستعجل
                </span>
              )}
            </div>

            {/* ~30% of the card: Executor price, executor deposit, executor delivery date, notes */}
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2 text-center bg-black/[0.04] rounded-xl p-2 border border-gray-200/80">
                {toggles.executorPrice && (
                  <div>
                    <span className="text-[10px] font-medium text-gray-600 block">سعر المنفذ</span>
                    <span className="text-xs font-bold text-gray-900">
                      {formatCurrency(executionData.price, disp.currency)}
                    </span>
                  </div>
                )}
                {toggles.executorDeposit && (
                  <div>
                    <span className="text-[10px] font-medium text-gray-600 block">عربون المنفذ</span>
                    <span className="text-xs font-bold text-gray-900">
                      {formatCurrency(executionData.deposit, disp.currency)}
                    </span>
                  </div>
                )}
                {toggles.executorDeliveryDate && (
                  <div>
                    <span className="text-[10px] font-medium text-gray-600 block">
                      تاريخ الاستلام
                    </span>
                    <span className="text-xs font-bold text-gray-900">
                      {executionData.deliveryDate || '—'}
                    </span>
                  </div>
                )}
              </div>

              {(toggles.executorName ||
                toggles.executorRemaining ||
                toggles.clientName ||
                toggles.clientPhone ||
                toggles.address ||
                toggles.deliveryPeriod ||
                toggles.orderPrice ||
                toggles.deposit ||
                toggles.clientRemaining ||
                toggles.shippingCost ||
                toggles.grandTotal ||
                toggles.moderatorCommission ||
                toggles.netProfit) && (
                <div className="space-y-1 px-1">
                  {toggles.executorName && executionData.executorName && (
                    <Row label="المنفذ" value={executionData.executorName} />
                  )}
                  {toggles.executorRemaining && (
                    <Row
                      label="متبقي المنفذ"
                      value={formatCurrency(executionData.remaining, disp.currency)}
                    />
                  )}
                  {toggles.clientName && <Row label="العميل" value={order.clientName} />}
                  {toggles.clientPhone && order.clientPhone && (
                    <Row label="الهاتف" value={order.clientPhone} />
                  )}
                  {toggles.address && order.address && <Row label="العنوان" value={order.address} />}
                  {toggles.deliveryPeriod && order.deliveryPeriod && (
                    <Row label="مدة تسليم العميل" value={order.deliveryPeriod} />
                  )}
                  {toggles.orderPrice && (
                    <Row label="سعر الأوردر" value={formatCurrency(disp.totalPrice, disp.currency)} />
                  )}
                  {toggles.deposit && (
                    <Row label="العربون" value={formatCurrency(disp.deposit, disp.currency)} />
                  )}
                  {toggles.clientRemaining && (
                    <Row label="المتبقي" value={formatCurrency(disp.remaining, disp.currency)} />
                  )}
                  {toggles.shippingCost && disp.shippingCost > 0 && (
                    <Row label="الشحن" value={formatCurrency(disp.shippingCost, disp.currency)} />
                  )}
                  {toggles.grandTotal && (
                    <Row
                      label="المتبقي + شحن"
                      value={formatCurrency(remainingPlusShipping, disp.currency)}
                    />
                  )}
                  {toggles.moderatorCommission && order.moderatorCommission > 0 && (
                    <Row label="المودريتور" value={formatCurrency(order.moderatorCommission, 'EGP')} />
                  )}
                  {toggles.netProfit && (
                    <Row label="صافي الربح" value={formatCurrency(disp.netProfit, disp.currency)} />
                  )}
                </div>
              )}

              {toggles.notes && executionData.notes && (
                <div className="bg-black/[0.04] rounded-xl p-2 border border-gray-200/80 space-y-0.5">
                  <span className="text-[10px] font-semibold text-gray-600 block">ملاحظات:</span>
                  <p className="text-xs font-medium text-gray-900 whitespace-pre-line leading-snug">
                    {executionData.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-1.5 border-t border-gray-200 flex items-center justify-center">
              <span className="text-xs font-bold tracking-wide text-[#3d5322]">Veroula</span>
            </div>
          </div>
        ) : (
          <div
            ref={cardRef}
            className="bg-[#faf8f0] text-gray-900 rounded-2xl p-4 space-y-2 border border-gray-200 [&_*]:!text-inherit"
            style={{ color: '#111827' }}
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-300">
              <span className="text-[10px] text-gray-500">{formatDate(order.createdAt)}</span>
              <div className="flex items-center gap-2">
                {getStatusBadgeForTicket(order.status)}
                {order.isUrgent && (
                  <span className="text-amber-600 text-[10px] flex items-center gap-0.5">
                    <Zap className="size-3" /> مستعجل
                  </span>
                )}
              </div>
            </div>

            {parsedImages.length > 0 && (
              <div className="flex gap-2 overflow-x-auto">
                {parsedImages.slice(0, 4).map((img, i) => (
                  <img key={i} src={img} alt="" className="size-14 rounded-lg object-cover border" />
                ))}
              </div>
            )}

            <div className="space-y-1.5 mt-2">
              {toggles.clientName && <Row label="العميل" value={order.clientName} />}
              {toggles.clientPhone && order.clientPhone && (
                <Row label="الهاتف" value={order.clientPhone} />
              )}
              {toggles.address && order.address && <Row label="العنوان" value={order.address} />}
              {toggles.deliveryPeriod && order.deliveryPeriod && (
                <Row label="مدة تسليم العميل" value={order.deliveryPeriod} />
              )}
              {toggles.executorDeliveryDate && order.executorDeliveryDate && (
                <Row label="تاريخ الاستلام من المنفذ" value={order.executorDeliveryDate} />
              )}
              {toggles.executorName &&
                (order.executorsDetail && order.executorsDetail.length > 0 ? (
                  <div className="border-t border-gray-300 pt-2 my-1 space-y-1.5">
                    <span className="text-xs font-bold text-gray-800">
                      تفاصيل المنفذين ({order.executorsDetail.length}):
                    </span>
                    {order.executorsDetail.map((ex, idx) => (
                      <div key={idx} className="bg-gray-100 p-2 rounded-lg text-xs space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>
                            #{idx + 1} {ex.executorName || 'منفذة'}
                          </span>
                          {ex.deliveryPeriod && <span>{ex.deliveryPeriod}</span>}
                        </div>
                        <div className="flex justify-between text-[11px] text-gray-700">
                          <span>
                            السعر:{' '}
                            {formatCurrency(
                              isSar ? egpToSar(ex.price, disp.rate) : ex.price,
                              disp.currency,
                            )}
                          </span>
                          <span>
                            العربون:{' '}
                            {formatCurrency(
                              isSar ? egpToSar(ex.deposit, disp.rate) : ex.deposit,
                              disp.currency,
                            )}
                          </span>
                          <span>
                            المتبقي:{' '}
                            {formatCurrency(
                              isSar ? egpToSar(ex.remaining, disp.rate) : ex.remaining,
                              disp.currency,
                            )}
                          </span>
                        </div>
                        {ex.notes && <p className="text-[10px] text-gray-600">{ex.notes}</p>}
                        {ex.images && ex.images.length > 0 && (
                          <div className="flex gap-1 overflow-x-auto pt-1">
                            {ex.images.map((img, i) => (
                              <img
                                key={i}
                                src={img}
                                alt=""
                                className="size-10 rounded object-cover border border-gray-300"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : order.executor ? (
                  <Row label="المنفذ" value={order.executor.name} />
                ) : null)}
              {toggles.orderPrice && (
                <Row label="سعر الأوردر" value={formatCurrency(disp.totalPrice, disp.currency)} />
              )}
              {toggles.deposit && (
                <Row
                  label="العربون"
                  value={formatCurrency(disp.deposit, disp.currency)}
                  valueClass="text-amber-700"
                />
              )}
              {toggles.clientRemaining && (
                <Row label="المتبقي" value={formatCurrency(disp.remaining, disp.currency)} />
              )}
              {toggles.executorPrice && disp.executorPrice > 0 && (
                <Row
                  label="سعر المنفذ"
                  value={formatCurrency(disp.executorPrice, disp.currency)}
                />
              )}
              {toggles.executorDeposit && disp.executorDeposit > 0 && (
                <Row
                  label="عربون المنفذ"
                  value={formatCurrency(disp.executorDeposit, disp.currency)}
                />
              )}
              {toggles.executorRemaining && disp.executorRemaining > 0 && (
                <Row
                  label="متبقي المنفذ"
                  value={formatCurrency(disp.executorRemaining, disp.currency)}
                />
              )}
              {toggles.moderatorCommission && order.moderatorCommission > 0 && (
                <Row
                  label="المودريتور"
                  value={formatCurrency(order.moderatorCommission, 'EGP')}
                  valueClass="text-purple-700"
                />
              )}
              {toggles.shippingCost && disp.shippingCost > 0 && (
                <Row label="الشحن" value={formatCurrency(disp.shippingCost, disp.currency)} />
              )}
              {toggles.grandTotal && (
                <Row
                  label="المتبقي + شحن"
                  value={formatCurrency(remainingPlusShipping, disp.currency)}
                  valueClass="!text-gray-900 !font-bold"
                />
              )}
              {toggles.netProfit && (
                <Row
                  label="صافي الربح"
                  value={formatCurrency(disp.netProfit, disp.currency)}
                  valueClass="text-green-700 font-bold"
                />
              )}
              {toggles.notes && order.notes && (
                <div className="border-t border-gray-300/80 pt-2 mt-2 space-y-1">
                  <span className="text-[11px] font-semibold text-gray-600 block">ملاحظات:</span>
                  <p className="text-xs text-gray-900 whitespace-pre-line bg-black/5 rounded-lg p-2 leading-relaxed">
                    {order.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-gray-200 flex items-center justify-center">
              <span className="text-sm font-bold tracking-wide text-[#3d5322]">Veroula</span>
            </div>
          </div>
        )}

        <Button
          onClick={() => void handleDownload()}
          disabled={downloading}
          className="w-full"
        >
          {downloading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <>
              <Download className="size-4 ml-1" /> تنزيل الصورة
            </>
          )}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
