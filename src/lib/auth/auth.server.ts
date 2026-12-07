import { createAuthMiddleware } from "@better-auth/core/api";
import { APIError } from "@better-auth/core/error";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getSessionFromCtx } from "better-auth/api";
import { betterAuth } from "better-auth/minimal";
import { emailOTP } from "better-auth/plugins";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveSiteConfig } from "@/features/config/config.resolve";
import * as ConfigRepo from "@/features/config/data/config.data";
import { AuthEmail } from "@/features/email/templates/AuthEmail";
import {
  emailSiteOf,
  type EmailSite,
} from "@/features/email/templates/email-theme";
import {
  inspectApiKeyManagementAccess,
  isApiKeyManagementPath,
  sendsApiKey,
} from "@/lib/auth/api-key-guard";
import { createAuthConfig } from "@/lib/auth/auth.config";
import { getRateLimiter } from "@/lib/do/rate-limiter-binding";
import * as authSchema from "@/lib/db/schema/auth.table";
import { serverEnv } from "@/lib/env/server.env";
import { m } from "@/paraglide/messages";

async function checkEmailRateLimit(
  scope: string,
  email: string,
): Promise<{ allowed: boolean; retryAfterMs: number }> {
  const identifier = `${scope}:${email.toLowerCase().trim()}`;
  const rateLimiter = await getRateLimiter(identifier);
  const { allowed, retryAfterMs } = await rateLimiter.checkLimit({
    capacity: 5,
    interval: "1h",
  });
  return { allowed, retryAfterMs };
}

// 邮箱密码登录已启用，仅保留邮箱 OTP 的登录码功能（可选）。
// 密码重置等路径保持禁用。
//
// 本站修改：新增 "/sign-up/email" 禁用注册。
// 站点仅允许已存在的管理员账户（mucheng00）登录，任何人无法再注册新账户，
// 直接调用注册 API 也会被拒绝。
const DISABLED_AUTH_PATHS = [
  "/sign-up/email",
  "/change-password",
  "/request-password-reset",
  "/reset-password",
  "/send-verification-email",
  "/verify-email",
  "/email-otp/check-verification-otp",
  "/email-otp/verify-email",
  "/email-otp/request-password-reset",
  "/email-otp/reset-password",
  "/forget-password/email-otp",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
];

async function getEmailSite(db: DB): Promise<EmailSite> {
  return emailSiteOf(resolveSiteConfig(await ConfigRepo.getSystemConfig(db)));
}

export function getAuth({ db, env }: { db: DB; env: Env }) {
  const {
    BETTER_AUTH_SECRET,
    BETTER_AUTH_URL,
    LOCALE,
  } = serverEnv(env);
  const config = createAuthConfig();

  return betterAuth({
    ...config,
    // 启用邮箱密码登录，移除 GitHub OAuth
    emailAndPassword: {
      enabled: true,
      autoSignIn: true,
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/email-otp/send-verification-otp") {
          const email =
            typeof ctx.body?.email === "string" ? ctx.body.email.trim() : "";
          if (!email) return;

          const limit = await checkEmailRateLimit("sign-in-code", email);
          if (limit.allowed) return;

          throw new APIError(
            "TOO_MANY_REQUESTS",
            {
              code: "RATE_LIMITED",
              message: "Too Many Requests",
              retryAfterMs: limit.retryAfterMs,
            },
            {
              "Retry-After": String(
                Math.max(1, Math.ceil(limit.retryAfterMs / 1000)),
              ),
            },
          );
        }

        if (!isApiKeyManagementPath(ctx.path)) return;

        const headers = ctx.headers ?? ctx.request?.headers ?? null;
        const hasApiKeyHeader = sendsApiKey(headers);
        let role: string | null = null;
        if (ctx.request && !hasApiKeyHeader) {
          const session = await getSessionFromCtx(ctx);
          const user = session?.user as { role?: string | null } | undefined;
          role = user?.role ?? null;
        }
        const denial = inspectApiKeyManagementAccess({
          path: ctx.path,
          headers,
          isHttpRequest: Boolean(ctx.request),
          role,
        });
        if (!denial.denied) return;

        throw APIError.from("FORBIDDEN", {
          code: denial.code,
          message:
            denial.code === "API_KEY_CANNOT_MANAGE_API_KEYS"
              ? "API keys cannot manage API keys"
              : "Only an Admin can manage API keys",
        });
      }),
    },
    plugins: [
      ...config.plugins,
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * 60,
        allowedAttempts: 3,
        storeOTP: "hashed",
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== "sign-in") return;

          const emailHtml = renderToStaticMarkup(
            AuthEmail({
              locale: LOCALE,
              site: await getEmailSite(db),
              type: "sign-in-code",
              code: otp,
            }),
          );

          await env.QUEUE.send({
            type: "EMAIL",
            data: {
              to: email,
              subject: m.email_auth_sign_in_code_subject(
                {},
                { locale: LOCALE },
              ),
              html: emailHtml,
            },
          });
        },
      }),
    ],
    disabledPaths: DISABLED_AUTH_PATHS,
    rateLimit: { enabled: false },
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: authSchema,
    }),
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const existing = await db.query.user.findFirst({
              columns: { id: true },
            });
            if (!existing) {
              return { data: { ...user, role: "admin" } };
            }
            return { data: user };
          },
        },
      },
    },
    secret: BETTER_AUTH_SECRET,
    baseURL: BETTER_AUTH_URL,
  });
}

export type Auth = ReturnType<typeof getAuth>;
export type Session = Auth["$Infer"]["Session"];

const authByRequest = new WeakMap<ExecutionContext<unknown>, Auth>();

export function getRequestAuth({
  db,
  env,
  executionCtx,
}: {
  db: DB;
  env: Env;
  executionCtx: ExecutionContext<unknown>;
}): Auth {
  let auth = authByRequest.get(executionCtx);
  if (!auth) {
    auth = getAuth({ db, env });
    authByRequest.set(executionCtx, auth);
  }
  return auth;
}
