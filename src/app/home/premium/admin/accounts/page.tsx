import { CommunityNavigation } from "@/components/community-navigation";
import { AdminAccountManager } from "@/components/admin-account-manager";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AdminAccountsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: isAdmin, error } = await supabase.rpc("is_current_platform_admin");
  if (error || !isAdmin) redirect("/home/settings?error=Administrator%20access%20only");

  return <main className="app-layout admin-accounts-layout">
    <CommunityNavigation active="premium" />
    <section className="app-main">
      <header className="topbar"><Link href="/home/settings" className="back-link">← Settings</Link><span className="muted">PLATFORM ADMINISTRATOR</span></header>
      <div className="app-content settings-page admin-accounts-page">
        <section className="welcome settings-welcome">
          <span className="eyebrow">ROYALTY CONTROL CENTRE</span>
          <h1>Member account management</h1>
          <p>Delete non-administrator accounts and clean up their member data and owned files.</p>
        </section>
        <AdminAccountManager />
      </div>
    </section>
  </main>;
}
