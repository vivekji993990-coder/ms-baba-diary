import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers:cors});
  try {
    const {retailer_code, password} = await req.json();
    if (!retailer_code || !password) return Response.json({error:"Retailer ID and password are required."},{status:400,headers:cors});
    const url = Deno.env.get("SUPABASE_URL")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const admin = createClient(url, service);
    const {data: retailer, error} = await admin.from("retailers").select("id, phone").eq("retailer_code", String(retailer_code).trim().toUpperCase()).single();
    if (error || !retailer?.phone) return Response.json({error:"Invalid retailer ID or password."},{status:401,headers:cors});
    const auth = createClient(url, anon);
    const {data, error: signInError} = await auth.auth.signInWithPassword({phone:retailer.phone, password});
    if (signInError || !data.session) return Response.json({error:"Invalid retailer ID or password."},{status:401,headers:cors});
    return Response.json({access_token:data.session.access_token, refresh_token:data.session.refresh_token},{headers:cors});
  } catch { return Response.json({error:"Unable to sign in."},{status:400,headers:cors}); }
});
