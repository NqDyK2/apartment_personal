'use client';

import { formatVnd, type LandlordInvoiceItem, type RoomDto } from '@motel/shared';
import {
  CheckCircle,
  Clock,
  Drop,
  Lightning,
  PencilSimple,
  Phone,
  PlusCircle,
  UserPlus,
  Users,
  UserSwitch,
  Wrench,
} from '@phosphor-icons/react';

interface RoomCardProps {
  room: RoomDto;
  currentMonthInvoice?: LandlordInvoiceItem;
  onEdit: (room: RoomDto) => void;
  onAssignTenant: (room: RoomDto) => void;
  onManageCoTenants?: (room: RoomDto) => void;
  onTogglePaid?: (invoice: LandlordInvoiceItem) => void;
}

export function RoomCard({
  room,
  currentMonthInvoice,
  onEdit,
  onAssignTenant,
  onManageCoTenants,
  onTogglePaid,
}: RoomCardProps) {
  const isOccupied = room.status === 'OCCUPIED' && room.activeTenancy;
  const isPaid = currentMonthInvoice?.paymentStatus === 'PAID';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-teal-300">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-900">
                {room.code}
              </span>
              {room.utilityGroupCode === 'CLUSTER_702' && (
                <span className="inline-block rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                  Cụm 702 (Chung ĐH bếp &amp; nước)
                </span>
              )}
            </div>
            <h3 className="mt-1.5 text-sm font-bold text-slate-900">{room.name}</h3>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isOccupied ? 'bg-teal-50 text-teal-800' : 'bg-amber-50 text-amber-800'
            }`}
          >
            {isOccupied ? 'Đang thuê' : 'Trống'}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px]">
          <div>
            <span className="block text-slate-500">Tiền phòng</span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">
              {formatVnd(room.baseRentVnd)}
            </span>
          </div>
          <div>
            <span className="flex items-center gap-0.5 text-slate-500">
              <Wrench size={12} aria-hidden="true" /> Dịch vụ chung
            </span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {formatVnd(room.commonServiceFeeVnd)}
            </span>
          </div>
          <div>
            <span className="flex items-center gap-0.5 text-slate-500">
              <Lightning size={12} aria-hidden="true" /> Điện / kWh
            </span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {formatVnd(room.electricUnitPriceVnd)}
            </span>
          </div>
          <div>
            <span className="flex items-center gap-0.5 text-slate-500">
              <Drop size={12} aria-hidden="true" /> Nước / m³
            </span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {formatVnd(room.waterUnitPriceVnd)}
            </span>
          </div>
        </div>

        {room.extraFeeVnd > 0 && (
          <div className="mt-2 flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-950">
            <PlusCircle size={14} weight="fill" className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Phụ thu: <strong className="font-mono">{formatVnd(room.extraFeeVnd)}</strong>
              {room.extraFeeNote ? ` (${room.extraFeeNote})` : ''}
            </span>
          </div>
        )}

        {room.activeTenancy ? (
          <div className="mt-3 space-y-2 rounded-xl border border-teal-100 bg-teal-50/40 p-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{room.activeTenancy.tenantName}</p>
                <p className="mt-0.5 flex items-center gap-1 font-mono text-slate-700">
                  <Phone size={13} aria-hidden="true" />
                  <span>{room.activeTenancy.tenantPhone}</span>
                </p>
                {room.activeTenancy.coTenants.length > 0 && (
                  <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-teal-800">
                    <Users size={12} aria-hidden="true" />
                    +{room.activeTenancy.coTenants.length} người ở cùng
                  </p>
                )}
              </div>
              {currentMonthInvoice && (
                <button
                  type="button"
                  onClick={() => onTogglePaid?.(currentMonthInvoice)}
                  title="Bấm để đổi trạng thái đóng tiền tháng này"
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    isPaid
                      ? 'bg-teal-700 text-white hover:bg-teal-800'
                      : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                  }`}
                >
                  {isPaid ? (
                    <>
                      <CheckCircle size={13} weight="fill" aria-hidden="true" />
                      Đã đóng tiền
                    </>
                  ) : (
                    <>
                      <Clock size={13} weight="fill" aria-hidden="true" />
                      Chưa đóng
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-dashed border-slate-200 p-2.5 text-xs text-slate-500">
            Phòng trống — chưa có khách thuê.
          </div>
        )}
      </div>

      <div className="mt-3.5 flex gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => onEdit(room)}
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <PencilSimple size={15} aria-hidden="true" />
          <span>Sửa</span>
        </button>

        {isOccupied && onManageCoTenants && (
          <button
            type="button"
            onClick={() => onManageCoTenants(room)}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-teal-200 bg-teal-50/70 px-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            <Users size={15} aria-hidden="true" />
            <span>Ở cùng</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onAssignTenant(room)}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
        >
          {isOccupied ? (
            <>
              <UserSwitch size={15} aria-hidden="true" />
              <span>Đổi người mới</span>
            </>
          ) : (
            <>
              <UserPlus size={15} aria-hidden="true" />
              <span>Thêm khách thuê</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
