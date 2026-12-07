"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "./account-deletion.module.css";

type Account = { id: string; email: string; created_at: string; last_sign_in_at: string | null; display_name: string; handle: string; protected: boolean };
type Report = { auth_user_deleted: boolean; files_removed: number; storage_buckets: string[]; database: Record<string, number>; related_records_removed: Record<string, number>; verification: { tables_checked: number; storage_objects_remaining: number } };
type AuditEntry = { id: number; requested_by: string; target_user_id: string; request_type: string; reason: string; outcome: string; stage: string; created_at: string };

export function AdminAccountManager() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [target, setTarget] = useState<Account | null>(null);
  const [typedEmail, setTypedEmail] = useState("");
  const [typedWord, setTypedWord] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [query, setQuery] = useState("");
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data, error: invokeError } = await createClient().functions.invoke("account-management", { body: { action: "list" } });
      if (invokeError) throw new Error(data?.error ?? invokeError.message);
      if (!Array.isArray(data?.accounts)) throw new Error(data?.error ?? "The account list could not be loaded.");
      setAccounts(data.accounts as Account[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadAccounts(); }, [loadAccounts]);

  async function toggleAudit() {
    if (auditOpen) { setAuditOpen(false); return; }
    setAuditLoading(true);
    setError("");
    try {
      const { data, error: invokeError } = await createClient().functions.invoke("account-management", { body: { action: "audit" } });
      if (invokeError) throw new Error(data?.error ?? invokeError.message);
      if (!Array.isArray(data?.audit)) throw new Error("The deletion audit history could not be loaded.");
      setAuditEntries(data.audit as AuditEntry[]);
      setAuditOpen(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load deletion audit history.");
    } finally {
      setAuditLoading(false);
    }
  }

  async function confirmDelete() {
    if (!target) return;
    setBusy(true);
    setError("");
    setReport(null);
    try {
      const { data, error: invokeError } = await createClient().functions.invoke("account-management", {
        body: { action: "delete", targetUserId: target.id, confirmation: typedWord, confirmedEmail: typedEmail, reason },
      });
      if (invokeError) throw new Error(data?.error ?? invokeError.message);
      if (!data?.success || !data?.report) throw new Error(data?.error ?? "Deletion was not verified.");
      setReport(data.report as Report);
      setTarget(null);
      setTypedEmail("");
      setTypedWord("");
      setReason("");
      await loadAccounts();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Account deletion failed.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = accounts.filter((account) => [account.email, account.display_name, account.handle].some((value) => value.toLowerCase().includes(query.toLowerCase())));

  return <section className={styles.manager}>
    <div className={styles.managerHeader}>
      <div><span className={styles.eyebrow}>PLATFORM ADMINISTRATOR ONLY</span><h2>Member accounts</h2><p>Remove dummy or abusive member accounts and their user-owned content. Platform administrators are protected.</p></div>
      <div className={styles.managerActions}>
        <button type="button" className={styles.secondaryButton} onClick={toggleAudit} disabled={auditLoading}>{auditLoading ? "Loading audit…" : auditOpen ? "Hide deletion audit" : "View deletion audit"}</button>
        <button type="button" className={styles.secondaryButton} onClick={() => void loadAccounts()} disabled={loading}>Refresh</button>
      </div>
    </div>
    <label className={styles.search}>Search by email, name or handle
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search accounts…"/>
    </label>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {auditOpen && <section className={styles.audit} aria-label="Protected account deletion audit">
      <h3>Protected deletion audit · latest 100 events</h3>
      {auditEntries.length === 0 ? <p>No deletion events recorded.</p> : auditEntries.map((entry) => <article className={styles.auditEntry} key={entry.id}>
        <div><strong>{entry.outcome.replaceAll("_", " ")} · {entry.stage.replaceAll("_", " ")}</strong><small>{new Date(entry.created_at).toLocaleString()} · {entry.request_type.replaceAll("_", " ")}</small></div>
        <p>{entry.reason || "No reason supplied"}</p>
        <small>Target: {entry.target_user_id} · Requested by: {entry.requested_by}</small>
      </article>)}
    </section>}
    {report && <div className={styles.report} role="status"><h3>Deletion verified</h3><p>Auth account permanently deleted. {report.files_removed} Storage files removed. {report.verification.tables_checked} database ownership checks passed; {report.verification.storage_objects_remaining} owned files remain.</p><details><summary>Detailed removal counts</summary><h4>Explicit cleanup</h4><ul>{Object.entries(report.database).map(([key,value])=><li key={key}>{key.replaceAll("_"," ")}: {value}</li>)}</ul><h4>Related records found and verified removed</h4><ul>{Object.entries(report.related_records_removed ?? {}).filter(([,value])=>value>0).map(([key,value])=><li key={key}>{key.replaceAll("_"," ")}: {value}</li>)}</ul></details></div>}
    {loading ? <p>Loading accounts…</p> : filtered.length === 0 ? <p>No matching accounts.</p> :
      <div className={styles.accountList}>{filtered.map((account) => <article className={styles.account} key={account.id}>
        <div className={styles.accountCopy}><strong>{account.display_name || account.email || "Unnamed account"}</strong><span>{account.email}</span><small>{account.handle ? "@"+account.handle+" · " : ""}Created {new Date(account.created_at).toLocaleDateString()}</small></div>
        {account.protected ? <span className={styles.protected}>Protected administrator</span> : <button type="button" className={styles.dangerSmall} onClick={() => { setTarget(account); setTypedEmail(""); setTypedWord(""); setReason(""); setError(""); }}>Delete account</button>}
      </article>)}</div>
    }
    {target && <div className={styles.confirmPanel} role="dialog" aria-modal="true" aria-labelledby="confirm-delete-title">
      <h3 id="confirm-delete-title">Permanently delete this account?</h3>
      <p><strong>{target.email}</strong></p>
      <p>This removes the member's account, community data and owned files. It cannot be undone. Official TIZIBANE Spotlight content is excluded.</p>
      <label>Type the exact account email
        <input type="email" value={typedEmail} onChange={(event) => setTypedEmail(event.target.value)} autoComplete="off"/>
      </label>
      <label>Reason for administrator deletion
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={1000} placeholder="e.g. Disposable test account, confirmed abuse, or security risk."/>
      </label>
      <label>Type DELETE
        <input type="text" value={typedWord} onChange={(event) => setTypedWord(event.target.value)} autoComplete="off"/>
      </label>
      <div className={styles.confirmActions}>
        <button type="button" className={styles.secondaryButton} disabled={busy} onClick={() => setTarget(null)}>Cancel</button>
        <button type="button" className={styles.dangerButton} disabled={busy || typedEmail.trim().toLowerCase() !== target.email.toLowerCase() || typedWord !== "DELETE" || !reason.trim()} onClick={confirmDelete}>{busy ? "Deleting…" : "Confirm permanent deletion"}</button>
      </div>
    </div>}
  </section>;
}
