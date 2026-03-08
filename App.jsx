import { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  query,
  orderBy,
} from "firebase/firestore";

// ─────────────────────────────────────────────────────────────────────────────
// 🔥 FIREBASE CONFIG — Replace these values with your own from Firebase Console
//    console.firebase.google.com → Your Project → Project Settings → Your Apps
// ─────────────────────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyDmHaehrvPlBMMhiJ5Ho8np_kZN-xDSCfQ",
  authDomain: "hall-passes-dd56f.firebaseapp.com",
  projectId: "hall-passes-dd56f",
  storageBucket: "hall-passes-dd56f.firebasestorage.app",
  messagingSenderId: "212861928704",
  appId: "1:212861928704:web:593bb9537f26a81e429fe5",
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

// ─── Config ────────────────────────────────────────────────────────────────
const TEACHER_PIN = "1234";   // ← change this to your preferred PIN
const ADMIN_PIN   = "0000";   // ← change this to your preferred PIN

// ─── Classes / Students ────────────────────────────────────────────────────
// Edit this list to match your real teachers, classes, and students.
const CLASSES = [
  {
    id: "cls1",
    name: "English 3201",
    room: "Room 326",
    teacher: "Mr. Baxendale",
    students: ["Addae Great", "Baker Erik", "Ball Raychel"],
  },
  {
    id: "cls2",
    name: "US History",
    room: "Room 112",
    teacher: "Mr. Thompson",
    students: ["Drew Nguyen", "Morgan Davis", "Taylor Brooks", "Avery Wilson", "Quinn Foster"],
  },
  {
    id: "cls3",
    name: "Pre-Calculus",
    room: "Room 301",
    teacher: "Mrs. Okafor",
    students: ["Blake Turner", "Peyton Hall", "Skyler Adams", "Emery Scott", "Remy James"],
  },
];

const DESTINATIONS = ["Washroom", "Fountain", "Library", "Locker", "Office", "Other"];

// ─── Utilities ────────────────────────────────────────────────────────────
function nowISO() { return new Date().toISOString(); }
function fmt(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function elapsed(start, end) {
  const ms = (end ? new Date(end) : new Date()) - new Date(start);
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

// ─── Global Styles ────────────────────────────────────────────────────────
const G = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:wght@400;500&display=swap');
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --ink: #0d0d0d; --paper: #f5f2eb; --cream: #ede9e0;
      --accent: #d4410b; --accent2: #1a6b3a; --steel: #4a5568;
      --muted: #9ca3af; --border: #c9c4b8; --pass-bg: #fff8f0;
      --shadow: 0 2px 8px rgba(0,0,0,.1); --shadow-lg: 0 8px 32px rgba(0,0,0,.15);
    }
    body { font-family: 'Syne', sans-serif; background: var(--paper); color: var(--ink); }
    button { font-family: inherit; cursor: pointer; border: none; outline: none; }
    input, select { font-family: 'DM Mono', monospace; }
    .mono { font-family: 'DM Mono', monospace; }
    @keyframes slideUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
    @keyframes fadeIn  { from { opacity:0; } to { opacity:1; } }
    @keyframes pulse   { 0%,100% { opacity:1; } 50% { opacity:.5; } }
    .anim-up { animation: slideUp .35s ease both; }
    .anim-in { animation: fadeIn .25s ease both; }
    .live-dot { display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--accent); animation:pulse 1.5s infinite; }
  `}</style>
);

// ─── Sub-components ───────────────────────────────────────────────────────
function Screen({ title, subtitle, onBack, children }) {
  return (
    <div style={{ maxWidth:560, margin:"0 auto", padding:"24px 16px", minHeight:"100vh" }}>
      <div style={{ display:"flex", alignItems:"flex-start", gap:12, marginBottom:28 }}>
        {onBack && (
          <button onClick={onBack} style={{
            width:36, height:36, borderRadius:8, background:"var(--cream)",
            border:"1.5px solid var(--border)", fontSize:18, flexShrink:0, marginTop:4,
            display:"flex", alignItems:"center", justifyContent:"center"
          }}>←</button>
        )}
        <div>
          <h1 style={{ fontWeight:800, fontSize:24, lineHeight:1.1 }}>{title}</h1>
          {subtitle && <p style={{ fontSize:13, color:"var(--steel)", marginTop:4 }}>{subtitle}</p>}
        </div>
      </div>
      <div className="anim-up">{children}</div>
    </div>
  );
}

function Section({ label, children }) {
  return (
    <div style={{ background:"white", border:"1.5px solid var(--border)", borderRadius:12, padding:"16px 20px", marginBottom:16 }}>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:1.5, textTransform:"uppercase", color:"var(--muted)", marginBottom:12 }}>{label}</div>
      {children}
    </div>
  );
}

function Empty({ children }) {
  return <div style={{ padding:"28px 0", textAlign:"center", fontSize:14, color:"var(--muted)", fontStyle:"italic" }}>{children}</div>;
}

const selectStyle = {
  width:"100%", padding:"10px 12px", borderRadius:8, marginTop:4,
  border:"1.5px solid var(--border)", background:"var(--paper)", fontSize:13, color:"var(--ink)"
};
const inputStyle = {
  padding:"10px 14px", borderRadius:8, border:"1.5px solid var(--border)",
  background:"var(--paper)", fontSize:14, color:"var(--ink)"
};

// ─── PIN Entry ────────────────────────────────────────────────────────────
function PinEntry({ label, onSuccess, validate, hint }) {
  const [digits, setDigits] = useState("");
  const [err, setErr] = useState(false);
  const [shake, setShake] = useState(false);

  function press(d) {
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    if (next.length === 4) {
      if (validate(next)) { onSuccess(next); }
      else {
        setErr(true); setShake(true);
        setTimeout(() => { setDigits(""); setErr(false); setShake(false); }, 700);
      }
    }
  }

  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:24 }}>
      <p style={{ fontWeight:700, fontSize:18, letterSpacing:2, textTransform:"uppercase" }}>{label}</p>
      {hint && <p style={{ fontSize:12, color:"var(--muted)", fontFamily:"DM Mono,monospace" }}>{hint}</p>}
      <div style={{ display:"flex", gap:12, animation: shake ? "shake .3s" : "none" }}>
        {[0,1,2,3].map(i => (
          <div key={i} style={{
            width:18, height:18, borderRadius:"50%",
            background: digits.length > i ? (err ? "#e53e3e" : "var(--ink)") : "transparent",
            border: `2px solid ${err ? "#e53e3e" : "var(--ink)"}`,
            transition:"background .15s"
          }} />
        ))}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10, width:220 }}>
        {[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map((d, i) => (
          <button key={i}
            onClick={() => d === "⌫" ? setDigits(p => p.slice(0,-1)) : d !== "" && press(String(d))}
            style={{
              height:56, borderRadius:8, fontSize:20, fontWeight:700,
              background: d === "" ? "transparent" : "white",
              border: d === "" ? "none" : "1.5px solid var(--border)",
              color:"var(--ink)", boxShadow: d === "" ? "none" : "var(--shadow)",
              transition:"transform .1s",
            }}
            onMouseDown={e => { if(d!=="") e.currentTarget.style.transform="scale(.95)"; }}
            onMouseUp={e => { e.currentTarget.style.transform="scale(1)"; }}
          >{d}</button>
        ))}
      </div>
    </div>
  );
}

// ─── Teacher Picker (shared by Teacher + Student flows) ────────────────────
function TeacherPicker({ onSelect, onBack }) {
  const teachers = [...new Set(CLASSES.map(c => c.teacher))].sort();
  return (
    <Screen title="Select Teacher" subtitle="Choose your teacher" onBack={onBack}>
      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        {teachers.map(t => {
          const count = CLASSES.filter(c => c.teacher === t).length;
          return (
            <button key={t} onClick={() => onSelect(t)}
              style={{
                padding:"18px 24px", borderRadius:12, background:"white",
                border:"1.5px solid var(--border)", textAlign:"left",
                boxShadow:"var(--shadow)", display:"flex", alignItems:"center", justifyContent:"space-between",
                transition:"transform .12s, box-shadow .12s"
              }}
              onMouseEnter={e => { e.currentTarget.style.transform="translateY(-2px)"; e.currentTarget.style.boxShadow="var(--shadow-lg)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform="translateY(0)"; e.currentTarget.style.boxShadow="var(--shadow)"; }}
            >
              <div>
                <div style={{ fontWeight:800, fontSize:17 }}>{t}</div>
                <div style={{ fontSize:13, color:"var(--steel)", marginTop:2 }}>{count} class{count!==1?"es":""}</div>
              </div>
              <span style={{ fontSize:20, color:"var(--muted)" }}>›</span>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}

function ClassPicker({ teacher, onSelect, onBack }) {
  const teacherClasses = CLASSES.filter(c => c.teacher === teacher);
  return (
    <Screen title={teacher} subtitle="Select a class" onBack={onBack}>
      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        {teacherClasses.map(c => (
          <button key={c.id} onClick={() => onSelect(c)}
            style={{
              padding:"18px 24px", borderRadius:12, background:"white",
              border:"1.5px solid var(--border)", textAlign:"left",
              boxShadow:"var(--shadow)", display:"flex", alignItems:"center", justifyContent:"space-between",
              transition:"transform .12s, box-shadow .12s"
            }}
            onMouseEnter={e => { e.currentTarget.style.transform="translateY(-2px)"; e.currentTarget.style.boxShadow="var(--shadow-lg)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform="translateY(0)"; e.currentTarget.style.boxShadow="var(--shadow)"; }}
          >
            <div>
              <div style={{ fontWeight:800, fontSize:17 }}>{c.name}</div>
              <div style={{ fontSize:13, color:"var(--steel)", marginTop:2 }}>{c.room}</div>
            </div>
            <span style={{ fontSize:20, color:"var(--muted)" }}>›</span>
          </button>
        ))}
      </div>
    </Screen>
  );
}

// ─── Pass Card ────────────────────────────────────────────────────────────
const PASS_LIMIT_SECS = 10 * 60;

function PassCard({ pass, onReturn, showClass, showTimer = false }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!pass.returnedAt) {
      const t = setInterval(() => setTick(x => x+1), 1000);
      return () => clearInterval(t);
    }
  }, [pass.returnedAt]);

  const active = !pass.returnedAt;
  const elapsedSecs = Math.floor((Date.now() - new Date(pass.issuedAt)) / 1000);
  const remainSecs = PASS_LIMIT_SECS - elapsedSecs;
  const overdue = active && elapsedSecs >= PASS_LIMIT_SECS;
  const R = 22, C = 2 * Math.PI * R;
  const ringPct = active ? Math.max(0, Math.min(1, remainSecs / PASS_LIMIT_SECS)) : 0;
  const ringColor = overdue ? "#e53e3e" : remainSecs < 120 ? "#e97316" : "var(--accent2)";

  function fmtCountdown() {
    if (overdue) {
      const over = elapsedSecs - PASS_LIMIT_SECS;
      return `+${Math.floor(over/60)}:${String(over%60).padStart(2,"0")} OVER`;
    }
    return `${Math.floor(remainSecs/60)}:${String(remainSecs%60).padStart(2,"0")}`;
  }

  return (
    <div className="anim-up" style={{
      background:"white",
      border:`1.5px solid ${overdue ? "#e53e3e" : active ? "var(--accent2)" : "var(--border)"}`,
      borderRadius:12, padding:"16px 20px",
      boxShadow: active ? "var(--shadow-lg)" : "none",
      position:"relative", overflow:"hidden"
    }}>
      {active && <div style={{ position:"absolute", top:0, left:0, width:4, height:"100%", background: overdue ? "#e53e3e" : "var(--accent2)" }} />}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12 }}>
        <div style={{ flex:1 }}>
          <div style={{ fontWeight:800, fontSize:16 }}>{pass.student}</div>
          {showClass && <div style={{ fontSize:12, color:"var(--steel)", marginTop:2 }}>{pass.className} · {pass.room}</div>}
          <div style={{ display:"flex", gap:8, marginTop:6, flexWrap:"wrap", alignItems:"center" }}>
            <span style={{ background:"var(--cream)", border:"1px solid var(--border)", borderRadius:6, padding:"2px 8px", fontSize:12, fontWeight:600 }}>{pass.destination}</span>
            {active && !showTimer && (
              <span style={{ display:"flex", alignItems:"center", gap:4, fontSize:12, color: overdue ? "#e53e3e" : "var(--accent2)", fontWeight:600 }}>
                <span className="live-dot" style={{ background: overdue ? "#e53e3e" : "var(--accent2)" }} />
                {elapsed(pass.issuedAt)}{overdue && " — OVERDUE"}
              </span>
            )}
          </div>
        </div>
        {active && showTimer ? (
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:2, flexShrink:0 }}>
            <svg width={56} height={56} style={{ transform:"rotate(-90deg)" }}>
              <circle cx={28} cy={28} r={R} fill="none" stroke="var(--cream)" strokeWidth={4} />
              <circle cx={28} cy={28} r={R} fill="none" stroke={ringColor} strokeWidth={4}
                strokeDasharray={C} strokeDashoffset={C * (1 - ringPct)} strokeLinecap="round"
                style={{ transition:"stroke-dashoffset .9s linear, stroke .3s" }} />
            </svg>
            <div className="mono" style={{ fontSize:11, fontWeight:700, color:ringColor, marginTop:-4, letterSpacing:.5, animation: overdue ? "pulse 1s infinite" : "none" }}>{fmtCountdown()}</div>
            <div style={{ fontSize:10, color:"var(--muted)" }}>OUT {fmt(pass.issuedAt)}</div>
          </div>
        ) : (
          <div style={{ textAlign:"right", flexShrink:0 }}>
            <div className="mono" style={{ fontSize:11, color:"var(--muted)" }}>OUT</div>
            <div className="mono" style={{ fontSize:14, fontWeight:500 }}>{fmt(pass.issuedAt)}</div>
            {pass.returnedAt && <>
              <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginTop:4 }}>BACK</div>
              <div className="mono" style={{ fontSize:14, fontWeight:500 }}>{fmt(pass.returnedAt)}</div>
              <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginTop:2 }}>{elapsed(pass.issuedAt, pass.returnedAt)}</div>
            </>}
          </div>
        )}
      </div>
      {!active && pass.returnedAt && (
        <div style={{ display:"flex", gap:16, marginTop:8 }}>
          <span className="mono" style={{ fontSize:11, color:"var(--muted)" }}>OUT {fmt(pass.issuedAt)}</span>
          <span className="mono" style={{ fontSize:11, color:"var(--muted)" }}>BACK {fmt(pass.returnedAt)}</span>
          <span className="mono" style={{ fontSize:11, color:"var(--muted)" }}>{elapsed(pass.issuedAt, pass.returnedAt)}</span>
        </div>
      )}
      {active && onReturn && (
        <button onClick={() => onReturn(pass.firestoreId)} style={{
          marginTop:12, width:"100%", padding:"8px 0", borderRadius:8,
          background:"var(--ink)", color:"white", fontSize:13, fontWeight:700,
          letterSpacing:1, textTransform:"uppercase"
        }}>Mark Returned</button>
      )}
    </div>
  );
}

// ─── Teacher View ──────────────────────────────────────────────────────────
function TeacherView({ passes, onIssue, onReturn, onBack }) {
  const [step, setStep] = useState("pin"); // pin | pickTeacher | pickClass | dashboard
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [cls, setCls] = useState(null);
  const [issueFor, setIssueFor] = useState(null);
  const [dest, setDest] = useState(DESTINATIONS[0]);
  const [tab, setTab] = useState("active");

  const myPasses = passes.filter(p => p.classId === cls?.id);
  const active = myPasses.filter(p => !p.returnedAt);
  const history = myPasses.filter(p => p.returnedAt);

  function issue() {
    if (!issueFor || !dest) return;
    onIssue({ student: issueFor, classId: cls.id, className: cls.name, room: cls.room, destination: dest, issuedAt: nowISO(), issuedBy: "teacher", returnedAt: null });
    setIssueFor(null);
    setDest(DESTINATIONS[0]);
  }

  if (step === "pin") return (
    <Screen title="Teacher Login" onBack={onBack}>
      <PinEntry label="Teacher PIN" validate={p => p === TEACHER_PIN} onSuccess={() => setStep("pickTeacher")} hint="Enter the shared teacher PIN" />
    </Screen>
  );
  if (step === "pickTeacher") return <TeacherPicker onSelect={t => { setSelectedTeacher(t); setStep("pickClass"); }} onBack={() => setStep("pin")} />;
  if (step === "pickClass") return <ClassPicker teacher={selectedTeacher} onSelect={c => { setCls(c); setStep("dashboard"); }} onBack={() => setStep("pickTeacher")} />;

  return (
    <Screen title={cls.name} subtitle={`${cls.room} · ${cls.teacher}`} onBack={() => setStep("pickClass")}>
      <Section label="Issue New Pass">
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:10 }}>
          <div>
            <label style={{ fontSize:11, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"var(--steel)" }}>Student</label>
            <select value={issueFor||""} onChange={e => setIssueFor(e.target.value)} style={selectStyle}>
              <option value="">— Select —</option>
              {cls.students.filter(s => !active.some(p => p.student === s)).map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize:11, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"var(--steel)" }}>Destination</label>
            <select value={dest} onChange={e => setDest(e.target.value)} style={selectStyle}>
              {DESTINATIONS.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <button onClick={issue} disabled={!issueFor} style={{
          width:"100%", padding:"12px 0", borderRadius:8,
          background: issueFor ? "var(--accent)" : "var(--border)",
          color:"white", fontSize:14, fontWeight:800, letterSpacing:1.5,
          textTransform:"uppercase", transition:"background .2s"
        }}>Issue Hall Pass</button>
      </Section>

      <div style={{ display:"flex", gap:0, borderBottom:"2px solid var(--border)", marginBottom:16 }}>
        {["active","history"].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding:"10px 20px", fontWeight:700, fontSize:13, textTransform:"uppercase", letterSpacing:1,
            background:"transparent", color: tab===t ? "var(--accent)" : "var(--muted)",
            borderBottom: tab===t ? "2px solid var(--accent)" : "2px solid transparent",
            marginBottom:-2, transition:"all .2s"
          }}>{t} {t==="active" ? `(${active.length})` : `(${history.length})`}</button>
        ))}
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
        {tab === "active"
          ? active.length ? active.map(p => <PassCard key={p.firestoreId} pass={p} onReturn={onReturn} showTimer />) : <Empty>No students currently out</Empty>
          : history.length ? history.slice().reverse().map(p => <PassCard key={p.firestoreId} pass={p} />) : <Empty>No pass history yet</Empty>
        }
      </div>
    </Screen>
  );
}

// ─── Student View ──────────────────────────────────────────────────────────
function StudentView({ passes, onIssue, onReturn, onBack }) {
  const [step, setStep] = useState("pin"); // pin | pickTeacher | pickClass | students | dest | out
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [cls, setCls] = useState(null);
  const [student, setStudent] = useState(null);
  const [dest, setDest] = useState(DESTINATIONS[0]);
  const [myPass, setMyPass] = useState(null);

  function selectStudent(name) {
    const existing = passes.find(p => p.classId === cls.id && p.student === name && !p.returnedAt);
    setStudent(name);
    setMyPass(existing || null);
    setStep(existing ? "out" : "dest");
  }

  async function issue() {
    const p = { student, classId: cls.id, className: cls.name, room: cls.room, destination: dest, issuedAt: nowISO(), issuedBy: "student", returnedAt: null };
    const firestoreId = await onIssue(p);
    setMyPass({ ...p, firestoreId });
    setStep("out");
  }

  function returnPass() {
    onReturn(myPass.firestoreId);
    setMyPass(null); setStudent(null); setDest(DESTINATIONS[0]);
    setStep("students");
  }

  if (step === "pin") return (
    <Screen title="Student Kiosk" subtitle="Teacher: enter PIN to set up kiosk" onBack={onBack}>
      <PinEntry label="Teacher PIN" validate={p => p === TEACHER_PIN} onSuccess={() => setStep("pickTeacher")} hint="Teacher enters PIN once to unlock" />
    </Screen>
  );
  if (step === "pickTeacher") return <TeacherPicker onSelect={t => { setSelectedTeacher(t); setStep("pickClass"); }} onBack={() => setStep("pin")} />;
  if (step === "pickClass") return <ClassPicker teacher={selectedTeacher} onSelect={c => { setCls(c); setStep("students"); }} onBack={() => setStep("pickTeacher")} />;

  if (step === "students") {
    const activeNames = passes.filter(p => p.classId === cls.id && !p.returnedAt).map(p => p.student);
    return (
      <Screen title={cls.name} subtitle="Tap your name" onBack={() => { setCls(null); setStep("pickClass"); }}>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {cls.students.map(name => {
            const isOut = activeNames.includes(name);
            return (
              <button key={name} onClick={() => selectStudent(name)} style={{
                padding:"18px 24px", borderRadius:12,
                background: isOut ? "var(--cream)" : "white",
                border:`1.5px solid ${isOut ? "var(--accent)" : "var(--border)"}`,
                textAlign:"left", display:"flex", alignItems:"center", justifyContent:"space-between",
                boxShadow:"var(--shadow)", transition:"transform .12s, box-shadow .12s"
              }}
              onMouseEnter={e => { e.currentTarget.style.transform="scale(1.01)"; e.currentTarget.style.boxShadow="var(--shadow-lg)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform="scale(1)"; e.currentTarget.style.boxShadow="var(--shadow)"; }}
              >
                <span style={{ fontWeight:800, fontSize:18 }}>{name}</span>
                {isOut && <span style={{ fontSize:12, color:"var(--accent)", fontWeight:700, display:"flex", alignItems:"center", gap:5 }}>
                  <span className="live-dot" /> Currently Out
                </span>}
              </button>
            );
          })}
        </div>
      </Screen>
    );
  }

  if (step === "dest") return (
    <Screen title={student} subtitle="Where are you going?" onBack={() => setStep("students")}>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:16 }}>
        {DESTINATIONS.map(d => (
          <button key={d} onClick={() => setDest(d)} style={{
            padding:"16px 8px", borderRadius:10, fontSize:14, fontWeight:700,
            background: dest===d ? "var(--ink)" : "white",
            color: dest===d ? "white" : "var(--ink)",
            border:`1.5px solid ${dest===d ? "var(--ink)" : "var(--border)"}`,
            boxShadow: dest===d ? "none" : "var(--shadow)", transition:"all .15s"
          }}>{d}</button>
        ))}
      </div>
      <button onClick={issue} style={{
        width:"100%", padding:"16px 0", borderRadius:10, background:"var(--accent)",
        color:"white", fontSize:16, fontWeight:800, letterSpacing:2, textTransform:"uppercase"
      }}>Get Hall Pass →</button>
    </Screen>
  );

  return (
    <Screen title={student} subtitle={`${cls.name} · ${cls.room}`} onBack={() => { setStep("students"); setStudent(null); setMyPass(null); }}>
      <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
        <div style={{ textAlign:"center", padding:"24px 0" }}>
          <div style={{ fontSize:72, marginBottom:8 }}>🎫</div>
          <div style={{ fontWeight:800, fontSize:24, color:"var(--accent2)" }}>Pass Active</div>
          <div style={{ fontSize:14, color:"var(--steel)", marginTop:6 }}>Heading to: <strong>{myPass?.destination}</strong></div>
        </div>
        {myPass && <PassCard pass={myPass} showTimer={false} />}
        <button onClick={returnPass} style={{
          padding:"16px 0", borderRadius:10, background:"var(--accent2)",
          color:"white", fontSize:16, fontWeight:800, letterSpacing:1.5, textTransform:"uppercase"
        }}>✓ I'm Back — Return Pass</button>
      </div>
    </Screen>
  );
}

// ─── Admin View ────────────────────────────────────────────────────────────
function AdminView({ passes, onReturn, onBack }) {
  const [step, setStep] = useState("pin");
  const [tab, setTab] = useState("monitor");
  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick(x => x+1), 1000);
    return () => clearInterval(t);
  }, []);

  const active = passes.filter(p => !p.returnedAt);
  const all = passes.slice().reverse();
  const filtered = search.trim() ? all.filter(p => p.student.toLowerCase().includes(search.toLowerCase())) : all;

  function getStudentStats() {
    const map = {};
    passes.forEach(p => {
      if (!map[p.student]) map[p.student] = { name: p.student, className: p.className, room: p.room, passes: [], totalMins: 0 };
      const mins = p.returnedAt
        ? Math.floor((new Date(p.returnedAt) - new Date(p.issuedAt)) / 60000)
        : Math.floor((Date.now() - new Date(p.issuedAt)) / 60000);
      map[p.student].passes.push(p);
      map[p.student].totalMins += mins;
    });
    return Object.values(map).sort((a,b) => b.totalMins - a.totalMins);
  }

  function getWeeklyReport() {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setHours(0,0,0,0);
    weekStart.setDate(now.getDate() - (now.getDay() === 0 ? 6 : now.getDay() - 1));
    const weekPasses = passes.filter(p => new Date(p.issuedAt) >= weekStart);
    const map = {};
    weekPasses.forEach(p => {
      if (!map[p.student]) map[p.student] = { name: p.student, className: p.className, passes: [], totalMins: 0 };
      const mins = p.returnedAt
        ? Math.floor((new Date(p.returnedAt) - new Date(p.issuedAt)) / 60000)
        : Math.floor((Date.now() - new Date(p.issuedAt)) / 60000);
      map[p.student].passes.push(p);
      map[p.student].totalMins += mins;
    });
    return Object.values(map).filter(s => s.totalMins >= 60).sort((a,b) => b.totalMins - a.totalMins);
  }

  if (step === "pin") return (
    <Screen title="Admin Dashboard" onBack={onBack}>
      <PinEntry label="Admin PIN" validate={p => p === ADMIN_PIN} onSuccess={() => setStep("dashboard")} hint="Admin PIN: 0000" />
    </Screen>
  );

  const studentStats = getStudentStats();
  const weeklyReport = getWeeklyReport();

  if (selectedStudent) {
    const sPasses = passes.filter(p => p.student === selectedStudent.name).slice().reverse();
    return (
      <Screen title={selectedStudent.name} subtitle={`${selectedStudent.className}`} onBack={() => setSelectedStudent(null)}>
        <div style={{ display:"flex", gap:12, marginBottom:20 }}>
          {[
            { label:"Total Passes", val: sPasses.length },
            { label:"Total Time Out", val: selectedStudent.totalMins >= 60 ? `${Math.floor(selectedStudent.totalMins/60)}h ${selectedStudent.totalMins%60}m` : `${selectedStudent.totalMins}m` },
            { label:"Active Now", val: sPasses.some(p=>!p.returnedAt) ? "Yes 🔴" : "No" }
          ].map(s => (
            <div key={s.label} style={{ flex:1, background:"white", border:"1.5px solid var(--border)", borderRadius:10, padding:"12px 10px", textAlign:"center" }}>
              <div style={{ fontSize:20, fontWeight:800 }}>{s.val}</div>
              <div style={{ fontSize:10, color:"var(--muted)", textTransform:"uppercase", letterSpacing:1, marginTop:2 }}>{s.label}</div>
            </div>
          ))}
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {sPasses.map(p => <PassCard key={p.firestoreId} pass={p} onReturn={!p.returnedAt ? onReturn : null} showClass showTimer={!p.returnedAt} />)}
          {sPasses.length === 0 && <Empty>No passes on record</Empty>}
        </div>
      </Screen>
    );
  }

  const tabs = ["monitor","database","weekly","search"];
  const tabLabels = { monitor:"Live", database:"Database", weekly:"Weekly", search:"Search" };

  return (
    <Screen title="Admin Dashboard" subtitle={<><span className="live-dot" /> {active.length} student{active.length!==1?"s":""} currently out</>} onBack={() => setStep("pin")}>
      <div style={{ display:"flex", gap:0, borderBottom:"2px solid var(--border)", marginBottom:16 }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding:"10px 14px", fontWeight:700, fontSize:12, textTransform:"uppercase", letterSpacing:1,
            background:"transparent", color: tab===t ? "var(--accent)" : "var(--muted)",
            borderBottom: tab===t ? "2px solid var(--accent)" : "2px solid transparent",
            marginBottom:-2, transition:"all .2s", whiteSpace:"nowrap"
          }}>{tabLabels[t]}{t==="weekly" && weeklyReport.length > 0 ? ` (${weeklyReport.length})` : ""}</button>
        ))}
      </div>

      {tab === "monitor" && (
        <div>
          {CLASSES.map(cls => {
            const out = active.filter(p => p.classId === cls.id);
            return (
              <div key={cls.id} style={{ marginBottom:20 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                  <div>
                    <span style={{ fontWeight:800, fontSize:15 }}>{cls.name}</span>
                    <span style={{ fontSize:12, color:"var(--steel)", marginLeft:8 }}>{cls.room} · {cls.teacher}</span>
                  </div>
                  <span style={{ background: out.length ? "var(--accent)" : "var(--cream)", color: out.length ? "white" : "var(--muted)", borderRadius:20, padding:"2px 10px", fontSize:12, fontWeight:700 }}>{out.length} out</span>
                </div>
                {out.length ? out.map(p => <PassCard key={p.firestoreId} pass={p} onReturn={onReturn} showClass={false} showTimer />) :
                  <div style={{ fontSize:13, color:"var(--muted)", padding:"10px 0", fontStyle:"italic" }}>All students present</div>}
              </div>
            );
          })}
          {active.length === 0 && <Empty>🎉 All students are in class</Empty>}
        </div>
      )}

      {tab === "database" && (
        <div>
          <p style={{ fontSize:12, color:"var(--muted)", marginBottom:16, fontFamily:"DM Mono,monospace" }}>
            {studentStats.length} student{studentStats.length!==1?"s":""} on record · tap to view full history
          </p>
          {studentStats.length === 0 && <Empty>No pass data yet</Empty>}
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {studentStats.map(s => {
              const isOut = active.some(p => p.student === s.name);
              const hrs = Math.floor(s.totalMins/60), mins = s.totalMins%60;
              const flagged = s.totalMins >= 60;
              return (
                <button key={s.name} onClick={() => setSelectedStudent(s)}
                  style={{
                    padding:"14px 18px", borderRadius:10, background:"white",
                    border:`1.5px solid ${flagged ? "#e97316" : "var(--border)"}`,
                    textAlign:"left", display:"flex", alignItems:"center", justifyContent:"space-between",
                    boxShadow:"var(--shadow)", transition:"transform .12s"
                  }}
                  onMouseEnter={e => e.currentTarget.style.transform="translateY(-1px)"}
                  onMouseLeave={e => e.currentTarget.style.transform="translateY(0)"}
                >
                  <div>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <span style={{ fontWeight:800, fontSize:15 }}>{s.name}</span>
                      {isOut && <span className="live-dot" />}
                      {flagged && <span style={{ fontSize:10, background:"#fff3e0", color:"#e97316", border:"1px solid #e97316", borderRadius:4, padding:"1px 6px", fontWeight:700 }}>60+ MIN</span>}
                    </div>
                    <div style={{ fontSize:12, color:"var(--steel)", marginTop:2 }}>{s.className} · {s.passes.length} pass{s.passes.length!==1?"es":""}</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontWeight:800, fontSize:15, color: flagged ? "#e97316" : "var(--ink)", fontFamily:"DM Mono,monospace" }}>{hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`}</div>
                    <div style={{ fontSize:10, color:"var(--muted)", marginTop:2 }}>total out</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === "weekly" && (
        <div>
          <div style={{ background:"#fff8f0", border:"1.5px solid #e97316", borderRadius:10, padding:"12px 16px", marginBottom:16 }}>
            <div style={{ fontWeight:800, fontSize:13, color:"#e97316", marginBottom:4 }}>⚠️ Weekly Report — Students Out 60+ Minutes</div>
            <div style={{ fontSize:12, color:"var(--steel)" }}>Passes issued this week (Mon–today).</div>
          </div>
          {weeklyReport.length === 0
            ? <Empty>✅ No students have been out 60+ minutes this week</Empty>
            : weeklyReport.map((s, i) => {
              const hrs = Math.floor(s.totalMins/60), mins = s.totalMins%60;
              return (
                <button key={s.name} onClick={() => setSelectedStudent(s)}
                  style={{
                    width:"100%", marginBottom:8, padding:"14px 18px", borderRadius:10,
                    background: i===0 ? "#fff3e0" : "white",
                    border:`1.5px solid ${i===0?"#e97316":"var(--border)"}`,
                    textAlign:"left", display:"flex", alignItems:"center", gap:14,
                    boxShadow:"var(--shadow)", transition:"transform .12s"
                  }}
                  onMouseEnter={e => e.currentTarget.style.transform="translateY(-1px)"}
                  onMouseLeave={e => e.currentTarget.style.transform="translateY(0)"}
                >
                  <div style={{ fontWeight:800, fontSize:20, color:"var(--muted)", width:24, textAlign:"center", fontFamily:"DM Mono,monospace" }}>#{i+1}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:800, fontSize:15 }}>{s.name}</div>
                    <div style={{ fontSize:12, color:"var(--steel)", marginTop:2 }}>{s.className} · {s.passes.length} pass{s.passes.length!==1?"es":""} this week</div>
                  </div>
                  <div style={{ fontWeight:800, fontSize:18, color:"#e97316", fontFamily:"DM Mono,monospace" }}>
                    {hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`}
                  </div>
                </button>
              );
            })
          }
        </div>
      )}

      {tab === "search" && (
        <div>
          <input type="text" placeholder="Search student name…" value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ ...inputStyle, width:"100%", marginBottom:16 }}
          />
          {search && <p style={{ fontSize:12, color:"var(--muted)", marginBottom:12 }}>{filtered.length} pass{filtered.length!==1?"es":""} found for "{search}"</p>}
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {search
              ? filtered.length
                ? filtered.map(p => <PassCard key={p.firestoreId} pass={p} onReturn={!p.returnedAt ? onReturn : null} showClass showTimer={!p.returnedAt} />)
                : <Empty>No passes found</Empty>
              : <Empty>Enter a student name to see their history</Empty>
            }
          </div>
        </div>
      )}
    </Screen>
  );
}

// ─── Home ──────────────────────────────────────────────────────────────────
function Home({ onSelect }) {
  const cards = [
    { key:"teacher", icon:"🏫", label:"Teacher Portal", sub:"Issue & manage passes for your class" },
    { key:"student", icon:"🎒", label:"Student Kiosk",  sub:"Sign yourself out with a hall pass" },
    { key:"admin",   icon:"📋", label:"Admin Monitor",  sub:"View all students out school-wide" },
  ];
  return (
    <div style={{ minHeight:"100vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ textAlign:"center", marginBottom:48 }}>
        <div style={{ fontSize:48, marginBottom:12 }}>🎫</div>
        <h1 style={{ fontWeight:800, fontSize:36, letterSpacing:-1 }}>Hall Pass</h1>
        <p style={{ color:"var(--steel)", marginTop:8, fontSize:15 }}>Digital pass management for your school</p>
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:14, width:"100%", maxWidth:400 }}>
        {cards.map((c,i) => (
          <button key={c.key} onClick={() => onSelect(c.key)} className="anim-up"
            style={{
              animationDelay:`${i*0.08}s`, padding:"20px 24px", borderRadius:14, background:"white",
              border:"1.5px solid var(--border)", textAlign:"left",
              boxShadow:"var(--shadow)", display:"flex", alignItems:"center", gap:16,
              transition:"transform .15s, box-shadow .15s"
            }}
            onMouseEnter={e => { e.currentTarget.style.transform="translateY(-3px)"; e.currentTarget.style.boxShadow="var(--shadow-lg)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform="translateY(0)"; e.currentTarget.style.boxShadow="var(--shadow)"; }}
          >
            <span style={{ fontSize:32 }}>{c.icon}</span>
            <div>
              <div style={{ fontWeight:800, fontSize:17 }}>{c.label}</div>
              <div style={{ fontSize:13, color:"var(--steel)", marginTop:2 }}>{c.sub}</div>
            </div>
            <span style={{ marginLeft:"auto", fontSize:20, color:"var(--muted)" }}>›</span>
          </button>
        ))}
      </div>
      <p style={{ marginTop:32, fontSize:11, color:"var(--muted)", fontFamily:"DM Mono,monospace", textAlign:"center" }}>
        TEACHER PIN: {TEACHER_PIN} · ADMIN PIN: {ADMIN_PIN}
      </p>
    </div>
  );
}

// ─── App Root ──────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState("home");
  const [passes, setPasses] = useState([]);
  const [loaded, setLoaded] = useState(false);

  // Real-time listener — Firestore pushes any change instantly to all devices
  useEffect(() => {
    const q = query(collection(db, "passes"), orderBy("issuedAt", "desc"));
    const unsub = onSnapshot(q, snapshot => {
      const data = snapshot.docs.map(d => ({ ...d.data(), firestoreId: d.id }));
      setPasses(data);
      setLoaded(true);
    });
    return () => unsub();
  }, []);

  // Issue: add new document, return its Firestore ID
  async function issuePass(p) {
    const ref = await addDoc(collection(db, "passes"), p);
    return ref.id;
  }

  // Return: update the returnedAt field on the existing document
  async function returnPass(firestoreId) {
    await updateDoc(doc(db, "passes", firestoreId), { returnedAt: nowISO() });
  }

  if (!loaded) return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:"100vh", fontFamily:"Syne,sans-serif", flexDirection:"column", gap:12 }}>
      <div style={{ fontSize:32 }}>🎫</div>
      <div>Connecting to database…</div>
    </div>
  );

  return (
    <>
      <G />
      {view === "home"    && <Home onSelect={setView} />}
      {view === "teacher" && <TeacherView passes={passes} onIssue={issuePass} onReturn={returnPass} onBack={() => setView("home")} />}
      {view === "student" && <StudentView passes={passes} onIssue={issuePass} onReturn={returnPass} onBack={() => setView("home")} />}
      {view === "admin"   && <AdminView   passes={passes} onReturn={returnPass} onBack={() => setView("home")} />}
    </>
  );
}
