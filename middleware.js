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
    const user = params.get('usuario');
    const pass = params.get('senha');
    const permanecer = params.get('permanecer') === '1';

    // Valida com as variáveis seguras da Vercel
    if (user === process.env.AUTH_USER && pass === process.env.AUTH_PASS) {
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
                    <input type="password" id="senhaInput" name="senha" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-pink-500" required>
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
                    const salvarEl = document.getElementById('salvarLoginChk');
                    const formEl = document.getElementById('loginForm');
                    const key = 'stefane_login_salvo';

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