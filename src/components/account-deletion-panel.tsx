"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "./account-deletion.module.css";

type DeletionReport = {
  auth_user_deleted: boolean;
  files_removed: number;
  storage_buckets: string[];
  database: Record<string, number>;
  related_records_removed: Record<string, number>;
  verification: { tables_checked: number; storage_objects_remaining: number; remaining_records: unknown[] };
};

function Report({ report }: { report: DeletionReport }) {
  return <div className={styles.report} role="status">
    <h3>Deletion verified</h3>
    <p>The account and its member data were permanently removed.</p>
    <ul>
      <li>Supabase Auth account: {report.auth_user_deleted ? "deleted" : "not confirmed"}</li>
      <li>Storage files removed: {report.files_removed}</li>
      <li>Database cleanup checks: {report.verification.tables_checked}</li>
      <li>Remaining owned files: {report.verification.storage_objects_remaining}</li>
    </ul>
    <details><summary>Detailed removal counts</summary><h4>Explicit cleanup</h4><ul>
      {Object.entries(report.database).map(([key, value]) => <li key={key}>{key.replaceAll("_", " ")}: {value}</li>)}
    </ul><h4>Related records found and verified removed</h4><ul>
      {Object.entries(report.related_records_removed ?? {}).filter(([, value]) => value > 0).map(([key, value]) => <li key={key}>{key.replaceAll("_", " ")}: {value}</li>)}
    </ul></details>
  </div>;
}

export function AccountDeletionPanel({ email, isPlatformAdmin }: { email: string; isPlatformAdmin: boolean }) {
  const [typedEmail, setTypedEmail] = useState("");
  const [typedWord, setTypedWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<DeletionReport | null>(null);

  async function deleteOwnAccount() {
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Sign in again.");
      const { data, error: invokeError } = await supabase.functions.invoke("account-management", {
        body: { action: "delete", targetUserId: user.id, confirmation: typedWord, confirmedEmail: typedEmail },
      });
      if (invokeError) throw new Error(data?.error ?? invokeError.message);
      if (!data?.success || !data?.report) throw new Error(data?.error ?? "Deletion was not verified. No success was reported.");
      setReport(data.report as DeletionReport);
      setTypedEmail("");
      setTypedWord("");
      await supabase.auth.signOut();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Account deletion failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (report) return <section className={"theme-settings-card " + styles.zone}><Report report={report}/></section>;

  return <section className={"theme-settings-card " + styles.zone} aria-labelledby="delete-account-heading">
    <span className={styles.eyebrow}>ACCOUNT CONTROL</span>
    <h2 id="delete-account-heading">Delete my account</h2>
    {isPlatformAdmin ? <p className={styles.protected}>Platform administrator accounts are protected from account deletion.</p> : <>
      <p>This permanently deletes your sign-in credentials, profile, posts, stories, comments, friendships, follows, groups, messages, calls, notifications, submissions, preferences, push subscriptions and your user-owned files. This cannot be undone.</p>
      <p className={styles.warning}>Official TIZIBANE Spotlight content is protected and will not be deleted.</p>
      <label>Type your account email to confirm
        <input type="email" autoComplete="off" value={typedEmail} onChange={(event) => setTypedEmail(event.target.value)} placeholder={email}/>
      </label>
      <label>Type DELETE to confirm
        <input type="text" autoComplete="off" value={typedWord} onChange={(event) => setTypedWord(event.target.value)} placeholder="DELETE"/>
      </label>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="button" className={styles.dangerButton} disabled={busy || typedEmail.trim().toLowerCase() !== email.toLowerCase() || typedWord !== "DELETE"} onClick={deleteOwnAccount}>
        {busy ? "Deleting account…" : "Permanently delete my account"}
      </button>
    </>}
  </section>;
}
