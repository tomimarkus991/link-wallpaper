// Link wanders the desktop with his panda, leaving paw prints, and now and then does something:
// zoomies with an "Auh!", drops the panda and runs off, chases a thrown ball, or finds a stick.
// Add ?action=ball|stick|drop|zoomies to the URL to see one action over and over (for testing in a browser).
(() => {
  const $ = (id) => document.getElementById(id);
  const linkEl = $("link");
  const flip = linkEl.querySelector(".flip");
  const dog = linkEl.querySelector(".link-dog");
  const bubble = $("bubble");
  const menu = $("menu");
  const pandaEl = $("panda");
  const ballEl = $("ball");
  const stickEl = $("stick");
  const printsEl = $("prints");
  const backdrop = $("backdrop");

  /** Width / height of Link's drawing, and where his mouth is (fractions of the drawing, facing right). */
  const LINK_ASPECT = 100 / 77.3;
  const MOUTH = { dx: 0.42, top: 0.39 };
  /** Where his paws touch the ground, as fractions of his width from his centre (facing right). */
  const PAWS = { front: 0.14, back: -0.24 };
  /** Paces in his own body lengths per second. */
  const WALK = 1.14;
  const TROT = 1.0;
  const RUN = 2.52;
  /** How long a paw print stays before it has faded out. */
  const PRINT_LIFE_S = 16;
  const MAX_PRINTS = 400;
  /** Keep clear of the Windows taskbar at the bottom. */
  const TASKBAR = 64;

  const params = new URLSearchParams(location.search);
  const demo = params.get("action");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const easeOut = (t) => 1 - (1 - t) ** 3;
  const easeIn = (t) => t * t;

  /** Runs `fn(progress)` every frame for `ms` milliseconds. */
  const tween = async (ms, fn, ease = (t) => t) => {
    const start = performance.now();
    for (;;) {
      const t = Math.min(1, (performance.now() - start) / ms);
      fn(ease(t));
      if (t >= 1) return;
      await frame();
    }
  };

  // ---------- Sizes ----------

  let W = 0;
  let H = 0;
  let size = { h: 0, w: 0, panda: 0, ball: 0, stick: 0 };
  const measure = () => {
    W = innerWidth;
    H = innerHeight;
    const h = Math.round(Math.max(90, Math.min(170, H * 0.15)));
    size = { h, w: Math.round(h * LINK_ASPECT), panda: Math.round(h * 0.4), ball: Math.round(h * 0.17), stick: Math.round(h * 0.65) };
    linkEl.style.width = `${size.w}px`;
    linkEl.style.height = `${size.h}px`;
    ballEl.style.width = ballEl.style.height = `${size.ball}px`;
    stickEl.style.width = `${size.stick}px`;
    stickEl.style.height = `${(size.stick * 14) / 60}px`;
    pandaEl.style.width = pandaEl.style.height = `${size.panda}px`;
    linkEl.style.setProperty("--bubble-size", `${Math.round(size.h * 0.17)}px`);
  };

  const bounds = () => ({
    left: size.w / 2 + 12,
    right: W - size.w / 2 - 12,
    top: Math.max(size.h + 40, H * 0.2),
    bottom: H - TASKBAR,
  });
  const clamp = (p) => {
    const b = bounds();
    return { x: Math.min(b.right, Math.max(b.left, p.x)), y: Math.min(b.bottom, Math.max(b.top, p.y)) };
  };

  // ---------- Placing things ----------

  /** Places an element by its bottom centre. */
  const place = (el, x, y, w, h, extra = "") => {
    el.style.transform = `translate(${x - w / 2}px, ${y - h}px) ${extra}`;
  };

  /** `lift` is how high he is off the ground (jumping). */
  const link = { x: 0, y: 0, face: 1, lift: 0 };
  const render = () => {
    place(linkEl, link.x, link.y - link.lift, size.w, size.h);
    // Further down the screen draws in front.
    linkEl.style.zIndex = String(Math.round(link.y));
  };
  const setFace = (dir) => {
    link.face = dir;
    flip.style.transform = `scaleX(${dir})`;
    linkEl.style.setProperty("--bubble-dx", `${dir * size.w * 0.28}px`);
  };
  const setGait = (gait) => {
    dog.dataset.gait = gait;
  };
  /** What is in his mouth: "panda", "ball", "stick" or nothing. */
  let holding = "panda";
  const hold = (thing) => {
    holding = thing;
    dog.toggleAttribute("data-carrying", thing === "panda");
    dog.dataset.holding = thing === "ball" || thing === "stick" ? thing : "";
  };
  const mouthPoint = () => ({
    x: link.x + link.face * MOUTH.dx * size.w,
    y: link.y - size.h * (1 - MOUTH.top),
  });

  const say = async (text, ms = 1100) => {
    bubble.textContent = text;
    bubble.toggleAttribute("data-show", true);
    await wait(ms);
    bubble.toggleAttribute("data-show", false);
  };

  // ---------- Paw prints ----------

  const PAW_SVG =
    '<svg viewBox="0 0 14 16"><ellipse cx="7" cy="11" rx="4" ry="3.6"/><ellipse cx="2.2" cy="6.4" rx="1.6" ry="2"/><ellipse cx="5.4" cy="3.4" rx="1.6" ry="2.1"/><ellipse cx="8.6" cy="3.4" rx="1.6" ry="2.1"/><ellipse cx="11.8" cy="6.4" rx="1.6" ry="2"/></svg>';
  let step = 0;
  /** Leaves one print under the next paw in the gait, its toes pointing the way he walks. */
  const stamp = (ux, uy) => {
    const front = step % 2 === 0;
    const near = step % 4 < 2;
    step++;
    const along = (front ? PAWS.front : PAWS.back) * size.w * link.face;
    const side = near ? 4 : -4;
    const x = link.x + along - uy * side;
    const y = link.y - 3 + ux * side;
    const angle = (Math.atan2(uy, ux) * 180) / Math.PI + 90;
    const print = document.createElement("span");
    print.className = "print";
    print.innerHTML = PAW_SVG;
    const scale = size.h / 130;
    print.style.transform = `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale})`;
    print.style.setProperty("--life", `${PRINT_LIFE_S}s`);
    print.addEventListener("animationend", () => print.remove());
    printsEl.append(print);
    if (printsEl.childElementCount > MAX_PRINTS) printsEl.firstElementChild.remove();
  };

  // ---------- Moving ----------

  /**
   * Walks or runs toward `target` (a point, or a function returning one each frame) at `pace`, leaving prints.
   * Resolves on arrival, or as soon as `until()` is true (he waits standing at the target for it).
   */
  const move = async (target, pace, { until, free = false } = {}) => {
    const get = typeof target === "function" ? target : () => target;
    const gait = pace <= WALK ? "walk" : "run";
    setGait(gait);
    const stride = size.w * (gait === "walk" ? 0.2 : 0.42);
    let travelled = 0;
    let last = performance.now();
    for (;;) {
      if (until?.() || (calm && attention)) break;
      await frame();
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const raw = get();
      const t = free ? raw : clamp(raw);
      const dx = t.x - link.x;
      const dy = t.y - link.y;
      const d = Math.hypot(dx, dy);
      const v = size.w * pace * dt;
      if (Math.abs(dx) > size.w * 0.15) setFace(Math.sign(dx));
      if (d <= v) {
        link.x = t.x;
        link.y = t.y;
        render();
        if (!until) break;
        setGait("stand");
        continue;
      }
      setGait(gait);
      link.x += (dx / d) * v;
      link.y += (dy / d) * v;
      travelled += v;
      if (travelled >= stride) {
        travelled = 0;
        stamp(dx / d, dy / d);
      }
      render();
    }
    setGait("stand");
  };

  /** Somewhere new to amble to: mostly sideways, since he is drawn from the side. */
  const wanderTarget = () => {
    const b = bounds();
    const dir = link.x < b.left + W * 0.25 ? 1 : link.x > b.right - W * 0.25 ? -1 : pick([1, -1]);
    const dx = dir * rand(0.15, 0.45) * W;
    const dy = rand(-0.35, 0.35) * Math.abs(dx);
    return clamp({ x: link.x + dx, y: link.y + dy });
  };

  /** Where to stand so his mouth is over `point`, approaching from the side he is on. */
  const reachFor = (point) => {
    const dir = Math.sign(point.x - link.x) || link.face;
    return { x: point.x - dir * MOUTH.dx * size.w, y: point.y };
  };

  // ---------- The panda ----------

  let pandaAt = null;
  const placePanda = (x, y, extra = "") => place(pandaEl, x, y, size.panda, size.panda, extra);

  /** Drops the panda from his mouth onto the ground in front of him. */
  const dropPanda = async () => {
    if (holding !== "panda") return;
    setGait("stand");
    const from = mouthPoint();
    const ground = { x: from.x, y: link.y + 2 };
    hold(null);
    pandaEl.style.display = "block";
    pandaEl.style.zIndex = String(Math.round(ground.y));
    const startY = from.y + size.panda / 2;
    const tilt = -link.face * 14;
    await tween(550, (t) => placePanda(ground.x, startY + (ground.y - startY) * t, `rotate(${tilt * (1 - t)}deg)`), easeIn);
    await tween(300, (t) => placePanda(ground.x, ground.y, `scale(${1 + 0.08 * Math.sin(t * Math.PI)}, ${1 - 0.08 * Math.sin(t * Math.PI)})`));
    pandaAt = ground;
  };

  /**
   * Where to place the ground panda (bottom centre, scale) so it sits exactly on the panda in his mouth.
   * Both are the same drawing: panda.svg's viewBox is -16 -15 32 47, and in Link's drawing the carried
   * panda is at translate(94 27) scale(0.56) in a viewBox that starts at 2 -3 and is 100 wide.
   */
  const carriedPanda = () => {
    const unit = size.w / 100;
    const origin = {
      x: link.x + link.face * ((94 - 2) * unit - size.w / 2),
      y: link.y - link.lift - size.h + (27 + 3) * unit,
    };
    const P = size.panda;
    const scale = (0.56 * unit) / (P / 47);
    return { x: origin.x, y: origin.y + P / 2 - scale * P * (15 / 47 - 1 / 2), scale };
  };

  /** Goes back to the panda and picks it up again. */
  const fetchPanda = async (pace = WALK) => {
    if (!pandaAt) return;
    await move(reachFor(pandaAt), pace);
    setFace(Math.sign(pandaAt.x - link.x) || link.face);
    // Head down to grab it, then he lifts it back into his mouth: the drop played in reverse.
    pose("crouch");
    await wait(300);
    pose(null);
    const from = pandaAt;
    const to = carriedPanda();
    pandaEl.style.zIndex = String(Math.round(link.y) + 1);
    await tween(
      450,
      (t) => placePanda(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, `scale(${1 + (to.scale - 1) * t})`),
      easeOut,
    );
    pandaEl.style.display = "none";
    pandaAt = null;
    hold("panda");
    await wait(300);
  };

  // ---------- Actions ----------

  const zoomies = async () => {
    for (let i = 0, n = Math.round(rand(3, 5)); i < n; i++) await move(wanderTarget(), RUN);
    await say("Auh!", 1200);
  };

  /** Drops the panda, bolts off screen, and comes back for it. */
  const dropAndRun = async () => {
    await dropPanda();
    await wait(400);
    const away = link.x < W / 2 ? -1 : 1;
    await move({ x: away < 0 ? -size.w : W + size.w, y: link.y }, RUN, { free: true });
    await wait(rand(2000, 4000));
    await move({ x: away < 0 ? size.w : W - size.w, y: link.y }, RUN, { free: true });
    await fetchPanda(TROT);
  };

  /** A ball flies over his head; he chases it and catches it, plays with it, then goes back to the panda. */
  const ball = async () => {
    await dropPanda();
    const b = bounds();
    // Thrown from behind him toward the side with more room.
    const dir = link.x < W / 2 ? 1 : -1;
    const land = clamp({ x: link.x + dir * rand(0.3, 0.42) * W, y: link.y + rand(-0.06, 0.06) * H });
    const start = { x: dir > 0 ? -40 : W + 40, y: link.y - size.h * 1.8 };
    const arc = H * 0.22;
    // The ball's path over time: the throw, two bounces, then a roll.
    const legs = [
      { ms: 1500, from: start, to: land, lift: arc },
      { ms: 520, from: land, to: { x: land.x + dir * W * 0.06, y: land.y }, lift: size.h * 0.6 },
      { ms: 320, from: null, to: { x: land.x + dir * W * 0.09, y: land.y }, lift: size.h * 0.22 },
      { ms: 700, from: null, to: { x: land.x + dir * W * 0.11, y: land.y }, lift: 0, roll: true },
    ];
    for (let i = 1; i < legs.length; i++) legs[i].from = legs[i - 1].to;
    let ballPos = { x: start.x, y: start.y, lift: 0 };
    let caught = false;
    let spin = 0;

    ballEl.style.display = "block";
    ballEl.classList.remove("fading");
    const fly = (async () => {
      for (const leg of legs) {
        if (caught) return;
        const fromY = leg.from.y;
        await tween(leg.ms, (t) => {
          if (caught) return;
          const e = leg.roll ? easeOut(t) : t;
          const x = leg.from.x + (leg.to.x - leg.from.x) * e;
          const groundY = fromY + (leg.to.y - fromY) * e;
          const lift = leg.lift * 4 * t * (1 - t);
          spin += dir * (leg.roll ? 6 * (1 - t) : 9);
          ballPos = { x, y: groundY, lift };
          ballEl.style.zIndex = String(Math.round(groundY) + 1);
          place(ballEl, x, groundY - lift, size.ball, size.ball, `rotate(${spin}deg)`);
        });
      }
    })();

    // He watches it sail over, then gives chase.
    setFace(-dir);
    while (!caught && Math.sign(ballPos.x - link.x) !== dir) await frame();
    setFace(dir);
    void say("!", 700);
    await wait(250);
    const mouthHeight = size.h * (1 - MOUTH.top);
    await move(() => reachFor(ballPos), RUN, {
      until: () => {
        const m = mouthPoint();
        const near = Math.abs(m.x - ballPos.x) < size.ball * 1.4 && Math.abs(link.y - ballPos.y) < size.h * 0.3;
        // Low enough to grab: a bounce he can snap out of the air, or a ball on the ground.
        return near && ballPos.lift < mouthHeight;
      },
    });
    caught = true;
    await fly;
    ballEl.style.display = "none";
    hold("ball");
    await wait(300);

    // Proud laps with the ball, then he lets it go.
    await move(wanderTarget(), TROT);
    await move(wanderTarget(), TROT);
    const m = mouthPoint();
    hold(null);
    ballEl.style.display = "block";
    const roll = link.face * size.w * 0.5;
    await tween(700, (t) => {
      const lift = size.h * 0.3 * Math.abs(Math.sin(t * Math.PI * 1.5)) * (1 - t);
      place(ballEl, m.x + roll * easeOut(t), link.y - lift, size.ball, size.ball, `rotate(${link.face * t * 360}deg)`);
    });
    setTimeout(() => ballEl.classList.add("fading"), 4000);
    setTimeout(() => {
      ballEl.style.display = "none";
      ballEl.classList.remove("fading");
    }, 5300);
    await wait(500);
    await fetchPanda();
  };

  /** He spots a stick, puts the panda down, grabs the stick and prances about with it. */
  const stick = async () => {
    const dir = link.x < W / 2 ? 1 : -1;
    const at = clamp({ x: link.x + dir * rand(0.25, 0.4) * W, y: link.y + rand(-0.08, 0.08) * H });
    stickEl.style.display = "block";
    stickEl.classList.remove("fading");
    stickEl.style.zIndex = String(Math.round(at.y));
    const stickH = (size.stick * 14) / 60;
    await tween(400, (t) => {
      stickEl.style.opacity = String(t);
      place(stickEl, at.x, at.y, size.stick, stickH);
    });
    setGait("stand");
    setFace(dir);
    await say("!", 800);
    await dropPanda();
    await move(reachFor(at), RUN);
    setFace(Math.sign(at.x - link.x) || link.face);
    await wait(300);
    stickEl.style.display = "none";
    hold("stick");
    await wait(400);
    for (let i = 0; i < 3; i++) await move(wanderTarget(), i === 1 ? RUN : TROT);
    // Lays it down and leaves it.
    const m = mouthPoint();
    hold(null);
    stickEl.style.display = "block";
    stickEl.style.zIndex = String(Math.round(link.y));
    place(stickEl, m.x, link.y, size.stick, stickH);
    setTimeout(() => stickEl.classList.add("fading"), 3000);
    setTimeout(() => {
      stickEl.style.display = "none";
      stickEl.classList.remove("fading");
    }, 4300);
    await wait(500);
    await fetchPanda();
  };

  const ACTIONS = { zoomies, drop: dropAndRun, ball, stick };

  // ---------- Tricks (click Link) ----------

  const pose = (name) => {
    if (name) dog.dataset.pose = name;
    else delete dog.dataset.pose;
  };

  const sit = async () => {
    pose("sit");
    await wait(rand(3000, 5000));
    pose(null);
    await wait(400);
  };

  const jump = async () => {
    pose("crouch");
    await wait(180);
    pose("jump");
    const height = size.h * 0.6;
    await tween(600, (t) => {
      link.lift = height * 4 * t * (1 - t);
      render();
    });
    link.lift = 0;
    render();
    pose("crouch");
    await wait(160);
    pose(null);
    await wait(350);
  };

  /** Rolls onto his back and shows his belly, paws paddling in the air. */
  const belly = async () => {
    pose("belly");
    await wait(rand(3000, 5000));
    pose(null);
    await wait(400);
  };

  /** The tricks in his speech-bubble menu, in order. Add more here. */
  const TRICKS = [
    { label: "Sit", run: sit },
    { label: "Jump", run: jump },
    { label: "Show me your balls", run: belly },
  ];

  /** She clicked him: he finishes what he is doing (unless he is only wandering), then asks what to do. */
  let attention = false;
  /** True while he is only wandering or idling, so a click can interrupt him. */
  let calm = false;
  let menuOpen = false;
  let menuClosedAt = 0;
  linkEl.addEventListener("click", () => {
    if (menuOpen || performance.now() - menuClosedAt < 400) return;
    attention = true;
  });

  /** Waits `ms`, or less if she clicks him. */
  const idle = async (ms) => {
    const end = performance.now() + ms;
    while (performance.now() < end && !attention) await wait(100);
  };

  /** Shows the trick menu; resolves with the chosen trick, or null after 5 s or a click elsewhere. */
  const askForTrick = () =>
    new Promise((resolve) => {
      menuOpen = true;
      bubble.toggleAttribute("data-show", false);
      const close = (trick) => {
        clearTimeout(timer);
        document.removeEventListener("pointerdown", outside);
        menu.toggleAttribute("data-show", false);
        menuOpen = false;
        menuClosedAt = performance.now();
        resolve(trick);
      };
      const outside = (event) => {
        if (!menu.contains(event.target)) close(null);
      };
      menu.replaceChildren(
        ...TRICKS.map((trick) => {
          const button = document.createElement("button");
          button.type = "button";
          button.role = "menuitem";
          button.textContent = trick.label;
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            close(trick);
          });
          return button;
        }),
      );
      menu.toggleAttribute("data-show", true);
      const timer = setTimeout(() => close(null), 5000);
      setTimeout(() => document.addEventListener("pointerdown", outside), 0);
    });

  const attend = async () => {
    if (!attention) return;
    setGait("stand");
    const trick = await askForTrick();
    attention = false;
    if (trick) await trick.run();
  };

  // ---------- His day ----------

  const life = async () => {
    await wait(800);
    for (;;) {
      if (demo && ACTIONS[demo]) {
        await move(wanderTarget(), WALK);
        await wait(1000);
        await ACTIONS[demo]();
        await attend();
        continue;
      }
      // Wander about for 20-40 s, then do something.
      const until = performance.now() + rand(20000, 40000);
      while (performance.now() < until) {
        calm = true;
        await move(wanderTarget(), WALK);
        setGait("stand");
        await idle(rand(600, 3500));
        calm = false;
        await attend();
      }
      await pick(Object.values(ACTIONS))();
      await attend();
      calm = true;
      await idle(rand(800, 2000));
      calm = false;
      await attend();
    }
  };

  // ---------- Lively ----------

  /** Her own picture, from the "Background" picker in Lively's settings (a path relative to this page). */
  const setBackground = (value) => {
    if (!value) {
      backdrop.style.backgroundImage = "";
      return;
    }
    let path = String(value).replace(/\\/g, "/");
    if (/^[a-z]:\//i.test(path)) path = `file:///${path}`;
    else if (!path.includes("/")) path = `backgrounds/${path}`;
    backdrop.style.backgroundImage = `url("${encodeURI(path)}")`;
  };
  window.livelyPropertyListener = (name, value) => {
    if (name === "background") setBackground(value);
  };
  if (params.get("bg")) setBackground(params.get("bg"));

  // ---------- Start ----------

  measure();
  link.x = W * rand(0.3, 0.7);
  link.y = clamp({ x: 0, y: H * 0.75 }).y;
  setFace(pick([1, -1]));
  hold("panda");
  setGait("stand");
  render();
  addEventListener("resize", () => {
    measure();
    Object.assign(link, clamp(link));
    setFace(link.face);
    render();
  });
  if (!reduced) void life();
})();
