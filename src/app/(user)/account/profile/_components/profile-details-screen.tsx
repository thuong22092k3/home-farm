import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  ShieldCheck,
  UserRound,
  WalletCards,
} from "lucide-react";

export function ProfileDetailsScreen() {
  return (
    <section className="mx-auto max-w-3xl px-5 py-12">
      <Link
        href="/account"
        className="mb-8 flex items-center gap-2 text-sm text-[#6c7e74]"
      >
        <ArrowLeft className="size-4" />
        Quay lại tổng quan
      </Link>
      <div className="rounded-[28px] border border-[#dce2d5] bg-white p-6 md:p-10">
        <div className="mb-8 flex items-center gap-5">
          <div className="grid size-20 place-items-center rounded-full bg-[#eaf1d0] text-xl font-black">
            MA
          </div>
          <div>
            <h1 className="text-3xl font-black">Thông tin cá nhân</h1>
            <p className="text-sm text-[#6c7e74]">
              Cập nhật thông tin tài khoản và giao nhận.
            </p>
          </div>
        </div>
        <div className="grid gap-4">
          <label className="grid gap-2 text-xs font-bold">
            <span className="flex items-center gap-2">
              <UserRound className="size-4" />
              Họ và tên
            </span>
            <input
              className="h-12 rounded-xl border border-[#dce2d5] px-4"
              defaultValue="Mai Anh"
            />
          </label>
          <label className="grid gap-2 text-xs font-bold">
            Email
            <input
              className="h-12 rounded-xl border border-[#dce2d5] px-4"
              defaultValue="mai.anh@email.com"
            />
          </label>
          <label className="grid gap-2 text-xs font-bold">
            <span className="flex items-center gap-2">
              <MapPin className="size-4" />
              Địa chỉ
            </span>
            <input
              className="h-12 rounded-xl border border-[#dce2d5] px-4"
              defaultValue="12 Nguyễn Huệ, TP.HCM"
            />
          </label>
          <button className="vn-btn mt-3" type="button">
            Lưu thay đổi
          </button>
        </div>
        <div className="mt-8 grid gap-3 border-t border-[#dce2d5] pt-6 sm:grid-cols-2">
          <Link
            href="/change-password"
            className="flex items-center gap-3 rounded-xl bg-[#f7f4e9] p-4 text-sm font-bold"
          >
            <ShieldCheck />
            Đổi mật khẩu
          </Link>
          <button className="flex items-center gap-3 rounded-xl bg-[#f7f4e9] p-4 text-sm font-bold">
            <WalletCards />
            Phương thức thanh toán
          </button>
        </div>
      </div>
    </section>
  );
}
