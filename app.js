/* ==========================================================================
   AHMED.MOVIQ — INTERACTIVE ENGINE, SUPABASE SYNC, AUTH, UPLOAD & MOTION
   ========================================================================== */

(function () {
  "use strict";

  var $ = function (i) { return document.getElementById(i); };
  var cur = "All", EDIT = false;
  var featuredIndex = 0;
  var stagedLink = null;

  // Initial showcase portfolio projects with real cinematic video streams and posters
  var defaultProjects = [
    [
      "Brand Launch Film",
      "A 60-second high-energy cinematic commercial crafted for a global athletic product launch.",
      "Commercial",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      "0:15",
      "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=800&q=80"
    ],
    [
      "Sara & Omar — Wedding Highlights",
      "An emotionally charged documentary-style highlight film celebrating a scenic two-day celebration.",
      "Wedding",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
      "0:15",
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80"
    ],
    [
      "Neon Nights — Music Video",
      "A visually striking performance music video filmed with anamorphic lenses and dynamic neon lighting.",
      "Music Video",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
      "1:00",
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80"
    ],
    [
      "30 Days of Reels",
      "High-retention vertical short-form campaign designed for Instagram Reels and TikTok viral growth.",
      "Social",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4",
      "0:15",
      "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80"
    ],
    [
      "Voices of the Delta",
      "A quiet, intimate short documentary exploring the vanishing craftsmanship of master boatbuilders.",
      "Documentary",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
      "12:14",
      "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=800&q=80"
    ],
    [
      "Culinary Atmosphere Teaser",
      "Mouth-watering macro food shots and sensory audio design promoting an upscale restaurant experience.",
      "Commercial",
      "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
      "0:47",
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80"
    ]
  ];

  var P = JSON.parse(JSON.stringify(defaultProjects));

  var G = [
    "#ff4d3d,#7a1f5c",
    "#e2b872,#7a3e2e",
    "#6d4aff,#0f9ea8",
    "#00b894,#1b3a8a",
    "#f2994a,#3b2a6d",
    "#e84393,#2d3436"
  ];

  function esc(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    var t = $("toast");
    $("toastMsg").textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove("show"); }, 3200);
  }

  /* ========================================================================
     SUPABASE CLOUD SYNC ENGINE
     ======================================================================== */
  var SUPABASE_URL = "https://rxxdykxajojpbwqswuir.supabase.co";
  var SUPABASE_KEY = "sb_publishable_61sahnt7-7i82ZwpYrgiqw_IdBsEhAl";
  var sbClient = null;

  try {
    if (window.supabase && window.supabase.createClient) {
      sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      console.log("✓ Supabase connected successfully");
    }
  } catch (err) {
    console.warn("Supabase init note:", err);
  }

  var cloudReady = false;      // true only after we successfully READ the cloud list
  var syncPending = false;     // true if a previous save never reached the cloud
  try { syncPending = localStorage.getItem("ahmed-sync-pending") === "1"; } catch (e) {}
  function setSyncPending(v) {
    syncPending = !!v;
    try { if (v) localStorage.setItem("ahmed-sync-pending", "1"); else localStorage.removeItem("ahmed-sync-pending"); } catch (e) {}
  }

  async function loadProjectsFromCloud() {
    if (!sbClient) return;
    try {
      var localSnap = P.slice();
      var res = await sbClient.from("projects").select("*").order("sort_order", { ascending: true });
      if (res.error) {
        console.warn("Cloud load returned:", res.error.message);
        return;
      }
      cloudReady = true;
      if (res.data && res.data.length > 0) {
        res.data = res.data.filter(function (it) { return !(it.video_url || "").startsWith("local:"); });
      }
      var localOnly = P.filter(function (p) {
        if (p[6] || !parseVideoLink(p[3])) return false;
        return !defaultProjects.some(function (d) { return d[3] === p[3]; });
      });
      if (res.data && res.data.length > 0) {
        P = res.data.map(function (item) {
          return [
            item.title,
            item.description || "",
            item.category || "Commercial",
            item.video_url,
            item.duration || "0:30",
            item.thumbnail_url || "",
            item.id
          ];
        });
        var srIdx = res.data.findIndex(function (it) { return it.is_showreel; });
        if (srIdx >= 0) featuredIndex = srIdx;
        if (localOnly.length) {
          P = localOnly.concat(P);
          if (srIdx >= 0) featuredIndex = srIdx + localOnly.length;
        }
        // Recovery: videos added on this device earlier whose cloud save failed
        if (syncPending) {
          var cloudIds = {}, cloudUrls = {};
          res.data.forEach(function (it) { cloudIds[it.id] = 1; cloudUrls[it.video_url] = 1; });
          var recovered = localSnap.filter(function (p) {
            return p[6] && !cloudIds[p[6]] && !cloudUrls[p[3]] && !!parseVideoLink(p[3]);
          });
          if (recovered.length) {
            P = recovered.concat(P);
            featuredIndex += recovered.length;
            console.log("↺ Recovered " + recovered.length + " video(s) not yet in the cloud");
          }
        }
        draw();
        updateHeroShowreel();
        console.log("✓ Loaded " + P.length + " projects from Supabase Cloud");
      } else {
        var hasCustom = P.some(function (p) {
          return !defaultProjects.some(function (d) { return d[3] === p[3]; });
        });
        if (hasCustom) setSyncPending(true);   // owner's own videos get pushed on next unlock
        else await seedCloudDefaults();
      }
      draw();
    } catch (e) {
      console.warn("Cloud load exception:", e);
    }
  }

  var cloudSyncTimer = null;
  var cloudSyncBusy = false;
  var cloudWarned = false;

  function newProjectId() {
    return "proj-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
  }

  function scheduleCloudSync() {
    if (!sbClient || !EDIT) return;
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(function () { syncProjectsToCloud(false); }, 600);
  }

  function explainCloudError(err) {
    var msg = String((err && (err.message || err.details)) || err || "unknown error");
    var code = err && err.code;
    var hint = "";
    if (code === "42P01" || /relation .*projects.* does not exist|schema cache/i.test(msg)) {
      hint = "The 'projects' table doesn't exist yet. Run supabase-setup.sql in Supabase → SQL Editor.";
    } else if (code === "42501" || /row-level security|permission denied|violates/i.test(msg)) {
      hint = "Supabase is blocking writes (row-level security). Run supabase-setup.sql in Supabase → SQL Editor.";
    } else if (/Failed to fetch|NetworkError|load failed/i.test(msg)) {
      hint = "No connection to Supabase. Check your internet and try again.";
    }
    return msg + (hint ? "\n\n" + hint : "");
  }

  // Saves the whole list to Supabase. Resolves true/false. announce=true tells the owner the result.
  async function syncProjectsToCloud(announce) {
    if (!sbClient) {
      if (announce) alert("Cloud isn't connected (Supabase didn't load). Reload the page and try again.");
      return false;
    }
    while (cloudSyncBusy) await new Promise(function (r) { setTimeout(r, 200); });
    cloudSyncBusy = true;
    try {
      P.forEach(function (p) { if (!p[6]) p[6] = newProjectId(); });
      var rows = P.map(function (p, i) {
        return {
          id: p[6],
          title: p[0],
          description: p[1],
          category: p[2],
          video_url: p[3],
          duration: p[4],
          thumbnail_url: (p[5] && p[5].indexOf("data:") !== 0) ? p[5] : "",
          is_showreel: i === featuredIndex,
          sort_order: i
        };
      });

      var up = await sbClient.from("projects").upsert(rows);
      if (up.error) throw up.error;

      // Only delete cloud rows if we have really READ the cloud list first (never wipe it by accident)
      if (cloudReady) {
        var existing = await sbClient.from("projects").select("id");
        if (existing.error) throw existing.error;
        var keep = rows.map(function (r) { return r.id; });
        var stale = (existing.data || []).map(function (r) { return r.id; }).filter(function (id) { return keep.indexOf(id) < 0; });
        if (stale.length) {
          var del = await sbClient.from("projects").delete().in("id", stale);
          if (del.error) throw del.error;
        }
      }
      setSyncPending(false);
      cloudWarned = false;
      console.log("✓ Portfolio synced to cloud");
      if (announce) showToast("✓ Published online — visible on every device");
      return true;
    } catch (err) {
      console.warn("Cloud sync failed:", err);
      setSyncPending(true);
      if (announce) {
        alert("The video was added on THIS device only — it did not reach the cloud, so other devices can't see it yet.\n\nReason: " + explainCloudError(err));
      } else if (!cloudWarned) {
        cloudWarned = true;
        showToast("⚠ Not saved to the cloud — other devices won't see changes (" + String((err && err.message) || "sync failed").slice(0, 70) + ")");
      }
      return false;
    } finally {
      cloudSyncBusy = false;
    }
  }

  async function seedCloudDefaults() {
    if (!sbClient) return;
    try {
      var rows = defaultProjects.map(function (p, i) {
        return {
          id: "proj-" + (i + 1),
          title: p[0],
          description: p[1],
          category: p[2],
          video_url: p[3],
          duration: p[4],
          thumbnail_url: p[5],
          is_showreel: i === 0,
          sort_order: i
        };
      });
      var res = await sbClient.from("projects").insert(rows);
      if (!res.error) console.log("✓ Seeded default portfolio projects to Supabase Cloud");
    } catch (e) {}
  }

  /* ========================================================================
     VIDEO LINKS (YOUTUBE + GOOGLE DRIVE ONLY)
     ======================================================================== */
  function parseVideoLink(url) {
    url = (url || "").trim();
    if (!url) return null;
    var yt = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?(?:.*&)?v=))([\w-]{11})/);
    if (yt) {
      return {
        type: "youtube", id: yt[1],
        url: "https://www.youtube.com/watch?v=" + yt[1],
        embed: "https://www.youtube-nocookie.com/embed/" + yt[1] + "?autoplay=1&rel=0",
        thumb: "https://img.youtube.com/vi/" + yt[1] + "/hqdefault.jpg"
      };
    }
    var ig = url.match(/instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]+)/);
    if (ig) {
      var kind = ig[1] === "reels" ? "reel" : ig[1];
      var base = "https://www.instagram.com/" + kind + "/" + ig[2] + "/";
      return { type: "instagram", id: ig[2], url: base, embed: base + "embed", thumb: "" };
    }
    var dr = url.match(/drive\.google\.com\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/) ||
             url.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([\w-]{10,})/);
    if (dr) {
      return {
        type: "drive", id: dr[1],
        url: "https://drive.google.com/file/d/" + dr[1] + "/view",
        embed: "https://drive.google.com/file/d/" + dr[1] + "/preview",
        thumb: "https://drive.google.com/thumbnail?id=" + dr[1] + "&sz=w800"
      };
    }
    var vm = url.match(/vimeo\.com\/(?:[\w\/]*\/)?(\d{6,})(?:\/([a-f0-9]{8,}))?/);
    if (vm) {
      return {
        type: "vimeo", id: vm[1],
        url: "https://vimeo.com/" + vm[1] + (vm[2] ? "/" + vm[2] : ""),
        embed: "https://player.vimeo.com/video/" + vm[1] + "?" + (vm[2] ? "h=" + vm[2] + "&" : "") + "autoplay=1",
        thumb: "https://vumbnail.com/" + vm[1] + ".jpg"
      };
    }
    var dm = url.match(/(?:dailymotion\.com\/(?:embed\/)?video\/|dai\.ly\/)([a-z0-9]+)/i);
    if (dm) {
      return {
        type: "dailymotion", id: dm[1], url: "https://www.dailymotion.com/video/" + dm[1],
        embed: "https://www.dailymotion.com/embed/video/" + dm[1] + "?autoplay=1",
        thumb: "https://www.dailymotion.com/thumbnail/video/" + dm[1]
      };
    }
    var tk = url.match(/tiktok\.com\/(?:@[\w.-]+\/video|embed\/v2|v)\/(\d{8,})/);
    if (tk) {
      return { type: "tiktok", id: tk[1], url: url.split("?")[0], embed: "https://www.tiktok.com/embed/v2/" + tk[1], thumb: "" };
    }
    var lm = url.match(/loom\.com\/(?:share|embed)\/([a-f0-9]{20,})/i);
    if (lm) {
      return { type: "loom", id: lm[1], url: "https://www.loom.com/share/" + lm[1], embed: "https://www.loom.com/embed/" + lm[1] + "?autoplay=1", thumb: "" };
    }
    if (/facebook\.com\/(?:.+\/)?(?:videos|reel|watch)|fb\.watch\//i.test(url)) {
      return {
        type: "facebook", id: "", url: url,
        embed: "https://www.facebook.com/plugins/video.php?show_text=false&autoplay=true&href=" + encodeURIComponent(url),
        thumb: ""
      };
    }
    if (/^https?:\/\/[^\s]+\.[^\s]+$/i.test(url)) {
      var isFile = /\.(mp4|webm|mov|m4v|ogv|ogg|mkv)(?:[?#]|$)/i.test(url);
      return { type: isFile ? "direct" : "web", id: "", url: url, embed: null, thumb: "" };
    }
    return null;
  }

  function arOf(url) {
    var m = /#ar=(\d{2,5})x(\d{2,5})/.exec(url || "");
    return m ? [+m[1], +m[2]] : null;
  }
  function withAr(url, ar) {
    url = String(url || "").replace(/#ar=\d+x\d+/, "");
    return (ar && ar[0] > 0 && ar[1] > 0) ? url + "#ar=" + Math.round(ar[0]) + "x" + Math.round(ar[1]) : url;
  }
  function stripFrag(url) { return String(url || "").split("#")[0]; }
  function guessAr(l, raw) {
    if (!l) return null;
    raw = raw || "";
    if (l.type === "instagram") return /\/p\//.test(l.url) ? [4, 5] : [9, 16];
    if (l.type === "tiktok") return [9, 16];
    if (l.type === "youtube") return /\/shorts\//.test(raw) ? [9, 16] : [16, 9];
    if (l.type === "dailymotion") return [16, 9];
    if (l.type === "facebook") return /\/reel/.test(raw) ? [9, 16] : [16, 9];
    return null;
  }
  function arLabel(ar) {
    var r = ar[0] / ar[1], std = [[9, 16], [4, 5], [1, 1], [3, 4], [4, 3], [16, 9]];
    for (var i = 0; i < std.length; i++) {
      if (Math.abs(r - std[i][0] / std[i][1]) / (std[i][0] / std[i][1]) < 0.05) return std[i][0] + ":" + std[i][1];
    }
    return r < 1 ? "Portrait" : "Landscape";
  }
  function setCardAr(th, ar) {
    th.dataset.arKnown = "1";
    var fit = th.querySelector(".th-fit");
    if (fit) fit.style.setProperty("--ar", (ar[0] / ar[1]).toFixed(4));
    var chip = th.querySelector(".th-ar");
    if (!chip) { chip = document.createElement("span"); chip.className = "th-ar"; th.appendChild(chip); }
    chip.textContent = arLabel(ar);
  }
  // cover/video told us its real size (used when a record has no saved ratio yet)
  window.fitCard = function (el) {
    var th = el.closest && el.closest(".th");
    var w = el.naturalWidth || el.videoWidth, h = el.naturalHeight || el.videoHeight;
    if (th && !th.dataset.arKnown && w && h) setCardAr(th, [w, h]);
  };
  function imgSize(url) {
    return new Promise(function (resolve) {
      var im = new Image();
      var t = setTimeout(function () { resolve(null); }, 6000);
      im.onload = function () { clearTimeout(t); resolve(im.naturalWidth ? [im.naturalWidth, im.naturalHeight] : null); };
      im.onerror = function () { clearTimeout(t); resolve(null); };
      im.src = url;
    });
  }

  // Google Drive gives no video size, but its thumbnail keeps the video's real shape.
  // Retries because Drive can take a few seconds to build the thumbnail of a new upload.
  async function measureDriveAr(l, knownThumb) {
    var urls = [knownThumb, "https://drive.google.com/thumbnail?id=" + l.id + "&sz=w1000",
                "https://lh3.googleusercontent.com/d/" + l.id + "=w1000"];
    var seen = {};
    urls = urls.filter(function (u) { if (!u || seen[u] || u.indexOf("data:") === 0) return false; seen[u] = 1; return true; });
    for (var round = 0; round < 3; round++) {
      for (var i = 0; i < urls.length; i++) {
        var sz = await imgSize(urls[i]);
        if (sz && sz[0] >= 200 && sz[1] >= 100) return sz;    // ignore tiny placeholder icons
      }
      if (round < 2) await new Promise(function (r) { setTimeout(r, 1500); });
    }
    return null;
  }

  var AR_CHOICES = { "16:9": [16, 9], "9:16": [9, 16], "1:1": [1, 1], "4:5": [4, 5], "4:3": [4, 3], "21:9": [21, 9] };

  var LINK_LABELS = {
    youtube: "YouTube", instagram: "Instagram", drive: "Google Drive", vimeo: "Vimeo", dailymotion: "Dailymotion",
    tiktok: "TikTok", facebook: "Facebook", loom: "Loom", direct: "Video file", web: "Web video"
  };

  /* ========================================================================
     PORTFOLIO RENDERING + 3D FILM STRIP SYNC
     ======================================================================== */
  function draw() {
    var cats = ["All"];
    P.forEach(function (p) {
      if (p[2] && cats.indexOf(p[2]) < 0) cats.push(p[2]);
    });
    if (cats.indexOf(cur) < 0) cur = "All";

    var chipsWrap = $("chips");
    chipsWrap.innerHTML = "";
    cats.forEach(function (t) {
      var count = t === "All" ? P.length : P.filter(function (x) { return x[2] === t; }).length;
      var c = document.createElement("button");
      c.className = "chip" + (t === cur ? " on" : "");
      c.textContent = t + " (" + count + ")";
      c.onclick = function () { cur = t; draw(); };
      chipsWrap.appendChild(c);
    });

    var grid = $("grid");
    grid.innerHTML = "";

    P.forEach(function (p, i) {
      if (cur !== "All" && p[2] !== cur) return;

      var link = parseVideoLink(p[3]);
      var isFeatured = (i === featuredIndex);
      var d = document.createElement("div");
      d.className = "proj" + (isFeatured ? " is-featured" : "");
      d.dataset.index = i;
      d.setAttribute("data-cursor", "WATCH");

      var ce = EDIT ? ' contenteditable="true"' : '';
      var k = ' data-i="' + i + '" data-f="';

      var fallbackGrad = "linear-gradient(135deg," + G[i % G.length] + ")";
      var thumbSrc = p[5] || (link ? link.thumb : "");

      var badgeHtml = "";
      if (isFeatured) {
        badgeHtml = '<span class="th-tag-pill" style="background:linear-gradient(135deg,#e2b872,#fff);color:#08090c;border-color:transparent">★ Showreel</span>';
      } else if (storagePathOf(p[3])) {
        badgeHtml = '<span class="th-tag-pill">Uploaded</span>';
      } else if (link) {
        badgeHtml = '<span class="th-tag-pill">' + (LINK_LABELS[link.type] || "Video") + '</span>';
      }

      var ar = arOf(p[3]) || guessAr(link, p[3]);
      var arNum = ar ? (ar[0] / ar[1]).toFixed(4) : "1.7778";
      var vidSrc = (!thumbSrc && (storagePathOf(p[3]) || (link && (link.type === "direct" || link.type === "web")))) ? stripFrag(p[3]) : "";
      var imgHtml;
      if (thumbSrc) {
        imgHtml = '<img class="th-bg" src="' + esc(thumbSrc) + '" alt="" aria-hidden="true" loading="lazy" onerror="this.remove()">' +
          '<div class="th-fit" style="--ar:' + arNum + '"><img class="th-img" id="thumb-img-' + i + '" src="' + esc(thumbSrc) + '" alt="' + esc(p[0]) + '" loading="lazy" onload="fitCard(this)" onerror="this.style.display=\'none\';this.parentElement.style.background=\'' + fallbackGrad + '\'"></div>';
      } else if (vidSrc) {
        imgHtml = '<div class="th-fit" style="--ar:' + arNum + '"><video class="th-img" id="thumb-img-' + i + '" src="' + esc(vidSrc) + '#t=0.05" muted playsinline preload="metadata" tabindex="-1" style="pointer-events:none" onloadedmetadata="fitCard(this)"></video></div>';
      } else {
        imgHtml = '<div class="th-img" id="thumb-img-' + i + '" style="background:' + fallbackGrad + '"></div>';
      }
      var chipHtml = ar ? '<span class="th-ar">' + arLabel(ar) + '</span>' : "";

      d.innerHTML =
        '<div class="th" data-play="' + i + '"' + (ar ? ' data-ar-known="1"' : '') + ' style="background:#08090d">' +
          imgHtml +
          badgeHtml +
          chipHtml +
          '<div class="th-overlay"></div>' +
          '<div class="th-play">▶</div>' +
          '<i' + k + '4"' + ce + '>' + esc(p[4] || "Video") + '</i>' +
        '</div>' +
        '<div class="pb">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<div class="cat"' + k + '2"' + ce + '>' + esc(p[2]) + '</div>' +
            (EDIT ? '<div style="display:flex;gap:6px"><button class="btn btn-sm" data-feature="' + i + '">★ Star</button><button class="btn btn-sm" data-del="' + i + '" style="color:#ff4438">✕</button></div>' : '') +
          '</div>' +
          '<h3' + k + '0"' + ce + '>' + esc(p[0]) + '</h3>' +
          '<p' + k + '1"' + ce + '>' + esc(p[1]) + '</p>' +
        '</div>';

      // Sync hover with 3D Film Strip
      d.addEventListener("mouseenter", function () {
        if (window.CinemaStage) window.CinemaStage.highlightProject(i);
        var label = $("filmStripActiveLabel");
        if (label) label.innerHTML = "3D FILM STRIP · <b>FRAME 0" + (i + 1) + " — " + esc(p[0]) + "</b>";
      });
      d.addEventListener("mouseleave", function () {
        if (window.CinemaStage) window.CinemaStage.highlightProject(-1);
        var label = $("filmStripActiveLabel");
        if (label) label.innerHTML = "3D FILM STRIP · <b>" + P.length + " PROJECTS SYNCED TO TIMELINE</b>";
      });

      grid.appendChild(d);
    });

    if (EDIT) {
      var addCard = document.createElement("div");
      addCard.className = "proj proj-add";
      addCard.innerHTML =
        '<div>' +
          '<div class="proj-add-icon">＋</div>' +
          '<b>Add Video</b>' +
          '<span>Paste a link or upload from your device</span>' +
        '</div>';
      addCard.onclick = openUploadModal;
      grid.appendChild(addCard);
    }

    var label = $("filmStripActiveLabel");
    if (label) label.innerHTML = "3D FILM STRIP · <b>" + P.length + " PROJECTS SYNCED TO TIMELINE</b>";

    updateHeroShowreel();
    if (window.CinemaStage) window.CinemaStage.updateProjects(P);
  }

  /* ========================================================================
     SHOWREEL VIEWFINDER INTEGRATION
     ======================================================================== */
  function updateHeroShowreel() {
    if (!P.length) return;
    if (featuredIndex >= P.length) featuredIndex = 0;
    var feat = P[featuredIndex] || P[0];

    $("vfTitleLabel").textContent = (feat[0] || "SHOWREEL").toUpperCase().slice(0, 28);
    if ($("showreelActiveTitle")) {
      $("showreelActiveTitle").textContent = feat[0] || "Director's Showreel";
    }

    var posterEl = $("vfPoster"), blurEl = $("vfBlur"), fitEl = $("vfFit"), pv = $("vfVideoPreview");
    var featLink = parseVideoLink(feat[3]);
    var featThumb = feat[5] || (featLink ? featLink.thumb : "");
    var fAr = arOf(feat[3]) || guessAr(featLink, feat[3]);
    fitEl.style.setProperty("--ar", fAr ? (fAr[0] / fAr[1]).toFixed(4) : "1.7778");
    var fileSrc = (!featThumb && (storagePathOf(feat[3]) || (featLink && (featLink.type === "direct" || featLink.type === "web")))) ? stripFrag(feat[3]) + "#t=0.05" : "";
    pv.pause();
    if (fileSrc) {
      pv.preload = "metadata";
      pv.onloadedmetadata = function () {
        if (!fAr && pv.videoWidth) fitEl.style.setProperty("--ar", (pv.videoWidth / pv.videoHeight).toFixed(4));
      };
      if (pv.getAttribute("src") !== fileSrc) pv.src = fileSrc;
      pv.style.display = "block";
    } else {
      pv.removeAttribute("src");
      pv.style.display = "none";
    }
    if (featThumb) {
      posterEl.onerror = function () {
        posterEl.style.display = "none";
        blurEl.style.display = "none";
        $("vfGrad").style.display = "block";
      };
      posterEl.onload = function () {
        if (!fAr && posterEl.naturalWidth) fitEl.style.setProperty("--ar", (posterEl.naturalWidth / posterEl.naturalHeight).toFixed(4));
      };
      posterEl.src = featThumb;
      blurEl.src = featThumb;
      posterEl.style.display = "block";
      blurEl.style.display = "block";
      $("vfGrad").style.display = "none";
    } else {
      posterEl.style.display = "none";
      blurEl.style.display = "none";
      $("vfGrad").style.display = fileSrc ? "none" : "block";
    }
  }

  // Running Timecode in Showreel HUD
  var tcFrame = 0;
  setInterval(function () {
    tcFrame++;
    var s = Math.floor(tcFrame / 24);
    var pad = function (n) { return ("0" + n).slice(-2); };
    var m = Math.floor(s / 60) % 60;
    var sec = s % 60;
    var f = tcFrame % 24;
    if ($("tc")) $("tc").textContent = "00:" + pad(m) + ":" + pad(sec) + ":" + pad(f);
  }, 42);

  $("heroVf").onclick = function () { playProject(featuredIndex); };
  $("play").onclick = function (e) { e.stopPropagation(); playProject(featuredIndex); };
  $("heroPlayBtn").onclick = function () { playProject(featuredIndex); };

  /* ========================================================================
     VIDEO PLAYBACK (THEATER MODAL)
     ======================================================================== */
  var currentPlayingObjectUrl = null;
  var currentKind = "file";
  var currentRate = 1;

  var currentTheaterIdx = -1, theaterToken = 0;

  function applyProjectAr(proj, ar) {
    proj[3] = withAr(proj[3], ar);
    var ae = document.activeElement;
    if (!(ae && ae.isContentEditable)) draw();
    save();
  }

  function syncAspectSelect(ar) {
    var sel = $("tAspect");
    if (!sel) return;
    var val = "auto";
    if (ar) {
      var r = ar[0] / ar[1];
      Object.keys(AR_CHOICES).forEach(function (k) {
        var a = AR_CHOICES[k];
        if (Math.abs(r - a[0] / a[1]) / (a[0] / a[1]) < 0.02) val = k;
      });
    }
    sel.value = val;
  }

  if ($("tAspect")) $("tAspect").onchange = function () {
    var proj = P[currentTheaterIdx];
    var ar = AR_CHOICES[this.value];
    if (!proj || !ar) return;
    setTheaterAr(ar[0] / ar[1]);
    applyProjectAr(proj, ar);
    showToast("Frame set to " + this.value + " — saved");
  };

  function setTheaterAr(r) {
    r = Math.max(0.4, Math.min(2.4, r || 1.7778));
    var box = document.querySelector(".theater-box");
    box.style.setProperty("--ar", r.toFixed(4));
    box.classList.toggle("is-portrait", r < 1);
  }

  function getEmbedUrl(url) {
    var l = parseVideoLink(url);
    return l ? l.embed : null;
  }

  async function playProject(index) {
    var proj = P[index];
    if (!proj) return;

    var source = proj[3] || "";
    var modal = $("theaterModal");
    var video = $("tVideo");
    var iframe = $("tIframe");
    if (iframe) {
      iframe.src = "";
      iframe.style.display = "none";
    }
    video.style.display = "block";

    $("tCat").textContent = proj[2] || "VIDEO";
    $("tTitle").textContent = proj[0] || "Untitled";
    $("tDesc").textContent = proj[1] || "";

    if (currentPlayingObjectUrl) {
      URL.revokeObjectURL(currentPlayingObjectUrl);
      currentPlayingObjectUrl = null;
    }

    var embedUrl = getEmbedUrl(source);
    var parsedLink = parseVideoLink(source);
    var showAr = arOf(source) || guessAr(parsedLink, source);
    setTheaterAr(showAr ? showAr[0] / showAr[1] : 1.7778);
    currentTheaterIdx = index;
    syncAspectSelect(showAr);
    if (parsedLink && parsedLink.type === "drive" && !arOf(source)) {
      var tok = ++theaterToken;
      measureDriveAr(parsedLink, proj[5]).then(function (m) {
        if (!m || tok !== theaterToken || P[index] !== proj) return;
        setTheaterAr(m[0] / m[1]);
        syncAspectSelect(m);
        if (EDIT) applyProjectAr(proj, m);
      });
    }
    currentRate = 1;
    if (embedUrl) {
      currentKind = parsedLink.type;
      video.onerror = null;
      video.onloadedmetadata = null;
      video.removeAttribute("poster");
      video.pause();
      video.removeAttribute("src");
      video.style.display = "none";
      if (iframe) {
        iframe.style.display = "block";
        if (currentKind === "youtube") {
          embedUrl += "&enablejsapi=1&playsinline=1&fs=1";
        }
        iframe.src = embedUrl;
      }
    } else if (source && source !== "#") {
      currentKind = "file";
      video.onerror = function () {
        if (!video.getAttribute("src") || storagePathOf(source)) return;
        showToast("This site blocks inline playback — opening the original link");
        window.open(source, "_blank", "noopener");
      };
      video.preload = "metadata";
      video.poster = proj[5] || "";
      video.onloadedmetadata = function () {
        if (video.videoWidth && video.videoHeight) setTheaterAr(video.videoWidth / video.videoHeight);
      };
      video.src = source;
    } else {
      alert("No video source is assigned to this project yet. Click 'Add video link' to attach one!");
      return;
    }

    $("tSetShowreel").onclick = function () {
      featuredIndex = index;
      updateHeroShowreel();
      draw();
      save();
      showToast("★ Featured as Hero Showreel!");
    };

    modal.classList.add("open");
    if (window.CinemaStage) window.CinemaStage.setPaused(true);

    if (currentKind === "file") {
      video.currentTime = 0;
      video.playbackRate = 1;
      video.play().catch(function () {});
    }
    resetSpeedButtons();
  }

  function closeTheater() {
    exitFullscreenMode();
    var modal = $("theaterModal");
    var video = $("tVideo");
    var iframe = $("tIframe");
    if (iframe) {
      iframe.src = "";
      iframe.style.display = "none";
    }
    video.style.display = "block";
    video.pause();
    video.removeAttribute("src");
    video.load();
    modal.classList.remove("open");
    if (window.CinemaStage) window.CinemaStage.setPaused(false);
    if (currentPlayingObjectUrl) {
      URL.revokeObjectURL(currentPlayingObjectUrl);
      currentPlayingObjectUrl = null;
    }
  }

  $("tClose").onclick = closeTheater;
  $("theaterModal").onclick = function (e) {
    if (e.target === $("theaterModal")) closeTheater();
  };

  function resetSpeedButtons() {
    var btns = document.querySelectorAll(".speed-btns button");
    var note = $("tSpeedNote");
    var locked = (currentKind !== "file" && currentKind !== "youtube");
    btns.forEach(function (b) {
      b.classList.toggle("on", b.dataset.speed === "1");
      b.disabled = locked;
    });
    if (note) {
      note.style.display = locked ? "block" : "none";
      note.textContent = locked ? (currentKind === "drive" ? "Google Drive's player has its own speed control: click ⚙ inside the video." : "This player has its own controls; speed can't be set from here.") : "";
    }
  }

  function applyPlaybackRate(rate) {
    currentRate = rate;
    if (currentKind === "file") {
      $("tVideo").playbackRate = rate;
    } else if (currentKind === "youtube") {
      var f = $("tIframe");
      if (f && f.contentWindow) {
        try {
          f.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
          f.contentWindow.postMessage(JSON.stringify({ event: "command", func: "setPlaybackRate", args: [rate] }), "*");
        } catch (err) {}
      }
    }
  }

  $("tIframe").addEventListener("load", function () {
    if (currentKind !== "youtube") return;
    setTimeout(function () { applyPlaybackRate(currentRate); }, 600);
    setTimeout(function () { applyPlaybackRate(currentRate); }, 1800);
  });

  document.querySelectorAll(".speed-btns button").forEach(function (btn) {
    btn.onclick = function () {
      if (btn.disabled) return;
      var rate = parseFloat(btn.dataset.speed);
      applyPlaybackRate(rate);
      document.querySelectorAll(".speed-btns button").forEach(function (b) { b.classList.remove("on"); });
      btn.classList.add("on");
    };
  });

  /* FULLSCREEN */
  function isFullscreenNow() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || $("tScreen").classList.contains("pseudo-fs"));
  }

  function updateFullBtn() {
    var b = $("tFull");
    if (b) b.textContent = isFullscreenNow() ? "⛶ Exit Fullscreen" : "⛶ Fullscreen";
  }

  function exitFullscreenMode() {
    $("tScreen").classList.remove("pseudo-fs");
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
    updateFullBtn();
  }

  function toggleFullscreen() {
    var el = $("tScreen");
    if (isFullscreenNow()) {
      exitFullscreenMode();
      return;
    }
    var p = null;
    if (el.requestFullscreen) {
      p = el.requestFullscreen();
    } else if (el.webkitRequestFullscreen) {
      p = el.webkitRequestFullscreen();
    } else if (currentKind === "file" && $("tVideo").webkitEnterFullscreen) {
      $("tVideo").webkitEnterFullscreen();
      return;
    } else {
      el.classList.add("pseudo-fs");
      updateFullBtn();
      return;
    }
    if (p && p.catch) {
      p.catch(function () {
        el.classList.add("pseudo-fs");
        updateFullBtn();
      });
    }
  }

  $("tFull").onclick = toggleFullscreen;
  document.addEventListener("fullscreenchange", updateFullBtn);
  document.addEventListener("webkitfullscreenchange", updateFullBtn);
  $("tScreen").addEventListener("dblclick", function () {
    if (currentKind === "file") toggleFullscreen();
  });
  document.addEventListener("keydown", function (e) {
    if (!$("theaterModal").classList.contains("open")) return;
    var tag = (e.target && e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.key === "f" || e.key === "F") { e.preventDefault(); toggleFullscreen(); }
  });

  /* ========================================================================
     ADD VIDEO BY LINK (YOUTUBE / GOOGLE DRIVE)
     ======================================================================== */
  function updateLinkPreview() {
    var raw = $("uUrlInput").value.trim();
    var l = parseVideoLink(raw);
    stagedLink = l;
    [].forEach.call(document.querySelectorAll(".link-type-pill[data-type]"), function (el) {
      el.classList.toggle("on", !!l && l.type === el.dataset.type);
    });

    if (!raw) {
      $("uPreviewStrip").style.display = "none";
      return;
    }
    $("uPreviewStrip").style.display = "flex";
    if (l) {
      $("uPreviewName").textContent = (LINK_LABELS[l.type] || "Video") + (l.type === "direct" || l.type === "web" ? "" : " video");
      $("uPreviewMeta").textContent = {
        instagram: "Link detected · the post must be public · add a cover image below",
        facebook: "Link detected · the post must be public · add a cover image below",
        drive: "Link detected · make sure sharing is “Anyone with the link”",
        direct: "Direct video file · the cover is captured from the video itself",
        web: "Other site · we'll try to play it inline, otherwise it opens in a new tab",
        tiktok: "Link detected · the cover is fetched automatically"
      }[l.type] || "Link detected · the cover is fetched automatically";
      if (l.thumb) { $("uPreviewThumb").src = l.thumb; $("uPreviewThumb").style.display = "block"; }
      else { $("uPreviewThumb").style.display = "none"; }
    } else {
      $("uPreviewName").textContent = "Unsupported link";
      $("uPreviewMeta").textContent = "Paste a full link that starts with https://";
      $("uPreviewThumb").style.display = "none";
    }
  }

  function openUploadModal() {
    stagedLink = null;
    $("uUrlInput").value = "";
    $("uCoverInput").value = "";
    $("uTitle").value = "";
    $("uDesc").value = "";
    $("uDur").value = "";
    $("uAsShowreel").checked = false;
    if ($("uAspect")) $("uAspect").value = "auto";
    updateLinkPreview();
    resetFilePane();
    setUMode("link");
    $("uploadModal").classList.add("open");
  }

  function closeUploadModal() {
    $("uploadModal").classList.remove("open");
  }

  $("uClose").onclick = closeUploadModal;
  $("uploadModal").onclick = function (e) {
    if (e.target === $("uploadModal")) closeUploadModal();
  };

  if ($("gridUploadBtn")) $("gridUploadBtn").onclick = openUploadModal;
  $("add").onclick = function () {
    closeTheater();
    openUploadModal();
  };

  $("uUrlInput").addEventListener("input", updateLinkPreview);
  $("uUrlInput").addEventListener("paste", function () { setTimeout(updateLinkPreview, 0); });
  $("uDur").placeholder = "e.g. 1:45 (optional)";

  /* ========================================================================
     UPLOAD FROM DEVICE (Supabase Storage bucket "videos" + projects table)
     ======================================================================== */
  var VIDEO_BUCKET = "videos";
  var uMode = "link";
  var stagedFile = null;
  var stagedThumb = null;
  var stagedDims = null;
  var stagedThumbUrl = "";
  var uploading = false;
  var currentTus = null;
  var TUS_ENDPOINT = SUPABASE_URL.replace(".supabase.co", ".storage.supabase.co") + "/storage/v1/upload/resumable";

  function storagePathOf(url) {
    var marker = "/storage/v1/object/public/" + VIDEO_BUCKET + "/";
    url = url || "";
    var i = url.indexOf(marker);
    if (i < 0) return null;
    try { return decodeURIComponent(url.slice(i + marker.length).split(/[?#]/)[0]); }
    catch (e) { return url.slice(i + marker.length).split(/[?#]/)[0]; }
  }

  function deleteStoredFiles(proj) {
    if (!sbClient || !proj) return;
    var paths = [storagePathOf(proj[3]), storagePathOf(proj[5])].filter(Boolean);
    if (!paths.length) return;
    sbClient.storage.from(VIDEO_BUCKET).remove(paths).then(function (r) {
      if (r && r.error) console.warn("Storage cleanup:", r.error.message);
    }).catch(function () {});
  }

  function fmtDur(sec) {
    if (!isFinite(sec) || sec <= 0) return "";
    sec = Math.round(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var pad = function (n) { return ("0" + n).slice(-2); };
    return h ? (h + ":" + pad(m) + ":" + pad(s)) : (m + ":" + pad(s));
  }

  function fmtSize(bytes) {
    if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(2) + " GB";
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function resumableUpload(file, path, onProgress) {
    return new Promise(function (resolve, reject) {
      if (!window.tus) { reject(new Error("Upload library failed to load. Check your connection and reload.")); return; }
      var u = new tus.Upload(file, {
        endpoint: TUS_ENDPOINT,
        retryDelays: [0, 2000, 5000, 10000, 20000, 30000],
        headers: {
          authorization: "Bearer " + SUPABASE_KEY,
          apikey: SUPABASE_KEY,
          "x-upsert": "false"
        },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        chunkSize: 6 * 1024 * 1024,
        metadata: {
          bucketName: VIDEO_BUCKET,
          objectName: path,
          contentType: file.type || "video/mp4",
          cacheControl: "31536000"
        },
        onError: function (err) { currentTus = null; reject(err); },
        onProgress: function (done, total) { if (onProgress) onProgress(done, total); },
        onSuccess: function () { currentTus = null; resolve(); }
      });
      currentTus = u;
      u.start();
    });
  }

  function setUMode(mode) {
    uMode = mode;
    $("uTabLink").classList.toggle("on", mode === "link");
    $("uTabFile").classList.toggle("on", mode === "file");
    $("uLinkPane").style.display = mode === "link" ? "flex" : "none";
    $("uFilePane").style.display = mode === "file" ? "flex" : "none";
    $("uSubmitBtn").textContent = mode === "file" ? "⬆ Upload & Add to Portfolio" : "✓ Add to Portfolio";
  }
  $("uTabLink").onclick = function () { setUMode("link"); };
  $("uTabFile").onclick = function () { setUMode("file"); };

  function resetFilePane() {
    stagedFile = null;
    stagedThumb = null;
    stagedDims = null;
    if (stagedThumbUrl) { URL.revokeObjectURL(stagedThumbUrl); stagedThumbUrl = ""; }
    $("uFileInput").value = "";
    $("uFileStrip").style.display = "none";
    $("uFileThumb").style.display = "none";
    $("uProgress").style.display = "none";
    $("uDrop").style.display = "flex";
  }
  $("uFileClear").onclick = resetFilePane;

  function probeVideoFile(file) {
    return new Promise(function (resolve) {
      var isUrl = typeof file === "string";
      var url = isUrl ? file : URL.createObjectURL(file);
      var v = document.createElement("video");
      var done = false;
      var out = { duration: 0, thumb: null, w: 0, h: 0 };
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (!isUrl) URL.revokeObjectURL(url);
        v.removeAttribute("src");
        resolve(out);
      }
      var timer = setTimeout(finish, 12000);
      if (isUrl) v.crossOrigin = "anonymous";
      v.muted = true;
      v.playsInline = true;
      v.preload = "metadata";
      v.onerror = finish;
      v.onloadedmetadata = function () {
        out.duration = v.duration;
        out.w = v.videoWidth;
        out.h = v.videoHeight;
        try { v.currentTime = (isFinite(v.duration) && v.duration > 0.2) ? 0.05 : 0.001; } catch (e) { finish(); }
      };
      v.onseeked = function () {
        try {
          var vw0 = v.videoWidth || 640, vh0 = v.videoHeight || 360;
          var sc = Math.min(1, 1280 / Math.max(vw0, vh0));
          var w = Math.round(vw0 * sc), h = Math.round(vh0 * sc);
          var c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(v, 0, 0, w, h);
          c.toBlob(function (b) { out.thumb = b; finish(); }, "image/jpeg", 0.86);
        } catch (e) { finish(); }
      };
      v.src = url;
    });
  }

  async function stageFile(file) {
    if (!file) return;
    if (!/^video\//.test(file.type) && !/\.(mp4|mov|m4v|webm|mkv|avi|ogv)$/i.test(file.name)) {
      alert("Please choose a video file (MP4, WebM, MOV...).");
      return;
    }
    stagedFile = file;
    $("uDrop").style.display = "none";
    $("uFileStrip").style.display = "flex";
    $("uFileName").textContent = file.name;
    $("uFileMeta").textContent = fmtSize(file.size) + " · reading video…";
    if (!$("uTitle").value.trim()) {
      $("uTitle").value = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
    }
    var info = await probeVideoFile(file);
    if (stagedFile !== file) return;
    var d = fmtDur(info.duration);
    $("uFileMeta").textContent = fmtSize(file.size) + (d ? " · " + d : "");
    if (d && !$("uDur").value.trim()) $("uDur").value = d;
    stagedThumb = info.thumb;
    stagedDims = (info.w && info.h) ? [info.w, info.h] : null;
    if (info.thumb) {
      stagedThumbUrl = URL.createObjectURL(info.thumb);
      $("uFileThumb").src = stagedThumbUrl;
      $("uFileThumb").style.display = "block";
    }
  }

  $("uFileInput").addEventListener("change", function () { stageFile(this.files && this.files[0]); });
  ["dragenter", "dragover"].forEach(function (ev) {
    $("uDrop").addEventListener(ev, function (e) { e.preventDefault(); $("uDrop").classList.add("over"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    $("uDrop").addEventListener(ev, function (e) { e.preventDefault(); $("uDrop").classList.remove("over"); });
  });
  $("uDrop").addEventListener("drop", function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) stageFile(f);
  });

  function finishAddProject(title, desc, cat, url, duration, thumb) {
    P.unshift([title, desc, cat, url, duration, thumb, newProjectId()]);

    if ($("uAsShowreel").checked) {
      featuredIndex = 0;
    } else if (featuredIndex >= 0) {
      featuredIndex++;
    }

    draw();
    save();
    clearTimeout(cloudSyncTimer);
    syncProjectsToCloud(true);          // publish right now and tell the owner if it failed
    closeUploadModal();
    showToast("Video added — publishing online…");
    location.hash = "work";
  }

  function warnBeforeLeave(e) {
    e.preventDefault();
    e.returnValue = "";
  }

  $("uCancel").onclick = function () {
    if (!currentTus) return;
    if (!confirm("Cancel this upload?")) return;
    var u = currentTus;
    currentTus = null;
    u.abort(true).catch(function () {});
    uploading = false;
    var btn = $("uSubmitBtn");
    btn.disabled = false;
    btn.textContent = "⬆ Upload & Add to Portfolio";
    $("uProgress").style.display = "none";
    $("uCancel").style.display = "none";
    showToast("Upload cancelled");
  };

  async function submitFileUpload(title, desc, cat, duration) {
    if (uploading) return;
    if (!stagedFile) {
      alert("Please choose a video file from your device first.");
      return;
    }
    if (!sbClient) {
      alert("Cloud storage isn't connected (Supabase didn't load). Check your internet connection and reload the page.");
      return;
    }
    uploading = true;
    var btn = $("uSubmitBtn");
    var orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Starting upload…";
    $("uProgress").firstElementChild.style.width = "0%";
    $("uProgress").style.display = "block";
    $("uCancel").style.display = "inline-flex";
    window.addEventListener("beforeunload", warnBeforeLeave);
    try {
      var id = Date.now() + "-" + Math.random().toString(36).slice(2, 7);
      var ext = ((stagedFile.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5)) || "mp4";
      var vPath = "uploads/" + id + "." + ext;

      await resumableUpload(stagedFile, vPath, function (done, total) {
        var pct = Math.min(100, Math.floor(done / total * 100));
        $("uProgress").firstElementChild.style.width = pct + "%";
        btn.textContent = "Uploading " + pct + "% · " + fmtSize(done) + " / " + fmtSize(total);
      });
      var url = sbClient.storage.from(VIDEO_BUCKET).getPublicUrl(vPath).data.publicUrl;

      var thumbUrl = "";
      if (stagedThumb) {
        try {
          var tPath = "thumbs/" + id + ".jpg";
          var tu = await sbClient.storage.from(VIDEO_BUCKET).upload(tPath, stagedThumb, {
            cacheControl: "31536000", upsert: false, contentType: "image/jpeg"
          });
          if (!tu.error) thumbUrl = sbClient.storage.from(VIDEO_BUCKET).getPublicUrl(tPath).data.publicUrl;
        } catch (te) {}
      }

      finishAddProject(title, desc, cat, withAr(url, stagedDims), duration, thumbUrl);
      resetFilePane();
    } catch (err) {
      if (err && err.cancelled) return;
      console.warn("Upload failed:", err);
      var msg = String((err && (err.message || err)) || "");
      var hint = /size|large|413|exceed/i.test(msg)
        ? "\n\nThe file is bigger than your Supabase storage limit. In Supabase go to Storage → Settings and raise \"Global file size limit\" (needs a Pro plan above 50 MB), then run the setup SQL again."
        : "\n\nCheck that your Supabase project has a PUBLIC storage bucket named \"" + VIDEO_BUCKET + "\" with an upload policy for the anon role (run supabase-video-storage-setup.sql).";
      alert("Upload failed: " + msg + hint);
    } finally {
      window.removeEventListener("beforeunload", warnBeforeLeave);
      $("uCancel").style.display = "none";
      currentTus = null;
      uploading = false;
      btn.disabled = false;
      btn.textContent = orig;
      $("uProgress").style.display = "none";
    }
  }

  async function uploadCover(blob) {
    if (!sbClient || !blob) return "";
    try {
      var path = "thumbs/" + Date.now() + "-" + Math.random().toString(36).slice(2, 7) + ".jpg";
      var up = await sbClient.storage.from(VIDEO_BUCKET).upload(path, blob, {
        cacheControl: "31536000", upsert: false, contentType: blob.type || "image/jpeg"
      });
      if (up.error) return "";
      return sbClient.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl;
    } catch (e) { return ""; }
  }

  async function fetchJson(u) {
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, 6000);
    try {
      var r = await fetch(u, { signal: ctl.signal });
      return r.ok ? await r.json() : null;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }

  async function cropToRatio(blob, ratio) {
    return new Promise(function (resolve) {
      var im = new Image(), u = URL.createObjectURL(blob);
      im.onload = function () {
        URL.revokeObjectURL(u);
        var r = im.naturalWidth / im.naturalHeight;
        if (Math.abs(r - ratio) / ratio < 0.03) return resolve(blob);
        var sw = im.naturalWidth, sh = im.naturalHeight;
        if (r > ratio) sw = Math.round(sh * ratio); else sh = Math.round(sw / ratio);
        var c = document.createElement("canvas");
        c.width = sw; c.height = sh;
        try {
          c.getContext("2d").drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, 0, 0, sw, sh);
          c.toBlob(function (b) { resolve(b || blob); }, "image/jpeg", 0.9);
        } catch (e) { resolve(blob); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); resolve(blob); };
      im.src = u;
    });
  }

  // copy a provider cover into our own storage (fast, never expires); "" if the provider blocks it
  async function rehostCover(url, ar) {
    if (!url || !sbClient || storagePathOf(url)) return "";
    try {
      var r = await fetch(url, { mode: "cors" });
      if (!r.ok) return "";
      var blob = await r.blob();
      if (ar) blob = await cropToRatio(blob, ar[0] / ar[1]);
      return await uploadCover(blob);
    } catch (e) { return ""; }
  }

  // Finds the cover + real aspect ratio of a link: your image > frame from the video > provider cover
  async function resolveCover(l, coverFile, raw) {
    var out = { thumb: l.thumb || "", duration: "", ar: guessAr(l, raw) };
    var mine = coverFile ? await uploadCover(coverFile) : "";
    if (mine) out.thumb = mine;
    var oembed = {
      youtube: "https://www.youtube.com/oembed?format=json&url=",
      vimeo: "https://vimeo.com/api/oembed.json?url=",
      tiktok: "https://www.tiktok.com/oembed?url=",
      loom: "https://www.loom.com/v1/oembed?url="
    }[l.type];
    if (oembed) {
      var j = await fetchJson(oembed + encodeURIComponent(l.url));
      if (j) {
        if (j.width && j.height && l.type !== "tiktok") out.ar = [j.width, j.height];
        if (!mine && j.thumbnail_url && l.type !== "youtube") out.thumb = j.thumbnail_url;
        if (j.duration && l.type === "vimeo") out.duration = fmtDur(j.duration);
      }
    }
    if (l.type === "direct" || l.type === "web") {
      var info = await probeVideoFile(l.url);
      if (info.w && info.h) out.ar = [info.w, info.h];
      if (info.thumb && !mine) {
        var saved = await uploadCover(info.thumb);
        if (saved) out.thumb = saved;
      }
      var d = fmtDur(info.duration);
      if (d) out.duration = d;
    } else if (!mine) {
      var own = "";
      if (l.type === "youtube") {
        own = (await rehostCover("https://img.youtube.com/vi/" + l.id + "/maxresdefault.jpg", out.ar)) ||
              (await rehostCover(l.thumb, out.ar));
      } else if (out.thumb) {
        own = await rehostCover(out.thumb, out.ar);
      }
      if (own) out.thumb = own;
      else if (l.type === "tiktok") out.thumb = "";   // TikTok covers expire, so never hotlink them
    }
    if (l.type === "drive") {
      var dm = await measureDriveAr(l, out.thumb);
      if (dm) out.ar = dm;
    } else if (!out.ar && out.thumb) {
      out.ar = await imgSize(out.thumb);
    }
    return out;
  }

  // Owner mode: give every older video a stored first-frame cover and its real ratio
  var coverBackfilled = {};
  async function backfillCovers() {
    var refresh = false;
    try { refresh = !localStorage.getItem("ahmed-covers-start-frame"); } catch (e) {}
    for (var i = 0; i < P.length; i++) {
      var p = P[i], l = parseVideoLink(p[3]);
      if (!l || coverBackfilled[p[3]]) continue;
      var isFile = !!storagePathOf(p[3]) || l.type === "direct" || l.type === "web";
      var ownPath = p[5] ? (storagePathOf(p[5]) || "") : "";
      var hasOwn = /^thumbs\//.test(ownPath) && !(refresh && isFile);
      if (hasOwn && arOf(p[3])) continue;
      coverBackfilled[p[3]] = true;
      var newUrl = p[3], newThumb = p[5];
      if (hasOwn) {
        var sz = await imgSize(p[5]);
        if (sz) newUrl = withAr(p[3], sz);
      } else {
        var res = await resolveCover(l, null, p[3]);
        if (res.thumb && storagePathOf(res.thumb)) newThumb = res.thumb;
        if (res.ar && (!arOf(p[3]) || (refresh && isFile))) newUrl = withAr(p[3], res.ar);
      }
      if (P.indexOf(p) < 0 || (newThumb === p[5] && newUrl === p[3])) continue;
      p[3] = newUrl; p[5] = newThumb;
      var ae = document.activeElement;
      if (!(ae && ae.isContentEditable)) draw();   // never redraw under the owner's cursor
      save();
    }
    try { localStorage.setItem("ahmed-covers-start-frame", "1"); } catch (e) {}
  }

  $("uSubmitBtn").onclick = function () {
    var title = $("uTitle").value.trim() || "Untitled video";
    var cat = $("uCat").value;
    var duration = $("uDur").value.trim() || "Video";

    if (uMode === "file") {
      submitFileUpload(title, $("uDesc").value.trim() || "Uploaded video.", cat, duration);
      return;
    }

    var l = parseVideoLink($("uUrlInput").value);
    if (!l) {
      alert("Please paste a valid video link (starting with https://).");
      return;
    }
    var btn = $("uSubmitBtn"), label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Getting cover from the video…";
    var raw = $("uUrlInput").value;
    var manualAr = AR_CHOICES[$("uAspect") ? $("uAspect").value : ""] || null;
    resolveCover(l, $("uCoverInput").files && $("uCoverInput").files[0], raw).then(function (res) {
      var dur = $("uDur").value.trim() || res.duration || "Video";
      finishAddProject(title, $("uDesc").value.trim() || "Added by video link.", cat, withAr(l.url, manualAr || res.ar), dur, res.thumb);
    }).catch(function () {
      finishAddProject(title, $("uDesc").value.trim() || "Added by video link.", cat, withAr(l.url, manualAr || guessAr(l, raw)), duration, l.thumb);
    }).then(function () {
      btn.disabled = false;
      btn.textContent = label;
    });
  };

  /* ========================================================================
     INTERACTION DELEGATION (CLICKS, EDITING, REMOVAL)
     ======================================================================== */
  document.addEventListener("click", function (e) {
    var playTrigger = e.target.closest("[data-play]");
    if (playTrigger) {
      e.preventDefault();
      var idx = Number(playTrigger.dataset.play);
      playProject(idx);
      return;
    }

    if (EDIT) {
      var delBtn = e.target.closest("[data-del]");
      if (delBtn) {
        e.preventDefault();
        var dIdx = Number(delBtn.dataset.del);
        var removed = P[dIdx];
        if (confirm("Remove '" + (removed[0] || "this video") + "' from portfolio?")) {
          deleteStoredFiles(removed);
          P.splice(dIdx, 1);
          if (featuredIndex === dIdx) featuredIndex = 0;
          else if (featuredIndex > dIdx) featuredIndex--;
          draw();
          save();
          showToast("Video removed");
        }
        return;
      }

      var featBtn = e.target.closest("[data-feature]");
      if (featBtn) {
        e.preventDefault();
        featuredIndex = Number(featBtn.dataset.feature);
        draw();
        save();
        showToast("★ Set as Hero Showreel!");
        return;
      }
    }
  });

  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.f !== undefined && t.dataset.i !== undefined) {
      var projIdx = Number(t.dataset.i);
      var fieldIdx = Number(t.dataset.f);
      if (P[projIdx]) {
        P[projIdx][fieldIdx] = t.textContent;
        save();
        if (window.CinemaStage) window.CinemaStage.updateProjects(P);
      }
    }
  });

  /* ========================================================================
     EDIT MODE TOGGLE & PERSISTENCE
     ======================================================================== */
  var SEL = "h1,.role,.lead,h2,.sub,.tag,.about p,blockquote,.stat b,.stat span,.step h3,.step p,.step em,.svc h3,.svc p,.tools span,.badge,footer";
  function els() { return [].slice.call(document.querySelectorAll(SEL)); }

  function setEdit(on) {
    EDIT = on;
    if (on && syncPending) setTimeout(function () { syncProjectsToCloud(true); }, 1200);
    if (on) setTimeout(backfillCovers, 800);
    els().forEach(function (e) {
      if (on) e.setAttribute("contenteditable", "true");
      else e.removeAttribute("contenteditable");
    });
    document.body.classList.toggle("editing", on);
    $("bar").style.display = on ? "flex" : "none";
    if ($("edit")) {
      $("edit").textContent = on ? "✎" : "🔒";
      $("edit").title = on ? "Editing Active (Click to finish)" : "Unlock Access (Passcode Protected)";
    }
    draw();
    if (!on) {
      save();
      showToast("Changes saved!");
    }
  }

  /* ========================================================================
     AUTHENTICATION & ACCESS CONTROL (OWNER & CLIENT ONLY)
     ======================================================================== */
  var isAuthenticated = false;
  var currentRole = "visitor";

  function getOwnerPasscode() {
    return localStorage.getItem("ahmed-owner-pass") || "ahmed2026";
  }

  function getClientPasscode() {
    return localStorage.getItem("ahmed-client-pass") || "client2026";
  }

  function openAuthModal() {
    $("authErrorMsg").style.display = "none";
    $("authPassInput").value = "";
    $("authModal").classList.add("open");
    setTimeout(function () { $("authPassInput").focus(); }, 150);
  }

  function closeAuthModal() {
    $("authModal").classList.remove("open");
    $("authErrorMsg").style.display = "none";
  }

  $("authClose").onclick = closeAuthModal;
  $("authModal").onclick = function (e) {
    if (e.target === $("authModal")) closeAuthModal();
  };

  $("toggleAuthEye").onclick = function () {
    var inp = $("authPassInput");
    inp.type = inp.type === "password" ? "text" : "password";
  };

  $("authForm").onsubmit = function (e) {
    e.preventDefault();
    var entered = $("authPassInput").value.trim();
    var ownerPass = getOwnerPasscode();
    var clientPass = getClientPasscode();

    if (entered === ownerPass) {
      isAuthenticated = true;
      currentRole = "owner";
      closeAuthModal();
      if ($("barRoleLabel")) $("barRoleLabel").textContent = "💡 Owner Mode (Ahmed): full editing, uploading, and inbox access.";
      setEdit(true);
      showToast("✓ Welcome Ahmed! Owner access unlocked.");
    } else if (entered === clientPass) {
      isAuthenticated = true;
      currentRole = "client";
      closeAuthModal();
      if ($("barRoleLabel")) $("barRoleLabel").textContent = "💡 Client Mode: you can review, upload clips, and preview edits.";
      setEdit(true);
      showToast("✓ Welcome! Client access unlocked.");
    } else {
      $("authErrorMsg").style.display = "block";
      var box = $("authModal").querySelector(".theater-box");
      box.style.animation = "shake 0.35s";
      setTimeout(function () { box.style.animation = ""; }, 400);
    }
  };

  function triggerEditAuth() {
    if (isAuthenticated) {
      setEdit(!EDIT);
    } else {
      openAuthModal();
    }
  }

  $("edit").onclick = triggerEditAuth;
  $("done").onclick = function () { setEdit(false); };

  $("btnLock").onclick = function () {
    isAuthenticated = false;
    currentRole = "visitor";
    setEdit(false);
    showToast("🔒 Locked. Editing tools are now secure.");
  };

  function openManagePassModal() {
    if (currentRole !== "owner") {
      alert("Only the Owner (Ahmed) can modify passcodes.");
      return;
    }
    $("newOwnerPass").value = getOwnerPasscode();
    $("newClientPass").value = getClientPasscode();
    $("managePassModal").classList.add("open");
  }

  function closeManagePassModal() {
    $("managePassModal").classList.remove("open");
  }

  $("btnManagePass").onclick = openManagePassModal;
  $("passModalClose").onclick = closeManagePassModal;
  $("managePassModal").onclick = function (e) {
    if (e.target === $("managePassModal")) closeManagePassModal();
  };

  $("changePassForm").onsubmit = function (e) {
    e.preventDefault();
    var o = $("newOwnerPass").value.trim();
    var c = $("newClientPass").value.trim();
    if (!o || !c) {
      alert("Passcodes cannot be empty.");
      return;
    }
    localStorage.setItem("ahmed-owner-pass", o);
    localStorage.setItem("ahmed-client-pass", c);
    closeManagePassModal();
    showToast("✓ Passwords updated successfully!");
  };

  var logoClicks = 0, logoTimer = null;
  document.querySelector(".logo").addEventListener("click", function () {
    logoClicks++;
    clearTimeout(logoTimer);
    logoTimer = setTimeout(function () { logoClicks = 0; }, 1200);
    if (logoClicks >= 3) {
      logoClicks = 0;
      triggerEditAuth();
    }
  });

  $("reset").onclick = function () {
    if (confirm("Reset all customizations and restore default portfolio?")) {
      try { localStorage.removeItem("ahmed-films-data"); } catch (e) {}
      location.reload();
    }
  };

  function save() {
    try {
      var pData = P.map(function (p) {
        return [p[0], p[1], p[2], p[3], p[4], p[5] || "", p[6] || ""];
      });
      var payload = {
        t: els().map(function (e) { return e.innerHTML; }),
        p: pData,
        featuredIndex: featuredIndex
      };
      localStorage.setItem("ahmed-films-data", JSON.stringify(payload));
      scheduleCloudSync();
    } catch (err) {
      console.warn("Storage warning, saving without large thumbs:", err);
      try {
        var safeP = P.map(function (p) {
          return [p[0], p[1], p[2], p[3], p[4], (p[5] || "").indexOf("data:") === 0 ? "" : (p[5] || ""), p[6] || ""];
        });
        localStorage.setItem("ahmed-films-data", JSON.stringify({
          t: els().map(function (e) { return e.innerHTML; }),
          p: safeP,
          featuredIndex: featuredIndex
        }));
        scheduleCloudSync();
      } catch (e2) {}
    }
  }

  function load() {
    try {
      var raw = localStorage.getItem("ahmed-films-data") || localStorage.getItem("vf-v1");
      if (!raw) return;
      var data = JSON.parse(raw);
      var E = els();
      if (data.t && data.t.length === E.length) {
        E.forEach(function (e, i) { e.innerHTML = data.t[i]; });
      }
      if (data.p && data.p.length) {
        P = data.p.filter(function (p) { return !(p[3] || "").startsWith("local:"); });
        if (!P.length) P = defaultProjects.slice();
      }
      if (typeof data.featuredIndex === "number") {
        featuredIndex = data.featuredIndex;
      }
    } catch (e) {
      console.error("Load error:", e);
    }
  }

  /* ========================================================================
     THEME SWITCHER (DARK LUXURY DEFAULT)
     ======================================================================== */
  function initTheme() {
    var saved = localStorage.getItem("ahmed-theme");
    var isLight = saved === "light";
    document.documentElement.setAttribute("data-theme", isLight ? "light" : "dark");
    if (window.CinemaStage) window.CinemaStage.setTheme(isLight);
  }

  $("theme").onclick = function () {
    var r = document.documentElement;
    var isLight = r.getAttribute("data-theme") === "light";
    var next = isLight ? "dark" : "light";
    r.setAttribute("data-theme", next);
    if (window.CinemaStage) window.CinemaStage.setTheme(next === "light");
    try { localStorage.setItem("ahmed-theme", next); } catch (e) {}
  };

  /* ========================================================================
     MOBILE MENU
     ======================================================================== */
  $("menuToggle").onclick = function () {
    $("mobileMenu").classList.toggle("show");
  };
  document.querySelectorAll(".mob-link").forEach(function (l) {
    l.onclick = function () { $("mobileMenu").classList.remove("show"); };
  });

  /* ========================================================================
     CONTACT INQUIRIES & EMAIL DELIVERY SYSTEM
     ======================================================================== */
  function getRecipientEmail() {
    var stored = localStorage.getItem("ahmed-recipient-email");
    if (!stored || stored === "contact@ahmedfilms.com") {
      stored = "moviq.videography@gmail.com";
      try { localStorage.setItem("ahmed-recipient-email", stored); } catch (e) {}
    }
    return stored;
  }

  function getRecipientPhone() {
    var stored = localStorage.getItem("ahmed-recipient-phone");
    if (!stored) {
      stored = "201016063682";
      try { localStorage.setItem("ahmed-recipient-phone", stored); } catch (e) {}
    }
    return stored;
  }

  function setRecipientEmail(email) {
    var cleaned = (email || "").trim().toLowerCase();
    if (!cleaned || cleaned.indexOf("@") < 1 || cleaned.indexOf(".") < 1) {
      alert("Please enter a valid email address (e.g. yourname@gmail.com).");
      return false;
    }
    localStorage.setItem("ahmed-recipient-email", cleaned);
    updateOwnerEmailDisplay();
    showToast("✓ Inquiries will now be sent to: " + cleaned);
    return true;
  }

  function updateOwnerEmailDisplay() {
    var e = getRecipientEmail();
    if ($("ownerEmailText")) $("ownerEmailText").textContent = e;
    if ($("mailLink")) {
      $("mailLink").textContent = e;
      $("mailLink").href = "mailto:" + e;
    }
  }

  function getInquiries() {
    try {
      return JSON.parse(localStorage.getItem("ahmed-inquiries") || "[]");
    } catch (e) {
      return [];
    }
  }

  function saveInquiryLocally(inq) {
    var list = getInquiries();
    list.unshift(inq);
    localStorage.setItem("ahmed-inquiries", JSON.stringify(list));
    updateInboxCount();
  }

  function updateInboxCount() {
    var count = getInquiries().length;
    if ($("inboxCount")) $("inboxCount").textContent = count;
    if ($("inboxModalCount")) $("inboxModalCount").textContent = count;
  }

  function renderInboxList() {
    var list = getInquiries();
    var container = $("inboxList");
    updateInboxCount();

    if (!list.length) {
      container.innerHTML =
        '<div style="text-align:center;color:var(--muted);padding:45px 20px;font-size:14px;line-height:1.6">' +
          '<div style="font-size:38px;margin-bottom:10px">📭</div>' +
          '<b>No client inquiries yet.</b><br>' +
          'When clients submit the “Get In Touch” form, their project briefs will arrive in your email and appear here!' +
        '</div>';
      return;
    }

    container.innerHTML = "";
    list.forEach(function (item, idx) {
      var card = document.createElement("div");
      card.className = "inquiry-card";
      card.innerHTML =
        '<div class="inquiry-top">' +
          '<div>' +
            '<b>' + esc(item.name) + ' &lt;' + esc(item.email) + '&gt;</b>' +
          '</div>' +
          '<span class="inquiry-date">' + esc(item.date) + '</span>' +
        '</div>' +
        '<div class="inquiry-tags">' +
          '<span class="inquiry-pill">' + esc(item.category) + '</span>' +
          '<span class="inquiry-pill">' + esc(item.budget) + '</span>' +
        '</div>' +
        '<div class="inquiry-body">' + esc(item.message) + '</div>' +
        '<div class="inquiry-actions">' +
          '<a href="mailto:' + encodeURIComponent(item.email) + '?subject=Re:%20' + encodeURIComponent(item.category) + '%20Video%20Project&body=Hi%20' + encodeURIComponent(item.name) + ',%0A%0AThanks%20for%20reaching%20out%20about%20your%20' + encodeURIComponent(item.category) + '%20project!" class="btn btn-sm p" target="_blank">✉ Reply to ' + esc(item.name) + '</a>' +
          '<button class="btn btn-sm" data-del-inq="' + idx + '" style="color:#ff4438">✕ Delete</button>' +
        '</div>';
      container.appendChild(card);
    });
  }

  function openInboxModal() {
    renderInboxList();
    $("inboxModal").classList.add("open");
  }

  function closeInboxModal() {
    $("inboxModal").classList.remove("open");
  }

  $("inboxClose").onclick = closeInboxModal;
  $("inboxModal").onclick = function (e) {
    if (e.target === $("inboxModal")) closeInboxModal();
  };

  $("btnInbox").onclick = openInboxModal;

  $("btnChangeEmail").onclick = function () {
    var cur = getRecipientEmail();
    var input = prompt("Enter your email address to receive all project inquiries:", cur);
    if (input !== null && input.trim()) {
      setRecipientEmail(input);
    }
  };

  $("btnSettings").onclick = function () {
    $("btnChangeEmail").click();
  };

  $("btnSetPhone").onclick = function () {
    var cur = getRecipientPhone();
    var input = prompt("Enter your WhatsApp phone number with country code (e.g. 201016063682):", cur);
    if (input !== null) {
      var cleaned = input.replace(/[^0-9]/g, "");
      localStorage.setItem("ahmed-recipient-phone", cleaned);
      showToast(cleaned ? "✓ WhatsApp number updated!" : "WhatsApp number removed");
    }
  };

  $("btnClearInbox").onclick = function () {
    if (confirm("Clear all inquiries stored in this browser?")) {
      localStorage.removeItem("ahmed-inquiries");
      renderInboxList();
      showToast("Inbox cleared");
    }
  };

  $("btnExportCSV").onclick = function () {
    var list = getInquiries();
    if (!list.length) {
      alert("No inquiries to export.");
      return;
    }
    var csv = "Name,Email,Category,Budget,Date,Message\n";
    list.forEach(function (r) {
      csv += '"' + (r.name || "").replace(/"/g, '""') + '",' +
             '"' + (r.email || "").replace(/"/g, '""') + '",' +
             '"' + (r.category || "").replace(/"/g, '""') + '",' +
             '"' + (r.budget || "").replace(/"/g, '""') + '",' +
             '"' + (r.date || "").replace(/"/g, '""') + '",' +
             '"' + (r.message || "").replace(/"/g, '""').replace(/\n/g, " ") + '"\n';
    });
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ahmed-films-inquiries.csv";
    a.click();
  };

  document.addEventListener("click", function (e) {
    var delInq = e.target.closest("[data-del-inq]");
    if (delInq) {
      var idx = Number(delInq.dataset.delInq);
      var list = getInquiries();
      list.splice(idx, 1);
      localStorage.setItem("ahmed-inquiries", JSON.stringify(list));
      renderInboxList();
      showToast("Inquiry removed");
    }
  });

  $("contactForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var name = $("cName").value.trim();
    var email = $("cEmail").value.trim();
    var cat = $("cType").value;
    var budget = $("cBudget").value;
    var msg = $("cMsg").value.trim();

    if (!name || !email || !msg) {
      alert("Please fill out your name, email, and project brief.");
      return;
    }

    var btn = $("cSubmit");
    var origText = btn.textContent;
    btn.textContent = "Sending to Ahmed...";
    btn.disabled = true;

    var recipient = getRecipientEmail();
    var dateStr = new Date().toLocaleString();

    var inquiryRecord = {
      id: "inq-" + Date.now(),
      name: name,
      email: email,
      category: cat,
      budget: budget,
      message: msg,
      date: dateStr
    };

    saveInquiryLocally(inquiryRecord);

    try {
      var payload = {
        _subject: "🎬 New Video Project Inquiry: " + name + " (" + cat + ")",
        _replyto: email,
        _template: "table",
        "Client Name": name,
        "Client Email": email,
        "Project Category": cat,
        "Estimated Budget": budget,
        "Project Brief": msg,
        "Submitted At": dateStr
      };

      await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(recipient), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload)
      });

      btn.textContent = "✓ Inquiry Sent!";
      showToast("✓ Thank you " + name + "! Your inquiry was sent directly to Ahmed.");
      $("contactForm").reset();
    } catch (netErr) {
      console.warn("Network delivery note:", netErr);
      btn.textContent = "✓ Inquiry Recorded!";
      showToast("✓ Thank you " + name + "! Your inquiry has been sent to Ahmed.");
      $("contactForm").reset();
    } finally {
      setTimeout(function () {
        btn.textContent = origText;
        btn.disabled = false;
      }, 3500);
    }
  });

  $("cWhatsApp").onclick = function () {
    var name = $("cName").value.trim() || "Client";
    var email = $("cEmail").value.trim() || "N/A";
    var cat = $("cType").value;
    var budget = $("cBudget").value;
    var msg = $("cMsg").value.trim() || "I would like to discuss a video project.";

    var text = "Hello Ahmed! 👋%0A" +
               "My name is *" + encodeURIComponent(name) + "* (" + encodeURIComponent(email) + ").%0A%0A" +
               "🎥 *Project Type:* " + encodeURIComponent(cat) + "%0A" +
               "💰 *Budget:* " + encodeURIComponent(budget) + "%0A" +
               "📝 *Brief:* " + encodeURIComponent(msg);

    var phone = getRecipientPhone();

    saveInquiryLocally({
      id: "inq-" + Date.now(),
      name: name,
      email: email,
      category: cat,
      budget: budget,
      message: msg + " (Sent via WhatsApp)",
      date: new Date().toLocaleString()
    });

    var waUrl = phone ? "https://wa.me/" + phone + "?text=" + text : "https://api.whatsapp.com/send?text=" + text;
    window.open(waUrl, "_blank");
  };

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if ($("tScreen").classList.contains("pseudo-fs")) { exitFullscreenMode(); return; }
      closeTheater();
      closeUploadModal();
      closeInboxModal();
      closeAuthModal();
      closeManagePassModal();
    }
    if ((e.altKey && (e.key === "e" || e.key === "E")) || (e.ctrlKey && e.shiftKey && (e.key === "E" || e.key === "e"))) {
      e.preventDefault();
      triggerEditAuth();
    }
  });

  /* ========================================================================
     LUXURY MICRO-INTERACTIONS, GSAP REVEALS, CURSOR & TELEMETRY RAIL
     ======================================================================== */
  function initCinemaMotion() {
    // 1. Preloader Curtain Release
    var preloader = $("preloader");
    if (preloader) {
      setTimeout(function () {
        preloader.classList.add("done");
      }, 450);
    }

    // 2. Magnetic Cinema Cursor (desktop pointer only)
    var cursor = $("cinemaCursor");
    if (cursor && window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      var cx = -100, cy = -100, tx = -100, ty = -100;
      window.addEventListener("pointermove", function (e) {
        tx = e.clientX;
        ty = e.clientY;
      }, { passive: true });

      document.addEventListener("mouseover", function (e) {
        var target = e.target.closest("[data-cursor], .btn, .vf, .play, .chip");
        if (target) {
          var label = target.getAttribute("data-cursor") || (target.classList.contains("vf") ? "PLAY" : "");
          cursor.querySelector("span").textContent = label;
          cursor.classList.add("active");
        } else {
          cursor.classList.remove("active");
        }
      });

      (function moveCursor() {
        cx += (tx - cx) * 0.22;
        cy += (ty - cy) * 0.22;
        cursor.style.transform = "translate3d(" + (cx - cursor.offsetWidth / 2) + "px, " + (cy - cursor.offsetHeight / 2) + "px, 0)";
        requestAnimationFrame(moveCursor);
      })();
    }

    // 3. Scroll Spy for Nav Links & Side Telemetry Rail
    var sectionIds = ["home", "about", "showreel", "work", "services", "process", "contact"];
    var railDots = document.querySelectorAll(".rail-dot");
    var navLinks = document.querySelectorAll(".links a");
    var railFill = $("railFill");

    function updateScrollTelemetry() {
      var scrollTop = window.scrollY || 0;
      var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var pct = Math.min(100, Math.max(0, (scrollTop / docH) * 100));
      if (railFill) railFill.style.height = pct + "%";

      var currentId = "home";
      var offset = window.innerHeight * 0.35;
      for (var s = 0; s < sectionIds.length; s++) {
        var el = $(sectionIds[s]);
        if (el && el.getBoundingClientRect().top <= offset) {
          currentId = sectionIds[s];
        }
      }
      railDots.forEach(function (dot) {
        dot.classList.toggle("active", dot.dataset.section === currentId);
      });
      navLinks.forEach(function (lnk) {
        lnk.classList.toggle("active", lnk.getAttribute("href") === "#" + currentId);
      });
    }

    window.addEventListener("scroll", updateScrollTelemetry, { passive: true });
    updateScrollTelemetry();

    // 4. GSAP Typographic & Card Stagger Reveals
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (window.gsap && window.ScrollTrigger && !reduced) {
      window.gsap.registerPlugin(window.ScrollTrigger);

      if (window.Lenis) {
        var lenis = new window.Lenis({
          duration: 1.15,
          easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }
        });
        lenis.on("scroll", window.ScrollTrigger.update);
        window.gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
        window.gsap.ticker.lagSmoothing(0);
        document.addEventListener("click", function (e) {
          var link = e.target.closest('a[href^="#"]');
          if (!link) return;
          var id = link.getAttribute("href").slice(1);
          var target = id && document.getElementById(id);
          if (!target) return;
          e.preventDefault();
          lenis.scrollTo(target, { offset: -70, duration: 1.6 });
        });
        window.__lenis = lenis;
      }

      // Letterbox bars open after the preloader curtain, then the title card develops
      var bars = [0, 1].map(function (i) {
        var d = document.createElement("div");
        d.setAttribute("aria-hidden", "true");
        d.style.cssText = "position:fixed;left:0;right:0;height:12vh;background:#000;z-index:99980;pointer-events:none;" +
          (i ? "bottom:0;transform-origin:bottom" : "top:0;transform-origin:top");
        document.body.appendChild(d);
        return d;
      });
      window.gsap.to(bars, {
        scaleY: 0, duration: 1.5, ease: "expo.inOut", delay: 0.6,
        onComplete: function () { bars.forEach(function (d) { d.remove(); }); }
      });
      window.gsap.fromTo(".hero-copy h1",
        { clipPath: "inset(0% 100% 0% 0%)", filter: "blur(14px)", y: 24 },
        { clipPath: "inset(0% 0% 0% 0%)", filter: "blur(0px)", y: 0, duration: 1.5, ease: "expo.out", delay: 1.0,
          clearProps: "clipPath,filter,transform" });
      window.gsap.from(".hero-copy > *:not(h1)", {
        y: 22, opacity: 0, duration: 0.9, stagger: 0.08, ease: "power3.out", delay: 1.35,
        clearProps: "transform,opacity"
      });
      document.querySelectorAll("section h2").forEach(function (h) {
        window.gsap.fromTo(h,
          { clipPath: "inset(0% 100% 0% 0%)", y: 20 },
          { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 1.2, ease: "expo.out",
            scrollTrigger: { trigger: h, start: "top 88%", once: true },
            clearProps: "clipPath,transform" });
      });

      window.gsap.from(".stats .stat", {
        y: 24,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: "power2.out",
        scrollTrigger: { trigger: ".stats", start: "top 88%", once: true },
        clearProps: "transform,opacity"
      });

      document.querySelectorAll("section .section-header .tag, section .section-header .sub, .about-card, .showreel-shell, .cols, .contact-grid").forEach(function (block) {
        window.gsap.from(block, {
          y: 30,
          opacity: 0,
          duration: 0.85,
          ease: "power3.out",
          scrollTrigger: { trigger: block, start: "top 86%", once: true },
          clearProps: "transform,opacity"
        });
      });
    }
  }

  // Boot
  initTheme();
  load();
  draw();
  loadProjectsFromCloud();
  updateOwnerEmailDisplay();
  updateInboxCount();
  initCinemaMotion();
  if (window.CinemaStage && window.CinemaStage.onPick) {
    window.CinemaStage.onPick(function (i) { playProject(i); });
  }
})();
