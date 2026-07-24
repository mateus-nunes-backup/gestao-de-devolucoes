'use client';

import { useEffect, useState } from 'react';
import { api, formatMoney, formatDate, type RecordData } from '@/lib/api';

export default function DashboardPage() {
  const [kpis, setKpis] = useState<{
    total: number;
    analysis: number;
    approved: number;
    rejected: number;
    reimbursement: number;
    rejectedValue: number;
    analysisPct: number;
    rejectedPct: number;
  } | null>(null);
  const [statusBreakdown, setStatusBreakdown] = useState<{ label: string; count: number }[]>([]);
  const [stores, setStores] = useState<{ store: string; count: number; percentage: number }[]>([]);
  const [recent, setRecent] = useState<RecordData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [kpiData, statusData, storesData, recentData] = await Promise.all([
          api.dashboard.kpis(),
          api.dashboard.statusBreakdown(),
          api.dashboard.stores(),
          api.dashboard.recent(),
        ]);
        setKpis(kpiData);
        setStatusBreakdown(statusData);
        setStores(storesData);
        setRecent(recentData);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar dashboard');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} />;
  if (!kpis) return null;

  const pieData = [
    { name: 'Em análise', value: kpis.analysis, color: '#c88716' },
    { name: 'Aprovada', value: kpis.approved, color: '#158f63' },
    { name: 'Rejeitada', value: kpis.rejected, color: '#d44848' },
  ];
  const maxStatus = statusBreakdown[0]?.count || 1;

  return (
    <>
      <header className="flex items-center justify-between mb-7">
        <div>
          <p className="text-[10px] font-extrabold tracking-widest uppercase text-[#4459d9]">Operação de pós-venda</p>
          <h1 className="text-2xl -tracking-[0.45px] mt-0.5">Painel de devoluções</h1>
        </div>
        <span className="border border-[#e5eaf2] rounded-full px-2.5 py-1.5 text-xs text-[#667085] bg-white">
          Atualizado em {new Date().toLocaleDateString('pt-BR')}
        </span>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard icon="↺" iconClass="text-[#4459d9] bg-[#edf0ff]" label="Total de devoluções" value={kpis.total} />
        <KpiCard icon="◷" iconClass="text-[#c88716] bg-[#fff7df]" label="Em análise" value={kpis.analysis} sub={`${kpis.analysisPct}% do total`} />
        <KpiCard icon="✓" iconClass="text-[#158f63] bg-[#e9f8f1]" label="Aprovadas" value={kpis.approved} sub={`${formatMoney(kpis.reimbursement)} reembolsados`} />
        <KpiCard icon="×" iconClass="text-[#d44848] bg-[#fff0f0]" label="Rejeitadas" value={kpis.rejected} sub={`${formatMoney(kpis.rejectedValue)} (${kpis.rejectedPct}% do total)`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Distribuição (Donut Chart) */}
        <section className="border border-[#e5eaf2] rounded-[24px] bg-white shadow-sm p-6 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-[10px] font-extrabold tracking-widest uppercase text-[#4459d9]">Distribuição</p>
              <h3 className="text-base font-bold mt-0.5 text-[#1f2937]">Situação das devoluções</h3>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-8 min-h-[200px]">
            <div className="relative w-[180px] h-[180px] flex-shrink-0">
              <svg viewBox="0 0 174 174" className="w-full h-full -rotate-90">
                <circle cx="87" cy="87" r="72" fill="none" stroke="#f1f5f9" strokeWidth="24" />
                {pieData.reduce((acc, item, index) => {
                  const pct = kpis.total ? (item.value / kpis.total) * 100 : 0;
                  const offset = acc.offset;
                  acc.offset += pct;
                  const radius = 72;
                  const circumference = 2 * Math.PI * radius;
                  const dashLength = (pct / 100) * circumference;
                  acc.elements.push(
                    <circle
                      key={index}
                      cx="87"
                      cy="87"
                      r={radius}
                      fill="none"
                      stroke={item.color}
                      strokeWidth="24"
                      strokeLinecap="round"
                      strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                      strokeDashoffset={(-offset / 100) * circumference}
                      className="transition-all duration-500 ease-out"
                    />,
                  );
                  return acc;
                }, { offset: 0, elements: [] as React.ReactNode[] }).elements}
              </svg>
              <div className="absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <strong className="text-3xl font-black leading-none block text-[#1f2937]">{kpis.total}</strong>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">pedidos</span>
                </div>
              </div>
            </div>
            <div className="flex-1 w-full grid gap-3">
              {pieData.map((item) => (
                <div key={item.name} className="flex items-center justify-between p-3 rounded-xl bg-[#f8fafc] border border-[#e5eaf2]/30 hover:border-[#e5eaf2] transition-colors">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: item.color }} />
                    <span className="text-xs font-semibold text-[#475569]">{item.name}</span>
                  </div>
                  <strong className="text-sm text-[#1f2937]">{item.value} <span className="text-xs font-normal text-[#64748b]">({kpis.total ? Math.round((item.value / kpis.total) * 100) : 0}%)</span></strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Frequência (Bar Chart) */}
        <section className="border border-[#e5eaf2] rounded-[24px] bg-white shadow-sm p-6 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-[10px] font-extrabold tracking-widest uppercase text-[#4459d9]">Status</p>
              <h3 className="text-base font-bold mt-0.5 text-[#1f2937]">Situações mais frequentes</h3>
            </div>
          </div>
          <div className="grid gap-4">
            {statusBreakdown.map((item) => (
              <div key={item.label} className="grid gap-1">
                <div className="flex justify-between text-xs font-bold text-[#475569]">
                  <span className="truncate">{item.label}</span>
                  <span className="text-[#1f2937]">{item.count}</span>
                </div>
                <div className="h-2 rounded-full bg-[#f1f5f9] overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#6275ea] to-[#4459d9]" style={{ width: `${(item.count / maxStatus) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Volume por Origem */}
        <section className="border border-[#e5eaf2] rounded-[24px] bg-white shadow-sm p-6 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-[10px] font-extrabold tracking-widest uppercase text-[#4459d9]">Lojas</p>
              <h3 className="text-base font-bold mt-0.5 text-[#1f2937]">Volume por origem</h3>
            </div>
          </div>
          <div className="grid gap-4">
            {stores.map((store) => (
              <div key={store.store} className="p-3.5 rounded-xl border border-[#e5eaf2]/30 bg-[#fbfcfd] hover:bg-white hover:border-[#d9dfeb] hover:shadow-sm transition-all duration-300">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 grid place-items-center rounded-xl text-[#ea8f4d] bg-[#fdf6f0] border border-[#f5ebdf] text-xs font-black flex-shrink-0">{store.store.slice(0, 2).toUpperCase()}</div>
                    <div>
                      <strong className="block text-sm text-[#1f2937]">{store.store}</strong>
                      <span className="block text-[11px] text-[#64748b]">{store.count} {store.count === 1 ? 'devolução' : 'devoluções'}</span>
                    </div>
                  </div>
                  <span className="text-sm font-black text-[#4459d9] bg-[#edf0ff] px-2.5 py-1 rounded-lg">{store.percentage}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#f1f5f9] mt-3 overflow-hidden">
                  <div className="h-full rounded-full bg-[#ea8f4d]" style={{ width: `${store.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Registros Recentes */}
        <section className="border border-[#e5eaf2] rounded-[24px] bg-white shadow-sm p-6 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-[10px] font-extrabold tracking-widest uppercase text-[#4459d9]">Atualizações</p>
              <h3 className="text-base font-bold mt-0.5 text-[#1f2937]">Registros recentes</h3>
            </div>
            <a href="/records" className="text-xs font-bold text-[#4459d9] hover:text-[#3448bd] hover:underline flex items-center gap-1 transition-colors">
              Ver todos <span className="text-[10px]">➔</span>
            </a>
          </div>
          <div className="grid gap-3">
            {recent.map((record) => (
              <div key={record.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#e5eaf2]/30 hover:border-[#d9dfeb] hover:bg-[#f8fafc]/50 transition-all duration-300">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 grid place-items-center rounded-xl text-[#4459d9] bg-[#edf0ff] border border-[#e2e7ff] text-xs font-black flex-shrink-0">{(record.store || '?').slice(0, 2).toUpperCase()}</div>
                  <div className="min-w-0">
                    <strong className="block text-sm text-[#1f2937] truncate">{record.orderId}</strong>
                    <span className="block text-[11px] text-[#64748b] truncate">{record.product || 'Produto não informado'} · {formatDate(record.receivedDate)}</span>
                  </div>
                </div>
                <StatusBadge status={record.status} statusGroup={record.statusGroup} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function KpiCard({ icon, iconClass, label, value, sub }: { icon: string; iconClass: string; label: string; value: number; sub?: string }) {
  return (
    <div className="flex items-center gap-4 min-h-[120px] border border-[#e5eaf2] rounded-[22px] bg-white shadow-sm p-4 hover:-translate-y-1 hover:shadow-md transition-all duration-300 cursor-pointer">
      <div className={`w-11 h-11 grid place-items-center rounded-2xl text-lg font-bold flex-shrink-0 shadow-sm ${iconClass}`}>{icon}</div>
      <div>
        <span className="block text-[11px] font-bold uppercase tracking-wider text-[#7a8499]">{label}</span>
        <strong className="block text-3xl font-black text-[#1f2937] leading-tight my-0.5">{value}</strong>
        {sub && <small className="block text-[11px] text-[#64748b] font-medium">{sub}</small>}
      </div>
    </div>
  );
}

function StatusBadge({ status, statusGroup }: { status: string; statusGroup: 'analysis' | 'approved' | 'rejected' }) {
  const cls = statusGroup === 'approved'
    ? 'text-[#158f63] bg-[#e9f8f1] border-[#cfe8da]'
    : statusGroup === 'rejected'
      ? 'text-[#d44848] bg-[#fff0f0] border-[#f3c7c7]'
      : 'text-[#c88716] bg-[#fff7df] border-[#fbe5c6]';

  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${cls}`}>{status}</span>;
}

function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 bg-gray-200 rounded w-64" />
      <div className="grid grid-cols-4 gap-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-28 bg-gray-200 rounded-3xl" />)}</div>
      <div className="grid grid-cols-2 gap-5"><div className="h-72 bg-gray-200 rounded-[24px]" /><div className="h-72 bg-gray-200 rounded-[24px]" /></div>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 grid place-items-center rounded-3xl bg-red-50 text-red-500 text-3xl mb-4">!</div>
      <strong className="text-lg mb-1">Erro ao carregar</strong>
      <p className="text-sm text-[#667085] mb-4">{message}</p>
      <button onClick={() => window.location.reload()} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#4459d9] hover:bg-[#3448bd] transition-colors">Tentar novamente</button>
    </div>
  );
}

