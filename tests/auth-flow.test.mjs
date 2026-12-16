import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  getEmailOtpType,
  getSafeAuthNext,
  readAuthRedirectTokens,
  getAuthFailureMessage,
} from "../src/lib/supabase/auth-flow.ts";

test("accepts safe internal destinations", () => {
  assert.equal(getSafeAuthNext("/home"), "/home");
  assert.equal(getSafeAuthNext("/home/groups?tab=mine"), "/home/groups?tab=mine");
  assert.equal(getSafeAuthNext("/home#latest"), "/home#latest");
  assert.equal(getSafeAuthNext("/auth/reset-password"), "/auth/reset-password");
});

test("rejects external, protocol-relative and malformed destinations", () => {
  for (const value of [
    "https://evil.example",
    "//evil.example/path",
    "/\\\\evil.example",
    "javascript:alert(1)",
    "",
    null,
    undefined,
  ]) {
    assert.equal(getSafeAuthNext(value), "/home", String(value));
  }
});

test("reads implicit-flow tokens and decoded provider errors from URL fragments", () => {
  assert.deepEqual(
    readAuthRedirectTokens("#access_token=access%2Btoken&refresh_token=refresh-token"),
    {
      accessToken: "access+token",
      refreshToken: "refresh-token",
      errorDescription: null,
    },
  );
  assert.equal(
    readAuthRedirectTokens("#error_description=Email+link+expired").errorDescription,
    "Email link expired",
  );
});

test("does not throw when a provider error contains encoded punctuation", () => {
  assert.equal(
    readAuthRedirectTokens("#error_description=Invalid%25token").errorDescription,
    "Invalid%token",
  );
});

test("uses safe fallback text when an auth error has no message", () => {
  assert.equal(getAuthFailureMessage(null, "Please sign in"), "Please sign in");
  assert.equal(getAuthFailureMessage({ message: "Session expired" }, "Please sign in"), "Session expired");
});

test("recognizes recovery OTPs without changing signup or email confirmation types", () => {
  assert.equal(getEmailOtpType("recovery"), "recovery");
  assert.equal(getEmailOtpType("email"), "email");
  assert.equal(getEmailOtpType("signup"), "signup");
  assert.equal(getEmailOtpType(null), "signup");
});


test("registration and password recovery consistently accept the agreed 8-character minimum", () => {
  const signupAction = readFileSync(new URL("../src/app/auth-actions.ts", import.meta.url), "utf8");
  const signupPage = readFileSync(new URL("../src/app/signup/page.tsx", import.meta.url), "utf8");
  const recoveryAction = readFileSync(new URL("../src/app/password-recovery-actions.ts", import.meta.url), "utf8");
  const resetPage = readFileSync(new URL("../src/app/auth/reset-password/page.tsx", import.meta.url), "utf8");

  assert.match(signupAction, /password\.length < 8/);
  assert.match(signupPage, /minLength=\{8\}/);
  assert.match(signupPage, /Use at least 8 characters/);
  assert.match(recoveryAction, /password\.length < 8/);
  assert.match(resetPage, /minLength=\{8\}/);
  assert.match(resetPage, /Use at least 8 characters/);

  for (const source of [signupAction, signupPage, recoveryAction, resetPage]) {
    assert.doesNotMatch(source, /(?:password\.length < 10|minLength={10}|at least 10 characters)/);
  }
});


test("login actions retain rich, high-contrast finishes outside authenticated-app button styling", () => {
  const loginPage = readFileSync(new URL("../src/app/login/page.tsx", import.meta.url), "utf8");
  const globalStyles = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  const buttonSystem = readFileSync(new URL("../src/app/global-button-system.css", import.meta.url), "utf8");
  const controlSizing = readFileSync(new URL("../src/app/global-control-sizing.css", import.meta.url), "utf8");
  const loginFinishStart = globalStyles.lastIndexOf("/* Login-only action finish");
  const messagesStylesStart = globalStyles.indexOf("/* Messages empty state:", loginFinishStart);
  const loginFinish = globalStyles.slice(loginFinishStart, messagesStylesStart === -1 ? undefined : messagesStylesStart);

  assert.match(loginPage, /className="auth-wrap login-page"/);
  assert.match(loginPage, /className="btn btn-primary"[^>]*label="Sign in securely"/);
  assert.match(loginPage, /className="btn"[^>]*label="Resend confirmation email"/);
  assert.match(loginFinish, /\.login-page \.auth-card form > button\.btn-primary/);
  assert.match(loginFinish, /\.login-page \.auth-card form > button\.btn:not\(\.btn-primary\)/);
  assert.match(loginFinish, /linear-gradient\(135deg, #95618d 0%, #70466f 52%, #563457 100%\)/);
  assert.match(loginFinish, /linear-gradient\(135deg, #a87943 0%, #80552f 54%, #624022 100%\)/);
  assert.match(loginFinish, /-webkit-text-fill-color: #ffffff !important/);
  assert.match(loginFinish, /:focus-visible/);
  assert.match(loginFinish, /:disabled/);
  assert.doesNotMatch(loginFinish, /\.app-layout/);
  assert.match(buttonSystem, /body \.app-layout/);
  assert.match(controlSizing, /body:not\(\.tizibane-call-active\) \.app-layout/);
  assert.match(globalStyles, /\.auth-card button\{width:100%;margin-top:10px\}/);
});


test("login and registration authentication controls retain readable contrast after all theme styles", () => {
  const authStyles = readFileSync(new URL("../src/app/auth-readability.css", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  const authStyleImport = layout.indexOf('import "./auth-readability.css";');
  const contentButtonImport = layout.indexOf('import "./content-button-system.css";');
  const responsiveNavigationImport = layout.indexOf('import "./responsive-navigation-actions.css";');

  assert.ok(authStyleImport > responsiveNavigationImport);
  assert.ok(authStyleImport < contentButtonImport);
  const cssImports = layout.trim().split(/\r?\n/).filter((line) => line.startsWith('import "./') && line.endsWith('.css";'));
  assert.equal(cssImports.at(-3), 'import "./africa-watermark.css";');
  assert.equal(cssImports.at(-2), 'import "./appearance-control-polish.css";');
  assert.equal(cssImports.at(-1), 'import "./component-style-ownership.css";');
  assert.match(authStyles, /\.auth-wrap \.auth-card form > button\.btn-primary/);
  assert.match(authStyles, /linear-gradient\(135deg, #80558f 0%, #684276 54%, #50315f 100%\)/);
  assert.match(authStyles, /-webkit-text-fill-color: #ffffff !important/);
  assert.match(authStyles, /background: #f1edf5 !important/);
  assert.match(authStyles, /-webkit-text-fill-color: #302632 !important/);
  assert.match(authStyles, /\.auth-wrap \.auth-card \.password-toggle/);
  assert.match(authStyles, /right: 7px !important/);
  assert.match(authStyles, /width: 36px !important/);
  assert.match(authStyles, /stroke: currentColor !important/);
  assert.doesNotMatch(authStyles, /\.app-layout/);
});


test("signup normalizes email, preserves profile metadata, and uses a neutral anti-enumeration response", () => {
  const signupAction = readFileSync(new URL("../src/app/auth-actions.ts", import.meta.url), "utf8");
  const signupPage = readFileSync(new URL("../src/app/signup/page.tsx", import.meta.url), "utf8");
  const successPage = readFileSync(new URL("../src/app/signup/success/page.tsx", import.meta.url), "utf8");
  assert.match(signupAction, /\.trim\(\)\.toLowerCase\(\)/);
  assert.match(signupAction, /data: \{ display_name: name, full_name: name \}/);
  assert.doesNotMatch(signupAction, /signup\.user\.identities\?\.length/);
  assert.match(signupAction, /email_address_not_authorized/);
  assert.match(signupAction, /over_email_send_rate_limit/);
  assert.match(signupPage, /p\.message/);
  assert.match(successPage, /If this address is eligible for a new account/);
  assert.match(successPage, /If you already have an account, sign in/);
  assert.doesNotMatch(successPage, /Account created successfully/);
});

test("signup admin redirect is outside the RPC catch so Next.js redirect signals are not swallowed", () => {
  const source = readFileSync(new URL("../src/app/auth-actions.ts", import.meta.url), "utf8");
  const sessionBranch = source.slice(source.indexOf("if (signup.session)"), source.indexOf("redirect(\"/signup/success\")"));
  assert.match(sessionBranch, /let isPlatformAdmin = false/);
  assert.match(sessionBranch, /try \{/);
  assert.match(sessionBranch, /isPlatformAdmin = !adminCheckError && Boolean\(data\)/);
  assert.match(sessionBranch, /if \(isPlatformAdmin\) redirect\("\/home\/premium\/admin\?welcome=1"\)/);
  assert.ok(sessionBranch.indexOf("if (isPlatformAdmin) redirect") > sessionBranch.indexOf("} catch (error)"));
  assert.match(sessionBranch, /Next\.js redirect\(\) throws internally/);
});

test("database hardening removes RLS-bypassing table privileges and future unsafe defaults", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/20261210031209_revoke_unsafe_public_table_privileges.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN/);
  assert.match(migration, /ON ALL TABLES IN SCHEMA public/);
  assert.match(migration, /ALTER DEFAULT PRIVILEGES IN SCHEMA public/);
  assert.doesNotMatch(migration, /REVOKE ALL PRIVILEGES/);
});

test("auth email documentation requires custom SMTP and cross-browser token-hash templates", () => {
  const guide = readFileSync(new URL("../docs/AUTH-EMAIL-DELIVERY.md", import.meta.url), "utf8");
  assert.match(guide, /smtp-relay\.brevo\.com/);
  assert.match(guide, /token_hash=\{\{ \.TokenHash \}\}/);
  assert.match(guide, /type=signup/);
  assert.match(guide, /type=recovery/);
  assert.match(guide, /Do not disable confirmation/);
});


test("auth server actions record privacy-safe stages and catch Supabase network failures", () => {
  const authActions = readFileSync(new URL("../src/app/auth-actions.ts", import.meta.url), "utf8");
  const recoveryActions = readFileSync(new URL("../src/app/password-recovery-actions.ts", import.meta.url), "utf8");
  assert.match(authActions, /source: "tizibane-auth-flow"/);
  assert.match(authActions, /sign_up_started/);
  assert.match(authActions, /sign_up_request_failed/);
  assert.match(authActions, /sign_in_request_failed/);
  assert.match(authActions, /sign_in_session_check_failed/);
  assert.match(authActions, /sign_up_admin_check_failed/);
  assert.match(authActions, /resend_confirmation_request_failed/);
  assert.match(recoveryActions, /password_recovery_request_failed/);
  assert.match(recoveryActions, /password_recovery_session_check_failed/);
  assert.match(recoveryActions, /password_update_request_failed/);
  assert.doesNotMatch(authActions, /logAuthEvent\([^\n]*(?:email|password|token)/i);
});

test("confirmation endpoint supports token-hash verification without a browser PKCE verifier", () => {
  const confirmRoute = readFileSync(new URL("../src/app/auth/confirm/route.ts", import.meta.url), "utf8");
  assert.match(confirmRoute, /url\.searchParams\.get\("token_hash"\)/);
  assert.match(confirmRoute, /supabase\.auth\.verifyOtp/);
  assert.match(confirmRoute, /token_hash: tokenHash/);
  assert.match(confirmRoute, /exchangeCodeForSession\(code\)/);
});
