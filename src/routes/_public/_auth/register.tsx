import { createFileRoute } from "@tanstack/react-router";
import { CircleAlert } from "lucide-react";
import { Callout } from "@/components/ui/callout";
import { AuthHeading } from "@/features/auth/components/auth-elements";
import { m } from "@/paraglide/messages";
import { legacyAuthSearchSchema } from "@/features/auth/auth-search";


export const Route = createFileRoute("/_public/_auth/register")({
  validateSearch: legacyAuthSearchSchema,
  component: RouteComponent,
  head: () => ({
    meta: [
      {
        title: m.login_title(),
      },
    ],
  }),
});


function RouteComponent() {
  // 本站修改：注册已关闭。
  // 站点不开放注册，仅管理员账户可登录；服务端注册路径亦已禁用。
  return (
    <div className="auth-page">
      <AuthHeading
        title={m.login_title() || "登录"}
        description="注册已关闭"
      />
      <Callout tone="danger" icon={CircleAlert} role="alert">
        本站不开放注册，仅管理员可登录。
      </Callout>
    </div>
  );
}
