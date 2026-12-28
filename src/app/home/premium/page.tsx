import { CommunityNavigation } from "@/components/community-navigation";
import { GuestDestinationView } from "@/components/guest-destination";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PremiumProductCarousel from "./ProductCarousel";
import { OneCreativeFamilySection } from "@/components/royalty-website-sections";

export const dynamic = "force-dynamic";

const whatsapp = (number: string, message: string) =>
  `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

const generalMessage = "Hello Royalty, I would like to advertise with TIZIBANE. Please send me the advertising packages and prices.";
const businessMessage = "Hello Royalty, I am advertising as a BUSINESS on TIZIBANE. Please send me the packages, prices and submission requirements.";
const individualMessage = "Hello Royalty, I am advertising as an INDIVIDUAL on TIZIBANE. Please send me the packages, prices and submission requirements.";

type PremiumProduct = { id: string; seller_type: string; product_name: string; category: string; description: string; price_zmw: number | null; seller_name: string; business_name: string | null; seller_location: string; whatsapp_number: string; contact_email: string | null; image_paths: string[]; is_featured: boolean; published_at: string | null };

export default async function PremiumPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/guest/start?destination=community");
  if (user.is_anonymous) return <GuestDestinationView destination="business" />;
  const [{ data: isPremiumAdmin }, { data: productRows }] = await Promise.all([
    supabase.rpc("is_current_platform_admin"),
    supabase.from("premium_products")
      .select("id,seller_type,product_name,category,description,price_zmw,seller_name,business_name,seller_location,whatsapp_number,contact_email,image_paths,is_featured,published_at")
      .eq("status", "published").eq("payment_status", "paid")
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order("is_featured", { ascending: false }).order("published_at", { ascending: false }).limit(40),
  ]);
  const products = (productRows ?? []) as PremiumProduct[];
  const imagePaths = [...new Set(products.flatMap((product) => product.image_paths))];
  const { data: signedImages } = imagePaths.length
    ? await supabase.storage.from("premium-marketplace").createSignedUrls(imagePaths, 60 * 60)
    : { data: [] };
  const signedUrlByPath = new Map((signedImages ?? []).map((image) => [image.path, image.signedUrl]));
  const imageUrlsByProduct: Record<string, string[]> = {};
  for (const product of products) {
    imageUrlsByProduct[product.id] = product.image_paths
      .map((imagePath) => signedUrlByPath.get(imagePath))
      .filter((url): url is string => Boolean(url));
  }

  return (
    <main className="app-layout">
      <CommunityNavigation active="premium" />

      <section className="app-main">
        <header className="topbar"><Link href="/home" className="back-link">← Community home</Link><span className="muted">ROYALTY · ADS</span></header>
        <div className="app-content premium-content">
          <section className="premium-hero premium-hero-photo">
            <img className="photo-backdrop" src="/images/fzJ2RgsQKQ0IRabCRUcpgTclFLNN70M311nzsjgfGvOZSxuLII03Hr_XJG_CQ9kRG_HBr7XzN-yIf5v371lJ6Z9hcw_chMa-d019Ll-Xdfl2I0ZqbhatI6-mY9hFMql1hC_1mtI-yYh06S8TZGGN3BCaf7mcZqeXzOFAef7KEQnKFb5-uv43k1f9NIlI-E0M.jpg" alt="" aria-hidden="true" loading="eager"/>
            <h1 style={{ fontWeight: 800 }}>Advertising</h1>
            <div className="premium-hero-actions">
              <a className="btn btn-primary" href={whatsapp("260760930509", generalMessage)} target="_blank" rel="noopener noreferrer">Ask about ads ↗</a>
              <a className="premium-secondary-action" href="mailto:samryt26@gmail.com?subject=TIZIBANE%20advertising%20enquiry">Email Royalty</a>
            </div>
          </section>

          <OneCreativeFamilySection />

          <section className="premium-live-marketplace">
            <div className="feed-heading">
              <div><span className="eyebrow">LOCAL PRODUCTS</span><h2>Featured products</h2></div>
              <span className="muted">{products.length} published listings</span>
            </div>
            {products.length === 0 ? (
              <div className="premium-empty-market"><span className="premium-card-symbol">✦</span><h3>Coming soon.</h3><p>Approved listings from local businesses and sellers will appear here.</p></div>
            ) : (
              <div className="premium-product-grid">
                {products.map((product, index) => {
                  const images = imageUrlsByProduct[product.id] ?? [];
                  const seller = product.seller_type === "business" ? (product.business_name || product.seller_name) : product.seller_name;
                  const message = `Hello ${seller}, I saw your ${product.product_name} advertisement on TIZIBANE. Is it still available?`;
                  return <article className="premium-product-card" key={product.id}>
                    {product.is_featured && <span className="premium-product-featured">✦ FEATURED</span>}
                    {images.length ? <PremiumProductCarousel images={images} title={product.product_name} priority={index === 0}/> : <div className="premium-product-image-unavailable">Photos unavailable.</div>}
                    <div className="premium-product-copy">
                      <span className="premium-product-category">{product.category}</span>
                      <h3>{product.product_name}</h3>
                      {product.price_zmw !== null && <strong className="premium-product-price">K{Number(product.price_zmw).toLocaleString("en-ZM", {minimumFractionDigits:2,maximumFractionDigits:2})}</strong>}
                      {product.description && <p>{product.description}</p>}
                      <div className="premium-seller-details"><strong>{seller}</strong><span>{product.seller_location || (product.seller_type === "business" ? "Business advertiser" : "Individual seller")}</span></div>
                      <a className="btn btn-primary premium-contact-seller" href={`https://wa.me/${product.whatsapp_number.replace(/[^0-9]/g,"")}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">Message seller on WhatsApp ↗</a>
                      {product.contact_email && <a className="premium-seller-email" href={`mailto:${product.contact_email}`}>Email seller</a>}
                    </div>
                  </article>;
                })}
              </div>
            )}
          </section>
          {isPremiumAdmin && <div className="premium-admin-shortcut"><span><strong>Admin tools</strong><small>Manage listings, photos and payments.</small></span><Link className="btn btn-primary" href="/home/premium/admin">Open ad tools ↗</Link></div>}

          <section className="premium-intro">
            <div><span className="eyebrow">WHO CAN SELL?</span><h2>Two ways to advertise.</h2></div>
            <p>Promote your products to TIZIBANE members as a business or individual.</p>
          </section>

          <div className="premium-audience-grid">
            <article className="premium-audience-card">
              <div className="premium-card-symbol">▦</div>
              <span className="premium-card-label">FOR BUSINESSES</span>
              <h3>Advertise as a Business</h3>
              <p>Showcase your products or services to TIZIBANE members.</p>
              <ul><li>Business name and description</li><li>Product photographs and clear details</li><li>Seller location and contact information</li><li>Opportunity to request featured promotion</li></ul>
              <a className="btn btn-primary premium-wide-button" href={whatsapp("260760930509", businessMessage)} target="_blank" rel="noopener noreferrer">Advertise as a Business ↗</a>
            </article>
            <article className="premium-audience-card premium-individual-card">
              <div className="premium-card-symbol">✧</div>
              <span className="premium-card-label">FOR INDIVIDUAL SELLERS</span>
              <h3>Advertise as an Individual</h3>
              <p>No registered company needed. Promote what you make, own or sell.</p>
              <ul><li>Your name or preferred seller name</li><li>Product photographs and clear details</li><li>Your location and preferred contact</li><li>Direct enquiries from interested buyers</li></ul>
              <a className="btn btn-primary premium-wide-button" href={whatsapp("260760930509", individualMessage)} target="_blank" rel="noopener noreferrer">Advertise as an Individual ↗</a>
            </article>
          </div>

          <section className="premium-packages">
            <div className="feed-heading"><div><span className="eyebrow">ADVERTISING OPTIONS</span><h2>Choose an ad package</h2></div><span className="muted">Confirmed by Royalty</span></div>
            <div className="premium-package-grid">
              <article className="premium-package"><span className="premium-package-number">01</span><h3>Product Listing</h3><p>A clear listing for one product.</p><ul><li>One product showcase</li><li>2–4 photographs</li><li>Product and seller details</li><li>Direct contact button</li></ul><span className="premium-package-note">Ask for the current fee</span></article>
              <article className="premium-package premium-package-featured"><span className="premium-package-number">02</span><span className="premium-featured-label">EXTRA VISIBILITY</span><h3>Featured Product</h3><p>Give one product extra visibility.</p><ul><li>Everything in Product Listing</li><li>Featured placement when available</li><li>Promotional period agreed in advance</li><li>Basic performance feedback where available</li></ul><span className="premium-package-note">Ask for the current fee</span></article>
              <article className="premium-package"><span className="premium-package-number">03</span><h3>Business Showcase</h3><p>Showcase several products under one business.</p><ul><li>Multiple product listings</li><li>Business profile information</li><li>Consistent seller contact details</li><li>Bundle pricing on request</li></ul><span className="premium-package-note">Ask for the current fee</span></article>
            </div>
            <p className="premium-pricing-note">We'll confirm the price, ad period and placement before payment. Official rates will appear here when ready.</p>
          </section>

          <section className="premium-process">
            <div className="feed-heading"><div><span className="eyebrow">HOW IT WORKS</span><h2>How it works</h2></div></div>
            <div className="premium-steps">
              <div><b>01</b><strong>Contact Royalty</strong><p>Tell us if you're a business or individual seller.</p></div>
              <div><b>02</b><strong>Choose your package</strong><p>We'll confirm the price, ad period and what to send.</p></div>
              <div><b>03</b><strong>Send your details</strong><p>Send 2–4 clear photos, price, description and contact details.</p></div>
              <div><b>04</b><strong>Review & publish</strong><p>After payment, an admin reviews and publishes your listing.</p></div>
            </div>
          </section>

          <section className="premium-bottom-cta">
            <span className="eyebrow">GET YOUR PRODUCTS NOTICED</span>
            <h2>Ready to list?</h2>
            <p>Contact Royalty for help with packages, payment and your listing.</p>
            <div className="premium-hero-actions">
              <a className="btn btn-primary" href={whatsapp("260760930509", generalMessage)} target="_blank" rel="noopener noreferrer">WhatsApp Royalty · +260 760 930 509 ↗</a>
              <a className="premium-secondary-action" href={whatsapp("260769614559", generalMessage)} target="_blank" rel="noopener noreferrer">Alternative WhatsApp ↗</a>
              <a className="premium-secondary-action" href="mailto:samryt26@gmail.com?subject=TIZIBANE%20advertising%20enquiry">samryt26@gmail.com</a>
            </div>
            <small>Ads are paid promotions. TIZIBANE offers product visibility and contact options, but sales and enquiries aren't guaranteed.</small>
          </section>
        </div>
      </section>
    </main>
  );
}
