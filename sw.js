// Service Worker – Công cụ tạo phiếu mẫu (*.json): cache toàn bộ file để chạy offline.
// Mỗi lần phát hành bản mới (kể cả chỉ sửa index.html), tăng số phiên bản ở CACHE
// để máy người dùng tự cập nhật và hiện thông báo.
const PREFIX = 'tao-phieu-json-';
const CACHE = PREFIX + 'v6';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './assets/icon.png',
  './assets/qr-cafe.png',
  './libs/pdf.min.js',
  './libs/pdf.worker.min.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
      .catch((err) => console.error('Tạo phiếu JSON: lỗi tải cache', err))
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // CDN dự phòng: để trình duyệt tự xử lý

  // Trang HTML: ưu tiên mạng (nhận bản mới), lỗi mạng thì dùng cache
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
        }
        return res;
      }).catch(() => caches.match('./index.html', { cacheName: CACHE }))
    );
    return;
  }

  // File tĩnh: ưu tiên cache, không có thì lấy từ mạng và lưu lại
  e.respondWith(
    caches.match(req, { cacheName: CACHE }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});

// Khôi phục file còn thiếu trong cache (ví dụ bị app khác cùng tên miền xóa)
self.addEventListener('message', (e) => {
  if (e.data !== 'ensure-cache') return;
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(ASSETS.map((u) =>
      c.match(u).then((hit) => hit || c.add(new Request(u, { cache: 'reload' }))).catch(() => {})
    )))
  );
});
