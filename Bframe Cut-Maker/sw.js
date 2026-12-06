// BFRAME CUT-Maker 서비스워커
// 정책:
//  - HTML/JS/매니페스트(=앱 본체)는 "네트워크 우선" → 앱을 켤 때마다 GitHub의 최신 버전을 받아온다.
//    인터넷이 없을 때만 캐시에 저장해 둔 마지막 버전으로 실행(오프라인 지원).
//  - 아이콘 등 정적 파일은 "캐시 우선"(바뀔 일이 거의 없어 빠르게 로드).
// 캐시 이름에 버전을 넣어, sw.js가 바뀌면 옛 캐시를 비우고 새로 받는다.
const CACHE = "bframe-cutmaker-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/favicon.png"
];

self.addEventListener("install", (e) => {
  // 새 서비스워커를 즉시 대기 없이 활성화
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// 네트워크 우선 대상(앱 본체): HTML / JS / 매니페스트 / 내비게이션
function isAppShell(req) {
  if (req.mode === "navigate") return true;
  const url = req.url;
  return /\.(html|js)(\?|$)/.test(url) || url.endsWith("manifest.webmanifest") || url.endsWith("/");
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;

  if (isAppShell(e.request)) {
    // 네트워크 우선: 켤 때마다 최신 받아오고, 받은 건 캐시에 저장. 오프라인이면 캐시로.
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        })
        .catch(() =>
          caches.match(e.request).then((hit) => hit || caches.match("./index.html"))
        )
    );
    return;
  }

  // 그 외(아이콘 등): 캐시 우선, 없으면 네트워크
  e.respondWith(
    caches.match(e.request).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      });
    })
  );
});
