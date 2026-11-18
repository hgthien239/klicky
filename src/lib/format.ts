export const formatPrice = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);
export const formatDate = (value: string) => new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "long", year: "numeric" }).format(new Date(`${value}T00:00:00`));
export const slotLabel: Record<string, string> = { MORNING: "Buổi sáng · 08:00–12:00", AFTERNOON: "Buổi chiều · 13:00–17:00", EVENING: "Buổi tối · 18:00–21:00" };
export const statusLabel: Record<string, string> = {
  PENDING_DEPOSIT: "Chờ đặt cọc", DEPOSIT_REPORTED: "Đã báo chuyển khoản", DEPOSIT_PAID: "Đã xác nhận cọc",
  PREVIEW_READY: "Đã có ảnh xem trước", BALANCE_REPORTED: "Đã báo tất toán", COMPLETED: "Hoàn tất", CANCELLED: "Đã hủy"
};
export const cx = (...classes: Array<string | false | undefined | null>) => classes.filter(Boolean).join(" ");
