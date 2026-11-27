import React from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import "./style.css";

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && anon ? createClient(url, anon) : null;

function App() {
  const [role, setRole] = React.useState("retailer");
  const [identity, setIdentity] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [session, setSession] = React.useState(null);
  const [profile, setProfile] = React.useState(null);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [retailer, setRetailer] = React.useState(null);
  const [orders, setOrders] = React.useState([]);
  const [payments, setPayments] = React.useState([]);
  const [crates, setCrates] = React.useState([]);

  React.useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => {
      if (data.session) { setSession(data.session); loadProfile(data.session); }
    });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s) loadProfile(s); else { setProfile(null); setRetailer(null); }
    });
    return () => subscription.unsubscribe();
  }, []);

  async function loadProfile(s) {
    const {data, error} = await supabase.from("profiles").select("role, retailer_id").eq("id", s.user.id).single();
    if (error) { setMessage("Could not load account profile. Ask the administrator to check your account."); return; }
    setProfile(data);
    if (data.role === "retailer") {
      const [r,o,p,c] = await Promise.all([
        supabase.from("retailers").select("id, retailer_code, name").eq("id", data.retailer_id).single(),
        supabase.from("orders").select("id, order_date, notes").eq("retailer_id", data.retailer_id).order("order_date",{ascending:false}),
        supabase.from("payments").select("id, amount, payment_date, payment_method").eq("retailer_id", data.retailer_id).order("payment_date",{ascending:false}),
        supabase.from("crate_transactions").select("id, transaction_type, quantity, transaction_date").eq("retailer_id", data.retailer_id).order("transaction_date",{ascending:false})
      ]);
      setRetailer(r.data); setOrders(o.data||[]); setPayments(p.data||[]); setCrates(c.data||[]);
    }
  }

  async function login(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (!supabase) throw new Error("App setup is incomplete. Add the Supabase URL and publishable key in Vercel environment variables.");
      if (role === "admin") {
        const {error} = await supabase.auth.signInWithPassword({phone: identity.trim(), password});
        if (error) throw error;
      } else {
        const {data, error} = await supabase.functions.invoke("retailer-login", {body:{retailer_code:identity.trim().toUpperCase(), password}});
        if (error) throw error;
        if (!data?.access_token || !data?.refresh_token) throw new Error(data?.error || "Retailer login failed.");
        const {error: authError} = await supabase.auth.setSession({access_token:data.access_token, refresh_token:data.refresh_token});
        if (authError) throw authError;
      }
    } catch (err) { setMessage(err.message || "Login failed."); }
    finally { setBusy(false); }
  }

  async function logout() { await supabase.auth.signOut(); setSession(null); setProfile(null); setRetailer(null); setIdentity(""); setPassword(""); }

  if (!supabase) return <main className="shell"><section className="panel"><h1>M/S BABA DIARY</h1><p>Online app setup is incomplete.</p><p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in your hosting environment variables, then redeploy.</p></section></main>;

  if (!session || !profile) return <main className="shell"><section className="panel">
    <div className="brand">🥛</div><h1>M/S BABA DIARY</h1><p className="muted">Dairy business management</p>
    <div className="tabs"><button className={role==="retailer"?"active":""} onClick={()=>setRole("retailer")}>Retailer Login</button><button className={role==="admin"?"active":""} onClick={()=>setRole("admin")}>Admin Login</button></div>
    <form onSubmit={login}>
      <label>{role==="admin"?"Admin mobile number":"Retailer ID"}</label>
      <input value={identity} onChange={e=>setIdentity(e.target.value)} placeholder={role==="admin"?"+91 mobile number":"e.g. R001"} required autoComplete="username"/>
      <label>Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/>
      <button className="primary" disabled={busy}>{busy?"Please wait…":"Log in"}</button>
    </form>
    {message && <p className="error">{message}</p>}
    <p className="small muted">Retailer accounts are created by the administrator. Contact the admin if you need an account.</p>
  </section></main>;

  if (profile.role === "admin") return <main className="shell"><section className="panel wide"><header><div><h1>M/S BABA DIARY</h1><p className="muted">Administrator dashboard</p></div><button onClick={logout}>Log out</button></header><h2>Welcome, Admin</h2><p>Your admin account is connected. Retailer management, orders, payments and crate-management screens will be added in the next build.</p><p className="notice">Only use real customer information after the server-side retailer account creation and access-control setup has been tested.</p></section></main>;

  const crateBalance = crates.reduce((sum,x)=>sum+(x.transaction_type==="delivered"?x.quantity:-x.quantity),0);
  return <main className="shell"><section className="panel wide"><header><div><h1>M/S BABA DIARY</h1><p className="muted">Retailer account</p></div><button onClick={logout}>Log out</button></header>
    <h2>{retailer?.name || "Retailer"}</h2><p className="code">{retailer?.retailer_code}</p>
    <div className="stats"><div><span>Pending crates</span><b>{crateBalance}</b></div><div><span>Orders</span><b>{orders.length}</b></div><div><span>Payments</span><b>{payments.length}</b></div></div>
    <h3>Recent orders</h3>{orders.length?<ul>{orders.map(x=><li key={x.id}>{x.order_date} {x.notes||""}</li>)}</ul>:<p className="muted">No orders recorded yet.</p>}
    <h3>Payment history</h3>{payments.length?<ul>{payments.map(x=><li key={x.id}>{x.payment_date} — ₹{x.amount} {x.payment_method||""}</li>)}</ul>:<p className="muted">No payments recorded yet.</p>}
    <h3>Crate history</h3>{crates.length?<ul>{crates.map(x=><li key={x.id}>{x.transaction_date} — {x.transaction_type}: {x.quantity}</li>)}</ul>:<p className="muted">No crate transactions yet.</p>}
  </section></main>;
}

createRoot(document.getElementById("root")).render(<App/>);
