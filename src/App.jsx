import { useState, useEffect, createContext, useContext, useCallback } from "react";
import { supabase } from "./supabase";

const T = {
  brand: "#1B4F72", brandLight: "#2E86C1", brandBg: "#EBF5FB",
  dark: "#0B1D2E", green: "#27AE60", greenBg: "#E8F5E9",
  orange: "#E67E22", orangeBg: "#FFF3E0", red: "#C0392B", redBg: "#FFEBEE",
  purple: "#8E44AD", purpleBg: "#F3E8FF", teal: "#16A085",
  text: "#0B1D2E", textMid: "#5A6B7F", textLight: "#94A3B8",
  bg: "#F4F6F9", card: "#FFFFFF", border: "#E8ECF1", borderLight: "#F4F6F9",
};
const fmt = n => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(n);

// AUTH CONTEXT
const AuthContext = createContext({});
const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) loadCompany(session.user.id);
      else setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      if (session?.user) loadCompany(session.user.id);
      else { setCompany(null); setLoading(false); }
    });
    return () => subscription.unsubscribe();
  }, []);

  const loadCompany = async (userId) => {
    const { data } = await supabase.from("companies").select("*").eq("user_id", userId).single();
    setCompany(data);
    setLoading(false);
  };

  const updateCompany = async (updates) => {
    if (!company) return;
    const { data, error } = await supabase.from("companies").update(updates).eq("id", company.id).select().single();
    if (!error) setCompany(data);
    return { data, error };
  };

  const signUp = async (email, password) => await supabase.auth.signUp({ email, password });
  const signIn = async (email, password) => await supabase.auth.signInWithPassword({ email, password });
  const signOut = async () => { await supabase.auth.signOut(); setUser(null); setCompany(null); };
  const resetPassword = async (email) => await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset" });

  return (
    <AuthContext.Provider value={{ user, company, loading, signUp, signIn, signOut, resetPassword, updateCompany, loadCompany: () => user && loadCompany(user.id) }}>
      {children}
    </AuthContext.Provider>
  );
}

// SHARED COMPONENTS
const Btn = ({ children, onClick, primary, small, green, danger, outline, disabled, loading: ld, full, style: s, type }) => {
  const bg = primary ? `linear-gradient(135deg,${T.brand},${T.brandLight})` : green ? `linear-gradient(135deg,#1E8449,${T.green})` : danger ? T.red : "white";
  const col = primary || green || danger ? "white" : outline ? T.brand : T.textMid;
  return <button type={type||"button"} onClick={onClick} disabled={disabled||ld} style={{ display:"flex",alignItems:"center",justifyContent:"center",gap:6,padding:small?"7px 14px":"10px 22px",borderRadius:10,border:primary||green||danger?"none":`1.5px solid ${outline?T.brand:T.border}`,background:bg,color:col,fontSize:small?12:14,fontWeight:600,cursor:disabled||ld?"default":"pointer",transition:"all .2s",opacity:disabled||ld?.5:1,width:full?"100%":"auto",...s}}>{ld?"Even geduld...":children}</button>;
};

const Input = ({ label, error, ...props }) => (
  <div style={{ marginBottom: 16 }}>
    {label && <label style={{ display:"block",fontSize:13,fontWeight:600,color:T.text,marginBottom:5 }}>{label}</label>}
    <input {...props} style={{ width:"100%",padding:"10px 14px",borderRadius:10,border:`1.5px solid ${error?T.red:T.border}`,fontSize:14,outline:"none",transition:"border .2s",...props.style }} onFocus={e=>e.target.style.borderColor=T.brandLight} onBlur={e=>e.target.style.borderColor=error?T.red:T.border} />
    {error && <div style={{ fontSize:12,color:T.red,marginTop:4 }}>{error}</div>}
  </div>
);

const Select = ({ label, options, ...props }) => (
  <div style={{ marginBottom: 16 }}>
    {label && <label style={{ display:"block",fontSize:13,fontWeight:600,color:T.text,marginBottom:5 }}>{label}</label>}
    <select {...props} style={{ width:"100%",padding:"10px 14px",borderRadius:10,border:`1.5px solid ${T.border}`,fontSize:14,outline:"none",background:"white",...props.style }}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

const Card = ({ children, style: s, onClick }) => <div onClick={onClick} style={{ background:T.card,borderRadius:14,border:`1px solid ${T.border}`,...s }}>{children}</div>;
const Badge = ({ label, bg, color }) => <span style={{ padding:"3px 10px",borderRadius:6,fontSize:11,fontWeight:600,background:bg,color,whiteSpace:"nowrap" }}>{label}</span>;

const INV_STATUS = {
  concept: { l:"Concept", bg:"#F0F0F0", c:T.textMid },
  verstuurd: { l:"Verstuurd", bg:T.brandBg, c:T.brandLight },
  betaald: { l:"Betaald", bg:T.greenBg, c:T.green },
  verlopen: { l:"Verlopen", bg:T.redBg, c:T.red },
  geannuleerd: { l:"Geannuleerd", bg:"#F0F0F0", c:T.textLight },
};
const CLIENT_STAGES = {
  lead: { l:"Lead", bg:T.brandBg, c:T.brandLight },
  prospect: { l:"Prospect", bg:T.purpleBg, c:T.purple },
  gesprek: { l:"In gesprek", bg:T.orangeBg, c:T.orange },
  offerte: { l:"Offerte", bg:T.purpleBg, c:T.purple },
  klant: { l:"Klant", bg:T.greenBg, c:T.green },
  inactief: { l:"Inactief", bg:"#F0F0F0", c:T.textLight },
};

// AUTH PAGE
function AuthPage() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn, signUp, resetPassword } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(""); setSuccess(""); setLoading(true);
    if (mode === "login") {
      const { error } = await signIn(email, password);
      if (error) setError(error.message === "Invalid login credentials" ? "Onjuist e-mailadres of wachtwoord" : error.message);
    } else if (mode === "register") {
      if (password.length < 6) { setError("Wachtwoord moet minimaal 6 tekens zijn"); setLoading(false); return; }
      const { error } = await signUp(email, password);
      if (error) setError(error.message); else setSuccess("Account aangemaakt! Je kunt nu inloggen.");
    } else {
      const { error } = await resetPassword(email);
      if (error) setError(error.message); else setSuccess("Check je e-mail voor de reset link.");
    }
    setLoading(false);
  };

  return (
    <div style={{ minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:`linear-gradient(135deg,${T.dark},${T.brand})`,padding:20 }}>
      <div style={{ width:"100%",maxWidth:420 }}>
        <div style={{ textAlign:"center",marginBottom:32 }}>
          <div style={{ width:52,height:52,borderRadius:14,background:`linear-gradient(135deg,${T.brand},${T.brandLight})`,display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:12,boxShadow:"0 8px 24px rgba(0,0,0,.2)" }}>
            <span style={{ color:"white",fontWeight:800,fontSize:24,fontFamily:"Georgia,serif" }}>O</span>
          </div>
          <h1 style={{ fontFamily:"Georgia,serif",fontSize:28,color:"white",marginBottom:4 }}>OndernemersHub</h1>
          <p style={{ color:"rgba(255,255,255,.6)",fontSize:14 }}>Het alles-in-een platform voor ondernemers</p>
        </div>
        <Card style={{ padding:"32px 28px" }}>
          <h2 style={{ fontSize:20,fontWeight:700,color:T.text,marginBottom:4 }}>
            {mode==="login"?"Welkom terug":mode==="register"?"Account aanmaken":"Wachtwoord resetten"}
          </h2>
          <p style={{ fontSize:13,color:T.textLight,marginBottom:24 }}>
            {mode==="login"?"Log in op je account":mode==="register"?"Start gratis met OndernemersHub":"We sturen je een reset link"}
          </p>
          {error && <div style={{ padding:"10px 14px",borderRadius:8,background:T.redBg,color:T.red,fontSize:13,marginBottom:16 }}>{error}</div>}
          {success && <div style={{ padding:"10px 14px",borderRadius:8,background:T.greenBg,color:T.green,fontSize:13,marginBottom:16 }}>{success}</div>}
          <form onSubmit={handleSubmit}>
            <Input label="E-mailadres" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="jouw@email.nl" required />
            {mode !== "reset" && <Input label="Wachtwoord" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==="register"?"Minimaal 6 tekens":"Je wachtwoord"} required />}
            <Btn type="submit" primary full loading={loading}>{mode==="login"?"Inloggen":mode==="register"?"Account aanmaken":"Reset link versturen"}</Btn>
          </form>
          <div style={{ marginTop:20,textAlign:"center",fontSize:13,color:T.textMid }}>
            {mode==="login" && <><span onClick={()=>setMode("reset")} style={{ color:T.brandLight,cursor:"pointer" }}>Wachtwoord vergeten?</span><div style={{ marginTop:10 }}>Nog geen account? <span onClick={()=>{setMode("register");setError("");setSuccess("")}} style={{ color:T.brandLight,fontWeight:600,cursor:"pointer" }}>Registreer gratis</span></div></>}
            {mode==="register" && <div>Al een account? <span onClick={()=>{setMode("login");setError("");setSuccess("")}} style={{ color:T.brandLight,fontWeight:600,cursor:"pointer" }}>Inloggen</span></div>}
            {mode==="reset" && <div><span onClick={()=>{setMode("login");setError("");setSuccess("")}} style={{ color:T.brandLight,fontWeight:600,cursor:"pointer" }}>Terug naar inloggen</span></div>}
          </div>
        </Card>
      </div>
    </div>
  );
}

// ONBOARDING WIZARD
function OnboardingWizard() {
  const { company, updateCompany } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    company_name: company?.company_name || "", company_type: company?.company_type || "zzp",
    kvk_number: company?.kvk_number || "", btw_number: company?.btw_number || "",
    iban: company?.iban || "", street: company?.street || "",
    house_number: company?.house_number || "", postal_code: company?.postal_code || "",
    city: company?.city || "", phone: company?.phone || "", industry: company?.industry || "",
  });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const STEPS = [
    { title: "Je bedrijf", sub: "Hoe heet je bedrijf?", icon: "🏢", fields: () => <>
      <Input label="Bedrijfsnaam *" value={form.company_name} onChange={e=>set("company_name",e.target.value)} placeholder="Bijv. Studio De Vries" />
      <Select label="Bedrijfsvorm" value={form.company_type} onChange={e=>set("company_type",e.target.value)} options={[{value:"zzp",label:"ZZP / Eenmanszaak"},{value:"vof",label:"VOF"},{value:"bv",label:"B.V."},{value:"stichting",label:"Stichting"}]} />
      <Input label="Branche" value={form.industry} onChange={e=>set("industry",e.target.value)} placeholder="Bijv. Webdesign, Consultancy" />
    </> },
    { title: "KVK & BTW", sub: "Je officiele gegevens", icon: "📋", fields: () => <>
      <Input label="KVK-nummer" value={form.kvk_number} onChange={e=>set("kvk_number",e.target.value)} placeholder="12345678" />
      <Input label="BTW-nummer" value={form.btw_number} onChange={e=>set("btw_number",e.target.value)} placeholder="NL001234567B01" />
      <Input label="IBAN" value={form.iban} onChange={e=>set("iban",e.target.value)} placeholder="NL91 ABNA 0417 1643 00" />
    </> },
    { title: "Adres & Contact", sub: "Waar is je bedrijf gevestigd?", icon: "📍", fields: () => <>
      <div style={{ display:"grid",gridTemplateColumns:"3fr 1fr",gap:10 }}>
        <Input label="Straat" value={form.street} onChange={e=>set("street",e.target.value)} placeholder="Keizersgracht" />
        <Input label="Nr." value={form.house_number} onChange={e=>set("house_number",e.target.value)} placeholder="123" />
      </div>
      <div style={{ display:"grid",gridTemplateColumns:"1fr 2fr",gap:10 }}>
        <Input label="Postcode" value={form.postal_code} onChange={e=>set("postal_code",e.target.value)} placeholder="1015 AA" />
        <Input label="Plaats" value={form.city} onChange={e=>set("city",e.target.value)} placeholder="Amsterdam" />
      </div>
      <Input label="Telefoonnummer" value={form.phone} onChange={e=>set("phone",e.target.value)} placeholder="06-12345678" />
    </> },
  ];

  const next = async () => {
    if (step < STEPS.length - 1) setStep(s => s + 1);
    else { setSaving(true); await updateCompany({ ...form, onboarding_completed: true, onboarding_step: STEPS.length }); setSaving(false); }
  };
  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div style={{ minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:T.bg,padding:20 }}>
      <div style={{ width:"100%",maxWidth:520 }}>
        <div style={{ marginBottom:24 }}>
          <div style={{ display:"flex",justifyContent:"space-between",marginBottom:6 }}>
            <span style={{ fontSize:12,color:T.textLight }}>Stap {step+1} van {STEPS.length}</span>
            <span style={{ fontSize:12,color:T.brandLight,fontWeight:600 }}>{Math.round(progress)}%</span>
          </div>
          <div style={{ height:6,background:T.border,borderRadius:3,overflow:"hidden" }}>
            <div style={{ height:"100%",width:`${progress}%`,background:`linear-gradient(90deg,${T.brand},${T.brandLight})`,borderRadius:3,transition:"width .4s ease" }} />
          </div>
        </div>
        <Card style={{ padding:"32px 28px" }}>
          <div style={{ fontSize:28,marginBottom:8 }}>{STEPS[step].icon}</div>
          <h2 style={{ fontSize:22,fontWeight:700,color:T.text,marginBottom:4 }}>{STEPS[step].title}</h2>
          <p style={{ fontSize:13,color:T.textLight,marginBottom:24 }}>{STEPS[step].sub}</p>
          {STEPS[step].fields()}
          <div style={{ display:"flex",gap:10,marginTop:8 }}>
            {step > 0 && <Btn outline onClick={()=>setStep(s=>s-1)}>Vorige</Btn>}
            <Btn primary full onClick={next} loading={saving}>{step===STEPS.length-1?"Afronden & starten":"Volgende"}</Btn>
          </div>
        </Card>
        <div style={{ textAlign:"center",marginTop:12 }}>
          <span onClick={async()=>{await updateCompany({onboarding_completed:true})}} style={{ fontSize:12,color:T.textLight,cursor:"pointer" }}>Overslaan - later invullen</span>
        </div>
      </div>
    </div>
  );
}

// PROTECTED APP
function ProtectedApp() {
  const { company, signOut } = useAuth();
  const [page, setPage] = useState("dashboard");
  const [sideOpen, setSideOpen] = useState(true);
  const NAV = [
    { id:"dashboard",label:"Dashboard",icon:"📊" },
    { id:"facturen",label:"Facturen",icon:"🧾" },
    { id:"klanten",label:"Klanten",icon:"👥" },
    { id:"kosten",label:"Kosten",icon:"💳" },
    { id:"instellingen",label:"Instellingen",icon:"⚙️" },
  ];

  return (
    <div style={{ fontFamily:"'DM Sans',system-ui,sans-serif",display:"flex",height:"100vh",background:T.bg,overflow:"hidden",fontSize:14 }}>
      <aside style={{ width:sideOpen?240:68,minWidth:sideOpen?240:68,background:"white",borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",transition:"all .25s" }}>
        <div style={{ padding:"14px 12px",display:"flex",alignItems:"center",gap:10,borderBottom:`1px solid ${T.borderLight}` }}>
          <div onClick={()=>setSideOpen(!sideOpen)} style={{ width:36,height:36,borderRadius:10,flexShrink:0,background:`linear-gradient(135deg,${T.brand},${T.brandLight})`,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer" }}>
            <span style={{ color:"white",fontWeight:800,fontSize:17,fontFamily:"Georgia,serif" }}>O</span>
          </div>
          {sideOpen && <div><div style={{ fontFamily:"Georgia,serif",fontSize:17,color:T.brand }}>OndernemersHub</div><div style={{ fontSize:10,color:T.textLight }}>{company?.company_name||"Mijn Bedrijf"}</div></div>}
        </div>
        <nav style={{ flex:1,padding:"8px 6px" }}>
          {NAV.map(n => (
            <div key={n.id} onClick={()=>setPage(n.id)} style={{ display:"flex",alignItems:"center",gap:10,padding:sideOpen?"9px 12px":"9px 0",justifyContent:sideOpen?"flex-start":"center",borderRadius:8,cursor:"pointer",color:page===n.id?T.brand:T.textMid,background:page===n.id?T.brandBg:"transparent",fontSize:13,fontWeight:page===n.id?600:450,transition:"all .15s",marginBottom:2 }}>
              <span style={{ fontSize:16 }}>{n.icon}</span>{sideOpen && <span>{n.label}</span>}
            </div>
          ))}
        </nav>
        <div style={{ padding:"10px 12px",borderTop:`1px solid ${T.borderLight}` }}>
          <div onClick={signOut} style={{ display:"flex",alignItems:"center",gap:8,padding:"8px 10px",borderRadius:8,cursor:"pointer",color:T.textLight,fontSize:12 }}>
            <span>🚪</span>{sideOpen && <span>Uitloggen</span>}
          </div>
        </div>
      </aside>
      <main style={{ flex:1,overflow:"auto",padding:"20px 28px" }}>
        {page==="dashboard" && <DashboardPage setPage={setPage} />}
        {page==="facturen" && <FacturenPage />}
        {page==="klanten" && <KlantenPage />}
        {page==="kosten" && <KostenPage />}
        {page==="instellingen" && <InstellingenPage />}
      </main>
    </div>
  );
}

// DASHBOARD
function DashboardPage({ setPage }) {
  const { company } = useAuth();
  const [stats, setStats] = useState({ invoices:[], clients:[], expenses:[] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!company) return;
    Promise.all([
      supabase.from("invoices").select("*").eq("company_id", company.id),
      supabase.from("clients").select("*").eq("company_id", company.id),
      supabase.from("expenses").select("*").eq("company_id", company.id),
    ]).then(([inv, cli, exp]) => {
      setStats({ invoices:inv.data||[], clients:cli.data||[], expenses:exp.data||[] });
      setLoading(false);
    });
  }, [company]);

  const totOmzet = stats.invoices.filter(i=>i.status==="betaald").reduce((s,i)=>s+Number(i.total||0),0);
  const openstaand = stats.invoices.filter(i=>i.status==="verstuurd"||i.status==="verlopen").reduce((s,i)=>s+Number(i.total||0),0);
  const totKosten = stats.expenses.reduce((s,e)=>s+Number(e.amount||0),0);
  const verlopen = stats.invoices.filter(i=>i.status==="verlopen").length;

  return (
    <div>
      <div style={{ marginBottom:24 }}>
        <h1 style={{ fontSize:24,fontWeight:700,color:T.text }}>Welkom{company?.company_name?`, ${company.company_name}`:""}! 👋</h1>
        <p style={{ color:T.textLight,fontSize:13,marginTop:2 }}>{new Date().toLocaleDateString("nl-NL",{weekday:"long",year:"numeric",month:"long",day:"numeric"})}</p>
      </div>
      {loading ? <p style={{ color:T.textLight }}>Laden...</p> : <>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:24 }}>
          {[
            { label:"Omzet (betaald)",value:fmt(totOmzet),color:T.green,sub:`${stats.invoices.filter(i=>i.status==="betaald").length} facturen` },
            { label:"Openstaand",value:fmt(openstaand),color:T.orange,sub:verlopen>0?`${verlopen} verlopen!`:"geen verlopen" },
            { label:"Kosten",value:fmt(totKosten),color:T.red,sub:`${stats.expenses.length} bonnen` },
            { label:"Klanten",value:stats.clients.length,color:T.brandLight,sub:`${stats.clients.filter(c=>c.stage==="klant").length} actief` },
          ].map((k,i) => (
            <Card key={i} style={{ padding:"18px 22px",position:"relative",overflow:"hidden" }}>
              <div style={{ position:"absolute",top:0,left:0,right:0,height:3,background:k.color }} />
              <div style={{ fontSize:11,color:T.textLight,fontWeight:500,marginBottom:5 }}>{k.label}</div>
              <div style={{ fontSize:24,fontWeight:700,color:T.text }}>{k.value}</div>
              <span style={{ fontSize:11,color:k.color,fontWeight:600 }}>{k.sub}</span>
            </Card>
          ))}
        </div>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14,marginBottom:24 }}>
          {[
            { icon:"🧾",title:"Nieuwe factuur",desc:"Maak en verstuur een factuur",action:()=>setPage("facturen"),color:T.brand },
            { icon:"👥",title:"Klant toevoegen",desc:"Voeg een nieuwe klant toe",action:()=>setPage("klanten"),color:T.green },
            { icon:"💳",title:"Kosten boeken",desc:"Voeg een bon of uitgave toe",action:()=>setPage("kosten"),color:T.orange },
          ].map((c,i) => (
            <Card key={i} onClick={c.action} style={{ padding:20,cursor:"pointer",borderTop:`3px solid ${c.color}`,transition:"transform .2s" }}>
              <div style={{ fontSize:26,marginBottom:8 }}>{c.icon}</div>
              <div style={{ fontWeight:700,color:T.text,fontSize:14 }}>{c.title}</div>
              <div style={{ fontSize:12,color:T.textLight,marginTop:2 }}>{c.desc}</div>
            </Card>
          ))}
        </div>
        {stats.invoices.length > 0 && <Card>
          <div style={{ padding:"14px 20px",borderBottom:`1px solid ${T.border}`,display:"flex",justifyContent:"space-between" }}>
            <span style={{ fontWeight:600,color:T.text }}>Recente facturen</span>
            <span onClick={()=>setPage("facturen")} style={{ fontSize:12,color:T.brandLight,cursor:"pointer",fontWeight:600 }}>Alle bekijken →</span>
          </div>
          {stats.invoices.slice(0,5).map(inv => {
            const st = INV_STATUS[inv.status]||INV_STATUS.concept;
            return (<div key={inv.id} style={{ padding:"12px 20px",borderBottom:`1px solid ${T.borderLight}`,display:"flex",alignItems:"center",gap:12 }}>
              <div style={{ flex:1 }}><div style={{ fontWeight:600,color:T.text,fontSize:13 }}>{inv.invoice_number}</div><div style={{ fontSize:11,color:T.textLight }}>{inv.invoice_date}</div></div>
              <div style={{ fontWeight:700,fontSize:15,color:T.text }}>{fmt(Number(inv.total||0))}</div>
              <Badge label={st.l} bg={st.bg} color={st.c} />
            </div>);
          })}
        </Card>}
        {stats.invoices.length===0 && stats.clients.length===0 && (
          <Card style={{ padding:40,textAlign:"center" }}>
            <div style={{ fontSize:48,marginBottom:12 }}>🚀</div>
            <h3 style={{ fontSize:18,fontWeight:700,color:T.text,marginBottom:4 }}>Klaar om te beginnen!</h3>
            <p style={{ fontSize:13,color:T.textLight,marginBottom:20 }}>Voeg je eerste klant toe en maak je eerste factuur.</p>
            <div style={{ display:"flex",gap:10,justifyContent:"center" }}>
              <Btn primary onClick={()=>setPage("klanten")}>Klant toevoegen</Btn>
              <Btn outline onClick={()=>setPage("facturen")}>Factuur maken</Btn>
            </div>
          </Card>
        )}
      </>}
    </div>
  );
}

// FACTUREN
function FacturenPage() {
  const { company } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("list");
  const [filter, setFilter] = useState("alle");

  const load = useCallback(async () => {
    if (!company) return;
    const [inv, cli] = await Promise.all([
      supabase.from("invoices").select("*, clients(name)").eq("company_id", company.id).order("created_at",{ascending:false}),
      supabase.from("clients").select("id, name").eq("company_id", company.id),
    ]);
    setInvoices(inv.data||[]); setClients(cli.data||[]); setLoading(false);
  }, [company]);
  useEffect(() => { load(); }, [load]);

  const filtered = filter==="alle"?invoices:invoices.filter(i=>i.status===filter);

  if (view==="create") return <CreateInvoice company={company} clients={clients} onDone={()=>{setView("list");load()}} onCancel={()=>setView("list")} />;

  return (
    <div>
      <div style={{ display:"flex",justifyContent:"space-between",marginBottom:22 }}>
        <div><h1 style={{ fontSize:24,fontWeight:700,color:T.text }}>Facturen</h1><p style={{ color:T.textLight,fontSize:13,marginTop:2 }}>{invoices.length} facturen</p></div>
        <Btn primary onClick={()=>setView("create")}>+ Nieuwe factuur</Btn>
      </div>
      <div style={{ display:"flex",gap:5,marginBottom:16 }}>
        {["alle","concept","verstuurd","betaald","verlopen"].map(f => (
          <button key={f} onClick={()=>setFilter(f)} style={{ padding:"6px 14px",borderRadius:8,border:`1px solid ${filter===f?T.brand:T.border}`,background:filter===f?T.brandBg:"white",color:filter===f?T.brand:T.textMid,fontSize:12,fontWeight:filter===f?600:400,cursor:"pointer",textTransform:"capitalize" }}>{f}</button>
        ))}
      </div>
      {loading ? <p style={{ color:T.textLight }}>Laden...</p> :
        filtered.length===0 ? (
          <Card style={{ padding:40,textAlign:"center" }}>
            <div style={{ fontSize:40,marginBottom:10 }}>🧾</div>
            <p style={{ color:T.textLight }}>Nog geen facturen.</p>
            <div style={{ marginTop:16 }}><Btn primary onClick={()=>setView("create")}>+ Nieuwe factuur</Btn></div>
          </Card>
        ) : (
          <Card>{filtered.map(inv => {
            const st = INV_STATUS[inv.status]||INV_STATUS.concept;
            return (<div key={inv.id} style={{ padding:"14px 20px",borderBottom:`1px solid ${T.borderLight}`,display:"flex",alignItems:"center",gap:12 }}>
              <div style={{ flex:1 }}><div style={{ fontWeight:600,color:T.text,fontSize:14 }}>{inv.invoice_number}</div><div style={{ fontSize:12,color:T.textLight }}>{inv.clients?.name||"Geen klant"} · {inv.invoice_date}</div></div>
              <div style={{ fontWeight:700,fontSize:16,color:T.text,minWidth:80,textAlign:"right" }}>{fmt(Number(inv.total||0))}</div>
              <Badge label={st.l} bg={st.bg} color={st.c} />
              {inv.status==="concept" && <Btn small green onClick={async()=>{await supabase.from("invoices").update({status:"verstuurd",sent_date:new Date().toISOString().split("T")[0]}).eq("id",inv.id);load()}}>Verstuur</Btn>}
              {inv.status==="verstuurd" && <Btn small onClick={async()=>{await supabase.from("invoices").update({status:"betaald",paid_date:new Date().toISOString().split("T")[0]}).eq("id",inv.id);load()}}>Betaald</Btn>}
            </div>);
          })}</Card>
        )}
    </div>
  );
}

// CREATE INVOICE
function CreateInvoice({ company, clients, onDone, onCancel }) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ client_id:"", notes:"", payment_term:14 });
  const [items, setItems] = useState([{ description:"", quantity:1, unit_price:0, btw_percentage:21, unit:"uur" }]);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const setItem = (i,k,v) => setItems(its=>its.map((it,j)=>j===i?{...it,[k]:v}:it));
  const addItem = () => setItems(its=>[...its,{ description:"",quantity:1,unit_price:0,btw_percentage:21,unit:"uur" }]);
  const removeItem = i => setItems(its=>its.filter((_,j)=>j!==i));

  const subtotal = items.reduce((s,it)=>s+(Number(it.quantity)*Number(it.unit_price)),0);
  const btwTotal = items.reduce((s,it)=>s+(Number(it.quantity)*Number(it.unit_price)*Number(it.btw_percentage)/100),0);
  const total = subtotal + btwTotal;

  const save = async () => {
    if (items.every(it=>!it.description)) return;
    setSaving(true);
    const { data: numData } = await supabase.rpc("next_invoice_number", { p_company_id: company.id });
    const invoiceNumber = numData || `INV-${new Date().getFullYear()}-001`;
    const dueDate = new Date(); dueDate.setDate(dueDate.getDate()+Number(form.payment_term));

    const { data: inv } = await supabase.from("invoices").insert({
      company_id:company.id, client_id:form.client_id||null, invoice_number:invoiceNumber,
      invoice_date:new Date().toISOString().split("T")[0], due_date:dueDate.toISOString().split("T")[0],
      subtotal, btw_amount:btwTotal, total, notes:form.notes, status:"concept",
    }).select().single();

    if (inv) {
      const rows = items.filter(it=>it.description).map((it,i)=>({
        invoice_id:inv.id, description:it.description, quantity:Number(it.quantity),
        unit_price:Number(it.unit_price), btw_percentage:Number(it.btw_percentage), unit:it.unit, sort_order:i,
      }));
      await supabase.from("invoice_items").insert(rows);
    }
    setSaving(false); onDone();
  };

  return (
    <div style={{ maxWidth:760 }}>
      <div style={{ display:"flex",justifyContent:"space-between",marginBottom:22 }}>
        <div><h1 style={{ fontSize:24,fontWeight:700,color:T.text }}>Nieuwe factuur</h1><p style={{ color:T.textLight,fontSize:13,marginTop:2 }}>Vul de gegevens in</p></div>
        <Btn onClick={onCancel}>Annuleren</Btn>
      </div>
      <Card style={{ padding:24,marginBottom:16 }}>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:16 }}>
          <Select label="Klant" value={form.client_id} onChange={e=>set("client_id",e.target.value)} options={[{value:"",label:"-- Selecteer klant --"},...clients.map(c=>({value:c.id,label:c.name}))]} />
          <Select label="Betalingstermijn" value={form.payment_term} onChange={e=>set("payment_term",e.target.value)} options={[{value:14,label:"14 dagen"},{value:30,label:"30 dagen"},{value:7,label:"7 dagen"},{value:0,label:"Direct"}]} />
        </div>
      </Card>
      <Card style={{ padding:24,marginBottom:16 }}>
        <div style={{ fontWeight:600,color:T.text,fontSize:14,marginBottom:14 }}>Factuurregels</div>
        {items.map((it,i) => (
          <div key={i} style={{ display:"grid",gridTemplateColumns:"3fr .7fr .7fr 1fr .8fr auto",gap:8,marginBottom:8,alignItems:"end" }}>
            <Input label={i===0?"Omschrijving":undefined} value={it.description} onChange={e=>setItem(i,"description",e.target.value)} placeholder="Bijv. Webdesign" style={{ marginBottom:0 }} />
            <Input label={i===0?"Aantal":undefined} type="number" value={it.quantity} onChange={e=>setItem(i,"quantity",e.target.value)} style={{ marginBottom:0 }} />
            <Select label={i===0?"Eenheid":undefined} value={it.unit} onChange={e=>setItem(i,"unit",e.target.value)} style={{ marginBottom:0 }} options={[{value:"uur",label:"Uur"},{value:"stuk",label:"Stuk"},{value:"dag",label:"Dag"},{value:"project",label:"Project"}]} />
            <Input label={i===0?"Prijs":undefined} type="number" step="0.01" value={it.unit_price} onChange={e=>setItem(i,"unit_price",e.target.value)} style={{ marginBottom:0 }} />
            <div style={{ textAlign:"right",paddingBottom:10 }}><div style={{ fontSize:11,color:T.textLight }}>Subtotaal</div><div style={{ fontWeight:600,color:T.text }}>{fmt(Number(it.quantity)*Number(it.unit_price))}</div></div>
            {items.length>1 && <button onClick={()=>removeItem(i)} style={{ background:"none",border:"none",cursor:"pointer",color:T.red,fontSize:16,paddingBottom:10 }}>x</button>}
          </div>
        ))}
        <Btn small onClick={addItem} style={{ marginTop:8 }}>+ Regel toevoegen</Btn>
      </Card>
      <Card style={{ padding:24,marginBottom:16 }}>
        <div style={{ display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6 }}>
          <div style={{ display:"flex",gap:20 }}><span style={{ color:T.textMid }}>Subtotaal:</span><span style={{ fontWeight:600 }}>{fmt(subtotal)}</span></div>
          <div style={{ display:"flex",gap:20 }}><span style={{ color:T.textMid }}>BTW (21%):</span><span style={{ fontWeight:600 }}>{fmt(btwTotal)}</span></div>
          <div style={{ height:1,width:200,background:T.border,margin:"4px 0" }} />
          <div style={{ display:"flex",gap:20 }}><span style={{ fontWeight:700,fontSize:16 }}>Totaal:</span><span style={{ fontWeight:700,fontSize:18,color:T.brand }}>{fmt(total)}</span></div>
        </div>
      </Card>
      <Input label="Notities (optioneel)" value={form.notes} onChange={e=>set("notes",e.target.value)} placeholder="Bijv. Betaling graag binnen 14 dagen" />
      <div style={{ display:"flex",gap:10,justifyContent:"flex-end" }}>
        <Btn onClick={onCancel}>Annuleren</Btn>
        <Btn primary onClick={save} loading={saving}>Factuur opslaan</Btn>
      </div>
    </div>
  );
}

// KLANTEN
function KlantenPage() {
  const { company } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState("alle");
  const [form, setForm] = useState({ name:"",email:"",phone:"",stage:"lead",street:"",postal_code:"",city:"" });

  const load = useCallback(async () => {
    if (!company) return;
    const { data } = await supabase.from("clients").select("*").eq("company_id",company.id).order("created_at",{ascending:false});
    setClients(data||[]); setLoading(false);
  }, [company]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form.name) return;
    await supabase.from("clients").insert({...form,company_id:company.id});
    setForm({name:"",email:"",phone:"",stage:"lead",street:"",postal_code:"",city:""});
    setShowForm(false); load();
  };

  const filtered = filter==="alle"?clients:clients.filter(c=>c.stage===filter);

  return (
    <div>
      <div style={{ display:"flex",justifyContent:"space-between",marginBottom:22 }}>
        <div><h1 style={{ fontSize:24,fontWeight:700,color:T.text }}>Klanten</h1><p style={{ color:T.textLight,fontSize:13,marginTop:2 }}>{clients.length} contacten</p></div>
        <Btn primary onClick={()=>setShowForm(!showForm)}>{showForm?"Annuleren":"+ Nieuwe klant"}</Btn>
      </div>
      {showForm && <Card style={{ padding:24,marginBottom:16 }}>
        <h3 style={{ fontSize:16,fontWeight:700,color:T.text,marginBottom:16 }}>Nieuwe klant</h3>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
          <Input label="Naam / Bedrijfsnaam *" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Bijv. Studio De Vries" />
          <Input label="E-mail" type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="email@bedrijf.nl" />
          <Input label="Telefoon" value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} placeholder="06-12345678" />
          <div style={{ display:"grid",gridTemplateColumns:"1fr 2fr",gap:8 }}>
            <Input label="Postcode" value={form.postal_code} onChange={e=>setForm(f=>({...f,postal_code:e.target.value}))} placeholder="1015 AA" />
            <Input label="Plaats" value={form.city} onChange={e=>setForm(f=>({...f,city:e.target.value}))} placeholder="Amsterdam" />
          </div>
        </div>
        <div style={{ display:"flex",gap:10,marginTop:8 }}><Btn green onClick={save}>Opslaan</Btn><Btn onClick={()=>setShowForm(false)}>Annuleren</Btn></div>
      </Card>}
      <div style={{ display:"flex",gap:5,marginBottom:16 }}>
        {["alle","lead","prospect","klant","inactief"].map(f => (
          <button key={f} onClick={()=>setFilter(f)} style={{ padding:"6px 14px",borderRadius:8,border:`1px solid ${filter===f?T.brand:T.border}`,background:filter===f?T.brandBg:"white",color:filter===f?T.brand:T.textMid,fontSize:12,fontWeight:filter===f?600:400,cursor:"pointer",textTransform:"capitalize" }}>{f}</button>
        ))}
      </div>
      {loading ? <p style={{ color:T.textLight }}>Laden...</p> :
        filtered.length===0 ? (
          <Card style={{ padding:40,textAlign:"center" }}><div style={{ fontSize:40,marginBottom:10 }}>👥</div><p style={{ color:T.textLight }}>Nog geen klanten.</p><div style={{ marginTop:16 }}><Btn primary onClick={()=>setShowForm(true)}>+ Klant toevoegen</Btn></div></Card>
        ) : (
          <Card>{filtered.map(c => {
            const st = CLIENT_STAGES[c.stage]||CLIENT_STAGES.lead;
            return (<div key={c.id} style={{ padding:"14px 20px",borderBottom:`1px solid ${T.borderLight}`,display:"flex",alignItems:"center",gap:12 }}>
              <div style={{ width:36,height:36,borderRadius:10,background:`${st.c}20`,display:"flex",alignItems:"center",justifyContent:"center",color:st.c,fontWeight:700,fontSize:14,flexShrink:0 }}>{c.name?.charAt(0)?.toUpperCase()}</div>
              <div style={{ flex:1 }}><div style={{ fontWeight:600,color:T.text,fontSize:14 }}>{c.name}</div><div style={{ fontSize:12,color:T.textLight }}>{c.email}{c.city?` · ${c.city}`:""}</div></div>
              <Badge label={st.l} bg={st.bg} color={st.c} />
              <Select value={c.stage} onChange={async e=>{await supabase.from("clients").update({stage:e.target.value}).eq("id",c.id);load()}} options={Object.entries(CLIENT_STAGES).map(([k,v])=>({value:k,label:v.l}))} style={{ marginBottom:0,width:120,padding:"4px 8px",fontSize:11 }} />
              <button onClick={async()=>{if(confirm("Verwijderen?")){await supabase.from("clients").delete().eq("id",c.id);load()}}} style={{ background:"none",border:"none",cursor:"pointer",color:T.textLight,fontSize:14 }}>🗑</button>
            </div>);
          })}</Card>
        )}
    </div>
  );
}

// KOSTEN
function KostenPage() {
  const { company } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ description:"",amount:"",category:"overig",expense_date:new Date().toISOString().split("T")[0],supplier:"" });
  const CATS = { kantoor:"🏢",reiskosten:"🚗",software:"💻",marketing:"📣",verzekeringen:"🛡",telefoon_internet:"📱",opleiding:"📚",inkoop:"📦",auto:"🚙",overig:"📎" };

  const load = useCallback(async () => {
    if (!company) return;
    const { data } = await supabase.from("expenses").select("*").eq("company_id",company.id).order("expense_date",{ascending:false});
    setExpenses(data||[]); setLoading(false);
  }, [company]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form.description||!form.amount) return;
    await supabase.from("expenses").insert({...form,amount:Number(form.amount),btw_amount:Number(form.amount)*0.21,company_id:company.id});
    setForm({description:"",amount:"",category:"overig",expense_date:new Date().toISOString().split("T")[0],supplier:""});
    setShowForm(false); load();
  };

  return (
    <div>
      <div style={{ display:"flex",justifyContent:"space-between",marginBottom:22 }}>
        <div><h1 style={{ fontSize:24,fontWeight:700,color:T.text }}>Kosten & Bonnen</h1><p style={{ color:T.textLight,fontSize:13,marginTop:2 }}>{expenses.length} uitgaven · {fmt(expenses.reduce((s,e)=>s+Number(e.amount),0))} totaal</p></div>
        <Btn primary onClick={()=>setShowForm(!showForm)}>{showForm?"Annuleren":"+ Kosten boeken"}</Btn>
      </div>
      {showForm && <Card style={{ padding:24,marginBottom:16 }}>
        <h3 style={{ fontSize:16,fontWeight:700,color:T.text,marginBottom:16 }}>Nieuwe uitgave</h3>
        <div style={{ display:"grid",gridTemplateColumns:"2fr 1fr 1fr",gap:12 }}>
          <Input label="Omschrijving *" value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="Bijv. Adobe CC" />
          <Input label="Bedrag (excl. BTW) *" type="number" step="0.01" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} placeholder="49.99" />
          <Select label="Categorie" value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} options={Object.entries(CATS).map(([k,v])=>({value:k,label:`${v} ${k.replace("_"," ")}`}))} />
        </div>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
          <Input label="Leverancier" value={form.supplier} onChange={e=>setForm(f=>({...f,supplier:e.target.value}))} placeholder="Bijv. Adobe" />
          <Input label="Datum" type="date" value={form.expense_date} onChange={e=>setForm(f=>({...f,expense_date:e.target.value}))} />
        </div>
        <Btn green onClick={save}>Opslaan</Btn>
      </Card>}
      {loading ? <p style={{ color:T.textLight }}>Laden...</p> :
        expenses.length===0 ? (<Card style={{ padding:40,textAlign:"center" }}><div style={{ fontSize:40,marginBottom:10 }}>💳</div><p style={{ color:T.textLight }}>Nog geen kosten geboekt.</p></Card>) :
        (<Card>{expenses.map(e => (
          <div key={e.id} style={{ padding:"12px 20px",borderBottom:`1px solid ${T.borderLight}`,display:"flex",alignItems:"center",gap:12 }}>
            <span style={{ fontSize:20 }}>{CATS[e.category]||"📎"}</span>
            <div style={{ flex:1 }}><div style={{ fontWeight:600,color:T.text,fontSize:13 }}>{e.description}</div><div style={{ fontSize:11,color:T.textLight }}>{e.supplier}{e.supplier?" · ":""}{e.expense_date}</div></div>
            <div style={{ fontWeight:700,fontSize:15,color:T.red }}>{fmt(Number(e.amount))}</div>
            <Badge label={e.category.replace("_"," ")} bg={T.orangeBg} color={T.orange} />
          </div>
        ))}</Card>)}
    </div>
  );
}

// INSTELLINGEN
function InstellingenPage() {
  const { company, updateCompany, user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({...company});

  const save = async () => {
    setSaving(true);
    const { onboarding_completed,onboarding_step,user_id,id,created_at,updated_at,...updates } = form;
    await updateCompany(updates);
    setSaving(false); setSaved(true); setTimeout(()=>setSaved(false),3000);
  };

  return (
    <div style={{ maxWidth:640 }}>
      <h1 style={{ fontSize:24,fontWeight:700,color:T.text,marginBottom:22 }}>Instellingen</h1>
      <Card style={{ padding:24,marginBottom:16 }}>
        <h3 style={{ fontSize:16,fontWeight:700,color:T.text,marginBottom:16 }}>Bedrijfsgegevens</h3>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 }}>
          <Input label="Bedrijfsnaam" value={form.company_name||""} onChange={e=>setForm(f=>({...f,company_name:e.target.value}))} />
          <Select label="Bedrijfsvorm" value={form.company_type||"zzp"} onChange={e=>setForm(f=>({...f,company_type:e.target.value}))} options={[{value:"zzp",label:"ZZP"},{value:"vof",label:"VOF"},{value:"bv",label:"B.V."}]} />
          <Input label="KVK-nummer" value={form.kvk_number||""} onChange={e=>setForm(f=>({...f,kvk_number:e.target.value}))} />
          <Input label="BTW-nummer" value={form.btw_number||""} onChange={e=>setForm(f=>({...f,btw_number:e.target.value}))} />
          <Input label="IBAN" value={form.iban||""} onChange={e=>setForm(f=>({...f,iban:e.target.value}))} />
          <Input label="Telefoon" value={form.phone||""} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} />
        </div>
        <h3 style={{ fontSize:16,fontWeight:700,color:T.text,marginBottom:16,marginTop:24 }}>Adres</h3>
        <div style={{ display:"grid",gridTemplateColumns:"3fr 1fr",gap:12 }}>
          <Input label="Straat" value={form.street||""} onChange={e=>setForm(f=>({...f,street:e.target.value}))} />
          <Input label="Nr." value={form.house_number||""} onChange={e=>setForm(f=>({...f,house_number:e.target.value}))} />
        </div>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 2fr",gap:12 }}>
          <Input label="Postcode" value={form.postal_code||""} onChange={e=>setForm(f=>({...f,postal_code:e.target.value}))} />
          <Input label="Plaats" value={form.city||""} onChange={e=>setForm(f=>({...f,city:e.target.value}))} />
        </div>
        <div style={{ display:"flex",gap:10,marginTop:8 }}>
          <Btn primary onClick={save} loading={saving}>Opslaan</Btn>
          {saved && <span style={{ color:T.green,fontSize:13,fontWeight:600,display:"flex",alignItems:"center" }}>Opgeslagen!</span>}
        </div>
      </Card>
      <Card style={{ padding:24 }}>
        <h3 style={{ fontSize:16,fontWeight:700,color:T.text,marginBottom:12 }}>Account</h3>
        <p style={{ fontSize:13,color:T.textMid,marginBottom:4 }}>Ingelogd als: <strong>{user?.email}</strong></p>
        <p style={{ fontSize:13,color:T.textMid }}>Plan: <strong>{company?.plan==="zzp_compleet"?"ZZP Compleet":company?.plan==="mkb_pro"?"MKB Pro":"Gratis"}</strong></p>
      </Card>
    </div>
  );
}

// ROOT
export default function App() {
  return (
    <div style={{ fontFamily:"'DM Sans',system-ui,-apple-system,sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600;9..40,700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}::selection{background:${T.brand};color:white}
        input,select,textarea{font-family:inherit}
        ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-thumb{background:#CBD5E1;border-radius:3px}
      `}</style>
      <AuthProvider><AppRouter /></AuthProvider>
    </div>
  );
}

function AppRouter() {
  const { user, company, loading } = useAuth();
  if (loading) return (
    <div style={{ height:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:T.bg }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ width:48,height:48,borderRadius:14,background:`linear-gradient(135deg,${T.brand},${T.brandLight})`,display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:12 }}>
          <span style={{ color:"white",fontWeight:800,fontSize:22,fontFamily:"Georgia,serif" }}>O</span>
        </div>
        <p style={{ color:T.textLight,fontSize:14 }}>Laden...</p>
      </div>
    </div>
  );
  if (!user) return <AuthPage />;
  if (company && !company.onboarding_completed) return <OnboardingWizard />;
  return <ProtectedApp />;
}
