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
    const authHeader = req.headers.get("Authorization")!;
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // Verificar se o usuário solicitante tem permissão (Admin ou Master)
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), { status: 401, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Consulta com privilégio de serviço (evita bloqueio de RLS/permissões) e aceita múltiplas linhas
    const [{ data: rolesData }, { data: profileData }] = await Promise.all([
      supabaseAdmin.from("user_roles").select("role").eq("user_id", user.id),
      supabaseAdmin.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    ]);

    const allowed = ["master_saas", "admin_municipal"];
    const userRoles = [
      ...(rolesData ?? []).map((r: { role: string }) => r.role),
      ...(profileData?.role ? [profileData.role] : []),
    ];

    if (!userRoles.some((r) => allowed.includes(r))) {
      console.error("Permissão negada para", user.id, userRoles);
      return new Response(JSON.stringify({ error: "Permissão insuficiente" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { email, password, nome, role, municipio_id, primeiro_acesso, posto_id } = await req.json();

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
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        existingUser.id,
        { password, email_confirm: true, user_metadata: { nome, role, municipio_id: municipio_id ?? null } }
      );
      if (updateError) throw updateError;
      userId = existingUser.id;
    } else {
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
      posto_id: posto_id ?? null,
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
      posto_id: posto_id ?? null,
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
