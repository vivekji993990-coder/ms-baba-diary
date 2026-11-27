// Deploy this function before creating retailer accounts.
// Call only from an authenticated admin session; verify admin role server-side.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok",{headers:cors});
  try {
    const url=Deno.env.get("SUPABASE_URL")!, service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin=createClient(url,service);
    const token=req.headers.get("Authorization")?.replace("Bearer ","");
    if (!token) return Response.json({error:"Unauthorized"},{status:401,headers:cors});
    const {data:{user},error:userError}=await admin.auth.getUser(token);
    if (userError || !user) return Response.json({error:"Unauthorized"},{status:401,headers:cors});
    const {data: profile}=await admin.from("profiles").select("role").eq("id",user.id).single();
    if (profile?.role!=="admin") return Response.json({error:"Admin access required."},{status:403,headers:cors});
    const {name, phone, password}=await req.json();
    if (!name || !phone || !password || String(password).length<10) return Response.json({error:"Name, phone and a password of at least 10 characters are required."},{status:400,headers:cors});
    const {data: retailer,error: retailerError}=await admin.from("retailers").insert({name,phone}).select("id,retailer_code").single();
    if (retailerError) throw retailerError;
    const {data: created,error: createError}=await admin.auth.admin.createUser({phone, password, phone_confirm:true});
    if (createError) { await admin.from("retailers").delete().eq("id",retailer.id); throw createError; }
    const {error: profileError}=await admin.from("profiles").insert({id:created.user.id,role:"retailer",retailer_id:retailer.id});
    if (profileError) { await admin.auth.admin.deleteUser(created.user.id); await admin.from("retailers").delete().eq("id",retailer.id); throw profileError; }
    return Response.json({retailer_code:retailer.retailer_code},{headers:cors});
  } catch (e) { return Response.json({error:e.message||"Could not create retailer."},{status:400,headers:cors}); }
});
