"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, RotateCcw, Square, Volume2 } from "lucide-react";
import Reveal from "./Reveal";

/**
 * "Systems, in miniature": small working demos of the patterns behind the projects.
 * They are simulations: no request leaves the page.
 */

function Card({ title, note, onReset, children, wide }: { title: string; note: string; onReset?: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <Reveal className={`pf-demo${wide ? " pf-demo--wide" : ""}`}>
      <div className="pf-demo__head">
        <div>
          <h3>{title}</h3>
          <p>{note}</p>
        </div>
        {onReset && (
          <button type="button" className="pf-icon" onClick={onReset} aria-label={`Reset ${title} demo`}>
            <RotateCcw size={15} strokeWidth={1.8} />
          </button>
        )}
      </div>
      <div className="pf-demo__body">{children}</div>
    </Reveal>
  );
}

/* ---------------------------------------------------------------- request trace */
const TRACE = [
  { name: "Next.js client", does: "POST /requests", ms: 0 },
  { name: "API Gateway", does: "route + authorise", ms: 38 },
  { name: "Lambda", does: "validate, then write", ms: 92 },
  { name: "DynamoDB", does: "item stored", ms: 141 },
  { name: "SNS", does: "warden notified", ms: 188 },
];

function RequestTrace() {
  const [step, setStep] = useState(-1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const run = () => {
    clear();
    setStep(0);
    TRACE.forEach((_, n) => {
      if (n === 0) return;
      timers.current.push(setTimeout(() => setStep(n), n * 620));
    });
    timers.current.push(setTimeout(() => setStep(TRACE.length), TRACE.length * 620));
  };
  const reset = () => {
    clear();
    setStep(-1);
  };
  const running = step >= 0 && step < TRACE.length;
  const done = step >= TRACE.length;

  return (
    <Card title="Request trace" note="What happens when a resident reports a fault in Hostel Desk. Simulated." onReset={reset}>
      <ol className="pf-trace">
        {TRACE.map((t, n) => (
          <li key={t.name} data-state={step > n ? "done" : step === n ? "now" : "idle"}>
            <span className="pf-trace__dot">{step > n ? <Check size={11} strokeWidth={3} /> : null}</span>
            <span className="pf-trace__name">{t.name}</span>
            <span className="pf-trace__does">{t.does}</span>
            <span className="pf-trace__ms">{step >= n ? `${t.ms} ms` : ""}</span>
          </li>
        ))}
      </ol>
      <div className="pf-demo__foot">
        <button type="button" className="pf-btn" onClick={run} disabled={running}>
          {running ? "Sending…" : done ? "Send another" : "Send request"}
        </button>
        <span role="status" aria-live="polite">
          {done ? "Stored and notified in 188 ms (simulated)" : ""}
        </span>
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------------- pipeline */
const STAGES = ["Commit", "Build", "Test", "Deploy"];
const CMDS = ["git push origin main", "npm run build", "run QA checks: functional + UI", "deploy to production"];

function Pipeline() {
  const [at, setAt] = useState(-1);
  const [failed, setFailed] = useState(false);
  const [bug, setBug] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const run = () => {
    clear();
    setFailed(false);
    setAt(0);
    STAGES.forEach((_, n) => {
      if (n === 0) return;
      timers.current.push(
        setTimeout(() => {
          if (bug && n === 3) {
            setFailed(true);
            return;
          }
          setAt(n);
        }, n * 700),
      );
    });
    if (!bug) timers.current.push(setTimeout(() => setAt(STAGES.length), STAGES.length * 700));
  };
  const reset = () => {
    clear();
    setAt(-1);
    setFailed(false);
  };
  const running = at >= 0 && at < STAGES.length && !failed;

  return (
    <Card title="Ship pipeline" note="Commit to production. Inject a bug and the test stage stops the release." onReset={reset}>
      <ol className="pf-pipe">
        {STAGES.map((s, n) => {
          const state = failed && n === 2 ? "fail" : failed && n > 2 ? "idle" : at > n ? "done" : at === n ? "now" : "idle";
          return (
            <li key={s} data-state={state}>
              <span className="pf-pipe__node">{state === "done" ? <Check size={14} strokeWidth={2.6} /> : state === "fail" ? "!" : n + 1}</span>
              <span className="pf-pipe__label">{s}</span>
              {n === 2 && <span className="pf-pipe__qa">QA</span>}
            </li>
          );
        })}
      </ol>
      <div className="pf-log" aria-hidden="true">
        {at < 0 && <em>idle. Press “Run pipeline”.</em>}
        {CMDS.map((c, n) => {
          if (at < n) return null;
          if (n === 2 && failed) return <span key={c} data-fail="true">UI check failed: bug documented, release held</span>;
          const done = at > n;
          return (
            <span key={c} data-ok={done ? "true" : undefined}>
              {c}
            </span>
          );
        })}
      </div>
      <label className="pf-switch">
        <input type="checkbox" checked={bug} onChange={(e) => {
            reset();
            setBug(e.target.checked);
          }} />
        <span aria-hidden="true" />
        Inject a bug
      </label>
      <div className="pf-demo__foot">
        <button type="button" className="pf-btn" onClick={run} disabled={running}>
          {running ? "Running…" : "Run pipeline"}
        </button>
        <span role="status" aria-live="polite">
          {failed ? "Test failed: bug logged, release held back" : at >= STAGES.length ? "Deployed" : ""}
        </span>
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------------- mood */
const MOODS = [
  { v: 1, face: "😞", label: "Low" },
  { v: 2, face: "🙁", label: "Down" },
  { v: 3, face: "😐", label: "Okay" },
  { v: 4, face: "🙂", label: "Good" },
  { v: 5, face: "😄", label: "Great" },
];
const WEEK = [3, 4, 2, 4, 5, 3];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function Mood() {
  const [today, setToday] = useState<number | null>(null);
  const data = [...WEEK, today ?? 0];
  const logged = data.filter((n) => n > 0);
  const avg = logged.reduce((a, b) => a + b, 0) / logged.length;

  return (
    <Card title="Mood check-in" note="The check-in loop from A Healthier You. Sample data." onReset={() => setToday(null)}>
      <div className="pf-mood" role="group" aria-label="How do you feel today?">
        {MOODS.map((m) => (
          <button key={m.v} type="button" aria-pressed={today === m.v} onClick={() => setToday(m.v)} title={m.label}>
            <span aria-hidden="true">{m.face}</span>
            <small>{m.label}</small>
          </button>
        ))}
      </div>
      <div className="pf-bars" role="img" aria-label={`Mood this week, average ${avg.toFixed(1)} out of 5`}>
        {data.map((v, n) => (
          <div key={n} className="pf-bars__col" data-today={n === 6 ? "true" : undefined}>
            <i style={{ height: `${(v / 5) * 100}%` }} data-empty={v === 0 ? "true" : undefined} />
            <small>{DAYS[n]}</small>
          </div>
        ))}
      </div>
      <div className="pf-demo__foot">
        <span className="pf-stat">
          Weekly average <b>{avg.toFixed(1)}</b>
        </span>
        <span role="status" aria-live="polite">
          {today ? `Logged: ${MOODS[today - 1].label}` : "Pick today’s mood"}
        </span>
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------------- listen */
const SAMPLE = "Sunai turns text, images and PDFs into audio, so everything can be heard.";

function Listen() {
  const [text, setText] = useState(SAMPLE);
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const ok = "speechSynthesis" in window;
    const id = setTimeout(() => setSupported(ok), 0);
    return () => {
      clearTimeout(id);
      if (ok) window.speechSynthesis.cancel();
    };
  }, []);

  const stop = useCallback(() => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);
  const play = () => {
    if (!text.trim()) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  return (
    <Card title="Listen" note="The idea behind Sunai: written words, spoken. This uses your browser’s own voice." onReset={() => {
        stop();
        setText(SAMPLE);
      }}>
      <label className="pf-sr" htmlFor="pf-listen">
        Text to read aloud
      </label>
      <textarea id="pf-listen" className="pf-textarea" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="pf-wave" data-on={speaking ? "true" : undefined} aria-hidden="true">
        {Array.from({ length: 28 }, (_, n) => (
          <i key={n} style={{ animationDelay: `${(n % 7) * -0.17}s`, height: `${28 + ((n * 37) % 62)}%` }} />
        ))}
      </div>
      <div className="pf-demo__foot">
        {speaking ? (
          <button type="button" className="pf-btn" onClick={stop}>
            <Square size={13} strokeWidth={2.2} aria-hidden="true" /> Stop
          </button>
        ) : (
          <button type="button" className="pf-btn" onClick={play} disabled={supported === false}>
            <Volume2 size={15} strokeWidth={1.9} aria-hidden="true" /> Listen
          </button>
        )}
        <span role="status" aria-live="polite">
          {supported === false ? "Speech isn’t available in this browser" : ""}
        </span>
      </div>
    </Card>
  );
}

export default function Demos() {
  return (
    <section id="demos" className="pf-section" aria-labelledby="demos-title">
      <Reveal className="pf-head">
        <p className="pf-eyebrow">Hands-on</p>
        <h2 id="demos-title">Systems, in miniature.</h2>
        <p className="pf-lede">Small working demos of the patterns behind my projects. Poke them.</p>
      </Reveal>
      <div className="pf-demos">
        <RequestTrace />
        <Pipeline />
        <Mood />
        <Listen />
      </div>
    </section>
  );
}
