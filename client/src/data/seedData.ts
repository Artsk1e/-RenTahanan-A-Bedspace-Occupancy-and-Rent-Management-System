import {
  ActivityLog,
  AppNotification,
  Bed,
  BedStatus,
  BillingStatement,
  BillingStatus,
  Contract,
  Payment,
  Room,
  RoomStatus,
  RoomType,
  Tenant,
  TenantStatus,
  User,
  UserRole,
} from '../types/dorm';

export const SEED_USERS: User[] = [
  {
    id: 'usr-owner-1',
    username: 'owner',
    email: 'owner@rentahanan.ph',
    password: 'password123',
    role: UserRole.OWNER,
    first_name: 'Evelyn',
    last_name: 'Soriano',
    contact_number: '0917-800-1001',
    created_at: '2025-01-10T08:00:00Z',
  },
  {
    id: 'usr-caretaker-1',
    username: 'caretaker',
    email: 'caretaker@rentahanan.ph',
    password: 'password123',
    role: UserRole.CARETAKER,
    first_name: 'Rosa',
    last_name: 'Mendoza',
    contact_number: '0918-442-8890',
    created_at: '2025-02-01T08:00:00Z',
  },
  {
    id: 'usr-tenant-1',
    username: 'angela.santos',
    email: 'angela@rentahanan.ph',
    password: 'password123',
    role: UserRole.TENANT,
    first_name: 'Angela',
    last_name: 'Santos',
    contact_number: '0917-234-5678',
    created_at: '2026-06-15T09:30:00Z',
  },
  {
    id: 'usr-tenant-2',
    username: 'bea.lumapas',
    email: 'bea@rentahanan.ph',
    password: 'password123',
    role: UserRole.TENANT,
    first_name: 'Bea',
    last_name: 'Lumapas',
    contact_number: '0927-445-9120',
    created_at: '2026-07-02T10:15:00Z',
  },
  {
    id: 'usr-tenant-3',
    username: 'camille.vera',
    email: 'camille@rentahanan.ph',
    password: 'password123',
    role: UserRole.TENANT,
    first_name: 'Camille',
    last_name: 'Vera',
    contact_number: '0995-881-3421',
    created_at: '2026-08-12T14:20:00Z',
  },
  {
    id: 'usr-tenant-4',
    username: 'erika.lim',
    email: 'erika@rentahanan.ph',
    password: 'password123',
    role: UserRole.TENANT,
    first_name: 'Erika',
    last_name: 'Lim',
    contact_number: '0919-672-4409',
    created_at: '2026-11-25T16:10:00Z',
  },
  {
    id: 'usr-tenant-5',
    username: 'samantha.vargas',
    email: 'samantha@rentahanan.ph',
    password: 'password123',
    role: UserRole.TENANT,
    first_name: 'Samantha',
    last_name: 'Vargas',
    contact_number: '0917-555-2026',
    created_at: '2026-10-01T09:00:00Z',
  },
];

// Generate 33 Rooms (1-15 on 2nd Floor, 16-33 on 3rd Floor):
// Floor 2 (15 rooms): 2 Quad (2, 3) + 11 Double (1, 4-13) + 2 Single (14-15)
// Floor 3 (18 rooms): 2 Quad (17, 29) + 12 Double (16, 18-28) + 4 Single (30-33)
function buildRooms(): Room[] {
  const list: Room[] = [];

  for (let i = 1; i <= 15; i++) {
    const num = String(i);
    const type =
      i === 1 || i === 2 || i === 3
        ? RoomType.QUAD
        : i >= 14
        ? RoomType.SINGLE
        : RoomType.DOUBLE;
    const capacity = type === RoomType.QUAD ? 4 : type === RoomType.SINGLE ? 1 : 2;
    const rate = type === RoomType.SINGLE ? 5000 : type === RoomType.QUAD ? 2000 : 3500;

    list.push({
      id: `rm-${num}`,
      room_number: num,
      floor_level: 2,
      type,
      capacity,
      monthly_rate: rate,
      status: RoomStatus.ACTIVE,
    });
  }

  for (let i = 16; i <= 33; i++) {
    const num = String(i);
    const type =
      i === 17 || i === 29
        ? RoomType.QUAD
        : i >= 30
        ? RoomType.SINGLE
        : RoomType.DOUBLE;
    const capacity = type === RoomType.QUAD ? 4 : type === RoomType.SINGLE ? 1 : 2;
    const rate = type === RoomType.SINGLE ? 5000 : type === RoomType.QUAD ? 2000 : 3500;

    list.push({
      id: `rm-${num}`,
      room_number: num,
      floor_level: 3,
      type,
      capacity,
      monthly_rate: rate,
      status: RoomStatus.ACTIVE,
    });
  }

  return list;
}

export const SEED_ROOMS: Room[] = buildRooms();

const FIRST_NAMES = [
  'Angela', 'Bea', 'Camille', 'Dianne', 'Faith', 'Hannah', 'Jasmine', 'Katrina',
  'Lianne', 'Mariel', 'Nicole', 'Patricia', 'Queenie', 'Rhea', 'Sofia', 'Trisha',
  'Valerie', 'Wendy', 'Yna', 'Zoe', 'Abigail', 'Bianca', 'Chloe', 'Denise',
  'Ella', 'Frances', 'Giselle', 'Hazel', 'Iris', 'Janelle', 'Kyla', 'Larissa',
  'Monica', 'Nadine', 'Olivia', 'Paula', 'Rachel', 'Samantha', 'Tanya', 'Ursula',
  'Vanessa', 'Xena', 'Yvette', 'Aubrey', 'Brianna', 'Celine', 'Danica', 'Elaine',
  'Fiona', 'Gwyneth', 'Helena', 'Ingrid', 'Jillian', 'Kendra', 'Leah', 'Megan',
  'Natalie', 'Ophelia', 'Phoebe', 'Regine', 'Selena', 'Theresa', 'Veronica', 'Willa',
  'Aira', 'Bernice', 'Cathy', 'Desiree', 'Estelle', 'Frida',
];

const LAST_NAMES = [
  'Santos', 'Lumapas', 'Vera', 'Cruz', 'Villanueva', 'Ocampo', 'Ramos', 'Bautista',
  'Dizon', 'Garcia', 'Mendoza', 'Navarro', 'Aquino', 'Castillo', 'Delgado', 'Fernandez',
  'Gonzales', 'Herrera', 'Ignacio', 'Jimenez', 'Kasilag', 'Lacson', 'Magno', 'Nolasco',
  'Ortega', 'Pascual', 'Quizon', 'Rosales', 'Salazar', 'Tolentino', 'Uy', 'Valdez',
  'Yabut', 'Zamora', 'Alvarez', 'Belen', 'Cabrera', 'De Leon', 'Espiritu', 'Flores',
];

interface GeneratedDormState {
  beds: Bed[];
  tenants: Tenant[];
  contracts: Contract[];
  bills: BillingStatement[];
  payments: Payment[];
}

function buildDormDataset(): GeneratedDormState {
  const beds: Bed[] = [];
  const tenants: Tenant[] = [];
  const contracts: Contract[] = [];
  const bills: BillingStatement[] = [];
  const payments: Payment[] = [];

  const overdueCodes = new Set(['2-A', '7-B', '16-A', '25-B']);
  const unpaidPastDueCodes = new Set(['2-B', '8-A', '17-A']);
  const paidNovCodes = new Set(['1-A', '1-B', '4-A', '4-B', '5-A', '18-A', '18-B', '19-A']);

  const isVacantBed = (code: string, seqIndex: number): boolean => {
    if (
      overdueCodes.has(code) ||
      unpaidPastDueCodes.has(code) ||
      paidNovCodes.has(code)
    ) {
      return false;
    }
    if (['2-D', '3-A', '3-B', '14-A', '16-B', '30-A'].includes(code)) return true;
    return seqIndex % 7 === 2 || seqIndex % 11 === 5;
  };

  let bedSeq = 0;
  let tenantCounter = 1;
  let orCounter = 140;

  SEED_ROOMS.forEach((room) => {
    const suffixes =
      room.capacity === 4
        ? (['A', 'B', 'C', 'D'] as const)
        : room.capacity === 1
        ? (['A'] as const)
        : (['A', 'B'] as const);

    suffixes.forEach((suffix) => {
      const bedCode = `${room.room_number}-${suffix}`;
      const bedId = `bed-${room.room_number.toLowerCase()}${suffix.toLowerCase()}`;
      const currentSeq = bedSeq++;

      if (isVacantBed(bedCode, currentSeq)) {
        beds.push({
          id: bedId,
          room_id: room.id,
          bed_code: bedCode,
          status: BedStatus.VACANT,
          tenant_id: null,
        });
        return;
      }

      const idx = tenantCounter - 1;
      const tenantId = `ten-${tenantCounter}`;
      const isAngela = bedCode === '1-A';
      const isBea = bedCode === '1-B';
      const isSamantha = bedCode === '1-C';
      const isCamille = bedCode === '2-A';

      const firstName = isAngela
        ? 'Angela'
        : isBea
        ? 'Bea'
        : isSamantha
        ? 'Samantha'
        : isCamille
        ? 'Camille'
        : FIRST_NAMES[idx % FIRST_NAMES.length];
      const lastName = isAngela
        ? 'Santos'
        : isBea
        ? 'Lumapas'
        : isSamantha
        ? 'Vargas'
        : isCamille
        ? 'Vera'
        : LAST_NAMES[(idx * 3 + 1) % LAST_NAMES.length];

      const userId = isAngela
        ? 'usr-tenant-1'
        : isBea
        ? 'usr-tenant-2'
        : isSamantha
        ? 'usr-tenant-5'
        : isCamille
        ? 'usr-tenant-3'
        : null;

      const isOverdue = overdueCodes.has(bedCode);
      const isUnpaidPastDue = unpaidPastDueCodes.has(bedCode);
      const isPaidNov = paidNovCodes.has(bedCode);

      const amountDue = room.monthly_rate;
      const unpaidBalance = isOverdue || isUnpaidPastDue ? amountDue : 0;

      const phone = `09${String(17 + (idx % 12)).padStart(2, '0')}-${String(210 + idx * 7).slice(0, 3)}-${String(4100 + idx * 31).slice(0, 4)}`;

      tenants.push({
        id: tenantId,
        user_id: userId,
        first_name: firstName,
        last_name: lastName,
        contact_number: phone,
        emergency_contact: `Guardian ${lastName} · 0917-900-${String(1000 + idx).slice(0, 4)}`,
        bed_id: bedId,
        status: TenantStatus.ACTIVE,
        unpaid_balance: unpaidBalance,
        overdue_warning_count: isOverdue ? 1 : 0,
        eviction_eligible_date: isOverdue ? '2027-02-15' : null,
        registered_at: '2026-06-15T09:30:00Z',
      });

      beds.push({
        id: bedId,
        room_id: room.id,
        bed_code: bedCode,
        status: isOverdue ? BedStatus.OVERDUE : BedStatus.OCCUPIED,
        tenant_id: tenantId,
      });

      const contractId = `ctr-${tenantCounter}`;
      contracts.push({
        id: contractId,
        tenant_id: tenantId,
        bed_id: bedId,
        created_by_user_id: 'usr-owner-1',
        monthly_rate: room.monthly_rate,
        advance_rent_paid: room.monthly_rate,
        deposit_paid: room.monthly_rate,
        start_date: '2026-06-15',
        end_date: '2027-06-15',
        signature_base64: '',
        status: 'ACTIVE',
      });

      if (isOverdue) {
        bills.push({
          id: `bill-${tenantCounter}-nov`,
          contract_id: contractId,
          tenant_id: tenantId,
          bed_code: bedCode,
          billing_month: 'November 2026',
          base_rent: room.monthly_rate,
          amount_due: amountDue,
          amount_paid: 0,
          due_date: '2026-11-15',
          overdue_warning_count: 1,
          last_warning_at: '2026-11-19',
          eviction_eligible_date: '2027-02-15',
          status: BillingStatus.OVERDUE,
        });
      } else if (isUnpaidPastDue) {
        bills.push({
          id: `bill-${tenantCounter}-nov`,
          contract_id: contractId,
          tenant_id: tenantId,
          bed_code: bedCode,
          billing_month: 'November 2026',
          base_rent: room.monthly_rate,
          amount_due: amountDue,
          amount_paid: 0,
          due_date: '2026-11-20',
          overdue_warning_count: 0,
          last_warning_at: null,
          eviction_eligible_date: null,
          status: BillingStatus.UNPAID,
        });
      } else if (isPaidNov) {
        const billId = `bill-${tenantCounter}-nov`;
        bills.push({
          id: billId,
          contract_id: contractId,
          tenant_id: tenantId,
          bed_code: bedCode,
          billing_month: 'November 2026',
          base_rent: room.monthly_rate,
          amount_due: amountDue,
          amount_paid: amountDue,
          due_date: '2026-11-15',
          overdue_warning_count: 0,
          last_warning_at: null,
          eviction_eligible_date: null,
          status: BillingStatus.PAID,
        });

        orCounter += 1;
        payments.push({
          id: `pay-${orCounter}`,
          billing_statement_id: billId,
          tenant_id: tenantId,
          bed_code: bedCode,
          or_number: `OR-2026-${String(orCounter).padStart(4, '0')}`,
          amount_paid: amountDue,
          payment_method: 'Cash',
          payment_date: '2026-11-14',
          remarks: 'November 2026 cash settlement.',
          signature_verified: true,
          paid_at: '2026-11-14T10:25:00Z',
          logged_by_user_id: 'usr-caretaker-1',
          recorded_by_role: UserRole.CARETAKER,
        });
      }

      if (isSamantha) {
        // October 2026 - PAID
        const octBillId = 'bill-samantha-oct';
        bills.push({
          id: octBillId,
          contract_id: contractId,
          tenant_id: tenantId,
          bed_code: bedCode,
          billing_month: 'October 2026',
          base_rent: room.monthly_rate,
          amount_due: room.monthly_rate,
          amount_paid: room.monthly_rate,
          due_date: '2026-10-30',
          overdue_warning_count: 0,
          last_warning_at: null,
          eviction_eligible_date: null,
          status: BillingStatus.PAID,
        });
        payments.push({
          id: 'pay-samantha-oct',
          billing_statement_id: octBillId,
          tenant_id: tenantId,
          bed_code: bedCode,
          or_number: 'OR-2026-01734',
          amount_paid: room.monthly_rate,
          payment_method: 'Cash',
          payment_date: '2026-10-28',
          remarks: 'October 2026 rent payment.',
          signature_verified: true,
          paid_at: '2026-10-28T10:00:00Z',
          logged_by_user_id: 'usr-owner-1',
          recorded_by_role: UserRole.OWNER,
        });

        // November 2026 - PAID
        const novBillId = 'bill-samantha-nov';
        bills.push({
          id: novBillId,
          contract_id: contractId,
          tenant_id: tenantId,
          bed_code: bedCode,
          billing_month: 'November 2026',
          base_rent: room.monthly_rate,
          amount_due: room.monthly_rate,
          amount_paid: room.monthly_rate,
          due_date: '2026-11-30',
          overdue_warning_count: 0,
          last_warning_at: null,
          eviction_eligible_date: null,
          status: BillingStatus.PAID,
        });
        payments.push({
          id: 'pay-samantha-nov',
          billing_statement_id: novBillId,
          tenant_id: tenantId,
          bed_code: bedCode,
          or_number: 'OR-2026-01850',
          amount_paid: room.monthly_rate,
          payment_method: 'Cash',
          payment_date: '2026-11-28',
          remarks: 'November 2026 rent payment.',
          signature_verified: true,
          paid_at: '2026-11-28T14:30:00Z',
          logged_by_user_id: 'usr-owner-1',
          recorded_by_role: UserRole.OWNER,
        });

        // December 2026 - UNPAID (₱2,000)
        bills.push({
          id: 'bill-samantha-dec',
          contract_id: contractId,
          tenant_id: tenantId,
          bed_code: bedCode,
          billing_month: 'December 2026',
          base_rent: room.monthly_rate,
          amount_due: room.monthly_rate,
          amount_paid: 0,
          due_date: '2027-01-30',
          overdue_warning_count: 0,
          last_warning_at: null,
          eviction_eligible_date: null,
          status: BillingStatus.UNPAID,
        });
      }

      if (isAngela) {
        const octBillId = 'bill-1-oct';
        bills.push({
          id: octBillId,
          contract_id: contractId,
          tenant_id: tenantId,
          bed_code: bedCode,
          billing_month: 'October 2026',
          base_rent: room.monthly_rate,
          amount_due: amountDue,
          amount_paid: amountDue,
          due_date: '2026-10-15',
          overdue_warning_count: 0,
          last_warning_at: null,
          eviction_eligible_date: null,
          status: BillingStatus.PAID,
        });
        payments.push({
          id: 'pay-oct-1',
          billing_statement_id: octBillId,
          tenant_id: tenantId,
          bed_code: bedCode,
          or_number: 'OR-2026-0118',
          amount_paid: amountDue,
          payment_method: 'Cash',
          payment_date: '2026-10-14',
          remarks: 'October 2026 cash settlement.',
          signature_verified: true,
          paid_at: '2026-10-14T15:05:00Z',
          logged_by_user_id: 'usr-owner-1',
          recorded_by_role: UserRole.OWNER,
        });
      }

      tenantCounter += 1;
    });
  });

  // Unassigned ACTIVE tenants (registered online, awaiting on-site bed assignment)
  tenants.push(
    {
      id: 'ten-unassigned-1',
      user_id: 'usr-tenant-4',
      first_name: 'Erika',
      last_name: 'Lim',
      contact_number: '0919-672-4409',
      emergency_contact: 'Grace Lim · 0917-334-1102',
      bed_id: null,
      status: TenantStatus.ACTIVE,
      unpaid_balance: 0,
      overdue_warning_count: 0,
      eviction_eligible_date: null,
      registered_at: '2026-11-25T16:10:00Z',
    },
    {
      id: 'ten-unassigned-2',
      user_id: null,
      first_name: 'Mikaela',
      last_name: 'Torres',
      contact_number: '0917-412-9083',
      emergency_contact: 'Cecilia Torres · 0917-412-1190',
      bed_id: null,
      status: TenantStatus.ACTIVE,
      unpaid_balance: 0,
      overdue_warning_count: 0,
      eviction_eligible_date: null,
      registered_at: '2026-11-26T08:15:00Z',
    }
  );

  // Clarissa Reyes (FLAGGED_DEBT, ₱3,500)
  tenants.push({
    id: 'ten-flagged-1',
    user_id: null,
    first_name: 'Clarissa',
    last_name: 'Reyes',
    contact_number: '0917-555-0199',
    emergency_contact: 'Alma Reyes · 0917-555-0100',
    bed_id: null,
    status: TenantStatus.FLAGGED_DEBT,
    unpaid_balance: 3500,
    overdue_warning_count: 2,
    eviction_eligible_date: null,
    flagged_reason: 'Unsettled October 2026 exit balance (Bed 3-A) after deposit deduction.',
    registered_at: '2026-04-01T08:00:00Z',
  });

  return { beds, tenants, contracts, bills, payments };
}

const DORM_DATASET = buildDormDataset();

export const SEED_BEDS: Bed[] = DORM_DATASET.beds;
export const SEED_TENANTS: Tenant[] = DORM_DATASET.tenants;
export const SEED_CONTRACTS: Contract[] = DORM_DATASET.contracts;
export const SEED_BILLING_STATEMENTS: BillingStatement[] = DORM_DATASET.bills;
export const SEED_PAYMENTS: Payment[] = DORM_DATASET.payments;

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    target_roles: [UserRole.OWNER, UserRole.CARETAKER],
    title: 'New Boarder Registration',
    message: 'Mikaela Torres registered online and awaits on-site bed assignment and contract signing.',
    category: 'SIGNUP',
    is_read: false,
    created_at: '2026-11-26T08:15:00Z',
  },
  {
    id: 'notif-2',
    target_roles: [UserRole.OWNER, UserRole.CARETAKER],
    title: 'Overdue Bed Rent Alert',
    message: 'Beds 2-A, 7-B, 16-A, and 25-B have overdue November statements.',
    category: 'OVERDUE',
    is_read: false,
    created_at: '2026-11-25T09:00:00Z',
  },
  {
    id: 'notif-3',
    target_roles: [UserRole.TENANT],
    target_user_id: 'usr-tenant-1',
    title: 'Official Receipt Issued',
    message: 'Payment of ₱3,500 for November 2026 (OR-2026-0141) has been verified.',
    category: 'PAYMENT',
    is_read: false,
    created_at: '2026-11-14T10:26:00Z',
  },
];

function buildSeedActivityLogs(): ActivityLog[] {
  const tenantById = new Map(DORM_DATASET.tenants.map((t) => [t.id, t]));

  const paymentLogs: ActivityLog[] = DORM_DATASET.payments.map((p, idx) => {
    const t = tenantById.get(p.tenant_id);
    const fullName = t ? `${t.first_name} ${t.last_name}` : 'Boarder';
    return {
      id: `log-pay-${idx + 1}`,
      actor_role: p.recorded_by_role,
      actor_label: p.recorded_by_role === UserRole.OWNER ? 'Owner' : 'Caretaker',
      action: 'Recorded Cash Payment',
      entity_type: 'Payment',
      old_value: 'UNPAID',
      new_value: `PAID (${p.or_number})`,
      details: `Issued ${p.or_number} for ${fullName} · Bed ${p.bed_code} (₱${p.amount_paid.toLocaleString()} Cash).`,
      created_at: p.paid_at,
    };
  });

  const extraLogs: ActivityLog[] = [
    {
      id: 'log-reg-mikaela',
      actor_role: UserRole.TENANT,
      actor_label: 'Mikaela',
      action: 'Boarder Self-Registered',
      entity_type: 'Tenant',
      old_value: 'NEW',
      new_value: 'ACTIVE (Unassigned)',
      details: 'Mikaela Torres registered online (pending on-site bed assignment).',
      created_at: '2026-11-26T08:15:00Z',
    },
    {
      id: 'log-reg-erika',
      actor_role: UserRole.TENANT,
      actor_label: 'Erika',
      action: 'Boarder Self-Registered',
      entity_type: 'Tenant',
      old_value: 'NEW',
      new_value: 'ACTIVE (Unassigned)',
      details: 'Erika Lim registered online (pending on-site bed assignment).',
      created_at: '2026-11-25T16:10:00Z',
    },
    {
      id: 'log-admin-rates',
      actor_role: UserRole.OWNER,
      actor_label: 'Owner',
      action: 'Updated Monthly Room Rates',
      entity_type: 'Room',
      old_value: 'Tier Rates',
      new_value: 'Quad ₱2,000 · Double ₱3,500 · Single ₱5,000',
      details:
        'Updated monthly room rates across all Quad (₱2,000), Double (₱3,500), and Single (₱5,000) rooms.',
      created_at: '2026-11-20T09:15:00Z',
    },
    {
      id: 'log-debt-clarissa',
      actor_role: UserRole.OWNER,
      actor_label: 'Owner',
      action: 'Flagged Exit Debt',
      entity_type: 'Tenant',
      old_value: 'ACTIVE',
      new_value: 'FLAGGED_DEBT (₱3,500)',
      details:
        'Clarissa Reyes exited Bed 3-A with ₱3,500 remaining debt after deposit offset.',
      created_at: '2026-11-10T14:40:00Z',
    },
    {
      id: 'log-checkin-angela',
      actor_role: UserRole.OWNER,
      actor_label: 'Owner',
      action: 'Assigned Bed & Contract',
      entity_type: 'Contract',
      old_value: 'VACANT',
      new_value: 'OCCUPIED (1-A)',
      details: 'Assigned Angela Santos to Bed 1-A (₱3,500/mo).',
      created_at: '2026-10-02T09:00:00Z',
    },
  ];

  return [...paymentLogs, ...extraLogs].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  );
}

export const SEED_ACTIVITY_LOGS: ActivityLog[] = buildSeedActivityLogs();
