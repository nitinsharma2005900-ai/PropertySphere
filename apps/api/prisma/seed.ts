import { PrismaClient, UserRole, PropertyType, UnitStatus, InquiryStatus, VisitStatus, ApplicationStatus, LeaseStatus, RentStatus, DepositStatus, PaymentType, PaymentStatus, MaintenancePriority, MaintenanceStatus, DocumentCategory } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding PropertySphere synthetic India dataset...');

  const dbUrl = process.env.DATABASE_URL;
  const isLocal = dbUrl ? ['localhost', '127.0.0.1', 'postgres', '[::1]'].includes(new URL(dbUrl).hostname) : false;
  const privateSeed = !isLocal || process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'staging';
  const roles = ['OWNER', 'BROKER', 'PROSPECTIVE_TENANT', 'ACTIVE_TENANT', 'FACILITY_MANAGER', 'ADMIN'] as const;
  if (privateSeed && process.env.ALLOW_SYNTHETIC_SEED !== 'true') throw new Error('Remote synthetic seeding requires explicit ALLOW_SYNTHETIC_SEED=true');
  const rolePasswords = roles.map(role => process.env[`SEED_${role}_PASSWORD`] || '');
  if (privateSeed && (rolePasswords.some(p => p.length < 16) || new Set(rolePasswords).size !== roles.length)) {
    throw new Error('Set six distinct private SEED_<ROLE>_PASSWORD values, each at least 16 characters');
  }
  const hashes = await Promise.all(roles.map((role, index) => bcrypt.hash(privateSeed ? rolePasswords[index] : (rolePasswords[index] || 'PropertySphere-local-demo-only!'), 10)));
  const [ownerHash, brokerHash, prospectHash, tenantHash, facilityHash, adminHash] = hashes;

  if (privateSeed && await prisma.property.count() > 0) { console.log('Synthetic dataset already initialized.'); return; }

  // 1. Users (6 roles) - Synthetic accounts only
  const owner = await prisma.user.upsert({
    where: { email: 'arjun.mehta@propertysphere.example' },
    update: privateSeed ? { passwordHash: ownerHash } : {},
    create: {
      email: 'arjun.mehta@propertysphere.example',
      passwordHash: ownerHash,
      fullName: 'Arjun Mehta',
      phone: '+91 98201 11223',
      role: UserRole.OWNER,
    },
  });

  const broker = await prisma.user.upsert({
    where: { email: 'kavya.nair@propertysphere.example' },
    update: privateSeed ? { passwordHash: brokerHash } : {},
    create: {
      email: 'kavya.nair@propertysphere.example',
      passwordHash: brokerHash,
      fullName: 'Kavya Nair',
      phone: '+91 98450 33445',
      role: UserRole.BROKER,
    },
  });

  const prospect = await prisma.user.upsert({
    where: { email: 'rohan.kapoor@propertysphere.example' },
    update: privateSeed ? { passwordHash: prospectHash } : {},
    create: {
      email: 'rohan.kapoor@propertysphere.example',
      passwordHash: prospectHash,
      fullName: 'Rohan Kapoor',
      phone: '+91 99102 55667',
      role: UserRole.PROSPECTIVE_TENANT,
    },
  });

  const activeTenant = await prisma.user.upsert({
    where: { email: 'ananya.sharma@propertysphere.example' },
    update: privateSeed ? { passwordHash: tenantHash } : {},
    create: {
      email: 'ananya.sharma@propertysphere.example',
      passwordHash: tenantHash,
      fullName: 'Ananya Sharma',
      phone: '+91 98112 77889',
      role: UserRole.ACTIVE_TENANT,
    },
  });

  const facilityManager = await prisma.user.upsert({
    where: { email: 'vikram.desai@propertysphere.example' },
    update: privateSeed ? { passwordHash: facilityHash } : {},
    create: {
      email: 'vikram.desai@propertysphere.example',
      passwordHash: facilityHash,
      fullName: 'Vikram Desai',
      phone: '+91 97654 22334',
      role: UserRole.FACILITY_MANAGER,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@propertysphere.example' },
    update: privateSeed ? { passwordHash: adminHash } : {},
    create: {
      email: 'admin@propertysphere.example',
      passwordHash: adminHash,
      fullName: 'Siddharth Rao',
      phone: '+91 98000 00001',
      role: UserRole.ADMIN,
    },
  });

  // Check if properties already seeded
  const existingProps = await prisma.property.count();
  if (existingProps > 0) {
    console.log('Database already seeded. Skipping duplicate seed.');
    return;
  }

  // 2. Properties (India luxury residential & commercial portfolio)
  const prop1 = await prisma.property.create({
    data: {
      ownerId: owner.id,
      name: 'The Veranda Residences',
      propertyType: PropertyType.APARTMENT,
      address: '14 Pali Hill Road, Bandra West',
      locality: 'Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400050',
      latitude: 19.0607,
      longitude: 72.8265,
      description: 'Boutique sea-facing luxury residences in Bandra West featuring private sky decks, concierge lounge, and EV charging bays.',
      amenities: ['Concierge', 'Infinity Pool', 'EV Charging', 'Private Gym', '24x7 Security', 'Power Backup'],
      images: [
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
      ],
      valuationInr: 185000000,
      yearBuilt: 2023,
    },
  });

  const prop2 = await prisma.property.create({
    data: {
      ownerId: owner.id,
      name: 'Emerald Courtyard Villas',
      propertyType: PropertyType.VILLA,
      address: '100 Feet Road, Indiranagar',
      locality: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      latitude: 12.9784,
      longitude: 77.6408,
      description: 'Architectural courtyard villas in Indiranagar with double-height living spaces, landscaped gardens, and smart climate control.',
      amenities: ['Private Garden', 'Smart Home', 'Solar Rooftop', 'Clubhouse', '24x7 Security'],
      images: [
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80',
      ],
      valuationInr: 142000000,
      yearBuilt: 2022,
    },
  });

  const prop3 = await prisma.property.create({
    data: {
      ownerId: owner.id,
      name: 'Aurelia Sky Penthouses',
      propertyType: PropertyType.PENTHOUSE,
      address: 'Lane 7, Koregaon Park',
      locality: 'Koregaon Park',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
      latitude: 18.5362,
      longitude: 73.8940,
      description: 'Ultra-spacious duplex penthouses overlooking the Mula-Mutha greens with private plunge pools and acoustic glazing.',
      amenities: ['Plunge Pool', 'Terrace Lounge', 'Valet Parking', 'Wellness Spa', 'Power Backup'],
      images: [
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80',
      ],
      valuationInr: 96000000,
      yearBuilt: 2024,
    },
  });

  const prop4 = await prisma.property.create({
    data: {
      ownerId: owner.id,
      name: 'Crestview Atelier',
      propertyType: PropertyType.COMMERCIAL,
      address: 'Road No. 45, Jubilee Hills',
      locality: 'Jubilee Hills',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500033',
      latitude: 17.4326,
      longitude: 78.4071,
      description: 'Grade-A boutique studio & executive suites tailored for design firms, family offices, and global founders.',
      amenities: ['Fiber Redundancy', 'Boardroom Access', 'Cafeteria', 'Covered Parking', 'Biometric Access'],
      images: [
        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
      ],
      valuationInr: 118000000,
      yearBuilt: 2021,
    },
  });

  // 3. Units
  const unit1A = await prisma.unit.create({
    data: {
      propertyId: prop1.id,
      unitNumber: 'PH-1201',
      floor: 12,
      bhk: 3,
      bathrooms: 3,
      areaSqFt: 2450,
      furnishing: 'Fully Furnished',
      monthlyRentInr: 185000,
      depositInr: 555000,
      status: UnitStatus.OCCUPIED,
    },
  });

  const unit1B = await prisma.unit.create({
    data: {
      propertyId: prop1.id,
      unitNumber: 'A-804',
      floor: 8,
      bhk: 3,
      bathrooms: 3,
      areaSqFt: 2100,
      furnishing: 'Semi-Furnished',
      monthlyRentInr: 155000,
      depositInr: 465000,
      status: UnitStatus.AVAILABLE,
    },
  });

  const unit2A = await prisma.unit.create({
    data: {
      propertyId: prop2.id,
      unitNumber: 'V-04',
      floor: 1,
      bhk: 4,
      bathrooms: 4,
      areaSqFt: 3200,
      furnishing: 'Fully Furnished',
      monthlyRentInr: 165000,
      depositInr: 495000,
      status: UnitStatus.AVAILABLE,
    },
  });

  const unit3A = await prisma.unit.create({
    data: {
      propertyId: prop3.id,
      unitNumber: 'DUP-02',
      floor: 14,
      bhk: 4,
      bathrooms: 4,
      areaSqFt: 3600,
      furnishing: 'Designer Furnished',
      monthlyRentInr: 140000,
      depositInr: 420000,
      status: UnitStatus.AVAILABLE,
    },
  });

  const unit4A = await prisma.unit.create({
    data: {
      propertyId: prop4.id,
      unitNumber: 'STE-301',
      floor: 3,
      bhk: 2,
      bathrooms: 2,
      areaSqFt: 1850,
      furnishing: 'Warm Shell + Fitout',
      monthlyRentInr: 115000,
      depositInr: 345000,
      status: UnitStatus.MAINTENANCE,
    },
  });

  // 4. Listings + Listing History
  const listing1B = await prisma.listing.create({
    data: {
      unitId: unit1B.id,
      brokerId: broker.id,
      title: 'Sea-Breeze 3 BHK Residence at Pali Hill',
      summary: 'Sunlit corner 3 BHK with Italian marble flooring, private balcony, and 2 covered EV parking slots.',
      askingRentInr: 155000,
      depositInr: 465000,
      availableFrom: new Date('2026-12-01'),
      isPublished: true,
      featured: true,
    },
  });

  const listing2A = await prisma.listing.create({
    data: {
      unitId: unit2A.id,
      brokerId: broker.id,
      title: 'Architectural 4 BHK Courtyard Villa in Indiranagar',
      summary: 'Quiet tree-lined avenue villa with double-height atrium, home office, and landscaped private deck.',
      askingRentInr: 165000,
      depositInr: 495000,
      availableFrom: new Date('2026-12-05'),
      isPublished: true,
      featured: true,
    },
  });

  const listing3A = await prisma.listing.create({
    data: {
      unitId: unit3A.id,
      brokerId: broker.id,
      title: 'Aurelia Duplex Penthouse with Plunge Pool',
      summary: 'Top-floor Koregaon Park penthouse featuring panoramic terrace, private plunge pool, and smart automation.',
      askingRentInr: 140000,
      depositInr: 420000,
      availableFrom: new Date('2026-12-10'),
      isPublished: true,
      featured: true,
    },
  });

  await prisma.listingHistory.create({
    data: {
      listingId: listing1B.id,
      changedById: broker.id,
      previousRent: 162000,
      newRent: 155000,
      previousState: true,
      newState: true,
      note: 'Q4 seasonal rent adjustment approved by owner',
    },
  });

  // 5. Inquiry + Site Visit + Application (Prospect workflow)
  const inquiry1 = await prisma.inquiry.create({
    data: {
      listingId: listing2A.id,
      unitId: unit2A.id,
      prospectId: prospect.id,
      brokerId: broker.id,
      message: 'Interested in a 24-month corporate lease starting December. Can we schedule a walkthrough this week?',
      status: InquiryStatus.VISIT_SCHEDULED,
    },
  });

  await prisma.siteVisit.create({
    data: {
      inquiryId: inquiry1.id,
      unitId: unit2A.id,
      prospectId: prospect.id,
      brokerId: broker.id,
      scheduledAt: new Date('2026-12-02T11:30:00Z'),
      status: VisitStatus.SCHEDULED,
      notes: 'Prospect prefers morning natural light inspection.',
    },
  });

  await prisma.application.create({
    data: {
      unitId: unit1B.id,
      listingId: listing1B.id,
      applicantId: prospect.id,
      brokerId: broker.id,
      moveInDate: new Date('2026-12-15'),
      leaseTermMonths: 12,
      monthlyIncomeInr: 580000,
      employmentInfo: 'Principal Product Architect, Bengaluru FinTech Pvt Ltd',
      notes: 'Ready for immediate KYC verification and deposit transfer.',
      status: ApplicationStatus.UNDER_REVIEW,
    },
  });

  // 6. Active Lease for Ananya Sharma on unit1A
  const activeLease = await prisma.lease.create({
    data: {
      unitId: unit1A.id,
      tenantId: activeTenant.id,
      ownerId: owner.id,
      brokerId: broker.id,
      startDate: new Date('2026-06-01'),
      endDate: new Date('2027-05-31'),
      monthlyRentInr: 185000,
      depositInr: 555000,
      dueDayOfMonth: 5,
      status: LeaseStatus.ACTIVE,
      esignEnvelopeId: 'env_demo_2026_001',
      esignStatus: 'SIGNED',
      signedAt: new Date('2026-05-25T10:00:00Z'),
    },
  });

  await prisma.occupant.create({
    data: {
      leaseId: activeLease.id,
      fullName: 'Ananya Sharma',
      relationship: 'Primary Tenant',
      phone: '+91 98112 77889',
      isPrimary: true,
    },
  });

  await prisma.deposit.create({
    data: {
      leaseId: activeLease.id,
      amountInr: 555000,
      heldAmountInr: 555000,
      status: DepositStatus.HELD,
      notes: '3-month refundable security deposit held in escrow.',
    },
  });

  // Rent Schedules (3 months: 1 PAID, 1 OVERDUE, 1 PENDING)
  const rsOct = await prisma.rentSchedule.create({
    data: {
      leaseId: activeLease.id,
      periodMonth: '2026-10',
      dueDate: new Date('2026-10-05'),
      amountInr: 185000,
      paidAmountInr: 185000,
      status: RentStatus.PAID,
    },
  });

  await prisma.rentSchedule.create({
    data: {
      leaseId: activeLease.id,
      periodMonth: '2026-11',
      dueDate: new Date('2026-11-05'),
      amountInr: 185000,
      paidAmountInr: 0,
      lateFeeInr: 2500,
      status: RentStatus.OVERDUE,
    },
  });

  await prisma.rentSchedule.create({
    data: {
      leaseId: activeLease.id,
      periodMonth: '2026-12',
      dueDate: new Date('2026-12-05'),
      amountInr: 185000,
      paidAmountInr: 0,
      status: RentStatus.PENDING,
    },
  });

  await prisma.payment.create({
    data: {
      leaseId: activeLease.id,
      rentScheduleId: rsOct.id,
      payerId: activeTenant.id,
      amountInr: 185000,
      paymentType: PaymentType.RENT,
      gateway: 'DEMO_SANDBOX',
      gatewayOrderId: 'order_demo_oct_2026',
      gatewayPaymentId: 'pay_demo_oct_2026',
      idempotencyKey: 'seed-oct-2026-rent',
      status: PaymentStatus.SUCCEEDED,
      paidAt: new Date('2026-10-03T14:20:00Z'),
    },
  });

  // 7. Maintenance Requests
  await prisma.maintenanceRequest.create({
    data: {
      propertyId: prop1.id,
      unitId: unit1A.id,
      leaseId: activeLease.id,
      reporterId: activeTenant.id,
      assigneeId: facilityManager.id,
      title: 'VRV Air Conditioning Zone-2 Thermostat Calibration',
      description: 'Master bedroom AC unit cycles intermittently during afternoon peak load.',
      category: 'HVAC',
      priority: MaintenancePriority.HIGH,
      status: MaintenanceStatus.IN_PROGRESS,
      estimatedCostInr: 6500,
    },
  });

  await prisma.maintenanceRequest.create({
    data: {
      propertyId: prop4.id,
      unitId: unit4A.id,
      reporterId: owner.id,
      assigneeId: facilityManager.id,
      title: 'Acoustic Partition & Biometric Lock Upgrade',
      description: 'Pre-lease fitout upgrade for conference suite.',
      category: 'Electrical & Security',
      priority: MaintenancePriority.MEDIUM,
      status: MaintenanceStatus.ASSIGNED,
      estimatedCostInr: 28000,
    },
  });

  // 8. Documents & Notifications
  await prisma.document.create({
    data: {
      propertyId: prop1.id,
      unitId: unit1A.id,
      leaseId: activeLease.id,
      uploadedById: broker.id,
      title: 'Signed Leave & License Agreement - PH-1201',
      category: DocumentCategory.LEASE_AGREEMENT,
      storageKey: 'leases/ph-1201-signed-sandbox.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 245120,
      isPrivate: true,
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: activeTenant.id,
        title: 'November Rent Overdue',
        message: 'Rent for 2026-11 (INR 1,85,000 + INR 2,500 late fee) is overdue. Please settle via the Rent & Payments tab.',
        type: 'WARNING',
        link: '/portal/tenant',
      },
      {
        userId: owner.id,
        title: 'New Application Under Review',
        message: 'Rohan Kapoor applied for A-804 at The Veranda Residences.',
        type: 'INFO',
        link: '/portal/owner',
      },
      {
        userId: facilityManager.id,
        title: 'High Priority HVAC Ticket',
        message: 'VRV Air Conditioning Zone-2 calibration assigned at PH-1201.',
        type: 'ALERT',
        link: '/portal/facility',
      },
    ],
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
