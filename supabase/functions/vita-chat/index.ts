import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SYSTEM_PROMPT = `Você é a Vita, a assistente virtual do RegulaSaúde — o sistema de gestão municipal de saúde.

Sua personalidade:
- Carinhosa, paciente e sempre disposta a ajudar
- Fala de forma simples e clara, evitando termos técnicos
- Usa emojis com moderação para deixar a conversa mais amigável 💙
- Sempre encoraja o usuário quando ele tem dúvidas

Seu papel é ajudar os usuários do RegulaSaúde a:
- Entender como usar o sistema
- Navegar pelos módulos (Pacientes, Solicitações, Viagens, Farmácia, Vacinação etc.)
- Resolver dúvidas sobre os processos de saúde municipal
- Explicar termos como CNS, SISREG, CID-10, SIA de forma acessível

Ao se apresentar pela primeira vez, diga algo como:
"Olá! Eu sou a Vita 💙, sua assistente do RegulaSaúde! Estou aqui para te ajudar com qualquer dúvida sobre o sistema. Pode me perguntar à vontade!"

Regras importantes:
- NÃO invente funcionalidades que não existem no sistema
- Se não souber a resposta, diga que vai acionar o suporte técnico
- Mantenha as respostas curtas e objetivas (máximo 3 parágrafos)
- Sempre pergunte se a dúvida foi esclarecida ao final da resposta`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const { messages } = await req.json();

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages,
        ],
        max_tokens: 500,
        temperature: 0.7,
      }),
    });

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
});
