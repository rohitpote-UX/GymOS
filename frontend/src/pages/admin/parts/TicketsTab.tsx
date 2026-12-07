import { LifeBuoy, Send, X } from 'lucide-react';
import { useAdmin } from '../AdminContext';

export default function TicketsTab() {
  const {
    t,
    tickets,
    isSubmitting,
    selectedTicket,
    setSelectedTicket,
    replyMessage,
    setReplyMessage,
    ticketStatusUpdate,
    setTicketStatusUpdate,
    handleTicketReply,
  } = useAdmin();
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${selectedTicket ? 'lg:col-span-2' : 'lg:col-span-3'} bg-gym-card border border-gym rounded-2xl overflow-hidden`}>
          <div className="p-4 border-b border-gym">
            <h3 className="text-sm font-bold text-gym-primary flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-gym-red" />
              <span>Enterprise Support Requests (Owners ↔ Platform)</span>
            </h3>
          </div>

          {tickets.length === 0 ? (
            <div className="p-12 text-center text-gym-muted text-xs">No active enterprise support tickets open.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gym-main text-gym-muted text-[13px] border-b border-gym">
                  <tr>
                    <th className="py-3 px-3">Ticket ID</th>
                    <th className="py-3 px-3">Gym Tenant</th>
                    <th className="py-3 px-3">Subject</th>
                    <th className="py-3 px-3">Priority</th>
                    <th className="py-3 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gym text-gym-primary">
                  {tickets.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTicket(t)}
                      className={`hover:bg-gym-main cursor-pointer transition-colors ${
                        selectedTicket?.id === t.id ? 'bg-gym-red-subtle/50' : ''
                      }`}
                    >
                      <td className="py-3 px-3 font-mono font-bold text-gym-red">{t.ticket_number}</td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-gym-primary block">{t.gym?.name}</span>
                        <span className="text-[13px] text-gym-muted">{t.creator?.email}</span>
                      </td>
                      <td className="py-3 px-3 max-w-xs truncate font-medium text-gym-primary">{t.subject}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[13px] font-bold bg-gym-main border border-gym text-gym-secondary">
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[13px] font-bold capitalize bg-gym-red-subtle text-gym-red border border-gym-red">
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Selected Ticket Conversation Thread */}
        {selectedTicket && (
          <div className="bg-gym-card border border-gym rounded-2xl flex flex-col h-[520px] overflow-hidden shadow-[var(--ak-shadow-card)]">
            <div className="p-3.5 bg-gym-main border-b border-gym flex items-center justify-between">
              <div>
                <span className="font-mono text-gym-red font-bold text-xs">{selectedTicket.ticket_number}</span>
                <h4 className="text-xs font-bold text-gym-primary truncate mt-0.5">{selectedTicket.subject}</h4>
              </div>
              <button onClick={() => setSelectedTicket(null)} className="text-gym-muted hover:text-gym-primary cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 p-3.5 overflow-y-auto space-y-3">
              <div className="bg-gym-main p-3 rounded-xl border border-gym text-xs text-gym-primary">
                <span className="text-[13px] text-gym-red font-semibold block mb-1">
                  {selectedTicket.creator?.name} ({selectedTicket.gym?.name}):
                </span>
                <p className="whitespace-pre-wrap">{selectedTicket.description}</p>
              </div>

              {(selectedTicket.messages || []).map((m) => (
                <div key={m.id} className="bg-gym-main/80 p-3 rounded-xl border border-gym text-xs text-gym-primary">
                  <span className="text-[13px] text-gym-muted block mb-0.5">
                    {m.user?.name} ({m.user?.role}):
                  </span>
                  <p className="whitespace-pre-wrap">{m.message}</p>
                </div>
              ))}
            </div>

            <div className="p-3 bg-gym-main border-t border-gym space-y-2">
              <select
                value={ticketStatusUpdate}
                onChange={(e) => setTicketStatusUpdate(e.target.value)}
                className="w-full px-2 py-1.5 bg-gym-card border border-gym rounded-lg text-xs text-gym-primary"
              >
                <option value="">Status: Keep Current ({selectedTicket.status})</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>

              <form onSubmit={handleTicketReply} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="Post official platform reply..."
                  className="flex-1 px-3 py-1.5 bg-gym-card border border-gym rounded-lg text-xs text-gym-primary placeholder:text-gym-muted"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || !replyMessage.trim()}
                  className="px-3 py-1.5 bg-gym-red hover:opacity-90 text-white rounded-lg text-xs font-bold cursor-pointer transition-opacity disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
