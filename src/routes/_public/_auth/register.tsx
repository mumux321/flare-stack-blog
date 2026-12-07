import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { z } from "zod";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Callout } from "@/components/ui/callout";
import { AuthHeading } from "@/features/auth/components/auth-elements";
import { getAuthClient } from "@/lib/auth/auth-client";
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


const registerSchema = z.object({
  username: z.string().min(2, "用户名至少 2 个字符"),
  password: z
    .string()
    .min(8, "密码至少 8 位"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "两次输入的密码不一致",
  path: ["confirmPassword"],
});

type RegisterData = z.infer<typeof registerSchema>;


function RouteComponent() {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [signedUp, setSignedUp] = useState(false);

  const form = useForm<RegisterData>({
    resolver: standardSchemaResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterData) => {
    setError(null);
    setIsSubmitting(true);
    try {
      // Better Auth 要求 email 为合法邮箱格式：
      // 纯用户名自动补一个内部域名，用户仍用用户名登录。
      const email = data.username.includes("@")
        ? data.username
        : `${data.username}@user.local`;
      const { error: signUpError } = await getAuthClient().signUp.email({
        email,
        password: data.password,
        name: data.username,
      });
      if (signUpError) {
        setError(signUpError.message ?? "注册失败，请重试");
        return;
      }
      setSignedUp(true);
    } catch {
      setError("注册失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <AuthHeading
        title={m.login_title() || "登录"}
        description="创建管理员账户"
      />
      {signedUp ? (
        <Callout tone="success" icon={null} role="status">
          注册成功！请前往登录页面使用用户名和密码登录。
        </Callout>
      ) : (
        <form className="auth-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FormField
            label="用户名"
            error={form.formState.errors.username?.message}
            required
          >
            <Input
              {...form.register("username")}
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="请输入用户名"
              disabled={isSubmitting}
            />
          </FormField>
          <FormField
            label="密码"
            error={form.formState.errors.password?.message}
            required
          >
            <Input
              {...form.register("password")}
              type="password"
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="至少 8 位"
              disabled={isSubmitting}
            />
          </FormField>
          <FormField
            label="确认密码"
            error={form.formState.errors.confirmPassword?.message}
            required
          >
            <Input
              {...form.register("confirmPassword")}
              type="password"
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="再次输入密码"
              disabled={isSubmitting}
            />
          </FormField>
          {error && (
            <Callout tone="danger" icon={CircleAlert} role="alert">
              {error}
            </Callout>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="auth-action"
            disabled={isSubmitting}
            loading={isSubmitting}
          >
            {isSubmitting ? "注册中..." : "注册"}
          </Button>
        </form>
      )}
    </div>
  );
}
