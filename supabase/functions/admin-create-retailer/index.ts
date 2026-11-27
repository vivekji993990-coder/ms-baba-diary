
import React from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import "./style.css";

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && anon ? createClient(url, anon) : null;

function App() {
  const [role, setRole] = React.useState("admin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [session, setSession] = React.useState(null);
  const [profile, setProfile] = React.useState(null);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [retailer, setRetailer] = React.useState(null);
  const [orders, setOrders] = React.useState([]);
  const [payments, setPayments] = React.useState([]);
  const [crates, setCrates] = React.useState([]);

  async function loadProfile(s) {
    const { data, error } = await supabase
      .from("profiles")
      .select("role, retailer_id")
      .eq("id", s.user.id)
      .single();

    if (error) {
      setMessage("Account profile not found. Please contact admin.");
      return;
    }

    setProfile(data);

    if (data.role === "retailer") {
      const [r, o, p, c] = await Promise.all([
        supabase.from("retailers")
          .select("id, retailer_code, name")
          .eq("id", data.retailer_id).single(),

        supabase.from("orders")
          .select("id, order_date, notes")
          .eq("retailer_id", data.retailer_id)
          .order("order_date", { ascending: false }),

        supabase.from("payments")
          .select("id, amount, payment_date, payment_method")
          .eq("retailer_id", data.retailer_id)
          .order("payment_date", { ascending: false }),

        supabase.from("crate_transactions")
          .select("id, transaction_type, quantity, transaction_date")
          .eq("retailer_id", data.retailer_id)
          .order("transaction_date", { ascending: false })
      ]);

      setRetailer(r.data);
      setOrders(o.data || []);
      setPayments(p.data || []);
      setCrates(c.data || []);
    }
  }

  React.useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setSession(data.session);
        loadProfile(data.session);
      }
    });

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, s) => {
        setSession(s);
        if (!s) {
          setProfile(null);
          setRetailer(null);
        }
      });

    return () => subscription.unsubscribe();
  }, []);

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      if (!supabase) {
        throw new Error("Supabase configuration is missing.");
      }

      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password
        });

      if (error) throw error;

      setSession(data.session);
      await loadProfile(data.session);

    } catch (err) {
      setMessage(err.message || "Login failed.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setRetailer(null);
    setEmail("");
    setPassword("");
  }

  if (!supabase) {
    return (
      <main className="shell">
        <section className="panel">
          <h1>M/S BABA DIARY</h1>
          <p>Supabase setup is incomplete.</p>
          <p>Check Vercel environment variables.</p>
        </section>
      </main>
    );
  }

  if (!session || !profile) {
    return (
      <main className="shell">
        <section className="panel">
          <div className="brand">🥛</div>
          <h1>M/S BABA DIARY</h1>
          <p className="muted">Dairy business management</p>

          <div className="tabs">
            <button
              className={role === "admin" ? "active" : ""}
              onClick={() => setRole("admin")}
            >
              Admin Login
            </button>

            <button
              className={role === "retailer" ? "active" : ""}
              onClick={() => setRole("retailer")}
            >
              Retailer Login
            </button>
          </div>

          <form onSubmit={login}>
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Enter your email address"
              autoComplete="username"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />

            <button className="primary" disabled={busy}>
              {busy ? "Please wait..." : "Sign in"}
            </button>
          </form>

          {message && <p className="error">{message}</p>}

          <p className="small muted">
            Retailer accounts are created by the administrator.
          </p>
        </section>
      </main>
    );
  }

  if (profile.role === "admin") {
    return (
      <main className="shell">
        <section className="panel wide">
          <header>
            <div>
              <h1>M/S BABA DIARY</h1>
              <p>Administrator dashboard</p>
            </div>
            <button onClick={logout}>Log out</button>
          </header>

          <h2>Welcome, Admin</h2>
          <p>Admin account successfully connected.</p>
          <p>Manage retailer accounts, orders, payments and crate records.</p>
        </section>
      </main>
    );
  }

  const crateBalance = crates.reduce(
    (sum, x) =>
      sum + (x.transaction_type === "delivered"
        ? x.quantity
        : -x.quantity),
    0
  );

  return (
    <main className="shell">
      <section className="panel wide">
        <header>
          <div>
            <h1>M/S BABA DIARY</h1>
            <p>Retailer account</p>
          </div>
          <button onClick={logout}>Log out</button>
        </header>

        <h2>{retailer?.name || "Retailer"}</h2>
        <p>{retailer?.retailer_code}</p>

        <div className="stats">
          <div><span>Pending crates</span><b>{crateBalance}</b></div>
          <div><span>Orders</span><b>{orders.length}</b></div>
          <div><span>Payments</span><b>{payments.length}</b></div>
        </div>

        <h3>Recent orders</h3>
        {orders.length ? orders.map(x =>
          <p key={x.id}>{x.order_date} {x.notes || ""}</p>
        ) : <p>No orders recorded yet.</p>}

        <h3>Payment history</h3>
        {payments.length ? payments.map(x =>
          <p key={x.id}>
            {x.payment_date} — ₹{x.amount} {x.payment_method || ""}
          </p>
        ) : <p>No payments recorded yet.</p>}

        <h3>Crate history</h3>
        {crates.length ? crates.map(x =>
          <p key={x.id}>
            {x.transaction_date} — {x.transaction_type}: {x.quantity}
          </p>
        ) : <p>No crate transactions yet.</p>}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
