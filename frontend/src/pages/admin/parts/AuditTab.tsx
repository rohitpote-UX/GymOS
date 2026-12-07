import { ShieldCheck } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function AuditTab() {
  const { auditLogs } = useAdmin();
  return (
    <>
      <div className="bg-gym-card border border-gym rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-gym">
          <h3 className="text-sm font-bold text-gym-primary flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-gym-red" />
            <span>Platform Administrative Audit Trail</span>
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gym-main border-b border-gym text-gym-muted text-[13px]">
              <tr>
                <th className="py-2.5 px-4">Event</th>
                <th className="py-2.5 px-4">Actor</th>
                <th className="py-2.5 px-4">IP Address</th>
                <th className="py-2.5 px-4">Payload Snippet</th>
                <th className="py-2.5 px-4 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gym text-gym-primary">
              {auditLogs.map((a) => (
                <tr key={a.id} className="hover:bg-gym-main/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-gym-red font-semibold">{a.event}</td>
                  <td className="py-3 px-4 text-gym-primary font-medium">{a.user?.name || 'System / Platform'}</td>
                  <td className="py-3 px-4 font-mono text-gym-muted">{a.ip_address || '—'}</td>
                  <td className="py-3 px-4 font-mono text-[13px] text-gym-muted max-w-xs truncate">
                    {a.payload ? JSON.stringify(a.payload) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-gym-muted text-[13px]">
                    {new Date(a.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
