"use client";
import { RequiredMark } from "@/components/form-feedback";
import { useCustomerSession } from "@/data/api/auth/auth.hooks";
import { toast } from "sonner";
import { UserRoleEnum } from "@/lib/enum/user-role.enum";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowRight, ArrowUpRight, Eye, EyeOff } from "lucide-react";
import { Logo, Title } from "@/components/user-navigation/shared-ui";
import { useAuthStore } from "@/stores/auth-store";
import styles from "./auth-screen.module.css";

const customerPolicyVersion = "customer-demo-v1";
const customerPolicies = [
  ["dieu-khoan-khach-hang", "Điều khoản sử dụng"],
  ["chinh-sach-du-lieu-khach-hang", "Chính sách dữ liệu khách hàng"],
];

export type AuthScreenKind =
  | "login"
  | "signup"
  | "forgot-password"
  | "change-password"
  | "find-id"
  | "find-password";

const content: Record<
  AuthScreenKind,
  { eyebrow: string; title: string; description: string; submit: string }
> = {
  login: {
    eyebrow: "CHÀO MỪNG TRỞ LẠI",
    title: "Bắt đầu hành trình xanh",
    description: "Đăng nhập để tiếp tục chăm cây cùng nhà vườn.",
    submit: "Đăng nhập",
  },
  signup: {
    eyebrow: "TẠO TÀI KHOẢN",
    title: "Gia nhập Vườn Nhà",
    description: "Tạo tài khoản để nhận nuôi cây và theo dõi mùa vụ.",
    submit: "Đăng ký",
  },
  "forgot-password": {
    eyebrow: "KHÔI PHỤC TÀI KHOẢN",
    title: "Bạn quên mật khẩu?",
    description: "Nhập email để nhận hướng dẫn đặt lại mật khẩu.",
    submit: "Gửi hướng dẫn",
  },
  "change-password": {
    eyebrow: "BẢO MẬT TÀI KHOẢN",
    title: "Đổi mật khẩu",
    description: "Sử dụng mật khẩu mạnh mà bạn chưa dùng trước đây.",
    submit: "Cập nhật mật khẩu",
  },
  "find-id": {
    eyebrow: "TÌM TÀI KHOẢN",
    title: "Tìm ID đăng nhập",
    description: "Xác minh số điện thoại để tìm lại ID tài khoản.",
    submit: "Tìm ID",
  },
  "find-password": {
    eyebrow: "TÌM MẬT KHẨU",
    title: "Xác minh tài khoản",
    description: "Nhập ID và email để nhận liên kết đặt lại mật khẩu.",
    submit: "Gửi liên kết",
  },
};

export function AuthScreen({ kind }: { kind: AuthScreenKind }) {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);
  const session = useCustomerSession();
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [signupError, setSignupError] = useState("");
  const [passwordMismatch, setPasswordMismatch] = useState(false);
  const isSignup = kind === "signup";
  const copy = content[kind];
  const needsPassword =
    kind === "login" || kind === "signup" || kind === "change-password";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (kind === "login" || isSignup) {
      const password = String(form.get("password") ?? "");
      setSignupError("");
      if (isSignup && form.get("confirmPassword") !== password) {
        setPasswordMismatch(true);
        const confirmation = event.currentTarget.elements.namedItem("confirmPassword");
        if (confirmation instanceof HTMLInputElement) confirmation.focus();
        return;
      }
      try {
        const result = await session.mutateAsync({
          email: String(form.get("identifier") ?? "").trim(),
          password,
          ...(isSignup ? {
            name: String(form.get("name") ?? "").trim(),
            phone: String(form.get("phone") ?? "").trim(),
            region: String(form.get("region") ?? "").trim(),
            address: String(form.get("address") ?? "").trim(),
            policyVersion: customerPolicyVersion,
            acceptedPolicies: form.has("acceptedPolicies"),
          } : {}),
        });
        if (result.user.role !== "CUSTOMER") {
          toast.error("Tài khoản này không thuộc cổng khách hàng.");
          return;
        }
        setUser(
          {
            userId: result.user.id,
            username: result.user.name,
            role: UserRoleEnum.USER,
            actorType: "USER",
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            vendorId: 0,
            vendorCode: "",
            vendorName: "",
          },
          remember,
        );
        const redirect = new URLSearchParams(window.location.search).get("redirect");
        router.push(redirect?.startsWith("/checkout?") ? redirect : "/");
      } catch (error) {
        if (isSignup) {
          const message = typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
            ? error.message : "Không thể đăng ký. Vui lòng thử lại.";
          setSignupError(message === "Email already exists" ? "Email này đã được đăng ký." : message);
        }
        return;
      }
      return;
    }
    toast.info("Chức năng này chưa có trên API.");
  }

  return (
    <div className={`vn-login ${isSignup ? styles.signup : ""}`}>
      <div className={`vn-login-image ${isSignup ? styles.signupImage : ""}`}>
        <Image src={isSignup ? "/images/lychee-orchard.jpg" : "/background.png"}
          alt="" fill sizes="(max-width: 1000px) 1px, 50vw" priority={!isSignup} />
        <div>
          <p>THEO DÕI CÂY THẬT · NHẬN QUẢ THẬT</p>
          <h1>Mang một mùa vườn về nhà.</h1>
          <span>
            Chọn cây từ nhà vườn uy tín và theo dõi từng ngày lớn lên.
          </span>
        </div>
      </div>
      <form
        className={`vn-login-form ${styles.form} [&_input:not([type=checkbox])]:text-[16px]! [&_input:not([type=checkbox])]:font-normal!`}
        onSubmit={handleSubmit}
      >
        <section className={styles.heading} aria-label={copy.title}>
          <Logo />
          <Title eyebrow={copy.eyebrow} title={copy.title} sub={copy.description} />
        </section>
        {kind === "login" && (
          <>
            <button
              type="button"
              className="flex h-11 items-center justify-center gap-3 rounded-full border border-transparent bg-[#0866ff] text-white text-sm! font-normal! transition-colors hover:bg-[#075be4]"
            >
              <Image
                src="/FacebookLogo.svg"
                alt=""
                width={20}
                height={20}
                className="size-5 brightness-0 invert"
              />
              Tiếp tục với Facebook
            </button>
            <button
              type="button"
              className="flex h-11 items-center justify-center gap-3 rounded-full border border-[#e0e0e0] bg-white text-[#111] text-sm! font-normal! transition-colors hover:bg-[#fafafa]"
            >
              <Image
                src="/GoogleLogo.svg"
                alt=""
                width={20}
                height={20}
                className="size-5"
              />
              Tiếp tục với Google
            </button>
            <div className="vn-or">hoặc tiếp tục bằng tài khoản</div>
          </>
        )}
        {kind === "signup" && (
          <label>
            <span>Họ và tên<RequiredMark /></span>
            <input name="name" autoComplete="name" required maxLength={180} placeholder="Mai Anh" />
          </label>
        )}
        {kind === "find-id" ? (
          <label>
            <span>Số điện thoại<RequiredMark /></span>
            <input
              name="phone"
              required
              inputMode="tel"
              placeholder="090 123 4567"
            />
          </label>
        ) : isSignup ? (
          <>
            <label>
              <span>Email đăng nhập<RequiredMark /></span>
              <input name="identifier" type="email" autoComplete="email" required />
            </label>
            <label>
              <span>Số điện thoại<RequiredMark /></span>
              <input name="phone" type="tel" autoComplete="tel" required maxLength={26} />
            </label>
            <label>
              <span>Tỉnh / thành phố (tùy chọn)</span>
              <input name="region" autoComplete="address-level1" maxLength={180} />
            </label>
            <label>
              <span>Địa chỉ liên hệ (tùy chọn)</span>
              <input name="address" autoComplete="street-address" maxLength={240} />
            </label>
          </>
        ) : (
          <label>
            <span>{kind === "find-password" ? "ID đăng nhập" : "Email hoặc số điện thoại"}<RequiredMark /></span>
            <input name="identifier" required placeholder="mai.anh@email.com" />
          </label>
        )}
        {kind === "find-password" && (
          <label>
            <span>Email đã đăng ký<RequiredMark /></span>
            <input
              name="email"
              type="email"
              required
              placeholder="mai.anh@email.com"
            />
          </label>
        )}
        {needsPassword && (
          <label>
            <span>{kind === "change-password" ? "Mật khẩu mới" : "Mật khẩu"}<RequiredMark /></span>
            <span className={styles.password}>
              <input
                name="password"
                autoComplete={kind === "login" ? "current-password" : "new-password"}
                onChange={() => setPasswordMismatch(false)}
                required
                minLength={kind === "login" ? undefined : 8}
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
              />
              <button
                type="button"
                className={styles.passwordToggle}
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </label>
        )}
        {(kind === "change-password" || isSignup) && (
          <label>
            <span>Xác nhận mật khẩu<RequiredMark /></span>
            <input
              name="confirmPassword"
              autoComplete="new-password"
              aria-invalid={passwordMismatch || undefined}
              aria-describedby={passwordMismatch ? "signup-password-error" : undefined}
              data-form-invalid={passwordMismatch ? "true" : undefined}
              onChange={() => setPasswordMismatch(false)}
              required
              minLength={8}
              type="password"
              placeholder="••••••••"
            />
            {passwordMismatch && <span id="signup-password-error" role="alert" className="form-field-error">Mật khẩu xác nhận chưa khớp.</span>}
          </label>
        )}
        {isSignup && (
          <fieldset className={styles.policies}>
            <legend className="px-1 text-sm font-semibold">Điều khoản và chính sách</legend>
            {customerPolicies.map(([file, label]) => (
              <a key={file} href={`/policies/${file}-${customerPolicyVersion}.pdf`}
                target="_blank" rel="noopener noreferrer" className={styles.policyLink}>
                <span>{label}</span><span className={styles.pdfAction}>Xem PDF <ArrowUpRight aria-hidden="true" className="size-4" /></span>
              </a>
            ))}
            <label className={styles.consent}>
              <input className="accent-[#153f30]" type="checkbox" name="acceptedPolicies" required />
              <span>Tôi đã đọc và đồng ý với hai tài liệu trên.<RequiredMark /></span>
            </label>
          </fieldset>
        )}
        {signupError && <p role="alert" className="form-field-error">{signupError}</p>}
        {kind === "login" && (
          <div className="flex items-center justify-between text-sm!">
            <label className="flex! items-center gap-2">
              <input
                className="size-4"
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
              />
              Ghi nhớ đăng nhập
            </label>
            <Link href="/forgot-password">Quên mật khẩu?</Link>
          </div>
        )}
        <button className="vn-btn" type="submit" disabled={session.isPending}>
          {copy.submit}
          <ArrowRight />
        </button>
        {kind === "login" ? (
          <small>
            Chưa có tài khoản?{" "}
            <Link href="/signup">
              <b>Đăng ký miễn phí</b>
            </Link>
          </small>
        ) : (
          <small>
            <Link href="/login">Quay lại đăng nhập</Link>
          </small>
        )}
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm! text-[#6c7e74]">
          <Link href="/find-id">Tìm ID</Link>
          <Link href="/find-password">Tìm mật khẩu</Link>
          <Link href="/change-password">Đổi mật khẩu</Link>
        </div>
      </form>
    </div>
  );
}
