export const config = {
  matcher: '/(.*)',
};

export default async function middleware(request) {
  const url = new URL(request.url);

  // --- EXCEÇÃO PARA ARQUIVOS ESTÁTICOS ---
  // Permite que as imagens e o PDF base carreguem sem pedir senha. 
  // Sem isso, a logo ficaria com imagem quebrada na tela de login.
  if (
    url.pathname.includes('/logo.png') || 
    url.pathname.includes('/qrcode_pix.jpg') || 
    url.pathname.includes('/favicon.png') || 
    url.pathname.includes('/icon-192.png') || 
    url.pathname.includes('/icon-512.png') || 
    url.pathname.includes('/apple-touch-icon.png') || 
    url.pathname.includes('/manifest.json') || 
    url.pathname.includes('/sw.js') || 
    url.pathname.includes('/template_limpo.pdf')
  ) {
    return; // Passa direto pela segurança
  }

  // 0. Rota de logout: encerra a sessão limpando o cookie
  if (url.pathname === '/logout') {
    return new Response(null, {
      status: 302,
      headers: {
        'Location': '/',
        'Set-Cookie': 'sessao_ativa=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict'
      }
    });
  }

  // 1. Intercepta o envio do formulário de login (quando clica em "Entrar")
  if (request.method === 'POST' && url.pathname === '/login-auth') {
    const text = await request.text();
    const params = new URLSearchParams(text);
    const user = (params.get('usuario') || '').trim();
    const pass = params.get('senha') || '';
    const permanecer = params.get('permanecer') === '1';

    // Autentica via Supabase RPC (hash bcrypt protegido com RLS)
    let autenticado = false;
    try {
      const supaUrl = process.env.SUPABASE_URL || 'https://mhlelxiimmvkgdjmoioh.supabase.co';
      const supaKey = process.env.SUPABASE_KEY || 'sb_publishable_Ek3mMzIhUUc0wD30BqDPWA_XDkXA8mR';
      const rpcRes = await fetch(`${supaUrl}/rest/v1/rpc/verificar_login`, {
        method: 'POST',
        headers: {
          'apikey': supaKey,
          'Authorization': `Bearer ${supaKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ p_usuario: user, p_senha: pass })
      });
      if (rpcRes.ok) {
        const result = await rpcRes.json();
        autenticado = result === true;
      }
    } catch {}

    // Fallback seguro com variáveis de ambiente da Vercel (caso indisponibilidade temporária)
    if (!autenticado && process.env.AUTH_USER && process.env.AUTH_PASS) {
      autenticado = (user === process.env.AUTH_USER && pass === process.env.AUTH_PASS);
    }

    if (autenticado) {
      // Login aceito: 30 dias se "permanecer conectado", senão 1 hora
      const maxAge = permanecer ? 2592000 : 3600;
      return new Response(null, {
        status: 302,
        headers: {
          'Location': '/',
          'Set-Cookie': `sessao_ativa=true; Max-Age=${maxAge}; Path=/; HttpOnly; SameSite=Strict`
        }
      });
    } else {
      // Login negado: Redireciona avisando do erro
      return new Response(null, {
        status: 302,
        headers: {
          'Location': '/?erro=1'
        }
      });
    }
  }

  // 2. Verifica se a sessão está ativa a cada acesso
  const cookieHeader = request.headers.get('cookie') || '';
  if (cookieHeader.includes('sessao_ativa=true')) {
    // Se tiver o cookie e ele não estiver vencido, carrega o site normalmente
    return; 
  }

  // 3. Se a sessão expirou (bateu 1 hora) ou não logou, exibe a tela de login personalizada
  const erroMsg = url.searchParams.has('erro') 
    ? '<p class="text-red-500 text-sm font-bold text-center mb-4">Usuário ou senha incorretos!</p>' 
    : '';

  const htmlLogin = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Acesso Restrito - Stefane Albuquerque</title>
        <link rel="icon" type="image/png" href="favicon.png">
        <link rel="apple-touch-icon" href="apple-touch-icon.png">
        <link rel="manifest" href="manifest.json">
        <meta name="theme-color" content="#db2777">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="default">
        <meta name="apple-mobile-web-app-title" content="Propostas">
        <script src="https://cdn.tailwindcss.com"></script>
    </head>
    <body class="bg-gray-100 flex items-center justify-center min-h-screen p-4">
        <div class="bg-white p-8 rounded-lg shadow-lg w-full max-w-sm flex flex-col items-center">
            
            <!-- LOGO INSERIDA NO LOGIN -->
            <img src="logo.png" alt="Logo" class="mb-4 max-h-20 object-contain">
            
            <h1 class="text-2xl font-bold text-center mb-6 text-pink-600">Acesso Restrito</h1>
            
            ${erroMsg}
            
            <form id="loginForm" action="/login-auth" method="POST" class="flex flex-col gap-4 w-full">
                <div>
                    <label class="block text-gray-700 font-bold mb-2">Usuário</label>
                    <input type="text" id="usuarioInput" name="usuario" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-500" required>
                </div>
                <div>
                    <label class="block text-gray-700 font-bold mb-2">Senha</label>
                    <div class="relative">
                        <input type="password" id="senhaInput" name="senha" class="w-full px-3 py-2 pr-10 border rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-500" required>
                        <button type="button" id="toggleSenhaBtn" aria-label="Mostrar ou ocultar senha" class="absolute inset-y-0 right-0 px-3 flex items-center text-gray-400 hover:text-pink-600 transition">
                            <svg id="iconeOlhoAberto" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            <svg id="iconeOlhoFechado" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="flex flex-col gap-2 text-sm text-gray-600">
                    <label class="inline-flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" id="salvarLoginChk" class="rounded text-pink-600 focus:ring-pink-500">
                        <span>Salvar informações de login</span>
                    </label>
                    <label class="inline-flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" id="permanecerChk" name="permanecer" value="1" class="rounded text-pink-600 focus:ring-pink-500">
                        <span>Permanecer conectado</span>
                    </label>
                </div>
                <button type="submit" class="w-full bg-pink-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-pink-700 transition duration-300">
                    Entrar
                </button>
            </form>

            <script>
                (function () {
                    const userEl = document.getElementById('usuarioInput');
                    const passEl = document.getElementById('senhaInput');
                    const toggleBtn = document.getElementById('toggleSenhaBtn');
                    const olhoAberto = document.getElementById('iconeOlhoAberto');
                    const olhoFechado = document.getElementById('iconeOlhoFechado');
                    const salvarEl = document.getElementById('salvarLoginChk');
                    const formEl = document.getElementById('loginForm');
                    const key = 'stefane_login_salvo';

                    if (toggleBtn && passEl) {
                        toggleBtn.addEventListener('click', () => {
                            const mostrar = passEl.type === 'password';
                            passEl.type = mostrar ? 'text' : 'password';
                            olhoAberto.classList.toggle('hidden', mostrar);
                            olhoFechado.classList.toggle('hidden', !mostrar);
                        });
                    }

                    try {
                        const saved = JSON.parse(localStorage.getItem(key) || 'null');
                        if (saved && saved.u) {
                            userEl.value = saved.u;
                            passEl.value = saved.p || '';
                            salvarEl.checked = true;
                        }
                    } catch {}

                    formEl.addEventListener('submit', () => {
                        if (salvarEl.checked) {
                            localStorage.setItem(key, JSON.stringify({ u: userEl.value, p: passEl.value }));
                        } else {
                            localStorage.removeItem(key);
                        }
                    });
                })();
            </script>

            <!-- Rodapé adicionado aqui -->
            <div class="mt-8 pt-4 border-t border-gray-200 flex justify-between items-center w-full text-[10px] text-gray-400">
                <span class="text-left">Todos os direitos reservados &reg;</span>
                <span class="text-right">Desenvolvido por Caio Hernane Costa Lima</span>
            </div>
        </div>
    </body>
    </html>
  `;

  return new Response(htmlLogin, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0' // Evita que o navegador faça cache da tela de bloqueio
    }
  });
}