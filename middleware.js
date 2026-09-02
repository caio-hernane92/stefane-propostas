export const config = {
  // Protege o site inteiro
  matcher: '/(.*)',
};

export default function middleware(request) {
  const basicAuth = request.headers.get('authorization');

  if (basicAuth) {
    const authValue = basicAuth.split(' ')[1];
    // Decodifica o usuário e senha inseridos
    const [user, password] = atob(authValue).split(':');

    // Compara com as variáveis de segurança lá da Vercel
    if (user === process.env.AUTH_USER && password === process.env.AUTH_PASS) {
      return; 
    }
  }

  // Se não estiver logado, exibe a tela de login nativa
  return new Response('Acesso negado. Credenciais inválidas.', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Acesso Restrito"',
    },
  });
}