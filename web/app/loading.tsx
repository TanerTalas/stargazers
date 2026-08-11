/**
 * Sayfa hazırlanırken görünen ekran.
 *
 * Sayfalar artık istek anında render ediliyor (CSP nonce'u statik HTML'de
 * çalışmıyor, bkz. app/layout.tsx), yani yavaş bir bağlantıda kısa bir
 * bekleme olabiliyor. Bu olmadan ekran bomboş kalıyordu.
 *
 * Bilerek çok sade: dönen bir çark değil, yalnızca nefes alan bir nokta.
 * Sayfa hızlı gelirse göz bunu bir titreme olarak algılamıyor.
 */
export default function Loading() {
  return (
    <div className="grid min-h-screen place-items-center bg-night">
      <span
        className="h-2 w-2 rounded-full bg-accent"
        style={{
          boxShadow: '0 0 14px 3px rgba(143,180,255,.5)',
          animation: 'sg-twinkle 1.6s ease-in-out infinite',
        }}
      />
      <span className="sr-only">Loading</span>
    </div>
  );
}
