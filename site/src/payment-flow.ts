import { samplePayment } from "./hero-model.mjs";

type Point = readonly [number, number];
const send: Point = [.1, .22], bank: Point = [.5, .22], paid: Point = [.9, .22];
const retry: Point = [.1, .72], wait: Point = [.5, .72], stop: Point = [.9, .72];
const request: Point = [.3, .22], lostRequest: Point = [.3, .72];
const reply: Point = [.7, .22], lostReply: Point = [.7, .72];
const nodes: [Point, string][] = [[send, "client sends"], [bank, "bank receives"], [paid, "paid"],
  [retry, "retry"], [wait, "timeout"], [stop, "gave up"]];
const edges: [Point, Point][] = [[send, paid], [request, lostRequest], [reply, lostReply], [retry, stop], [retry, send]];

const positions = { send, bank, paid, retry, wait, stop, request, lostRequest, reply, lostReply };

type Dot = { points: Point[]; secondChargeAt: number; segment: number; distance: number; speed: number; jitter: number; life: number };

export function mountPaymentFlow(loss: () => number, keyed: () => boolean) {
  const canvas = document.querySelector<HTMLCanvasElement>("#hero-canvas")!;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const caption = document.querySelector<HTMLElement>(".flow-legend")!;
  const button = document.querySelector<HTMLButtonElement>("#hero-motion")!;
  const count = document.querySelector<HTMLElement>("#flow-sample")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = motion.matches, visible = false, raf = 0, last = 0, spawn = 0, width = 0, height = 0;
  let total = 0, doubles = 0, reported = 0;
  const dots: Dot[] = [];
  function palette() {
    const css = getComputedStyle(canvas);
    const color = (key: string) => css.getPropertyValue(key).trim();
    return { accent: color("--accent"), bad: color("--bad"), line: color("--rule"), text: color("--muted") };
  }
  let colors = palette();
  function draw(dt: number) {
    const c = ctx!;
    const x = (p: Point) => 12 + p[0] * (width - 24), y = (p: Point) => p[1] * height;
    c.clearRect(0, 0, width, height);
    c.strokeStyle = colors.line; c.lineWidth = 1; c.setLineDash([3,5]);
    for (const [a,b] of edges) {
      c.beginPath(); c.moveTo(x(a), y(a)); c.lineTo(x(b), y(b)); c.stroke();
    }
    c.setLineDash([]); c.font = "12px system-ui"; c.textAlign = "center";
    for (const [p,label] of nodes) {
      c.fillStyle = colors.line; c.beginPath(); c.arc(x(p), y(p), 6, 0, 2*Math.PI); c.fill();
      c.fillStyle = colors.text; c.fillText(label, x(p), y(p) + (p[1] < .5 ? -15 : 23));
    }
    spawn += dt * 26;
    while (spawn >= 1) {
      spawn--;
      const { steps, secondChargeAt } = samplePayment(loss(), keyed());
      dots.push({ points: steps.map(s => positions[s]), secondChargeAt, segment: 0, distance: 0, speed: 162 + Math.random()*90,
        jitter: (Math.random()-.5)*10, life: 1 });
    }
    for (let i = dots.length-1; i >= 0; i--) {
      const p = dots[i], end = p.points.length-1;
      if (p.segment === end) p.life -= dt*.8;
      p.distance += dt*p.speed;
      let a = p.points[p.segment], b = p.points[Math.min(end,p.segment+1)];
      let dx = x(b)-x(a), dy = y(b)-y(a), len = Math.hypot(dx,dy);
      while (p.segment < end && p.distance >= len) {
        p.distance -= len; p.segment++;
        if (p.segment === end) { total++; if (p.secondChargeAt !== -1) doubles++; }
        a = b; b = p.points[Math.min(end,p.segment+1)];
        dx = x(b)-x(a); dy = y(b)-y(a); len = Math.hypot(dx,dy);
      }
      if (p.life <= 0) { dots.splice(i,1); continue; }
      const red = p.secondChargeAt !== -1 && p.segment >= p.secondChargeAt;
      const t = len ? p.distance / len : 0;
      c.globalAlpha = p.life * (red ? .95 : .75); c.fillStyle = red ? colors.bad : colors.accent;
      c.beginPath(); c.arc(x(a)+t*dx-dy/(len||1)*p.jitter, y(a)+t*dy+dx/(len||1)*p.jitter, red?2.7:1.9, 0, 2*Math.PI); c.fill();
    }
    c.globalAlpha = 1;
    if (total !== reported) {
      reported = total;
      count.textContent = `Charged again on screen: ${doubles} of ${total.toLocaleString()} completed payments.`;
    }
  }
  function frame(time: number) {
    draw(last ? Math.min((time-last)/1000,.05) : 0);
    last = time; raf = requestAnimationFrame(frame);
  }
  function schedule() {
    cancelAnimationFrame(raf); last = 0;
    button.textContent = paused ? "Play animation" : "Pause animation";
    if (!paused && visible && !document.hidden) raf = requestAnimationFrame(frame);
    else draw(0);
  }
  function resize() {
    const rect = canvas.getBoundingClientRect(), dpr = Math.min(2,devicePixelRatio);
    width = rect.width; height = rect.height;
    canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
    ctx!.setTransform(dpr,0,0,dpr,0,0); draw(0);
  }
  canvas.hidden = caption.hidden = false;
  resize();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(canvas);
  button.addEventListener("click", () => { paused = !paused; schedule(); });
  motion.addEventListener("change", () => { paused = motion.matches; schedule(); });
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { colors = palette(); draw(0); });
  document.addEventListener("visibilitychange", schedule);
  return () => {
    dots.length = 0; total = doubles = reported = spawn = 0; count.textContent = ""; draw(0);
  };
}
