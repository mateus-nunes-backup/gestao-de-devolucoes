'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuth } from '@/components/auth-provider';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      await login(username, password);
      toast.success('Sessão iniciada');
      router.replace('/');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Falha no login');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2 bg-[#090e1a] font-sans text-white overflow-hidden">
      
      {/* Coluna 1: Painel Promocional (Esquerda) - Oculto em Mobile */}
      <div className="relative hidden lg:flex flex-col justify-between p-16 bg-[#060b16] border-r border-white/5 overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute left-[-20%] top-[-20%] h-[500px] w-[500px] rounded-full bg-[#ea8f4d]/10 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] h-[350px] w-[350px] rounded-full bg-[#c35633]/10 blur-[100px]" />

        {/* Top Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-[#ffd06f] via-[#ea8f4d] to-[#c35633] text-lg font-black text-[#0c152c] shadow-[0_8px_20px_rgba(234,143,77,0.25)]">
            GD
          </div>
          <span className="text-lg font-bold tracking-tight text-white">Gestão Danny</span>
        </div>

        {/* Center Promotional Content */}
        <div className="relative z-10 my-auto max-w-lg">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#ea8f4d]">Operação de Pós-Venda</span>
          <h2 className="mt-4 text-4xl font-black leading-tight text-white xl:text-5xl">
            Controle absoluto sobre suas devoluções.
          </h2>
          <p className="mt-6 text-base text-[#94a3b8] leading-relaxed">
            Centralize e administre todas as devoluções físicas e financeiras de sua operação multicanal. Evite prejuízos e aumente a produtividade da sua equipe.
          </p>

          {/* Feature list */}
          <div className="mt-10 grid gap-6">
            <div className="flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#ea8f4d]">⚡</div>
              <div>
                <h3 className="text-sm font-bold text-white">Carga em Lote em Segundos</h3>
                <p className="mt-1 text-xs text-[#64748b]">Importe planilhas massivas de qualquer canal de vendas instantaneamente.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#ea8f4d]">🔒</div>
              <div>
                <h3 className="text-sm font-bold text-white">Políticas e Perfis de Acesso</h3>
                <p className="mt-1 text-xs text-[#64748b]">Controle o que cada operador pode ver ou gerenciar no painel administrativo.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#ea8f4d]">📊</div>
              <div>
                <h3 className="text-sm font-bold text-white">Relatórios e Backups Claros</h3>
                <p className="mt-1 text-xs text-[#64748b]">Exporte para Excel com filtros ativos ou salve backups locais em JSON.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 text-xs text-[#475569]">
          &copy; 2026 Gestão Danny. Todos os direitos reservados.
        </div>
      </div>

      {/* Coluna 2: Formulário de Login (Direita) */}
      <div className="relative flex items-center justify-center p-6 sm:p-12">
        {/* Glow Effects for Mobile view background */}
        <div className="absolute right-[-10%] top-[-10%] h-80 w-80 rounded-full bg-[#ea8f4d]/5 blur-[80px] lg:hidden" />
        
        <div className="relative w-full max-w-md rounded-[32px] border border-white/10 bg-[#0f172a]/60 p-8 shadow-[0_32px_100px_rgba(0,0,0,0.5)] backdrop-blur-2xl lg:bg-transparent lg:border-none lg:shadow-none lg:backdrop-blur-none transition-all duration-300">
          
          {/* Logo Header (Visible on Mobile only) */}
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#ffd06f] via-[#ea8f4d] to-[#c35633] text-xl font-black text-[#0c152c] shadow-[0_8px_24px_rgba(234,143,77,0.3)]">
              GD
            </div>
            <h1 className="mt-4 text-2xl font-black text-white">Gestão Danny</h1>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.25em] text-[#ea8f4d]">Painel de Devoluções</p>
          </div>

          <div className="mb-8 hidden lg:block">
            <h1 className="text-3xl font-black text-white tracking-tight">Acessar a conta</h1>
            <p className="mt-2 text-sm text-[#94a3b8]">Insira suas credenciais para entrar no painel de controle.</p>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-5">
            <div className="grid gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">Usuário</label>
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#1e293b]/40 px-4 py-3.5 text-sm text-white outline-none transition-all placeholder:text-[#475569] focus:border-[#ea8f4d] focus:bg-[#1e293b]/60"
                placeholder="Digite seu usuário"
                autoComplete="username"
              />
            </div>
            <div className="grid gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">Senha</label>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#1e293b]/40 px-4 py-3.5 text-sm text-white outline-none transition-all placeholder:text-[#475569] focus:border-[#ea8f4d] focus:bg-[#1e293b]/60"
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-3 w-full rounded-2xl bg-gradient-to-r from-[#ffd06f] to-[#ea8f4d] py-3.5 text-sm font-black text-[#0c152c] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? 'Conectando...' : 'Entrar no Painel'}
            </button>
          </form>
        </div>
      </div>

    </div>
  );
}
