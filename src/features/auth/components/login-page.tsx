import { Check, CircleAlert } from "lucide-react";
import { type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Callout } from "@/components/ui/callout";
import { StatusText } from "@/components/ui/status-text";
import { m } from "@/paraglide/messages";
import { AuthHeading } from "./auth-elements";
import { PublicNameForm } from "./public-name-form";


interface LoginPageProps {
  loginForm: {
    step: string;
    error: string | null;
    signedIn: boolean;
    isSubmitting: boolean;
    credentialsForm: {
      register: (name: string, options?: { type?: string }) => Record<string, unknown>;
      errors: {
        username?: { message?: string };
        password?: { message?: string };
      };
    };
    handleSubmit: (e: React.FormEvent) => void;
    finish: () => void;
  };
  turnstileElement: ReactNode;
}


export function LoginPage({
  loginForm,
  turnstileElement,
}: LoginPageProps) {
  const {
    step,
    error,
    signedIn,
    isSubmitting,
    credentialsForm,
    handleSubmit,
  } = loginForm;

  const heading =
    step === "name"
      ? {
          title: m.login_name_title(),
          description: m.login_name_desc(),
        }
      : { title: m.login_title(), description: m.login_welcome_back() };

  return (
    <div className="auth-page">
      <AuthHeading title={heading.title} description={heading.description} />
      {step === "name" ? (
        <PublicNameForm onSaved={loginForm.finish} />
      ) : (
        <form
          className="auth-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <FormField
            key="username"
            label="用户名"
            error={credentialsForm.errors.username?.message}
            required
          >
            <Input
              {...credentialsForm.register("username")}
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="请输入用户名"
              disabled={isSubmitting}
            />
          </FormField>
          <FormField
            key="password"
            label="密码"
            error={credentialsForm.errors.password?.message}
            required
          >
            <Input
              {...credentialsForm.register("password")}
              type="password"
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="请输入密码"
              disabled={isSubmitting}
            />
          </FormField>
          {error && (
            <Callout tone="danger" icon={CircleAlert} role="alert">
              {error}
            </Callout>
          )}
          <div className="auth-verification">{turnstileElement}</div>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="auth-action"
            disabled={isSubmitting}
            loading={isSubmitting}
            icon={signedIn ? <Check size={16} /> : null}
          >
            {isSubmitting
              ? m.login_submitting() || "登录中..."
              : signedIn
                ? m.login_toast_success() || "登录成功"
                : m.login_email_submit() || "登录"}
          </Button>
        </form>
      )}
    </div>
  );
}
