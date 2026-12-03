import { LoadingContent } from "@/components/loading-content";
import { Suspense, type ReactNode } from "react";
import { UserShell } from "@/components/user-navigation/user-shell";

export default function UserLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<LoadingContent />}><UserShell>{children}</UserShell></Suspense>;
}
