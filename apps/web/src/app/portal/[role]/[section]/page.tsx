import { notFound } from 'next/navigation';
import OwnerPage from '../../owner/page';
import BrokerPage from '../../broker/page';
import ProspectPage from '../../prospect/page';
import TenantPage from '../../tenant/page';
import FacilityPage from '../../facility/page';
import AdminPage from '../../admin/page';

const views = {
  owner: { Component: OwnerPage, sections: ["properties","applications","leases","finance"] },
  broker: { Component: BrokerPage, sections: ["inquiries","visits","applications"] },
  prospect: { Component: ProspectPage, sections: ["applications","visits"] },
  tenant: { Component: TenantPage, sections: ["lease","rent","maintenance","receipts"] },
  facility: { Component: FacilityPage, sections: ["work-orders","active","resolved"] },
  admin: { Component: AdminPage, sections: ["users","audit"] },
};
export default async function ModulePage({ params }: { params: Promise<{ role: string; section: string }> }) {
  const { role, section } = await params;
  if (!Object.prototype.hasOwnProperty.call(views, role)) notFound();
  const view = views[role as keyof typeof views];
  if (!view.sections.includes(section)) notFound();
  const Component = view.Component;
  return <Component />;
}
