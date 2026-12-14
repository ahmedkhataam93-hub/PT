/* ==========================================================================
   AHMED.MOVIQ — CONTINUOUS 3D CINEMA STAGE (Three.js + GSAP ScrollTrigger)
   - Floating Anamorphic Cinema Camera Lens (with interactive iris & exploded view)
   - Transforming Dual 35mm Film Reels & Celluloid Ribbon
   - Animated 3D Curved Film Strip Displaying Actual Portfolio Projects
   - Procedural Studio Softbox Environment Map for Chrome/Silver Reflections
   ========================================================================== */

(function () {
  "use strict";

  var canvas = document.getElementById("cinema-canvas");
  if (!canvas || !window.THREE) {
    window.CinemaStage = {
      updateProjects: function () {},
      highlightProject: function () {},
      setTheme: function () {},
      setPaused: function () {}
    };
    return;
  }

  var THREE = window.THREE;
  var prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isMobile = window.innerWidth < 768;
  var isLowPower = isMobile || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

  /* ------------------------------------------------------------------------
     RENDERER, SCENE, CAMERA & PROCEDURAL STUDIO HDRI ENVIRONMENT
     ------------------------------------------------------------------------ */
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: !isMobile,
      alpha: false,
      powerPreference: "high-performance"
    });
  } catch (e) {
    window.CinemaStage = {
      updateProjects: function () {},
      highlightProject: function () {},
      setTheme: function () {},
      setPaused: function () {}
    };
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  var scene = new THREE.Scene();
  var darkBg = new THREE.Color(0x050507);
  var lightBg = new THREE.Color(0xeae6dc);
  scene.background = darkBg.clone();
  scene.fog = new THREE.FogExp2(0x050507, 0.042);

  var camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 0.25, isMobile ? 10.6 : 8.4);

  // Build procedural studio reflection map (softboxes + rim lights)
  function buildStudioEnvironment() {
    var pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    var envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x040407);

    var panelGeo = new THREE.PlaneGeometry(10, 4);
    var topBox = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    topBox.position.set(0, 8, 2);
    topBox.rotation.x = Math.PI / 2;
    envScene.add(topBox);

    var leftKey = new THREE.Mesh(new THREE.PlaneGeometry(6, 10), new THREE.MeshBasicMaterial({ color: 0xdce5f5, side: THREE.DoubleSide }));
    leftKey.position.set(-9, 2, 4);
    leftKey.lookAt(0, 0, 0);
    envScene.add(leftKey);

    var rightRim = new THREE.Mesh(new THREE.PlaneGeometry(5, 9), new THREE.MeshBasicMaterial({ color: 0xffd2b3, side: THREE.DoubleSide }));
    rightRim.position.set(9, 1.5, -3);
    rightRim.lookAt(0, 0, 0);
    envScene.add(rightRim);

    var backCrimson = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.2), new THREE.MeshBasicMaterial({ color: 0xff4438, side: THREE.DoubleSide }));
    backCrimson.position.set(0, -4, -9);
    backCrimson.lookAt(0, 0, 0);
    envScene.add(backCrimson);

    var target = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    return target.texture;
  }

  scene.environment = buildStudioEnvironment();

  /* ------------------------------------------------------------------------
     CINEMATIC LIGHTING RIG
     ------------------------------------------------------------------------ */
  var ambientLight = new THREE.AmbientLight(0xdbe2f0, 0.35);
  scene.add(ambientLight);

  var keyLight = new THREE.DirectionalLight(0xf6f8ff, 2.4);
  keyLight.position.set(-5, 6, 7);
  scene.add(keyLight);

  var silverRimLight = new THREE.SpotLight(0xdde8ff, 3.6, 35, Math.PI / 4, 0.65, 1);
  silverRimLight.position.set(6, 5, -5);
  scene.add(silverRimLight);

  var cinemaAccentLight = new THREE.PointLight(0xff4438, 2.2, 22, 1.6);
  cinemaAccentLight.position.set(-4.5, -2.5, 4);
  scene.add(cinemaAccentLight);

  var tungstenLight = new THREE.PointLight(0xe5b976, 1.5, 24, 1.5);
  tungstenLight.position.set(4.5, 2.2, 4.5);
  scene.add(tungstenLight);

  /* ------------------------------------------------------------------------
     SHARED LUXURY MATERIALS (CHROME, ANODIZED TITANIUM, OPTICAL GLASS)
     ------------------------------------------------------------------------ */
  var chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe7ebf2,
    metalness: 0.98,
    roughness: 0.13,
    envMapIntensity: 1.5
  });

  var brushedSilverMat = new THREE.MeshStandardMaterial({
    color: 0xb5bcc9,
    metalness: 0.92,
    roughness: 0.28,
    envMapIntensity: 1.3
  });

  var anodizedBlackMat = new THREE.MeshStandardMaterial({
    color: 0x111218,
    metalness: 0.82,
    roughness: 0.36,
    envMapIntensity: 1.0
  });

  var matteGripMat = new THREE.MeshStandardMaterial({
    color: 0x090a0d,
    metalness: 0.35,
    roughness: 0.72,
    envMapIntensity: 0.6
  });

  var glassCoatMat = new THREE.MeshPhysicalMaterial({
    color: 0x99b8ff,
    metalness: 0.08,
    roughness: 0.04,
    transparent: true,
    opacity: 0.44,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide
  });

  var amberGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffb37a,
    metalness: 0.06,
    roughness: 0.05,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.8,
    side: THREE.DoubleSide
  });

  var tallyMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

  /* ------------------------------------------------------------------------
     ASSET 1: FLOATING ANAMORPHIC CINEMA LENS (EXPLODABLE + ANIMATED IRIS)
     ------------------------------------------------------------------------ */
  var lensGroup = new THREE.Group();
  var lensSubParts = []; // { mesh, baseZ, explodeOffset }
  var irisBlades = [];

  function buildCinemaLens() {
    // 1. Rear PL Chrome Mount
    var mountGroup = new THREE.Group();
    var mountFlange = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 0.28, 48, 1, true), chromeMat);
    mountFlange.rotation.x = Math.PI / 2;
    mountGroup.add(mountFlange);

    var mountRing = new THREE.Mesh(new THREE.TorusGeometry(1.19, 0.055, 16, 64), chromeMat);
    mountRing.position.z = -0.14;
    mountGroup.add(mountRing);

    var mountBackCap = new THREE.Mesh(new THREE.RingGeometry(0.74, 1.18, 48), brushedSilverMat);
    mountBackCap.position.z = -0.14;
    mountBackCap.rotation.y = Math.PI;
    mountGroup.add(mountBackCap);

    mountGroup.position.z = -1.25;
    lensGroup.add(mountGroup);
    lensSubParts.push({ mesh: mountGroup, baseZ: -1.25, explode: -1.35 });

    // 2. Main Anodized Focus Barrel + Knurled Gear Ring
    var barrelGroup = new THREE.Group();
    var mainBody = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.24, 1.25, 56, 1, true), anodizedBlackMat);
    mainBody.rotation.x = Math.PI / 2;
    barrelGroup.add(mainBody);

    // Chrome trim rings
    var trimBack = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.032, 16, 64), chromeMat);
    trimBack.position.z = -0.56;
    barrelGroup.add(trimBack);

    var trimMid = new THREE.Mesh(new THREE.TorusGeometry(1.37, 0.035, 16, 64), brushedSilverMat);
    trimMid.position.z = 0.06;
    barrelGroup.add(trimMid);

    // Knurled focus gear teeth (InstancedMesh)
    var toothCount = isLowPower ? 48 : 72;
    var toothGeo = new THREE.BoxGeometry(0.045, 0.07, 0.36);
    var knurlMesh = new THREE.InstancedMesh(toothGeo, chromeMat, toothCount);
    var dummy = new THREE.Object3D();
    for (var i = 0; i < toothCount; i++) {
      var a = (i / toothCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 1.38, Math.sin(a) * 1.38, -0.22);
      dummy.rotation.set(0, 0, a + Math.PI / 2);
      dummy.updateMatrix();
      knurlMesh.setMatrixAt(i, dummy.matrix);
    }
    barrelGroup.add(knurlMesh);

    // Red cinema tally marker on barrel
    var tallyDot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), tallyMat);
    tallyDot.position.set(0, 1.39, 0.24);
    barrelGroup.add(tallyDot);

    barrelGroup.position.z = -0.35;
    lensGroup.add(barrelGroup);
    lensSubParts.push({ mesh: barrelGroup, baseZ: -0.35, explode: -0.45 });

    // 3. Internal Multi-Coated Optical Glass Elements
    var innerGlassGroup = new THREE.Group();
    var rearLens = new THREE.Mesh(new THREE.SphereGeometry(1.06, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.34), amberGlassMat);
    rearLens.rotation.x = Math.PI / 2;
    rearLens.position.z = -0.18;
    innerGlassGroup.add(rearLens);

    var innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.03, 14, 56), chromeMat);
    innerGlassGroup.add(innerRing);

    innerGlassGroup.position.z = 0.15;
    lensGroup.add(innerGlassGroup);
    lensSubParts.push({ mesh: innerGlassGroup, baseZ: 0.15, explode: 0.25 });

    // 4. Precision Animated Iris Aperture Assembly (10 overlapping blades)
    var irisGroup = new THREE.Group();
    var irisRing = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.045, 14, 56), anodizedBlackMat);
    irisGroup.add(irisRing);

    var bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.lineTo(0.75, 0.12);
    bladeShape.lineTo(0.65, 0.42);
    bladeShape.lineTo(-0.08, 0.22);
    bladeShape.closePath();

    var bladeGeo = new THREE.ShapeGeometry(bladeShape);
    var bladeMat = new THREE.MeshStandardMaterial({
      color: 0x1a1c24,
      metalness: 0.85,
      roughness: 0.32,
      side: THREE.DoubleSide
    });

    var bladeCount = 10;
    for (var b = 0; b < bladeCount; b++) {
      var angle = (b / bladeCount) * Math.PI * 2;
      var pivot = new THREE.Group();
      pivot.position.set(Math.cos(angle) * 1.04, Math.sin(angle) * 1.04, (b % 2) * 0.008);
      pivot.rotation.z = angle + 2.25;

      var blade = new THREE.Mesh(bladeGeo, bladeMat);
      pivot.add(blade);
      irisGroup.add(pivot);
      irisBlades.push({ pivot: pivot, baseRot: angle + 2.25 });
    }

    irisGroup.position.z = 0.42;
    lensGroup.add(irisGroup);
    lensSubParts.push({ mesh: irisGroup, baseZ: 0.42, explode: 0.72 });

    // 5. Front Convex Anamorphic Optical Element + Matte Chrome Ring
    var frontGlassGroup = new THREE.Group();
    var frontGlass = new THREE.Mesh(new THREE.SphereGeometry(1.28, 44, 28, 0, Math.PI * 2, 0, Math.PI * 0.36), glassCoatMat);
    frontGlass.rotation.x = Math.PI / 2;
    frontGlass.position.z = -0.78;
    frontGlassGroup.add(frontGlass);

    // Anamorphic blue flare streak bar inside front element
    var flareStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xaad4ff, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    flareStrip.position.z = 0.2;
    frontGlassGroup.add(flareStrip);

    var frontBezel = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.055, 16, 64), chromeMat);
    frontBezel.position.z = 0.12;
    frontGlassGroup.add(frontBezel);

    frontGlassGroup.position.z = 0.78;
    lensGroup.add(frontGlassGroup);
    lensSubParts.push({ mesh: frontGlassGroup, baseZ: 0.78, explode: 1.25 });

    // 6. Outer Cinema Matte-Box Hood Ring
    var hoodGroup = new THREE.Group();
    var hoodCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.4, 0.56, 56, 1, true), matteGripMat);
    hoodCyl.rotation.x = Math.PI / 2;
    hoodGroup.add(hoodCyl);

    var hoodLip = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.042, 16, 64), chromeMat);
    hoodLip.position.z = 0.28;
    hoodGroup.add(hoodLip);

    // Subtle cinema red hairline accent ring
    var redLine = new THREE.Mesh(new THREE.TorusGeometry(1.44, 0.014, 10, 64), tallyMat);
    redLine.position.z = -0.18;
    hoodGroup.add(redLine);

    hoodGroup.position.z = 1.08;
    lensGroup.add(hoodGroup);
    lensSubParts.push({ mesh: hoodGroup, baseZ: 1.08, explode: 1.85 });

    // Initial Hero positioning
    lensGroup.position.set(isMobile ? 0 : 2.28, isMobile ? -1.18 : 0.14, isMobile ? -1.35 : 0);
    lensGroup.rotation.set(0.18, -0.52, 0.06);
    var s = isMobile ? 0.62 : 1.0;
    lensGroup.scale.set(s, s, s);
    scene.add(lensGroup);
  }

  buildCinemaLens();

  /* ------------------------------------------------------------------------
     ASSET 2: TRANSFORMING DUAL 35MM CHROME FILM REELS & CELLULOID RIBBON
     ------------------------------------------------------------------------ */
  var reelGroup = new THREE.Group();
  var reelLeft, reelRight;

  function createFilmReelMesh(radius) {
    var singleReel = new THREE.Group();

    // Extruded spoked flange shape
    var outer = new THREE.Shape();
    outer.absarc(0, 0, radius, 0, Math.PI * 2, false);

    // Center axle hole
    var centerHole = new THREE.Path();
    centerHole.absarc(0, 0, radius * 0.14, 0, Math.PI * 2, true);
    outer.holes.push(centerHole);

    // 5 Precision radial cutouts
    var cutoutCount = 5;
    for (var k = 0; k < cutoutCount; k++) {
      var a = (k / cutoutCount) * Math.PI * 2;
      var hole = new THREE.Path();
      hole.absarc(Math.cos(a) * radius * 0.56, Math.sin(a) * radius * 0.56, radius * 0.21, 0, Math.PI * 2, true);
      outer.holes.push(hole);
    }

    var flangeGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: isLowPower ? 20 : 32
    });

    var f1 = new THREE.Mesh(flangeGeo, chromeMat);
    f1.position.z = 0.18;
    singleReel.add(f1);

    var f2 = new THREE.Mesh(flangeGeo, brushedSilverMat);
    f2.position.z = -0.23;
    singleReel.add(f2);

    // Film spool core & coiled film stock
    var stock = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.76, radius * 0.76, 0.34, 36), anodizedBlackMat);
    stock.rotation.x = Math.PI / 2;
    singleReel.add(stock);

    var hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.5, 24), chromeMat);
    hub.rotation.x = Math.PI / 2;
    singleReel.add(hub);

    return singleReel;
  }

  function buildReelsAssembly() {
    reelLeft = createFilmReelMesh(1.35);
    reelLeft.position.set(-1.75, 0.55, 0);
    reelGroup.add(reelLeft);

    reelRight = createFilmReelMesh(1.1);
    reelRight.position.set(1.75, -0.45, -0.3);
    reelGroup.add(reelRight);

    // Flowing 3D celluloid ribbon connecting the two reels
    var curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.6, -0.2, 0.1),
      new THREE.Vector3(-1.3, -1.0, 0.45),
      new THREE.Vector3(0.0, 0.15, 0.2),
      new THREE.Vector3(1.3, 0.8, -0.15),
      new THREE.Vector3(2.45, 0.2, -0.3)
    ]);

    var ribbonGeo = new THREE.TubeGeometry(curve, isLowPower ? 36 : 64, 0.065, 8, false);
    var ribbonMesh = new THREE.Mesh(ribbonGeo, anodizedBlackMat);
    reelGroup.add(ribbonMesh);

    // Chrome guide rollers
    var rollerGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.42, 20);
    var r1 = new THREE.Mesh(rollerGeo, chromeMat);
    r1.rotation.x = Math.PI / 2;
    r1.position.set(-1.3, -1.0, 0.45);
    reelGroup.add(r1);

    var r2 = new THREE.Mesh(rollerGeo, chromeMat);
    r2.rotation.x = Math.PI / 2;
    r2.position.set(1.3, 0.8, -0.15);
    reelGroup.add(r2);

    reelGroup.position.set(isMobile ? 0 : -2.8, -0.8, -4.5);
    reelGroup.scale.set(0.001, 0.001, 0.001);
    scene.add(reelGroup);
  }

  buildReelsAssembly();

  /* ------------------------------------------------------------------------
     ASSET 3: ANIMATED 3D CURVED FILM STRIP DISPLAYING ACTUAL PROJECTS
     ------------------------------------------------------------------------ */
  var filmStripGroup = new THREE.Group();
  var stripFrames = []; // { mesh, mat, basePos, baseRot, index }
  var stripProjectsCache = [];
  var highlightedProjectIdx = -1;
  var stripRadius = 5.8, stripTimer = null, stripTravel = 0, hoverFrame = -1, cursorOwned = false, pickCb = null;
  var frameAcc = 0, frameN = 0, dprCap = isMobile ? 1.5 : 2;

  function createProjectSlateCanvas(proj, index, loadedImg) {
    var w = 512;
    var h = 320;
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    var ctx = c.getContext("2d");

    // Dark celluloid strip background
    ctx.fillStyle = "#08090d";
    ctx.fillRect(0, 0, w, h);

    // Film perforation sprockets (top & bottom)
    ctx.fillStyle = "#181b24";
    for (var sx = 14; sx < w - 14; sx += 32) {
      ctx.fillRect(sx, 8, 16, 12);
      ctx.fillRect(sx, h - 20, 16, 12);
    }

    // Inner 16:9 image viewport
    var vx = 18;
    var vy = 28;
    var vw = w - 36;
    var vh = h - 56;

    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();

    if (loadedImg) {
      try {
        var imgRatio = loadedImg.width / loadedImg.height;
        var boxRatio = vw / vh;
        var dw = vw, dh = vh, dx = vx, dy = vy;
        if (imgRatio > boxRatio) {
          dw = vh * imgRatio;
          dx = vx - (dw - vw) / 2;
        } else {
          dh = vw / imgRatio;
          dy = vy - (dh - vh) / 2;
        }
        ctx.drawImage(loadedImg, dx, dy, dw, dh);
        ctx.fillStyle = "rgba(5,5,8,0.62)";
        ctx.fillRect(vx, vy, vw, vh);
        var fw = vw, fh = vw / imgRatio;
        if (fh > vh) { fh = vh; fw = vh * imgRatio; }
        ctx.drawImage(loadedImg, vx + (vw - fw) / 2, vy + (vh - fh) / 2, fw, fh);
      } catch (err) {
        drawCinemaFallbackGradient(ctx, vx, vy, vw, vh, index);
      }
    } else {
      drawCinemaFallbackGradient(ctx, vx, vy, vw, vh, index);
    }

    // Dark vignette gradient over frame bottom for crisp metadata
    var grad = ctx.createLinearGradient(0, vy, 0, vy + vh);
    grad.addColorStop(0, "rgba(5,5,8,0.45)");
    grad.addColorStop(0.45, "rgba(5,5,8,0.08)");
    grad.addColorStop(1, "rgba(5,5,8,0.92)");
    ctx.fillStyle = grad;
    ctx.fillRect(vx, vy, vw, vh);

    // Top metadata bar
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "600 13px monospace";
    ctx.fillText("FRAME 0" + (index + 1) + " · " + String(proj[2] || "FILM").toUpperCase(), vx + 14, vy + 24);

    if (proj[4]) {
      ctx.fillStyle = "#e2b872";
      ctx.font = "600 13px monospace";
      ctx.fillText(String(proj[4]), vx + vw - 66, vy + 24);
    }

    // Bottom project title
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 22px sans-serif";
    var titleText = String(proj[0] || "Untitled Project").slice(0, 32);
    ctx.fillText(titleText, vx + 14, vy + vh - 20);

    ctx.restore();

    // Fine silver frame border
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(vx, vy, vw, vh);

    return c;
  }

  function drawCinemaFallbackGradient(ctx, x, y, w, h, idx) {
    var palettes = [
      ["#2c1015", "#090a10"],
      ["#1f170d", "#08090e"],
      ["#111a2c", "#07080c"],
      ["#0e2320", "#07090c"],
      ["#241427", "#08080c"],
      ["#26141a", "#08090c"]
    ];
    var p = palettes[idx % palettes.length];
    var g = ctx.createRadialGradient(x + w * 0.35, y + h * 0.35, 20, x + w * 0.5, y + h * 0.5, w * 0.75);
    g.addColorStop(0, p[0]);
    g.addColorStop(1, p[1]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Subtle film slate diagonal highlight
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w, y);
    ctx.stroke();
  }

  function rebuildFilmStrip(projects) {
    // Clean previous frames safely
    while (filmStripGroup.children.length > 0) {
      var child = filmStripGroup.children[0];
      filmStripGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material && child.material !== chromeMat) {
        if (child.material.map) child.material.map.dispose();
        child.material.dispose();
      }
    }
    stripFrames = [];

    var list = (projects && projects.length) ? projects.slice(0, isMobile ? 5 : 8) : [];
    if (!list.length) return;

    var count = list.length;
    var arcRadius = isMobile ? 4.4 : 5.8;
    var angleSpan = Math.min(Math.PI * 0.92, count * 0.36);
    stripRadius = arcRadius;

    // Celluloid curved carrier rails (top & bottom)
    var railPtsTop = [];
    var railPtsBot = [];
    var railSegs = 28;
    for (var r = 0; r <= railSegs; r++) {
      var t = (r / railSegs) - 0.5;
      var ang = t * (angleSpan + 0.25);
      var rx = Math.sin(ang) * arcRadius;
      var rz = Math.cos(ang) * arcRadius - arcRadius;
      var ry = Math.sin(t * Math.PI) * 0.35;
      railPtsTop.push(new THREE.Vector3(rx, ry + 0.72, rz));
      railPtsBot.push(new THREE.Vector3(rx, ry - 0.72, rz));
    }

    var topRail = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsTop), 32, 0.025, 6, false),
      chromeMat
    );
    var botRail = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsBot), 32, 0.025, 6, false),
      chromeMat
    );
    filmStripGroup.add(topRail, botRail);

    // Build curved/angled frame planes for each actual project
    var planeGeo = new THREE.PlaneGeometry(1.75, 1.1);

    list.forEach(function (proj, i) {
      var frac = count === 1 ? 0 : (i / (count - 1)) - 0.5;
      var ang = frac * angleSpan;
      var px = Math.sin(ang) * arcRadius;
      var pz = Math.cos(ang) * arcRadius - arcRadius;
      var py = Math.sin(frac * Math.PI) * 0.35;

      var slateCanvas = createProjectSlateCanvas(proj, i, null);
      var tex = new THREE.CanvasTexture(slateCanvas);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;

      var mat = new THREE.MeshStandardMaterial({
        map: tex,
        metalness: 0.18,
        roughness: 0.22,
        envMapIntensity: 0.95,
        side: THREE.DoubleSide
      });

      var frameMesh = new THREE.Mesh(planeGeo.clone(), mat);
      frameMesh.position.set(px, py, pz);
      frameMesh.rotation.y = ang;
      frameMesh.userData.projectIndex = i;

      filmStripGroup.add(frameMesh);
      stripFrames.push({
        mesh: frameMesh,
        mat: mat,
        basePos: frameMesh.position.clone(),
        baseRotY: ang,
        baseAng: ang,
        baseY: py,
        index: i
      });

      // Attempt safe CORS image load for real thumbnail inside 3D film strip
      var thumbUrl = proj[5] || "";
      if (!thumbUrl && proj[3]) {
        var yt = String(proj[3]).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?(?:.*&)?v=))([\w-]{11})/);
        if (yt) thumbUrl = "https://img.youtube.com/vi/" + yt[1] + "/hqdefault.jpg";
      }
      if (thumbUrl && thumbUrl.indexOf("drive.google.com") === -1) {
        var img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = (function (projItem, idx, frameMat, frameTex) {
          return function () {
            try {
              var updatedCanvas = createProjectSlateCanvas(projItem, idx, img);
              frameTex.image = updatedCanvas;
              frameTex.needsUpdate = true;
              frameMat.needsUpdate = true;
            } catch (e) {}
          };
        })(proj, i, mat, tex);
        img.src = thumbUrl;
      }
    });
  }

  filmStripGroup.position.set(0, -0.35, -3.5);
  filmStripGroup.scale.set(0.001, 0.001, 0.001);
  scene.add(filmStripGroup);

  /* ------------------------------------------------------------------------
     ASSET 4: ATMOSPHERIC CINEMA DUST & ANAMORPHIC LIGHT PARTICLES
     ------------------------------------------------------------------------ */
  var particleCount = isLowPower ? 140 : 320;
  var pGeo = new THREE.BufferGeometry();
  var pPositions = new Float32Array(particleCount * 3);
  for (var p = 0; p < particleCount; p++) {
    pPositions[p * 3] = (Math.random() - 0.5) * 24;
    pPositions[p * 3 + 1] = (Math.random() - 0.5) * 16;
    pPositions[p * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));

  var dustCanvas = document.createElement("canvas");
  dustCanvas.width = 32;
  dustCanvas.height = 32;
  var dctx = dustCanvas.getContext("2d");
  var dg = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  dg.addColorStop(0, "rgba(255,255,255,1)");
  dg.addColorStop(0.4, "rgba(220,230,255,0.45)");
  dg.addColorStop(1, "rgba(255,255,255,0)");
  dctx.fillStyle = dg;
  dctx.fillRect(0, 0, 32, 32);

  var pMat = new THREE.PointsMaterial({
    size: isMobile ? 0.085 : 0.075,
    map: new THREE.CanvasTexture(dustCanvas),
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  var dustPoints = new THREE.Points(pGeo, pMat);
  scene.add(dustPoints);

  var flareCv = document.createElement("canvas");
  flareCv.width = 256; flareCv.height = 8;
  var fctx = flareCv.getContext("2d");
  var fgr = fctx.createLinearGradient(0, 0, 256, 0);
  fgr.addColorStop(0, "rgba(140,190,255,0)");
  fgr.addColorStop(0.5, "rgba(200,225,255,1)");
  fgr.addColorStop(1, "rgba(140,190,255,0)");
  fctx.fillStyle = fgr; fctx.fillRect(0, 0, 256, 8);
  var flareMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(flareCv), transparent: true, opacity: 0,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
  });
  var flare = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.07), flareMat);
  flare.position.set(0, 0, -4);
  flare.renderOrder = 10;
  camera.add(flare);
  scene.add(camera);

  /* Click / hover the 3D film strip frames (empty page space only) */
  var raycaster = new THREE.Raycaster();
  var ndc = new THREE.Vector2();
  var cursorEl = document.getElementById("cinemaCursor");
  function emptySpace(t) {
    return !t || (t.matches && t.matches("html,body,main,section,.wrap,.work-head,.section-header"));
  }
  function frameAt(e) {
    if (isPaused || !stripFrames.length || filmStripGroup.scale.x < 0.4 || !emptySpace(e.target)) return -1;
    ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    var hits = raycaster.intersectObjects(stripFrames.map(function (f) { return f.mesh; }), false);
    return hits.length ? hits[0].object.userData.projectIndex : -1;
  }
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    var i = frameAt(e);
    hoverFrame = i;
    if (!cursorEl) return;
    if (i >= 0) {
      var sp = cursorEl.querySelector("span");
      if (sp) sp.textContent = "PLAY";
      cursorEl.classList.add("active");
      cursorOwned = true;
    } else if (cursorOwned) {
      cursorEl.classList.remove("active");
      cursorOwned = false;
    }
  }, { passive: true });
  window.addEventListener("click", function (e) {
    if (document.body.classList.contains("editing")) return;
    var i = frameAt(e);
    if (i >= 0 && pickCb) pickCb(i);
  });

  /* ------------------------------------------------------------------------
     SCROLL-DRIVEN CHOREOGRAPHY STATE (GSAP + SCROLLTRIGGER)
     ------------------------------------------------------------------------ */
  var targetState = {
    camX: 0,
    camY: 0.25,
    camZ: isMobile ? 10.6 : 8.4,
    lookX: 0,
    lookY: 0,
    lookZ: 0,

    lensX: isMobile ? 0 : 2.28,
    lensY: isMobile ? -1.18 : 0.14,
    lensZ: isMobile ? -1.35 : 0,
    lensRotX: 0.18,
    lensRotY: -0.52,
    lensRotZ: 0.06,
    lensScale: isMobile ? 0.62 : 1.0,
    lensExplode: 0,
    irisOpen: 0.45,

    reelX: isMobile ? 0 : -2.6,
    reelY: -0.9,
    reelZ: -4.2,
    reelScale: 0.001,
    reelRotY: 0.35,

    stripX: 0,
    stripY: -0.4,
    stripZ: -3.2,
    stripScale: 0.001,
    stripRotY: 0.2,

    accentIntensity: 2.2,
    tungstenIntensity: 1.5
  };

  var currentState = Object.assign({}, targetState);

  function initScrollChoreography() {
    if (!window.gsap || !window.ScrollTrigger || prefersReducedMotion) return;
    window.gsap.registerPlugin(window.ScrollTrigger);

    // Master continuous scrub timeline across the entire document
    var tl = window.gsap.timeline({
      scrollTrigger: {
        trigger: document.body,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6
      }
    });

    // Chapter 1 -> 2: Hero -> About (Exploded Optical View)
    tl.to(targetState, {
      camX: isMobile ? 0 : -0.45,
      camY: 0.1,
      camZ: isMobile ? 10.8 : 7.8,
      lensX: isMobile ? 0 : -1.85,
      lensY: isMobile ? 0.45 : 0.05,
      lensZ: 0.2,
      lensRotX: 0.24,
      lensRotY: 0.62,
      lensRotZ: -0.08,
      lensExplode: 1.0,
      irisOpen: 0.85,
      tungstenIntensity: 2.6,
      duration: 1.2,
      ease: "none"
    });

    // Chapter 2 -> 3: About -> Showreel (Lens opens wide, Dual Film Reels appear)
    tl.to(targetState, {
      camX: 0,
      camY: 0.15,
      camZ: isMobile ? 9.8 : 7.4,
      lensX: 0,
      lensY: 0.25,
      lensZ: 1.8,
      lensRotX: 0.0,
      lensRotY: 0.0,
      lensRotZ: 0.0,
      lensScale: isMobile ? 0.68 : 0.88,
      lensExplode: 0.18,
      irisOpen: 1.0,
      reelX: isMobile ? 0 : 2.1,
      reelY: isMobile ? -1.4 : -0.2,
      reelZ: -1.8,
      reelScale: isMobile ? 0.48 : 0.72,
      reelRotY: -0.42,
      accentIntensity: 3.1,
      duration: 1.1,
      ease: "none"
    });

    // Chapter 3 -> 4: Showreel -> Selected Works (3D Film Strip sweeps into frame)
    tl.to(targetState, {
      camX: 0,
      camY: 0.2,
      camZ: isMobile ? 10.2 : 8.2,
      lensX: isMobile ? -1.5 : -3.4,
      lensY: 1.4,
      lensZ: -3.2,
      lensScale: 0.42,
      lensExplode: 0,
      irisOpen: 0.35,
      reelX: isMobile ? 1.4 : 3.2,
      reelY: 1.35,
      reelZ: -3.4,
      reelScale: isMobile ? 0.35 : 0.48,
      stripX: 0,
      stripY: isMobile ? 0.15 : 0.15,
      stripZ: isMobile ? -0.6 : 0.45,
      stripScale: isMobile ? 0.62 : 0.96,
      stripRotY: -0.18,
      duration: 1.4,
      ease: "none"
    });

    // Chapter 4 -> 5: Selected Works -> Services & Process (Reels & Lens frame craft)
    tl.to(targetState, {
      camX: 0.3,
      camY: 0.05,
      camZ: isMobile ? 10.4 : 8.1,
      stripY: -2.2,
      stripZ: -4.2,
      stripScale: 0.28,
      stripRotY: 0.55,
      reelX: isMobile ? 0 : -2.25,
      reelY: isMobile ? 0.8 : 0.1,
      reelZ: -0.6,
      reelScale: isMobile ? 0.55 : 0.84,
      reelRotY: 0.38,
      lensX: isMobile ? 0.8 : 2.6,
      lensY: -0.8,
      lensZ: -1.6,
      lensRotY: -0.85,
      lensScale: isMobile ? 0.52 : 0.72,
      duration: 1.3,
      ease: "none"
    });

    // Chapter 5 -> 6: Contact (Iconic Silhouette Resting Frame)
    tl.to(targetState, {
      camX: 0,
      camY: 0.0,
      camZ: isMobile ? 10.5 : 8.5,
      lensX: isMobile ? 0 : 2.15,
      lensY: isMobile ? 1.15 : -0.1,
      lensZ: -0.4,
      lensRotX: 0.15,
      lensRotY: -0.46,
      lensScale: isMobile ? 0.62 : 0.92,
      irisOpen: 0.55,
      reelX: isMobile ? -1.1 : -2.7,
      reelY: -0.85,
      reelZ: -2.4,
      reelScale: isMobile ? 0.36 : 0.54,
      stripScale: 0.001,
      accentIntensity: 2.0,
      tungstenIntensity: 1.9,
      duration: 1.2,
      ease: "none"
    });
  }

  /* ------------------------------------------------------------------------
     MOUSE PARALLAX & SCROLL VELOCITY TRACKING
     ------------------------------------------------------------------------ */
  var pointerX = 0, pointerY = 0;
  var smoothPointerX = 0, smoothPointerY = 0;
  var lastScrollY = window.scrollY || 0;
  var scrollVelocity = 0;

  window.addEventListener("pointermove", function (e) {
    pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
    pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  window.addEventListener("scroll", function () {
    var curY = window.scrollY || 0;
    scrollVelocity += (curY - lastScrollY) * 0.0018;
    lastScrollY = curY;
  }, { passive: true });

  /* ------------------------------------------------------------------------
     RENDER LOOP
     ------------------------------------------------------------------------ */
  var clock = new THREE.Clock();
  var isPaused = false;
  var isLightTheme = false;
  var activeBgTarget = darkBg.clone();

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function animate() {
    requestAnimationFrame(animate);
    if (isPaused || document.hidden) return;

    var dt = Math.min(clock.getDelta(), 0.05);
    var elapsed = clock.getElapsedTime();
    frameAcc += dt; frameN++;
    if (frameN >= 90) {
      if (frameAcc / frameN > 0.03 && dprCap > 1) {
        dprCap = Math.max(1, dprCap - 0.25);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
        renderer.setSize(window.innerWidth, window.innerHeight);
      }
      frameAcc = 0; frameN = 0;
    }
    var damp = prefersReducedMotion ? 0.18 : 1 - Math.exp(-4.2 * dt);

    // Smooth pointer parallax
    smoothPointerX = lerp(smoothPointerX, prefersReducedMotion ? 0 : pointerX, damp);
    smoothPointerY = lerp(smoothPointerY, prefersReducedMotion ? 0 : pointerY, damp);

    // Decay scroll velocity
    scrollVelocity *= Math.exp(-4.5 * dt);

    // Smoothly interpolate all scene choreography properties
    for (var key in targetState) {
      currentState[key] = lerp(currentState[key], targetState[key], damp);
    }

    // Background & fog theme interpolation
    scene.background.lerp(activeBgTarget, 0.08);
    scene.fog.color.copy(scene.background);

    // Camera with subtle breathing + pointer parallax
    camera.position.set(
      currentState.camX + smoothPointerX * 0.35,
      currentState.camY - smoothPointerY * 0.24,
      currentState.camZ
    );
    camera.lookAt(currentState.lookX, currentState.lookY, currentState.lookZ);

    // Animate Camera Lens
    lensGroup.position.set(
      currentState.lensX + smoothPointerX * 0.12,
      currentState.lensY + Math.sin(elapsed * 0.85) * 0.08 - smoothPointerY * 0.08,
      currentState.lensZ
    );
    lensGroup.rotation.set(
      currentState.lensRotX + smoothPointerY * 0.14,
      currentState.lensRotY + smoothPointerX * 0.18 + Math.sin(elapsed * 0.45) * 0.06,
      currentState.lensRotZ
    );
    lensGroup.scale.setScalar(currentState.lensScale);

    // Apply exploded optical spacing along Z axis
    for (var s = 0; s < lensSubParts.length; s++) {
      var part = lensSubParts[s];
      part.mesh.position.z = part.baseZ + part.explode * currentState.lensExplode;
    }

    // Animate Iris Aperture Blades
    var irisAngleOffset = (1 - currentState.irisOpen) * 0.48 + Math.sin(elapsed * 1.1) * 0.03;
    for (var b = 0; b < irisBlades.length; b++) {
      irisBlades[b].pivot.rotation.z = irisBlades[b].baseRot - irisAngleOffset;
    }

    // Animate Dual 35mm Film Reels
    reelGroup.position.set(currentState.reelX, currentState.reelY + Math.cos(elapsed * 0.7) * 0.07, currentState.reelZ);
    reelGroup.rotation.y = currentState.reelRotY + smoothPointerX * 0.15;
    reelGroup.scale.setScalar(currentState.reelScale);
    var reelSpin = dt * 0.55 + scrollVelocity * 1.2;
    if (reelLeft) reelLeft.rotation.z -= reelSpin;
    if (reelRight) reelRight.rotation.z -= reelSpin * 1.24;

    var wk = document.getElementById("work");
    if (wk) {
      var wr = wk.getBoundingClientRect();
      var wp = Math.min(1, Math.max(0, (window.innerHeight - wr.top) / (wr.height + window.innerHeight)));
      stripTravel = lerp(stripTravel, prefersReducedMotion ? 0 : (0.5 - wp) * 0.8, damp);
    }
    flareMat.opacity = isLightTheme ? 0 : Math.min(0.85, 0.05 + Math.abs(scrollVelocity) * 2.2);
    flare.position.y = currentState.lensY * 0.3;

    // Animate 3D Curved Film Strip displaying actual projects
    filmStripGroup.position.set(currentState.stripX, currentState.stripY, currentState.stripZ);
    filmStripGroup.rotation.y = currentState.stripRotY + Math.sin(elapsed * 0.35) * 0.08 + smoothPointerX * 0.12;
    filmStripGroup.scale.setScalar(currentState.stripScale);

    for (var f = 0; f < stripFrames.length; f++) {
      var fr = stripFrames[f];
      var isHighlighted = (f === highlightedProjectIdx || f === hoverFrame);
      var sa = fr.baseAng + stripTravel;
      var targetScale = isHighlighted ? 1.14 : 1.0;
      fr.mesh.position.x = Math.sin(sa) * stripRadius;
      fr.mesh.position.y = fr.baseY;
      fr.mesh.position.z = lerp(fr.mesh.position.z, Math.cos(sa) * stripRadius - stripRadius + (isHighlighted ? 0.55 : 0), 0.18);
      fr.mesh.rotation.y = sa;
      fr.mesh.scale.setScalar(lerp(fr.mesh.scale.x, targetScale, 0.12));
      fr.mat.emissive.setHex(isHighlighted ? 0x241312 : 0x000000);
    }

    // Dust motes gentle drift
    dustPoints.rotation.y = elapsed * 0.018;
    dustPoints.position.y = Math.sin(elapsed * 0.25) * 0.25;

    // Dynamic lights
    cinemaAccentLight.intensity = currentState.accentIntensity;
    tungstenLight.intensity = currentState.tungstenIntensity;

    renderer.render(scene, camera);
  }

  /* ------------------------------------------------------------------------
     RESIZE HANDLER
     ------------------------------------------------------------------------ */
  window.addEventListener("resize", function () {
    isMobile = window.innerWidth < 768;
    if ((window.scrollY || 0) < 40) {
      targetState.lensX = isMobile ? 0 : 2.28;
      targetState.lensY = isMobile ? -1.18 : 0.14;
      targetState.lensZ = isMobile ? -1.35 : 0;
      targetState.lensScale = isMobile ? 0.62 : 1.0;
      targetState.camZ = isMobile ? 10.6 : 8.4;
    }
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.min(dprCap, isMobile ? 1.5 : 2)));
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (window.ScrollTrigger) {
      window.ScrollTrigger.refresh();
    }
  });

  /* ------------------------------------------------------------------------
     PUBLIC API FOR APP.JS
     ------------------------------------------------------------------------ */
  window.CinemaStage = {
    updateProjects: function (projects) {
      stripProjectsCache = projects || [];
      clearTimeout(stripTimer);
      stripTimer = setTimeout(function () { rebuildFilmStrip(stripProjectsCache); }, 180);
    },
    highlightProject: function (idx) {
      highlightedProjectIdx = typeof idx === "number" ? idx : -1;
    },
    setTheme: function (light) {
      isLightTheme = !!light;
      activeBgTarget = isLightTheme ? lightBg : darkBg;
      pMat.opacity = isLightTheme ? 0.18 : 0.52;
    },
    setPaused: function (paused) {
      isPaused = !!paused;
    },
    onPick: function (cb) { pickCb = cb; }
  };

  initScrollChoreography();
  animate();
})();
