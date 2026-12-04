import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, CreditCard, IndianRupee, Moon, Plus, RotateCcw, Sun, Users } from 'lucide-react';
import { setAppLanguage } from '../../i18n';
import { useTheme } from '../../context/ThemeContext';
import { formatNumber, money, phoneDisplay, relativeDay, shortDate } from '../../lib/formatters';
import { AKHADA_PAIRS, contrastRatio } from '../../theme/contrast.mjs';
import {
  Button, Card, CardHeader, ChoiceChips, DataTable, Divider, EmptyState, Field,
  HisaabStrip, IconButton, ListRow, MoneyField, PageHeader, SearchBox, Sheet,
  SkeletonCard, SkeletonRow, StatTile, StatusPill, StepHeader, SuccessTick, Tabs,
  type Column, type StatusKind,
} from '../../components/ui';

interface LedgerRow {
  id: number;
  name: string;
  phone: string;
  plan: string;
  dueDate: Date;
  amount: number;
  status: StatusKind;
}

const DEMO_ROWS: LedgerRow[] = [
  { id: 1, name: 'Omkar Jadhav', phone: '9876543210', plan: '3 Months + Cardio', dueDate: new Date(), amount: 3500, status: 'active' },
  { id: 2, name: 'Pranav Kulkarni', phone: '9123456789', plan: 'Monthly Regular', dueDate: new Date(Date.now() + 2 * 86400000), amount: 1200, status: 'ending' },
  { id: 3, name: 'Sneha Patil', phone: '9988776655', plan: 'Annual Transform', dueDate: new Date(Date.now() - 4 * 86400000), amount: 8500, status: 'due' },
];

export default function Kit() {
  const { i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const [tab, setTab] = useState<'all' | 'due' | 'paid'>('all');
  const [search, setSearch] = useState('');
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'card'>('upi');
  const [tags, setTags] = useState<string[]>(['morning']);
  const [rupees, setRupees] = useState<number | ''>(1500);
  const [step, setStep] = useState(2);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tickKey, setTickKey] = useState(1);

  const columns: Column<LedgerRow>[] = [
    { key: 'name', header: 'Member', render: (r) => r.name },
    { key: 'phone', header: 'Phone', hideOnMobile: true, render: (r) => <span className="tabular-nums">{phoneDisplay(r.phone)}</span> },
    { key: 'plan', header: 'Plan', render: (r) => r.plan },
    { key: 'due', header: 'Renewal', render: (r) => `${shortDate(r.dueDate, i18n.language)} (${relativeDay(r.dueDate, i18n.language)})` },
    { key: 'status', header: 'Status', render: (r) => <StatusPill status={r.status} dot /> },
    { key: 'amount', header: 'Amount', align: 'right', render: (r) => money(r.amount, i18n.language) },
  ];

  const statuses: StatusKind[] = ['active', 'ending', 'expired', 'frozen', 'due', 'paid', 'new'];

  return (
    <div className="min-h-screen bg-ak-chalk text-ak-ink pb-16">
      <div className="max-w-5xl mx-auto px-4 py-6 flex flex-col gap-6">
        <PageHeader
          title="Akhada Design System"
          subtitle="DEV Kit • Tokens, Typography, Formatters & 19 UI Primitives"
          badge={<StatusPill status="active" label="WCAG AA" dot />}
          action={
            <IconButton
              label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              variant="surface"
              icon={theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              onClick={toggleTheme}
            />
          }
        />

        <Card>
          <CardHeader title="Language & Devanagari Script Check" subtitle="All numerals stay Latin (0-9) with Indian 1,25,000 grouping; top/bottom matras must never clip." />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ChoiceChips
              label="Language"
              value={i18n.language as 'en' | 'hi' | 'mr'}
              onChange={(lang) => { void setAppLanguage(lang); }}
              options={[
                { value: 'en', label: 'English' },
                { value: 'hi', label: 'हिन्दी (Hindi)' },
                { value: 'mr', label: 'मराठी (Marathi)' },
              ]}
            />
            <div className="ak-small text-ak-ink-2 font-medium">
              प्रशिक्षक • थकबाकी • क्षमता • ₹१ नहीं → Latin: {money(125000, i18n.language)}
            </div>
          </div>
          <Divider className="my-4" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="ak-display">₹1,25,000 <span className="text-ak-muted">अखाडा</span></div>
              <div className="ak-title">थकबाकी वसुली • Member Plans</div>
              <div className="ak-section">प्रशिक्षक क्षमता (Section Header)</div>
              <div className="ak-body text-ak-ink-2">Body text 16px: Smooth daily floor operations on cheap Android phones.</div>
              <div className="ak-small text-ak-muted">Small label 14px • Never below 13px in Devanagari.</div>
              <div className="ak-tiny text-ak-muted">Micro / Pill 13px minimum (uppercase-free crisp weight)</div>
            </div>
            <div className="rounded-xl bg-ak-sunken border border-ak-line p-3.5 ak-small tabular-nums flex flex-col gap-1">
              <div><strong>money(125000):</strong> {money(125000, i18n.language)}</div>
              <div><strong>money(1500.5):</strong> {money(1500.5, i18n.language)}</div>
              <div><strong>formatNumber(248500):</strong> {formatNumber(248500)}</div>
              <div><strong>shortDate(today):</strong> {shortDate(new Date(), i18n.language)}</div>
              <div><strong>relativeDay(+3d):</strong> {relativeDay(new Date(Date.now() + 3 * 86400000), i18n.language)}</div>
              <div><strong>phoneDisplay:</strong> {phoneDisplay('9876543210')}</div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Buttons, IconButtons & Status Pills" />
          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary" size="lg" icon={<Plus className="w-4 h-4" />}>Collect Payment</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Cancel Bill</Button>
            <Button variant="primary" loading>Saving</Button>
            <IconButton label="Notifications" variant="surface" badge={4} icon={<Bell className="w-5 h-5" />} />
            <IconButton label="Card" variant="sunken" icon={<CreditCard className="w-5 h-5" />} />
          </div>
          <div className="flex flex-wrap gap-2 mt-4">
            {statuses.map((st) => <StatusPill key={st} status={st} dot />)}
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader title="Inputs, MoneyField & Chips" />
            <div className="flex flex-col gap-4">
              <SearchBox value={search} onChange={setSearch} />
              <Field label="Member Name" required hint="Appears on GST / cash receipt" placeholder="e.g. Rohit Patil" />
              <Field label="Phone Error Example" error="Enter 10-digit Indian mobile number" defaultValue="98765" />
              <MoneyField label="Amount Received" value={rupees} onChange={setRupees} fullAmount={2500} />
              <ChoiceChips
                label="Payment Mode"
                value={payMode}
                onChange={setPayMode}
                options={[{ value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }, { value: 'card', label: 'Card' }]}
              />
              <ChoiceChips
                multiple
                label="Batch Slot"
                value={tags}
                onChange={setTags}
                options={[{ value: 'morning', label: 'Morning' }, { value: 'evening', label: 'Evening' }, { value: 'pt', label: 'PT' }]}
              />
            </div>
          </Card>

          <div className="flex flex-col gap-4">
            <HisaabStrip label="Today Collection (Hisaab)" amount={28500} collected={22000} pending={6500} action={<Button size="sm" onClick={() => setSheetOpen(true)}>Open Sheet</Button>} />
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="Active Members" value={formatNumber(184)} hint="12 joining this week" tone="green" icon={<Users className="w-4 h-4" />} />
              <StatTile label="Dues Pending" value={money(14500, i18n.language)} hint="9 members" tone="amber" icon={<IndianRupee className="w-4 h-4" />} />
            </div>
            <Card padding="none">
              <div className="px-4 pt-3"><CardHeader title="ListRow & SuccessTick" className="mb-1" /></div>
              <ListRow divided title="Vikram Deshmukh" subtitle="Annual Plan • +91 98220 11223" trailing={<StatusPill status="active" />} chevron onClick={() => setSheetOpen(true)} />
              <ListRow title="Meera Joshi" subtitle="Due 2 days ago" trailing={<StatusPill status="due" dot />} chevron onClick={() => setSheetOpen(true)} />
            </Card>
            <Card>
              <div className="flex items-center justify-between">
                <span className="ak-section">SuccessTick Replay</span>
                <Button size="sm" variant="secondary" icon={<RotateCcw className="w-3.5 h-3.5" />} onClick={() => setTickKey((k) => k + 1)}>Replay</Button>
              </div>
              <SuccessTick key={tickKey} amount={2500} title="Payment Saved" subtitle="Receipt #INV-042 ready on WhatsApp" />
            </Card>
          </div>
        </div>

        <Card>
          <CardHeader title="Tabs, StepHeader, EmptyState & Skeleton" />
          <div className="flex flex-col gap-4">
            <Tabs
              fullWidth
              value={tab}
              onChange={setTab}
              items={[{ value: 'all', label: 'All', count: 184 }, { value: 'due', label: 'Due', count: 9 }, { value: 'paid', label: 'Paid', count: 175 }]}
            />
            <StepHeader step={step} total={3} title="Confirm Plan & Payment" onBack={() => setStep((s) => Math.max(1, s - 1))} right={<Button size="sm" variant="ghost" onClick={() => setStep((s) => (s % 3) + 1)}>Next</Button>} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <EmptyState icon={<Users className="w-6 h-6" />} title="No pending dues" description="Every active member has settled fees for this month." actionLabel="Add Member" onAction={() => setSheetOpen(true)} />
              <div className="flex flex-col gap-2">
                <SkeletonCard />
                <div className="rounded-2xl bg-ak-surface border border-ak-line"><SkeletonRow /></div>
              </div>
            </div>
          </div>
        </Card>

        <div>
          <h2 className="ak-section mb-2.5">DataTable (Responsive Table &rarr; Cards)</h2>
          <DataTable columns={columns} data={DEMO_ROWS} keyExtractor={(r) => r.id} onRowClick={() => setSheetOpen(true)} />
        </div>

        <Card>
          <CardHeader title="WCAG AA Contrast Matrix (contrast.mjs)" subtitle={`All ${AKHADA_PAIRS.length} light & dark token pairs verified >= 4.5:1`} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {AKHADA_PAIRS.map((p) => {
              const ratio = contrastRatio(p.fg, p.bg);
              return (
                <div key={`${p.mode}-${p.name}`} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-ak-line bg-ak-sunken/50 ak-tiny">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-lg border border-ak-line flex items-center justify-center font-bold shrink-0" style={{ backgroundColor: p.bg, color: p.fg }}>Aa</span>
                    <span className="truncate font-medium">{p.mode}: {p.name}</span>
                  </div>
                  <span className="tabular-nums font-bold shrink-0 text-[var(--ak-green-pill-ink)]">{ratio.toFixed(2)}:1</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Collect Payment"
        subtitle="Bottom sheet on mobile, dialog on desktop (Esc / Back supported)"
        footer={<><Button variant="ghost" onClick={() => setSheetOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => setSheetOpen(false)}>Save</Button></>}
      >
        <div className="flex flex-col gap-4">
          <MoneyField label="Cash Received" value={rupees} onChange={setRupees} fullAmount={3500} />
          <SuccessTick amount={typeof rupees === 'number' ? rupees : 0} title="Preview Confirmation" />
        </div>
      </Sheet>
    </div>
  );
}
