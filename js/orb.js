
/* =========================================
   کره سایبری سه‌بعدی
   چرخش، ذرات پلاسما، حلقه‌های HUD و واکنش به موس
========================================= */

(() => {
  const canvas = document.getElementById('orb');

  if (!canvas) return;

  const ctx = canvas.getContext('2d');

  if (!ctx) return;

  /* تنظیمات اصلی */
  const SIZE = 760;
  const CX = SIZE / 2;
  const CY = SIZE / 2 - 6;
  const RADIUS = 190;

  const SPEED = 0.2;

  const GREEN = '57,255,136';
  const CYAN = '0,229,255';
  const MAGENTA = '255,60,200';

  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  const pixelRatio = Math.min(
    window.devicePixelRatio || 1,
    2
  );

  canvas.width = SIZE * pixelRatio;
  canvas.height = SIZE * pixelRatio;

  ctx.setTransform(
    pixelRatio,
    0,
    0,
    pixelRatio,
    0,
    0
  );

  /* متغیرهای چرخش */
  let cosTilt = 1;
  let sinTilt = 0;

  let mouseX = 0;
  let mouseY = 0;

  let targetX = 0;
  let targetY = 0;

  /* توابع ریاضی */
  const random = (min, max) =>
    min + Math.random() * (max - min);

  const normalize = vector => {
    const magnitude = Math.hypot(...vector);

    return vector.map(value => value / magnitude);
  };

  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];

  /* چرخش نقاط در فضای سه‌بعدی */
  const rotate = (point, yaw) => {
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);

    const X =
      point[0] * cosYaw +
      point[2] * sinYaw;

    const Z =
      -point[0] * sinYaw +
      point[2] * cosYaw;

    const Y = point[1];

    return [
      X,
      Y * cosTilt - Z * sinTilt,
      Y * sinTilt + Z * cosTilt
    ];
  };

  /* تبدیل مختصات سه‌بعدی به دوبعدی */
  const project = (point, scale = RADIUS) => [
    CX + point[0] * scale,
    CY + point[1] * scale
  ];

  /* ساخت دایره‌های هندسی */
  const createCircle = (count, callback) =>
    Array.from(
      { length: count + 1 },
      (_, index) =>
        callback(index / count * Math.PI * 2)
    );

  /* ساخت شبکه هندسی کره */
  const mesh = [];

  for (let latitude = -75; latitude <= 75; latitude += 25) {
    const angle = latitude * Math.PI / 180;

    mesh.push(
      createCircle(
        80,
        t => [
          Math.cos(angle) * Math.cos(t),
          Math.sin(angle),
          Math.cos(angle) * Math.sin(t)
        ]
      )
    );
  }

  for (let longitude = 0; longitude < 180; longitude += 22.5) {
    const angle = longitude * Math.PI / 180;

    mesh.push(
      createCircle(
        80,
        p => [
          Math.cos(p) * Math.cos(angle),
          Math.sin(p),
          Math.cos(p) * Math.sin(angle)
        ]
      )
    );
  }

  /* ایجاد ذرات پلاسما */
  const swarm = Array.from(
    { length: 95 },
    () => {
      const axis = normalize([
        random(-1, 1),
        random(-1, 1),
        random(-1, 1)
      ]);

      let direction = normalize([
        random(-1, 1),
        random(-1, 1),
        random(-1, 1)
      ]);

      const dot =
        direction[0] * axis[0] +
        direction[1] * axis[1] +
        direction[2] * axis[2];

      direction = normalize(
        direction.map(
          (value, index) =>
            value - dot * axis[index]
        )
      );

      return {
        u: direction,
        v: cross(axis, direction),
        radius: random(0.22, 0.78),
        speed:
          random(0.5, 1.5) *
          (Math.random() < 0.5 ? -1 : 1),
        phase: random(0, 6.28)
      };
    }
  );

  /* حلقه‌های رابط کاربری فضایی */
  const rings = [
    {
      radius: 1.32,
      tilt: 0.5,
      spin: 0.35,
      dash: 9,
      gap: 5,
      alpha: 0.55,
      satellites: 3
    },
    {
      radius: 1.6,
      tilt: -0.3,
      spin: -0.22,
      ticks: true,
      alpha: 0.45
    }
  ];

  /* مختصات حلقه‌ها */
  const ringPoint = (radius, tilt, angle) => {
    const X = Math.cos(angle) * radius;
    const Z = Math.sin(angle) * radius;

    return [
      X * Math.cos(tilt),
      X * Math.sin(tilt),
      Z
    ];
  };

  /* رسم حلقه‌های HUD */
  function drawHUD(time, yaw, front) {
    for (const ring of rings) {
      const shift = time / 1000 * ring.spin;

      if (ring.ticks) {
        for (let i = 0; i < 90; i++) {
          const angle =
            i / 90 * 6.283 + shift;

          const big = i % 6 === 0;
          const length = big ? 0.06 : 0.028;

          const a = rotate(
            ringPoint(
              ring.radius,
              ring.tilt,
              angle
            ),
            yaw
          );

          const b = rotate(
            ringPoint(
              ring.radius + length,
              ring.tilt,
              angle
            ),
            yaw
          );

          if ((a[2] >= 0) !== front) continue;

          ctx.strokeStyle =
            `rgba(${big ? CYAN : GREEN},${
              (front ? 0.25 + 0.5 * a[2] : 0.1) *
              (big ? 1.2 : 0.8)
            })`;

          ctx.lineWidth = big ? 1.6 : 1;

          ctx.beginPath();
          ctx.moveTo(...project(a));
          ctx.lineTo(...project(b));
          ctx.stroke();
        }
      } else {
        const count = 168;

        ctx.lineWidth = 2;

        for (let i = 0; i < count; i++) {
          if (
            i % (ring.dash + ring.gap) >= ring.dash
          ) continue;

          const a = rotate(
            ringPoint(
              ring.radius,
              ring.tilt,
              i / count * 6.283 + shift
            ),
            yaw
          );

          const b = rotate(
            ringPoint(
              ring.radius,
              ring.tilt,
              (i + 1) / count * 6.283 + shift
            ),
            yaw
          );

          if (
            ((a[2] + b[2]) / 2 >= 0) !== front
          ) continue;

          ctx.strokeStyle =
            `rgba(${GREEN},${
              (front ? 0.3 + 0.6 * a[2] : 0.1) *
              ring.alpha * 1.6
            })`;

          ctx.beginPath();
          ctx.moveTo(...project(a));
          ctx.lineTo(...project(b));
          ctx.stroke();
        }

        /* ماهواره‌های نورانی */
        for (
          let satellite = 0;
          satellite < ring.satellites;
          satellite++
        ) {
          const base =
            time / 1000 *
            (0.9 + satellite * 0.25) +
            satellite * 2.1;

          for (let j = 0; j < 16; j++) {
            const point = rotate(
              ringPoint(
                ring.radius,
                ring.tilt,
                base - j * 0.035
              ),
              yaw
            );

            if ((point[2] >= 0) !== front) continue;

            const fade = 1 - j / 16;
            const [px, py] = project(point);

            ctx.fillStyle =
              `rgba(${j ? GREEN : '220,255,240'},${fade * 0.8})`;

            ctx.beginPath();

            ctx.arc(
              px,
              py,
              j ? 3 * fade : 4,
              0,
              7
            );

            ctx.fill();
          }
        }
      }
    }
  }

  /* رسم شبکه هندسی کره */
  function drawMesh(yaw, front) {
    ctx.lineWidth = front ? 1 : 0.6;

    for (const ring of mesh) {
      const points = ring.map(
        point => rotate(point, yaw)
      );

      for (
        let i = 0;
        i < points.length - 1;
        i++
      ) {
        const depth =
          (points[i][2] + points[i + 1][2]) / 2;

        if ((depth >= 0) !== front) continue;

        ctx.strokeStyle =
          `rgba(${GREEN},${
            front
              ? 0.12 + 0.42 * depth
              : 0.05 + 0.04 * (1 + depth)
          })`;

        ctx.beginPath();

        ctx.moveTo(...project(points[i]));
        ctx.lineTo(...project(points[i + 1]));

        ctx.stroke();
      }
    }
  }

  /* دریافت حرکت موس */
  const handlePointerMove = event => {
    const bounds = canvas.getBoundingClientRect();

    if (!bounds.width || !bounds.height) return;

    targetX = Math.max(
      -1,
      Math.min(
        1,
        (event.clientX - bounds.left - bounds.width / 2) /
        (bounds.width * 0.8)
      )
    );

    targetY = Math.max(
      -1,
      Math.min(
        1,
        (event.clientY - bounds.top - bounds.height / 2) /
        (bounds.height * 0.8)
      )
    );
  };

  const handlePointerLeave = () => {
    targetX = 0;
    targetY = 0;
  };

  window.addEventListener(
    'pointermove',
    handlePointerMove,
    { passive: true }
  );

  window.addEventListener(
    'blur',
    handlePointerLeave
  );

  /* فریم اصلی انیمیشن */
  function render(time) {
    mouseX += (targetX - mouseX) * 0.05;
    mouseY += (targetY - mouseY) * 0.05;

    const yaw =
      (reduceMotion ? 0.6 : time / 1000 * SPEED) +
      mouseX * 0.5;

    const tilt = 0.38 + mouseY * 0.32;

    cosTilt = Math.cos(tilt);
    sinTilt = Math.sin(tilt);

    const ringYaw = mouseX * 0.25;

    ctx.clearRect(0, 0, SIZE, SIZE);

    ctx.globalCompositeOperation = 'lighter';

    /* هاله نور محیطی */
    let gradient = ctx.createRadialGradient(
      CX,
      CY,
      RADIUS * 0.7,
      CX,
      CY,
      RADIUS * 1.9
    );

    gradient.addColorStop(
      0,
      `rgba(${GREEN},0.24)`
    );

    gradient.addColorStop(
      0.5,
      `rgba(${GREEN},0.06)`
    );

    gradient.addColorStop(
      1,
      `rgba(${GREEN},0)`
    );

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, SIZE, SIZE);

    /* اجزای پشت کره */
    drawHUD(time, ringYaw, false);
    drawMesh(yaw, false);

    /* شبکه ذرات پلاسما */
    const points = swarm.map(particle => {
      const angle =
        particle.phase +
        particle.speed * time / 1000 * 0.6;

      const point = [0, 1, 2].map(
        index =>
          (
            particle.u[index] * Math.cos(angle) +
            particle.v[index] * Math.sin(angle)
          ) * particle.radius
      );

      return rotate(point, yaw * 1.7);
    });

    /* اتصال ذرات نزدیک به هم */
    ctx.lineWidth = 0.8;

    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const dx = points[i][0] - points[j][0];
        const dy = points[i][1] - points[j][1];
        const dz = points[i][2] - points[j][2];

        const distance =
          dx * dx + dy * dy + dz * dz;

        if (distance < 0.075) {
          ctx.strokeStyle =
            `rgba(${GREEN},${
              (1 - distance / 0.075) * 0.38
            })`;

          ctx.beginPath();

          ctx.moveTo(...project(points[i]));
          ctx.lineTo(...project(points[j]));

          ctx.stroke();
        }
      }
    }

    /* رسم خود ذرات */
    for (const point of points) {
      const [px, py] = project(point);

      const brightness =
        0.5 + 0.5 * point[2];

      ctx.fillStyle =
        `rgba(${
          brightness > 0.75
            ? '220,255,235'
            : GREEN
        },${0.25 + 0.65 * brightness})`;

      ctx.beginPath();

      ctx.arc(
        px,
        py,
        1 + 1.6 * brightness,
        0,
        7
      );

      ctx.fill();
    }

    /* هسته تپنده مرکزی */
    const pulse =
      0.5 + 0.5 * Math.sin(time / 800);

    const coreRadius =
      RADIUS * (0.17 + 0.025 * pulse);

    gradient = ctx.createRadialGradient(
      CX,
      CY,
      0,
      CX,
      CY,
      coreRadius * 2.6
    );

    gradient.addColorStop(
      0,
      'rgba(235,255,245,1)'
    );

    gradient.addColorStop(
      0.22,
      `rgba(${GREEN},0.85)`
    );

    gradient.addColorStop(
      1,
      `rgba(${GREEN},0)`
    );

    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.arc(CX, CY, coreRadius * 2.6, 0, 7);
    ctx.fill();

    /* بدنه شیشه‌ای کره */
    gradient = ctx.createRadialGradient(
      CX,
      CY,
      0,
      CX,
      CY,
      RADIUS
    );

    gradient.addColorStop(
      0,
      `rgba(${GREEN},0.015)`
    );

    gradient.addColorStop(
      0.65,
      `rgba(${GREEN},0.06)`
    );

    gradient.addColorStop(
      0.92,
      `rgba(${GREEN},0.24)`
    );

    gradient.addColorStop(
      1,
      `rgba(${GREEN},0.6)`
    );

    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS, 0, 7);
    ctx.fill();

    /* تمرکز نور در قسمت پایین و راست */
    ctx.save();

    ctx.beginPath();
    ctx.arc(CX, CY, RADIUS, 0, 7);
    ctx.clip();

    gradient = ctx.createRadialGradient(
      CX + RADIUS * 0.42,
      CY + RADIUS * 0.5,
      RADIUS * 0.15,
      CX + RADIUS * 0.42,
      CY + RADIUS * 0.5,
      RADIUS * 1.05
    );

    gradient.addColorStop(
      0,
      `rgba(${CYAN},0)`
    );

    gradient.addColorStop(
      0.7,
      `rgba(${GREEN},0)`
    );

    gradient.addColorStop(
      1,
      `rgba(${GREEN},0.5)`
    );

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, SIZE, SIZE);

    ctx.restore();

    /* اجزای جلویی کره */
    drawMesh(yaw, true);

    /* نوار اسکن متحرک */
    const scanPhase =
      Math.sin(time / 1900) * 1.15;

    const scan = createCircle(
      90,
      angle => [
        Math.cos(scanPhase) * Math.cos(angle),
        Math.sin(scanPhase),
        Math.cos(scanPhase) * Math.sin(angle)
      ]
    );

    for (const [width, alpha] of [
      [7, 0.1],
      [2.2, 0.85]
    ]) {
      ctx.lineWidth = width;

      for (
        let i = 0;
        i < scan.length - 1;
        i++
      ) {
        const a = rotate(scan[i], yaw);
        const b = rotate(scan[i + 1], yaw);

        if (a[2] < 0) continue;

        ctx.strokeStyle =
          `rgba(${CYAN},${alpha * a[2]})`;

        ctx.beginPath();

        ctx.moveTo(...project(a));
        ctx.lineTo(...project(b));

        ctx.stroke();
      }
    }

    /* حلقه‌های جلویی */
    drawHUD(time, ringYaw, true);

    /* انحراف رنگی لبه شیشه */
    const edges = [
      [-1.8, CYAN, 0.45],
      [1.8, MAGENTA, 0.3],
      [0, GREEN, 0.85]
    ];

    for (const [offset, color, alpha] of edges) {
      ctx.strokeStyle =
        `rgba(${color},${alpha})`;

      ctx.lineWidth = 1.5;

      ctx.beginPath();

      ctx.arc(
        CX + offset,
        CY,
        RADIUS,
        0,
        7
      );

      ctx.stroke();
    }

    /* انعکاس نور روی سطح شیشه */
    ctx.globalCompositeOperation = 'source-over';

    ctx.save();

    ctx.translate(
      CX - RADIUS * 0.38,
      CY - RADIUS * 0.52
    );

    ctx.rotate(-0.6);
    ctx.scale(1, 0.42);

    gradient = ctx.createRadialGradient(
      0,
      0,
      0,
      0,
      0,
      RADIUS * 0.46
    );

    gradient.addColorStop(
      0,
      'rgba(255,255,255,0.6)'
    );

    gradient.addColorStop(
      1,
      'rgba(255,255,255,0)'
    );

    ctx.fillStyle = gradient;

    ctx.beginPath();
    ctx.arc(0, 0, RADIUS * 0.46, 0, 7);
    ctx.fill();

    ctx.restore();

    /* نقطه انعکاس اصلی */
    ctx.fillStyle = 'rgba(255,255,255,0.9)';

    ctx.beginPath();

    ctx.arc(
      CX - RADIUS * 0.52,
      CY - RADIUS * 0.6,
      3.2,
      0,
      7
    );

    ctx.fill();

    if (!reduceMotion) {
      animationFrame = requestAnimationFrame(render);
    }
  }

  /* شروع انیمیشن */
  let animationFrame = null;

  animationFrame = requestAnimationFrame(render);

})();
