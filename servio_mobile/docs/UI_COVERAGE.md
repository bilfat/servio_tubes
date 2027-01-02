# Cakupan UI SERVIO Mobile

**BELUM SELESAI** · Sumber awal Git `066084b`. Audit visual & render bukti Flutter V3 (`docs/ui-evidence/v3/`, 66 PNG) telah dihasilkan untuk **53/55 layar unik**, sementara `C023` dan `C055` telah dirapikan pada source code tanpa render PNG terpisah. Status keseluruhan tetap **BELUM SELESAI** karena verifikasi interaktif Chrome live terhambat timeout `chrome_devtools` MCP (`list_pages`), beberapa kegagalan uji otomatis pra-ada belum ditutup, panel/dialog (`P001–P019`, `S001–S103`) serta sebagian keadaan API nyata belum diuji satu per satu, dan belum ada uji pengguna nyata.

| ID | Peran dan cara membuka | Rute atau widget dan sumber | Kondisi | Acuan | Temuan dan perbaikan | Bukti awal dan akhir | Uji dan hasil | Status dan sisa |
|---|---|---|---|---|---|---|---|---|
| C001 | Tamu / pelanggan · `/splash` | [splash_screen](../lib/features/splash/screens/splash_screen.dart) | Tampilan utama | L01 | Brand & tagline tampil rapi | [01-splash.png](ui-evidence/v3/01-splash.png) | Render PNG lulus (0 exception); uji `splash_screen_test` gagal pada ekspektasi tagline lama | Siap diuji |
| C002 | Tamu / pelanggan · `/onboarding` | [onboarding_screen](../lib/features/onboarding/screens/onboarding_screen.dart) | Tampilan utama | L01 | Em dash dihapus dari slide; gambar precached rapi | [02-onboarding.png](ui-evidence/v3/02-onboarding.png) | Render PNG lulus; `onboarding_screen_test` punya 1 ekspektasi warna lama | Siap diuji |
| C003 | Tamu / pelanggan · `/auth/login,/login` | [login_screen](../lib/features/auth/screens/login_screen.dart) | Tampilan utama | L02 | Tombol `'Masuk tamu'` satu baris, tinggi hero disesuaikan | [03-login.png](ui-evidence/v3/03-login.png) | Render PNG lulus; live browser & validasi interaktif belum | Siap diuji |
| C004 | Tamu / pelanggan · `/auth/register,/register` | [register_customer_screen](../lib/features/auth/screens/register_customer_screen.dart) | Langkah 1 (data akun) | L03 | Kontras tombol disabled `ServioButton` diperbaiki (`colors.border` / `colors.textSecondary`) | [04-register.png](ui-evidence/v3/04-register.png) | Render PNG lulus; Langkah 2 OTP & live submit belum | Siap diuji |
| C005 | Tamu / pelanggan · `/auth/forgot-password` | [forgot_password_screen](../lib/features/auth/screens/forgot_password_screen.dart) | Tampilan utama | L03 | Layout tenang & konsisten token V3 | [05-forgot.png](ui-evidence/v3/05-forgot.png) | Render PNG lulus; live browser belum | Siap diuji |
| C006 | Tamu / pelanggan · `/auth/reset-password` | [reset_password_screen](../lib/features/auth/screens/reset_password_screen.dart) | Tampilan utama | L03 | `'akun Anda'` diganti `'akunmu'` | [05b-reset-password.png](ui-evidence/v3/05b-reset-password.png) | Render PNG lulus; live browser belum | Siap diuji |
| C007 | Tamu / pelanggan · `/,/customer` | [customer_home_tab](../lib/features/customer_home/screens/customer_home_tab.dart) | Tamu & pelanggan | L04 | Underline tabs, error state ramah (`onRetry`), nav 5 tab + AI circle solid & fade scrim | [06-home-guest.png](ui-evidence/v3/06-home-guest.png), [07-home-customer.png](ui-evidence/v3/07-home-customer.png) | Render PNG lulus; uji lama `customer_home_tab_test` masih mengharapkan layout pra-V3 | Siap diuji |
| C008 | Tamu / pelanggan · `/search` | [unified_search_screen](../lib/features/discovery/screens/unified_search_screen.dart) | Tampilan utama | L05 | Label 4 tab tanpa suffix angka (tidak terpotong), guard `errorMessage == null` | [10-search.png](ui-evidence/v3/10-search.png) | Render PNG lulus; state kosong/filter live belum | Siap diuji |
| C009 | Tamu / pelanggan · `/categories` | [categories_screen](../lib/features/discovery/screens/categories_screen.dart) | Tampilan utama | L05 | `'Analisis AI'` → `'Asisten SERVIO'`, `'Semua Domain'` → `'Semua Bidang'`, guard `errorMessage == null` | [10b-categories.png](ui-evidence/v3/10b-categories.png) | Render PNG lulus; live browser belum | Siap diuji |
| C010 | Tamu / pelanggan · `/categories/:id` | [category_detail_screen](../lib/features/discovery/screens/category_detail_screen.dart) | Tampilan utama | L05 | Guard `errorMessage == null` agar tidak looping skeleton | [10c-category-detail.png](ui-evidence/v3/10c-category-detail.png) | Render PNG lulus; live browser belum | Siap diuji |
| C011 | Tamu / pelanggan · `/services` | [services_catalog_screen](../lib/features/discovery/screens/services_catalog_screen.dart) | Daftar & error API | L06 | Kartu horizontal `ServiceListCard`, skeleton loading, error ramah tanpa `'Failed to fetch'`, guard `errorMessage == null` | [08-services-catalog.png](ui-evidence/v3/08-services-catalog.png), [39-services-error.png](ui-evidence/v3/39-services-error.png) | Render PNG & error state lulus; uji `discovery_api_service_test` pra-ada gagal pada `hasLoadedInitial` | Siap diuji |
| C012 | Tamu / pelanggan · `/services/:id` | [service_detail_screen](../lib/features/discovery/screens/service_detail_screen.dart) | Tampilan utama | L07 | Tag `'Layanan'` & counter `'1 / 1'` disembunyikan bila 1 media; ikon dropdown Phosphor `caretDown` | [11-service-detail.png](ui-evidence/v3/11-service-detail.png) | Render PNG lulus; state tamu & sheet garansi live belum | Siap diuji |
| C013 | Tamu / pelanggan · `/providers/:id` | [provider_storefront_screen](../lib/features/discovery/screens/provider_storefront_screen.dart) | Tampilan utama | L08 | `StorefrontHeroHeader` tidak lagi memaksa tema gelap di light mode | [11b-provider-storefront.png](ui-evidence/v3/11b-provider-storefront.png) | Render PNG lulus; live browser belum | Siap diuji |
| C014 | Tamu / pelanggan · `/merchants/:id` | [merchant_storefront_screen](../lib/features/discovery/screens/merchant_storefront_screen.dart) | Tampilan utama | L08 | `StorefrontHeroHeader` diselaraskan ke token terang/gelap aktif | [12b-merchant-storefront.png](ui-evidence/v3/12b-merchant-storefront.png) | Render PNG lulus; live browser belum | Siap diuji |
| C015 | Tamu / pelanggan · `/products` | [products_catalog_screen](../lib/features/discovery/screens/products_catalog_screen.dart) | Tampilan utama | L09 | Grid skeleton loading, margin `CustomerSpace`, guard `errorMessage == null`, copy error ramah | [09-products-catalog.png](ui-evidence/v3/09-products-catalog.png) | Render PNG lulus; live browser belum | Siap diuji |
| C016 | Tamu / pelanggan · `/products/:id` | [product_detail_screen](../lib/features/discovery/screens/product_detail_screen.dart) | Tampilan utama | L10 | Skeleton loading, prefix `'Foto Produk: '` dihapus di `lib/` (fixture test masih berisi teks lama) | [12-product-detail.png](ui-evidence/v3/12-product-detail.png) | Render PNG lulus; sheet varian & tamu live belum | Siap diuji |
| C017 | Pelanggan · `/favorites` | [favorites_screen](../lib/features/account/screens/favorites_screen.dart) | Tampilan utama | L12 | Glif `★` diganti `'Rating ...'` | [32e-favorites.png](ui-evidence/v3/32e-favorites.png) | Render PNG lulus; live browser belum | Siap diuji |
| C018 | Pelanggan · `/bookings/new` | [booking_wizard_screen](../lib/features/bookings/screens/booking_wizard_screen.dart) | Langkah 1 (keluhan) | L13, L14 | `'Upload Lampiran Foto / Video'` → `'Unggah Foto atau Video'` | [13-booking-wizard.png](ui-evidence/v3/13-booking-wizard.png) | Render PNG Langkah 1 lulus; Langkah 2–4 & konflik slot belum | Siap diuji |
| C019 | Tamu / pelanggan · `/cart` | [cart_screen](../lib/features/cart/screens/cart_screen.dart) | Terisi | L16 | Padding `CustomerSpace.listMargin` rapi | [14-cart.png](ui-evidence/v3/14-cart.png) | Render PNG lulus; kondisi kosong live belum | Siap diuji |
| C020 | Pelanggan · `/checkout/products` | [product_checkout_screen](../lib/features/checkout/screens/product_checkout_screen.dart) | Tampilan utama | L17 | Ringkasan biaya & tombol bawah rapi | [15-checkout.png](ui-evidence/v3/15-checkout.png) | Render PNG lulus; live browser belum | Siap diuji |
| C021 | Pelanggan · `/payments/:id` | [service_payment_screen](../lib/features/service_orders/screens/service_payment_screen.dart) | Lunas | L18 | Tombol disabled jelas, copy `'dari gateway'` dibersihkan | [18b-service-payment.png](ui-evidence/v3/18b-service-payment.png) | Render PNG lulus; kondisi belum bayar/gagal/berhasil live belum | Siap diuji |
| C022 | Pelanggan · `/payments/products/:id` | [product_payment_screen](../lib/features/checkout/screens/product_payment_screen.dart) | Menunggu bayar QRIS | L18 | Countdown & instruksi QR jelas, copy `'dari gateway'` dibersihkan | [15b-product-payment.png](ui-evidence/v3/15b-product-payment.png) | Render PNG lulus; 1 warning pra-ada `_switchChannel` | Siap diuji |
| C023 | Pelanggan · `/payments/doku-return` | [_DokuWebReturnScreen](../lib/app.dart) | Tampilan utama | L18 | Dirapikan memakai `CustomerColorTokens` & `CustomerTypeTokens` | Sumber saja ([app.dart](../lib/app.dart)) | Belum ada PNG terpisah / uji browser | Terbuka |
| C024 | Tamu / pelanggan · `/orders` | [orders_hub_tab](../lib/features/service_orders/screens/orders_hub_tab.dart) | Tamu, semua, produk, gelap, 320–430dp, 200% | L19 | Akses tamu dibuka di `route_guards.dart`, `'Kembali ke Beranda'`, sheet filter status, nav 5 tab + AI circle | [16-orders-guest.png](ui-evidence/v3/16-orders-guest.png), [17-orders-all.png](ui-evidence/v3/17-orders-all.png), [33-nav-320.png](ui-evidence/v3/33-nav-320.png), [37-nav-200pct.png](ui-evidence/v3/37-nav-200pct.png), [38-orders-dark.png](ui-evidence/v3/38-orders-dark.png), [40-orders-product-tab.png](ui-evidence/v3/40-orders-product-tab.png) | Render PNG lulus; kondisi partial-failure/error live belum | Siap diuji |
| C025 | Pelanggan · `/bookings` | [bookings_list_screen](../lib/features/bookings/screens/bookings_list_screen.dart) | Tampilan utama | L19 | `showBackButton: true`, `'Teknisi Sedang OTW'` → `'Teknisi menuju lokasi'` | [18-bookings-list.png](ui-evidence/v3/18-bookings-list.png) | Render PNG lulus; live browser belum | Siap diuji |
| C026 | Pelanggan · `/orders/:id,/bookings/:id` | [service_order_detail_screen](../lib/features/service_orders/screens/service_order_detail_screen.dart) | Menuju lokasi | L20 | `'Langkah berikutnya: Teknisi'` → `'Ditangani oleh Teknisi'`, jargon `05B`/`14 Tahap`/`Ringkasan A–I` dibersihkan | [19-service-order-detail.png](ui-evidence/v3/19-service-order-detail.png) | Render PNG lulus; variasi 27 sub-status live belum | Siap diuji |
| C027 | Pelanggan · `/tracking/service/:id` | [live_service_tracking_screen](../lib/features/service_orders/screens/live_service_tracking_screen.dart) | Menuju lokasi | L20 | Label `'OTW'` diganti `'Berangkat'` / `'Teknisi menuju lokasi'` | [19b-live-tracking.png](ui-evidence/v3/19b-live-tracking.png) | Render PNG lulus (tile OSM offline di test) | Siap diuji |
| C028 | Pelanggan · `/quotations/:id` | [quotation_review_screen](../lib/features/service_orders/screens/quotation_review_screen.dart) | Menunggu persetujuan | L21 | Bug `Expanded` + `Flexible` pada baris subtotal diperbaiki agar harga rata kanan | [20-quotation-review.png](ui-evidence/v3/20-quotation-review.png) | Render PNG lulus; live aksi ditahan | Siap diuji |
| C029 | Pelanggan · `/proof/:id` | [proof_review_screen](../lib/features/service_orders/screens/proof_review_screen.dart) | Kosong (belum ada bukti) | L20 | Empty state rapi; subtitle masih menampilkan `ord-104` dari argumen route | [19c-proof-review.png](ui-evidence/v3/19c-proof-review.png) | Render PNG kosong lulus; kondisi berisi foto belum | Siap diuji |
| C030 | Pelanggan · `/completion/:id` | [service_completion_screen](../lib/features/service_orders/screens/service_completion_screen.dart) | Menunggu konfirmasi | L20 | `'Anda'`/`'auto-release'` diganti `'kamu'` / `'konfirmasi otomatis'` | [19d-service-completion.png](ui-evidence/v3/19d-service-completion.png) | Render PNG lulus; live browser belum | Siap diuji |
| C031 | Pelanggan · `/orders/products/:id` | [product_order_detail_screen](../lib/features/product_orders/screens/product_order_detail_screen.dart) | Belum bayar | L22 | `'Batalkan Checkout'` → `'Batalkan Pesanan'`, `'Batas bayar 6 jam:'` → `'Batas bayar'`, refund status dihumanisasi | [21-product-order-detail.png](ui-evidence/v3/21-product-order-detail.png) | Render PNG lulus; kondisi dikirim/diterima live belum | Siap diuji |
| C032 | Pelanggan · `/tracking/shipment/:id` | [shipment_tracking_screen](../lib/features/product_orders/screens/shipment_tracking_screen.dart) | Tidak ditemukan | L22 | `'Merchant'` diganti `'Toko'` pada section kurir | [21b-shipment-tracking.png](ui-evidence/v3/21b-shipment-tracking.png) | Render PNG not-found lulus; kondisi pengiriman aktif belum | Siap diuji |
| C033 | Pelanggan · `/warranties,/returns` | [warranties_hub_screen](../lib/features/after_sales/screens/warranties_hub_screen.dart) | Tab Garansi Produk | L24 | 4 sub-tab dipendekkan (`Aktif`, `Retur`/`Perbaikan`, `Refund`, `Riwayat`) + padding tab diperbaiki agar tidak terpotong di 390dp; `'Anda'` → `'kamu'` | [22-warranties-hub.png](ui-evidence/v3/22-warranties-hub.png) | Render PNG lulus; tab klaim/refund/riwayat live belum | Siap diuji |
| C034 | Pelanggan · `/warranties/:id` | [warranty_detail_screen](../lib/features/after_sales/screens/warranty_detail_screen.dart) | Garansi aktif | L25, L27 | Em dash & `'Anda'` pada badge/judul dibersihkan | [22b-warranty-detail.png](ui-evidence/v3/22b-warranty-detail.png) | Render PNG lulus; kondisi klaim ditolak/selesai belum | Siap diuji |
| C035 | Pelanggan · `/returns/new` | [return_eligibility_screen](../lib/features/after_sales/screens/return_eligibility_screen.dart) | Form awal | L26 | `chipTheme` biru tua & ikon dropdown Phosphor `caretDown` | [22c-return-eligibility.png](ui-evidence/v3/22c-return-eligibility.png) | Render PNG lulus; preset `item-01` hanya muncul di mode non-remote | Siap diuji |
| C036 | Pelanggan · `/returns/:id` | [return_detail_screen](../lib/features/after_sales/screens/return_detail_screen.dart) | Menunggu kirim balik | L27 | Baris internal `'ID Pesanan Asal'` dihapus, `'Inspeksi QC'` → `'pemeriksaan'`, `'Input Resi...'` → `'Masukkan resi...'` | [22d-return-detail.png](ui-evidence/v3/22d-return-detail.png) | Render PNG lulus; live browser belum | Siap diuji |
| C037 | Pelanggan · `/spay` | [spay_wallet_screen](../lib/features/spay/screens/spay_wallet_screen.dart) | Tampilan utama | L28 | Saldo duplikat dihapus, CTA putih kontras tinggi, 4 tab dipendekkan (`Refund`, `Mutasi`, `Rekening`, `Pencairan`), `'Klaim After-Sales'` → `'Klaim Garansi'` | [23-spay-wallet.png](ui-evidence/v3/23-spay-wallet.png) | Render PNG lulus; live browser belum | Siap diuji |
| C038 | Pelanggan · `/reviews` | [my_reviews_hub_screen](../lib/features/after_sales/screens/my_reviews_hub_screen.dart) | Belum dinilai | L29 | Tampilan bersih & konsisten token V3 | [24-reviews-hub.png](ui-evidence/v3/24-reviews-hub.png) | Render PNG lulus; tab sudah dinilai belum | Siap diuji |
| C039 | Pelanggan · `/reviews/:id` | [order_review_screen](../lib/features/after_sales/screens/order_review_screen.dart) | Tampilan utama | L30 | Rating bintang & tag cepat rapi | [24b-order-review.png](ui-evidence/v3/24b-order-review.png) | Render PNG lulus; live submit ditahan | Siap diuji |
| C040 | Pelanggan · `/chat` | [chat_inbox_screen](../lib/features/chat/screens/chat_inbox_screen.dart) | Tampilan utama | L31 | Label peran `'Penyedia jasa'` / `'Toko'`, badge `'Pesanan Produk'` / `'Pesanan Jasa'` (tanpa `05A`/`05B`) | [25-chat-inbox.png](ui-evidence/v3/25-chat-inbox.png) | Render PNG lulus; live browser belum | Siap diuji |
| C041 | Pelanggan · `/chat/:id` | [chat_room_screen](../lib/features/chat/screens/chat_room_screen.dart) | Percakapan aktif | L31 | Skeleton/progress pemuatan katalog di chat room | [25b-chat-room.png](ui-evidence/v3/25b-chat-room.png) | Render PNG lulus; live socket belum | Siap diuji |
| C042 | Pelanggan · `/notifications` | [customer_notifications_screen](../lib/features/notifications/screens/customer_notifications_screen.dart) | Pelanggan | L32 | Aksi `'Tandai semua dibaca'` dipindah ke ikon AppBar, guest prompt & skeleton loading | [26-notifications.png](ui-evidence/v3/26-notifications.png) | Render PNG lulus; live browser belum | Siap diuji |
| C043 | Tamu / pelanggan · `/smart-discovery` | [ai_discovery_tab](../lib/features/ai_diagnosis/screens/ai_discovery_tab.dart) | Tamu & pelanggan | L33 | Padding atas disclaimer dirapikan, label bubble `'Asisten SERVIO'` | [27-assistant-guest.png](ui-evidence/v3/27-assistant-guest.png), [28-assistant-customer.png](ui-evidence/v3/28-assistant-customer.png) | Render PNG lulus; live browser belum | Siap diuji |
| C044 | Tamu / pelanggan · `/account` | [customer_account_hub_tab](../lib/features/account/screens/customer_account_hub_tab.dart) | Tamu & pelanggan | L34 | Daftar grup menu bersih & konsisten V3 | [29-account-guest.png](ui-evidence/v3/29-account-guest.png), [30-account-customer.png](ui-evidence/v3/30-account-customer.png) | Render PNG lulus; live browser belum | Siap diuji |
| C045 | Pelanggan · `/profile` | [profile_detail_screen](../lib/features/account/screens/profile_detail_screen.dart) | Tampilan utama | L34 | `'ID Akun'` dihapus, pill `'Ubah'` duplikat dihapus, `'Lihat e-KTP'` disembunyikan bila NIK belum ada | [32b-profile.png](ui-evidence/v3/32b-profile.png) | Render PNG lulus; live browser belum | Siap diuji |
| C046 | Pelanggan · `/profile/addresses` | [address_book_screen](../lib/features/account/screens/address_book_screen.dart) | Tampilan utama | L35 | Koordinat mentah dihapus, tombol `'Jadikan Utama'` memakai outline | [32c-addresses.png](ui-evidence/v3/32c-addresses.png) | Render PNG lulus; live browser belum | Siap diuji |
| C047 | Pelanggan · `/security` | [security_screen](../lib/features/account/screens/security_screen.dart) | Tampilan utama | L36 | Skeleton loading & `friendlyError` untuk sesi gagal | [32d-security.png](ui-evidence/v3/32d-security.png) | Render PNG lulus; live browser belum | Siap diuji |
| C048 | Tamu / pelanggan · `/settings` | [customer_settings_screen](../lib/features/account/screens/customer_settings_screen.dart) | Tamu & pelanggan | L37 | Akses tamu dibuka (`route_guards.dart`), token `customer_ui`, switcher tema rapi | [31-settings-guest.png](ui-evidence/v3/31-settings-guest.png), [32-settings-customer.png](ui-evidence/v3/32-settings-customer.png) | Render PNG lulus; live browser belum | Siap diuji |
| C049 | Tamu / pelanggan · `/support` | [support_hub_screen](../lib/features/account/screens/support_hub_screen.dart) | Tampilan utama | L37 | Chip aktif biru tua (`chipTheme`) & ikon accordion Phosphor `caretDown` | [32f-support.png](ui-evidence/v3/32f-support.png) | Render PNG lulus; live browser belum | Siap diuji |
| C050 | Tamu / pelanggan · `/how-it-works` | [how_it_works_screen](../lib/features/account/screens/how_it_works_screen.dart) | Tampilan utama | L37 | Kartu bernomor bersih & bebas em dash | [34-how-it-works.png](ui-evidence/v3/34-how-it-works.png) | Render PNG lulus; live browser belum | Siap diuji |
| C051 | Tamu / pelanggan · `/faq` | [faq_screen](../lib/features/account/screens/faq_screen.dart) | Tampilan utama | L37 | Chip aktif biru tua, ikon accordion Phosphor `caretDown`, em dash dihapus di `support_faq_content.dart` | [35-faq.png](ui-evidence/v3/35-faq.png) | Render PNG lulus; live browser belum | Siap diuji |
| C052 | Tamu / pelanggan · `/contact` | [contact_us_screen](../lib/features/account/screens/contact_us_screen.dart) | Tampilan utama | L37 | Kanal bantuan jelas & bersih | [36-contact-us.png](ui-evidence/v3/36-contact-us.png) | Render PNG lulus; live browser belum | Siap diuji |
| C053 | Pelanggan · `/history` | [service_logbook_screen](../lib/features/account/screens/service_logbook_screen.dart) | Tampilan utama | L20 | Tata letak rapi; fixture test berisi em dash | [36b-service-logbook.png](ui-evidence/v3/36b-service-logbook.png) | Render PNG lulus; live browser belum | Siap diuji |
| C054 | Pelanggan · `/recommendations` | [recommendations_screen](../lib/features/account/screens/recommendations_screen.dart) | Tampilan utama | L05 | Kartu saran preventif bersih | [10d-recommendations.png](ui-evidence/v3/10d-recommendations.png) | Render PNG lulus; live browser belum | Siap diuji |
| C055 | Tamu / pelanggan · `rute-tidak-dikenal` | [_RoutePlaceholderScreen](../lib/core/router/app_router.dart) | Tampilan utama | L37 | Ikon Material diganti `PhosphorIconsRegular.compass` dalam wadah lingkaran soft sky | Sumber saja ([app_router.dart](../lib/core/router/app_router.dart)) | Belum ada PNG terpisah / uji browser | Terbuka |

## Panel, dialog dan langkah

Lokasi pembukaan berikut perlu diuji dari pemanggilnya. Beberapa pemanggil menggunakan panel yang sama.

| ID | Sumber | Pemanggil atau langkah | Status |
|---|---|---|---|
| P001 | [contact_us_screen:91](../lib/features/account/screens/contact_us_screen.dart#L91) | `onPressed: ` | Terbuka |
| P002 | [profile_detail_screen:208](../lib/features/account/screens/profile_detail_screen.dart#L208) | `showDialog<void>` | Terbuka |
| P003 | [security_screen:78](../lib/features/account/screens/security_screen.dart#L78) | `final confirmed = await showDialog<bool>` | Terbuka |
| P004 | [support_hub_screen:144](../lib/features/account/screens/support_hub_screen.dart#L144) | `onPressed: ` | Terbuka |
| P005 | [address_book_section:109](../lib/features/account/widgets/address_book_section.dart#L109) | `final confirm = await showDialog<bool>` | Terbuka |
| P006 | [edit_profile_sheet:85](../lib/features/account/widgets/edit_profile_sheet.dart#L85) | `final picked = await showDatePicker` | Terbuka |
| P007 | [warranty_decision_sheets:95](../lib/features/after_sales/widgets/warranty_decision_sheets.dart#L95) | `return showDialog<void>` | Terbuka |
| P008 | [otp_verification_step:19](../lib/features/auth/widgets/otp_verification_step.dart#L19) | `class OtpVerificationStep extends StatefulWidget {` | Terbuka |
| P009 | [wizard_step1_issue:22](../lib/features/bookings/widgets/wizard_step1_issue.dart#L22) | `class WizardStep1Issue extends StatelessWidget {` | Terbuka |
| P010 | [wizard_step2_location:20](../lib/features/bookings/widgets/wizard_step2_location.dart#L20) | `class WizardStep2Location extends StatelessWidget {` | Terbuka |
| P011 | [wizard_step3_schedule:12](../lib/features/bookings/widgets/wizard_step3_schedule.dart#L12) | `class WizardStep3Schedule extends StatelessWidget {` | Terbuka |
| P012 | [wizard_step3_schedule:284](../lib/features/bookings/widgets/wizard_step3_schedule.dart#L284) | `final picked = await showDatePicker` | Terbuka |
| P013 | [wizard_step4_summary:13](../lib/features/bookings/widgets/wizard_step4_summary.dart#L13) | `class WizardStep4Summary extends StatelessWidget {` | Terbuka |
| P014 | [chat_room_screen:399](../lib/features/chat/screens/chat_room_screen.dart#L399) | `showDialog<void>` | Terbuka |
| P015 | [chat_message_bubble:70](../lib/features/chat/widgets/chat_message_bubble.dart#L70) | `final choice = await showModalBottomSheet<String>` | Terbuka |
| P016 | [pod_gallery_card:98](../lib/features/product_orders/widgets/pod_gallery_card.dart#L98) | `return showDialog<void>` | Terbuka |
| P017 | [service_completion_screen:148](../lib/features/service_orders/screens/service_completion_screen.dart#L148) | `final issueText = await showDialog<String>` | Terbuka |
| P018 | [service_completion_screen:223](../lib/features/service_orders/screens/service_completion_screen.dart#L223) | `final confirmed = await showDialog<bool>` | Terbuka |
| P019 | [servio_bottom_sheet:25](../lib/shared/widgets/servio_bottom_sheet.dart#L25) | `return showModalBottomSheet<T>` | Terbuka |


## Panel khusus yang ditemukan dari definisi kode

Daftar ini melengkapi 19 titik pembukaan panel yang sudah dicatat. Semua item perlu dilacak ke pemanggil dan keadaan API sebelum dapat ditutup.

| ID | Panel | Sumber | Status |
|---|---|---|---|
| S001 | _openWithdrawSheet | [spay_wallet_screen:93](../lib/features/spay/screens/spay_wallet_screen.dart#L93) | Terbuka |
| S002 | AddBankAccountSheet | [add_bank_account_sheet:17](../lib/features/spay/widgets/add_bank_account_sheet.dart#L17) | Terbuka |
| S003 | RefundDetailSheet | [refund_detail_sheet:19](../lib/features/spay/widgets/refund_detail_sheet.dart#L19) | Terbuka |
| S004 | SPayMovementDetailSheet | [spay_movement_detail_sheet:254](../lib/features/spay/widgets/spay_movement_detail_sheet.dart#L254) | Terbuka |
| S005 | SPayWithdrawSheet | [spay_withdraw_sheet:25](../lib/features/spay/widgets/spay_withdraw_sheet.dart#L25) | Terbuka |
| S006 | _openRevisionSheet | [proof_review_screen:127](../lib/features/service_orders/screens/proof_review_screen.dart#L127) | Terbuka |
| S007 | _openNegotiationSheet | [quotation_review_screen:241](../lib/features/service_orders/screens/quotation_review_screen.dart#L241) | Terbuka |
| S008 | _openRejectSheet | [quotation_review_screen:288](../lib/features/service_orders/screens/quotation_review_screen.dart#L288) | Terbuka |
| S009 | _openComplaintDialog | [service_completion_screen:144](../lib/features/service_orders/screens/service_completion_screen.dart#L144) | Terbuka |
| S010 | _openDocumentsSheet | [service_order_detail_screen:357](../lib/features/service_orders/screens/service_order_detail_screen.dart#L357) | Terbuka |
| S011 | showCompleteSummarySheet | [complete_summary_sheet:15](../lib/features/service_orders/widgets/complete_summary_sheet.dart#L15) | Terbuka |
| S012 | CompleteSummarySheet | [complete_summary_sheet:28](../lib/features/service_orders/widgets/complete_summary_sheet.dart#L28) | Terbuka |
| S013 | showConfirmCompletionSheet | [confirm_completion_sheet:17](../lib/features/service_orders/widgets/confirm_completion_sheet.dart#L17) | Terbuka |
| S014 | ConfirmCompletionSheet | [confirm_completion_sheet:31](../lib/features/service_orders/widgets/confirm_completion_sheet.dart#L31) | Terbuka |
| S015 | showDiagnosisReviewSheet | [diagnosis_review_sheet:21](../lib/features/service_orders/widgets/diagnosis_review_sheet.dart#L21) | Terbuka |
| S016 | DiagnosisReviewSheet | [diagnosis_review_sheet:35](../lib/features/service_orders/widgets/diagnosis_review_sheet.dart#L35) | Terbuka |
| S017 | showFollowUpBookingSheet | [follow_up_booking_sheet:17](../lib/features/service_orders/widgets/follow_up_booking_sheet.dart#L17) | Terbuka |
| S018 | FollowUpBookingSheet | [follow_up_booking_sheet:38](../lib/features/service_orders/widgets/follow_up_booking_sheet.dart#L38) | Terbuka |
| S019 | showOrderActivityHistorySheet | [order_history_cancel_sheets:19](../lib/features/service_orders/widgets/order_history_cancel_sheets.dart#L19) | Terbuka |
| S020 | showCancelOrderSheet | [order_history_cancel_sheets:32](../lib/features/service_orders/widgets/order_history_cancel_sheets.dart#L32) | Terbuka |
| S021 | OrderActivityHistorySheet | [order_history_cancel_sheets:46](../lib/features/service_orders/widgets/order_history_cancel_sheets.dart#L46) | Terbuka |
| S022 | CancelOrderSheet | [order_history_cancel_sheets:186](../lib/features/service_orders/widgets/order_history_cancel_sheets.dart#L186) | Terbuka |
| S023 | showWarrantyClaimQuickSheet | [order_review_warranty_sheets:21](../lib/features/service_orders/widgets/order_review_warranty_sheets.dart#L21) | Terbuka |
| S024 | WarrantyClaimQuickSheet | [order_review_warranty_sheets:38](../lib/features/service_orders/widgets/order_review_warranty_sheets.dart#L38) | Terbuka |
| S025 | RevisionNotesSheet | [proof_review_sections:316](../lib/features/service_orders/widgets/proof_review_sections.dart#L316) | Terbuka |
| S026 | NegotiationNoteSheet | [quotation_review_sections:173](../lib/features/service_orders/widgets/quotation_review_sections.dart#L173) | Terbuka |
| S027 | RejectQuotationSheet | [quotation_review_sections:229](../lib/features/service_orders/widgets/quotation_review_sections.dart#L229) | Terbuka |
| S028 | showRescheduleProposalSheet | [reschedule_proposal_sheet:19](../lib/features/service_orders/widgets/reschedule_proposal_sheet.dart#L19) | Terbuka |
| S029 | RescheduleProposalSheet | [reschedule_proposal_sheet:127](../lib/features/service_orders/widgets/reschedule_proposal_sheet.dart#L127) | Terbuka |
| S030 | showLegacyPriceAdjustmentSheet | [service_legacy_sheets:52](../lib/features/service_orders/widgets/service_legacy_sheets.dart#L52) | Terbuka |
| S031 | showPartnerSparepartRecommendationSheet | [service_legacy_sheets:66](../lib/features/service_orders/widgets/service_legacy_sheets.dart#L66) | Terbuka |
| S032 | showOfficialInvoiceSheet | [service_legacy_sheets:83](../lib/features/service_orders/widgets/service_legacy_sheets.dart#L83) | Terbuka |
| S033 | showStructuredDisputeSheet | [service_legacy_sheets:100](../lib/features/service_orders/widgets/service_legacy_sheets.dart#L100) | Terbuka |
| S034 | PriceAdjustmentSheet | [service_legacy_sheets:125](../lib/features/service_orders/widgets/service_legacy_sheets.dart#L125) | Terbuka |
| S035 | PartnerSparepartRecommendationSheet | [service_legacy_sheets:285](../lib/features/service_orders/widgets/service_legacy_sheets.dart#L285) | Terbuka |
| S036 | OfficialInvoiceSheet | [service_legacy_sheets:433](../lib/features/service_orders/widgets/service_legacy_sheets.dart#L433) | Terbuka |
| S037 | StructuredDisputeSheet | [service_legacy_sheets:584](../lib/features/service_orders/widgets/service_legacy_sheets.dart#L584) | Terbuka |
| S038 | showOrderReviewSheet | [service_order_review_sheet:21](../lib/features/service_orders/widgets/service_order_review_sheet.dart#L21) | Terbuka |
| S039 | OrderReviewSheet | [service_order_review_sheet:53](../lib/features/service_orders/widgets/service_order_review_sheet.dart#L53) | Terbuka |
| S040 | showServicePaymentSheet | [service_payment_sheet:25](../lib/features/service_orders/widgets/service_payment_sheet.dart#L25) | Terbuka |
| S041 | ServicePaymentSheet | [service_payment_sheet:39](../lib/features/service_orders/widgets/service_payment_sheet.dart#L39) | Terbuka |
| S042 | showSparepartSourceSheet | [sparepart_source_sheet:20](../lib/features/service_orders/widgets/sparepart_source_sheet.dart#L20) | Terbuka |
| S043 | SparepartSourceSheet | [sparepart_source_sheet:34](../lib/features/service_orders/widgets/sparepart_source_sheet.dart#L34) | Terbuka |
| S044 | showProofPhotoPreviewSheet | [work_proof_card:186](../lib/features/service_orders/widgets/work_proof_card.dart#L186) | Terbuka |
| S045 | _PodLightboxDialog | [pod_gallery_card:320](../lib/features/product_orders/widgets/pod_gallery_card.dart#L320) | Terbuka |
| S046 | showConfirmDeliveredModal | [product_order_after_sales_sheets:25](../lib/features/product_orders/widgets/product_order_after_sales_sheets.dart#L25) | Terbuka |
| S047 | showReceiptModal | [product_order_after_sales_sheets:39](../lib/features/product_orders/widgets/product_order_after_sales_sheets.dart#L39) | Terbuka |
| S048 | showTrackingModal | [product_order_after_sales_sheets:57](../lib/features/product_orders/widgets/product_order_after_sales_sheets.dart#L57) | Terbuka |
| S049 | showWarrantyClaimModal | [product_order_after_sales_sheets:70](../lib/features/product_orders/widgets/product_order_after_sales_sheets.dart#L70) | Terbuka |
| S050 | ConfirmDeliveredModal | [product_order_after_sales_sheets:84](../lib/features/product_orders/widgets/product_order_after_sales_sheets.dart#L84) | Terbuka |
| S051 | ReceiptModal | [product_order_after_sales_sheets:160](../lib/features/product_orders/widgets/product_order_after_sales_sheets.dart#L160) | Terbuka |
| S052 | TrackingModal | [product_order_after_sales_sheets:265](../lib/features/product_orders/widgets/product_order_after_sales_sheets.dart#L265) | Terbuka |
| S053 | WarrantyClaimModal | [product_order_after_sales_sheets:297](../lib/features/product_orders/widgets/product_order_after_sales_sheets.dart#L297) | Terbuka |
| S054 | showCancelUnpaidCheckoutModal | [product_order_cancel_sheets:19](../lib/features/product_orders/widgets/product_order_cancel_sheets.dart#L19) | Terbuka |
| S055 | showCancelConfirmedModal | [product_order_cancel_sheets:33](../lib/features/product_orders/widgets/product_order_cancel_sheets.dart#L33) | Terbuka |
| S056 | showRequestCancellationModal | [product_order_cancel_sheets:47](../lib/features/product_orders/widgets/product_order_cancel_sheets.dart#L47) | Terbuka |
| S057 | CancelUnpaidCheckoutModal | [product_order_cancel_sheets:61](../lib/features/product_orders/widgets/product_order_cancel_sheets.dart#L61) | Terbuka |
| S058 | CancelConfirmedModal | [product_order_cancel_sheets:142](../lib/features/product_orders/widgets/product_order_cancel_sheets.dart#L142) | Terbuka |
| S059 | RequestCancellationModal | [product_order_cancel_sheets:224](../lib/features/product_orders/widgets/product_order_cancel_sheets.dart#L224) | Terbuka |
| S060 | showOrderReviewModal | [product_order_review_modal:22](../lib/features/product_orders/widgets/product_order_review_modal.dart#L22) | Terbuka |
| S061 | OrderReviewModal | [product_order_review_modal:36](../lib/features/product_orders/widgets/product_order_review_modal.dart#L36) | Terbuka |
| S062 | showProductReturnModal | [product_return_sheet:21](../lib/features/product_orders/widgets/product_return_sheet.dart#L21) | Terbuka |
| S063 | ProductReturnModal | [product_return_sheet:36](../lib/features/product_orders/widgets/product_return_sheet.dart#L36) | Terbuka |
| S064 | _showGoSendPreviewSheet | [shipment_courier_sections:149](../lib/features/product_orders/widgets/shipment_courier_sections.dart#L149) | Terbuka |
| S065 | _openDriverContactSheet | [shipment_courier_sections:345](../lib/features/product_orders/widgets/shipment_courier_sections.dart#L345) | Terbuka |
| S066 | OnboardingStartSheet | [onboarding_start_sheet:12](../lib/features/onboarding/widgets/onboarding_start_sheet.dart#L12) | Terbuka |
| S067 | LocationPickerSheet | [location_picker_sheet:19](../lib/features/location/widgets/location_picker_sheet.dart#L19) | Terbuka |
| S068 | _openFilterSheet | [products_catalog_screen:211](../lib/features/discovery/screens/products_catalog_screen.dart#L211) | Terbuka |
| S069 | _openFilterSheet | [services_catalog_screen:210](../lib/features/discovery/screens/services_catalog_screen.dart#L210) | Terbuka |
| S070 | _openFilterSheet | [unified_search_screen:235](../lib/features/discovery/screens/unified_search_screen.dart#L235) | Terbuka |
| S071 | _openWarrantySheet | [product_detail_sections:179](../lib/features/discovery/widgets/product_detail_sections.dart#L179) | Terbuka |
| S072 | ProductFilterSheet | [product_filter_sheet:20](../lib/features/discovery/widgets/product_filter_sheet.dart#L20) | Terbuka |
| S073 | ProductVariantPickerSheet | [product_variant_picker_sheet:29](../lib/features/discovery/widgets/product_variant_picker_sheet.dart#L29) | Terbuka |
| S074 | SearchFilterSheet | [search_filter_sheet:18](../lib/features/discovery/widgets/search_filter_sheet.dart#L18) | Terbuka |
| S075 | showGuestBookingGateSheet | [service_detail_sections:21](../lib/features/discovery/widgets/service_detail_sections.dart#L21) | Terbuka |
| S076 | _openWarrantySheet | [service_detail_sections:285](../lib/features/discovery/widgets/service_detail_sections.dart#L285) | Terbuka |
| S077 | ServiceFilterSheet | [service_filter_sheet:21](../lib/features/discovery/widgets/service_filter_sheet.dart#L21) | Terbuka |
| S078 | showStorefrontShareSheet | [storefront_sheets:16](../lib/features/discovery/widgets/storefront_sheets.dart#L16) | Terbuka |
| S079 | showStorefrontContactSheet | [storefront_sheets:64](../lib/features/discovery/widgets/storefront_sheets.dart#L64) | Terbuka |
| S080 | _openCancelSheet | [product_payment_screen:398](../lib/features/checkout/screens/product_payment_screen.dart#L398) | Terbuka |
| S081 | PaymentChannelSelectorSheet | [payment_channel_selector_sheet:13](../lib/features/checkout/widgets/payment_channel_selector_sheet.dart#L13) | Terbuka |
| S082 | PaymentReceiptSheet | [payment_receipt_sheet:14](../lib/features/checkout/widgets/payment_receipt_sheet.dart#L14) | Terbuka |
| S083 | CancelUnpaidCheckoutSheet | [payment_terminal_and_cancel_views:188](../lib/features/checkout/widgets/payment_terminal_and_cancel_views.dart#L188) | Terbuka |
| S084 | CameraCaptureSheet | [camera_capture_sheet:17](../lib/features/chat/widgets/camera_capture_sheet.dart#L17) | Terbuka |
| S085 | ChatGalleryPickerSheet | [camera_capture_sheet:253](../lib/features/chat/widgets/camera_capture_sheet.dart#L253) | Terbuka |
| S086 | _openAddressBookSheet | [wizard_step2_location:207](../lib/features/bookings/widgets/wizard_step2_location.dart#L207) | Terbuka |
| S087 | _openLocationPickerSheet | [wizard_step2_location:254](../lib/features/bookings/widgets/wizard_step2_location.dart#L254) | Terbuka |
| S088 | _openInlineForgotPasswordSheet | [login_screen:99](../lib/features/auth/screens/login_screen.dart#L99) | Terbuka |
| S089 | TermsPrivacySheet | [terms_privacy_sheet:11](../lib/features/auth/widgets/terms_privacy_sheet.dart#L11) | Terbuka |
| S090 | _openStepSheet | [claim_progress_timeline:98](../lib/features/after_sales/widgets/claim_progress_timeline.dart#L98) | Terbuka |
| S091 | ReturnShippingFormSheet | [return_shipping_form_sheet:16](../lib/features/after_sales/widgets/return_shipping_form_sheet.dart#L16) | Terbuka |
| S092 | WarrantyCertificateSheet | [warranty_certificate_sheet:16](../lib/features/after_sales/widgets/warranty_certificate_sheet.dart#L16) | Terbuka |
| S093 | WarrantyClaimSheet | [warranty_claim_sheet:22](../lib/features/after_sales/widgets/warranty_claim_sheet.dart#L22) | Terbuka |
| S094 | _EvidenceLightboxDialog | [warranty_decision_sheets:475](../lib/features/after_sales/widgets/warranty_decision_sheets.dart#L475) | Terbuka |
| S095 | _openCompleteNikSheet | [profile_detail_screen:68](../lib/features/account/screens/profile_detail_screen.dart#L68) | Terbuka |
| S096 | _openEditProfileSheet | [profile_detail_screen:77](../lib/features/account/screens/profile_detail_screen.dart#L77) | Terbuka |
| S097 | _openAvatarPickerSheet | [profile_detail_screen:81](../lib/features/account/screens/profile_detail_screen.dart#L81) | Terbuka |
| S098 | _openKtpPreviewDialog | [profile_detail_screen:206](../lib/features/account/screens/profile_detail_screen.dart#L206) | Terbuka |
| S099 | _confirmRevokeDialog | [security_screen:74](../lib/features/account/screens/security_screen.dart#L74) | Terbuka |
| S100 | _openAddEditSheet | [address_book_section:36](../lib/features/account/widgets/address_book_section.dart#L36) | Terbuka |
| S101 | CompleteNikSheet | [complete_nik_sheet:12](../lib/features/account/widgets/complete_nik_sheet.dart#L12) | Terbuka |
| S102 | _openPolicySheet | [customer_footer_trust_card:32](../lib/features/account/widgets/customer_footer_trust_card.dart#L32) | Terbuka |
| S103 | EditProfileSheet | [edit_profile_sheet:15](../lib/features/account/widgets/edit_profile_sheet.dart#L15) | Terbuka |

## Keadaan acuan yang harus dicocokkan

Setiap PNG dipetakan ke keadaan pemeriksaan. Kode ini tetap terbuka sampai keadaan aktual didukung, diperbaiki, dan memiliki bukti render serta uji interaksi. Variasi ilustrasi yang belum didukung API akan dicatat setelah kontraknya diperiksa.

| ID keadaan | Layar | Kondisi acuan | PNG | Bukti akhir dan pengujian | Status |
|---|---|---|---|---|---|
| C001-01 | C001 | Splash | [01](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/01-L01-splash.png) | Belum diuji | Terbuka |
| C001-02 | C001 | Kenalan 1 | [02](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/02-L01-kenalan-1.png) | Belum diuji | Terbuka |
| C001-03 | C001 | Kenalan 2 | [03](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/03-L01-kenalan-2.png) | Belum diuji | Terbuka |
| C001-04 | C001 | Kenalan 3 | [04](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/04-L01-kenalan-3.png) | Belum diuji | Terbuka |
| C003-01 | C003 | Masuk | [05](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/05-L02-masuk.png) | Belum diuji | Terbuka |
| C004-01 | C004 | Daftar | [06](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/06-L03-daftar.png) | Belum diuji | Terbuka |
| C004-02 | C004 | Verifikasi email | [07](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/07-L03-verifikasi-email.png) | Belum diuji | Terbuka |
| C004-03 | C004 | Lupa kata sandi | [08](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/08-L03-lupa-kata-sandi.png) | Belum diuji | Terbuka |
| C007-01 | C007 | Beranda tamu | [09](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/09-L04-beranda-tamu.png) | Belum diuji | Terbuka |
| C011-01 | C011 | Jasa tamu | [10](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/10-L06-jasa-tamu.png) | Belum diuji | Terbuka |
| C015-01 | C015 | Produk tamu | [11](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/11-L09-produk-tamu.png) | Belum diuji | Terbuka |
| C024-01 | C024 | Pesanan tamu | [12](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/12-L19-pesanan-tamu.png) | Belum diuji | Terbuka |
| C044-01 | C044 | Akun tamu | [13](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/13-L34-akun-tamu.png) | Belum diuji | Terbuka |
| C003-02 | C003 | Tamu ingin memesan | [14](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/14-L02-tamu-ingin-memesan.png) | Belum diuji | Terbuka |
| C007-02 | C007 | Beranda | [15](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/15-L04-beranda.png) | Belum diuji | Terbuka |
| C007-03 | C007 | Beranda perlu tindakan | [16](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/16-L04-beranda-perlu-tindakan.png) | Belum diuji | Terbuka |
| C008-01 | C008 | Pencarian | [17](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/17-L05-pencarian.png) | Belum diuji | Terbuka |
| C008-02 | C008 | Hasil pencarian | [18](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/18-L05-hasil-pencarian.png) | Belum diuji | Terbuka |
| C008-03 | C008 | Semua kategori | [19](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/19-L05-semua-kategori.png) | Belum diuji | Terbuka |
| C011-02 | C011 | Katalog jasa | [20](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/20-L06-katalog-jasa.png) | Belum diuji | Terbuka |
| C015-02 | C015 | Katalog produk | [21](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/21-L09-katalog-produk.png) | Belum diuji | Terbuka |
| C011-03 | C011 | Filter jasa | [22](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/22-L11-filter-jasa.png) | Belum diuji | Terbuka |
| C011-04 | C011 | Filter produk | [23](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/23-L11-filter-produk.png) | Belum diuji | Terbuka |
| C012-01 | C012 | Detail jasa | [24](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/24-L07-detail-jasa.png) | Belum diuji | Terbuka |
| C016-01 | C016 | Detail produk | [25](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/25-L10-detail-produk.png) | Belum diuji | Terbuka |
| C012-02 | C012 | Jasa isi lanjutan | [26](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/26-L07-jasa-isi-lanjutan.png) | Belum diuji | Terbuka |
| C016-02 | C016 | Produk isi lanjutan | [27](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/27-L10-produk-isi-lanjutan.png) | Belum diuji | Terbuka |
| C013-01 | C013 | Profil penyedia jasa | [28](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/28-L08-profil-penyedia-jasa.png) | Belum diuji | Terbuka |
| C013-02 | C013 | Profil toko | [29](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/29-L08-profil-toko.png) | Belum diuji | Terbuka |
| C017-01 | C017 | Favorit | [30](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/30-L12-favorit.png) | Belum diuji | Terbuka |
| C018-01 | C018 | Apa keluhannya? | [31](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/31-L13-apa-keluhannya-.png) | Belum diuji | Terbuka |
| C018-02 | C018 | Pilih metode layanan | [32](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/32-L13-pilih-metode-layanan.png) | Belum diuji | Terbuka |
| C018-03 | C018 | Pilih jadwal | [33](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/33-L13-pilih-jadwal.png) | Belum diuji | Terbuka |
| C018-04 | C018 | Tinjau pesanan | [34](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/34-L14-tinjau-pesanan.png) | Belum diuji | Terbuka |
| C016-03 | C016 | Varian produk | [35](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/35-L15-varian-produk.png) | Belum diuji | Terbuka |
| C019-01 | C019 | Keranjang | [36](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/36-L16-keranjang.png) | Belum diuji | Terbuka |
| C020-01 | C020 | Checkout produk | [37](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/37-L17-checkout-produk.png) | Belum diuji | Terbuka |
| C021-01 | C021 | Tagihan survei | [38](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/38-L18-tagihan-survei.png) | Belum diuji | Terbuka |
| C021-02 | C021 | Pesanan dibuat | [39](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/39-L18-pesanan-dibuat.png) | Belum diuji | Terbuka |
| C021-03 | C021 | Pembayaran diperiksa | [40](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/40-L18-pembayaran-diperiksa.png) | Belum diuji | Terbuka |
| C021-04 | C021 | Pembayaran berhasil | [41](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/41-L18-pembayaran-berhasil.png) | Belum diuji | Terbuka |
| C021-05 | C021 | Pembayaran gagal | [42](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/42-L18-pembayaran-gagal.png) | Belum diuji | Terbuka |
| C024-02 | C024 | Semua pesanan | [43](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/43-L19-semua-pesanan.png) | Belum diuji | Terbuka |
| C024-03 | C024 | Pesanan jasa | [44](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/44-L19-pesanan-jasa.png) | Belum diuji | Terbuka |
| C024-04 | C024 | Pesanan produk | [45](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/45-L19-pesanan-produk.png) | Belum diuji | Terbuka |
| C024-05 | C024 | Filter pesanan | [46](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/46-L19-filter-pesanan.png) | Belum diuji | Terbuka |
| C026-01 | C026 | Teknisi bekerja | [47](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/47-L20-teknisi-bekerja.png) | Belum diuji | Terbuka |
| C026-02 | C026 | Perlu keputusan | [48](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/48-L20-perlu-keputusan.png) | Belum diuji | Terbuka |
| C028-01 | C028 | Rincian pemeriksaan | [49](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/49-L21-rincian-pemeriksaan.png) | Belum diuji | Terbuka |
| C028-02 | C028 | Keputusan biaya | [50](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/50-L21-keputusan-biaya.png) | Belum diuji | Terbuka |
| C031-01 | C031 | Pengiriman | [51](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/51-L22-pengiriman.png) | Belum diuji | Terbuka |
| C031-02 | C031 | Konfirmasi diterima | [52](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/52-L22-konfirmasi-diterima.png) | Belum diuji | Terbuka |
| C026-03 | C026 | Konfirmasi pembatalan | [53](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/53-L23-konfirmasi-pembatalan.png) | Belum diuji | Terbuka |
| C026-04 | C026 | Riwayat pekerjaan | [54](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/54-L20-riwayat-pekerjaan.png) | Belum diuji | Terbuka |
| C033-01 | C033 | Garansi saya | [55](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/55-L24-garansi-saya.png) | Belum diuji | Terbuka |
| C033-02 | C033 | Klaim saya | [56](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/56-L24-klaim-saya.png) | Belum diuji | Terbuka |
| C034-01 | C034 | Garansi jasa | [57](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/57-L25-garansi-jasa.png) | Belum diuji | Terbuka |
| C034-02 | C034 | Garansi produk | [58](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/58-L25-garansi-produk.png) | Belum diuji | Terbuka |
| C035-01 | C035 | Pengajuan klaim | [59](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/59-L26-pengajuan-klaim.png) | Belum diuji | Terbuka |
| C035-02 | C035 | Retur produk | [60](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/60-L26-retur-produk.png) | Belum diuji | Terbuka |
| C034-03 | C034 | Klaim sedang ditangani | [61](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/61-L27-klaim-sedang-ditangani.png) | Belum diuji | Terbuka |
| C034-04 | C034 | Bukti tambahan | [62](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/62-L27-bukti-tambahan.png) | Belum diuji | Terbuka |
| C034-05 | C034 | Klaim selesai dana diproses | [63](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/63-L27-klaim-selesai-dana-diproses.png) | Belum diuji | Terbuka |
| C037-01 | C037 | Saldo S-Pay | [64](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/64-L28-saldo-s-pay.png) | Belum diuji | Terbuka |
| C037-02 | C037 | Dana masuk | [65](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/65-L28-dana-masuk.png) | Belum diuji | Terbuka |
| C038-01 | C038 | Belum dinilai | [66](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/66-L29-belum-dinilai.png) | Belum diuji | Terbuka |
| C038-02 | C038 | Sudah dinilai | [67](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/67-L29-sudah-dinilai.png) | Belum diuji | Terbuka |
| C039-01 | C039 | Beri penilaian | [68](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/68-L30-beri-penilaian.png) | Belum diuji | Terbuka |
| C040-01 | C040 | Kotak masuk | [69](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/69-L31-kotak-masuk.png) | Belum diuji | Terbuka |
| C040-02 | C040 | Chat toko | [70](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/70-L31-chat-toko.png) | Belum diuji | Terbuka |
| C042-01 | C042 | Notifikasi | [71](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/71-L32-notifikasi.png) | Belum diuji | Terbuka |
| C043-01 | C043 | Asisten awal | [72](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/72-L33-asisten-awal.png) | Belum diuji | Terbuka |
| C043-02 | C043 | Asisten percakapan | [73](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/73-L33-asisten-percakapan.png) | Belum diuji | Terbuka |
| C044-02 | C044 | Akun | [74](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/74-L34-akun.png) | Belum diuji | Terbuka |
| C044-03 | C044 | Ubah profil | [75](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/75-L34-ubah-profil.png) | Belum diuji | Terbuka |
| C046-01 | C046 | Daftar alamat | [76](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/76-L35-daftar-alamat.png) | Belum diuji | Terbuka |
| C046-02 | C046 | Alamat baru | [77](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/77-L35-alamat-baru.png) | Belum diuji | Terbuka |
| C047-01 | C047 | Identitas | [78](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/78-L36-identitas.png) | Belum diuji | Terbuka |
| C047-02 | C047 | Keamanan | [79](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/79-L36-keamanan.png) | Belum diuji | Terbuka |
| C048-01 | C048 | Pengaturan | [80](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/80-L37-pengaturan.png) | Belum diuji | Terbuka |
| C048-02 | C048 | Pusat bantuan | [81](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/81-L37-pusat-bantuan.png) | Belum diuji | Terbuka |
| C048-03 | C048 | Preferensi notifikasi | [82](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/82-L37-preferensi-notifikasi.png) | Belum diuji | Terbuka |
| C048-04 | C048 | Syarat dan kebijakan | [83](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/83-L37-syarat-dan-kebijakan.png) | Belum diuji | Terbuka |
| C019-02 | C019 | Keranjang kosong | [84](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/84-L16-keranjang-kosong.png) | Belum diuji | Terbuka |
| C024-06 | C024 | Gagal memuat pesanan | [85](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/85-L19-gagal-memuat-pesanan.png) | Belum diuji | Terbuka |
| C015-03 | C015 | Memuat katalog | [86](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/86-L09-memuat-katalog.png) | Belum diuji | Terbuka |
| C016-04 | C016 | Barang masuk keranjang | [87](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/87-L10-barang-masuk-keranjang.png) | Belum diuji | Terbuka |
| C043-03 | C043 | Asisten untuk tamu | [88](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/88-L33-asisten-untuk-tamu.png) | Belum diuji | Terbuka |
| C024-07 | C024 | Navigasi 320 dp | [89](../../SERVIO-Mobile-Referensi-v2/PNG/09-navigasi/89-L19-navigasi-320-dp.png) | Belum diuji | Terbuka |
| C024-08 | C024 | Navigasi 360 dp | [90](../../SERVIO-Mobile-Referensi-v2/PNG/09-navigasi/90-L19-navigasi-360-dp.png) | Belum diuji | Terbuka |
| C024-09 | C024 | Navigasi 390 dp | [91](../../SERVIO-Mobile-Referensi-v2/PNG/09-navigasi/91-L19-navigasi-390-dp.png) | Belum diuji | Terbuka |
| C024-10 | C024 | Navigasi 430 dp | [92](../../SERVIO-Mobile-Referensi-v2/PNG/09-navigasi/92-L19-navigasi-430-dp.png) | Belum diuji | Terbuka |
| C012-03 | C012 | Detail jasa tamu | [93](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/93-L07-detail-jasa-tamu.png) | Belum diuji | Terbuka |
| C016-05 | C016 | Detail produk tamu | [94](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/94-L10-detail-produk-tamu.png) | Belum diuji | Terbuka |
| C026-05 | C026 | Pekerjaan selesai | [95](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/95-L20-pekerjaan-selesai.png) | Belum diuji | Terbuka |
| C034-06 | C034 | Klaim ditolak | [96](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/96-L27-klaim-ditolak.png) | Belum diuji | Terbuka |
| C008-04 | C008 | Hasil kosong | [97](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/97-L05-hasil-kosong.png) | Belum diuji | Terbuka |
| C018-05 | C018 | Jadwal sudah terisi | [98](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/98-L13-jadwal-sudah-terisi.png) | Belum diuji | Terbuka |
| C003-03 | C003 | Validasi masuk | [99](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/99-L02-validasi-masuk.png) | Belum diuji | Terbuka |
| C024-11 | C024 | Daftar sebagian | [100](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/100-L19-daftar-sebagian.png) | Belum diuji | Terbuka |

## Pembanding galeri

| PNG | Keluarga | Tujuan pemeriksaan |
|---|---|---|
| [01 · Splash](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/01-L01-splash.png) | L01 | C001, C002 |
| [02 · Kenalan 1](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/02-L01-kenalan-1.png) | L01 | C001, C002 |
| [03 · Kenalan 2](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/03-L01-kenalan-2.png) | L01 | C001, C002 |
| [04 · Kenalan 3](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/04-L01-kenalan-3.png) | L01 | C001, C002 |
| [05 · Masuk](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/05-L02-masuk.png) | L02 | C003 |
| [06 · Daftar](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/06-L03-daftar.png) | L03 | C004, C005, C006 |
| [07 · Verifikasi email](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/07-L03-verifikasi-email.png) | L03 | C004, C005, C006 |
| [08 · Lupa kata sandi](../../SERVIO-Mobile-Referensi-v2/PNG/01-mulai/08-L03-lupa-kata-sandi.png) | L03 | C004, C005, C006 |
| [09 · Beranda tamu](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/09-L04-beranda-tamu.png) | L04 | C007 |
| [10 · Jasa tamu](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/10-L06-jasa-tamu.png) | L06 | C011 |
| [11 · Produk tamu](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/11-L09-produk-tamu.png) | L09 | C015 |
| [12 · Pesanan tamu](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/12-L19-pesanan-tamu.png) | L19 | C024, C025 |
| [13 · Akun tamu](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/13-L34-akun-tamu.png) | L34 | C044, C045 |
| [14 · Tamu ingin memesan](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/14-L02-tamu-ingin-memesan.png) | L02 | C003 |
| [15 · Beranda](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/15-L04-beranda.png) | L04 | C007 |
| [16 · Beranda perlu tindakan](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/16-L04-beranda-perlu-tindakan.png) | L04 | C007 |
| [17 · Pencarian](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/17-L05-pencarian.png) | L05 | C008, C009, C010, C054 |
| [18 · Hasil pencarian](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/18-L05-hasil-pencarian.png) | L05 | C008, C009, C010, C054 |
| [19 · Semua kategori](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/19-L05-semua-kategori.png) | L05 | C008, C009, C010, C054 |
| [20 · Katalog jasa](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/20-L06-katalog-jasa.png) | L06 | C011 |
| [21 · Katalog produk](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/21-L09-katalog-produk.png) | L09 | C015 |
| [22 · Filter jasa](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/22-L11-filter-jasa.png) | L11 | C008, C011, C015 |
| [23 · Filter produk](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/23-L11-filter-produk.png) | L11 | C008, C011, C015 |
| [24 · Detail jasa](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/24-L07-detail-jasa.png) | L07 | C012 |
| [25 · Detail produk](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/25-L10-detail-produk.png) | L10 | C016 |
| [26 · Jasa isi lanjutan](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/26-L07-jasa-isi-lanjutan.png) | L07 | C012 |
| [27 · Produk isi lanjutan](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/27-L10-produk-isi-lanjutan.png) | L10 | C016 |
| [28 · Profil penyedia jasa](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/28-L08-profil-penyedia-jasa.png) | L08 | C013, C014 |
| [29 · Profil toko](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/29-L08-profil-toko.png) | L08 | C013, C014 |
| [30 · Favorit](../../SERVIO-Mobile-Referensi-v2/PNG/03-jelajah/30-L12-favorit.png) | L12 | C017 |
| [31 · Apa keluhannya?](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/31-L13-apa-keluhannya-.png) | L13 | C018 |
| [32 · Pilih metode layanan](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/32-L13-pilih-metode-layanan.png) | L13 | C018 |
| [33 · Pilih jadwal](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/33-L13-pilih-jadwal.png) | L13 | C018 |
| [34 · Tinjau pesanan](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/34-L14-tinjau-pesanan.png) | L14 | C018 |
| [35 · Varian produk](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/35-L15-varian-produk.png) | L15 | C016 |
| [36 · Keranjang](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/36-L16-keranjang.png) | L16 | C019 |
| [37 · Checkout produk](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/37-L17-checkout-produk.png) | L17 | C020 |
| [38 · Tagihan survei](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/38-L18-tagihan-survei.png) | L18 | C021, C022, C023 |
| [39 · Pesanan dibuat](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/39-L18-pesanan-dibuat.png) | L18 | C021, C022, C023 |
| [40 · Pembayaran diperiksa](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/40-L18-pembayaran-diperiksa.png) | L18 | C021, C022, C023 |
| [41 · Pembayaran berhasil](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/41-L18-pembayaran-berhasil.png) | L18 | C021, C022, C023 |
| [42 · Pembayaran gagal](../../SERVIO-Mobile-Referensi-v2/PNG/04-pemesanan/42-L18-pembayaran-gagal.png) | L18 | C021, C022, C023 |
| [43 · Semua pesanan](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/43-L19-semua-pesanan.png) | L19 | C024, C025 |
| [44 · Pesanan jasa](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/44-L19-pesanan-jasa.png) | L19 | C024, C025 |
| [45 · Pesanan produk](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/45-L19-pesanan-produk.png) | L19 | C024, C025 |
| [46 · Filter pesanan](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/46-L19-filter-pesanan.png) | L19 | C024, C025 |
| [47 · Teknisi bekerja](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/47-L20-teknisi-bekerja.png) | L20 | C026, C027, C029, C030, C053 |
| [48 · Perlu keputusan](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/48-L20-perlu-keputusan.png) | L20 | C026, C027, C029, C030, C053 |
| [49 · Rincian pemeriksaan](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/49-L21-rincian-pemeriksaan.png) | L21 | C028 |
| [50 · Keputusan biaya](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/50-L21-keputusan-biaya.png) | L21 | C028 |
| [51 · Pengiriman](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/51-L22-pengiriman.png) | L22 | C031, C032 |
| [52 · Konfirmasi diterima](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/52-L22-konfirmasi-diterima.png) | L22 | C031, C032 |
| [53 · Konfirmasi pembatalan](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/53-L23-konfirmasi-pembatalan.png) | L23 | C026, C031 |
| [54 · Riwayat pekerjaan](../../SERVIO-Mobile-Referensi-v2/PNG/05-pesanan/54-L20-riwayat-pekerjaan.png) | L20 | C026, C027, C029, C030, C053 |
| [55 · Garansi saya](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/55-L24-garansi-saya.png) | L24 | C033 |
| [56 · Klaim saya](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/56-L24-klaim-saya.png) | L24 | C033 |
| [57 · Garansi jasa](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/57-L25-garansi-jasa.png) | L25 | C034 |
| [58 · Garansi produk](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/58-L25-garansi-produk.png) | L25 | C034 |
| [59 · Pengajuan klaim](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/59-L26-pengajuan-klaim.png) | L26 | C035 |
| [60 · Retur produk](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/60-L26-retur-produk.png) | L26 | C035 |
| [61 · Klaim sedang ditangani](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/61-L27-klaim-sedang-ditangani.png) | L27 | C034, C036 |
| [62 · Bukti tambahan](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/62-L27-bukti-tambahan.png) | L27 | C034, C036 |
| [63 · Klaim selesai dana diproses](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/63-L27-klaim-selesai-dana-diproses.png) | L27 | C034, C036 |
| [64 · Saldo S-Pay](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/64-L28-saldo-s-pay.png) | L28 | C037 |
| [65 · Dana masuk](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/65-L28-dana-masuk.png) | L28 | C037 |
| [66 · Belum dinilai](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/66-L29-belum-dinilai.png) | L29 | C038 |
| [67 · Sudah dinilai](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/67-L29-sudah-dinilai.png) | L29 | C038 |
| [68 · Beri penilaian](../../SERVIO-Mobile-Referensi-v2/PNG/06-purnajual/68-L30-beri-penilaian.png) | L30 | C039 |
| [69 · Kotak masuk](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/69-L31-kotak-masuk.png) | L31 | C040, C041 |
| [70 · Chat toko](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/70-L31-chat-toko.png) | L31 | C040, C041 |
| [71 · Notifikasi](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/71-L32-notifikasi.png) | L32 | C042 |
| [72 · Asisten awal](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/72-L33-asisten-awal.png) | L33 | C043 |
| [73 · Asisten percakapan](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/73-L33-asisten-percakapan.png) | L33 | C043 |
| [74 · Akun](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/74-L34-akun.png) | L34 | C044, C045 |
| [75 · Ubah profil](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/75-L34-ubah-profil.png) | L34 | C044, C045 |
| [76 · Daftar alamat](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/76-L35-daftar-alamat.png) | L35 | C046 |
| [77 · Alamat baru](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/77-L35-alamat-baru.png) | L35 | C046 |
| [78 · Identitas](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/78-L36-identitas.png) | L36 | C047 |
| [79 · Keamanan](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/79-L36-keamanan.png) | L36 | C047 |
| [80 · Pengaturan](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/80-L37-pengaturan.png) | L37 | C048, C049, C050, C051, C052, C055 |
| [81 · Pusat bantuan](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/81-L37-pusat-bantuan.png) | L37 | C048, C049, C050, C051, C052, C055 |
| [82 · Preferensi notifikasi](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/82-L37-preferensi-notifikasi.png) | L37 | C048, C049, C050, C051, C052, C055 |
| [83 · Syarat dan kebijakan](../../SERVIO-Mobile-Referensi-v2/PNG/07-akun-dan-bantuan/83-L37-syarat-dan-kebijakan.png) | L37 | C048, C049, C050, C051, C052, C055 |
| [84 · Keranjang kosong](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/84-L16-keranjang-kosong.png) | L16 | C019 |
| [85 · Gagal memuat pesanan](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/85-L19-gagal-memuat-pesanan.png) | L19 | C024, C025 |
| [86 · Memuat katalog](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/86-L09-memuat-katalog.png) | L09 | C015 |
| [87 · Barang masuk keranjang](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/87-L10-barang-masuk-keranjang.png) | L10 | C016 |
| [88 · Asisten untuk tamu](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/88-L33-asisten-untuk-tamu.png) | L33 | C043 |
| [89 · Navigasi 320 dp](../../SERVIO-Mobile-Referensi-v2/PNG/09-navigasi/89-L19-navigasi-320-dp.png) | L19 | C024, C025 |
| [90 · Navigasi 360 dp](../../SERVIO-Mobile-Referensi-v2/PNG/09-navigasi/90-L19-navigasi-360-dp.png) | L19 | C024, C025 |
| [91 · Navigasi 390 dp](../../SERVIO-Mobile-Referensi-v2/PNG/09-navigasi/91-L19-navigasi-390-dp.png) | L19 | C024, C025 |
| [92 · Navigasi 430 dp](../../SERVIO-Mobile-Referensi-v2/PNG/09-navigasi/92-L19-navigasi-430-dp.png) | L19 | C024, C025 |
| [93 · Detail jasa tamu](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/93-L07-detail-jasa-tamu.png) | L07 | C012 |
| [94 · Detail produk tamu](../../SERVIO-Mobile-Referensi-v2/PNG/02-tamu/94-L10-detail-produk-tamu.png) | L10 | C016 |
| [95 · Pekerjaan selesai](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/95-L20-pekerjaan-selesai.png) | L20 | C026, C027, C029, C030, C053 |
| [96 · Klaim ditolak](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/96-L27-klaim-ditolak.png) | L27 | C034, C036 |
| [97 · Hasil kosong](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/97-L05-hasil-kosong.png) | L05 | C008, C009, C010, C054 |
| [98 · Jadwal sudah terisi](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/98-L13-jadwal-sudah-terisi.png) | L13 | C018 |
| [99 · Validasi masuk](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/99-L02-validasi-masuk.png) | L02 | C003 |
| [100 · Daftar sebagian](../../SERVIO-Mobile-Referensi-v2/PNG/08-kondisi/100-L19-daftar-sebagian.png) | L19 | C024, C025 |

## Verifikasi

Inventaris awal mencatat 55 layar, termasuk halaman pengganti dan hasil kembali pembayaran. 100 keadaan acuan, 19 titik pembukaan dan 103 definisi panel pembukaan panel atau langkah perlu rekonsiliasi. Shell merupakan wadah lima tab. Dashboard teknisi dikecualikan berdasarkan cabang /worker.

U01–U28 dan V01–V06 masih terbuka sampai ada bukti untuk seluruh syarat tiap kasus. Belum ada uji pengguna.

## Uji penerimaan

Status awal semua kasus adalah **Belum diuji**. Bukti uji widget tidak menggantikan render visual dan penelusuran nyata.

| Kasus | Syarat | Hasil | Bukti |
|---|---|---|---|
| V01 | Navigasi dan aksesibilitas §3.1a | Belum diuji | — |
| V02 | Navigasi dan aksesibilitas §3.1a | Belum diuji | — |
| V03 | Navigasi dan aksesibilitas §3.1a | Belum diuji | — |
| V04 | Navigasi dan aksesibilitas §3.1a | Belum diuji | — |
| V05 | Navigasi dan aksesibilitas §3.1a | Belum diuji | — |
| V06 | Navigasi dan aksesibilitas §3.1a | Belum diuji | — |
| U01 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U02 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U03 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U04 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U05 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U06 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U07 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U08 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U09 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U10 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U11 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U12 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U13 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U14 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U15 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U16 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U17 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U18 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U19 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U20 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U21 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U22 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U23 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U24 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U25 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U26 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U27 | Perjalanan pelanggan §8.2 | Belum diuji | — |
| U28 | Perjalanan pelanggan §8.2 | Belum diuji | — |

## Hitungan terkini

- Layar unik **diinspeksi + punya bukti render PNG V3** (`docs/ui-evidence/v3/`, 66 PNG): **53/55** (`C023` dan `C055` dirapikan pada kode sumber, belum memiliki PNG terpisah).
- Layar unik **terverifikasi penuh** (seluruh syarat §9 termasuk browser/perangkat nyata & uji pengguna): **0/55**.
- Baris wajib pada tabel utama berstatus `Siap diuji`: **53/55** · `Terbuka`: **2/55**.
- Keadaan acuan PNG `01–100` terverifikasi penuh: **0/100** (sebagian besar keadaan utama sudah terwakili di 66 PNG `docs/ui-evidence/v3/`, sedangkan variasi transaksional/mutasi dan partial-failure belum dirender).
- Panel & definisi dialog (`P001–P019`, `S001–S103`) terverifikasi penuh: **0/122**.
- Hasil alat terbaru:
  - `flutter analyze --no-pub lib`: **0 error**, 2 warning pra-ada (`product_payment_screen.dart:231`, `service_payment_sheet.dart:537`).
  - `flutter test --no-pub --timeout 180s`: **537 lulus / 194 gagal** (mayoritas ekspektasi teks/widget pra-V3 seperti `ShopeeTopHeader`, `'Tanya AI'`, `'Teknisi Sedang OTW'`, `'DOKU Checkout Resmi'`, `'Garansi 30 Hr'`, serta 3 kegagalan logika/route pra-ada di `service_order_state_machine_test.dart:93`, `discovery_api_service_test.dart:1106`, dan `media_upload_real_picker_test.dart:215`).
  - `flutter build web --no-pub`: **Berhasil** (`build/web`, dry run wasm lulus).
  - Verifikasi browser Chrome langsung (`chrome_devtools` MCP): **Terhambat** (timeout 60s pada `list_pages`, memerlukan approval remote debugging di Chrome).
- Status keseluruhan: **BELUM SELESAI**.
