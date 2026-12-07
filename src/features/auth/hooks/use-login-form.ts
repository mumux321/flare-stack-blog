import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";
import { resetAuthBoundQueries } from "@/features/auth/queries";
import { usePreviousLocation } from "@/hooks/use-previous-location";
import { getAuthClient } from "@/lib/auth/auth-client";
import { m } from "@/paraglide/messages";
import { normalizeRedirectUrl } from "./normalize-redirect-url";

export type LoginStep = "email" | "name";

const createCredentialsSchema = () =>
  z.object({
    username: z.string().min(1, "请输入用户名"),
    password: z.string().min(1, "请输入密码"),
  });

type CredentialsSchema = z.infer<ReturnType<typeof createCredentialsSchema>>;

interface UseLoginFormOptions {
  redirectTo?: string;
}

export function useLoginForm(options: UseLoginFormOptions) {
  const { redirectTo } = options;

  const [step, setStep] = useState<LoginStep>("email");
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const previousLocation = usePreviousLocation();
  const queryClient = useQueryClient();

  const credentialsForm = useForm<CredentialsSchema>({
    resolver: standardSchemaResolver(createCredentialsSchema()),
  });

  const performRedirect = (
    redirectTarget: string | undefined,
    fallback: string,
  ) => {
    const target = normalizeRedirectUrl(redirectTarget, fallback);

    if (target.startsWith("/api/")) {
      window.location.assign(target);
      return;
    }

    if (target.startsWith(window.location.origin)) {
      const url = new URL(target);
      void navigate({ to: `${url.pathname}${url.search}${url.hash}` });
      return;
    }

    window.location.assign(target);
  };

  const finish = () => {
    setSignedIn(true);
    setTimeout(() => {
      performRedirect(redirectTo, previousLocation);
      toast.success(m.login_toast_success() || "登录成功");
    }, 800);
  };

  const onSubmit = async (data: CredentialsSchema) => {
    setError(null);
    try {
      // Better Auth 要求 email 为合法邮箱格式：
      // 纯用户名自动补一个内部域名，与注册时的转换保持一致。
      const email = data.username.includes("@")
        ? data.username
        : `${data.username}@user.local`;
      const { data: result, error: signInError } =
        await getAuthClient().signIn.email({
          email,
          password: data.password,
        });
      if (signInError) {
        setError(
          signInError.message ?? "用户名或密码错误",
        );
        return;
      }
      // Signed in from here on, even before the name step finishes.
      resetAuthBoundQueries(queryClient, "signed-in");
      if (!result.user.name.trim()) {
        setStep("name");
        return;
      }
    } catch {
      setError("登录失败，请重试");
      return;
    }

    finish();
  };

  return {
    step,
    error,
    signedIn,
    username: "",
    isResending: false,
    resendSecondsLeft: 0,
    isSubmitting: credentialsForm.formState.isSubmitting,
    credentialsForm: {
      register: credentialsForm.register,
      errors: credentialsForm.formState.errors,
    },
    handleSubmit: credentialsForm.handleSubmit(onSubmit),
    finish,
  };
}
