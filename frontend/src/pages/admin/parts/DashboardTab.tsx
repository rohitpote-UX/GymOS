import DashKpis from './DashKpis';
import DashFeeds from './DashFeeds';

export default function DashboardTab() {
  return (
    <div className="space-y-6">
      <DashKpis />
      <DashFeeds />
    </div>
  );
}
