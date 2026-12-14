import { CommunityNavigation } from "@/components/community-navigation";
import { ThemeSettings } from "@/components/theme-settings";
import { AccountDeletionPanel } from "@/components/account-deletion-panel";
import styles from "./settings-text.module.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: isPlatformAdmin } = await supabase.rpc("is_current_platform_admin");

  return (
    <main className="app-layout app-layout-settings">
      <CommunityNavigation active="settings" />
      <section className="app-main">
        <header className="topbar">
          <Link href="/home" className="back-link">← Community home</Link>
        </header>
        <div className={`app-content settings-page ${styles.settingsText}`}>
          <section className="welcome settings-welcome">
            <span className="eyebrow">MAKE TIZIBANE YOURS</span>
            <h1>Settings</h1>
          </section>
          <ThemeSettings />
          {isPlatformAdmin && (
            <section className="theme-settings-card" aria-labelledby="account-admin-tools-title">
              <div className="theme-settings-copy">
                <span className="eyebrow">ROYALTY CONTROL CENTRE</span>
                <h2 id="account-admin-tools-title">Account management</h2>
                <p>Review member accounts, remove dummy or abusive accounts, and verify their data and file cleanup.</p>
              </div>
              <Link className="btn btn-primary" href="/home/premium/admin/accounts">Manage member accounts</Link>
            </section>
          )}
          <AccountDeletionPanel email={user.email ?? ""} isPlatformAdmin={Boolean(isPlatformAdmin)} />
        </div>
      </section>
    </main>
  );
}
