# TIZIBANE Africa 2.0 — Owner Asset-to-Section Manifest

**Source archive:** `TIZIBANE AFRICA 2.0 ASSETS.zip`  
**Archive size:** 14,579,777 bytes  
**Inventory:** 40 image files; 14,992,319 bytes uncompressed.  
**Working branch:** `rebuild/tizibane-africa-2.0`  
**Status:** All 40 originals have been inventoried and reviewed in four visual contact sheets. Topic relevance is refined below; final crop, exact placement and publication-rights approval remain gates before assets are published.

## 1. Spotlight topic mapping

Use no more than 3–4 images per topic in the animated topic carousel. The primary image is the strongest filename-to-topic match. Secondary images are candidates; select the best 2–3 after full-size review, check duplicates, and do not force every candidate into the carousel.

| Existing Spotlight topic | Primary image | Supporting candidates | Suggested motion |
|---|---|---|---|
| Music Reviews | `1. Music Reviews.jpg` | `1. Music Reviews2.jpg`; `SPOTLIGHT (2).jpg`; `Screenshot 2026-11-27 000139.jpg`; `Screenshot 2026-11-27 000210.jpg`; `Screenshot 2026-11-27 000241.jpg` | Gentle spring/pop-up |
| Sports Feed | `2. Sports Feed.jpg` | `Spots.jpg`; `Spots2.jpg`; `Spots3.jpg` | Smooth horizontal scroll |
| Chipata Activities | `3. Chipata Activities.jpg` | `chipata activities.jpg`; `chipata activities 2.jpg`; `chipata activities3.jpg`; `CHIPATA ACTIVITY.jpg`; `SPOTLIGHT2.jpg` (cultural performance; only if editorially appropriate) | Gentle spring/pop-up |
| Zambian Politics | `4. Zambian Politics.jpg` | `ZAMBIAN POLITICS.jpg`; `ZAMBIAN POLITICS2.jpg` | Smooth horizontal scroll |
| Business Hub | `5. Business.jpg` | `Business.jpg`; `Business2.jpg`; `Business3.jpg`; `ONLINE TRADING.jpg` (online retail); `trade.jpg` (clothing retail) | Gentle spring/pop-up |
| Learn Online Trading | `5. Learn Online Trading.jpg` | `ONLINE TRADING2.jpg` (financial trading screens) | Smooth horizontal scroll |

**Motion rule:** The styles above deliberately alternate across the six topics. Motion must be restrained, only one carousel should attract strong movement at a time, pause when outside the viewport, and fully respect `prefers-reduced-motion`. A static first frame remains visible if animation is disabled.

## 2. Brand and supporting artwork — not automatically carousel content

| File | Proposed role | Handling |
|---|---|---|
| `ROYALTY MUSIC COMPANY.jpg` | Royalty Music Company brand/partner artwork; potentially Music Reviews only if the visual is editorially relevant. | Keep in brand/supporting artwork until placement is confirmed. |
| `Royalty Music Hub Spotlight.png` | Spotlight/Royalty Music Hub brand artwork. | Use as a brand asset where the reference layout calls for it; not an article thumbnail by default. |
| `studio.jpg` | Royalty Studios / studio identity or supporting brand image. | Keep separate from topic story carousel pending intended placement. |

## 3. Responsive visual acceptance references — never treat as feed images

| File | Purpose |
|---|---|
| `LIGHT MODE.png` | Mobile light-mode visual acceptance reference. |
| `DARK MODE.jpg` | Mobile dark-mode visual acceptance reference. |
| `TABLET MODE.png` | Tablet layout visual acceptance reference. |
| `DESKTOP.png` | Desktop layout visual acceptance reference. |

These four references are design specifications, not user-facing content. Keep originals unchanged and compare rendered 2.0 screens against them.

## 4. Timestamped screenshots — visually classified, placement still on hold

All eight timestamped images were opened in the contact sheets. They are photographic/creative assets, not TIZIBANE UI screenshots. Their filenames do not establish the intended application placement or publication rights.

| File | Visible subject/category | Working classification | Release handling |
|---|---|---|---|
| `Screenshot 2026-11-10 155033.jpg` | Fashion/editorial portrait beside a vehicle | Personal/creator or lifestyle artwork | Hold; owner confirms intended section and rights |
| `Screenshot 2026-11-10 155300.jpg` | Fashion portrait against a red studio backdrop | Fashion/creator artwork | Hold; owner confirms intended section and rights |
| `Screenshot 2026-11-10 155451.jpg` | Studio portrait with a seated adult holding a baby | Personal/family or creator artwork | Hold; do not use as generic community imagery without explicit approval |
| `Screenshot 2026-11-10 155551.jpg` | Gaming/creator-room portrait | Creator/artist artwork | Hold; owner confirms intended section and rights |
| `Screenshot 2026-11-10 155644.jpg` | Performer holding a microphone | Music/performer candidate | Music Reviews candidate only after owner approval |
| `Screenshot 2026-11-27 000139.jpg` | Vocal performer in a recording studio | Music/performer candidate | Music Reviews candidate only after owner approval |
| `Screenshot 2026-11-27 000210.jpg` | Saxophone performer on stage | Music/performer candidate | Music Reviews candidate only after owner approval |
| `Screenshot 2026-11-27 000241.jpg` | Live band/performance scene | Music/performer candidate | Music Reviews candidate only after owner approval |

Do not infer the identity of any person from these images. Visual classification is not identity verification or publication consent. Keep all eight out of public builds until their exact placement and rights are confirmed.

## 5. Asset handling and optimisation contract

1. Preserve every original archive file unchanged; create derivatives in a separate 2.0 asset workspace.
2. Confirm publication rights/permission for every photograph, especially images containing people, before public use.
3. Inspect full-size assets for duplicates, near-duplicates, orientation, crop safety, visible text, image quality and topic relevance.
4. Keep carousel maximum at 4 images per topic. Do not upload all 40 images to production.
5. Create responsive WebP derivatives where browser support and transparency requirements allow; retain PNG where transparency is needed. Keep a JPEG fallback only where required.
6. Use responsive widths appropriate to the actual rendered card; do not upscale small originals.
7. Aim for small thumbnails (target 100–250 KB each where visual quality allows); use lazy loading and responsive `srcset`. The 2 MiB live upload limit is not a target for carousel delivery.
8. Strip unnecessary EXIF/location metadata from public derivatives. Preserve a private original archive for source-of-truth and rights records.
9. Use descriptive, stable filenames and an explicit manifest mapping each derivative to its original, topic, alt text, dimensions and file size.
10. Do not place these static topic assets in Supabase member-photo buckets unless there is a specific need. Prefer versioned static app assets/CDN delivery to avoid unnecessary database storage and bandwidth costs.
11. No original or derivative has been uploaded to production Storage or committed to the application by this mapping step.

## 6. Complete 40-file inventory

| # | Original filename | Mapping |
|---:|---|---|
| 1 | `1. Music Reviews.jpg` | Music Reviews — primary |
| 2 | `1. Music Reviews2.jpg` | Music Reviews — candidate |
| 3 | `2. Sports Feed.jpg` | Sports Feed — primary |
| 4 | `3. Chipata Activities.jpg` | Chipata Activities — primary |
| 5 | `4. Zambian Politics.jpg` | Zambian Politics — primary |
| 6 | `5. Business.jpg` | Business Hub — primary |
| 7 | `5. Learn Online Trading.jpg` | Learn Online Trading — primary |
| 8 | `Business.jpg` | Business Hub — candidate |
| 9 | `Business2.jpg` | Business Hub — candidate |
| 10 | `Business3.jpg` | Business Hub — candidate |
| 11 | `chipata activities 2.jpg` | Chipata Activities — candidate |
| 12 | `chipata activities.jpg` | Chipata Activities — candidate |
| 13 | `chipata activities3.jpg` | Chipata Activities — candidate |
| 14 | `CHIPATA ACTIVITY.jpg` | Chipata Activities — candidate |
| 15 | `DARK MODE.jpg` | Design reference — mobile dark |
| 16 | `DESKTOP.png` | Design reference — desktop |
| 17 | `LIGHT MODE.png` | Design reference — mobile light |
| 18 | `ONLINE TRADING.jpg` | Business Hub — online retail/e-commerce candidate |
| 19 | `ONLINE TRADING2.jpg` | Learn Online Trading — candidate |
| 20 | `ROYALTY MUSIC COMPANY.jpg` | Brand/supporting artwork — pending placement |
| 21 | `Royalty Music Hub Spotlight.png` | Brand artwork — Spotlight |
| 22 | `Screenshot 2026-11-10 155033.jpg` | Fashion/creator artwork — hold pending owner placement/rights approval |
| 23 | `Screenshot 2026-11-10 155300.jpg` | Fashion/creator artwork — hold pending owner placement/rights approval |
| 24 | `Screenshot 2026-11-10 155451.jpg` | Personal/family studio portrait — hold pending owner placement/rights approval |
| 25 | `Screenshot 2026-11-10 155551.jpg` | Gaming/creator portrait — hold pending owner placement/rights approval |
| 26 | `Screenshot 2026-11-10 155644.jpg` | Music performer candidate — hold pending owner placement/rights approval |
| 27 | `Screenshot 2026-11-27 000139.jpg` | Recording-studio performer candidate — hold pending owner placement/rights approval |
| 28 | `Screenshot 2026-11-27 000210.jpg` | Saxophone performer candidate — hold pending owner placement/rights approval |
| 29 | `Screenshot 2026-11-27 000241.jpg` | Live band candidate — hold pending owner placement/rights approval |
| 30 | `SPOTLIGHT (2).jpg` | Music Reviews — live duet/performance candidate |
| 31 | `SPOTLIGHT.jpg` | Spotlight/award-trophy artwork — hold for brand placement, not a music review thumbnail by default |
| 32 | `SPOTLIGHT2.jpg` | Cultural dance/performance — possible Chipata Activities candidate; owner approval required |
| 33 | `Spots.jpg` | Sports Feed — candidate |
| 34 | `Spots2.jpg` | Sports Feed — candidate |
| 35 | `Spots3.jpg` | Sports Feed — candidate |
| 36 | `studio.jpg` | Brand/supporting artwork — pending placement |
| 37 | `TABLET MODE.png` | Design reference — tablet |
| 38 | `trade.jpg` | Business Hub — clothing retail candidate |
| 39 | `ZAMBIAN POLITICS.jpg` | Zambian Politics — candidate |
| 40 | `ZAMBIAN POLITICS2.jpg` | Zambian Politics — candidate |

## 7. Remaining asset approval gates

- [x] Visual contact-sheet review of all 40 originals; final full-size crop and duplicate detection still pending.
- [ ] Confirm the rights/permission to publish photographs containing people.
- [ ] Confirm whether the Spotlight trophy artwork is intended as hub branding, and whether the cultural dance image belongs in Chipata Activities.
- [ ] Confirm intended placement for brand/supporting images and the fashion/creator photographs.
- [ ] Confirm intended use and rights for all eight visually classified timestamped creator/performer photographs.
- [ ] Select final 3–4 carousel images per topic and approve crops/alt text.
- [ ] Generate optimised derivatives and record actual dimensions/byte sizes.
- [ ] Visual test carousels in mobile/tablet/desktop and light/dark themes before release.

**Visual classification is not publication approval.** No new app code or production asset changes are authorised by this manifest.
