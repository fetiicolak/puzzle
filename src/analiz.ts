/*
  Google Analytics 4 bağlantısı.

  Amaç dar: reklam çalışıyor mu, ziyaretçi nereden geliyor, hangi ekranda
  bırakıyor. Kullanıcıyı kişi olarak izlemek değil.

  Üç tasarım kararı, değiştirmeden önce okunması gereken gerekçeleriyle:

  1. **`VITE_GA_ID` boşsa hiçbir şey olmuyor.** Betik inmiyor, istek gitmiyor,
     `window.gtag` tanımlanmıyor. Geliştirmede ve anahtarı olmayan herkeste
     ölçüm kapalı; yerel denemeler canlı veriyi kirletmiyor.

  2. **Çerezsiz çalışıyor** (`client_storage: 'none'`). Çerez yazılmadığı için
     tarayıcıda kalıcı bir kimlik oluşmuyor; KVKK/GDPR tarafında izin
     penceresi (çerez bandı) gerektiren asıl şey bu. Bedeli: geri dönen
     ziyaretçi tanınmıyor, "kullanıcı" sayısı gerçekte olduğundan yüksek
     çıkıyor. Oturum sayısı, trafik kaynağı, cihaz ve ülke doğru kalıyor —
     reklam ölçmek için gereken bunlar. Çerezli sürüme geçmek isteyen
     `CEREZLI`yi `true` yapar, ama o zaman **çerez onay bandı eklemek
     gerekir** ve gizlilik metni de güncellenmelidir.

  3. **Betik `index.html`'e değil buraya gömülü.** HTML'e yazılsaydı anahtar
     boşken de inerdi ve koşullu yapılamazdı. Ayrıca açılış paketine hiçbir
     şey eklemiyor: `gtag.js` Google'ın sunucusundan, sayfa çizildikten sonra,
     eşzamansız iniyor.

  Service worker buna dokunmuyor: `sw.js` yalnızca kendi kaynağındaki GET
  isteklerini yakalıyor, `googletagmanager.com` el değmeden geçiyor.
*/

const OLCUM_KIMLIGI = (import.meta.env.VITE_GA_ID as string | undefined)?.trim()

/** Çerez yazılsın mı. Açılırsa gizlilik metni + onay bandı şart (yukarıya bak). */
const CEREZLI = false

type GtagArgs = [string, ...unknown[]]

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: GtagArgs) => void
  }
}

let kuruldu = false

/** Ölçüm açık mı — anahtar verilmediyse bütün modül sessizce devre dışı. */
export function analizAcikMi(): boolean {
  return Boolean(OLCUM_KIMLIGI)
}

/**
 * gtag.js'i bir kez indirir ve yapılandırır.
 * Birden çok kez çağrılabilir; ikinci çağrı hiçbir şey yapmaz.
 */
export function analizBaslat(): void {
  if (!OLCUM_KIMLIGI || kuruldu) return
  kuruldu = true

  window.dataLayer = window.dataLayer ?? []
  // gtag `arguments`ı olduğu gibi kuyruğa atmak zorunda: Google'ın betiği
  // kuyruğu bu biçimde okuyor, dizi olarak sarmalarsak olayları görmüyor.
  window.gtag = function gtag(...args: GtagArgs) {
    window.dataLayer?.push(args)
  }

  window.gtag('js', new Date())
  window.gtag('config', OLCUM_KIMLIGI, {
    // Sayfa görüntülemeyi kendimiz gönderiyoruz: tek sayfalık uygulamada
    // ekran değişimi adres değişimi değil, otomatik gönderim yalnızca
    // açılışta bir kez tetiklenirdi.
    send_page_view: false,
    ...(CEREZLI ? {} : { client_storage: 'none' }),
  })

  const betik = document.createElement('script')
  betik.async = true
  betik.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(OLCUM_KIMLIGI)}`
  document.head.appendChild(betik)
}

/**
 * Ekran değişimini bildirir. `ad` ekranın kendi adı ('home', 'game', ...).
 *
 * Adres çubuğunu kullanmıyoruz: oda kodu `#room=` parçasında duruyor ve
 * Google'a gitmemeli. Bunun yerine uydurma ama sabit bir yol gönderiliyor.
 */
export function ekranBildir(ad: string): void {
  if (!OLCUM_KIMLIGI) return
  analizBaslat()
  window.gtag?.('event', 'page_view', {
    page_title: ad,
    page_path: `/${ad}`,
    page_location: `${location.origin}/${ad}`,
  })
}

/**
 * Serbest olay. Örn. `olayBildir('puzzle_tamamlandi', { parca: 48 })`.
 * Parametrelere kişisel veri, oda kodu ya da fotoğraf adı koyma.
 */
export function olayBildir(ad: string, ozellikler?: Record<string, unknown>): void {
  if (!OLCUM_KIMLIGI) return
  analizBaslat()
  window.gtag?.('event', ad, ozellikler)
}
