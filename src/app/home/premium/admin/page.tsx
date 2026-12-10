import { CommunityNavigation } from "@/components/community-navigation";
import { PendingIconButton } from "@/components/pending-icon-button";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CompressedImageForm } from "@/components/compressed-image-form";
import { ContentMoreMenu } from "@/components/content-more-menu";
import { createPremiumProduct, publishPremiumProduct, pausePremiumProduct, deletePremiumProduct, togglePremiumFeatured, updatePremiumProduct, replacePremiumProductPhotos } from "../actions";
import { setSpotlightCompanyReviewStatus, deleteSpotlightCompanyReview, moderateSpotlightSubmission, deleteSpotlightSubmission, retrySpotlightDeletionCleanup } from "../spotlight-actions";
import { SpotlightImageForm } from "@/components/spotlight-image-form";
import { SpotlightEditForm, SpotlightRefreshButton } from "@/components/spotlight-edit-form";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { SpotlightEmbeddedMedia } from "@/components/spotlight-publishing";
import styles from "./spotlight-moderation.module.css";

type Product = {
  id: string; product_name: string; seller_type: string; seller_name: string;
  business_name: string | null; category: string; description: string; price_zmw: number | null;
  seller_location: string; whatsapp_number: string; contact_email: string | null;
  status: string; payment_status: string; is_featured: boolean; created_at: string; image_paths: string[];
};

const SPOTLIGHT_SUBMISSION_PAGE_SIZE = 50;
function safePageNumber(value?: string) {
  if (!value || !/^\\d+$/.test(value)) return 1;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, 1_000_000) : 1;
}

export default async function PremiumAdminPage({ searchParams }: { searchParams: Promise<{ error?: string; created?: string; welcome?: string; published?: string; paused?: string; deleted?: string; updated?: string; featured?: string; cleanup?: string; spotlight?: string; spotlightError?: string; pendingPage?: string; historyPage?: string }> }) {
  const params = await searchParams;
  const pendingPage = safePageNumber(params.pendingPage);
  const historyPage = safePageNumber(params.historyPage);
  const pendingOffset = (pendingPage - 1) * SPOTLIGHT_SUBMISSION_PAGE_SIZE;
  const historyOffset = (historyPage - 1) * SPOTLIGHT_SUBMISSION_PAGE_SIZE;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_current_platform_admin");
  if (adminError || !isAdmin) redirect("/home/premium?error=Administrator%20access%20only");

  const { data } = await supabase.from("premium_products").select("id,product_name,seller_type,seller_name,business_name,category,description,price_zmw,seller_location,whatsapp_number,contact_email,status,payment_status,is_featured,created_at,image_paths").order("created_at", { ascending: false }).limit(100);
  const products = (data ?? []) as Product[];

  const [companyReviewsResult, pendingSubmissionsResult, recentSubmissionHistoryResult] = await Promise.all([
    supabase.from("spotlight_company_reviews").select("id,title,company_name,category,body,source_url,image_paths,expires_at,status,is_pinned,published_at,created_at,updated_at").order("created_at", { ascending: false }).limit(50),
    supabase.from("spotlight_submissions").select("id,user_id,category,title,public_url,note,image_paths,status,admin_note,created_at", { count: "exact" }).eq("status", "pending").order("created_at", { ascending: true }).order("id", { ascending: true }).range(pendingOffset, pendingOffset + SPOTLIGHT_SUBMISSION_PAGE_SIZE - 1),
    supabase.from("spotlight_submissions").select("id,user_id,category,title,public_url,note,image_paths,status,admin_note,created_at", { count: "exact" }).neq("status", "pending").order("created_at", { ascending: false }).order("id", { ascending: false }).range(historyOffset, historyOffset + SPOTLIGHT_SUBMISSION_PAGE_SIZE - 1),
  ]);
  const companyReviews = companyReviewsResult.data;
  const submissions = [...(pendingSubmissionsResult.data ?? []), ...(recentSubmissionHistoryResult.data ?? [])];
  const submissionsError = pendingSubmissionsResult.error || recentSubmissionHistoryResult.error;
  const pendingSubmissionCount = pendingSubmissionsResult.count ?? (pendingSubmissionsResult.data ?? []).length;
  const historySubmissionCount = recentSubmissionHistoryResult.count ?? (recentSubmissionHistoryResult.data ?? []).length;
  const pendingPageCount = Math.max(1, Math.ceil(pendingSubmissionCount / SPOTLIGHT_SUBMISSION_PAGE_SIZE));
  const historyPageCount = Math.max(1, Math.ceil(historySubmissionCount / SPOTLIGHT_SUBMISSION_PAGE_SIZE));
  const currentPendingPage = Math.min(pendingPage, pendingPageCount);
  const currentHistoryPage = Math.min(historyPage, historyPageCount);
  const submissionPageHref = (pending: number, history: number) => `/home/premium/admin?pendingPage=${pending}&historyPage=${history}`;
  if (pendingPage !== currentPendingPage || historyPage !== currentHistoryPage) redirect(submissionPageHref(currentPendingPage, currentHistoryPage));
  const submissionPagination = (kind: "pending" | "history", current: number, total: number) => {
    const isPending = kind === "pending";
    const previousPending = isPending ? current - 1 : currentPendingPage;
    const nextPending = isPending ? current + 1 : currentPendingPage;
    const previousHistory = isPending ? currentHistoryPage : current - 1;
    const nextHistory = isPending ? currentHistoryPage : current + 1;
    return <nav aria-label={isPending ? "Pending queue pagination" : "Reviewed history pagination"} className="premium-admin-actions" style={{justifyContent:"space-between",alignItems:"center",margin:"12px 0"}}>
      <Link className="btn" aria-disabled={current <= 1} href={submissionPageHref(Math.max(1, previousPending), Math.max(1, previousHistory))}>← Previous</Link>
      <span className="muted">{isPending ? "Pending queue" : "Reviewed history"} · page {current} of {total}</span>
      <Link className="btn" aria-disabled={current >= total} href={submissionPageHref(Math.min(pendingPageCount, nextPending), Math.min(historyPageCount, nextHistory))}>Next →</Link>
    </nav>;
  };
  const { data: deletionAuditRows, error: deletionAuditError } = await supabase.from("admin_content_deletion_audit").select("id,actor_id,content_type,content_id,content_title,content_status,storage_bucket,storage_paths,outcome,details,created_at,completed_at").order("created_at", { ascending: false }).limit(50);
  const submissionImagePaths = [...new Set(submissions.flatMap((item: {image_paths?:string[]}) => item.image_paths ?? []))];
  const { data: submissionImageRows, error: submissionImageError } = submissionImagePaths.length
    ? await supabase.storage.from("spotlight-submissions").createSignedUrls(submissionImagePaths, 60 * 60)
    : { data: [], error: null };
  const submissionImageUrlByPath = new Map((submissionImageRows ?? []).map(item => [item.path, item.signedUrl]));

  return <main className="app-layout"><CommunityNavigation active="premium" /><section className="app-main">
    <header className="topbar"><Link href="/home/premium" className="back-link">← Marketplace</Link><span className="muted">PLATFORM ADMINISTRATOR</span></header>
    <div className="app-content premium-content">
      <section className="premium-admin-heading"><span className="eyebrow">ROYALTY CONTROL CENTRE</span><h1>Premium advertising</h1><p>Create listings, confirm payment and publish ads.</p></section>
      {params.welcome && <div className="notice" role="status">Logged in successfully. Welcome back!</div>}
      <section className="premium-admin-form">
        <div className="feed-heading"><div><span className="eyebrow">NEW LISTING</span><h2>Create listing</h2></div><span className="muted">ADMIN ONLY</span></div>
        <CompressedImageForm action={createPremiumProduct} className="premium-listing-form">
          <label>Seller type<select name="seller_type" required defaultValue="business"><option value="business">Business</option><option value="individual">Individual</option></select></label>
          <label>Product name<input name="product_name" required maxLength={120} placeholder="e.g. Handmade leather handbag"/></label>
          <label>Category<select name="category" defaultValue="Fashion"><option>Fashion</option><option>Shoes & Accessories</option><option>Beauty & Cosmetics</option><option>Electronics</option><option>Furniture & Home</option><option>Food & Catering</option><option>Art & Crafts</option><option>Services</option><option>Other</option></select></label>
          <label>Price in ZMW (optional)<input name="price_zmw" type="number" min="0" step="0.01" placeholder="e.g. 450"/></label>
          <label>Seller name<input name="seller_name" required maxLength={100} placeholder="Name shown to customers"/></label>
          <label>Business name (required for businesses)<input name="business_name" maxLength={120} placeholder="Business or shop name"/></label>
          <label>Seller location<input name="seller_location" maxLength={120} placeholder="Town / area"/></label>
          <label>Seller WhatsApp number<input name="whatsapp_number" required placeholder="e.g. +260 97 000 0000"/></label>
          <label>Email (optional)<input name="contact_email" type="email" maxLength={254} placeholder="seller@example.com"/></label>
          <label className="premium-form-full">Description<textarea name="description" rows={4} maxLength={1200} placeholder="Describe the product, key features and useful details…"/></label>
          <label className="premium-form-full">Photos <span className="muted">(2–4 · JPG, PNG or WebP · aim for 1 MB · 2 MB max each)</span><input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple required/></label>
          <p className="premium-form-full premium-form-hint">Saved as unpaid drafts. Confirm payment before publishing. Publishing marks the listing as paid and starts its ad period.</p>
          <PendingIconButton className="btn btn-primary premium-form-full" label="Save draft" pendingLabel="Saving…">Save draft</PendingIconButton>
        </CompressedImageForm>
      </section>
      {params.created && <div className="notice" role="status">Draft saved. Confirm payment before publishing.</div>}
      {params.published && <div className="notice" role="status">Listing published and marked as paid.</div>}
      {params.paused && <div className="notice" role="status">Listing paused.</div>}
      {params.featured && <div className="notice" role="status">Featured placement updated.</div>}
      {params.deleted && <div className="notice" role="status">Listing deleted.</div>}
      {params.updated && <div className="notice" role="status">{params.updated === "photos" ? "Photos replaced." : "Listing updated."}</div>}
      {params.cleanup && <div className="notice" role="alert">Listing updated, but some old photos remain in storage. Review the listing's files.</div>}
      {params.error && <div className="notice" role="alert">{params.error}</div>}
      <section className="premium-admin-list">
        <div className="feed-heading"><div><span className="eyebrow">LISTINGS</span><h2>Listings</h2></div><span className="muted">{products.length} listings · newest first</span></div>
        {products.length === 0 ? <div className="empty-state"><h3>No listings yet</h3><p>Saved listings will appear here.</p></div> :
        <div className="premium-admin-items">{products.map(product => <article className="premium-admin-item" key={product.id}>
          <div><strong>{product.product_name}</strong><p>{product.seller_type === "business" ? product.business_name : product.seller_name} · {product.category}{product.price_zmw !== null ? ` · K${Number(product.price_zmw).toFixed(2)}` : ""}</p><span className={`premium-status premium-status-${product.status}`}>{product.status.replace("_"," ")}</span> <span className="premium-status">Payment: {product.payment_status}</span><small>Added {new Date(product.created_at).toLocaleDateString("en-ZM")}</small></div>
          <div className="premium-admin-actions">
            <ContentMoreMenu fields={{ product_id: product.id }}>
              <details className="content-more-submenu">
                <summary>Edit listing details</summary>
                <form action={updatePremiumProduct} className="content-menu-form">
                  <input type="hidden" name="product_id" value={product.id}/>
                  <label>Seller type<select name="seller_type" defaultValue={product.seller_type}><option value="business">Business</option><option value="individual">Individual</option></select></label>
                  <label>Product name<input name="product_name" defaultValue={product.product_name} required maxLength={120}/></label>
                  <label>Category<input name="category" defaultValue={product.category} required maxLength={60}/></label>
                  <label>Price in ZMW<input name="price_zmw" type="number" min="0" step="0.01" defaultValue={product.price_zmw ?? ""}/></label>
                  <label>Seller name<input name="seller_name" defaultValue={product.seller_name} required maxLength={100}/></label>
                  <label>Business name<input name="business_name" defaultValue={product.business_name ?? ""} maxLength={120}/></label>
                  <label>Location<input name="seller_location" defaultValue={product.seller_location ?? ""} maxLength={120}/></label>
                  <label>WhatsApp<input name="whatsapp_number" defaultValue={product.whatsapp_number ?? ""} required maxLength={30}/></label>
                  <label>Contact email<input name="contact_email" type="email" defaultValue={product.contact_email ?? ""} maxLength={254}/></label>
                  <label>Description<textarea name="description" defaultValue={product.description ?? ""} rows={4} maxLength={1200}/></label>
                  <PendingIconButton className="btn btn-primary" label="Save listing changes" pendingLabel="Saving…">Save listing changes</PendingIconButton>
                </form>
              </details>
              <details className="content-more-submenu">
                <summary>Replace product photos</summary>
                <CompressedImageForm action={replacePremiumProductPhotos} className="content-menu-form">
                  <input type="hidden" name="product_id" value={product.id}/>
                  <label className="content-menu-file">Choose 2–4 new photos<input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple required/></label>
                  <p>New photos are optimized toward 1 MB each and must be no larger than 2 MB after optimization.</p>
                  <PendingIconButton className="btn btn-primary" label="Save replacement photos" pendingLabel="Uploading…">Save replacement photos</PendingIconButton>
                </CompressedImageForm>
              </details>
              {product.status !== "published" && <details className="content-more-submenu"><summary>Publish listing</summary><form action={publishPremiumProduct} className="content-menu-form"><input type="hidden" name="id" value={product.id}/><label>Advertising period<select name="days" defaultValue="30"><option value="14">14 days</option><option value="30">30 days</option><option value="60">60 days</option><option value="90">90 days</option></select></label><p>Only publish after payment has actually been received and verified.</p><PendingIconButton className="btn btn-primary" label="Confirm payment and publish listing" pendingLabel="Publishing…">Confirm paid & publish</PendingIconButton></form></details>}
              {product.status === "published" && <details className="content-more-submenu"><summary>Pause listing</summary><form action={pausePremiumProduct} className="content-menu-form"><input type="hidden" name="id" value={product.id}/><p>Pause this advertisement so it no longer appears in the marketplace.</p><PendingIconButton className="btn" label="Pause advertisement" pendingLabel="Pausing…">Confirm pause</PendingIconButton></form></details>}
              <details className="content-more-submenu"><summary>{product.is_featured ? "Remove featured placement" : "Feature listing"}</summary><form action={togglePremiumFeatured} className="content-menu-form"><input type="hidden" name="id" value={product.id}/><input type="hidden" name="featured" value={product.is_featured ? "false" : "true"}/><PendingIconButton className="btn" label={product.is_featured ? "Remove featured placement" : "Feature listing"} pendingLabel="Updating…">{product.is_featured ? "Remove featured" : "Feature listing"}</PendingIconButton></form></details>
              <details className="content-more-submenu"><summary>Delete listing</summary><form action={deletePremiumProduct} className="content-menu-form"><input type="hidden" name="id" value={product.id}/><p>This permanently removes the advertisement and its database record.</p><PendingIconButton className="text-action danger-action" label="Delete advertisement" pendingLabel="Deleting…">Confirm delete</PendingIconButton></form></details>
            </ContentMoreMenu>
          </div>
        </article>)}</div>}
      </section>

      <section className="premium-admin-form" aria-labelledby="spotlight-company-admin-title">
        <div className="feed-heading"><div><span className="eyebrow">PUBLIC SPOTLIGHT · ADMIN ONLY</span><h2 id="spotlight-company-admin-title">Publish a TIZIBANE original feature</h2></div><span className="muted">Four-image carousel · ADMIN ONLY</span></div>
        <SpotlightImageForm>
          <label>Feature title<input name="title" required minLength={3} maxLength={140} placeholder="A strong headline for the official feature"/></label>
          <label>Company name<input name="company_name" defaultValue="TIZIBANE" required maxLength={100}/></label>
          <label>Category<input name="category" defaultValue="Company review" required maxLength={60}/></label>
          <label>Original source link (optional)<input name="source_url" type="url" pattern="https://.*" maxLength={1000} placeholder="https://…"/></label>
          <label className="premium-form-full">Feature / official statement<textarea name="body" required minLength={20} maxLength={5000} rows={6} placeholder="Write the complete official feature or announcement…"/></label>
          <label>Expiry date<input name="expires_on" type="date" required min={new Date().toISOString().slice(0,10)} defaultValue={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0,10)}/></label>
          <label>Publishing status<select name="status" defaultValue="draft"><option value="draft">Save as draft</option><option value="published">Publish now</option></select></label>
          <label><span>Featured placement</span><input type="checkbox" name="is_pinned"/> Pin this feature near the top</label>
          <label className="premium-form-full">Four carousel images <span className="muted">(exactly 4 · JPG, PNG or WebP · 1 MB maximum each)</span><input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple required/></label>
          <p className="premium-form-full premium-form-hint">Images are optimized before upload. Each image is checked again by the server and Supabase Storage. Published features automatically leave public Spotlight after their expiry date.</p>
        </SpotlightImageForm>
      </section>
      {params.spotlight && <div className="notice" role="status">{params.spotlight === "company-created" ? "Official Spotlight feature saved." : params.spotlight === "company-updated" ? "Official feature status updated." : params.spotlight === "company-deleted" ? "Official Spotlight post and its connected artwork were permanently deleted." : params.spotlight === "submission-deleted" ? "Spotlight submission, its private artwork and linked review notifications were permanently deleted." : params.spotlight === "deletion-retried" ? "The previously incomplete Spotlight deletion has now been fully cleaned up." : "Community submission review saved."}</div>}
      {params.spotlightError && <div className="notice" role="alert">{params.spotlightError}</div>}
      <section className="premium-admin-list">
        <div className="feed-heading"><div><span className="eyebrow">OFFICIAL CONTENT</span><h2>TIZIBANE Originals</h2></div><div className="premium-admin-actions"><span className="muted">{(companyReviews ?? []).length} records · newest first</span><SpotlightRefreshButton/></div></div>
        {!companyReviews?.length ? <div className="empty-state"><h3>No official features yet</h3><p>Create the first four-image TIZIBANE Spotlight feature above.</p></div> :
          <div className="premium-admin-items">{companyReviews.map((review: {id:string;title:string;company_name:string;category:string;body:string;source_url:string|null;image_paths:string[];expires_at:string|null;status:string;is_pinned:boolean;created_at:string;updated_at:string}) => {
            const expired = Boolean(review.expires_at && new Date(review.expires_at).getTime() <= Date.now());
            return <article className="premium-admin-item" key={review.id}>
              <div><strong>{review.title}</strong><p>{review.company_name} · {review.category}</p><span className={`premium-status premium-status-${expired ? "expired" : review.status}`}>{expired ? "expired" : review.status}</span> {review.is_pinned && <span className="premium-status">Featured</span>}<small>Added {new Date(review.created_at).toLocaleDateString("en-ZM")} · {review.image_paths?.length ?? 0}/4 carousel images</small><small>{review.expires_at ? `Expires ${new Date(review.expires_at).toLocaleDateString("en-ZM")}` : "Legacy feature · no expiry set"}</small><p>{review.body.slice(0,220)}{review.body.length>220?"…":""}</p></div>
              <div className="premium-admin-actions">
                {review.status === "published" && <form action={setSpotlightCompanyReviewStatus}><input type="hidden" name="id" value={review.id}/><input type="hidden" name="status" value="archived"/><PendingIconButton className="btn" label="Archive company review" pendingLabel="Archiving…">Archive</PendingIconButton></form>}
                {review.status === "archived" && <form action={setSpotlightCompanyReviewStatus}><input type="hidden" name="id" value={review.id}/><input type="hidden" name="status" value="draft"/><PendingIconButton className="btn" label="Return company review to draft" pendingLabel="Updating…">Return to draft</PendingIconButton></form>}
                {review.status === "draft" && <form action={setSpotlightCompanyReviewStatus}><input type="hidden" name="id" value={review.id}/><input type="hidden" name="status" value="published"/><PendingIconButton className="btn btn-primary" label="Publish company review" pendingLabel="Publishing…">Publish</PendingIconButton></form>}
                <form action={deleteSpotlightCompanyReview}>
                  <input type="hidden" name="id" value={review.id}/>
                  <ConfirmSubmitButton className="btn danger-action" label={`Permanently delete Spotlight: ${review.title}`} pendingLabel="Deleting permanently…" confirmMessage={`PERMANENTLY DELETE “${review.title}”? This removes this official post, its connected artwork from spotlight-official, and its database record. This cannot be undone. Archive is a separate action and does not delete content.`}>Delete Spotlight</ConfirmSubmitButton>
                </form>
              </div>
              <SpotlightEditForm review={{id:review.id,title:review.title,companyName:review.company_name,category:review.category,body:review.body,sourceUrl:review.source_url,expiresAt:review.expires_at,status:review.status,isPinned:review.is_pinned,updatedAt:review.updated_at,imageUrls:(review.image_paths ?? []).map((path:string)=>supabase.storage.from("spotlight-official").getPublicUrl(path).data.publicUrl)}}/>
            </article>;
          })}</div>}
      </section>
      <section className={`premium-admin-list spotlight-moderation-admin ${styles.moderationSection}`} aria-labelledby="spotlight-moderation-title">
        <div className={styles.sectionHeading}>
          <div>
            <span className="eyebrow">COMMUNITY MODERATION</span>
            <h2 id="spotlight-moderation-title">Spotlight submissions</h2>
            <p>Review member creativity, inspect the attached work and make a clear moderation decision.</p>
          </div>
          <span className={styles.queueLabel}>Review queue</span>
        </div>
        <div className={styles.queueSummary} aria-label="Submission review summary">
          <div className={styles.summaryCard}><span>Awaiting review</span><strong>{pendingSubmissionCount}</strong><small>Pending decisions</small></div>
          <div className={styles.summaryCard}><span>Reviewed</span><strong>{historySubmissionCount}</strong><small>Decision recorded</small></div>
          <div className={styles.summaryCard}><span>Total submissions</span><strong>{pendingSubmissionCount + historySubmissionCount}</strong><small>Across both queues</small></div>
        </div>
        {submissionsError ? <div className="notice" role="alert">Spotlight submissions could not be loaded. Refresh this page before reviewing or changing any submission.</div> : <>
          {pendingSubmissionCount > 0 && submissionPagination("pending", currentPendingPage, pendingPageCount)}
          {submissionImageError && <div className="notice" role="alert">Some private artwork previews could not be loaded. Do not approve a submission until you can inspect its artwork; refresh and try again.</div>}
          {!submissions.length ? <div className={styles.emptyQueue}><h3>No community submissions yet</h3><p>Member submissions will appear here after they are sent from the Spotlight Submission Centre.</p></div> :
            <div className={styles.submissionList}>{submissions.map((item: {id:string;user_id:string;category:string;title:string;public_url:string;note:string;image_paths:string[];status:string;admin_note:string;created_at:string}) => {
              const missingArtwork = (item.image_paths ?? []).some(path => !submissionImageUrlByPath.get(path));
              const hasMediaLink = Boolean(item.public_url && item.public_url !== "https://tizibane-africa-next.onrender.com/home/connect");
              return <article className={styles.submissionCard} key={item.id}>
                <div className={styles.submissionHeader}>
                  <div className={styles.submissionTitleGroup}>
                    <span className={styles.submissionKicker}>{item.category}</span>
                    <h3>{item.title}</h3>
                    <p>Member {item.user_id.slice(0,8)} <span aria-hidden="true">·</span> Submitted {new Date(item.created_at).toLocaleDateString("en-ZM", {day:"numeric",month:"short",year:"numeric"})}</p>
                  </div>
                  <span className={`${styles.statusPill} ${styles[`status_${item.status}`] ?? ""}`}>{item.status.replaceAll("_"," ")}</span>
                </div>
                <div className={styles.submissionGrid}>
                  <div className={styles.contentColumn}>
                    <section className={styles.contentPanel} aria-label="Submitted content">
                      <div className={styles.panelHeading}><div><span>01</span><h4>Submission details</h4></div></div>
                      <p className={styles.submissionNote}>{item.note || "The member did not add an extra description."}</p>
                      {item.admin_note && item.status !== "pending" && <div className={styles.previousNote}><strong>Previous moderator note</strong><p>{item.admin_note}</p></div>}
                    </section>
                    <section className={styles.mediaPanel} aria-label="Submitted media preview">
                      <div className={styles.panelHeading}><div><span>02</span><h4>Media & artwork</h4></div><small>{(item.image_paths ?? []).length} artwork file(s)</small></div>
                      {(item.image_paths ?? []).length > 0 ? <div className={styles.artworkGrid}>
                        {(item.image_paths ?? []).map((path,index) => {
                          const url=submissionImageUrlByPath.get(path);
                          return url ? <a className={styles.artworkLink} key={path} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={`Submitted artwork ${index+1}`}/><span>View image {index+1} ↗</span></a> : <div className={styles.artworkUnavailable} key={path}>Artwork preview unavailable</div>;
                        })}
                      </div> : <p className={styles.mediaEmpty}>No uploaded artwork was attached to this submission.</p>}
                      {hasMediaLink ? <div className={styles.embeddedPreview}><div className={styles.mediaLinkHeading}><span>Linked media preview</span><a href={item.public_url} target="_blank" rel="noopener noreferrer">Open original link ↗</a></div><SpotlightEmbeddedMedia url={item.public_url} title={item.title}/></div> : <div className={styles.mediaEmpty}>No external video or media link was provided.</div>}
                    </section>
                    {missingArtwork && <p className={styles.previewWarning} role="status">One or more private artwork previews are unavailable. Refresh before making a moderation decision.</p>}
                  </div>
                  <aside className={styles.decisionPanel} aria-label={`Moderation actions for ${item.title}`}>
                    <div className={styles.panelHeading}><div><span>03</span><h4>Moderation decision</h4></div></div>
                    {item.status === "pending" ? <>
                      <p className={styles.decisionIntro}>Choose the appropriate next step. Your decision will be recorded against this submission.</p>
                      <form action={moderateSpotlightSubmission} className={`content-menu-form ${styles.actionForm}`}>
                        <input type="hidden" name="id" value={item.id}/><input type="hidden" name="status" value="approved"/>
                        <label>Approval note <span>(optional)</span><textarea name="admin_note" rows={2} maxLength={1000} defaultValue=""/></label>
                        <PendingIconButton className="btn btn-primary" label="Approve and publish submission" pendingLabel="Approving…" disabled={missingArtwork}>Approve & publish</PendingIconButton>
                      </form>
                      <form action={moderateSpotlightSubmission} className={`content-menu-form ${styles.actionForm}`}>
                        <input type="hidden" name="id" value={item.id}/><input type="hidden" name="status" value="request_changes"/>
                        <label>Changes requested <span>(explain what is needed)</span><textarea name="admin_note" rows={2} maxLength={1000} minLength={5} required/></label>
                        <PendingIconButton className="btn" label="Request changes from member" pendingLabel="Sending…" disabled={missingArtwork}>Request changes</PendingIconButton>
                      </form>
                      <form action={moderateSpotlightSubmission} className={`content-menu-form ${styles.actionForm} ${styles.rejectForm}`}>
                        <input type="hidden" name="id" value={item.id}/><input type="hidden" name="status" value="rejected"/>
                        <label>Rejection reason <span>(private note to the member)</span><textarea name="admin_note" rows={2} maxLength={1000} minLength={5} required/></label>
                        <PendingIconButton className="btn" label="Decline submission" pendingLabel="Declining…" disabled={missingArtwork}>Reject submission</PendingIconButton>
                      </form>
                    </> : <div className={styles.reviewedNotice}><strong>Review completed</strong><p>{item.status === "request_changes" ? "Waiting for the member to revise and resubmit this work." : "This submission has already been reviewed. Its decision is retained in the review history."}</p></div>}
                    <div className={styles.deleteAction}>
                      <form action={deleteSpotlightSubmission}>
                        <input type="hidden" name="id" value={item.id}/>
                        <ConfirmSubmitButton className="btn danger-action" label={`Permanently delete submission: ${item.title}`} pendingLabel="Deleting submission…" confirmMessage={`PERMANENTLY DELETE THE COMMUNITY SUBMISSION “${item.title}” (status: ${item.status})? This removes only this submission, its attached artwork from spotlight-submissions, and its linked review notifications. It does NOT delete a TIZIBANE Originals post or any carousel topic images. This cannot be undone.`}>Delete submission</ConfirmSubmitButton>
                      </form>
                    </div>
                  </aside>
                </div>
              </article>;
            })}</div>}
          {historySubmissionCount > 0 && submissionPagination("history", currentHistoryPage, historyPageCount)}
        </>}
      </section>
      <section className="premium-admin-list spotlight-audit" aria-labelledby="content-deletion-audit-title">
        <div className="feed-heading">
          <div><span className="eyebrow">ADMINISTRATOR RECORDS</span><h2 id="content-deletion-audit-title">Deletion history</h2><p className="spotlight-audit-intro">A clear record of content removals and any cleanup that still needs attention.</p></div>
          <span className="muted">Latest 50 records</span>
        </div>
        {deletionAuditError ? <div className="notice" role="alert">Deletion history could not be loaded. Refresh this page to try again.</div> : !deletionAuditRows?.length ? <div className="empty-state"><h3>No deletions recorded</h3><p>When an administrator deletes Spotlight content, a record will appear here.</p></div> :
          <div className="spotlight-audit-list">{deletionAuditRows.map((entry: {id:string;actor_id:string;content_type:string;content_id:string;content_title:string;content_status:string;storage_bucket:string;storage_paths:string[];outcome:string;details:string|null;created_at:string;completed_at:string|null}) => {
            const isTestRecord = entry.content_title?.startsWith("[AUTOMATED TEST]") || entry.details?.toLowerCase().includes("disposable") === true;
            const contentKind = entry.content_type === "spotlight_submission" ? "Community Spotlight submission" : "TIZIBANE Originals";
            const outcomeLabel = entry.outcome === "completed" ? "Deletion completed" : entry.outcome === "storage_failed" ? "Artwork cleanup needs attention" : entry.outcome === "database_failed" ? "Record cleanup needs attention" : entry.outcome.replaceAll("_"," ");
            const eventDate = new Date(entry.created_at);
            const fileCount = entry.storage_paths?.length ?? 0;
            return <article className="spotlight-audit-card" key={entry.id}>
              <div className="spotlight-audit-card-top">
                <div className="spotlight-audit-title-wrap">
                  <span className="spotlight-audit-kicker">{isTestRecord ? "SYSTEM VERIFICATION" : contentKind}</span>
                  <h3>{isTestRecord ? "Automated deletion test" : entry.content_title}</h3>
                  {isTestRecord && <p className="spotlight-audit-test-note">Test record only — this is not a member-content deletion.</p>}
                </div>
                <span className={`spotlight-audit-state ${entry.outcome === "completed" ? "is-complete" : "is-attention"}`}>{outcomeLabel}</span>
              </div>
              <div className="spotlight-audit-facts">
                <div><span>Content type</span><strong>{isTestRecord ? "Disposable test submission" : contentKind}</strong></div>
                <div><span>Previous status</span><strong>{entry.content_status?.replaceAll("_"," ") || "Not recorded"}</strong></div>
                <div><span>Artwork files</span><strong>{fileCount === 0 ? "No artwork files recorded" : `${fileCount} file${fileCount === 1 ? "" : "s"} in cleanup record`}</strong></div>
                <div><span>Recorded</span><strong>{Number.isNaN(eventDate.getTime()) ? "Date unavailable" : eventDate.toLocaleString("en-ZM", {dateStyle:"medium",timeStyle:"short"})}</strong></div>
              </div>
              {isTestRecord ? <p className="spotlight-audit-explanation">The disposable verification completed successfully. No member content or artwork files were removed by this test record.</p> : entry.details && <p className="spotlight-audit-explanation">{entry.outcome === "completed" ? "The selected content cleanup was recorded as complete." : "The cleanup did not finish. Review the technical details and retry when it is safe."}</p>}
              {["storage_failed","database_failed"].includes(entry.outcome) && <form action={retrySpotlightDeletionCleanup} className="spotlight-audit-retry"><input type="hidden" name="audit_id" value={entry.id}/><ConfirmSubmitButton className="btn danger-action" label={`Retry deletion cleanup: ${entry.content_title}`} pendingLabel="Retrying cleanup…" confirmMessage={`RETRY THE INCOMPLETE DELETION OF “${entry.content_title}”? The system will remove only the exact artwork paths recorded in this audit, verify the current content still references those same paths, and finish removing the matching record and linked review notifications. If the content or artwork has changed, the retry will stop without deleting the new content.`}>Retry cleanup</ConfirmSubmitButton></form>}
              <details className="spotlight-audit-technical">
                <summary>Technical record details</summary>
                <dl>
                  <div><dt>Administrator reference</dt><dd>{entry.actor_id}</dd></div>
                  <div><dt>Storage location</dt><dd>{entry.storage_bucket}</dd></div>
                  <div><dt>Content record ID</dt><dd>{entry.content_id}</dd></div>
                  <div><dt>Audit record ID</dt><dd>{entry.id}</dd></div>
                  {entry.details && <div className="spotlight-audit-raw-details"><dt>System message</dt><dd>{entry.details}</dd></div>}
                  {entry.completed_at && <div><dt>Completed</dt><dd>{new Date(entry.completed_at).toLocaleString("en-ZM", {dateStyle:"medium",timeStyle:"short"})}</dd></div>}
                </dl>
              </details>
            </article>;
          })}</div>}
      </section>
    </div>
  </section></main>;
}
