const CACHE_NAME = "vacaciones-v2"; // Cambiamos a v2 para forzar la actualización
const ARCHIVOS_LOCALES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"
];

// 1. Instalar el SW y guardar en caché SOLO los archivos locales y el jsPDF
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("📦 Guardando en caché archivos locales...");
      return cache.addAll(ARCHIVOS_LOCALES);
    })
  );
  self.skipWaiting(); // Forzar la activación del nuevo SW
});

// 2. Activar y limpiar cachés viejas
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => {
          console.log("🗑️ Borrando caché antigua:", k);
          return caches.delete(k);
        })
      );
    })
  );
  self.clients.claim(); // Tomar el control de las páginas abiertas
});

// 3. Interceptar peticiones (Fetch)
self.addEventListener("fetch", (e) => {
  const url = e.request.url;

  // 🚨 REGLA DE ORO: Si la petición va a Firebase (u otro dominio externo que no sea jsPDF), NO la toques.
  // Firebase necesita ir directo a la red para funcionar (lectura/escritura en tiempo real).
  if (
    url.includes("firestore.googleapis.com") || 
    url.includes("firebaseio.com") || 
    url.includes("googleapis.com") && !url.includes("cdnjs")
  ) {
    // Dejamos que el navegador haga su magia (no llamamos a e.respondWith)
    return;
  }

  // Para todo lo demás (tu HTML, íconos, jsPDF), usamos la estrategia Cache First
  e.respondWith(
    caches.match(e.request).then((res) => {
      if (res) {
        // Si está en caché, devuélvelo (funciona offline)
        return res;
      }
      // Si no está en caché, búscalo en la red
      return fetch(e.request).then((networkRes) => {
        // Opcional: Guardar en caché lo que se vaya descargando nuevo (excepto Firebase)
        return networkRes;
      });
    }).catch(() => {
      // Si falla la red y no está en caché, podrías devolver un HTML de "Sin conexión"
      // return caches.match("./index.html");
    })
  );
});