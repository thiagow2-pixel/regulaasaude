import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { email, password, nome, role, municipio_id, primeiro_acesso } = await req.json();

    if (!email || !password || !nome || !role) {
      return new Response(
        JSON.stringify({ error: "email, password, nome e role são obrigatórios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verificar se usuário já existe
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(u => u.email === email);

    let userId: string;

    if (existingUser) {
      // Atualizar senha e confirmar email do usuário existente
      const { data: updatedUser, error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        existingUser.id,
        { password, email_confirm: true, user_metadata: { nome, role, municipio_id: municipio_id ?? null } }
      );
      if (updateError) throw updateError;
      userId = existingUser.id;
    } else {
      // Criar novo usuário
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nome, role, municipio_id: municipio_id ?? null },
      });
      if (authError) throw authError;
      userId = authData.user!.id;
    }

    // Upsert profile
    const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
      id: userId,
      nome,
      email,
      role,
      municipio_id: municipio_id ?? null,
      primeiro_acesso: primeiro_acesso === true ? true : false,
    });
    if (profileError) {
      console.error("Profile error:", JSON.stringify(profileError));
    }

    // Upsert user_roles (delete old + insert new to avoid unique conflict)
    await supabaseAdmin.from("user_roles").delete().eq("user_id", userId);
    const { error: roleError } = await supabaseAdmin.from("user_roles").insert({
      user_id: userId,
      role,
      municipio_id: municipio_id ?? null,
    });

    if (roleError) {
      console.error("Role error:", JSON.stringify(roleError));
      throw new Error("Erro ao atribuir role: " + roleError.message);
    }

    return new Response(
      JSON.stringify({ success: true, user_id: userId, email, role }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
